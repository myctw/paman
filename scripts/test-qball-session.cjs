// 一個帳號同時只能在一個地方玩:用假的雲端開幾個裝置來試。node scripts/test-qball-session.cjs(要先裝 Playwright,會自己開本機伺服器)
const http = require("http"), fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), { chromium } = require("playwright");
let bad = 0; const ok = (c, m, x) => { if (!c) { bad++; console.log("✗ " + m, x === undefined ? "" : JSON.stringify(x)); } }, zz = ms => new Promise(r => setTimeout(r, ms));
const MIME = { html: "text/html", js: "text/javascript", css: "text/css" };
(async () => {
  const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { "content-type": MIME[f.split(".").pop()] || "application/octet-stream" }); fs.createReadStream(f).pipe(s); });
  await new Promise(r => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}/`, db = new Map(), ver = new Map(), subs = new Set();
  const put = (k, v) => { if (v) db.set(k, v); else db.delete(k); ver.set(k, (ver.get(k) || 0) + 1); subs.forEach(s => { if (s.k === k) s.p.evaluate(([i, v]) => window.__snap && window.__snap(i, v), [s.i, v]).catch(() => {}); }); };
  const cloud = { off: new Set(), get: k => ({ v: db.get(k) || null, n: ver.get(k) || 0 }), commit: (reads, w) => { if (reads.some(([k, n]) => (ver.get(k) || 0) !== n)) return false; w.forEach(([k, v]) => put(k, v)); return true; } };
  const b = await chromium.launch(), errs = [];
  const open = async (c, name) => {
    const p = await c.newPage(); p.nm = name; p.on("pageerror", e => errs.push(name + " " + e.message)); await p.route("**/*", r => r.request().url().startsWith(base) && !/account\.js/.test(r.request().url()) ? r.continue() : r.abort());
    await p.exposeFunction("__c", (op, a, w) => { if (cloud.off.has(name)) throw new Error("offline"); return op === "get" ? cloud.get(a) : op === "commit" ? cloud.commit(a, w) : op === "sub" ? (subs.add({ p, k: a, i: w }), db.get(a) || null) : null; });
    await p.goto(base + "qball.html"); await p.waitForFunction(() => window.__qb); await p.waitForTimeout(300); return p;
  };
  const login = p => p.evaluate(() => {
    const L = {}; let n = 0; const snap = v => ({ exists: () => !!v, data: () => v, metadata: { fromCache: false, hasPendingWrites: false } }); window.__snap = (i, v) => { if (L[i]) L[i](snap(v)); };
    const F = { doc: (_, ...a) => a.join("/"), collection: (_, ...a) => a.join("/"), query: x => x, where() {}, orderBy() {}, limit() {}, serverTimestamp: () => 0, getDocs: async () => [], getDoc: async k => snap((await __c("get", k)).v), setDoc: async (k, v) => { await __c("commit", [], [[k, v]]); }, updateDoc: async () => {}, deleteDoc: async k => { await __c("commit", [], [[k, null]]); },
      onSnapshot: (k, f) => { const i = ++n; L[i] = f; __c("sub", k, i).then(v => window.__snap(i, v), () => {}); return () => { delete L[i]; }; },
      runTransaction: async (_, f) => { for (let i = 0; i < 5; i++) { const rd = [], w = []; await f({ get: async k => { const x = await __c("get", k); rd.push([k, x.n]); return snap(x.v); }, set: (k, v) => w.push([k, v]), delete: k => w.push([k, null]) }); if (await __c("commit", rd, w)) return; } throw new Error("busy"); } };
    const user = { uid: "U1", isAnonymous: false, getIdToken: async () => "" }; return __qb.acct({ start: async () => {}, onChange: f => f(), raw: () => ({ fb: { fs: F, db: 0 }, user }), state: () => ({ user: { google: true, name: "t" } }), signOut: async () => {} });
  });
  const st = p => p.evaluate(() => ({ s: document.getElementById("screen").className, live: QM.live(), name: __qb.sv() && __qb.sv().name, e: __qb.sv() && __qb.sv().tk.e, rev: __qb.sv() && __qb.sv().rev, pts: __qb.sv() && __qb.sv().pts, l: __qb.sv() && __qb.sv().rec.l, modal: document.getElementById("modal").innerText.slice(0, 40), local: (JSON.parse(localStorage.getItem("qballSave")) || {}).rev }));
  const cl = () => JSON.parse(db.get("qballSave/U1").d), hit = (p, t) => p.evaluate(t => { const l = [...document.querySelectorAll("button")].filter(x => x.offsetParent && x.textContent.includes(t)); if (!l.length) throw new Error("找不到按鈕 " + t); l[l.length - 1].click(); }, t), till = async (f, m) => { for (let i = 0; i < 60; i++) { if (await f()) return true; await zz(100); } ok(false, m); return false; };
  const fresh = (p, name) => p.evaluate(name => { const s = QC.upgrade(QC.newSave(name, 0, QT.now())); s.cid = "cid1"; s.reg = s.p5 = s.c2 = 1; s.rec = s.rec || {}; __qb.set(s); __qb.go("home"); }, name), box = p => p.evaluate(() => { document.getElementById("modal").hidden = true; document.getElementById("modal").replaceChildren(); });
  const [ca, cb] = [await b.newContext({ viewport: { width: 1000, height: 560 } }), await b.newContext({ viewport: { width: 1000, height: 560 } })];
  const A = await open(ca, "A"); await fresh(A, "甲隊"); await login(A); await till(() => db.has("qballSave/U1"), "A 要存到雲端"); ok(cl().dev, "雲端要記是誰在玩");
  await A.evaluate(() => { __qb.sv().tk.e = 77; __qb.set(__qb.sv()); }); await till(() => cl().tk.e === 77, "A 的進度要存上去"); ok((await st(A)).s !== "away", "自己存檔不能把自己踢掉");
  // A 開積分賽,B 登入 → A 停止,B 拿到最新進度
  await A.evaluate(() => { __qb.go("play"); __qb.solo(true, undefined, 1); const D = QM.dbg; for (let i = 0; i < 400 && __qb.sv().l0; i++) { if (D.S().cur.st === "ready" && D.S().me === 1 - D.M().half) D.doPitch(); D.step(50, true); } }); ok((await st(A)).live, "A 要在比賽中"); await till(() => cl().live === 1, "開賽要存到雲端"); await zz(500);
  const B = await open(cb, "B"); await login(B); await till(async () => (await st(A)).s === "away", "B 登入後 A 要被踢掉"); let a = await st(A), q = await st(B); ok(!a.live && !a.name, "A 的比賽要停", a); ok(q.name === "甲隊" && q.e === 77 && q.s === "home", "B 要拿到最新進度", q);
  if (process.env.SHOT) await A.screenshot({ path: process.env.SHOT });
  await A.evaluate(() => { __qb.go("play"); }); ok((await st(A)).s === "away", "A 不能再進出戰"); await A.setViewportSize({ width: 900, height: 600 }); await zz(100); ok((await st(A)).s === "away", "轉畫面後還是停止");
  // B 開新積分賽前要先處理 A 那場;重新整理不能直接算輸
  await box(B); await B.evaluate(() => { __qb.go("play"); __qb.solo(true, undefined, 1); }); q = await st(B); ok(!q.live && /別的裝置/.test(q.modal), "B 要提醒別台有一場沒打完", q); if (process.env.SHOT) await B.screenshot({ path: process.env.SHOT.replace(".png", "2.png") }); await hit(B, "先不打"); await B.reload(); await B.waitForFunction(() => window.__qb); await zz(400); q = await st(B); ok(q.l === 0, "B 重新整理不能算輸", q); await login(B);
  await B.evaluate(() => { __qb.sv().tk.e = 50; __qb.set(__qb.sv()); }); await till(() => cl().tk.e === 50, "B 的進度要存上去");
  // 回到 A 玩 → B 被踢,A 拿到 B 的進度,原本那場可以接著打
  await hit(A, "改在這裡玩"); await till(async () => (await st(B)).s === "away", "A 接手後 B 要被踢掉"); a = await st(A); ok(a.e === 50 && a.s === "home", "A 要換成 B 的進度", a); await box(A); await A.evaluate(() => { __qb.go("play"); __qb.solo(true, undefined, 1); }); a = await st(A); ok(/還沒打完/.test(a.modal), "A 可以接著打原本那場", a); await hit(A, "接著打"); ok((await st(A)).live, "A 接著打"); 
  // A 斷網時 B 接手:A 收不到通知,恢復連線後存檔要被擋下,不能蓋掉 B
  cloud.off.add("A"); subs.clear(); await A.evaluate(() => { __qb.sv().tk.e = 999; __qb.set(__qb.sv()); for (let i = 0; i < 50; i++) __qb.sv().rev++; __qb.set(__qb.sv()); });
  await hit(B, "改在這裡玩"); await till(async () => (await st(B)).s === "home", "B 接手"); await B.evaluate(() => { __qb.sv().tk.e = 40; __qb.set(__qb.sv()); }); await till(() => cl().tk.e === 40, "B 存檔"); cloud.off.delete("A"); await A.evaluate(() => dispatchEvent(new Event("online"))); await till(async () => (await st(A)).s === "away", "A 恢復連線後要停止"); ok(cl().tk.e === 40, "A 不能蓋掉 B 的進度", cl().tk.e);
  // A 重新整理:本機的 rev 比較大,也要用雲端的
  await A.reload(); await A.waitForFunction(() => window.__qb); await zz(300); await login(A); await till(async () => (await st(B)).s === "away", "A 重開後 B 要被踢掉"); a = await st(A); ok(a.e === 40, "A 重開要用雲端的進度", a);
  // 同一台裝置兩個分頁;同一台重新整理,還沒存上去的進度要留著
  const A2 = await open(ca, "A2"); await login(A2); await till(async () => (await st(A)).s === "away", "第二個分頁要踢掉第一個"); await A2.evaluate(() => { __qb.sv().tk.e = 41; __qb.set(__qb.sv()); }); await A2.reload(); await A2.waitForFunction(() => window.__qb); await zz(300); await login(A2); await till(() => cl().tk.e === 41, "重新整理前的進度要留著");
  // 兩台幾乎同時登入:最後只剩一台
  await Promise.all([A.reload(), B.reload()]); await zz(600); await Promise.all([login(A), login(B)]); await zz(800); const l = [await st(A), await st(B), await st(A2)]; ok(l.filter(x => x.s !== "away").length === 1, "同時登入只能剩一台", l.map(x => x.s));
  // 沒網路接手:說明連不上,留在停止畫面
  const P = [[A, "A"], [B, "B"]].find((_, i) => l[i].s === "away"); cloud.off.add(P[1]); await hit(P[0], "改在這裡玩"); await zz(400); ok((await st(P[0])).s === "away", "沒網路不能接手"); cloud.off.delete(P[1]);
  ok(!errs.length, "頁面錯誤", errs); await b.close(); srv.close(); console.log(bad ? bad + " 項有問題" : "✓ 同一帳號只能在一個地方玩,檢查通過"); process.exit(bad ? 1 : 0);
})().catch(e => { console.log("✗ " + e.stack); process.exit(1); });
