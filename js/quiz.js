/*!
 * Winetime Asia — taste quiz ("Match for you")
 * Six questions -> top wines in stock. The answers are kept in this browser only
 * (localStorage) so the catalogue can show a match score on every wine.
 * Scoring lives in js/catalogue.js (WTCatalogue.score).
 */
(function () {
  "use strict";
  var host = document.querySelector("[data-quiz]");
  if (!host || !window.WTCatalogue) return;
  var locale = window.WTCatalogue.locale;

  var Q = {
    en: {
      ui: { title: "Find your wine", intro: "6 quick questions. We match you with wines in stock.", step: "Question {i} of {n}", back: "Back", restart: "Start again",
            results: "Your best matches", resultsText: "Wines in stock that fit your taste. Open one to see vintages and buy on the shop.", seeAll: "See all wines sorted by my match",
            none: "No wine in stock matches closely. Try different answers.", close: "Close" },
      q: [
        ["colour", "What do you feel like drinking?", { red: "Red", white: "White", rose: "Rosé", sparkling: "Sparkling", any: "Surprise me" }],
        ["body", "How should it feel in the mouth?", { light: "Light and fresh", medium: "Balanced", full: "Rich and powerful", any: "No preference" }],
        ["sweet", "Dry or a touch sweet?", { dry: "Dry", sweet: "A touch of sweetness", any: "No preference" }],
        ["flavour", "Which flavours attract you?", { fruity: "Juicy fruit", spicy: "Spice and earth", floral: "Floral and delicate", rich: "Rich and toasty", any: "Surprise me" }],
        ["food", "What will you eat with it?", { meat: "Red meat and grills", fish: "Fish and seafood", cheese: "Cheese and charcuterie", pasta: "Pasta and poultry", aperitif: "Aperitif and salads", asian: "Spicy Asian food", any: "Nothing special" }],
        ["budget", "Your budget per bottle?", { u20: "Under $20", m20: "$20 – $40", m40: "$40 – $80", any: "No limit" }]
      ]
    },
    fr: {
      ui: { title: "Trouvez votre vin", intro: "6 questions rapides. Nous vous proposons des vins en stock.", step: "Question {i} sur {n}", back: "Retour", restart: "Recommencer",
            results: "Vos meilleurs accords", resultsText: "Des vins en stock qui correspondent à vos goûts. Ouvrez-en un pour voir les millésimes et acheter sur la boutique.",
            seeAll: "Voir tous les vins triés selon mon match", none: "Aucun vin en stock ne correspond de près. Essayez d’autres réponses.", close: "Fermer" },
      q: [
        ["colour", "Qu’avez-vous envie de boire ?", { red: "Rouge", white: "Blanc", rose: "Rosé", sparkling: "Pétillant", any: "Surprenez-moi" }],
        ["body", "Quelle sensation en bouche ?", { light: "Léger et frais", medium: "Équilibré", full: "Riche et puissant", any: "Peu importe" }],
        ["sweet", "Sec ou légèrement doux ?", { dry: "Sec", sweet: "Une pointe de douceur", any: "Peu importe" }],
        ["flavour", "Quels arômes vous attirent ?", { fruity: "Fruit juteux", spicy: "Épices et terre", floral: "Floral et délicat", rich: "Riche et toasté", any: "Surprenez-moi" }],
        ["food", "Avec quel plat ?", { meat: "Viandes rouges et grillades", fish: "Poisson et fruits de mer", cheese: "Fromage et charcuterie", pasta: "Pâtes et volaille", aperitif: "Apéritif et salades", asian: "Cuisine asiatique épicée", any: "Rien de particulier" }],
        ["budget", "Votre budget par bouteille ?", { u20: "Moins de 20 $", m20: "20 – 40 $", m40: "40 – 80 $", any: "Sans limite" }]
      ]
    },
    zh: {
      ui: { title: "找到适合您的酒", intro: "6 个简单问题，我们为您匹配有货的葡萄酒。", step: "第 {i} 题 / 共 {n} 题", back: "返回", restart: "重新开始",
            results: "为您推荐", resultsText: "以下是符合您口味的有货葡萄酒。点开查看年份并前往商店购买。", seeAll: "按契合度查看全部葡萄酒",
            none: "暂无非常匹配的有货葡萄酒，请尝试其他答案。", close: "关闭" },
      q: [
        ["colour", "您想喝什么？", { red: "红葡萄酒", white: "白葡萄酒", rose: "桃红酒", sparkling: "气泡酒", any: "随便推荐" }],
        ["body", "您喜欢什么口感？", { light: "清爽轻盈", medium: "均衡适中", full: "浓郁饱满", any: "无偏好" }],
        ["sweet", "干型还是微甜？", { dry: "干型", sweet: "微甜", any: "无偏好" }],
        ["flavour", "喜欢哪种风味？", { fruity: "多汁水果", spicy: "香料与泥土", floral: "花香优雅", rich: "浓郁烘烤", any: "随便推荐" }],
        ["food", "搭配什么食物？", { meat: "红肉与烧烤", fish: "鱼和海鲜", cheese: "奶酪与冷切肉", pasta: "意面与禽肉", aperitif: "开胃酒与沙拉", asian: "辛辣亚洲菜", any: "没有特别要求" }],
        ["budget", "每瓶预算？", { u20: "20 美元以下", m20: "20–40 美元", m40: "40–80 美元", any: "不限" }]
      ]
    },
    km: {
      ui: { title: "រកស្រារបស់អ្នក", intro: "សំណួរខ្លីៗ ៦។ យើងនឹងណែនាំស្រាដែលមានក្នុងស្តុក។", step: "សំណួរទី {i} ក្នុង {n}", back: "ត្រឡប់ក្រោយ", restart: "ចាប់ផ្តើមឡើងវិញ",
            results: "ការណែនាំល្អបំផុត", resultsText: "ស្រាដែលមានក្នុងស្តុកដែលត្រូវនឹងរសជាតិរបស់អ្នក។ បើកមើលឆ្នាំ ហើយទិញនៅហាង។", seeAll: "មើលស្រាទាំងអស់តាមការត្រូវចិត្ត",
            none: "គ្មានស្រាក្នុងស្តុកត្រូវជិតទេ។ សូមសាកល្បងចម្លើយផ្សេង។", close: "បិទ" },
      q: [
        ["colour", "តើអ្នកចង់ផឹកអ្វី?", { red: "ក្រហម", white: "ស", rose: "រ៉ូសេ", sparkling: "ពពុះ", any: "ណែនាំឱ្យខ្ញុំ" }],
        ["body", "ចង់បានអារម្មណ៍បែបណា?", { light: "ស្រាល និងស្រស់", medium: "មធ្យម", full: "ខ្លាំង និងសម្បូរបែប", any: "មិនរើស" }],
        ["sweet", "ស្ងួត ឬផ្អែមបន្តិច?", { dry: "ស្ងួត", sweet: "ផ្អែមបន្តិច", any: "មិនរើស" }],
        ["flavour", "ចូលចិត្តរសជាតិអ្វី?", { fruity: "ផ្លែឈើទុំ", spicy: "គ្រឿងទេស និងដី", floral: "ផ្កា និងទន់ភ្លន់", rich: "សម្បូរបែប និងដុតក្តៅ", any: "ណែនាំឱ្យខ្ញុំ" }],
        ["food", "ញ៉ាំជាមួយអ្វី?", { meat: "សាច់ក្រហម និងអាំង", fish: "ត្រី និងគ្រឿងសមុទ្រ", cheese: "ឈីស និងសាច់ក្រៀម", pasta: "មីអ៊ីតាលី និងសាច់បសុបក្សី", aperitif: "ស្រាមុនអាហារ និងសាឡាត់", asian: "ម្ហូបអាស៊ីហឹរ", any: "គ្មានអ្វីពិសេស" }],
        ["budget", "ថវិកាក្នុងមួយដប?", { u20: "ក្រោម $20", m20: "$20 – $40", m40: "$40 – $80", any: "គ្មានដែនកំណត់" }]
      ]
    }
  };
  var C = Q[locale] || Q.en;
  var ui = C.ui;
  var cat = window.WTCatalogue;
  var answers = {};
  var step = 0;

  host.innerHTML =
    '<button type="button" class="icon-btn wine-dialog__close" data-quiz-close>&times;</button>' +
    '<div class="quiz-body" data-quiz-body aria-live="polite"></div>';
  var body = host.querySelector("[data-quiz-body]");
  host.querySelector("[data-quiz-close]").setAttribute("aria-label", ui.close);

  function fmt(t, o) { return t.replace(/\{(\w+)\}/g, function (m, k) { return o[k]; }); }

  function renderQuestion() {
    var q = C.q[step];
    var opts = Object.keys(q[2]).map(function (k) {
      return '<button type="button" class="quiz-opt' + (answers[q[0]] === k ? " is-active" : "") + '" data-answer="' + k + '">' + cat.esc(q[2][k]) + "</button>";
    }).join("");
    body.innerHTML =
      '<p class="quiz-step">' + fmt(ui.step, { i: step + 1, n: C.q.length }) + "</p>" +
      '<div class="quiz-progress"><span style="width:' + Math.round((step / C.q.length) * 100) + '%"></span></div>' +
      "<h2>" + cat.esc(q[1]) + '</h2><div class="quiz-opts">' + opts + "</div>" +
      (step ? '<button type="button" class="btn btn-ghost" data-quiz-back>' + ui.back + "</button>" : "");
  }

  function results() {
    cat.applyTaste(answers);
    var wines = cat.state.wines.filter(function (w) {
      return w.inStock && w._m != null && (answers.colour === "any" || w.colour === answers.colour);
    }).sort(function (a, b) { return b._m - a._m || (a.priceFrom || 0) - (b.priceFrom || 0); }).slice(0, 6);
    body.innerHTML =
      "<h2>" + ui.results + "</h2><p class=\"quiz-text\">" + ui.resultsText + "</p>" +
      (wines.length ? '<div class="wine-grid quiz-results">' + wines.map(function (w) { return cat.cardHTML(w, cat.state.wines.indexOf(w)); }).join("") + "</div>"
                    : '<p class="catalogue-empty">' + ui.none + "</p>") +
      '<div class="quiz-actions"><button type="button" class="btn btn-primary" data-quiz-all>' + ui.seeAll + '</button>' +
      '<button type="button" class="btn btn-outline on-light" data-quiz-restart>' + ui.restart + "</button></div>";
    if (window.gtag) window.gtag("event", "quiz_complete", { colour: answers.colour, food: answers.food });
  }

  function open() {
    answers = {}; step = 0; renderQuestion();
    if (typeof host.showModal === "function") host.showModal(); else host.setAttribute("open", "");
  }
  function close() { if (host.close) host.close(); else host.removeAttribute("open"); }

  host.addEventListener("click", function (e) {
    var a = e.target.closest("[data-answer]");
    if (a) {
      answers[C.q[step][0]] = a.getAttribute("data-answer");
      step++;
      return step < C.q.length ? renderQuestion() : results();
    }
    if (e.target.closest("[data-quiz-back]")) { step = Math.max(0, step - 1); return renderQuestion(); }
    if (e.target.closest("[data-quiz-restart]")) { answers = {}; step = 0; return renderQuestion(); }
    if (e.target.closest("[data-quiz-all]")) {
      close();
      var grid = document.querySelector("[data-grid]");
      if (grid) grid.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (e.target.closest("[data-quiz-close]") || e.target === host) close();
  });

  var cta = document.querySelector("[data-quiz-open]");
  if (cta) cta.addEventListener("click", open);
  var clear = document.querySelector("[data-quiz-clear]");
  if (clear) clear.addEventListener("click", function () { cat.applyTaste(null); clear.hidden = true; });
  if (clear && cat.state.taste) clear.hidden = false;
  cat.ready.then(function () { if (clear) clear.hidden = !cat.state.taste; });
  host.addEventListener("close", function () { if (clear) clear.hidden = !cat.state.taste; });
})();
