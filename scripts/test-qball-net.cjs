// 好友對戰、搭檔積分賽的建立房間:按下去一定要有反應。node scripts/test-qball-net.cjs(要先裝 Playwright,會自己開本機伺服器,約 20 秒)
const http = require("http"), fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), { chromium } = require("playwright");
let bad = 0; const ok = (c, m, x) => { if (!c) { bad++; console.log("✗ " + m, x === undefined ? "" : JSON.stringify(x)); } }, MIME = { html: "text/html", js: "text/javascript", css: "text/css" };
(async () => {
  const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { "content-type": MIME[f.split(".").pop()] || "application/octet-stream" }); fs.createReadStream(f).pipe(s); });
  await new Promise(r => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), c = await b.newContext({ viewport: { width: 844, height: 390 } }), errs = [];
  const open = async (k, q = "") => {
    const p = await c.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.route("**/*", r => r.request().url().startsWith(base) && !/account\.js/.test(r.request().url()) ? r.continue() : r.abort()); await p.goto(base + "qball.html" + q); await p.waitForFunction(() => window.__qb);
    await p.evaluate(k => { const s = QC.upgrade(QC.newSave("甲隊", 0, QT.now())); s.reg = s.p5 = s.c2 = 1; __qb.set(s); __qb.go(k); document.getElementById("modal").hidden = true; }, k); return p;
  };
  const hit = (p, t) => p.evaluate(t => { const e = [...document.querySelectorAll("#screen button")].find(x => x.textContent === t); if (!e || e.disabled) throw new Error("按不了 " + t); e.click(); }, t), side = p => p.evaluate(() => document.querySelector("#screen .panel").innerText), box = p => p.evaluate(() => document.getElementById("modal").hidden ? "" : document.getElementById("modal").innerText);
  // 假的雲端:hang 代表伺服器一直不回應
  const cloud = (p, hang) => p.evaluate(hang => { const no = { exists: () => false, data: () => null }, F = { collection: (_, ...a) => a.join("/"), doc: (_, ...a) => a.join("/"), query: x => x, where() {}, orderBy() {}, limit() {}, serverTimestamp: () => 0, Timestamp: { fromMillis: t => t }, getDoc: async () => no, getDocs: async () => [], runTransaction: async () => {}, onSnapshot: () => () => {}, updateDoc: async () => {}, deleteDoc: async k => { (window.__del = window.__del || []).push(k); }, setDoc: (k, v) => { if (!k.startsWith("duelRooms/")) return Promise.resolve(); window.__room = { k, v }; return hang ? new Promise(() => {}) : Promise.resolve(); } };
    return __qb.acct({ start: async () => {}, onChange: f => f(), raw: () => ({ fb: { fs: F, db: 0 }, user: { uid: "U1", isAnonymous: true, getIdToken: async () => "" } }), state: () => ({ user: { google: false, name: "" } }), signOut: async () => {} }); }, hang);
  await Promise.all(["vs", "co"].map(async k => {
    // 先發有人休假:要跳出原因
    const p = await open(k); await p.evaluate(() => { QC.lineCards(__qb.sv())[3].r = 1; }); await p.evaluate(k => __qb.go(k), k); await hit(p, "建立房間"); ok(/還不能連線[\s\S]*休假/.test(await box(p)), k + " 先發沒排好要說原因", await box(p)); await p.close();
    // 伺服器正常:用遊戲現有的連線,很快拿到編號
    const q = await open(k); await cloud(q, false); await q.evaluate(k => { __qb.go(k); document.getElementById("modal").hidden = true; }, k); await hit(q, "建立房間"); await q.waitForFunction(() => /等朋友加入/.test(document.querySelector("#screen .panel").innerText), null, { timeout: 6000 }).catch(() => ok(false, k + " 要拿到編號")); const r = await q.evaluate(() => window.__room); ok(r && r.v.host === "U1" && r.v.game === "qball", k + " 房間內容", r && r.k); await q.close();
    // 伺服器不回應:15 秒後說連不上,可以再按一次,沒用到的房間要刪掉
    const h = await open(k); await cloud(h, true); await h.evaluate(k => { __qb.go(k); document.getElementById("modal").hidden = true; }, k); await hit(h, "建立房間"); ok(/建立中/.test(await side(h)), k + " 等待時按鈕要寫建立中"); await h.waitForFunction(() => /沒有回應/.test(document.querySelector("#screen .panel").innerText), null, { timeout: 20000 }).catch(() => ok(false, k + " 沒回應時要提示")); ok(await h.evaluate(() => (window.__del || []).includes(window.__room && window.__room.k)), k + " 要刪掉沒用到的房間"); await hit(h, "建立房間").catch(e => ok(false, k + " 要能再試", e.message)); await h.close();
  }));
  // 兩台連線開打
  for (const k of ["vs", "co"]) { const A = await open(k, "?sig=local"), B = await open(k, "?sig=local"); await hit(A, "建立房間"); await A.waitForFunction(() => /等朋友加入/.test(document.querySelector("#screen .panel").innerText), null, { timeout: 6000 }); const n = await A.evaluate(() => document.querySelector("#screen .code").textContent); for (const d of n) await hit(B, d); await hit(B, "加入"); for (const p of [A, B]) await p.waitForFunction(() => QM.live(), null, { timeout: 8000 }).catch(() => ok(false, k + " 兩邊要開打"));
    // 搭檔賽還沒投出第一球,兩邊先後離開:都不算輸,先走的不影響另一邊
    if (k === "co") for (const p of [A, B]) { ok(await p.evaluate(() => QM.live() && !!__qb.sv().l0), "搭檔賽還沒開打"); const t = await p.evaluate(() => { document.getElementById("quit").click(); const m = document.getElementById("modal"), t = m.innerText; [...m.querySelectorAll("button")].find(x => x.textContent.startsWith("離開")).click(); const s = __qb.sv(); return { t, l: s.rec.l, live: !!s.live, on: QM.live(), e: s.cards.some(c => c.e != null || c.f) }; }); ok(/不算輸/.test(t.t) && !t.l && !t.live && !t.on && !t.e, "搭檔賽還沒開打就離開不算輸", t); await B.waitForTimeout(300); }
    await A.close(); await B.close(); }
  ok(!errs.length, "頁面錯誤", errs); await b.close(); srv.close(); console.log(bad ? bad + " 項有問題" : "✓ 建立房間都有反應"); process.exit(bad ? 1 : 0);
})();
