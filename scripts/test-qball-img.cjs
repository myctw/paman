// 分身每週排名:挑戰算不算、佔位子、寫戰績、每週結算發獎。用假的雲端。node scripts/test-qball-img.cjs(要先裝 Playwright)
const http = require("http"), fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), { chromium } = require("playwright");
const MIME = { html: "text/html", js: "text/javascript", css: "text/css" }; let bad = 0; const ok = (c, m, x) => { console.log((c ? "✓ " : "✗ ") + m, x === undefined ? "" : JSON.stringify(x)); if (!c) bad++; };
(async () => {
  const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { "content-type": MIME[f.split(".").pop()] || "application/octet-stream" }); fs.createReadStream(f).pipe(s); }); await new Promise(r => srv.listen(0, r));
  const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1000, height: 560 } }), errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.route("**/*", r => r.request().url().startsWith(base) && !/account\.js/.test(r.request().url()) ? r.continue() : r.abort()); await p.goto(base + "qball.html"); await p.waitForFunction(() => window.__qb);
  const setup = (google, games) => p.evaluate(([google, games]) => {
    const D = window.__D = window.__D || new Map(), snap = (k, v) => ({ id: k.split("/").pop(), exists: () => !!v, data: () => v, metadata: { fromCache: false, hasPendingWrites: false } });
    const F = { doc: (_, ...a) => a.join("/"), collection: (_, ...a) => a.join("/"), query: (c, ...o) => ({ c, o }), orderBy: (f, d) => ({ f, d }), limit: n => ({ n }), where() {}, serverTimestamp: () => "TS",
      getDoc: async k => snap(k, D.get(k)), setDoc: async (k, v) => { D.set(k, v); }, updateDoc: async (k, v) => { D.set(k, { ...D.get(k), ...v }); }, deleteDoc: async k => { D.delete(k); }, onSnapshot: () => () => {},
      getDocs: async q => { const c = q.c || q, ob = (q.o || []).find(x => x.f), lim = (q.o || []).find(x => x.n); let l = [...D].filter(([k]) => k.startsWith(c + "/") && !k.slice(c.length + 1).includes("/")); if (ob) l.sort((a, b) => (b[1][ob.f] || 0) - (a[1][ob.f] || 0)); if (lim) l = l.slice(0, lim.n); const r = l.map(([k, v]) => snap(k, v)); r.forEach = r.forEach.bind(r); return r; },
      runTransaction: async (_, f) => { const w = []; await f({ get: async k => snap(k, D.get(k)), set: (k, v) => w.push([k, v]), update: (k, v) => w.push([k, { ...D.get(k), ...v }]) }); w.forEach(([k, v]) => D.set(k, v)); } };
    const s = QC.upgrade(QC.newSave("我隊", 0, QT.now())); s.reg = s.p5 = s.c2 = 1; s.rec.w = games; s.cid = "c1"; __qb.set(s); __qb.go("home");
    const user = { uid: "ME", isAnonymous: !google, metadata: { creationTime: "Thu, 15 Jan 2026 12:00:00 GMT" }, getIdToken: async () => "" }; return __qb.acct({ start: async () => {}, onChange: f => f(), raw: () => ({ fb: { fs: F, db: 0 }, user }), state: () => ({ user: google ? { google: true, name: "t" } : null }), signOut: async () => {} });
  }, [google, games]);
  await setup(true, 12); await p.waitForTimeout(1500); await p.evaluate(() => { document.getElementById("modal").hidden = true; });
  const wk = await p.evaluate(() => QC.imgWeek(QT.now()));
  // 1. 挑戰:開打佔位子、結束寫戰績
  const g = { uid: "GHOST", name: "阿明" };
  let o = await p.evaluate(g => __qb.imgWk.can(g), g); ok(o === true, "資格夠、這週還沒打:會算", o);
  o = await p.evaluate(async g => { const o = await __qb.imgWk.go(g); o.t -= 5 * 6e4; await __qb.imgWk.end(g, o, "l"); return [o.k, __D.get(`qballImgWk/${o.k}/p/GHOST_ME_${o.dy}`), __D.get(`qballImgWk/${o.k}/g/GHOST`), QC.dayKey(QT.now())]; }, g);
  ok(o[0] === wk && o[1].k === "l" && o[1].u === "GHOST" && o[1].c === "ME" && o[1].dy === o[2].dy && o[1].dy === o[3] && o[2].w === 1 && o[2].n === 1 && o[2].s === 0 && o[2].name === "阿明", "挑戰者輸 → 分身多一勝", o);
  o = await p.evaluate(g => __qb.imgWk.can(g), g); ok(typeof o === "string" && /每天只算一場/.test(o), "同一天第二場不算", o);
  // 2. 每週結算
  const rank = async (mine, others) => p.evaluate(([wk, mine, others]) => { for (const k of [...__D.keys()]) if (k.startsWith(`qballImgWk/${wk - 1}/g/`)) __D.delete(k); others.forEach((s, i) => __D.set(`qballImgWk/${wk - 1}/g/X${i}`, { name: "x", w: 3, l: 2, d: 0, n: 5, s })); if (mine) __D.set(`qballImgWk/${wk - 1}/g/ME`, { name: "我隊", w: 4, l: 1, d: 0, n: 5, s: mine });
    const s = __qb.sv(); s.imwk = wk - 1; s.tk.e = 0; document.getElementById("modal").hidden = true; return __qb.imgWk.run().then(() => [s.tk.e, s.imwk, document.getElementById("modal").innerText.slice(0, 30)]); }, [wk, mine, others]);
  o = await rank(800005, [600005, 600006, 400005]); ok(o[0] === 5 && o[1] === wk && /第 1 名/.test(o[2]), "第一名 5 抽", o);
  o = await p.evaluate(() => { document.getElementById("modal").hidden = true; return __qb.imgWk.run().then(() => __qb.sv().tk.e); }); ok(o === 5, "同一週不會領兩次", o);
  o = await rank(500005, [900005, 800005, 600005, 100005]); ok(o[0] === 3 && /第 4 名/.test(o[2]), "第四名 3 抽", o);
  o = await rank(100005, [900005, 800005, 700005, 600005, 500005]); ok(o[0] === 0 && o[1] === wk, "第六名沒有獎", o);
  o = await rank(0, [900005]); ok(o[0] === 0, "場數不夠(s=0)沒有排名", o);
  o = await p.evaluate(wk => { const s = __qb.sv(); delete s.imwk; return __qb.imgWk.run().then(() => [s.imwk, s.tk.e]); }, wk); ok(o[0] === wk && o[1] === 0, "第一次打開只記週數,不回頭發獎", o);
  // 3. 沒綁 Google、積分賽不夠
  await setup(false, 12); o = await p.evaluate(g => __qb.imgWk.can(g), g); ok(/Google/.test(o), "沒綁 Google 不算", o); o = await p.evaluate(g => __qb.imgWk.go(g), g); ok(o === null, "沒綁 Google 不佔位子");
  await setup(true, 3); o = await p.evaluate(g => __qb.imgWk.can(g), g); ok(/10 場/.test(o), "積分賽不到 10 場不算", o);
  // 4. 排行榜看玩家資料:加入時間
  await p.evaluate(() => { const s = __qb.sv(), c = `qballSeasons/${s.season}/players/`, row = (n, line) => ({ name: n, team: 0, pts: 5, w: 1, l: 0, d: 0, avg: .3, err: 0, era: 1, hr: 0, sb: 0, line: JSON.stringify(line) }); __D.set(c + "NEW", row("新資料", { ...QC.side(s), born: new Date(2026, 2, 5, 12).getTime() })); __D.set(c + "OLD", row("舊資料", QC.side(s))); __D.set(c + "BAD", row("怪資料", { ...QC.side(s), born: "<b>x" })); document.getElementById("modal").hidden = true; __qb.go("rank"); });
  await p.waitForSelector("td .lk"); const see = async n => { await p.evaluate(n => [...document.querySelectorAll("td .lk")].find(e => e.textContent === n).click(), n); return p.evaluate(() => (/加入時間：.*/.exec(document.getElementById("modal").innerText) || [""])[0]); };
  o = [await see("舊資料"), await see("怪資料"), await see("我隊"), await see("新資料")]; ok(o[0] === "加入時間：尚無資料" && o[1] === o[0] && o[2] === "加入時間：2026/1/15" && o[3] === "加入時間：2026/3/5", "玩家資料顯示加入時間", o);
  o = await p.evaluate(() => { const l = __D.get(`qballSeasons/${__qb.sv().season}/players/ME`).line; return [JSON.parse(l).born === Date.parse("Thu, 15 Jan 2026 12:00:00 GMT"), l.length]; }); ok(o[0] && o[1] < 2000, "自己的加入時間有送上排行榜,長度在規則限制內", o);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  // 4b. 排行榜 → 指定對戰:跟發獎同一個順序,場數不夠的沒有名次;上週分開看
  await p.evaluate(wk => { for (const k of [...__D.keys()]) if (k.startsWith("qballImgWk/")) __D.delete(k); const put = (k, id, name, w, l, d) => __D.set(`qballImgWk/${k}/g/${id}`, { name, w, l, d, n: w + l + d, s: QC.imgScore(w, w + l + d) });
    put(wk, "A", "只贏一場", 1, 0, 0); put(wk, "B", "六成", 3, 2, 0); put(wk, "C", "八成", 8, 2, 0); put(wk, "ME", "我隊", 4, 1, 1); put(wk - 1, "D", "上週王", 5, 0, 0); document.getElementById("modal").hidden = true; __qb.go("rank"); }, wk);
  const pick = t => p.evaluate(t => [...document.querySelectorAll(".top button, .vsh button")].find(b => b.textContent === t).click(), t), rows = async () => { await p.waitForSelector(".body table"); return p.evaluate(() => [...document.querySelectorAll(".body tr")].slice(1).map(r => [...r.children].map(c => c.textContent).join("|"))); };
  await pick("指定對戰"); await p.waitForFunction(() => document.querySelector(".vsr table")); o = await rows();
  ok(o.join("\n") === ["1|八成|80.0%|8-2-0|10 場|菁英 5 抽|挑戰", "2|我隊|66.7%|4-1-1|6 場|菁英 3 抽|我的戰隊", "3|六成|60.0%|3-2-0|5 場|菁英 3 抽|挑戰", "–|只贏一場|還差 4 場|1-0-0|1 場||挑戰"].join("\n"), "指定對戰勝率榜", o);
  if (process.env.SHOT) for (const [n, w, hh] of [["rank", 1000, 560], ["rank-phone", 844, 390], ["rank-43", 1024, 768]]) { await p.setViewportSize({ width: w, height: hh }); await p.waitForTimeout(500); await p.screenshot({ path: process.env.SHOT + "-" + n + ".png" }); } await p.setViewportSize({ width: 1000, height: 560 }); await p.waitForTimeout(400);
  await p.setViewportSize({ width: 1024, height: 768 }); await p.waitForTimeout(400); o = []; for (const t of ["積分賽", "全壘打大賽", "指定對戰"]) { await pick(t); await p.waitForTimeout(150); o.push(await p.evaluate(() => { const r = [...document.querySelectorAll(".top > *")].map(e => e.getBoundingClientRect()), s = document.getElementById("screen").getBoundingClientRect(); return Math.round(s.right - Math.max(...r.map(x => x.right))); })); } ok(o.every(v => v > 0), "三個榜的標題列在 4:3 都放得下", o); await pick("積分賽"); if (process.env.SHOT) { await p.waitForTimeout(300); await p.screenshot({ path: process.env.SHOT + "-season.png" }); } await pick("指定對戰"); await p.setViewportSize({ width: 1000, height: 560 }); await p.waitForTimeout(400);
  await pick("上週"); await p.waitForFunction(() => /上週王/.test(document.querySelector(".body").innerText)); o = await rows(); ok(o.length === 1 && o[0].startsWith("1|上週王|100.0%"), "上週的榜", o);
  // 5. 出戰頁的指定對戰:列出別人的戰隊(不列自己、格式不對的),積分接近的排前面;點挑戰能開打。兩種練習合併成一個按鈕
  await setup(true, 12); await p.evaluate(() => { const m = QC.newImg(); m.g = 9; const row = (n, pts, line) => ({ name: n, team: 1, pts, line: line || JSON.stringify(QC.side(__qb.sv())), img: QC.imgPack(m), g: 9, at: 1 }), s = __qb.sv(); s.pts = 100; __D.set("qballImg/FAR", row("遠的", 900)); __D.set("qballImg/NEAR", row("近的", 120)); __D.set("qballImg/ME", row("我隊", 100)); __D.set("qballImg/BAD", row("壞的", 100, "{")); __qb.go("play"); document.getElementById("modal").hidden = true; });
  const shot = async n => { if (process.env.SHOT) { await p.waitForTimeout(400); await p.screenshot({ path: process.env.SHOT + "-" + n + ".png" }); } }, tap = (r, w) => p.evaluate(([r, w]) => [...document.querySelectorAll(w + " button")].find(b => new RegExp(r).test(b.textContent)).click(), [r, w]), txt = () => p.evaluate(() => document.getElementById("modal").innerText);
  o = await p.evaluate(() => [...document.querySelectorAll(".pick3")].map(b => b.querySelector("span").textContent)); ok(o.includes("指定對戰") && o.includes("練習") && !o.includes("練習戰") && !o.includes("打擊練習"), "出戰頁按鈕", o); await shot("play");
  await tap("^練習", "#screen"); ok(/城市聯盟|城市棒球聯盟/.test(await txt()), "練習先開練習戰"); await shot("prac"); await tap("打擊練習", "#modal"); ok(/開始練習/.test(await txt()), "切到打擊練習"); await shot("bat"); await tap("取消", "#modal");
  await tap("^指定對戰", "#screen"); await p.waitForSelector(".vsl table"); o = await p.evaluate(() => [...document.querySelectorAll(".vsl td:first-child")].map(e => e.textContent)); ok(o.join() === "近的,遠的", "對手清單", o); o = await txt(); ok(/目標/.test(o) && /獎勵/.test(o) && /菁英 5 抽/.test(o), "有說明目標和獎勵"); await shot("list");
  await tap("我的戰隊", "#modal"); await p.waitForTimeout(200); ok(/我的戰隊/.test(await txt()), "我的戰隊入口還在"); await shot("mine"); await tap("返回", "#modal"); await p.waitForSelector(".vsl table"); await tap("^挑戰$", ".vsl"); await p.waitForFunction(() => /開始挑戰/.test(document.getElementById("modal").innerText)); o = await txt(); ok(/挑戰 近的 的戰隊/.test(o), "點挑戰看對手資料"); await shot("ask");
  await tap("開始挑戰", "#modal"); await p.waitForTimeout(300); ok(await p.evaluate(() => QM.live() && QM.dbg.M().sides.some(s => s.name === "近的戰隊")), "開打,對手是那位玩家的戰隊"); ok(await p.evaluate(() => !/分身/.test(document.getElementById("modal").innerText)), "看不到舊名稱");
  ok(!errs.length, "沒有錯誤", errs); await b.close(); srv.close(); console.log(bad ? bad + " 項失敗" : "全部通過"); process.exit(bad ? 1 : 0);
})();
