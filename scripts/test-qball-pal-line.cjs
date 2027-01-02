// 好友對戰、練習用的陣容:跟積分賽分開、不看體力、休假中也能上場。node scripts/test-qball-pal-line.cjs(要先裝 Playwright);SHOT=資料夾 會存畫面
const http = require("http"), fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), { chromium } = require("playwright");
const MIME = { html: "text/html", js: "text/javascript", css: "text/css" }; let bad = 0; const ok = (c, m, x) => { console.log((c ? "✓ " : "✗ ") + m, c || x === undefined ? "" : JSON.stringify(x)); if (!c) bad++; };
(async () => {
  const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { "content-type": MIME[f.split(".").pop()] || "application/octet-stream" }); fs.createReadStream(f).pipe(s); }); await new Promise(r => srv.listen(0, r));
  const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: process.env.SHOT ? 2 : 1 }), errs = []; p.on("pageerror", e => { errs.push(e.message); console.log(e.stack); });
  await p.route("**/*", r => r.request().url().startsWith(base) && !/account\.js/.test(r.request().url()) ? r.continue() : r.abort()); await p.goto(base + "qball.html"); await p.waitForFunction(() => window.__qb);
  const shot = async n => { if (process.env.SHOT) { await p.waitForTimeout(500); await p.screenshot({ path: path.join(process.env.SHOT, n + ".png") }); } };
  const hit = (t, at = "#stage") => p.evaluate(([t, at]) => { const e = [...document.querySelectorAll(at + " button")].find(e => e.textContent.trim().startsWith(t)); if (!e) throw new Error("沒有按鈕 " + t); e.click(); }, [t, at]), txt = () => p.evaluate(() => document.getElementById("stage").innerText);
  const st = () => p.evaluate(() => { const s = __qb.sv(), v = QC.palTeam(s); return { main: JSON.stringify([s.line, s.bat]), pal: Object.fromEntries(QC.SLOTS.map(k => [k, v.line[k]])), fl: s.frl || null, err: QC.lineError(s), perr: QC.lineError(v), en: JSON.stringify(s.cards.map(c => [c.e, c.f, c.r])) }; });
  // 全隊沒體力,中外野手在休假,積分賽陣容空一格
  const id = await p.evaluate(() => { const s = QC.upgrade(QC.newSave("我隊", 0, QT.now())); s.reg = s.p5 = s.c2 = 1; s.pts = 400; s.up = 1; s.rec.w = 12; let n = 7; const R = () => (n = n * 16807 % 2147483647) / 2147483647; s.tk.e = s.tk.g = 30; QC.draw(s, "e", 10, R); QC.draw(s, "g", 10, R); s.tk = { g: 2, e: 0 }; s.cards.forEach(c => { delete c.lk; c.c = 1; }); QC.autoLine(s); const cf = s.line.CF; s.cards.forEach(c => { if (QC.P(c).pos === "P") c.f = 3; else c.e = 10; }); QC.rest(s, cf); __qb.set(s); document.getElementById("modal").hidden = true; __qb.go("team"); return cf; });
  const a = await st(); ok(/中外野/.test(a.err) && !a.perr && Object.keys(a.pal).length === 11, "積分賽缺人,好友、練習陣容還是滿的", a);
  await shot("rank"); await hit("好友、練習"); let t = await txt(); ok(/不看體力，休假中的球員也能上場/.test(t) && !await p.evaluate(() => document.querySelector(".enb")), "切過去不顯示體力條");
  await hit("一鍵編隊"); await hit("最強陣容", "#modal"); let z = await st(); ok(z.fl && Object.values(z.fl.line).includes(id) && z.main === a.main, "一鍵編隊會排休假中的人,積分賽陣容不變", z); await shot("pal");
  ok(await p.evaluate(() => { const s = __qb.sv(), full = JSON.parse(JSON.stringify(s)); full.cards.forEach(c => { delete c.e; delete c.f; delete c.r; }); QC.autoLine(full); return JSON.stringify(full.line) === JSON.stringify(s.frl.line); }), "跟全隊滿體力時選的人一樣");
  await hit("復原"); z = await st(); ok(JSON.stringify(z.pal) === JSON.stringify(a.pal), "可以復原", z.pal);
  await p.evaluate(id => { document.querySelector('[data-d="s:CF"]').click(); document.querySelector(`[data-d="c:${id}"]`).click(); }, id); if (z.pal.CF !== id) await hit("換上").catch(() => hit("和")); z = await st(); ok(z.pal.CF === id && z.main === a.main, "可以自己把休假中的人排上場", z.pal);
  await hit("打擊順序"); await hit("自動排棒次"); z = await st(); ok(z.main === a.main && z.fl.bat.length === 9, "棒次也分開"); await hit("積分賽"); ok((await txt()).includes("空"), "切回積分賽還是缺一個人");
  ok(await p.evaluate(id => QC.inLine(__qb.sv(), id), id), "排在好友、練習陣容的卡不會被當材料");
  ok(await p.evaluate(() => QC.audit(__qb.sv(), QT.now()) === ""), "另外排過陣容不會被當成異常帳號");
  // 練習戰
  await p.evaluate(() => { __qb.go("play"); }); await hit("練習"); await shot("prac"); await hit("調整陣容", "#modal"); ok((await txt()).includes("不看體力"), "練習視窗可以直接去排");
  const before = await st(); await p.evaluate(() => __qb.solo(false, 0)); const m = await p.evaluate(() => { const S = QM.dbg.S(), d = QM.dbg.M().sides[S.me], s = __qb.sv(), v = QC.palTeam(s); return { live: QM.live(), same: d.bats.every((b, i) => b.pos === v.bat[i] && b.p === v.cards.find(c => c.id === v.line[b.pos]).p), low: [...d.bats, d.sp].some(c => c.t || c.f || c.x), en: d.en }; }); ok(m.live && m.same && !m.low && m.en === 100, "練習戰用這份陣容,沒有疲勞", m);
  ok((await st()).en === before.en, "體力沒變"); await p.reload(); await p.waitForFunction(() => window.__qb);
  await p.evaluate(s => { __qb.set(s); document.getElementById("modal").hidden = true; __qb.go("vs"); }, await p.evaluate(() => __qb.sv() || JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /"cards"/.test(localStorage.getItem(k)))))));
  z = await st(); ok(z.pal.CF === id, "重新整理後還在"); t = await txt(); ok(t.includes("調整陣容") && !/還沒有人/.test(t), "好友對戰不會因為積分賽缺人而擋下"); await shot("vs"); await hit("調整陣容"); ok((await txt()).includes("不看體力"), "好友對戰可以直接去排");
  await p.evaluate(() => __qb.go("co")); ok(/還沒有人/.test(await txt()), "搭檔積分賽還是看積分賽陣容");
  await p.evaluate(() => { __qb.go("team"); }); await hit("好友、練習"); await hit("一鍵編隊"); await hit("跟積分賽一樣", "#modal"); ok(!(await st()).fl, "可以改回跟積分賽一樣");
  await p.setViewportSize({ width: 667, height: 375 }); await p.waitForTimeout(300); ok(await p.evaluate(() => { const e = document.querySelector(".top"); return [...e.children].every(x => x.getBoundingClientRect().right <= innerWidth + 1); }), "小手機上面一排放得下"); await shot("small");
  ok(!errs.length, "沒有錯誤", errs); await b.close(); srv.close(); console.log(bad ? bad + " 項失敗" : "全部通過"); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
