// 積分賽第一球出手才算正式開打:之前離開、重新整理都當作沒打過。node scripts/test-qball-start.cjs(要先裝 Playwright);SHOT=檔名 會存截圖
const http = require("http"), fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), { chromium } = require("playwright");
const MIME = { html: "text/html", js: "text/javascript", css: "text/css" }; let bad = 0; const ok = (c, m, x) => { console.log((c ? "✓ " : "✗ ") + m, c || x === undefined ? "" : JSON.stringify(x)); if (!c) bad++; };
(async () => {
  const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { "content-type": MIME[f.split(".").pop()] || "application/octet-stream" }); fs.createReadStream(f).pipe(s); }); await new Promise(r => srv.listen(0, r));
  const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1000, height: 560 }, deviceScaleFactor: process.env.SHOT ? 2 : 1 }), errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.route("**/*", r => r.request().url().startsWith(base) && !/account\.js/.test(r.request().url()) ? r.continue() : r.abort()); const ready = () => p.waitForFunction(() => window.__qb);
  await p.goto(base + "qball.html"); await ready();
  // 職棒聯盟(對手是輪流的)、有人累了、正在連勝
  const fresh = () => p.evaluate(() => { const m = document.getElementById("modal"); m.hidden = true; m.replaceChildren(); const v = QC.upgrade(QC.newSave("我隊", 0, QT.now())); v.reg = v.p5 = v.c2 = 1; v.pts = 400; v.up = 1; v.rec.w = 12; v.ac.v.r0 = 3; v.cards[0].e = 60; v.cards.find(c => QC.P(c).pos === "P").f = 2; __qb.set(v); __qb.go("play"); });
  const st = () => p.evaluate(() => { const s = __qb.sv(), m = document.getElementById("modal"); return { pts: s.pts, l: s.rec.l, run: s.ac.v.r0, tired: JSON.stringify(s.cards.map(c => [c.e, c.f])), live: !!s.live, l0: s.l0 || null, lid: s.lid || null, on: QM.live(), local: !!localStorage.getItem("qballLive"), modal: m.hidden ? "" : m.innerText }; });
  const open = () => p.evaluate(() => { __qb.solo(true, undefined, 1); return QM.dbg.M().sides[1 - (QM.dbg.S().me)].team; }), hit = t => p.evaluate(t => [...document.querySelectorAll("#modal button")].find(x => x.textContent.startsWith(t)).click(), t), quit = () => p.evaluate(() => { document.getElementById("pz").click(); document.getElementById("quit").click(); });
  const pitch = () => p.evaluate(() => { const D = QM.dbg; for (let i = 0; i < 400 && !D.M().sides.some(s => s.pn); i++) { if (D.S().cur.st === "ready" && D.S().me === 1 - D.M().half) D.doPitch(); D.step(50, true); } return D.M().sides.map(s => s.pn); });
  const same = (a, z) => z.pts === a.pts && z.l === a.l && z.run === a.run && z.tired === a.tired && !z.live && !z.l0 && !z.local && !z.on;
  // 1. 還沒投球就按離開
  await fresh(); const a = await st(), foe = await open(); await p.waitForTimeout(300); await quit(); let z = await st(); ok(/還沒投出第一球，離開不算輸/.test(z.modal), "離開前說明不算輸", z.modal); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT }); await hit("離開"); z = await st(); ok(same(a, z), "還沒投球就離開:積分、戰績、連勝、體力都不變", [a, z]);
  // 2. 再開一場還是同一個對手;重新整理也不算,不會問要不要接著打
  const foe2 = await open(); ok(foe2 === foe, "下一場還是同一個對手", [foe, foe2]); await p.reload(); await ready(); await p.waitForTimeout(400); z = await st(); ok(same(a, z) && !/還沒打完/.test(z.modal), "還沒投球就重新整理:當作沒打過", z);
  // 3. 第一球出手、結果還沒出來:重新整理會問要不要接著打,離開算輸
  await p.evaluate(() => { const m = document.getElementById("modal"); m.hidden = true; m.replaceChildren(); }); const foe3 = await open(); ok(foe3 === foe, "重新整理後還是同一個對手", [foe, foe3]); const n = await pitch(); ok(n[0] + n[1] === 1, "投了一球", n); z = await st(); ok(z.live && !z.l0, "第一球出手就算開打", z);
  await p.reload(); await ready(); await p.waitForTimeout(400); z = await st(); ok(/還沒打完/.test(z.modal), "投過球再重新整理:可以接著打", z); await hit("接著打"); await quit(); z = await st(); ok(/按離開會算輸/.test(z.modal), "投過球再離開:說明會算輸", z.modal); await hit("離開"); z = await st(); ok(z.pts === a.pts - 14 && z.l === 1 && z.run === 0 && z.tired !== a.tired && !z.live, "投過球再離開:扣積分、體力,算一敗", z);
  // 4. 離開的視窗開著時第一球投出去了(搭檔賽不會暫停):要重新說明
  await fresh(); await open(); await quit(); await p.evaluate(() => QM.hold(false)); await pitch(); await hit("離開"); z = await st(); ok(z.on && /按離開會算輸/.test(z.modal), "視窗開著時開打了,要再問一次", z); await hit("離開");
  // 5. 別台裝置還沒投球的那一場不算;改版前就開打的(沒有 l0)照舊
  const other = l0 => p.evaluate(l0 => { const s = __qb.sv(); s.live = 1; s.lid = "x"; s.ld = "other"; if (l0) s.l0 = [1, 3]; __qb.set(s); __qb.solo(true, undefined, 1); return QM.live() && QM.dbg.M().sides[1 - QM.dbg.S().me].team; }, l0);
  await fresh(); await p.evaluate(() => { __qb.sv().foel = 1; __qb.sv().foe = [2, 4]; }); ok(await other(1) === 3, "別台還沒投球:直接開新的,對手一樣"); await quit(); await hit("離開"); await other(0); z = await st(); ok(!z.on && /別的裝置/.test(z.modal) && z.live, "別台已經開打:照舊提醒", z);
  ok(!errs.length, "沒有程式錯誤", errs); await b.close(); srv.close(); console.log(bad ? bad + " 項沒過" : "全部通過"); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
