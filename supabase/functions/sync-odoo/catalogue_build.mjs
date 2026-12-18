// Winetime catalogue builder: turns Odoo product rows into grouped wines + variants.
// Faithful port of scripts/build-wines.py (same rules, same output); keep the two in step.
// Plain JavaScript on purpose so it runs in Deno (the Edge Function) and in Node (tests).
//
// Input rows:  { id, sku, barcode, name, price, category, desc, stock }
//   price = Odoo lst_price, desc = description_sale, stock = qty_available.
//   Cost prices are never requested from Odoo, so they cannot end up here.
// Output: { wines: [...], skipped: [...] }  (stock counts are reduced to an in_stock flag)

const IMAGES = [
  ["amarone riserva", "amarone-riserva.png"], ["amarone", "amarone-2015.png"],
  ["blason d'issan", "blason-issan.png"], ["calypso", "calypso.png"],
  ["xo elite", "cognac-leyrat-xo-elite.png"], ["leyrat xo", "cognac-leyrat-xo.png"],
  ["leyrat vs", "cognac-leyrat-vs.png"], ["cabernet, syrah", "equinox-cabsyrah.png"],
  ["equinox - merlot", "equinox-merlot.png"], ["faugeres", "faugeres.png"],
  ["glory", "glory-extra.png"], ["graveyres", "graveyres.png"],
  ["perle noire", "perle-noire.png"], ["prosecco", "prosecco-millesimato.png"],
  ["saint nicolas", "st-nicolas.png"], ["st nicolas", "st-nicolas.png"],
];
const COLOURS = [["sparkling", /sparkling|brut|prosecco|champagne|cremant|crémant/], ["rose", /ros[eé]/], ["white", /white|blanc/], ["red", /\bred\b|rouge/]];
const NOT_WINE_CATS = /Others Products|Accessory|Glass|Opener|FOODS/i;

const PRODUCERS = ["Domaine de l'Arjolle", "Baglio Gibellina", "Biscardo", "Vignobles Gayrel", "Vignobles Benito",
  "Domaine de Blanville", "Dom Brial", "P. Ferraud & Fils", "Chateau Roquefort", "Hebrard",
  "Domaine Francis Abecassis", "Casato Mastino", "Baronie Coraldo"];
const APPELLATIONS = [["cote de tongue", "Cotes de Thongue"], ["cote des tongues", "Cotes de Thongue"],
  ["della vapolicella", "della Valpolicella"], ["della valpolicella", "della Valpolicella"],
  ["pay d'oc", "Pays d'Oc"], ["pay c'oc", "Pays d'Oc"], ["pays d'oc", "Pays d'Oc"],
  ["pouillac", "Pauillac"], ["gres de montpellier", "Gres de Montpellier"]];

// Python's \b understands accented letters (é is a letter); JavaScript's does not. ub() swaps \b for a Unicode-aware boundary.
const W = "[\\p{L}\\p{N}_]";
const ub = (src, flags = "") => new RegExp(src.replace(/\\b/g, `(?:(?<=${W})(?!${W})|(?<!${W})(?=${W}))`), flags + "u");

// ---- Python helpers re-implemented --------------------------------------------------------------
export function norm(s) {
  return String(s ?? "").normalize("NFKD").replace(/[^\x00-\x7F]/g, "").toLowerCase();
}
const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const escapeRx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const isLetter = (c) => /[A-Za-zÀ-ɏ]/.test(c);
// Python str.title(): upper-case the first letter of each run of letters, lower-case the rest.
function title(s) {
  let out = "", prev = false;
  for (const c of s) { out += isLetter(c) ? (prev ? c.toLowerCase() : c.toUpperCase()) : c; prev = isLetter(c); }
  return out;
}
// Python 3 round(): halves go to the even neighbour.
function pyRound(x) {
  const f = Math.floor(x), d = x - f;
  if (d === 0.5) return f % 2 === 0 ? f : f + 1;
  return Math.round(x);
}
// difflib.SequenceMatcher(a, b).ratio() without junk heuristics (strings here are short).
function matchingTotal(a, b) {
  const b2j = new Map();
  for (let j = 0; j < b.length; j++) { if (!b2j.has(b[j])) b2j.set(b[j], []); b2j.get(b[j]).push(j); }
  function longest(alo, ahi, blo, bhi) {
    let bi = alo, bj = blo, bk = 0, j2len = new Map();
    for (let i = alo; i < ahi; i++) {
      const n2 = new Map();
      for (const j of b2j.get(a[i]) || []) {
        if (j < blo) continue;
        if (j >= bhi) break;
        const k = (j2len.get(j - 1) || 0) + 1;
        n2.set(j, k);
        if (k > bk) { bi = i - k + 1; bj = j - k + 1; bk = k; }
      }
      j2len = n2;
    }
    return [bi, bj, bk];
  }
  let total = 0;
  const queue = [[0, a.length, 0, b.length]];
  while (queue.length) {
    const [alo, ahi, blo, bhi] = queue.pop();
    const [i, j, k] = longest(alo, ahi, blo, bhi);
    if (k) {
      total += k;
      if (alo < i && blo < j) queue.push([alo, i, blo, j]);
      if (i + k < ahi && j + k < bhi) queue.push([i + k, ahi, j + k, bhi]);
    }
  }
  return total;
}
function ratio(a, b) { const t = a.length + b.length; return t ? (2 * matchingTotal(a, b)) / t : 1; }
// difflib.get_close_matches(word, choices, n=1, cutoff): best score; ties go to the larger string.
function closest(value, choices, cutoff = 0.75) {
  const word = norm(value);
  let best = null;
  for (const c of choices) {
    const x = norm(c), r = ratio(x, word);
    if (r >= cutoff && (!best || r > best.r || (r === best.r && x > best.x))) best = { r, x, c };
  }
  return best ? best.c : null;
}

function cleanProducer(raw) {
  raw = (raw || "").replace(/^[ .]+|[ .]+$/g, "");
  if (raw.includes(" - ")) {
    const parts = raw.split(" - ");
    raw = closest(parts[0], PRODUCERS, 0.8) ? parts[0] : parts[parts.length - 1];
  }
  return closest(raw, PRODUCERS, 0.72) || title(raw).replace(/De /g, "de ").replace(/Du /g, "du ");
}
function cleanAppellation(raw) {
  raw = (raw || "").replace(/^[ .,-]+|[ .,-]+$/g, "");
  let low = norm(raw);
  for (const [bad, good] of APPELLATIONS) low = low.replace(new RegExp(escapeRx(bad), "g"), good.toLowerCase());
  if (low === norm(raw) && !raw) return null;
  let out = raw;
  for (const [bad, good] of APPELLATIONS) out = out.replace(new RegExp(escapeRx(bad), "gi"), () => good);
  return out || null;
}

// ---- Grape knowledge (indicative grape-typical styles, never producer tasting notes) -----------------
const T = (rx, t) => [new RegExp(rx, "i"), t];
const GRAPE_TRAITS = [
  ["Syrah", ...T("syrah|shiraz", { body: 4, tannin: 4, acidity: 3, flavours: ["black-fruit", "pepper", "spice"], pairings: ["red-meat", "grilled", "charcuterie"] })],
  ["Grenache", ...T("grenache(?! blanc)|garnacha", { body: 4, tannin: 2, acidity: 2, flavours: ["red-fruit", "spice", "herbal"], pairings: ["grilled", "poultry", "charcuterie"] })],
  ["Merlot", ...T("merlot", { body: 3, tannin: 3, acidity: 3, flavours: ["red-fruit", "plum", "soft-spice"], pairings: ["poultry", "pasta", "cheese"] })],
  ["Cabernet Sauvignon", ...T("cabernet\\s*sa?[ou]v[ig]+n|cab\\.?\\s*sauv|cabernet(?!\\s*franc)(?!\\s*sauv)", { body: 5, tannin: 5, acidity: 4, flavours: ["black-fruit", "cedar", "herbal"], pairings: ["red-meat", "grilled", "cheese"] })],
  ["Cabernet Franc", ...T("cabernet\\s*franc|cab\\.?\\s*franc", { body: 3, tannin: 3, acidity: 4, flavours: ["red-fruit", "herbal", "pepper"], pairings: ["poultry", "red-meat", "cheese"] })],
  ["Malbec", ...T("malbec|cot\\b|auxerrois", { body: 4, tannin: 4, acidity: 3, flavours: ["black-fruit", "plum", "spice"], pairings: ["red-meat", "grilled"] })],
  ["Carignan", ...T("carignan", { body: 4, tannin: 4, acidity: 4, flavours: ["black-fruit", "earthy", "spice"], pairings: ["charcuterie", "grilled"] })],
  ["Mourvedre", ...T("mourv[eè]dre|mouvedre|monastrell", { body: 5, tannin: 5, acidity: 3, flavours: ["black-fruit", "earthy", "spice"], pairings: ["red-meat", "grilled"] })],
  ["Cinsault", ...T("cinsault|cinsaut", { body: 2, tannin: 2, acidity: 3, flavours: ["red-fruit", "floral"], pairings: ["poultry", "aperitif", "salad"] })],
  ["Duras", ...T("duras", { body: 3, tannin: 4, acidity: 3, flavours: ["red-fruit", "pepper"], pairings: ["red-meat", "charcuterie"] })],
  ["Braucol", ...T("braucol|fer servadou", { body: 3, tannin: 4, acidity: 4, flavours: ["red-fruit", "pepper", "herbal"], pairings: ["charcuterie", "grilled"] })],
  ["Carmenere", ...T("carmenere", { body: 4, tannin: 4, acidity: 3, flavours: ["black-fruit", "herbal", "pepper"], pairings: ["red-meat", "grilled"] })],
  ["Sangiovese", ...T("sangiovese", { body: 3, tannin: 4, acidity: 4, flavours: ["red-fruit", "herbal", "earthy"], pairings: ["pasta", "red-meat", "cheese"] })],
  ["Corvina", ...T("corvina|corvinone", { body: 4, tannin: 3, acidity: 4, flavours: ["red-fruit", "dried-fruit", "spice"], pairings: ["red-meat", "cheese", "pasta"] })],
  ["Rondinella", ...T("rondi", { body: 3, tannin: 3, acidity: 3, flavours: ["red-fruit", "floral"], pairings: ["pasta", "cheese"] })],
  ["Molinara", ...T("moli", { body: 2, tannin: 2, acidity: 4, flavours: ["red-fruit", "floral"], pairings: ["pasta", "aperitif"] })],
  ["Nero d'Avola", ...T("nero d.?avola", { body: 4, tannin: 4, acidity: 3, flavours: ["black-fruit", "plum", "spice"], pairings: ["red-meat", "grilled", "pasta"] })],
  ["Pinot Noir", ...T("pinot (nero|noir)", { body: 2, tannin: 2, acidity: 4, flavours: ["red-fruit", "floral", "earthy"], pairings: ["poultry", "fish", "cheese"] })],
  ["Frappato", ...T("frappato", { body: 2, tannin: 2, acidity: 3, flavours: ["red-fruit", "floral"], pairings: ["aperitif", "poultry", "fish"] })],
  ["Malvasia Nera", ...T("malvasia nera", { body: 3, tannin: 3, acidity: 3, flavours: ["black-fruit", "spice"], pairings: ["pasta", "red-meat"] })],
  ["Negroamaro", ...T("negroamaro", { body: 4, tannin: 4, acidity: 3, flavours: ["black-fruit", "earthy"], pairings: ["red-meat", "pasta"] })],
  ["Chardonnay", ...T("chardonn?(a|e)y?", { body: 3, tannin: 0, acidity: 3, flavours: ["citrus", "stone-fruit", "butter"], pairings: ["fish", "poultry", "seafood"] })],
  ["Sauvignon Blanc", ...T("sauvignon blanc|(?<!cabernet )(?<!cab )(?<!cab\\.)sauvignon(?!\\s*,?\\s*(syrah|merlot))(?! cabernet)", { body: 2, tannin: 0, acidity: 5, flavours: ["citrus", "herbal", "tropical"], pairings: ["seafood", "salad", "fish"] })],
  ["Viognier", ...T("viognier", { body: 4, tannin: 0, acidity: 2, flavours: ["stone-fruit", "floral", "tropical"], pairings: ["spicy-asian", "poultry", "seafood"] })],
  ["Roussanne", ...T("rouss?ann?e", { body: 4, tannin: 0, acidity: 3, flavours: ["stone-fruit", "floral", "honey"], pairings: ["fish", "poultry", "cheese"] })],
  ["Marsanne", ...T("mars+anne", { body: 4, tannin: 0, acidity: 2, flavours: ["stone-fruit", "floral", "honey"], pairings: ["fish", "poultry"] })],
  ["Grenache Blanc", ...T("grenache blanc", { body: 3, tannin: 0, acidity: 2, flavours: ["stone-fruit", "herbal"], pairings: ["seafood", "fish", "salad"] })],
  ["Rolle", ...T("\\brolle\\b|vermentino", { body: 3, tannin: 0, acidity: 4, flavours: ["citrus", "herbal"], pairings: ["seafood", "fish", "salad"] })],
  ["Semillon", ...T("semillon", { body: 4, tannin: 0, acidity: 3, flavours: ["stone-fruit", "honey", "citrus"], pairings: ["fish", "poultry", "cheese"] })],
  ["Mauzac", ...T("mauzac", { body: 2, tannin: 0, acidity: 4, flavours: ["citrus", "stone-fruit"], pairings: ["aperitif", "seafood"] })],
  ["Muscat", ...T("muscat|zibibbo|moscato", { body: 2, tannin: 0, acidity: 2, sweetness: 2, flavours: ["floral", "stone-fruit", "tropical"], pairings: ["aperitif", "spicy-asian", "dessert"] })],
  ["Grillo", ...T("grillo", { body: 3, tannin: 0, acidity: 4, flavours: ["citrus", "stone-fruit"], pairings: ["seafood", "fish", "pasta"] })],
  ["Garganega", ...T("garganega", { body: 2, tannin: 0, acidity: 3, flavours: ["citrus", "floral"], pairings: ["seafood", "salad", "aperitif"] })],
  ["Pinot Grigio", ...T("pinot grigio", { body: 2, tannin: 0, acidity: 3, flavours: ["citrus", "stone-fruit"], pairings: ["seafood", "salad", "aperitif"] })],
  ["Primitivo", ...T("primitivo|zinfandel", { body: 5, tannin: 4, acidity: 3, flavours: ["black-fruit", "plum", "spice"], pairings: ["red-meat", "grilled", "pasta"] })],
  ["Glera", ...T("glera|prosecco", { body: 1, tannin: 0, acidity: 4, flavours: ["citrus", "floral", "stone-fruit"], pairings: ["aperitif", "seafood", "salad"] })],
];
const TRAITS_BY_GRAPE = Object.fromEntries(GRAPE_TRAITS.map(([g, , t]) => [g, t]));
const PAIRING_DEFAULT = { red: ["red-meat", "cheese"], white: ["fish", "salad"], rose: ["salad", "aperitif"], sparkling: ["aperitif"] };
const RED_GRAPES = new Set(["Syrah", "Grenache", "Merlot", "Cabernet Sauvignon", "Cabernet Franc", "Malbec", "Carignan", "Mourvedre", "Cinsault",
  "Duras", "Braucol", "Carmenere", "Sangiovese", "Corvina", "Rondinella", "Molinara", "Nero d'Avola", "Pinot Noir",
  "Frappato", "Malvasia Nera", "Negroamaro", "Primitivo"]);
const SPIRIT_RX = ub("whisk|\\brum\\b|umeshu|vodka|\\bgin\\b|liqueur|\\bsake\\b|tequila|macallan|langjiu|asahara|suteki|yuzu|\\byzu\\b|\\bchu\\b|baijiu|cognac", "i");
const NON_DRINK_RX = /water|barrique|baeren|pilsner|radler|cider/i;
const WINE_CAT_RX = /Blanville|Arjolle|Bordeaux|Biscardo|Gayrel|Corbi|Hebrard|Roquefort|La Vintage|Ferraud/i;

function grapeColour(grapes) {
  if (!grapes.length) return null;
  return grapes.some((g) => RED_GRAPES.has(g)) ? "red" : "white";
}
function extractGrapes(...texts) {
  const text = norm(texts.filter(Boolean).join(" "));
  const found = [];
  for (const [g, rx] of GRAPE_TRAITS) { const m = rx.exec(text); if (m) found.push([m.index, g]); }
  found.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
  const out = [];
  for (const [, g] of found) if (!out.includes(g)) out.push(g);
  if (out.includes("Cabernet Sauvignon") && out.includes("Cabernet Franc") && !/cabernet\s*sa?[ou]v|cab\.?\s*sauv/i.test(text)) {
    out.splice(out.indexOf("Cabernet Sauvignon"), 1);
  }
  return out;
}
function styleProfile(colour, grapes, name, sweet) {
  if (colour === "spirit") return null;
  const n = norm(name);
  const traits = grapes.filter((g) => TRAITS_BY_GRAPE[g]).map((g) => TRAITS_BY_GRAPE[g]);
  if (!traits.length) return null;
  const avg = (k) => pyRound(traits.reduce((s, t) => s + (t[k] ?? 0), 0) / traits.length);
  const prof = { body: Math.max(1, avg("body")), tannin: avg("tannin"), acidity: Math.max(1, avg("acidity")),
    sweetness: Math.max(...traits.map((t) => t.sweetness ?? 0)) };
  if (["white", "rose", "sparkling"].includes(colour)) prof.tannin = colour !== "rose" ? 0 : Math.min(prof.tannin, 1);
  if (sweet) prof.sweetness = 2;
  if (n.includes("amarone")) Object.assign(prof, { body: 5, tannin: 4, sweetness: 1 });
  let flavours = [], pairings = [];
  for (const t of traits) {
    for (const v of t.flavours) if (!flavours.includes(v)) flavours.push(v);
    for (const v of t.pairings) if (!pairings.includes(v)) pairings.push(v);
  }
  if (n.includes("amarone")) flavours = ["dried-fruit", ...flavours.filter((f) => f !== "dried-fruit")];
  if (!pairings.length) pairings = [...(PAIRING_DEFAULT[colour] || [])];
  return { profile: prof, flavours: flavours.slice(0, 4), pairings: pairings.slice(0, 4) };
}
function colourOf(name) {
  const n = norm(name);
  for (const [key, rx] of COLOURS) if (rx.test(n)) return key;
  return null;
}

// ---- One Odoo product -> one variant of a wine ---------------------------------------------------
export function parse(o) {
  const name = String(o.name).replace(/\s+/g, " ").trim();
  const n = norm(name);
  const cat = o.category || "";
  const desc = o.desc || "";
  const isSpirit = cat.startsWith("SPIRITS");
  if (NOT_WINE_CATS.test(cat) && !isSpirit) return null;
  if (NON_DRINK_RX.test(name)) return null; // water, beer, cider, empty barrels
  let colour;
  if (isSpirit || SPIRIT_RX.test(name)) colour = "spirit";
  else {
    colour = colourOf(name) || grapeColour(extractGrapes(desc).length ? extractGrapes(desc) : extractGrapes(name));
    if (!colour) {
      const byCat = WINE_CAT_RX.test(cat) && !cat.includes("Partners");
      const byName = cat.includes("Partners");
      colour = byCat || byName ? "other" : null;
    }
    if (!colour) return null;
  }
  const years = [...name.matchAll(ub("\\b(19|20)\\d{2}\\b", "g"))];
  const year = years.length ? years[years.length - 1] : null;
  const magnum = /magnum|1[.,]5\s*l/.test(n);
  const size = magnum ? 150 : isSpirit ? 70 : 75;
  const lines = desc.split("\n").map((l) => l.trim()).filter(Boolean);
  let producer = null, appellation = null, grapes = [];
  if (lines.length) {
    const head = lines[0].split(",").map((p) => p.trim());
    let gline;
    if (lines.length > 1 || ["domaine", "chateau", "vignoble", "dom "].some((k) => lines[0].toLowerCase().includes(k))) {
      producer = head[0];
      appellation = head.slice(1).join(", ") || null;
      gline = lines.length > 1 ? lines[1] : "";
    } else gline = lines[0];
    if (gline.includes(" - ") && !/A[OP]C|AOP|IGP/.test(gline.split(" - ")[0])) {
      appellation = appellation || gline.split(" - ").slice(1).join(" - ");
      gline = gline.split(" - ")[0];
    }
    grapes = gline.split(/[,/;]| - /).map((g) => g.trim()).filter((g) => g && g.length < 28).map(title);
  }
  let base = name;
  base = base.replace(/\(?magnum[^)]*\)?|1[.,]5\s*l/gi, "");
  if (year) base = base.slice(0, year.index) + base.slice(year.index + year[0].length);
  base = base.replace(ub("\\bvintage\\b", "gi"), "");
  base = base.replace(/semi\s*-?\s*sweet(\s+wine)?/gi, "");
  base = base.trim().replace(ub("\\bwine\\b$", "i"), "");
  base = base.replace(ub("\\b(red|white|ros[eé]|rouge|blanc)\\b", "gi"), "");
  base = base.replace(/\s*-\s*(-\s*)*/g, " - ").replace(/^[ -]+|[ -]+$/g, "");
  base = base.replace(/\s+/g, " ");
  const sweet = /semi\s*-?\s*sweet/.test(n) ? "semi-sweet" : null;
  if (isSpirit) { producer = "Domaine Francis Abecassis"; appellation = "Cognac Fine Bois"; }
  else {
    if (producer && /^(aop|aoc|igp|igt|haut|cote|saint|st\b)/.test(norm(producer))) {
      appellation = [producer, appellation].filter(Boolean).join(", ");
      producer = null;
    }
    if (!producer && /^(chateau|domaine|clos)\b/.test(norm(base))) producer = base.split(" - ")[0];
    producer = producer ? cleanProducer(producer) : null;
    if (producer && /^(aop|aoc|igp)/.test(norm(producer))) { appellation = appellation || producer; producer = null; }
    appellation = cleanAppellation(appellation);
    grapes = extractGrapes(desc).length ? extractGrapes(desc) : extractGrapes(name);
  }
  return { oid: o.id, sku: o.sku || null, barcode: o.barcode || null, odoo_name: o.name, base, colour, producer, appellation,
    grapes, sweet, year: year ? Number(year[0]) : null, size, price: o.price, in_stock: (o.stock || 0) > 0, category: cat, name };
}

// ---- Group variants into wines -------------------------------------------------------------------
export function buildCatalogue(items) {
  const groups = new Map();
  const skipped = [];
  for (const o of items) {
    const p = parse(o);
    if (!p) { skipped.push(o); continue; }
    const key = [slug(p.base), p.colour].join("|"); // vintages labelled semi-sweet stay with the same wine
    let g = groups.get(key);
    if (!g) {
      g = { id: slug(p.base) + "-" + p.colour, name: p.base, colour: p.colour,
        producer: p.producer, appellation: p.appellation, grapes: p.grapes, sweet: p.sweet,
        source: p.category.split(" / ")[0], variants: [], _names: [] };
      groups.set(key, g);
    }
    g.sweet = g.sweet || p.sweet;
    g.producer = g.producer || p.producer;
    g.appellation = g.appellation || p.appellation;
    g.grapes = g.grapes.length ? g.grapes : p.grapes;
    g._names.push(norm(p.name));
    g.variants.push({ id: p.oid, sku: p.sku, barcode: p.barcode, odoo_name: p.odoo_name, year: p.year, size: p.size, price: p.price, in_stock: p.in_stock });
  }
  const wines = [];
  for (const g of groups.values()) {
    const hit = IMAGES.find(([kw]) => g._names.some((n) => n.includes(kw)) || norm(g.name).includes(kw));
    g.image = hit ? "images/wines/c-" + hit[1] : null; // other photos are attached by hand (see README)
    Object.assign(g, styleProfile(g.colour, g.grapes, g.name, g.sweet) || {});
    delete g._names;
    wines.push(g);
  }
  return { wines, skipped };
}
