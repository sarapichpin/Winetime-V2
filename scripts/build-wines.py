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
    colour = "spirit" if is_spirit else colour_of(name, o["desc"])
    if re.search(r"whisky|\brum\b|umeshu|vodka|\bgin\b|liqueur|\bsake\b|tequila", n):
        colour = "spirit"
    if not colour:
        return None  # water, soft drinks, undescribed non-wine items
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
        grapes = [closest(g, GRAPES, 0.8) or g for g in grapes]
        grapes = list(dict.fromkeys(grapes))
    return dict(base=base, colour=colour, producer=producer, appellation=appellation, grapes=grapes,
                sweet=sweet, year=int(year.group(0)) if year else None, size=size,
                price=o["price"], in_stock=(o["stock"] or 0) > 0, category=cat, name=name)


def main(src):
    items = json.load(open(src))
    groups = collections.OrderedDict()
    skipped = 0
    for o in items:
        p = parse(o)
        if not p:
            skipped += 1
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
        g["variants"].append(dict(year=p["year"], size=p["size"], price=p["price"], inStock=p["in_stock"]))
    wines = []
    for g in groups.values():
        g["variants"].sort(key=lambda v: (v["size"], -(v["year"] or 0)))
        img = next((f for kw, f in IMAGES if any(kw in n for n in g["_names"]) or kw in norm(g["name"])), None)
        priced = [v["price"] for v in g["variants"] if v["price"] > 0]
        g["image"] = ("images/" + img) if img else None
        g["priceFrom"] = min(priced) if priced else None
        g["inStock"] = any(v["inStock"] for v in g["variants"])
        del g["_names"]
        wines.append(g)
    wines.sort(key=lambda w: (not w["inStock"], w["colour"] == "spirit", w["name"].lower()))
    OUT.parent.mkdir(exist_ok=True)
    json.dump(dict(generated=__import__("datetime").date.today().isoformat(), wines=wines),
              open(OUT, "w"), ensure_ascii=False, indent=1)
    c = collections.Counter(w["colour"] for w in wines)
    print(f"{len(items)} products -> {len(wines)} wines ({skipped} skipped). By colour: {dict(c)}")
    print("with image:", sum(1 for w in wines if w["image"]), " with grapes:", sum(1 for w in wines if w["grapes"]),
          " with producer:", sum(1 for w in wines if w["producer"]))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else sys.exit(__doc__))
