#!/usr/bin/env python3
"""Build data/wines.json (public catalogue) from an Odoo product export.

Usage: python3 scripts/build-wines.py path/to/odoo-export.json

Input: JSON list with id, name, price, category, desc, stock (see notes in README).
Output keeps only public-safe fields: no cost, no SKU/barcode, no stock counts
(only an in-stock flag). Odoo stays the system of record; this is a read-only
discovery snapshot. Re-run whenever the catalogue changes.
"""
import json, re, sys, unicodedata, collections, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "wines.json"
INFO_FILE = ROOT / "data" / "wine-info.json"
INFO = json.load(open(INFO_FILE, encoding="utf-8")) if INFO_FILE.exists() else {}

# Existing bottle photos in images/, matched by keyword in the product name.
IMAGES = [
    ("amarone riserva", "amarone-riserva.png"), ("amarone", "amarone-2015.png"),
    ("blason d'issan", "blason-issan.png"), ("calypso", "calypso.png"),
    ("xo elite", "cognac-leyrat-xo-elite.png"), ("leyrat xo", "cognac-leyrat-xo.png"),
    ("leyrat vs", "cognac-leyrat-vs.png"), ("cabernet, syrah", "equinox-cabsyrah.png"),
    ("equinox - merlot", "equinox-merlot.png"), ("faugeres", "faugeres.png"),
    ("glory", "glory-extra.png"), ("graveyres", "graveyres.png"),
    ("perle noire", "perle-noire.png"), ("prosecco", "prosecco-millesimato.png"),
    ("saint nicolas", "st-nicolas.png"), ("st nicolas", "st-nicolas.png"),
]
COLOURS = [("sparkling", r"sparkling|brut|prosecco|champagne|cremant|crémant"),
           ("rose", r"ros[eé]"), ("white", r"white|blanc"), ("red", r"\bred\b|rouge")]
NOT_WINE_CATS = re.compile(r"Others Products|Accessory|Glass|Opener|FOODS", re.I)


PRODUCERS = ["Domaine de l'Arjolle", "Baglio Gibellina", "Biscardo", "Vignobles Gayrel", "Vignobles Benito",
             "Domaine de Blanville", "Dom Brial", "P. Ferraud & Fils", "Chateau Roquefort", "Hebrard",
             "Domaine Francis Abecassis", "Casato Mastino", "Baronie Coraldo"]
GRAPES = ["Syrah", "Grenache", "Merlot", "Cabernet Sauvignon", "Cabernet Franc", "Carignan", "Mourvedre", "Cinsault",
          "Chardonnay", "Sauvignon", "Viognier", "Muscat", "Muscat Petit Grain", "Marselan", "Malbec", "Pinot Noir",
          "Pinot Nero", "Nero D'Avola", "Sangiovese", "Corvina", "Rondinella", "Molinara", "Glera", "Braucol",
          "Vermentino", "Grenache Blanc", "Rolle", "Pinot Grigio", "Garganega", "Trebbiano", "Negroamaro", "Primitivo"]
APPELLATIONS = [("cote de tongue", "Cotes de Thongue"), ("cote des tongues", "Cotes de Thongue"),
                ("della vapolicella", "della Valpolicella"), ("della valpolicella", "della Valpolicella"),
                ("pay d'oc", "Pays d'Oc"), ("pay c'oc", "Pays d'Oc"), ("pays d'oc", "Pays d'Oc"),
                ("pouillac", "Pauillac"), ("gres de montpellier", "Gres de Montpellier")]


def closest(value, choices, cutoff=0.75):
    import difflib
    m = difflib.get_close_matches(norm(value), [norm(c) for c in choices], n=1, cutoff=cutoff)
    return next((c for c in choices if norm(c) == m[0]), None) if m else None


def clean_producer(raw):
    raw = (raw or "").strip(" .")
    # strip trailing appellation fragments such as "Cognac fine Bois - Domaine X"
    if " - " in raw:
        raw = raw.split(" - ")[0] if closest(raw.split(" - ")[0], PRODUCERS, 0.8) else raw.split(" - ")[-1]
    return closest(raw, PRODUCERS, 0.72) or raw.title().replace("De ", "de ").replace("Du ", "du ")


def clean_appellation(raw):
    raw = (raw or "").strip(" .,-")
    low = norm(raw)
    for bad, good in APPELLATIONS:
        low = re.sub(re.escape(bad), good.lower(), low)
    if low == norm(raw) and not raw:
        return None
    out = raw
    for bad, good in APPELLATIONS:
        out = re.sub(re.escape(bad), good, out, flags=re.I)
    return out or None


# --- Grape knowledge: canonical name -> (regex on normalised text, style traits) -------------------------
# Traits are indicative grape-typical styles (not producer tasting notes): body/tannin/acidity 1-5,
# sweetness 0 (dry) - 4 (sweet). flavours / pairings are translation keys used by js/catalogue.js.
GRAPE_TRAITS = {
    "Syrah":              (r"syrah|shiraz",                   dict(body=4, tannin=4, acidity=3, flavours=["black-fruit", "pepper", "spice"], pairings=["red-meat", "grilled", "charcuterie"])),
    "Grenache":           (r"grenache(?! blanc)|garnacha",    dict(body=4, tannin=2, acidity=2, flavours=["red-fruit", "spice", "herbal"], pairings=["grilled", "poultry", "charcuterie"])),
    "Merlot":             (r"merlot",                         dict(body=3, tannin=3, acidity=3, flavours=["red-fruit", "plum", "soft-spice"], pairings=["poultry", "pasta", "cheese"])),
    "Cabernet Sauvignon": (r"cabernet\s*sa?[ou]v[ig]+n|cab\.?\s*sauv|cabernet(?!\s*franc)(?!\s*sauv)", dict(body=5, tannin=5, acidity=4, flavours=["black-fruit", "cedar", "herbal"], pairings=["red-meat", "grilled", "cheese"])),
    "Cabernet Franc":     (r"cabernet\s*franc|cab\.?\s*franc", dict(body=3, tannin=3, acidity=4, flavours=["red-fruit", "herbal", "pepper"], pairings=["poultry", "red-meat", "cheese"])),
    "Malbec":             (r"malbec|cot\b|auxerrois",        dict(body=4, tannin=4, acidity=3, flavours=["black-fruit", "plum", "spice"], pairings=["red-meat", "grilled"])),
    "Carignan":           (r"carignan",                       dict(body=4, tannin=4, acidity=4, flavours=["black-fruit", "earthy", "spice"], pairings=["charcuterie", "grilled"])),
    "Mourvedre":          (r"mourv[eè]dre|mouvedre|monastrell", dict(body=5, tannin=5, acidity=3, flavours=["black-fruit", "earthy", "spice"], pairings=["red-meat", "grilled"])),
    "Cinsault":           (r"cinsault|cinsaut",               dict(body=2, tannin=2, acidity=3, flavours=["red-fruit", "floral"], pairings=["poultry", "aperitif", "salad"])),
    "Duras":              (r"duras",                          dict(body=3, tannin=4, acidity=3, flavours=["red-fruit", "pepper"], pairings=["red-meat", "charcuterie"])),
    "Braucol":            (r"braucol|fer servadou",           dict(body=3, tannin=4, acidity=4, flavours=["red-fruit", "pepper", "herbal"], pairings=["charcuterie", "grilled"])),
    "Carmenere":          (r"carmenere",                      dict(body=4, tannin=4, acidity=3, flavours=["black-fruit", "herbal", "pepper"], pairings=["red-meat", "grilled"])),
    "Sangiovese":         (r"sangiovese",                     dict(body=3, tannin=4, acidity=4, flavours=["red-fruit", "herbal", "earthy"], pairings=["pasta", "red-meat", "cheese"])),
    "Corvina":            (r"corvina|corvinone",              dict(body=4, tannin=3, acidity=4, flavours=["red-fruit", "dried-fruit", "spice"], pairings=["red-meat", "cheese", "pasta"])),
    "Rondinella":         (r"rondi",                          dict(body=3, tannin=3, acidity=3, flavours=["red-fruit", "floral"], pairings=["pasta", "cheese"])),
    "Molinara":           (r"moli",                           dict(body=2, tannin=2, acidity=4, flavours=["red-fruit", "floral"], pairings=["pasta", "aperitif"])),
    "Nero d'Avola":       (r"nero d.?avola",                  dict(body=4, tannin=4, acidity=3, flavours=["black-fruit", "plum", "spice"], pairings=["red-meat", "grilled", "pasta"])),
    "Pinot Noir":         (r"pinot (nero|noir)",              dict(body=2, tannin=2, acidity=4, flavours=["red-fruit", "floral", "earthy"], pairings=["poultry", "fish", "cheese"])),
    "Frappato":           (r"frappato",                       dict(body=2, tannin=2, acidity=3, flavours=["red-fruit", "floral"], pairings=["aperitif", "poultry", "fish"])),
    "Malvasia Nera":      (r"malvasia nera",                  dict(body=3, tannin=3, acidity=3, flavours=["black-fruit", "spice"], pairings=["pasta", "red-meat"])),
    "Negroamaro":         (r"negroamaro",                     dict(body=4, tannin=4, acidity=3, flavours=["black-fruit", "earthy"], pairings=["red-meat", "pasta"])),
    "Chardonnay":         (r"chardonn?(a|e)y?",               dict(body=3, tannin=0, acidity=3, flavours=["citrus", "stone-fruit", "butter"], pairings=["fish", "poultry", "seafood"])),
    "Sauvignon Blanc":    (r"sauvignon blanc|(?<!cabernet )(?<!cab )(?<!cab\.)sauvignon(?!\s*,?\s*(syrah|merlot))(?! cabernet)", dict(body=2, tannin=0, acidity=5, flavours=["citrus", "herbal", "tropical"], pairings=["seafood", "salad", "fish"])),
    "Viognier":           (r"viognier",                       dict(body=4, tannin=0, acidity=2, flavours=["stone-fruit", "floral", "tropical"], pairings=["spicy-asian", "poultry", "seafood"])),
    "Roussanne":          (r"rouss?ann?e",                    dict(body=4, tannin=0, acidity=3, flavours=["stone-fruit", "floral", "honey"], pairings=["fish", "poultry", "cheese"])),
    "Marsanne":           (r"mars+anne",                      dict(body=4, tannin=0, acidity=2, flavours=["stone-fruit", "floral", "honey"], pairings=["fish", "poultry"])),
    "Grenache Blanc":     (r"grenache blanc",                 dict(body=3, tannin=0, acidity=2, flavours=["stone-fruit", "herbal"], pairings=["seafood", "fish", "salad"])),
    "Rolle":              (r"\brolle\b|vermentino",         dict(body=3, tannin=0, acidity=4, flavours=["citrus", "herbal"], pairings=["seafood", "fish", "salad"])),
    "Semillon":           (r"semillon",                       dict(body=4, tannin=0, acidity=3, flavours=["stone-fruit", "honey", "citrus"], pairings=["fish", "poultry", "cheese"])),
    "Mauzac":             (r"mauzac",                         dict(body=2, tannin=0, acidity=4, flavours=["citrus", "stone-fruit"], pairings=["aperitif", "seafood"])),
    "Muscat":             (r"muscat|zibibbo|moscato",         dict(body=2, tannin=0, acidity=2, sweetness=2, flavours=["floral", "stone-fruit", "tropical"], pairings=["aperitif", "spicy-asian", "dessert"])),
    "Grillo":             (r"grillo",                         dict(body=3, tannin=0, acidity=4, flavours=["citrus", "stone-fruit"], pairings=["seafood", "fish", "pasta"])),
    "Garganega":          (r"garganega",                      dict(body=2, tannin=0, acidity=3, flavours=["citrus", "floral"], pairings=["seafood", "salad", "aperitif"])),
    "Pinot Grigio":       (r"pinot grigio",                   dict(body=2, tannin=0, acidity=3, flavours=["citrus", "stone-fruit"], pairings=["seafood", "salad", "aperitif"])),
    "Primitivo":          (r"primitivo|zinfandel",            dict(body=5, tannin=4, acidity=3, flavours=["black-fruit", "plum", "spice"], pairings=["red-meat", "grilled", "pasta"])),
    "Glera":              (r"glera|prosecco",                 dict(body=1, tannin=0, acidity=4, flavours=["citrus", "floral", "stone-fruit"], pairings=["aperitif", "seafood", "salad"])),
}
GRAPE_RX = [(g, re.compile(rx, re.I)) for g, (rx, _) in GRAPE_TRAITS.items()]
PAIRING_DEFAULT = {"red": ["red-meat", "cheese"], "white": ["fish", "salad"], "rose": ["salad", "aperitif"], "sparkling": ["aperitif"]}


RED_GRAPES = {"Syrah", "Grenache", "Merlot", "Cabernet Sauvignon", "Cabernet Franc", "Malbec", "Carignan", "Mourvedre", "Cinsault",
              "Duras", "Braucol", "Carmenere", "Sangiovese", "Corvina", "Rondinella", "Molinara", "Nero d'Avola", "Pinot Noir",
              "Frappato", "Malvasia Nera", "Negroamaro", "Primitivo"}
SPIRIT_RX = re.compile(r"whisk|\brum\b|umeshu|vodka|\bgin\b|liqueur|\bsake\b|tequila|macallan|langjiu|asahara|suteki|yuzu|\byzu\b|\bchu\b|baijiu|cognac", re.I)
NON_DRINK_RX = re.compile(r"water|barrique|baeren|pilsner|radler|cider", re.I)
# Supplier categories that only hold wine: a product there without a detectable colour is still a wine.
WINE_CAT_RX = re.compile(r"Blanville|Arjolle|Bordeaux|Biscardo|Gayrel|Corbi|Hebrard|Roquefort|La Vintage|Ferraud", re.I)
PARTNER_WINE_NAME_RX = re.compile(r"chateau|domaine|\bclos\b|cuv[e\u00e9]e|penfolds|\bcrest\b|rivesaltes", re.I)


def grape_colour(grapes):
    if not grapes:
        return None
    return "red" if any(g in RED_GRAPES for g in grapes) else "white"


def extract_grapes(*texts):
    """Known grape names found in the given texts, in order of first appearance."""
    text = norm(" ".join(t for t in texts if t))
    found = []
    for g, rx in GRAPE_RX:
        m = rx.search(text)
        if m:
            found.append((m.start(), g))
    found.sort()
    out = []
    for _, g in found:
        if g not in out:
            out.append(g)
    if "Cabernet Sauvignon" in out and "Cabernet Franc" in out and not re.search(r"cabernet\s*sa?[ou]v|cab\.?\s*sauv", text):
        out.remove("Cabernet Sauvignon")
    return out


def style_profile(colour, grapes, name, sweet):
    """Average the grape traits into a wine-level profile; None for spirits / unknown grapes."""
    if colour == "spirit":
        return None
    n = norm(name)
    traits = [GRAPE_TRAITS[g][1] for g in grapes if g in GRAPE_TRAITS]
    if not traits:
        return None
    avg = lambda k: round(sum(t.get(k, 0) for t in traits) / len(traits))
    prof = dict(body=max(1, avg("body")), tannin=avg("tannin"), acidity=max(1, avg("acidity")),
                sweetness=max(t.get("sweetness", 0) for t in traits))
    if colour in ("white", "rose", "sparkling"):
        prof["tannin"] = 0 if colour != "rose" else min(prof["tannin"], 1)
    if sweet:
        prof["sweetness"] = 2
    if "amarone" in n:
        prof.update(body=5, tannin=4, sweetness=1)
    flavours, pairings = [], []
    for t in traits:
        for key, bucket in (("flavours", flavours), ("pairings", pairings)):
            for v in t[key]:
                if v not in bucket:
                    bucket.append(v)
    if "amarone" in n:
        flavours = ["dried-fruit"] + [f for f in flavours if f != "dried-fruit"]
    if not pairings:
        pairings = list(PAIRING_DEFAULT.get(colour, []))
    return dict(profile=prof, flavours=flavours[:4], pairings=pairings[:4])


def norm(s):
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", norm(s)).strip("-")


def colour_of(name, desc):
    n = norm(name)
    for key, rx in COLOURS:
        if re.search(rx, n):
            return key
    return None


def parse(o):
    name = re.sub(r"\s+", " ", o["name"]).strip()
    n = norm(name)
    cat = o["category"]
    is_spirit = cat.startswith("SPIRITS")
    if NOT_WINE_CATS.search(cat) and not is_spirit:
        return None
    if NON_DRINK_RX.search(name):
        return None  # water, beer, cider, empty barrels: not part of the wine catalogue
    if is_spirit or SPIRIT_RX.search(name):
        colour = "spirit"
    else:
        colour = colour_of(name, o["desc"]) or grape_colour(extract_grapes(o["desc"]) or extract_grapes(name))
        if not colour:
            by_cat = WINE_CAT_RX.search(cat) and "Partners" not in cat
            by_name = "Partners" in cat  # partner catalogue: beer, cider and water are already filtered out above
            colour = "other" if (by_cat or by_name) else None  # a wine whose colour Odoo doesn't tell us
        if not colour:
            return None
    years = list(re.finditer(r"\b(19|20)\d{2}\b", name))
    year = years[-1] if years else None
    magnum = bool(re.search(r"magnum|1[.,]5\s*l", n))
    size = 150 if magnum else (70 if is_spirit else 75)
    lines = [l.strip() for l in o["desc"].split("\n") if l.strip()]
    producer, appellation, grapes = None, None, []
    if lines:
        head = [p.strip() for p in lines[0].split(",")]
        if len(lines) > 1 or any(k in lines[0].lower() for k in ("domaine", "chateau", "vignoble", "dom ")):
            producer = head[0]
            appellation = ", ".join(head[1:]) or None
            gline = lines[1] if len(lines) > 1 else ""
        else:
            gline = lines[0]
        if " - " in gline and not re.search(r"A[OP]C|AOP|IGP", gline.split(" - ")[0]):
            appellation = appellation or gline.split(" - ", 1)[1]
            gline = gline.split(" - ")[0]
        grapes = [g.strip().title() for g in re.split(r"[,/;]| - ", gline) if g.strip() and len(g.strip()) < 28]
    # base name: strip vintage, size, colour words and separators
    base = name
    base = re.sub(r"\(?magnum[^)]*\)?|1[.,]5\s*l", "", base, flags=re.I)
    if year:
        base = base[:year.start()] + base[year.end():]
    base = re.sub(r"\bvintage\b", "", base, flags=re.I)
    base = re.sub(r"semi\s*-?\s*sweet(\s+wine)?", "", base, flags=re.I)
    base = re.sub(r"\bwine\b$", "", base.strip(), flags=re.I)
    base = re.sub(r"\b(red|white|ros[eé]|rouge|blanc)\b", "", base, flags=re.I)
    base = re.sub(r"\s*-\s*(-\s*)*", " - ", base).strip(" -")
    base = re.sub(r"\s+", " ", base)
    sweet = "semi-sweet" if re.search(r"semi\s*-?\s*sweet", n) else None
    if is_spirit:
        producer, appellation = "Domaine Francis Abecassis", "Cognac Fine Bois"
    else:
        if producer and re.match(r"(aop|aoc|igp|igt|haut|cote|saint|st\b)", norm(producer)):
            appellation = ", ".join(x for x in (producer, appellation) if x)
            producer = None
        if not producer and re.match(r"(chateau|domaine|clos)\b", norm(base)):
            producer = base.split(" - ")[0]
        producer = clean_producer(producer) if producer else None
        if producer and norm(producer).startswith(("aop", "aoc", "igp")):
            appellation, producer = appellation or producer, None
        appellation = clean_appellation(appellation)
        grapes = extract_grapes(o["desc"]) or extract_grapes(name)
    return dict(oid=o["id"], sku=o.get("sku") or None, barcode=o.get("barcode") or None, odoo_name=o["name"],
                base=base, colour=colour, producer=producer, appellation=appellation, grapes=grapes,
                sweet=sweet, year=int(year.group(0)) if year else None, size=size,
                price=o["price"], in_stock=(o["stock"] or 0) > 0, category=cat, name=name)


def main(src):
    items = json.load(open(src))
    groups = collections.OrderedDict()
    skipped = 0
    left_out = []
    for o in items:
        p = parse(o)
        if not p:
            skipped += 1
            left_out.append(o)
            continue
        key = (slug(p["base"]), p["colour"], p["sweet"])
        g = groups.setdefault(key, dict(
            id=slug(p["base"]) + "-" + p["colour"] + ("-" + p["sweet"] if p["sweet"] else ""),
            name=p["base"], colour=p["colour"], producer=p["producer"], appellation=p["appellation"],
            grapes=p["grapes"], sweet=p["sweet"], source=p["category"].split(" / ")[0], variants=[], _names=[]))
        g["producer"] = g["producer"] or p["producer"]
        g["appellation"] = g["appellation"] or p["appellation"]
        g["grapes"] = g["grapes"] or p["grapes"]
        g["_names"].append(norm(p["name"]))
        g["variants"].append(dict(id=p["oid"], sku=p["sku"], barcode=p["barcode"], odooName=p["odoo_name"],
                                  year=p["year"], size=p["size"], price=p["price"], inStock=p["in_stock"]))
    wines = []
    for g in groups.values():
        g["variants"].sort(key=lambda v: (v["size"], -(v["year"] or 0), v["sku"] or ""))
        img = next((f for kw, f in IMAGES if any(kw in n for n in g["_names"]) or kw in norm(g["name"])), None)
        priced = [v["price"] for v in g["variants"] if v["price"] > 0]
        g["image"] = ("images/wines/c-" + img) if img else None  # normalised copy, see scripts/normalize-wine-images.py
        if not g["image"]:
            # Prefer the shop's own photo: in-stock, newest 75cl first.
            for v in sorted(g["variants"], key=lambda v: (not v["inStock"], v["size"] != 75, -(v["year"] or 0))):
                found = sorted((ROOT / "images" / "wines").glob(f"{v['id']}.*"))
                if found:
                    g["image"] = "images/wines/" + found[0].name
                    break
        g.update(style_profile(g["colour"], g["grapes"], g["name"], g["sweet"]) or {})
        extra = INFO.get(g["id"])  # researched notes/awards from data/wine-info.json
        if extra:
            g.update({k: extra[k] for k in ("notes", "notesSource", "awards") if k in extra})
        g["priceFrom"] = min(priced) if priced else None
        g["inStock"] = any(v["inStock"] for v in g["variants"])
        del g["_names"]
        wines.append(g)
    wines.sort(key=lambda w: (not w["inStock"], w["colour"] == "spirit", w["name"].lower()))
    OUT.parent.mkdir(exist_ok=True)
    json.dump(dict(generated=__import__("datetime").date.today().isoformat(), wines=wines),
              open(OUT, "w"), ensure_ascii=False, indent=1)
    kept = sum(len(w["variants"]) for w in wines)
    assert kept + skipped == len(items), "every Odoo product must be either kept or deliberately skipped"
    print(f"{kept} Odoo products kept as variants; skipped (not wine/spirits, or colour unknown):")
    for o in left_out:
        if "Others Products" not in o["category"]:
            print("   ", o.get("sku"), "|", o["name"], "|", o["category"])
    c = collections.Counter(w["colour"] for w in wines)
    print(f"{len(items)} products -> {len(wines)} wines ({skipped} skipped). By colour: {dict(c)}")
    print("with image:", sum(1 for w in wines if w["image"]), " with grapes:", sum(1 for w in wines if w["grapes"]),
          " with producer:", sum(1 for w in wines if w["producer"]),
          " with profile:", sum(1 for w in wines if w.get("profile")),
          " with notes:", sum(1 for w in wines if w.get("notes")), " with awards:", sum(1 for w in wines if w.get("awards")))
    unknown = [k for k in INFO if not k.startswith("_") and k not in {w["id"] for w in wines}]
    if unknown:
        print("WARNING: wine-info.json ids not in the catalogue:", unknown)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else sys.exit(__doc__))
