#!/usr/bin/env python3
"""Give every wine photo the same bottle size.

The shop photos are all 512x512 but the bottle fills a different share of each
canvas. This trims each photo to its content, scales it so the bottle is a fixed
height (or a fixed width for wide items such as bag-in-box), and centres it on a
transparent 512x512 canvas with the same bottom line. Safe to re-run.

Needs Pillow (pip install pillow). Run after scripts/fetch-odoo-images.py.
"""
import glob, os, sys
from PIL import Image, ImageChops, ImageDraw

DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "images", "wines")
SIZE = 512
BOTTLE_H = 464      # target bottle height, same as the Domaine de l'Arjolle photos
MAX_W = 340         # wide items (boxes) never exceed this
BOTTOM = 488        # y of the bottle base


def cut_background(im):
    """Make the flat (usually white) backdrop transparent so the bottle sits on
    the card colour instead of in a white box. Works from the image edges inward,
    through transparent and near-white pixels alike, so it never eats the bottle."""
    im = im.convert("RGBA")
    white = Image.new("RGBA", im.size, (255, 255, 255, 255))
    flat = Image.alpha_composite(white, im).convert("RGB")   # transparent -> white
    marker = (255, 0, 255)
    for xy in ((0, 0), (im.width - 1, 0), (0, im.height - 1), (im.width - 1, im.height - 1)):
        if flat.getpixel(xy) != marker:
            ImageDraw.floodfill(flat, xy, marker, thresh=28)
    mask = flat.point(lambda v: v)  # keep RGB
    r, g, b = flat.split()
    is_bg = ImageChops.multiply(ImageChops.multiply(r.point(lambda v: 255 if v == 255 else 0),
                                                   g.point(lambda v: 255 if v == 0 else 0)),
                                b.point(lambda v: 255 if v == 255 else 0))
    alpha = im.split()[3]
    alpha = ImageChops.multiply(alpha, is_bg.point(lambda v: 0 if v else 255))
    im.putalpha(alpha)
    return im


def content_bbox(im):
    return im.split()[3].point(lambda v: 255 if v > 20 else 0).getbbox()


def curated_copies():
    """The hand-picked bottle PNGs in images/ (also used on the home page) stay
    untouched; normalised copies go to images/wines/c-<name>.png for the catalogue."""
    top = os.path.join(DIR, "..")
    for f in sorted(glob.glob(os.path.join(top, "*.png"))):
        im = Image.open(f).convert("RGBA")
        if im.size[0] < 64 or im.size[1] < 64:
            continue
        yield f, os.path.join(DIR, "c-" + os.path.basename(f))


def main():
    dry = "--dry" in sys.argv
    for src, dst in curated_copies():
        if not dry:
            Image.open(src).convert("RGBA").save(dst)
    for f in sorted(glob.glob(os.path.join(DIR, "*"))):
        ext = os.path.splitext(f)[1].lower()
        if ext not in (".png", ".jpg", ".jpeg", ".webp"):
            continue
        im = cut_background(Image.open(f))
        box = content_bbox(im)
        if not box:
            continue
        crop = im.crop(box)
        w, h = crop.size
        scale = min(BOTTLE_H / h, MAX_W / w)
        nw, nh = max(1, round(w * scale)), max(1, round(h * scale))
        crop = crop.resize((nw, nh), Image.LANCZOS)
        canvas = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
        canvas.paste(crop, ((SIZE - nw) // 2, BOTTOM - nh), crop)
        name = os.path.basename(f)
        if dry:
            print(name, "was", (box[2] - box[0], box[3] - box[1]), "now", (nw, nh))
            continue
        # JPEGs have no alpha: flatten on the card colour and keep the extension
        if ext in (".jpg", ".jpeg"):
            flat = Image.new("RGB", (SIZE, SIZE), (247, 246, 242))
            flat.paste(canvas, mask=canvas.split()[3])
            flat.save(f, quality=92)
        elif ext == ".webp":
            canvas.save(f, quality=92)
        else:
            canvas.save(f, optimize=True)
    print("done")


if __name__ == "__main__":
    main()
