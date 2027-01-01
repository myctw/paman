// 暫停時的投球速度:五段、會記住、只改出手前等多久,連線和搭檔賽不受影響。node scripts/test-qball-pace.cjs(要先裝 Playwright)。SHOT=資料夾 會存截圖
const http = require("http"), fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), { chromium } = require("playwright");
const MIME = { html: "text/html", js: "text/javascript", css: "text/css" }; let bad = 0; const ok = (c, m, x) => { console.log((c ? "✓ " : "✗ ") + m, x === undefined ? "" : JSON.stringify(x)); if (!c) bad++; };
(async () => {
  const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { "content-type": MIME[f.split(".").pop()] || "application/octet-stream" }); fs.createReadStream(f).pipe(s); }); await new Promise(r => srv.listen(0, r));
  const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), errs = [], dir = process.env.SHOT;
  const open = async o => { const p = await (await b.newContext({ deviceScaleFactor: dir ? 2 : 1, ...o })).newPage(); p.on("pageerror", e => errs.push(e.message)); await p.route("**/*", r => r.request().url().startsWith(base) && !/account\.js/.test(r.request().url()) ? r.continue() : r.abort()); await boot(p); return p; };
  const boot = async p => { await p.goto(base + "qball.html"); await p.waitForFunction(() => window.__qb); await p.evaluate(() => { const s = QC.upgrade(QC.newSave("我隊", 0, QT.now())); s.reg = s.p5 = s.c2 = 1; __qb.set(s); }); };
  // me:0 客隊先打(電腦投球)、1 主隊先守(自己投球)
  const enter = (p, me, x) => p.evaluate(([me, x]) => { const s = __qb.sv(), a = QC.ready(QC.squad(s), Math.random), n = QC.npcSide(0, 1, Math.random), o = { me, lg: 1, match: QC.newMatch(me ? n : a, me ? a : n), onEnd() {} }; if (x.bp) o.bp = 1; if (x.co) o.co = { seat: 0, name: "友", net: { send() {} } }; if (x.net) o.net = { send() {} }; __qb.enter(o); }, [me, x || {}]);
  // 停掉真的時鐘,用假時間量:進入準備後過多久才投球
  const wait = (p, k) => p.evaluate(k => { const D = QM.dbg, S = D.S(); D.fresh(); if (S.co) S.turn = S.co.seat; if (k === "auto") S.auto = true; if (k === "fb") S.bp.fb = { t: "", c: "" }; const q = S.cur; S.last = null; let ms = 0; while (q.st === "ready" && ms < 9000) { D.step(25, true); ms += 25; } return ms; }, k);
  const slide = (p, v) => p.evaluate(v => { document.getElementById("pz").click(); const e = document.querySelector(".pace input"); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); document.querySelector("#modal .go").click(); }, v);
  const near = (l, w) => l.every((x, i) => Math.abs(x - w[i]) <= 60);

  const p = await open({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  for (const [n, me, x, k, w] of [["電腦投球", 0, {}, "", [3950, 2950, 2000, 1250, 500]], ["自動投球", 1, {}, "auto", [3900, 2900, 1950, 1200, 450]], ["打擊練習", 0, { bp: 1 }, "", [3800, 2800, 1850, 1100, 350]]]) {
    await p.evaluate(() => QM.pace(3)); await enter(p, me, x); const l = []; for (const v of [0, 1, 2, 3, 4]) { await slide(p, v); l.push(await wait(p, k)); } ok(near(l, w), n + "五段等待(毫秒)", l);
  }
  ok(await p.evaluate(() => { const D = QM.dbg, S = D.S(); QM.pace(0); D.fresh(); D.step(1500, true); document.getElementById("pz").click(); QM.pace(4); document.querySelector("#modal .go").click(); D.step(1, true); return S.cur.st; }) === "ready", "調快之後按繼續,不會馬上投出來");
  for (const [n, x] of [["好友對戰", { net: 1 }], ["搭檔賽", { co: 1 }]]) { await p.evaluate(() => QM.pace(0)); await enter(p, 1, x); const ms = await wait(p, "auto"); ok(Math.abs(ms - 1200) <= 60 && await p.evaluate(() => { document.getElementById("pz").click(); const r = !document.querySelector(".pace") && !QM.dbg.S().pause && document.querySelector("#modal h2").textContent === "選單"; document.querySelector("#modal .go").click(); return r; }), n + "不受影響,選單不會停住比賽", ms); }
  await p.evaluate(() => QM.pace(1)); await boot(p); ok(await p.evaluate(() => QM.pace()) === 1, "重新打開會記住"); await p.evaluate(() => localStorage.setItem("qbPace", "9")); await boot(p); ok(await p.evaluate(() => QM.pace()) === 3, "沒設定或資料壞掉就是「快」");
  await p.context().close();

  for (const [n, o, x] of [["phone", { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }, {}], ["small", { viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true }, {}], ["pc", { viewport: { width: 1280, height: 720 } }, {}], ["pc-bp", { viewport: { width: 1280, height: 720 } }, { bp: 1 }]]) {
    const q = await open(o); await enter(q, 0, x); await q.waitForTimeout(2600); await q.evaluate(() => document.getElementById("pz").click());
    const r = await q.evaluate(() => { const R = e => e.getBoundingClientRect(), e = document.querySelector(".pace input"), g = R(document.querySelector("#modal .go")), b = R(document.querySelector("#modal .box")), i = R(e); return { v: e.value, on: document.querySelector(".pcl .on").textContent, fit: g.bottom <= b.bottom && b.top >= 0 && b.bottom <= innerHeight, x: i.x, y: i.y + i.height / 2, w: i.width }; });
    ok(r.v === "3" && r.on === "快" && r.fit, n + ":預設「快」,「繼續」不用捲就看得到", r); if (dir) await q.screenshot({ path: path.join(dir, n + ".png") });
    await q.mouse.move(r.x + r.w * .74, r.y); await q.mouse.down(); await q.mouse.move(r.x + r.w * .5, r.y, { steps: 4 }); await q.mouse.move(r.x + r.w - 6, r.y, { steps: 4 }); await q.mouse.up(); ok(await q.evaluate(() => QM.pace() === 4 && document.querySelector(".pcl .on").textContent === "最快"), n + ":往右拖是「最快」"); await q.context().close();
  }
  ok(!errs.length, "沒有錯誤", errs); await b.close(); srv.close(); console.log(bad ? bad + " 項失敗" : "全部通過"); process.exit(bad ? 1 : 0);
})();
