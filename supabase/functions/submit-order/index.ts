// submit-order: receives an order REQUEST from the cart, stores it, and tells the sales team
// by Telegram and by e-mail (sent through Odoo's outgoing mail). Nothing is charged.
//
// Function secrets (Supabase dashboard > Edge Functions > Secrets; never in git):
//   TELEGRAM_BOT_TOKEN   token from @BotFather
//   TELEGRAM_CHAT_ID     optional; otherwise app_settings.telegram_chat_id is used
//   ODOO_URL, ODOO_API_KEY, ODOO_DB (optional)   shared with sync-odoo; the key's user must be allowed to send mail
//
// Public endpoint: prices and names are always taken from the database, never from the browser.
import { createClient } from "jsr:@supabase/supabase-js@2";

const SALES_EMAIL = "sale@winetime.asia";
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type, apikey, authorization",
  "access-control-allow-methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "content-type": "application/json" } });
const clean = (v: unknown, max: number) =>
  String(v ?? "").replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, " ").trim().slice(0, max);
const html = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function sha256(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function telegram(method: string, body: unknown) {
  const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set");
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(15_000),
  }).catch(() => { throw new Error("Telegram unreachable"); }); // never log the URL: it holds the token
  const out = await res.json().catch(() => ({}));
  if (!out.ok) throw new Error(`Telegram: ${out.description ?? res.status}`);
  return out.result;
}

async function odoo(model: string, method: string, params: unknown) {
  const base = (Deno.env.get("ODOO_URL") ?? "").replace(/\/+$/, "");
  const key = Deno.env.get("ODOO_API_KEY");
  if (!base || !key) throw new Error("Odoo secrets are not set");
  const headers: Record<string, string> = { "content-type": "application/json", authorization: `bearer ${key}` };
  const dbName = Deno.env.get("ODOO_DB");
  if (dbName) headers["x-odoo-database"] = dbName;
  const res = await fetch(`${base}/json/2/${model}/${method}`, {
    method: "POST", headers, body: JSON.stringify(params), signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Odoo ${model}/${method}: HTTP ${res.status}`);
  return await res.json();
}

async function email(subject: string, text: string) {
  const created = await odoo("mail.mail", "create", {
    vals_list: [{ email_to: SALES_EMAIL, subject, body_html: `<pre style="font:14px/1.5 sans-serif;white-space:pre-wrap">${html(text)}</pre>`, auto_delete: false }],
  });
  const id = Array.isArray(created) ? created[0] : created;
  await odoo("mail.mail", "send", { ids: [id] });
  const [mail] = await odoo("mail.mail", "read", { ids: [id], fields: ["state"] });
  if (mail?.state === "exception" || mail?.state === "cancel") throw new Error("Odoo could not send the e-mail");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return reply({ error: "POST only" }, 405);
  if (Number(req.headers.get("content-length") ?? 0) > 20_000) return reply({ error: "too_large" }, 413);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const body = await req.json().catch(() => null);
  if (!body) return reply({ error: "invalid" }, 400);

  // Owner-only helper (needs the sync secret): list the chats the bot can see, to find the sales group's id.
  if (body.action === "telegram_chats") {
    const { data: allowed } = await db.rpc("verify_sync_secret", { candidate: req.headers.get("x-sync-secret") ?? "" });
    if (allowed !== true) return reply({ error: "unauthorized" }, 401);
    try {
      const updates = await telegram("getUpdates", {});
      const chats = new Map<number, unknown>();
      for (const u of updates) {
        const chat = (u.message ?? u.my_chat_member ?? u.channel_post)?.chat;
        if (chat && chat.type !== "private") chats.set(chat.id, { id: chat.id, title: chat.title, type: chat.type });
      }
      return reply({ chats: [...chats.values()] });
    } catch (e) {
      return reply({ error: (e as Error).message }, 502);
    }
  }

  if (body.website) return reply({ ok: true }); // honeypot: bots fill hidden fields

  const requestId = String(body.request_id ?? "");
  const name = clean(body.name, 80), phone = clean(body.phone, 30), note = clean(body.note, 500);
  const locale = ["en", "fr", "zh", "km"].includes(body.locale) ? body.locale : "en";
  const items: { id: number; qty: number }[] = Array.isArray(body.items) ? body.items : [];
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId) || !name ||
      (phone.match(/\d/g)?.length ?? 0) < 6 || !items.length || items.length > 40 ||
      !items.every((i) => Number.isInteger(i?.id) && Number.isInteger(i?.qty) && i.qty >= 1 && i.qty <= 120) ||
      new Set(items.map((i) => i.id)).size !== items.length) {
    return reply({ error: "invalid" }, 400);
  }

  let { data: order } = await db.from("orders").select("*").eq("request_id", requestId).maybeSingle();
  if (order && (order.telegram_sent || order.email_sent)) return reply({ ok: true, ref: order.id });

  if (!order) {
    const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
    const ipHash = await sha256(`${ip}|${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`);
    const since = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
    const mine = await db.from("orders").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", since(10));
    const all = await db.from("orders").select("id", { count: "exact", head: true }).gte("created_at", since(60));
    if ((mine.count ?? 0) >= 5 || (all.count ?? 0) >= 40) return reply({ error: "too_many" }, 429);

    const { data: variants, error } = await db.from("wine_variants")
      .select("id, sku, year, size, price, in_stock, wines!inner(name, hidden)").in("id", items.map((i) => i.id));
    if (error) return reply({ error: "server" }, 500);
    const byId = new Map((variants ?? []).map((v: any) => [Number(v.id), v]));
    const lines = [];
    for (const i of items) {
      const v: any = byId.get(i.id);
      if (!v || v.wines.hidden || !v.in_stock) return reply({ error: "unavailable" }, 409);
      lines.push({ id: i.id, qty: i.qty, name: v.wines.name, year: v.year, size: v.size, sku: v.sku, price: Number(v.price) });
    }
    const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const inserted = await db.from("orders")
      .insert({ request_id: requestId, name, phone, note: note || null, locale, lines, total: total.toFixed(2), ip_hash: ipHash })
      .select().single();
    if (inserted.error) return reply({ error: "server" }, 500); // includes a double click racing on request_id
    order = inserted.data;
  }

  const money = (n: number) => `$${n.toFixed(2)}`;
  const text = [
    `Order request #${order.id} — winetime.asia (nothing paid yet)`, "",
    ...order.lines.map((l: any, n: number) =>
      `${n + 1}. ${l.qty} × ${l.name} ${l.year ?? "NV"} ${l.size}cl${l.sku ? ` [${l.sku}]` : ""} — ${money(l.price)} = ${money(l.price * l.qty)}`),
    "", `Estimated total: ${money(Number(order.total))} (delivery not included)`, "",
    `Name: ${order.name}`, `Phone/WhatsApp: ${order.phone}`,
    ...(order.note ? [`Address/note: ${order.note}`] : []), `Site language: ${order.locale}`,
  ].join("\n");

  const chatId = Deno.env.get("TELEGRAM_CHAT_ID") ??
    (await db.from("app_settings").select("value").eq("key", "telegram_chat_id").maybeSingle()).data?.value;
  const [tg, mail] = await Promise.allSettled([
    chatId ? telegram("sendMessage", { chat_id: chatId, text: text.slice(0, 4000) }) : Promise.reject(new Error("Telegram chat id is not set")),
    email(`Order request #${order.id} — ${order.name.replace(/\s+/g, " ")}`, text),
  ]);
  const errors = [tg, mail].flatMap((r) => r.status === "rejected" ? [String(r.reason?.message ?? r.reason)] : []).join("; ");
  await db.from("orders").update({ telegram_sent: tg.status === "fulfilled", email_sent: mail.status === "fulfilled", delivery_error: errors.slice(0, 500) || null }).eq("id", order.id);

  if (tg.status === "rejected" && mail.status === "rejected") return reply({ error: "not_delivered" }, 502);
  return reply({ ok: true, ref: order.id });
});
