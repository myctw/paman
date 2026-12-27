// 產生 AI SEO 資源。用法:npm run seo(重複執行結果相同)
// 會改:各頁 <title>、描述、<!-- seo:head -->、<!-- seo:about --> 區塊;會產生:i18n/about-*.js、robots.txt、sitemap.xml、llms.txt、llms-full.txt
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { SITE, UPDATED, PAGES } from "./content.js";
import { run as csp } from "../csp.js";

const ROOT = new URL("../../", import.meta.url);
const read = f => readFileSync(new URL(f, ROOT), "utf8");
const write = (f, s) => writeFileSync(new URL(f, ROOT), s);
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const url = p => SITE + (p.file === "index.html" ? "" : p.file);
const text = h => h.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
const LANGS = ["zh-Hant", "zh-Hans", "en", "ja", "ko"];
const BRAND = "PAMAN 小工具";
const APPS = PAGES.filter(p => p.about);

// ---------- 教學頁:步驟和常見問題直接從頁面內容讀出來 ----------
function guide(html) {
  const block = html.match(/<ol class="steps">([\s\S]*?)<\/ol>/)[1];
  const steps = [...block.matchAll(/<h3>([\s\S]*?)<\/h3>\s*<p[^>]*>([\s\S]*?)<\/p>/g)].map(m => [text(m[1]), text(m[2])]);
  const faq = [...html.match(/<div class="faq">([\s\S]*?)<\/main>/)[1].matchAll(/<summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>/g)].map(m => [text(m[1]), text(m[2])]);
  if (steps.length < 4 || faq.length < 3) throw new Error("教學頁格式變了,讀不到步驟或常見問題");
  return { steps, faq };
}

// ---------- 結構化資料 ----------
function graph(p, g) {
  const u = url(p), author = { "@id": SITE + "#author" }, site = { "@id": SITE + "#website" };
  const out = [
    { "@type": "WebSite", "@id": SITE + "#website", url: SITE, name: BRAND, alternateName: "PAMAN Tools", description: "免費、免安裝的網頁小工具和小遊戲:匯率換算、分帳、單價比較、單位換算、倒數計時、棒球和射擊遊戲。", inLanguage: LANGS, publisher: author },
    { "@type": "Person", "@id": SITE + "#author", name: "Paman", url: SITE }
  ];
  const langs = p.zhOnly ? ["zh-Hant"] : LANGS;
  if (p.about) {
    const a = p.about["zh-Hant"], app = {
      "@type": p.type === "VideoGame" ? ["VideoGame", "WebApplication"] : p.type, "@id": u + "#app", name: p.name, alternateName: p.en, url: u, description: p.desc,
      applicationCategory: p.type === "VideoGame" ? "GameApplication" : p.cat, operatingSystem: "Any", browserRequirements: "需要支援 JavaScript 的瀏覽器",
      inLanguage: langs, isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "TWD" },
      featureList: a.f, image: SITE + (p.og || p.icon), author, publisher: author, isPartOf: site
    };
    if (p.type === "VideoGame") { app.genre = p.genre; app.gamePlatform = ["Web browser", "iOS", "Android", "Windows", "macOS"]; app.playMode = ["SinglePlayer", "MultiPlayer"]; }
    out.push(app);
  } else if (g) {
    out.push({ "@type": "HowTo", "@id": u + "#howto", name: p.name, description: p.desc, url: u, inLanguage: langs, author, isPartOf: site,
      step: g.steps.map(([n, t], i) => ({ "@type": "HowToStep", position: i + 1, name: n, text: t })) });
  } else out.push({ "@type": p.type, "@id": u + "#page", name: p.name, description: p.desc, url: u, inLanguage: langs, isPartOf: site });
  const faq = p.fullscreen || p.hideAbout ? null : p.about ? p.about["zh-Hant"].q : g && g.faq;   // 常見問題要頁面上看得到才能標
  if (faq) out.push({ "@type": "FAQPage", "@id": u + "#faq", url: u, inLanguage: "zh-Hant", isPartOf: site, mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) });
  if (p.id === "index") out.push({ "@type": "ItemList", "@id": SITE + "#tools", name: BRAND, itemListElement: APPS.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.name, url: url(x) })) });
  else out.push({ "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: BRAND, item: SITE }, { "@type": "ListItem", position: 2, name: p.name, item: u }] });
  return { "@context": "https://schema.org", "@graph": out };
}

function head(p, g) {
  const u = url(p), img = SITE + (p.og || p.icon), size = p.og ? [1200, 630] : [512, 512];
  return `<!-- seo:head(由 scripts/seo/build.js 產生,請改 scripts/seo/content.js) -->
<link rel="canonical" href="${u}">
<meta name="robots" content="index,follow,max-snippet:-1,max-image-preview:large">
<meta name="author" content="Paman">
<link rel="alternate" type="text/plain" href="${SITE}llms.txt" title="llms.txt">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${BRAND}">
<meta property="og:locale" content="zh_TW">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.desc)}">
<meta property="og:url" content="${u}">
<meta property="og:image" content="${img}">
<meta property="og:image:width" content="${size[0]}">
<meta property="og:image:height" content="${size[1]}">
<meta property="og:image:alt" content="${esc(p.name)}">
<meta name="twitter:card" content="${p.og ? "summary_large_image" : "summary"}">
<meta name="twitter:title" content="${esc(p.title)}">
<meta name="twitter:description" content="${esc(p.desc)}">
<meta name="twitter:image" content="${img}">
<script type="application/ld+json">${JSON.stringify(graph(p, g)).replace(/</g, "\\u003c")}</script>
<!-- /seo:head -->`;
}

// ---------- 頁面下方的說明(預設收合) ----------
const inner = a => `<summary>${esc(a.h)}</summary><div class="aboutbody"><p>${esc(a.p)}</p><ul>${a.f.map(x => `<li>${esc(x)}</li>`).join("")}</ul>${a.q.map(([q, x]) => `<h3>${esc(q)}</h3><p>${esc(x)}</p>`).join("")}</div>`;

const setBlock = (s, name, body, anchor) => {
  const re = new RegExp(`<!-- seo:${name}[\\s\\S]*?<!-- /seo:${name} -->`);
  return re.test(s) ? s.replace(re, () => body) : anchor(s, body);
};
const must = (s, a) => { if (!s.includes(a)) throw new Error("找不到插入位置:" + a.slice(0, 60)); return s; };

for (const p of PAGES) {
  const raw = read(p.file), crlf = raw.includes("\r\n");
  let s = raw.replace(/\r\n/g, "\n");
  const g = p.type === "HowTo" ? guide(s) : null;
  s = s.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(p.title)}</title>`)
       .replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${esc(p.desc)}">`);
  if (!s.includes("<!-- seo:head")) s = s.replace(/<meta (?:property="og:|name="twitter:)[^>]*>\n/g, "");   // 舊的 og 標籤改由這裡統一產生
  s = setBlock(s, "head", head(p, g), (t, b) => must(t, '<meta name="description"').replace(/(<meta name="description"[^>]*>)/, (m) => m + "\n" + b));
  if (p.about && !p.fullscreen && !p.hideAbout) {
    const cls = p.id === "baseball" ? "how about" : p.id === "duel" ? "howto about" : "card about";
    const block = `<!-- seo:about -->\n<details class="${cls}" data-i18n-block="about">${inner(p.about["zh-Hant"])}</details>\n<!-- /seo:about -->`;
    s = setBlock(s, "about", block, (t, b) => {
      const at = p.id === "baseball" ? /(<details class="how">[\s\S]*?<\/details>)/ : p.id === "duel" ? /(<details class="howto">[\s\S]*?<\/details>)/ : null;
      if (at) { if (!at.test(t)) throw new Error("找不到「怎麼玩」"); return t.replace(at, m => m + "\n" + b); }
      return must(t, "  <footer>").replace("  <footer>", () => b + "\n  <footer>");
    });
    const tr = LANGS.slice(1).filter(l => p.about[l] && !p.zhOnly);
    if (tr.length) {
      const f = `i18n/about-${p.id}.js`, js = `// 由 scripts/seo/build.js 產生,請改 scripts/seo/content.js\nI18N.add(${JSON.stringify(Object.fromEntries(tr.map(l => [l, { about: inner(p.about[l]) }])), null, 1)});\n`;
      write(f, js);
      const tag = `<script src="${f}?v=${createHash("md5").update(js).digest("hex").slice(0, 8)}"></script>`;   // 內容變了版本號才會變
      const re = new RegExp(`<script src="i18n/about-${p.id}\\.js[^"]*"></script>`);
      s = re.test(s) ? s.replace(re, tag) : must(s, "<title>").replace("<title>", tag + "\n<title>");
    }
  }
  write(p.file, crlf ? s.replace(/\n/g, "\r\n") : s);
  p.guide = g;
}

// ---------- 給搜尋引擎和 AI 的檔案 ----------
write("robots.txt", `# PAMAN 小工具:歡迎搜尋引擎和 AI 搜尋、AI 助理讀取
User-agent: *
Content-Signal: search=yes, ai-input=yes
Allow: /

Sitemap: ${SITE}sitemap.xml
`);
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PAGES.map(p => `  <url><loc>${url(p)}</loc><lastmod>${p.updated || UPDATED}</lastmod></url>`).join("\n")}
</urlset>
`);

const row = p => `- [${p.name} (${p.en})](${url(p)}): ${p.desc} ${p.about ? p.about.en.p : p.enDesc}`;
const tools = APPS.filter(p => p.type !== "VideoGame"), games = APPS.filter(p => p.type === "VideoGame"), guides = PAGES.filter(p => p.type === "HowTo"), other = PAGES.filter(p => p.type === "ContactPage");
const intro = `# PAMAN 小工具 (PAMAN Tools)

> 免費、免安裝的網頁小工具和小遊戲,作者 Paman(臺灣)。Free browser-based tools and games: currency conversion, bill splitting, unit price comparison, unit conversion, countdowns, baseball and a shooting duel.

- 全部免費,用手機或電腦的瀏覽器打開就能用,不用註冊。All free, no sign-up needed.
- 介面語言:繁體中文、简体中文、English、日本語、한국어(動物射擊對決、職棒背號王、健身計時器只有繁體中文)。在網址加上 \`?lang=en\`、\`?lang=ja\`、\`?lang=ko\`、\`?lang=zh-Hans\`、\`?lang=zh-Hant\` 可指定語言。
`;
write("llms.txt", `${intro}- 完整功能說明與常見問題 / Full descriptions and FAQ: ${SITE}llms-full.txt

## 工具 (Tools)

${tools.map(row).join("\n")}

## 遊戲 (Games)

${games.map(row).join("\n")}

## 教學 (Guides)

${guides.map(row).join("\n")}

## Optional

${other.map(row).join("\n")}
`);
const sec = a => `${a.p}\n\n${a.f.map(x => "- " + x).join("\n")}\n\n${a.q.map(([q, x]) => `**${q}**\n${x}`).join("\n\n")}`;
write("llms-full.txt", `${intro}\n${PAGES.map(p => {
  let b = `## ${p.name} (${p.en})\n\n網址 / URL: ${url(p)}\n\n${p.desc}\n\n`;
  if (p.about) b += `### 中文說明\n\n${sec(p.about["zh-Hant"])}\n\n### English\n\n${sec(p.about.en)}\n`;
  else b += p.enDesc + "\n" + (p.guide ? `\n${p.guide.steps.map(([n, t], i) => `${i + 1}. ${n}:${t}`).join("\n")}\n\n${p.guide.faq.map(([q, x]) => `**${q}**\n${x}`).join("\n\n")}\n` : "");
  return b;
}).join("\n")}`);
csp();   // 內嵌程式的位置和內容可能變了,重算
console.log("完成:" + PAGES.length + " 頁");
