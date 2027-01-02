// 休假頁:一進來就選好狀態「差」的球員。node scripts/test-qball-rest.cjs(要先裝 Playwright)。SHOT=檔名 會存畫面
const http = require("http"), fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), { chromium } = require("playwright");
const MIME = { html: "text/html", js: "text/javascript", css: "text/css" }; let bad = 0; const ok = (c, m, x) => { console.log((c ? "✓ " : "✗ ") + m, x === undefined ? "" : JSON.stringify(x)); if (!c) bad++; };
(async () => {
  const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { "content-type": MIME[f.split(".").pop()] || "application/octet-stream" }); fs.createReadStream(f).pipe(s); }); await new Promise(r => srv.listen(0, r));
  const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: process.env.SHOT ? 2 : 1 }), errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.route("**/*", r => r.request().url().startsWith(base) && !/account\.js/.test(r.request().url()) ? r.continue() : r.abort()); await p.goto(base + "qball.html"); await p.waitForFunction(() => window.__qb);
  // 五位差:兩位先發、一位體力見底(狀態一定差)、一位板凳、一位已經在休假(不能再選)
  await p.evaluate(() => { const s = QC.upgrade(QC.newSave("我隊", 0, QT.now())); s.reg = s.p5 = s.c2 = 1; QC.draw(s, "g", 5, Math.random); s.cards.forEach(c => { c.c = 1; delete c.e; }); const on = ["SS", "CF", "1B"].map(k => s.cards.find(c => c.id === s.line[k])), off = s.cards.filter(c => !QC.inLine(s, c.id)); on[0].c = on[1].c = 0; on[2].e = 20; off[0].c = off[1].c = 0; QC.rest(s, off[1].id); __qb.set(s); __qb.go("team"); });
  const tab = t => p.evaluate(t => [...document.querySelectorAll("#stage button")].find(e => e.textContent.trim() === t).click(), t), see = () => p.evaluate(() => { const t = [...document.querySelectorAll("#stage button")].map(e => e.textContent.trim()); return [t.find(x => /^休假（/.test(x)) || "無", /已選 \d+ 位|現在沒有狀態「差」的球員/.exec(document.getElementById("stage").innerText)?.[0]]; });
  const nb = () => p.evaluate(() => __qb.sv().cards.filter(c => c.r).length);
  await tab("休假"); let o = await see(); ok(o[0] === "休假（4）" && o[1] === "已選 4 位", "預選四位差的,休假中的不算", o); if (process.env.SHOT) { await p.waitForTimeout(600); await p.screenshot({ path: process.env.SHOT }); }
  const card = i => p.evaluate(i => document.querySelectorAll(".scl.lvc > *")[i].click(), i);
  // 升級、合成、休假:預設照稀有度,最稀有的在最前面;鎖定的、休假中的放最後
  const order = rest => p.evaluate(rest => { const R = ["N", "R", "SR", "SSR", "UR"], l = [...document.querySelectorAll(".scl.lvc > *")].map(e => { const a = e.getAttribute("aria-label"); return [(rest ? e.classList.contains("dim") : /已鎖定/.test(a)) ? 1 : 0, R.indexOf(a.split(" ")[0])]; }); return { on: document.querySelector(".ords [aria-pressed=true]").textContent, n: l.length, kinds: new Set(l.map(x => x[1])).size, ok: l.every((x, i) => !i || l[i - 1][0] < x[0] || l[i - 1][0] === x[0] && l[i - 1][1] >= x[1]) }; }, rest);
  for (const t of ["升級", "合成", "休假"]) { await tab(t); const q = await order(t === "休假"); ok(q.on === "稀有 ▼" && q.ok && q.kinds > 1, t + "預設最稀有的在最前面", q); }
  await tab("狀態"); await card(0); o = await see(); ok(o[0] === "休假（3）", "點一下可以取消", o); await card(5); o = await see(); ok(o[0] === "休假（4）", "可以再加別人", o);
  await tab("清除"); o = await see(); ok(o[0] === "無", "清除後不會又選回來", o); ok(await nb() === 1, "只是預選,還沒有人被送去休假");
  await tab("升級"); await tab("休假"); o = await see(); ok(o[0] === "休假（4）", "重新進來再預選", o);
  await tab("休假（4）"); await p.evaluate(() => [...document.querySelectorAll("#modal button")].find(e => e.textContent === "確定休假").click()); o = await see(); ok(await nb() === 5 && o[0] === "無" && /沒有狀態/.test(o[1]), "確定後才休假,沒有差的就不選", o);
  ok(!errs.length, "沒有錯誤", errs); await b.close(); srv.close(); console.log(bad ? bad + " 項失敗" : "全部通過"); process.exit(bad ? 1 : 0);
})();
