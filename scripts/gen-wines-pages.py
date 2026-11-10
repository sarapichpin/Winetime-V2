#!/usr/bin/env python3
"""Generate wines.html for each locale from that locale's vineyards.html shell.

Reuses the shell (head, analytics, header/footer mounts, scripts) so the pages stay in
sync with the rest of the site. Run from the repo root: python3 scripts/gen-wines-pages.py
Chrome strings for the catalogue UI live in js/catalogue.js; body copy lives here.
"""
import re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
COPY = {
    "": dict(home="Home", crumb="Wines", eyebrow="Our wines",
             title="Our Wines — Browse the Winetime Collection | Winetime Asia",
             desc="Browse the Winetime wine collection: reds, whites, rosés, sparkling and spirits from craft producers in France and Italy. Search, filter and buy on our shop.",
             h1="Discover our collection of craft wines",
             intro="Search by name, producer or grape, filter by style, then open any wine to see its vintages and sizes. Buying happens on the official Winetime shop.",
             search="Search", filters="Wine filters"),
    "fr": dict(home="Accueil", crumb="Nos vins", eyebrow="Nos vins",
               title="Nos vins — Découvrez la collection Winetime | Winetime Asia",
               desc="Découvrez la collection Winetime : rouges, blancs, rosés, pétillants et spiritueux de vignerons artisans de France et d’Italie. Recherchez, filtrez et achetez sur notre boutique.",
               h1="Découvrez notre collection de vins d’artisans",
               intro="Cherchez par nom, producteur ou cépage, filtrez par style, puis ouvrez un vin pour voir ses millésimes et formats. L’achat se fait sur la boutique officielle Winetime.",
               search="Recherche", filters="Filtres"),
    "zh": dict(home="首页", crumb="我们的葡萄酒", eyebrow="我们的葡萄酒",
               title="我们的葡萄酒 — 浏览 Winetime 精选系列 | Winetime Asia",
               desc="浏览 Winetime 葡萄酒系列：来自法国和意大利手工酿酒庄的红葡萄酒、白葡萄酒、桃红酒、气泡酒和烈酒。搜索、筛选，并在我们的商店购买。",
               h1="探索我们的精选葡萄酒系列",
               intro="按名称、酿酒庄或葡萄品种搜索，按类型筛选，点击任意一款酒即可查看年份与规格。购买请前往 Winetime 官方商店。",
               search="搜索", filters="筛选"),
    "km": dict(home="ទំព័រដើម", crumb="ស្រារបស់យើង", eyebrow="ស្រារបស់យើង",
               title="ស្រារបស់យើង — ស្វែងរកបណ្តុំ Winetime | Winetime Asia",
               desc="ស្វែងរកបណ្តុំស្រា Winetime៖ ស្រាក្រហម ស្រាស ស្រារ៉ូសេ ស្រាពពុះ និងស្រាខ្លាំង ពីអ្នកផលិតសិប្បកម្មនៅបារាំង និងអ៊ីតាលី។ ស្វែងរក ចម្រោះ ហើយទិញនៅហាងរបស់យើង។",
               h1="ស្វែងយល់ពីបណ្តុំស្រាសិប្បកម្មរបស់យើង",
               intro="ស្វែងរកតាមឈ្មោះ អ្នកផលិត ឬទំពាំងបាយជូរ ចម្រោះតាមប្រភេទ រួចបើកស្រាណាមួយដើម្បីមើលឆ្នាំ និងទំហំ។ ការទិញធ្វើនៅហាងផ្លូវការ Winetime។",
               search="ស្វែងរក", filters="តម្រង"),
}

def main_html(c, depth):
    return f'''<main id="main">

  <section class="page-hero" style="background-image: linear-gradient(100deg, rgba(26,26,26,0.85) 0%, rgba(26,26,26,0.6) 55%, rgba(51,51,51,0.4) 100%), url('{depth}images/collection-banner.jpg'); background-size: cover; background-position: center;">
    <div class="container">
      <div class="breadcrumb"><a href="index.html">{c["home"]}</a><span>/</span><span>{c["crumb"]}</span></div>
      <span class="eyebrow">{c["eyebrow"]}</span>
      <h1 style="max-width:26ch;">{c["h1"]}</h1>
    </div>
  </section>

  <section class="section section--tight">
    <div class="container" id="catalogue">
      <p style="max-width:70ch;color:var(--text-muted);margin-bottom:28px;">{c["intro"]}</p>
      <div class="catalogue-bar" role="search" aria-label="{c["filters"]}">
        <div class="catalogue-search"><label class="visually-hidden" for="wine-q">{c["search"]}</label><input id="wine-q" type="search" data-q autocomplete="off"></div>
        <div class="catalogue-chips" data-chips></div>
        <div class="catalogue-row">
          <select data-producer aria-label="Producer"></select>
          <select data-sort aria-label="Sort"></select>
          <label class="catalogue-toggle"><input type="checkbox" data-stock><span data-stock-label></span></label>
          <p class="catalogue-count" data-count aria-live="polite"></p>
        </div>
      </div>
      <div class="wine-grid" data-grid></div>
      <dialog class="wine-dialog" data-dialog aria-label="Wine details">
        <button type="button" class="icon-btn wine-dialog__close" data-dialog-close>&times;</button>
        <div class="wine-dialog__body" data-dialog-body></div>
      </dialog>
    </div>
  </section>

</main>

'''

for loc, c in COPY.items():
    folder = ROOT / loc if loc else ROOT
    src = (folder / "vineyards.html").read_text(encoding="utf-8")
    depth = "../" if loc else ""
    head, rest = src.split('<main id="main">', 1)
    tail = rest[rest.index('<div id="site-footer"></div>'):]
    head = head.replace("vineyards", "wines")
    head = re.sub(r"<title>.*?</title>", f"<title>{c['title']}</title>", head)
    head = re.sub(r'(<meta name="description" content=")[^"]*', lambda m: m.group(1) + c["desc"], head)
    head = head.replace('href="https://www.winetime.asia/wines"', 'href="https://www.winetime.asia/wines.html"')
    tail = tail.replace(f'<script src="{depth}js/site.js?v=36"></script>',
                        f'<script src="{depth}js/site.js?v=36"></script>\n<script src="{depth}js/catalogue.js?v=36"></script>')
    (folder / "wines.html").write_text(head + main_html(c, depth) + tail, encoding="utf-8")
    print("wrote", (folder / "wines.html").relative_to(ROOT))
