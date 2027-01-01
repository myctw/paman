// 返回、取消、關閉一律在左邊。node scripts/test-qball-left.cjs(要先裝 Playwright);SHOT=資料夾 會存截圖
const http = require("http"), fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), { chromium } = require("playwright");
const MIME = { html: "text/html", js: "text/javascript", css: "text/css" }; let bad = 0; const ok = (c, m, x) => { console.log((c ? "✓ " : "✗ ") + m, x === undefined ? "" : JSON.stringify(x)); if (!c) bad++; };
(async () => {
  // 1. 程式裡:這幾種字的按鈕都要用 BK,而且前面不能有別的按鈕
  const src = fs.readFileSync(path.join(root, "qball-ui.js"), "utf8").split("\n"), miss = []; src.forEach((l, i) => { for (const m of l.matchAll(/(?<!K)\bB\((?:[\w.]+ \? )?"(返回|取消|關閉|先不\S*?|回選單)"(.{0,40})/g)) if (!/^\s+const topbar|h\("div", \{ cls: "top" \}, B\("返回"|st\.(slot|pick) = /.test(l.includes('B("返回"') ? l : m[2])) miss.push([i + 1, m[1]]); }); ok(!miss.length, "返回、取消、關閉都用 BK", miss);
  // 2. 畫面上:按鈕列裡最左邊那個
  const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { "content-type": MIME[f.split(".").pop()] || "application/octet-stream" }); fs.createReadStream(f).pipe(s); }); await new Promise(r => srv.listen(0, r));
  const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1000, height: 560 } }), errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.route("**/*", r => r.request().url().startsWith(base) && !/account\.js/.test(r.request().url()) ? r.continue() : r.abort()); await p.goto(base + "qball.html"); await p.waitForFunction(() => window.__qb);
  await p.evaluate(() => { let s = 1; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; const v = QC.upgrade(QC.newSave("我隊", 0, QT.now())); v.reg = v.p5 = v.c2 = 1; v.rec.w = 12; v.tk.g = 30; v.tk.e = 30; __qb.set(v); __qb.go("home"); }); await p.waitForTimeout(1500);
  const shut = () => p.evaluate(() => { const m = document.getElementById("modal"); m.hidden = true; m.replaceChildren(); }), home = async s => { await shut(); await p.evaluate(s => __qb.go(s), s); await p.waitForTimeout(150); await shut(); };
  const tap = (re, w) => p.evaluate(([re, w]) => { const e = [...document.querySelectorAll(w + " button," + w + " a")].find(b => new RegExp(re).test(b.getAttribute("aria-label") || "") || new RegExp(re).test(b.textContent)); if (!e) throw new Error("找不到按鈕 " + re); e.click(); }, [re, w || "#stage"]);
  const see = async (name, text, w = "#modal") => { await p.waitForTimeout(250); const o = await p.evaluate(([t, w]) => { const e = [...document.querySelectorAll(w + " button")].find(b => b.textContent.replace(/X$/, "") === t); if (!e) return "沒有這個按鈕:" + [...document.querySelectorAll(w + " button")].map(b => b.textContent); const x = e.getBoundingClientRect(), row = e.parentElement, r = row.getBoundingClientRect(); return [...row.children].every(k => k === e || k.getBoundingClientRect().left >= x.right - 1) && x.left - r.left < 24; }, [text, w]); ok(o === true, name + ":" + text, o === true ? undefined : o); if (process.env.SHOT) await p.screenshot({ path: path.join(process.env.SHOT, name + ".png") }); };
  const run = async (name, text, f, w) => { try { await f(); await see(name, text, w); } catch (e) { ok(false, name, e.message.split("\n")[0]); } };
  const gear = async t => { await home("home"); await tap("設定"); await p.waitForTimeout(150); await tap(t, ".gm"); };
  await run("任務", "關閉", async () => { await home("home"); await tap("^任務"); });
  await run("公告", "知道了", async () => { await home("home"); await tap("公告"); });
  await run("怎麼玩", "知道了", async () => { await home("home"); await tap("^玩法"); }); await run("帳號", "關閉", () => gear("帳號")); await run("登出", "取消", () => tap("登出", "#modal")); await run("改名", "取消", async () => { await gear("帳號"); await tap("改名", "#modal"); }); await run("意見", "關閉", () => gear("意見|回饋|建議"));
  await run("成績", "關閉", async () => { await home("play"); await tap("^球員成績"); });
  for (const s of ["team", "play", "draft", "rank", "ach"]) await run("標題列-" + s, "返回", () => home(s), ".top");
  await run("抽卡說明", "關閉", async () => { await home("draft"); await tap("機率|說明|規則"); });
  await run("練習", "取消", async () => { await home("play"); await tap("^練習", "#screen"); }); await run("打擊練習", "取消", () => tap("打擊練習", "#modal"));
  await run("指定對戰", "關閉", async () => { await home("play"); await tap("^指定對戰", "#screen"); }); await run("我的戰隊", "返回", () => tap("我的戰隊", "#modal"));
  await run("換位置", "取消", async () => { await home("team"); await p.evaluate(() => { const e = document.querySelector(".slot"); const r = e.getBoundingClientRect(), o = { bubbles: true, clientX: r.x + 20, clientY: r.y + 20, pointerId: 1, isPrimary: true }; e.dispatchEvent(new PointerEvent("pointerdown", o)); e.dispatchEvent(new PointerEvent("pointerup", o)); e.click(); }); }, ".lhead");
  await run("球員卡", "關閉", () => tap("^詳細", "#screen")); await run("休假", "取消", () => tap("^休假", "#modal"));
  // 比賽裡
  await run("離開比賽", "繼續比賽", async () => { await home("play"); await tap("^練習", "#screen"); await tap("^練習戰", "#modal"); await p.evaluate(() => document.querySelector(".lgs button").click()); await p.waitForTimeout(800); if (process.env.SHOT) await p.screenshot({ path: path.join(process.env.SHOT, "比賽.png") }); await tap("^離開$", "#match"); });
  // 比賽畫面的「離開」在左上角,不能蓋到旁邊的資訊
  const corner = async (name, open, over) => { for (const [w, hh] of [[860, 540]]) { await p.setViewportSize({ width: w, height: hh }); await p.waitForTimeout(200); await open(); await p.waitForTimeout(name === "練習戰中" ? 3600 : 900); const o = await p.evaluate(s => { const q = document.getElementById("quit").getBoundingClientRect(), z = document.getElementById("pz").getBoundingClientRect(), k = [...document.querySelectorAll(s)].map(e => e.getBoundingClientRect()); return q.left < 30 && k.every(r => r.left >= q.right && r.right <= z.left); }, over); ok(o, name + " " + w + ":離開在左上角,沒有重疊"); if (process.env.SHOT) await p.screenshot({ path: path.join(process.env.SHOT, `${name}-${w}.png`) }); await p.evaluate(() => { document.getElementById("quit").click(); const b = [...document.querySelectorAll("#modal button")].find(b => b.textContent === "離開"); if (b) b.click(); }); await p.waitForTimeout(200); } };
  await corner("練習戰中", async () => { await home("play"); await tap("^練習", "#screen"); await tap("^練習戰", "#modal"); await p.evaluate(() => document.querySelector(".lgs button").click()); }, ".none");
  await corner("打擊練習中", async () => { await home("play"); await tap("^練習", "#screen"); await tap("打擊練習", "#modal"); await tap("^開始練習", "#modal"); }, ".bprow .mt");
  await corner("全壘打大賽中", async () => { await home("play"); await tap("全壘打大賽", "#screen"); await tap("^開始$", "#modal"); }, ".dyb");
  ok(!errs.length, "沒有錯誤", errs); await b.close(); srv.close(); console.log(bad ? bad + " 項失敗" : "全部通過"); process.exit(bad ? 1 : 0);
})();
