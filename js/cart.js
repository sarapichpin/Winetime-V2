/*!
 * Winetime Asia — cart and order request
 * The cart lives in this browser only (localStorage "wt-cart"). "Send my order request" posts it
 * to the submit-order function, which alerts the sales team (Telegram + e-mail). It is an order
 * REQUEST, not a checkout: nothing is charged and staff confirm price, stock and delivery.
 */
(function () {
  "use strict";
  var C = window.WTCatalogue;
  if (!C) return;
  var EMAIL = "sale@winetime.asia";
  var KEY = "wt-cart";
  var API = "https://atbinkebaciujizluuqj.supabase.co/functions/v1/submit-order";
  var MAX_QTY = 120;
  var esc = C.esc, fmt = C.fmt, locale = C.locale;

  var T = {
    en: { add: "Add to cart", added: "Added", cart: "Your cart", open: "Cart, {n} bottles", empty: "Your cart is empty. Open a wine and add a vintage.",
          qty: "Quantity", less: "One less", more: "One more", remove: "Remove", total: "Estimated total", bottles: "{n} bottles",
          name: "Your name", phone: "Phone or WhatsApp", note: "Delivery address or note (optional)", send: "Send my order request",
          copy: "Copy order", copied: "Order copied", clear: "Empty cart", close: "Close",
          how: "We confirm price, stock and delivery with you by phone or email before anything is charged. Prices in USD.",
          sending: "Sending your request…", sent: "Thank you. Your request no. {ref} has been sent. We will contact you to confirm it.",
          fail: "We could not send your request. Please try again, or use “Copy order” and send it to {email}.",
          gone: "A wine in your cart is no longer available. Please reload the page and check your cart.",
          need: "Please add your name and a phone number.", subject: "Order request", ref: "Ref.", unit: "each", line: "line" },
    fr: { add: "Ajouter au panier", added: "Ajouté", cart: "Votre panier", open: "Panier, {n} bouteilles", empty: "Votre panier est vide. Ouvrez un vin et ajoutez un millésime.",
          qty: "Quantité", less: "Une de moins", more: "Une de plus", remove: "Retirer", total: "Total estimé", bottles: "{n} bouteilles",
          name: "Votre nom", phone: "Téléphone ou WhatsApp", note: "Adresse de livraison ou remarque (facultatif)", send: "Envoyer ma demande de commande",
          copy: "Copier la commande", copied: "Commande copiée", clear: "Vider le panier", close: "Fermer",
          how: "Nous confirmons avec vous le prix, le stock et la livraison par téléphone ou e-mail avant tout paiement. Prix en USD.",
          sending: "Envoi de votre demande…", sent: "Merci. Votre demande n° {ref} a bien été envoyée. Nous vous contacterons pour la confirmer.",
          fail: "Votre demande n’a pas pu être envoyée. Réessayez, ou utilisez « Copier la commande » et envoyez-la à {email}.",
          gone: "Un vin de votre panier n’est plus disponible. Rechargez la page et vérifiez votre panier.",
          need: "Merci d’indiquer votre nom et un numéro de téléphone.", subject: "Demande de commande", ref: "Réf.", unit: "l’unité", line: "ligne" },
    zh: { add: "加入购物车", added: "已加入", cart: "购物车", open: "购物车，{n} 瓶", empty: "购物车是空的。打开一款酒并选择年份加入。",
          qty: "数量", less: "减少一瓶", more: "增加一瓶", remove: "移除", total: "预估总价", bottles: "{n} 瓶",
          name: "您的姓名", phone: "电话或 WhatsApp", note: "送货地址或备注（选填）", send: "发送订购请求",
          copy: "复制订单", copied: "订单已复制", clear: "清空购物车", close: "关闭",
          how: "在付款前，我们会通过电话或邮件与您确认价格、库存和配送。价格以美元计。",
          sending: "正在发送…", sent: "感谢您。您的订购请求（编号 {ref}）已发送，我们会与您联系确认。",
          fail: "请求发送失败。请重试，或点击“复制订单”并发送至 {email}。",
          gone: "购物车中有酒款已无法供应。请刷新页面并检查购物车。",
          need: "请填写您的姓名和电话号码。", subject: "订购请求", ref: "编号", unit: "每瓶", line: "行" },
    // Khmer strings: machine-quality, to be reviewed by a native speaker.
    km: { add: "បញ្ចូលក្នុងកន្ត្រក", added: "បានបញ្ចូល", cart: "កន្ត្រករបស់អ្នក", open: "កន្ត្រក {n} ដប", empty: "កន្ត្រករបស់អ្នកទទេ។ បើកស្រាមួយ ហើយបញ្ចូលឆ្នាំផលិត។",
          qty: "ចំនួន", less: "ដកមួយ", more: "បន្ថែមមួយ", remove: "ដកចេញ", total: "តម្លៃសរុបប៉ាន់ស្មាន", bottles: "{n} ដប",
          name: "ឈ្មោះរបស់អ្នក", phone: "ទូរស័ព្ទ ឬ WhatsApp", note: "អាសយដ្ឋានដឹកជញ្ជូន ឬកំណត់ចំណាំ (ស្រេចចិត្ត)", send: "ផ្ញើសំណើបញ្ជាទិញ",
          copy: "ចម្លងការបញ្ជាទិញ", copied: "បានចម្លង", clear: "សម្អាតកន្ត្រក", close: "បិទ",
          how: "យើងនឹងបញ្ជាក់តម្លៃ ស្តុក និងការដឹកជញ្ជូនជាមួយអ្នក តាមទូរស័ព្ទ ឬអ៊ីមែល មុនការបង់ប្រាក់។ តម្លៃជាដុល្លារអាមេរិក។",
          sending: "កំពុងផ្ញើ…", sent: "សូមអរគុណ។ សំណើលេខ {ref} របស់អ្នកត្រូវបានផ្ញើហើយ។ យើងនឹងទាក់ទងអ្នកដើម្បីបញ្ជាក់។",
          fail: "មិនអាចផ្ញើសំណើបានទេ។ សូមព្យាយាមម្ដងទៀត ឬចុច «ចម្លងការបញ្ជាទិញ» ហើយផ្ញើទៅ {email}។",
          gone: "ស្រាមួយក្នុងកន្ត្រករបស់អ្នកអស់ហើយ។ សូមផ្ទុកទំព័រឡើងវិញ ហើយពិនិត្យកន្ត្រក។",
          need: "សូមបញ្ចូលឈ្មោះ និងលេខទូរស័ព្ទ។", subject: "សំណើបញ្ជាទិញ", ref: "លេខកូដ", unit: "ក្នុងមួយដប", line: "ជួរ" }
  };
  var L = T[locale] || T.en;

  /* ---- data ---------------------------------------------------------- */
  function load() {
    try { var a = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch (e) { /* storage unavailable */ } }
  var lines = load(); // [{ v: variantId, q: qty }]
  var byVariant = {}; // variantId -> { wine, variant }

  function index() {
    C.state.wines.forEach(function (w) { (w.variants || []).forEach(function (v) { byVariant[v.id] = { wine: w, variant: v }; }); });
    // Drop lines whose product left the catalogue or went out of stock.
    lines = lines.filter(function (l) { var r = byVariant[l.v]; return r && r.variant.inStock; });
    save();
  }
  function count() { return lines.reduce(function (s, l) { return s + l.q; }, 0); }
  function total() { return lines.reduce(function (s, l) { var r = byVariant[l.v]; return s + (r && r.variant.price ? r.variant.price * l.q : 0); }, 0); }
  function money(n) { return "$" + (Math.round(n * 100) % 100 === 0 ? Math.round(n) : n.toFixed(2)); }
  function label(r) { return r.wine.name + " · " + (C.variantLabel ? C.variantLabel(r.variant) : (r.variant.year || "")); }

  function add(variantId, n) {
    var r = byVariant[variantId]; if (!r || !r.variant.inStock) return;
    var l = lines.filter(function (x) { return x.v === variantId; })[0];
    if (l) l.q = Math.min(MAX_QTY, l.q + (n || 1)); else lines.push({ v: variantId, q: n || 1 });
    save(); refresh();
    if (window.gtag) window.gtag("event", "add_to_cart", { currency: "USD", value: r.variant.price || 0, items: [{ item_id: r.variant.sku || String(r.variant.id), item_name: r.wine.name }] });
  }
  function setQty(variantId, q) {
    lines = lines.map(function (l) { if (l.v === variantId) l.q = Math.max(0, Math.min(MAX_QTY, q)); return l; }).filter(function (l) { return l.q > 0; });
    save(); refresh();
  }

  /* ---- UI ------------------------------------------------------------ */
  var fab = document.createElement("button");
  fab.type = "button"; fab.className = "cart-fab"; fab.hidden = true;
  fab.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2 3h2l2.6 12.4a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 2-1.6L21 7H6"/></svg><span class="cart-fab__n" data-cart-n></span><span class="cart-fab__t" data-cart-t></span>';
  document.body.appendChild(fab);

  var dlg = document.createElement("dialog");
  dlg.className = "wine-dialog cart-dialog"; dlg.setAttribute("aria-label", L.cart);
  document.body.appendChild(dlg);

  function lineHTML(l) {
    var r = byVariant[l.v];
    return '<li class="cart-line">' +
      '<span class="cart-line__what"><strong>' + esc(r.wine.name) + "</strong><small>" + esc(C.variantLabel ? C.variantLabel(r.variant) : "") +
        (r.variant.sku ? " · " + L.ref + " " + esc(r.variant.sku) : "") + (r.variant.price ? " · " + money(r.variant.price) + " " + L.unit : "") + "</small></span>" +
      '<span class="cart-qty" role="group" aria-label="' + L.qty + '">' +
        '<button type="button" class="cart-qty__b" data-cart-dec="' + l.v + '" aria-label="' + L.less + '">−</button>' +
        '<input type="number" inputmode="numeric" min="0" max="' + MAX_QTY + '" value="' + l.q + '" data-cart-q="' + l.v + '" aria-label="' + L.qty + '">' +
        '<button type="button" class="cart-qty__b" data-cart-inc="' + l.v + '" aria-label="' + L.more + '">+</button></span>' +
      '<span class="cart-line__sum">' + (r.variant.price ? money(r.variant.price * l.q) : "") + "</span>" +
      '<button type="button" class="cart-line__x" data-cart-rm="' + l.v + '" aria-label="' + L.remove + '">×</button></li>';
  }

  var sentRef = null; // set after a successful request, until the dialog is closed
  var requestId = null, requestKey = ""; // same id when retrying the same order, so it is never sent twice
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, function () { return ((Math.random() * 16) | 0).toString(16); });
  }

  function renderDialog() {
    var body = sentRef !== null ? '<p class="cart-form__msg is-ok" role="status">' + esc(L.sent.replace("{ref}", sentRef)) + "</p>" : !lines.length ? '<p class="cart-empty">' + L.empty + "</p>" :
      '<ul class="cart-lines">' + lines.map(lineHTML).join("") + "</ul>" +
      '<p class="cart-total"><span>' + L.total + " · " + fmt(L.bottles, count()) + "</span><strong>" + money(total()) + "</strong></p>" +
      '<form class="cart-form" data-cart-form novalidate>' +
        '<label>' + L.name + '<input name="name" autocomplete="name" required></label>' +
        '<label>' + L.phone + '<input name="phone" type="tel" autocomplete="tel" required></label>' +
        '<input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px">' +
        '<label class="cart-form__wide">' + L.note + '<textarea name="note" rows="2"></textarea></label>' +
        '<p class="cart-form__msg cart-form__wide" data-cart-msg aria-live="polite"></p>' +
        '<div class="cart-form__actions cart-form__wide"><button type="submit" class="btn btn-primary">' + L.send + "</button>" +
        '<button type="button" class="btn btn-outline on-light btn-sm" data-cart-copy>' + L.copy + "</button>" +
        '<button type="button" class="btn btn-ghost" data-cart-clear>' + L.clear + "</button></div>" +
      '</form><p class="wine-detail__note">' + L.how + "</p>";
    var keep = {};
    Array.prototype.forEach.call(dlg.querySelectorAll("[data-cart-form] [name]"), function (f) { keep[f.name] = f.value; });
    dlg.innerHTML = '<button type="button" class="icon-btn wine-dialog__close" data-cart-close aria-label="' + L.close + '">&times;</button>' +
      '<div class="cart-body"><h2>' + L.cart + "</h2>" + body + "</div>";
    Object.keys(keep).forEach(function (k) { var f = dlg.querySelector('[name="' + k + '"]'); if (f) f.value = keep[k]; });
  }

  function refresh() {
    var n = count();
    fab.hidden = n === 0;
    fab.querySelector("[data-cart-n]").textContent = n;
    fab.querySelector("[data-cart-t]").textContent = money(total());
    fab.setAttribute("aria-label", fmt(L.open, n));
    if (dlg.open) renderDialog();
  }

  function orderText(form) {
    var f = form ? new FormData(form) : null;
    var out = [L.subject + " — winetime.asia", ""];
    lines.forEach(function (l, i) {
      var r = byVariant[l.v];
      out.push((i + 1) + ". " + l.q + " × " + label(r) + (r.variant.sku ? " [" + r.variant.sku + "]" : "") +
        (r.variant.price ? " — " + money(r.variant.price) + " " + L.unit + " = " + money(r.variant.price * l.q) : ""));
    });
    out.push("", L.total + ": " + money(total()) + " (" + fmt(L.bottles, count()) + ")");
    if (f) {
      out.push("", L.name + ": " + (f.get("name") || ""), L.phone + ": " + (f.get("phone") || ""));
      if (f.get("note")) out.push(L.note + ": " + f.get("note"));
    }
    return out.join("\n");
  }

  function sendOrder(form) {
    var msg = dlg.querySelector("[data-cart-msg]"), btn = form.querySelector('[type="submit"]');
    var f = new FormData(form);
    var name = String(f.get("name") || "").trim(), phone = String(f.get("phone") || "").trim();
    function say(text, kind) { msg.textContent = text; msg.className = "cart-form__msg cart-form__wide" + (kind ? " " + kind : ""); }
    if (!name || (phone.match(/\d/g) || []).length < 6) {
      say(L.need, "is-err"); (name ? form.querySelector('[name="phone"]') : form.querySelector('[name="name"]')).focus();
      return;
    }
    var order = { name: name, phone: phone, note: String(f.get("note") || ""), website: String(f.get("website") || ""), locale: locale,
      items: lines.map(function (l) { return { id: l.v, qty: l.q }; }) };
    var key = JSON.stringify(order);
    if (key !== requestKey) { requestKey = key; requestId = uuid(); }
    order.request_id = requestId;
    var value = total();
    btn.disabled = true; say(L.sending);
    fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(order) })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok || !d.ok) throw new Error(d.error || r.status); return d; }); })
      .then(function (d) {
        if (window.gtag) window.gtag("event", "generate_lead", { currency: "USD", value: value });
        sentRef = d.ref || ""; lines = []; requestKey = ""; save(); refresh();
        if (dlg.open) renderDialog();
      })
      .catch(function (err) {
        btn.disabled = false;
        say(err.message === "unavailable" ? L.gone : L.fail.replace("{email}", EMAIL), "is-err");
      });
  }

  function openCart() { sentRef = null; renderDialog(); if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", ""); }
  fab.addEventListener("click", openCart);

  dlg.addEventListener("click", function (e) {
    var t = e.target, id;
    if (t === dlg || t.closest("[data-cart-close]")) return dlg.close ? dlg.close() : dlg.removeAttribute("open");
    if ((id = t.getAttribute("data-cart-inc"))) { var a = lines.filter(function (l) { return l.v === +id; })[0]; return setQty(+id, a.q + 1); }
    if ((id = t.getAttribute("data-cart-dec"))) { var b = lines.filter(function (l) { return l.v === +id; })[0]; return setQty(+id, b.q - 1); }
    if ((id = t.getAttribute("data-cart-rm"))) return setQty(+id, 0);
    if (t.closest("[data-cart-clear]")) { lines = []; save(); return refresh(); }
    if (t.closest("[data-cart-copy]")) {
      var txt = orderText(dlg.querySelector("[data-cart-form]")), btn = t.closest("[data-cart-copy]");
      var done = function () { btn.textContent = L.copied; };
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(done, function () {}); else done();
    }
  });
  dlg.addEventListener("change", function (e) {
    var id = e.target.getAttribute("data-cart-q");
    if (id) setQty(+id, parseInt(e.target.value, 10) || 0);
  });
  dlg.addEventListener("submit", function (e) { e.preventDefault(); sendOrder(e.target); });

  // "Add to cart" buttons rendered by the wine detail dialog (catalogue.js).
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-add]"); if (!b) return;
    add(+b.getAttribute("data-add"), 1);
    b.textContent = "✓ " + L.added; b.classList.add("is-added");
    setTimeout(function () { b.textContent = L.add; b.classList.remove("is-added"); }, 1400);
  });

  window.WTCart = { add: add, open: openCart, count: count, label: L.add };
  C.ready.then(function () { index(); refresh(); });
})();
