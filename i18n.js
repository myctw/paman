// 多語系:決定語言、套用翻譯、在選單裡放語言切換。
// 在每頁 <head> 最前面同步載入,讓畫面一出現就是正確的語言。
// 語言決定順序:網址 ?lang= > 自己在選單切換過的 > 依 IP 判斷的國家 > 瀏覽器語言
(function () {
  var LANGS = [
    { code: "zh-Hant", label: "繁體中文" },
    { code: "zh-Hans", label: "简体中文" },
    { code: "en", label: "English" },
    { code: "ja", label: "日本語" },
    { code: "ko", label: "한국어" }
  ];
  var CODES = LANGS.map(function (l) { return l.code; });
  // 國家 → 語言;其他國家一律英文
  var BY_COUNTRY = { TW: "zh-Hant", HK: "zh-Hant", MO: "zh-Hant", CN: "zh-Hans", SG: "zh-Hans", JP: "ja", KR: "ko" };
  // 各語言的字型(Google Fonts)與 CSS 字型堆疊
  var FONTS = {
    "zh-Hant": null,
    "zh-Hans": ["Noto+Sans+SC", '"Noto Sans SC","PingFang SC","Microsoft YaHei"'],
    "ja": ["Noto+Sans+JP", '"Noto Sans JP","Hiragino Sans","Yu Gothic","Meiryo"'],
    "ko": ["Noto+Sans+KR", '"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic"'],
    "en": null
  };

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function norm(c) {
    if (!c) return null;
    c = String(c);
    if (CODES.indexOf(c) >= 0) return c;
    var l = c.toLowerCase();
    if (/^zh-(tw|hk|mo|hant)/.test(l)) return "zh-Hant";
    if (/^zh/.test(l)) return "zh-Hans";
    if (/^ja/.test(l)) return "ja";
    if (/^ko/.test(l)) return "ko";
    if (/^en/.test(l)) return "en";
    return null;
  }
  function browserGuess() {
    var list = navigator.languages || [navigator.language];
    for (var i = 0; i < list.length; i++) { var n = norm(list[i]); if (n) return n; }
    return "en";
  }

  var q = null;
  try { q = norm(new URLSearchParams(location.search).get("lang")); } catch (e) {}
  if (q) set("lang", q);
  // 搜尋引擎和 AI 的爬蟲大多從美國連線,不能依 IP 換成英文,否則收錄到的內容會變成英文版。沒指定 ?lang= 時一律給繁體中文
  var UA = navigator.userAgent, BOT = !/cubot/i.test(UA) && /bot\b|crawler|spider|slurp|ChatGPT-User|Claude-User|Perplexity-User|Google-InspectionTool|GoogleOther|facebookexternalhit|meta-external/i.test(UA);   // CUBOT 是手機品牌,不是爬蟲
  var manual = BOT ? q : norm(get("lang"));
  var geo = norm(get("geoLang"));
  var lang = manual || (BOT ? "zh-Hant" : geo || browserGuess());
  var html = document.documentElement;
  html.lang = lang;

  // 字型
  var f = FONTS[lang];
  var css = "";
  if (f) {
    document.write('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=' + f[0] + ':wght@400;500;700;900&display=swap">');
    css += ':root:lang(' + lang + '){--sans:' + f[1] + ',system-ui,sans-serif;--rune:"Fredoka",' + f[1] + ',sans-serif}';
  }
  // 非繁中先把頁面藏起來,翻譯套用完再顯示,避免閃一下中文
  if (lang !== "zh-Hant") html.classList.add("i18n-wait");
  css += "html.i18n-wait body{visibility:hidden}";
  document.write('<style id="i18n-wait-css">' + css + "</style>");
  // 保險:最多藏 2.5 秒
  setTimeout(function () { html.classList.remove("i18n-wait"); }, 2500);

  // ---------- 字典 ----------
  var DICT = {}; // DICT[lang][key] = 字串
  function add(d) {
    Object.keys(d).forEach(function (l) {
      DICT[l] = DICT[l] || {};
      Object.keys(d[l]).forEach(function (k) { DICT[l][k] = d[l][k]; });
    });
  }
  // t("key", {n: 3}) → 依目前語言取字串,{n} 會被替換;找不到就用繁中,再找不到回傳 key
  function t(key, vars) {
    var s = (DICT[lang] && DICT[lang][key]);
    if (s == null) s = DICT["zh-Hant"] && DICT["zh-Hant"][key];
    if (s == null) s = key;
    if (vars) s = String(s).replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
    return s;
  }
  function has(key) { return !!(DICT[lang] && DICT[lang][key] != null); }

  // 套用到畫面:
  //   data-i18n="key"           → 文字
  //   data-i18n-html="key"      → HTML(含連結、粗體)
  //   data-i18n-attr="placeholder:key;aria-label:key2"
  //   data-i18n-block="key"     → 整塊 HTML(教學頁內容)
  function apply(root) {
    root = root || document;
    if (lang === "zh-Hant") return;
    root.querySelectorAll("[data-i18n-block]").forEach(function (el) { var k = el.getAttribute("data-i18n-block"); if (has(k)) el.innerHTML = t(k); });
    root.querySelectorAll("[data-i18n]").forEach(function (el) { var k = el.getAttribute("data-i18n"); if (has(k)) el.textContent = t(k); });
    root.querySelectorAll("[data-i18n-html]").forEach(function (el) { var k = el.getAttribute("data-i18n-html"); if (has(k)) el.innerHTML = t(k); });
    root.querySelectorAll("[data-i18n-attr]").forEach(function (el) {
      el.getAttribute("data-i18n-attr").split(";").forEach(function (p) {
        var kv = p.split(":"); if (kv.length === 2 && has(kv[1])) el.setAttribute(kv[0].trim(), t(kv[1].trim()));
      });
    });
    var tk = html.getAttribute("data-i18n-title");
    if (tk && has(tk)) document.title = t(tk);
    var dk = html.getAttribute("data-i18n-desc"), meta = document.querySelector('meta[name=description]');
    if (dk && meta && has(dk)) meta.setAttribute("content", t(dk));
  }

  function setLang(code) {
    code = norm(code); if (!code) return;
    set("lang", code);
    var u = new URL(location.href); u.searchParams.delete("lang");
    // 網址帶 #xxx 時,換成同一個網址只會跳錨點、不會重新載入,所以這種情況直接 reload
    if (u.href === location.href) location.reload();
    else location.replace(u.toString());
  }

  // 選單裡的語言切換(common.js 建好選單後呼叫)
  function switcher() {
    var box = document.createElement("div");
    box.className = "langs"; box.setAttribute("role", "group"); box.setAttribute("aria-label", t("i18n.language"));
    box.innerHTML = '<div class="langs-ttl">🌐 ' + t("i18n.language") + "</div>" + LANGS.map(function (l) {
      return '<button type="button" lang="' + l.code + '" data-lang="' + l.code + '" aria-pressed="' + (l.code === lang) + '">' + l.label + "</button>";
    }).join("");
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-lang]");
      if (b && b.dataset.lang !== lang) setLang(b.dataset.lang);
    });
    return box;
  }

  // 第一次來、還沒選過語言:依 IP 判斷國家。結果跟現在的語言不同就換過去(頁面還藏著,看不到閃動)
  var waitingGeo = false, translated = false;
  function reveal() { if (translated && !waitingGeo) html.classList.remove("i18n-wait"); }
  function detect() {
    if (manual || geo || BOT) return;
    waitingGeo = true;
    html.classList.add("i18n-wait");
    if (!document.getElementById("i18n-wait-css")) document.write('<style id="i18n-wait-css">html.i18n-wait body{visibility:hidden}</style>');
    var done = false;
    function finish(country) {
      if (done) return; done = true;
      var g = country ? (BY_COUNTRY[String(country).toUpperCase()] || "en") : null;
      if (g) set("geoLang", g); // 查不到就先用瀏覽器語言,下次再查
      if (g && g !== lang) { location.replace(location.href); return; }
      waitingGeo = false; reveal();
    }
    function tryGeo(url, pick) {
      return fetch(url, { cache: "no-store" }).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(pick);
    }
    tryGeo("https://get.geojs.io/v1/ip/country.json", function (s) { return JSON.parse(s).country; })
      .catch(function () { return tryGeo("https://ipapi.co/country/", function (s) { return s.trim(); }); })
      .then(finish, function () { finish(null); });
    setTimeout(function () { finish(null); }, 1500);
  }
  detect();

  window.I18N = {
    lang: lang, langs: LANGS, add: add, t: t, has: has, apply: apply, setLang: setLang, switcher: switcher,
    // 頁面準備好後呼叫(common.js):套用翻譯並顯示
    ready: function () { apply(document); translated = true; reveal(); }
  };
})();
