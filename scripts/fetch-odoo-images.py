#!/usr/bin/env python3
"""Download the shop's own product photos into images/wines/<odoo-product-id>.<ext>.

Reads data/wines.json for the Odoo product ids, fetches the public shop image for each one and
skips Odoo's grey placeholder (the image shared by most products). Safe to re-run; run
scripts/build-wines.py afterwards so wines.json points at the photos. These are Winetime's own
images, served by its own shop.  Usage: python3 scripts/fetch-odoo-images.py
"""
import json, subprocess, hashlib, collections, pathlib, concurrent.futures as cf

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "images" / "wines"
SHOP = "https://winetime-asia.odoo.com"
OUT.mkdir(parents=True, exist_ok=True)
wines = json.load(open(ROOT / "data" / "wines.json"))["wines"]
ids = sorted({v["id"] for w in wines for v in w["variants"]})


def fetch(i):
    r = subprocess.run(["curl", "-s", "-L", "--max-time", "30", f"{SHOP}/web/image/product.product/{i}/image_512"], capture_output=True)
    return i, r.stdout


with cf.ThreadPoolExecutor(8) as ex:
    data = dict(ex.map(fetch, ids))
def ext_of(b):
    if b[:4] == b"\x89PNG": return "png"
    if b[:3] == b"\xff\xd8\xff": return "jpg"
    if b[:4] == b"RIFF" and b[8:12] == b"WEBP": return "webp"
    return None


digest = {i: hashlib.md5(b).hexdigest() for i, b in data.items() if ext_of(b)}
placeholder, n = collections.Counter(digest.values()).most_common(1)[0]
assert n > len(ids) * 0.3, "could not identify Odoo's placeholder image"
kept = 0
for f in OUT.glob("*.*"):
    f.unlink()
for i, h in digest.items():
    if h != placeholder:
        (OUT / f"{i}.{ext_of(data[i])}").write_bytes(data[i])
        kept += 1
print(f"{len(ids)} products, {n} use the placeholder, {kept} real photos saved to images/wines/")
