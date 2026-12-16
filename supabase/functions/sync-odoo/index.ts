// sync-odoo: nightly refresh of the wine catalogue from Odoo (read-only).
//
// Called by pg_cron at 02:00 Phnom Penh time (see supabase/migrations), or by hand with the sync secret.
// Needs these function secrets (Supabase dashboard > Edge Functions > Secrets; never in GitHub):
//   ODOO_URL      e.g. https://your-company.odoo.com   (no trailing slash)
//   ODOO_API_KEY  API key of a dedicated, read-only Odoo user ("Winetime catalogue sync")
//   ODOO_DB       optional, only if the host serves several databases
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase itself.
//
// Odoo access uses the JSON-2 API (Odoo 19). It asks only for the fields listed in FIELDS:
// the cost price (standard_price) is never requested.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { buildCatalogue } from "./catalogue_build.mjs";

const FIELDS = ["id", "default_code", "barcode", "name", "lst_price", "categ_id", "description_sale", "qty_available"];
const DOMAIN = [["sale_ok", "=", true], ["active", "=", true]];
const PAGE = 500;

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

async function odooProducts(base: string, key: string, dbName?: string) {
  const headers: Record<string, string> = { "content-type": "application/json", authorization: `bearer ${key}` };
  if (dbName) headers["x-odoo-database"] = dbName;
  const rows: Record<string, unknown>[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const res = await fetch(`${base}/json/2/product.product/search_read`, {
      method: "POST", headers, signal: AbortSignal.timeout(45_000),
      body: JSON.stringify({ domain: DOMAIN, fields: FIELDS, limit: PAGE, offset, order: "id" }),
    });
    if (!res.ok) throw new Error(`Odoo answered HTTP ${res.status}`); // body not logged: it may contain data
    const page = await res.json();
    if (!Array.isArray(page)) throw new Error("Odoo answer is not a list");
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return reply({ error: "POST only" }, 405);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  const { data: allowed } = await db.rpc("verify_sync_secret", { candidate: req.headers.get("x-sync-secret") ?? "" });
  if (allowed !== true) return reply({ error: "unauthorized" }, 401);

  const base = (Deno.env.get("ODOO_URL") ?? "").replace(/\/+$/, "");
  const key = Deno.env.get("ODOO_API_KEY") ?? "";
  if (!base || !key) {
    await db.from("sync_runs").insert({ status: "failed", finished_at: new Date().toISOString(), message: "ODOO_URL or ODOO_API_KEY is not set" });
    return reply({ error: "Odoo secrets are not set" }, 500);
  }

  try {
    const raw = await odooProducts(base, key, Deno.env.get("ODOO_DB") ?? undefined);
    const items = raw.map((r: any) => ({
      id: r.id,
      sku: r.default_code || null,
      barcode: r.barcode || null,
      name: r.name,
      price: r.lst_price ?? 0,
      category: Array.isArray(r.categ_id) ? r.categ_id[1] : "",
      desc: r.description_sale || "",
      stock: r.qty_available ?? 0,
    }));
    const { wines, skipped } = buildCatalogue(items);
    const { data, error } = await db.rpc("apply_catalogue", { payload: { odoo_products: items.length, wines } });
    if (error) throw new Error(error.message);
    if (data?.status === "failed") throw new Error(data.error);
    return reply({ ...data, odoo_products: items.length, skipped: skipped.length });
  } catch (e) {
    const message = String((e as Error)?.message ?? e).slice(0, 500);
    await db.from("sync_runs").insert({ status: "failed", finished_at: new Date().toISOString(), message });
    return reply({ status: "failed", error: message }, 502);
  }
});
