// CSP 檢查:每一頁都有、指紋跟現在的內嵌程式一致、程式裡用到的外部網址都有放行:node scripts/test-csp.cjs
const fs = require("fs"), path = require("path"), root = path.join(__dirname, "..");
import("./csp.js").then(({ pages, tag }) => {
  let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("✗ " + m); } }, l = pages(); ok(l.length > 10, "頁數不對");
  for (const f of l) {
    const s = fs.readFileSync(path.join(root, f), "utf8"), t = tag(s); ok(s.includes(t), f + " 的 CSP 過期了,請跑 npm run csp"); ok(!/<(script|link|style)/.test(s.slice(0, s.indexOf(t))), f + " 的 CSP 要放在最前面");
    ok(!/<[a-z][^>]*\son(click|load|error|input|change|submit)=/i.test(s), f + " 不能用 onclick 這種寫在標籤上的程式"); ok(!/script-src[^;]*unsafe/.test(t), f + " 不能開放任意內嵌程式");
  }
  // 新增外部服務時會在這裡擋下來,提醒要不要放行(連結、說明文字用的不算)
  const all = l.map(f => tag(fs.readFileSync(path.join(root, f), "utf8"))).join(" "), LINK = /tools\.myctw\.cc|schema\.org|marsorigin\.myctw\.cc|rate\.bot\.com\.tw|app\.haotool\.org|w3\.org|threads\.(?:net|com)|accounts\.google\.com/;
  const js = d => fs.readdirSync(path.join(root, d)).filter(f => /\.(js|html|css)$/.test(f)).map(f => path.join(d, f)), files = [...js("."), ...js("duel"), ...js("i18n")];
  for (const f of files) for (const m of fs.readFileSync(path.join(root, f), "utf8").matchAll(/(?:https?|wss?):\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)/gi)) { const h = m[1]; ok(LINK.test(h) || all.includes("https://" + h) || /\.googleapis\.com$/.test(h), `${f} 用到 ${h},CSP 沒有放行`); }
  console.log(bad ? bad + " 項有問題" : `✓ CSP 檢查通過(${l.length} 頁)`); process.exitCode = bad ? 1 : 0;
});
