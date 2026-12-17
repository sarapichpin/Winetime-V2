# Winetime Asia — Website & PWA

A full redesign of [winetime-asia.odoo.com](https://winetime-asia.odoo.com/) as a fast, installable, static website — built with plain HTML/CSS/JS (no build step, no framework, no dependencies to install).

## Why the Shop still lives on Odoo

Every **Shop** link on this site (nav, footer, product cards, CTAs) points out to `https://winetime-asia.odoo.com/shop`, opening in a new tab. This is intentional: Odoo remains the system of record for inventory, pricing, checkout and **accounting**. This site is the marketing/discovery layer in front of it. The wine catalogue has a small **cart that sends an order request** (see below), but it never takes payment or confirms stock: staff confirm the order and create it in Odoo, so Odoo stays the only source of truth for orders.

## What's here

- `index.html` — Home: hero, interactive wine finder, feature highlights, "Coup de Cœur" product carousel, wedding teaser, testimonials, newsletter.
- `about.html` — Story, promise, timeline, team.
- `event-wedding.html` — Gold / Platinum / Diamond / Emerald packages + enquiry form.
- `bar-a-vin.html` — Wine bar concept, hours, reservations.
- `contact.html` — Contact form, info, map.
- `blog.html`, `forum.html` — Community landing pages (content pipeline coming soon).
- `cookie-policy.html`, `offline.html`, `404.html` — Support pages.
- `css/style.css` — Design system (brand tokens sampled from the official logo artwork: `#e63a1b` red, `#333333` charcoal).
- `js/site.js` — Shared header/footer injection, navigation, carousels, forms, cookie banner, PWA install prompt, service worker registration.
- `manifest.webmanifest`, `sw.js`, `icons/` — PWA: installable app, offline-friendly app-shell caching.
- `images/` — Licensed hero/banner photography (see **Images** below).
- `fr/`, `zh/`, `km/` — Full French, Simplified Chinese and Khmer translations (see **Languages** below).

## Wine catalogue

`wines.html` (and `fr/`, `zh/`, `km/` copies) is a searchable, filterable catalogue of the Odoo range: search by name/producer/grape, filter by style, producer and stock, open any wine to see its vintages and sizes. Each in-stock vintage has **Add to cart** plus an “or buy on the shop” link (`winetime-asia.odoo.com/shop?search=<sku>`); out-of-stock vintages only link to the shop.

- `data/wines.json` — the public snapshot the page loads. Wines are grouped from Odoo products (vintages and magnums become variants); every vintage/size keeps its Odoo identity unchanged (`id` = product.product id, `sku` = internal reference, `barcode`, exact `odooName`, price), and the Buy button searches the shop by that reference. Only public-safe fields are kept (no cost or stock counts, just an in-stock flag). Prices are USD. The build asserts that every Odoo product is either kept or deliberately skipped (accessories, glassware, food, beer/cider/water, barrels) and prints the skipped wine-category items for review.
- `scripts/build-wines.py <odoo-export.json>` — rebuilds `data/wines.json` from an Odoo product export (`name, price, category, desc, stock`). Re-run whenever the catalogue changes, then bump the `?v=` asset version and `CACHE_VERSION` in `sw.js`.
- `scripts/gen-wines-pages.py` — regenerates the four `wines.html` pages from each locale's `vineyards.html` shell.
- `js/catalogue.js` — rendering, filters, detail dialog, and the catalogue UI strings for the four locales (the Khmer text should be reviewed by a native speaker).
- **Style profiles** — `build-wines.py` derives body / tannin / acidity / sweetness, typical flavours and food pairings from each wine's grapes (`GRAPE_TRAITS`). They are grape-typical styles, labelled as such in the UI, never producer tasting notes. Wines whose grapes aren't known (and all spirits) have no profile. Tune the table in the script to change results.
- **Taste quiz / "Match for you"** — `js/quiz.js` asks 6 questions (colour, body, sweetness, flavours, food, budget) and recommends in-stock wines; `score()` in `js/catalogue.js` turns the answers into a 0-99 match shown on cards and in the detail dialog, with a "Best match for me" sort. Answers live only in the visitor's browser (`localStorage` key `wt-taste`); "Forget my taste" clears them. Vocabulary translations are in `js/wine-terms.js`.
- **Wine pages** — every wine has its own address, `wines.html#wine=<id>` (the `id` from `wines.json`), which opens its detail view directly. Use it for sharing, QR codes on shelves, and later for the scanner result. Opening a wine adds one history entry, so the phone's Back button closes it; “Copy link to this wine” (native share sheet on phones) is at the bottom of the detail view.
- **Cart / order request** — `js/cart.js`. The cart is kept in the visitor's browser only (`localStorage` key `wt-cart`, variant ids and quantities, shared across the four languages) and shown as a floating button. “Send my order request” opens a pre-filled email to `sale@winetime.asia` with each line (quantity, wine, vintage/size, Odoo internal reference, unit price), the estimated total, and the customer's name, phone and note; “Copy order” is the fallback when no email app is set up. Lines whose product left the catalogue or went out of stock are dropped on load. Prices shown are the public snapshot and are labelled as estimates. When a small backend with Odoo write access exists, replace `sendOrder()` in `js/cart.js` with a call that creates a quotation (`sale.order`) from the variant ids — they are Odoo `product.product` ids. Analytics: `add_to_cart` and `generate_lead` GA4 events (only sent after cookie consent).
- **Photo sizing** — `scripts/normalize-wine-images.py` (needs Pillow) makes every bottle the same height on a 512×512 transparent canvas, cuts flat white backdrops, and writes `images/wines/c-*.png` copies of the hand-picked bottle PNGs (the originals stay for the home page). Run it after `fetch-odoo-images.py` and before `build-wines.py`.
- **Photos** — `scripts/fetch-odoo-images.py` downloads the shop's own product photos into `images/wines/<odoo-id>.<ext>`, skipping Odoo's grey placeholder; `build-wines.py` then links each wine to its best photo (in-stock, newest 75cl first). To add a photo, upload it on the product in Odoo and re-run both scripts. 71 of 196 wines have a photo; most of the rest simply have none in Odoo yet.
- **Notes and scores** — `data/wine-info.json` holds researched, sourced information merged into the catalogue (kept separate so rebuilds never lose it). Notes are written in our own words from the cited source, never copied; every score/medal keeps its vintage, critic and source URL, and the page states that a score belongs to the vintage shown. Only publicly stated scores are used (producer sites, published results) — no paywalled critic content and no scraping of community-rating apps. Covered so far: the Blanville single-parcel wines, 10 Domaine de l’Arjolle wines (producer web shop; notes describe the *current* vintage, as the source label says), and Biscardo (official pages for Amarone and Ripasso, plus the public USA Wine Ratings 2024 medals for 10 wines), and four Bordeaux châteaux (d’Issan, Pédesclaux, Faugères, plus the Roquefort red from the estate’s own page; first three: vintage descriptions plus critic scores as published on Millesima’s product pages; only the score, critic and vintage are recorded, never the critic’s text). Add more by editing the file with the wine `id` from `wines.json`, then re-run `build-wines.py`.
- Wines without a photo show a coloured bottle placeholder; add `images/<name>.png` and map it in `IMAGES` in `build-wines.py`.
- Grape/appellation/producer come from free-text Odoo descriptions and are cleaned with a small alias list; fixing the typos at the source in Odoo (or adding structured fields) will improve the catalogue.

## Languages

The site ships in English (root), French (`/fr/`), Simplified Chinese (`/zh/`) and Khmer (`/km/`) — pick one from the language switcher in the header (a globe menu on desktop, a row of buttons in the mobile drawer) or the footer. English is the default/canonical language; every page has matching translated copies at the same filename under `fr/`, `zh/` and `km/` (e.g. `about.html` ↔ `fr/about.html` ↔ `zh/about.html` ↔ `km/about.html`), plus `hreflang` alternate tags in each page's `<head>` and in `sitemap.xml` for search engines.

There's no i18n framework: each locale is a fully static, hand-translated HTML file (simplest option with no build step). Chrome text — nav labels, footer, cookie/install banners, form feedback — lives in one place, the `I18N` dictionary near the top of `js/site.js`; body copy is translated directly in each page. To add another language, add a locale to `LOCALES`/`I18N` in `site.js`, then copy the `fr/` (or `km/`) folder as a template and translate its 8 pages. `404.html` and `offline.html` are intentionally English-only fallbacks (edge cases, low value to translate); the language switcher on those pages links to each locale's homepage instead of a translated 404.

Because `fr/`, `zh/` and `km/` are one folder deep, every asset reference in those pages (`css/`, `js/`, `icons/`, `images/`, `manifest.webmanifest`) is prefixed with `../` — keep that in mind when copy-pasting sections between locales. Chinese glyphs aren't in the Fraunces/Inter web fonts, but every OS ships a CJK-capable system font so the browser falls back automatically. Khmer coverage is far less reliable across devices/OSes, so the `km/` pages additionally load the Noto Sans Khmer web font and `css/style.css` lists it in `--font-display`/`--font-body` as an explicit fallback (harmless on other locales, since it's simply never requested there).

## Images

`images/home-hero.jpg`, `about-hero.jpg`, `event-hero.jpg`, `bar-hero.jpg` and `collection-banner.jpg` are royalty-free stock photos licensed through Adobe Stock's free tier — cleared for this kind of commercial use, no attribution required. Swap any of them for real venue/product photography whenever it's available; each is referenced by a single `background-image` inline style at the top of its page, so replacing the file (same name) or updating the path is a one-line change.

## Analytics

Google Analytics 4 (measurement ID `G-JYPTT31KGH`) is loaded on every page via `gtag.js`, but it starts with `analytics_storage` denied (Google's Consent Mode v2). It only switches to granted once a visitor clicks Accept on the cookie banner — `grantAnalyticsConsent()` in `js/site.js` handles both that click and returning visitors who already accepted. Declining, or never answering the banner, keeps tracking off. The measurement ID is duplicated in every page's `<head>` (same pattern as the Google Fonts links) since there's no build step to share it from one place.

## Forms

There is no backend. Contact / newsletter / event forms build a pre-filled `mailto:` link to `sale@winetime.asia` on submit. To collect submissions properly (a real inbox/CRM/analytics), swap `initForms()` in `js/site.js` for a call to a form service (e.g. Formspree, Brevo, a small serverless function) — the markup already has `name` attributes ready to map.

## Running locally

No build step. Serve the folder with any static server (opening `index.html` directly via `file://` also mostly works, except the service worker, which requires `http(s)://`):

```bash
npx serve .
# or
python3 -m http.server 8080
```

## Deploying

Any static host works: GitHub Pages, Netlify, Vercel, Cloudflare Pages. Service workers require HTTPS (or `localhost`), so PWA install/offline will only activate once deployed (or served locally).

Before going live, update:
- `manifest.webmanifest` — `start_url`/`scope` if not deployed at the domain root.
- Canonical URLs and `sitemap.xml` — currently point at `https://www.winetime.asia/`.
- `contact.html` — the map embed and exact address.
- Social links in `js/site.js` (`footerHTML()`) — currently placeholder Facebook/Instagram/YouTube URLs.

## Next steps worth considering

- Real product photography instead of the illustrative bottle icons on the homepage.
- Khmer translation (the original site also supported it, alongside English and French — now covered here, plus Simplified Chinese).
- A real form backend for contact/newsletter/event submissions.
- Swap the placeholder team initials in `about.html`, and the stock hero photos, for real photos once available.

## Wine list database (Supabase)

The wine pages read the list from Supabase (`catalogue()` function, public read-only); `data/wines.json` is the offline fallback.
Every night at 02:00 (Phnom Penh) pg_cron calls the `sync-odoo` Edge Function (`supabase/functions/sync-odoo`), which reads products
from Odoo (never cost prices), rebuilds the wines with the same rules as `scripts/build-wines.py` and stores them.
Rules: Odoo owns price/stock/names; structured wine fields refresh only while a wine is `reviewed=false`; notes, awards and hand-set photos are never overwritten; a partial/empty Odoo answer is refused.
Function secrets (set by the owner in the Supabase dashboard, never in git): `ODOO_URL`, `ODOO_API_KEY`, optional `ODOO_DB`.
Seed data for notes/awards/photos: `supabase/seed/`.

## Order requests

"Send my order request" posts to the `submit-order` Edge Function: it saves the request in the private `orders` table (prices taken from the database),
posts it to the Telegram sales group and e-mails sale@winetime.asia through Odoo. Nothing is charged.
Secrets: `TELEGRAM_BOT_TOKEN`, optional `TELEGRAM_CHAT_ID` (else `app_settings.telegram_chat_id`), and the `ODOO_*` secrets (the key's user must be allowed to send mail).
Failures are recorded in `orders.delivery_error`. Limits: 5 requests per visitor per 10 minutes, 40 per hour overall.
