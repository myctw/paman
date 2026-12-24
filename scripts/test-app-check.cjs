// 每個用到 Firebase 的地方都要接 App Check,漏一個的話,後台強制執行後那一頁就連不上:node scripts/test-app-check.cjs
const fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."); let bad = 0, n = 0; const ok = (c, m) => { if (!c) { bad++; console.log("✗ " + m); } }, ver = new Set();
[...fs.readdirSync(root), ...fs.readdirSync(path.join(root, "duel")).map(f => "duel/" + f)].filter(f => /\.(js|html)$/.test(f) && f !== "app-check.js").forEach(f => {
  const s = fs.readFileSync(path.join(root, f), "utf8"); [...s.matchAll(/app-check\.js\?v=(\w+)/g)].forEach(m => ver.add(m[1]));
  [...s.matchAll(/initializeApp\((?!\s*\})/g)].forEach(m => { n++; const t = s.slice(m.index), g = t.search(/await [\w.[\]]*guard\(app\)/), a = t.search(/(getAuth|getFirestore|initializeFirestore)\(/); ok(g > 0 && g < a, f + " 的 initializeApp 後面要先 await guard(app)"); });
});
ok(n === 5, "initializeApp 應該有 5 處,現在 " + n); ok(ver.size === 1, "app-check.js 的版本要一致 " + [...ver]);
console.log(bad ? bad + " 項有問題" : "✓ App Check 都接好了(" + n + " 處)"); process.exit(bad ? 1 : 0);
