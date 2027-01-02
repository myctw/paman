// 推薦視窗的「分享到 Threads」:網址、預填文字、推薦連結、訪客和沒連上網路。node scripts/test-qball-threads.cjs(要先裝 Playwright);SHOT=資料夾 會存截圖
const http = require("http"), fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), { chromium } = require("playwright");
const MIME = { html: "text/html", js: "text/javascript", css: "text/css" }; let bad = 0; const ok = (c, m, x) => { console.log((c ? "✓ " : "✗ ") + m, x === undefined ? "" : JSON.stringify(x)); if (!c) bad++; };
(async () => {
  const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { "content-type": MIME[f.split(".").pop()] || "application/octet-stream" }); fs.createReadStream(f).pipe(s); }); await new Promise(r => srv.listen(0, r));
  const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), p = await b.newPage({ viewport: { width: 860, height: 484 }, deviceScaleFactor: process.env.SHOT ? 2 : 1 }), errs = [], UID = "abcdefghij0123456789ABCDEFGH"; p.on("pageerror", e => errs.push(e.message));
  await p.route("**/*", r => r.request().url().startsWith(base) && !/account\.js/.test(r.request().url()) ? r.continue() : r.abort()); await p.goto(base + "qball.html"); await p.waitForFunction(() => window.__qb);
  await p.evaluate(() => { window.__open = []; window.open = (...a) => { __open.push(a); return null; }; window.__used = []; window.used = (_, n) => __used.push(USAGE.EV.qball[n - 1]); });
  const setup = (google, uid) => p.evaluate(([google, uid]) => {
    const F = { doc: (_, ...a) => a.join("/"), collection: (_, ...a) => a.join("/"), query: c => c, orderBy() {}, limit() {}, where() {}, serverTimestamp: () => 0, getDoc: async () => ({ exists: () => false, data: () => null, metadata: {} }), setDoc: async () => {}, updateDoc: async () => {}, deleteDoc: async () => {}, onSnapshot: () => () => {}, getDocs: async () => [], runTransaction: async () => {} };
    const s = QC.upgrade(QC.newSave("我隊", 0, QT.now())); s.reg = s.p5 = s.c2 = 1; s.rec.w = 12; s.cid = "c1"; s.si = { n: 1, d: QC.dayKey(QT.now()) }; __qb.set(s); __qb.go("home");
    const user = uid && { uid, isAnonymous: !google, metadata: { creationTime: "Thu, 15 Jan 2026 12:00:00 GMT" }, getIdToken: async () => "" }; return __qb.acct({ start: async () => {}, onChange: f => f(), raw: () => user && ({ fb: { fs: F, db: 0 }, user }), state: () => ({ user: google ? { google: true, name: "t" } : null }), signOut: async () => {} });
  }, [google, uid]);
  const menu = async () => { await p.waitForTimeout(1200); await p.evaluate(() => { const m = document.getElementById("modal"); m.hidden = true; m.replaceChildren(); document.querySelector(".rec")?.shut(); document.querySelector(".foot .recb").click(); }); await p.waitForTimeout(200); };
  await setup(true, UID); await menu();
  const box = await p.evaluate(() => { const s = document.getElementById("screen").getBoundingClientRect(), r = document.querySelector(".rec").getBoundingClientRect(); return r.top >= s.top && r.left >= s.left && r.right <= s.right; }); ok(box, "視窗沒有超出畫面");
  if (process.env.SHOT) await p.screenshot({ path: path.join(process.env.SHOT, "threads-button.png") });
  await p.locator(".rec .thr").click(); const o = await p.evaluate(() => [__open, __used]), u = new URL(o[0][0][0]), t = u.searchParams.get("text"), l = new URL(u.searchParams.get("url")); console.log(t);
  ok(o[0].length === 1 && u.origin + u.pathname === "https://www.threads.com/intent/post" && o[0][0][1] === "_blank", "打開 Threads 發文頁"); ok([...u.searchParams.keys()].join() === "text,url" && l.searchParams.get("r") === UID && l.pathname === "/qball.html", "帶自己的推薦連結", l.href);
  const n = await p.evaluate(() => [QC.REGTK, QC.REFTK]); ok(t.includes(`透過這個連結註冊，就送菁英抽 ${n[0] + n[1]} 次`) && t.includes(`註冊禮 ${n[0]} 次＋推薦禮 ${n[1]} 次`), "文字寫明註冊送幾次,數字和發獎一樣", n); ok([...t].length + l.href.length < 500, "不超過 Threads 字數上限"); ok(o[1].includes("分享到 Threads"), "有記到使用次數", o[1]);
  ok(await p.evaluate(() => __qb.sv().tk.e) === await p.evaluate(() => { document.querySelector(".rec .thr").click(); return __qb.sv().tk.e; }), "分享本身不送獎");
  await setup(false, "GUEST"); await menu(); ok(await p.evaluate(() => !document.querySelector(".rec .thr") && !!document.querySelector(".rec .reg")), "訪客先看到註冊,沒有分享按鈕");
  await setup(false, null); await menu(); ok(await p.evaluate(() => document.querySelector(".rec .thr").disabled), "還沒連上網路不能按");
  ok(!errs.length, "沒有錯誤", errs); await b.close(); srv.close(); console.log(bad ? bad + " 項失敗" : "全部通過"); process.exit(bad ? 1 : 0);
})();
