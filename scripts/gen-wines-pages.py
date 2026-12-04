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
             intro="Search by name, producer or grape, filter by style, then open any wine to see its vintages and sizes. Add bottles to your cart and send us an order request, or buy directly on the Winetime shop.",
             search="Search", filters="Wine filters",
             qtitle="Not sure what to pick?", qtext="Answer 6 quick questions and we will match you with wines in stock.", qgo="Take the taste quiz", qclear="Forget my taste"),
    "fr": dict(home="Accueil", crumb="Nos vins", eyebrow="Nos vins",
               title="Nos vins — Découvrez la collection Winetime | Winetime Asia",
               desc="Découvrez la collection Winetime : rouges, blancs, rosés, pétillants et spiritueux de vignerons artisans de France et d’Italie. Recherchez, filtrez et achetez sur notre boutique.",
               h1="Découvrez notre collection de vins d’artisans",
               intro="Cherchez par nom, producteur ou cépage, filtrez par style, puis ouvrez un vin pour voir ses millésimes et formats. Ajoutez des bouteilles au panier et envoyez-nous une demande de commande, ou achetez directement sur la boutique Winetime.",
               search="Recherche", filters="Filtres",
               qtitle="Pas s\u00fbr de votre choix ?", qtext="R\u00e9pondez \u00e0 6 questions rapides et nous vous proposons des vins en stock.", qgo="Faire le quiz go\u00fbt", qclear="Effacer mon profil"),
    "zh": dict(home="首页", crumb="我们的葡萄酒", eyebrow="我们的葡萄酒",
               title="我们的葡萄酒 — 浏览 Winetime 精选系列 | Winetime Asia",
               desc="浏览 Winetime 葡萄酒系列：来自法国和意大利手工酿酒庄的红葡萄酒、白葡萄酒、桃红酒、气泡酒和烈酒。搜索、筛选，并在我们的商店购买。",
               h1="探索我们的精选葡萄酒系列",
               intro="按名称、酿酒庄或葡萄品种搜索，按类型筛选，点击任意一款酒即可查看年份与规格。可将酒款加入购物车并向我们发送订购请求，或直接在 Winetime 商店购买。",
               search="搜索", filters="筛选",
               qtitle="不确定选哪款？", qtext="回答 6 个简单问题，我们为您匹配有货的葡萄酒。", qgo="做口味测试", qclear="清除我的口味"),
    "km": dict(home="ទំព័រដើម", crumb="ស្រារបស់យើង", eyebrow="ស្រារបស់យើង",
               title="ស្រារបស់យើង — ស្វែងរកបណ្តុំ Winetime | Winetime Asia",
               desc="ស្វែងរកបណ្តុំស្រា Winetime៖ ស្រាក្រហម ស្រាស ស្រារ៉ូសេ ស្រាពពុះ និងស្រាខ្លាំង ពីអ្នកផលិតសិប្បកម្មនៅបារាំង និងអ៊ីតាលី។ ស្វែងរក ចម្រោះ ហើយទិញនៅហាងរបស់យើង។",
               h1="ស្វែងយល់ពីបណ្តុំស្រាសិប្បកម្មរបស់យើង",
               intro="ស្វែងរកតាមឈ្មោះ អ្នកផលិត ឬទំពាំងបាយជូរ ចម្រោះតាមប្រភេទ រួចបើកស្រាណាមួយដើម្បីមើលឆ្នាំ និងទំហំ។ បញ្ចូលដបស្រាក្នុងកន្ត្រក ហើយផ្ញើសំណើបញ្ជាទិញមកយើង ឬទិញផ្ទាល់នៅហាង Winetime។",
               search="ស្វែងរក", filters="តម្រង",
               qtitle="មិនប្រាកដថាជ្រើសអ្វី?", qtext="ឆ្លើយសំណួរខ្លីៗ ៦ ហើយយើងនឹងណែនាំស្រាដែលមានក្នុងស្តុក។", qgo="ធ្វើតេស្តរសជាតិ", qclear="លុបចោលរសជាតិរបស់ខ្ញុំ"),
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
      <div class="quiz-cta">
        <div><h2>{c["qtitle"]}</h2><p>{c["qtext"]}</p></div>
        <div class="quiz-cta__actions">
          <button type="button" class="btn btn-primary" data-quiz-open>{c["qgo"]}</button>
          <button type="button" class="btn btn-ghost" data-quiz-clear hidden>{c["qclear"]}</button>
        </div>
      </div>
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
      <dialog class="wine-dialog quiz-dialog" data-quiz aria-label="{c["qgo"]}"></dialog>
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
    tail = re.sub(r'<script src="' + re.escape(depth) + r'js/site\.js\?v=(\d+)"></script>',
                  lambda m: (f'<script src="{depth}js/site.js?v={m.group(1)}"></script>\n'
                             f'<script src="{depth}js/wine-terms.js?v={m.group(1)}"></script>\n'
                             f'<script src="{depth}js/catalogue.js?v={m.group(1)}"></script>\n'
                             f'<script src="{depth}js/quiz.js?v={m.group(1)}"></script>'
                             f'\n<script src="{depth}js/cart.js?v={m.group(1)}"></script>'), tail)
    (folder / "wines.html").write_text(head + main_html(c, depth) + tail, encoding="utf-8")
    print("wrote", (folder / "wines.html").relative_to(ROOT))
