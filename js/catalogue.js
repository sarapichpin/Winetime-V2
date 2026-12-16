/*!
 * Winetime Asia — wine catalogue (read-only discovery layer)
 * Loads data/wines.json, renders a searchable/filterable grid and a detail
 * dialog. Every Buy action deep-links to the Odoo shop (system of record).
 */
(function () {
  "use strict";

  // Public, read-only: the publishable key can only call catalogue() (see supabase/migrations).
  var API = "https://atbinkebaciujizluuqj.supabase.co/rest/v1/rpc/catalogue";
  var API_KEY = "sb_publishable_ea-OMgiq0HJUccrlz4YliQ_qzcmkBJg";
  var locale = document.body.getAttribute("data-locale") || "en";
  var depth = locale === "en" ? "" : "../";

  var T = {
    en: { orShop: "or buy on the shop", share: "Copy link to this wine", shared: "Link copied", ref: "Ref.", other: "Wine", search: "Search a wine, producer or grape", all: "All", red: "Red", white: "White", rose: "Rosé", sparkling: "Sparkling", spirit: "Spirits",
          producer: "Producer", allProducers: "All producers", inStock: "In stock only", sort: "Sort", sortFeatured: "Featured", sortPriceAsc: "Price: low to high",
          sortPriceDesc: "Price: high to low", sortName: "Name A–Z", count: "{n} wines", from: "from", buy: "Buy on the shop", stock: "In stock", out: "Out of stock",
          grapes: "Grapes", appellation: "Appellation", vintages: "Vintages & sizes", size: "Bottle", noMatch: "No wine matches these filters.", reset: "Reset filters",
          close: "Close", loadError: "The catalogue could not be loaded. Please try again.", semiSweet: "Semi-sweet", nv: "Non-vintage", magnum: "Magnum 1.5L", bottle: "Bottle {n}cl", details: "Details",
          priceNote: "Prices in USD. Final price and availability are confirmed at checkout on the shop." },
    fr: { orShop: "ou acheter sur la boutique", share: "Copier le lien de ce vin", shared: "Lien copi\u00e9", ref: "R\u00e9f.", other: "Vin", search: "Chercher un vin, un producteur ou un cépage", all: "Tous", red: "Rouge", white: "Blanc", rose: "Rosé", sparkling: "Pétillant", spirit: "Spiritueux",
          producer: "Producteur", allProducers: "Tous les producteurs", inStock: "En stock uniquement", sort: "Trier", sortFeatured: "Sélection", sortPriceAsc: "Prix croissant",
          sortPriceDesc: "Prix décroissant", sortName: "Nom A–Z", count: "{n} vins", from: "dès", buy: "Acheter sur la boutique", stock: "En stock", out: "Rupture de stock",
          grapes: "Cépages", appellation: "Appellation", vintages: "Millésimes et formats", size: "Format", noMatch: "Aucun vin ne correspond à ces filtres.", reset: "Réinitialiser",
          close: "Fermer", loadError: "Le catalogue n’a pas pu être chargé. Veuillez réessayer.", semiSweet: "Demi-doux", nv: "Sans millésime", magnum: "Magnum 1,5L", bottle: "Bouteille {n}cl", details: "Détails",
          priceNote: "Prix en USD. Le prix final et la disponibilité sont confirmés à la commande sur la boutique." },
    zh: { orShop: "或前往商店购买", share: "复制此酒款链接", shared: "链接已复制", ref: "编号", other: "葡萄酒", search: "搜索葡萄酒、酿酒庄或葡萄品种", all: "全部", red: "红葡萄酒", white: "白葡萄酒", rose: "桃红酒", sparkling: "气泡酒", spirit: "烈酒",
          producer: "酿酒庄", allProducers: "所有酿酒庄", inStock: "仅显示有货", sort: "排序", sortFeatured: "推荐", sortPriceAsc: "价格从低到高",
          sortPriceDesc: "价格从高到低", sortName: "名称 A–Z", count: "{n} 款酒", from: "起", buy: "前往商店购买", stock: "有货", out: "缺货",
          grapes: "葡萄品种", appellation: "产区", vintages: "年份与规格", size: "规格", noMatch: "没有符合筛选条件的葡萄酒。", reset: "重置筛选",
          close: "关闭", loadError: "无法加载酒款目录，请重试。", semiSweet: "半甜", nv: "无年份", magnum: "大瓶 1.5L",bottle: "{n}cl 整瓶", details: "详情",
          priceNote: "价格以美元计。最终价格和库存以商店结算为准。" },
    km: { orShop: "ឬទិញនៅហាង", share: "ចម្លងតំណស្រានេះ", shared: "បានចម្លងតំណ", ref: "លេខកូដ", other: "ស្រា", search: "ស្វែងរកឈ្មោះស្រា អ្នកផលិត ឬទំពាំងបាយជូរ", all: "ទាំងអស់", red: "ក្រហម", white: "ស", rose: "រ៉ូសេ", sparkling: "ពពុះ", spirit: "ស្រាខ្លាំង",
          producer: "អ្នកផលិត", allProducers: "អ្នកផលិតទាំងអស់", inStock: "មានក្នុងស្តុកប៉ុណ្ណោះ", sort: "តម្រៀប", sortFeatured: "គួរជាក្រុម", sortPriceAsc: "តម្លៃទាបទៅខ្ពស់",
          sortPriceDesc: "តម្លៃខ្ពស់ទៅទាប", sortName: "ឈ្មោះ A–Z", count: "{n} ឈ្មោះស្រា", from: "ចាប់ផ្តើមពី", buy: "ទិញនៅហាង", stock: "មានក្នុងស្តុក", out: "អស់ស្តុក",
          grapes: "ទំពាំងបាយជូរ", appellation: "តំបន់", vintages: "ឆ្នាំ និងទំហំ", size: "ទំហំ", noMatch: "គ្មានឈ្មោះស្រាត្រូវនឹងតម្រងទាំងនេះទេ។", reset: "ត្រឡប់ស្តារ",
          close: "បិទ", loadError: "មិនអាចប្រូល៉ូតបញ្ជីឈ្មោះ។ សូមព្យាយាមម្តងទៀត។", semiSweet: "ហ្គាមួយផ្អែម", nv: "គ្មានឆ្នាំ", magnum: "Magnum 1.5L", bottle: "ក្រុប {n}cl", details: "ព័ត៌មាន",
          priceNote: "តម្លៃជាដុល្លារអាមេរិក។ តម្លៃចុងក្រោយ និងស្ថានភាពស្តុក អាស្រ័យនឹងការបញ្ជាក់នៅហាង។" }
  };
  var L = T[locale] || T.en;
  var TERMS = (window.WT_TERMS && (window.WT_TERMS[locale] || window.WT_TERMS.en)) || { flavours: {}, pairings: {}, ui: {} };
  Object.keys(TERMS.ui).forEach(function (k) { L[k] = TERMS.ui[k]; });
  var TASTE_KEY = "wt-taste";
  function loadTaste() { try { return JSON.parse(localStorage.getItem(TASTE_KEY)) || null; } catch (e) { return null; } }
  function saveTaste(t) { try { if (t) localStorage.setItem(TASTE_KEY, JSON.stringify(t)); else localStorage.removeItem(TASTE_KEY); } catch (e) { /* storage unavailable */ } }
  var state = { wines: [], open: null, q: "", colour: "all", producer: "", stockOnly: false, sort: "featured", taste: loadTaste() };

  /* Taste matching: shared by the card badges, the detail dialog and the quiz. */
  var FLAVOUR_GROUPS = {
    fruity: ["red-fruit", "black-fruit", "plum", "citrus", "stone-fruit", "tropical"],
    spicy: ["spice", "pepper", "earthy", "herbal", "soft-spice"],
    floral: ["floral", "citrus", "stone-fruit"],
    rich: ["butter", "honey", "dried-fruit", "cedar", "plum"]
  };
  var FOOD_KEYS = {
    meat: ["red-meat", "grilled"], fish: ["fish", "seafood"], cheese: ["cheese", "charcuterie"],
    pasta: ["pasta", "poultry"], aperitif: ["aperitif", "salad"], asian: ["spicy-asian"]
  };
  var BODY_TARGET = { light: 2, medium: 3, full: 4.5 };
  var BUDGET = { u20: [0, 20], m20: [20, 40], m40: [40, 80] };

  // 0-99, or null when the wine has no style profile (spirits, unknown grapes).
  function score(w, t) {
    if (!t || !w.profile) return null;
    var parts = [];
    if (t.colour && t.colour !== "any") parts.push([20, w.colour === t.colour ? 1 : 0]);
    if (t.food && t.food !== "any") parts.push([25, (w.pairings || []).some(function (p) { return FOOD_KEYS[t.food].indexOf(p) > -1; }) ? 1 : 0]);
    if (t.body && t.body !== "any") parts.push([15, Math.max(0, 1 - Math.abs(w.profile.body - BODY_TARGET[t.body]) / 3)]);
    if (t.sweet && t.sweet !== "any") {
      var sw = w.profile.sweetness;
      parts.push([10, t.sweet === "dry" ? 1 - Math.min(sw, 2) / 2 : (sw >= 2 ? 1 : sw === 1 ? 0.5 : 0.2)]);
    }
    if (t.flavour && t.flavour !== "any") {
      var g = FLAVOUR_GROUPS[t.flavour];
      parts.push([15, Math.min(1, (w.flavours || []).filter(function (f) { return g.indexOf(f) > -1; }).length / 2)]);
    }
    if (t.budget && t.budget !== "any" && w.priceFrom) {
      var r = BUDGET[t.budget];
      var dist = w.priceFrom < r[0] ? r[0] - w.priceFrom : w.priceFrom > r[1] ? w.priceFrom - r[1] : 0;
      parts.push([15, Math.max(0, 1 - dist / 20)]);
    }
    if (!parts.length) return null;
    var tot = 0, wt = 0;
    parts.forEach(function (p) { tot += p[0] * p[1]; wt += p[0]; });
    return Math.min(99, Math.round(tot / wt * 100));
  }
  var root = document.getElementById("catalogue");
  var $ = function (sel, el) { return (el || root).querySelector(sel); };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function norm(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
  function money(n) { return "$" + (Math.round(n * 100) % 100 === 0 ? Math.round(n) : n.toFixed(2)); }
  function fmt(tpl, n) { return tpl.replace("{n}", n); }

  function variantLabel(v) {
    var size = v.size === 150 ? L.magnum : fmt(L.bottle, v.size);
    return (v.year ? v.year : L.nv) + " · " + size;
  }

  function haystack(w) {
    var codes = (w.variants || []).map(function (v) { return [v.sku, v.barcode, v.odooName].join(" "); }).join(" ");
    return norm([w.name, w.producer, w.appellation, (w.grapes || []).join(" "), codes].join(" "));
  }

  function filtered() {
    var q = norm(state.q).trim();
    var list = state.wines.filter(function (w) {
      if (state.colour !== "all" && w.colour !== state.colour) return false;
      if (state.producer && w.producer !== state.producer) return false;
      if (state.stockOnly && !w.inStock) return false;
      if (q && !q.split(/\s+/).every(function (t) { return w._h.indexOf(t) > -1; })) return false;
      return true;
    });
    var by = state.sort;
    if (by === "priceAsc") list.sort(function (a, b) { return (a.priceFrom || 1e9) - (b.priceFrom || 1e9); });
    else if (by === "priceDesc") list.sort(function (a, b) { return (b.priceFrom || 0) - (a.priceFrom || 0); });
    else if (by === "name") list.sort(function (a, b) { return a.name.localeCompare(b.name); });
    else if (by === "match") list.sort(function (a, b) { return (b._m == null ? -1 : b._m) - (a._m == null ? -1 : a._m); });
    return list;
  }

  function cardHTML(w, i) {
    var img = w.image ? '<img src="' + depth + esc(w.image) + '" alt="' + esc(w.name) + '" loading="lazy">'
                      : '<div class="wine-card__ph wine-card__ph--' + esc(w.colour) + '" aria-hidden="true"></div>';
    var meta = [w.producer, w.appellation].filter(Boolean).join(" · ");
    return '<button type="button" class="wine-card' + (w.inStock ? "" : " is-out") + '" data-i="' + i + '" aria-label="' + esc(w.name + ", " + L.details) + '">' +
      '<span class="wine-card__art">' + img + (w.inStock ? "" : '<span class="wine-card__badge">' + L.out + "</span>") +
        (w._m != null ? '<span class="wine-card__match">' + fmt(L.matchPill, w._m) + "</span>" : "") + "</span>" +
      '<span class="wine-card__body">' +
        '<span class="wine-card__colour wine-card__colour--' + esc(w.colour) + '">' + esc(L[w.colour] || w.colour) + (w.sweet ? " · " + L.semiSweet : "") + "</span>" +
        '<span class="wine-card__name">' + esc(w.name) + "</span>" +
        '<span class="wine-card__meta">' + esc(meta) + "</span>" +
        '<span class="wine-card__price">' + (w.priceFrom ? L.from + " <strong>" + money(w.priceFrom) + "</strong>" : "&nbsp;") + "</span>" +
      "</span></button>";
  }

  function render() {
    var list = filtered();
    $("[data-count]").textContent = fmt(L.count, list.length);
    var grid = $("[data-grid]");
    if (!list.length) {
      grid.innerHTML = '<div class="catalogue-empty"><p>' + L.noMatch + '</p><button type="button" class="btn btn-outline on-light btn-sm" data-reset>' + L.reset + "</button></div>";
      return;
    }
    grid.innerHTML = list.map(function (w) { return cardHTML(w, state.wines.indexOf(w)); }).join("");
  }

  function openDialog(w) {
    var dlg = $("[data-dialog]");
    var variants = w.variants.map(function (v) {
      return '<li class="wine-variant"><span class="wine-variant__label">' + esc(variantLabel(v)) +
        (v.sku ? '<small class="wine-variant__ref" title="' + esc(v.odooName || "") + '">' + L.ref + " " + esc(v.sku) + "</small>" : "") + "</span>" +
        '<span class="wine-variant__price">' + (v.price ? money(v.price) : "") + "</span>" +
        '<span class="wine-variant__stock ' + (v.inStock ? "ok" : "out") + '">' + (v.inStock ? L.stock : L.out) + "</span>" +
        (window.WTCart && v.inStock
          ? '<span class="wine-variant__buy"><button type="button" class="btn btn-primary btn-sm" data-add="' + v.id + '">' + window.WTCart.label + "</button></span>"
          : "")
        + "</li>";
    }).join("");
    var facts = [];
    if (w.producer) facts.push("<dt>" + L.producer + "</dt><dd>" + esc(w.producer) + "</dd>");
    if (w.appellation) facts.push("<dt>" + L.appellation + "</dt><dd>" + esc(w.appellation) + "</dd>");
    if (w.grapes && w.grapes.length) facts.push("<dt>" + L.grapes + "</dt><dd>" + esc(w.grapes.join(", ")) + "</dd>");
    var prof = "";
    if (w.profile) {
      var meter = function (label, v, max) {
        var dots = ""; for (var d = 1; d <= max; d++) dots += '<i class="' + (d <= v ? "on" : "") + '"></i>';
        return '<div class="wine-meter"><span>' + label + '</span><span class="wine-meter__dots" role="img" aria-label="' + v + "/" + max + '">' + dots + "</span></div>";
      };
      var tags = function (arr, dict) { return (arr || []).map(function (k) { return '<span class="wine-tag">' + esc(dict[k] || k) + "</span>"; }).join(""); };
      prof = '<h3>' + L.styleTitle + '</h3><div class="wine-meters">' + meter(L.body, w.profile.body, 5) +
        (w.profile.tannin ? meter(L.tannin, w.profile.tannin, 5) : "") + meter(L.acidity, w.profile.acidity, 5) + meter(L.sweetness, w.profile.sweetness + 1, 5) + "</div>" +
        (w.flavours && w.flavours.length ? '<p class="wine-tags"><strong>' + L.flavoursTitle + ":</strong> " + tags(w.flavours, TERMS.flavours) + "</p>" : "") +
        (w.pairings && w.pairings.length ? '<p class="wine-tags"><strong>' + L.pairsWith + ":</strong> " + tags(w.pairings, TERMS.pairings) + "</p>" : "") +
        '<p class="wine-detail__note">' + L.styleNote + "</p>";
    }
    var about = "";
    if (w.notes) {
      var txt = w.notes[locale] || w.notes.en;
      var src = w.notesSource ? ' <a href="' + esc(w.notesSource.url) + '" target="_blank" rel="noopener">' + L.source + ": " + esc(w.notesSource.label) + "</a>" : "";
      about = "<h3>" + L.aboutTitle + '</h3><p class="wine-notes">' + esc(txt) + '</p><p class="wine-detail__note">' + src + "</p>";
    }
    var awards = "";
    if (w.awards && w.awards.length) {
      awards = "<h3>" + L.awardsTitle + '</h3><ul class="wine-awards">' + w.awards.map(function (a) {
        var what = a.score ? a.score + (a.medal ? " \u00b7 " + (L[a.medal] || a.medal) : a.extra ? " \u00b7 " + a.extra : "") : a.kind === "gold" ? L.gold : a.kind === "top100" ? L.top100 : (a.label || "");
        var when = a.vintage ? L.vintageWord + " " + a.vintage : a.year && String(a.by).indexOf(a.year) < 0 ? a.year : "";
        return "<li><strong>" + esc(what) + "</strong> <span>" + esc(a.by) + (when ? " \u00b7 " + esc(when) : "") + '</span> <a href="' + esc(a.url) + '" target="_blank" rel="noopener" aria-label="' + L.source + '">\u2197</a></li>';
      }).join("") + '</ul><p class="wine-detail__note">' + L.awardsNote + "</p>";
    }
    var matchLine = w._m != null ? '<p class="wine-detail__match">' + fmt(L.matchFor, w._m) + "</p>" : "";
    $("[data-dialog-body]").innerHTML =
      '<div class="wine-detail__art">' + (w.image ? '<img src="' + depth + esc(w.image) + '" alt="' + esc(w.name) + '">' : '<div class="wine-card__ph wine-card__ph--' + esc(w.colour) + '"></div>') + "</div>" +
      '<div class="wine-detail__info"><span class="wine-card__colour wine-card__colour--' + esc(w.colour) + '">' + esc(L[w.colour] || w.colour) + (w.sweet ? " · " + L.semiSweet : "") + "</span>" +
      "<h2>" + esc(w.name) + "</h2>" + matchLine + "<dl class=\"wine-facts\">" + facts.join("") + "</dl>" + about + awards + prof +
      "<h3>" + L.vintages + '</h3><ul class="wine-variants">' + variants + "</ul>" +
      '<p class="wine-detail__note">' + L.priceNote + "</p>" +
      '<button type="button" class="btn btn-ghost wine-detail__share" data-share>' + L.share + "</button></div>";
    if (!dlg.open) { if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", ""); }
    // Each wine has its own address (wines.html#wine=<id>) so it can be shared, bookmarked or linked from a scan.
    // One history entry per visit to a wine: switching wine inside the dialog replaces it.
    var hash = "#wine=" + encodeURIComponent(w.id);
    if (location.hash !== hash) {
      if (history.state && history.state.wine) history.replaceState({ wine: w.id }, "", hash);
      else if (/^#wine=/.test(location.hash)) history.replaceState(null, "", hash);
      else history.pushState({ wine: w.id }, "", hash);
    }
    state.open = w;
    if (window.gtag) window.gtag("event", "view_item", { items: [{ item_name: w.name }] });
  }

  function buildControls() {
    var colours = ["all", "red", "white", "rose", "sparkling", "spirit"].filter(function (c) {
      return c === "all" || state.wines.some(function (w) { return w.colour === c; });
    });
    var producers = Array.from(new Set(state.wines.map(function (w) { return w.producer; }).filter(Boolean))).sort();
    $("[data-chips]").innerHTML = colours.map(function (c) {
      return '<button type="button" class="chip' + (c === state.colour ? " is-active" : "") + '" data-colour="' + c + '" aria-pressed="' + (c === state.colour) + '">' + (c === "all" ? L.all : L[c]) + "</button>";
    }).join("");
    $("[data-producer]").innerHTML = '<option value="">' + L.allProducers + "</option>" +
      producers.map(function (p) { return '<option value="' + esc(p) + '">' + esc(p) + "</option>"; }).join("");
    $("[data-sort]").innerHTML = [["featured", L.sortFeatured]].concat(state.taste ? [["match", L.sortMatch]] : [], [["priceAsc", L.sortPriceAsc], ["priceDesc", L.sortPriceDesc], ["name", L.sortName]])
      .map(function (o) { return '<option value="' + o[0] + '">' + o[1] + "</option>"; }).join("");
    $("[data-sort]").value = state.sort;
    $("[data-q]").placeholder = L.search;
    $("[data-stock-label]").textContent = L.inStock;
    $("[data-dialog-close]").setAttribute("aria-label", L.close);
  }

  function bind() {
    $("[data-q]").addEventListener("input", function (e) { state.q = e.target.value; render(); });
    $("[data-producer]").addEventListener("change", function (e) { state.producer = e.target.value; render(); });
    $("[data-sort]").addEventListener("change", function (e) { state.sort = e.target.value; render(); });
    $("[data-stock]").addEventListener("change", function (e) { state.stockOnly = e.target.checked; render(); });
    $("[data-chips]").addEventListener("click", function (e) {
      var b = e.target.closest("[data-colour]"); if (!b) return;
      state.colour = b.getAttribute("data-colour");
      Array.prototype.forEach.call($("[data-chips]").children, function (c) {
        var on = c === b; c.classList.toggle("is-active", on); c.setAttribute("aria-pressed", on);
      });
      render();
    });
    root.addEventListener("click", function (e) {
      var card = e.target.closest("[data-i]");
      if (card) return openDialog(state.wines[+card.getAttribute("data-i")]);
      if (e.target.closest("[data-reset]")) {
        state.q = ""; state.colour = "all"; state.producer = ""; state.stockOnly = false; state.sort = "featured";
        $("[data-q]").value = ""; $("[data-producer]").value = ""; $("[data-sort]").value = "featured"; $("[data-stock]").checked = false;
        buildControls(); render();
      }
    });
    var dlg = $("[data-dialog]");
    $("[data-dialog-close]").addEventListener("click", function () { dlg.close ? dlg.close() : dlg.removeAttribute("open"); });
    dlg.addEventListener("click", function (e) {
      if (e.target === dlg && dlg.close) return dlg.close();
      var sh = e.target.closest("[data-share]");
      if (sh) {
        var url = location.href;
        var done = function () { sh.textContent = "\u2713 " + L.shared; };
        if (navigator.share && matchMedia("(pointer: coarse)").matches) navigator.share({ title: state.open ? state.open.name : document.title, url: url }).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () {});
      }
    });
    // Closing the dialog drops the wine from the address; Back closes it; a #wine= link opens it.
    dlg.addEventListener("close", function () {
      state.open = null;
      if (!/^#wine=/.test(location.hash)) return;
      if (history.state && history.state.wine) history.back(); // undo our own pushState
      else history.replaceState(null, "", location.pathname + location.search); // arrived via a shared link
    });
    window.addEventListener("popstate", openFromHash);
  }

  function openFromHash() {
    var m = /^#wine=(.+)$/.exec(location.hash), dlg = $("[data-dialog]");
    var w = m && state.wines.filter(function (x) { return x.id === decodeURIComponent(m[1]); })[0];
    if (w) openDialog(w);
    else if (dlg.open) dlg.close();
  }

  function applyTaste(t) {
    state.taste = t || null;
    saveTaste(state.taste);
    state.wines.forEach(function (w) { w._m = score(w, state.taste); });
    if (!state.taste && state.sort === "match") state.sort = "featured";
    else if (state.taste && state.sort === "featured") state.sort = "match";
    buildControls(); render();
  }

  var resolveReady;
  window.WTCatalogue = {
    ready: new Promise(function (res) { resolveReady = res; }),
    locale: locale, depth: depth, terms: TERMS, state: state, score: score, applyTaste: applyTaste,
    cardHTML: cardHTML, openDialog: openDialog, variantLabel: variantLabel, esc: esc, fmt: fmt
  };

  function init() {
    if (!root) return;
    // Live list from the database (refreshed from Odoo every night); the bundled snapshot is the offline fallback.
    fetch(API, { method: "POST", headers: { apikey: API_KEY, "Content-Type": "application/json" }, body: "{}" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { if (!d || !d.wines || !d.wines.length) throw new Error("empty"); return d; })
      .catch(function () {
        return fetch(depth + "data/wines.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
      })
      .then(function (d) {
        state.wines = d.wines.map(function (w) { w._h = haystack(w); w._m = score(w, state.taste); return w; });
        if (state.taste) state.sort = "match";
        buildControls(); bind(); render();
        resolveReady(window.WTCatalogue);
        var q = new URLSearchParams(location.search).get("q");
        if (q) { state.q = q; $("[data-q]").value = q; render(); }
        openFromHash();
      })
      .catch(function () {
        $("[data-grid]").innerHTML = '<div class="catalogue-empty"><p>' + L.loadError + "</p></div>";
      });
  }
  init();
})();
