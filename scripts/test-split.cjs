// 分帳頁安全檢查:node scripts/test-split.cjs
// 雲端來的名字和 ID 都可能是別人亂填的,放進 HTML 前一定要過 esc,不然打開連結就會執行對方的程式
const fs = require("fs"), path = require("path"), rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), src = rd("split-app.js"), rules = rd("firestore.rules");
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("✗ " + m); } };
const fn = n => { const i = src.indexOf("function " + n + "("); if (i < 0) throw Error("找不到 " + n); return src.slice(i, src.indexOf("\n}", i) + 2); }, esc = src.match(/^function esc\(s\).*$/m)[0];
const E = '"><img src=x onerror="hit()">\'', m = { id: E, name: E }, it = { id: E, title: E, payer: E, split: [E], amount: 100, createdBy: E }, plan = { code: E, name: E, owner: E, memberCount: 1, public: true }, st = { me: E, plan, members: [m], items: [it], canRead: true };
const env = `const T = (k, v) => k + Object.values(v || {}).join(" "), MAX_MEMBERS = 8, left = () => 1, leftText = () => "", fmt = String, accountHtml = () => "", nameOf = (s, id) => id, balances = () => ({ [st.me]: { net: 1, paid: 1, owed: 0 } }), settle = () => [{ from: st.me, to: st.me, amount: 1 }];`;
const run = (n, call) => { const out = new Function("st", esc + env + fn(n) + ";return " + call)(st); ok(out.includes("&lt;img"), n + " 沒有畫到測試資料"); ok(!out.includes("<img") && !out.includes(E), n + " 有沒過濾的資料"); };
run("joinHtml", "joinHtml(st)"); run("itemsHtml", "itemsHtml(st, true)"); run("settleHtml", "settleHtml(st)"); run("membersHtml", "membersHtml(st, true, true)");
// 其他直接接在 HTML 字串裡的 ID 和代碼
[...src.matchAll(/["'] \+ ([\w.]+\.(?:id|code|payer|createdBy|name|title|google))\b/g)].filter(x => !/^(st\.plan\.name)$/.test(x[1])).forEach(x => ok(false, "沒過 esc:" + x[1] + "(第 " + src.slice(0, x.index).split("\n").length + " 行)"));
// 規則只收網頁自己產生的 ID 格式
const re = rules.match(/function validId\(id\) \{ return id\.matches\('([^']+)'\)/); ok(re && !new RegExp(re[1]).test(E) && new RegExp(re[1]).test("0123456789abcdef0123"), "規則的 ID 格式"); ok((rules.match(/validId\((mid|id)\)/g) || []).length === 4, "成員、PIN、項目建立時都要檢查 ID");
if (/newId\(\) \{[^}]*Uint8Array\(10\)/.test(rd("split-store-util.js").replace(/\n/g, " ")) !== true) ok(false, "newId 格式變了,規則的 validId 要一起改");
console.log(bad ? bad + " 項有問題" : "✓ 分帳頁安全檢查全部通過"); process.exit(bad ? 1 : 0);
