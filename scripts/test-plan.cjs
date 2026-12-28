// 我的課表頁的操作檢查(要先開本機伺服器):python3 -m http.server 8765 後執行 node scripts/test-plan.cjs [截圖資料夾]
const { chromium } = require("playwright"), dir = process.argv[2]; let bad = 0;
const ok = (c, m, ...x) => { if (!c) { bad++; console.log("✗ " + m, ...x); } };
const stub = `let l=[],u={google:false,name:""};const st=()=>({user:u});export default{start:async()=>{},onChange(f){l.push(f);f(st())},async linkGoogle(){u={google:true,name:"測試"};l.forEach(f=>f(st()));return{switched:false}},async signOut(){}}`;
(async () => {
  const b = await chromium.launch();
  await Promise.all([[360, 740, "light"], [390, 844, "dark"], [1280, 860, "light"]].map(async ([w, hh, cs]) => {
    const c = await b.newContext({ locale: "zh-TW", viewport: { width: w, height: hh }, colorScheme: cs, hasTouch: w < 500, deviceScaleFactor: dir ? 2 : 1 });
    await c.route("**/*", r => { const u = r.request().url(); return /\/account\.js/.test(u) ? r.fulfill({ contentType: "text/javascript", body: stub }) : /^(http:\/\/localhost|blob:|data:)/.test(u) ? r.continue() : r.abort(); });
    const p = await c.newPage(); p.setDefaultTimeout(8000); p.on("pageerror", e => ok(false, "程式錯誤", e.message)); p.on("console", m => { if (/Content Security/.test(m.text())) ok(false, m.text()); });
    const shot = n => dir && p.screenshot({ path: `${dir}/plan${w}${n}.png` }), D = () => p.evaluate(() => { const d = JSON.parse(localStorage.getItem("workout")); return d.plans[d.cur]; }), names = () => p.$$eval(".exb b", l => l.map(e => e.textContent)), small = i => p.textContent(`.exb small >> nth=${i}`), press = async (l, n) => { for (let i = 0; i < n; i++) await p.click(`[aria-label="${l}"]`); }, wide = async t => ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + t + "會左右捲");
    await p.goto("http://localhost:8765/workout.html"); await p.waitForTimeout(300);
    ok(await small(0) === "3 組 × 10/8/8 次，休息 90 秒", "一行摘要", await small(0)); ok(!await p.$(".lines"), "一開始都收起來"); await wide("清單"); await shot("a");
    // 從動作庫加一個,用加減調
    await p.click("#addex"); ok(await p.isDisabled("#libOk"), "沒勾不能加入"); await p.click("#libC >> text=腿"); await p.click('#libL span:text-is("深蹲")'); await shot("b"); await wide("動作庫"); await p.click("#libOk");
    ok(!await p.isVisible("#lib") && await p.isVisible(".lines"), "加一個會直接點開"); await press("組數加 1", 1); await press("次數減 1", 4); await press("休息加 15", 4);
    ok(await p.$$eval(".line input", l => l.every(e => e.scrollWidth <= e.clientWidth)), w + "數字被切掉"); ok(await small(2) === "4 組 × 8 次，休息 120 秒", "加減", await small(2)); let e = (await D()).ex[2]; ok(e.sets.length === 4 && e.sets.every(s => s.reps === 8) && e.rest === 120, "有存起來", e);
    ok(await p.locator('[aria-label="重量"]').count() === 0, "沒註冊沒有重量"); await shot("c");
    // 直接打數字、每組不一樣
    await p.fill('[aria-label="次數"]', "15"); await p.keyboard.press("Enter"); await p.locator('[aria-label="次數"]').blur(); ok((await D()).ex[2].sets.every(s => s.reps === 15), "打數字改全部");
    await p.click("text=每組設不一樣"); await p.click(".per button >> nth=2"); await press("次數減 1", 3); ok(await small(2) === "4 組 × 15/12/15/15 次，休息 120 秒", "只改一組", await small(2));
    await p.click(".per button >> nth=0"); ok(await p.inputValue('[aria-label="次數"]') === "", "全部不同時不顯示數字"); await press("次數加 1", 1); ok(/16\/13\/16\/16/.test(await small(2)), "全部一起加", await small(2)); await wide("每組"); await shot("d");
    // 按住連續跳
    const m = await p.locator('[aria-label="組數加 1"]'); await m.scrollIntoViewIfNeeded(); const q = await m.boundingBox(); await p.mouse.move(q.x + 20, q.y + 20); await p.mouse.down(); await p.waitForTimeout(1000); await p.mouse.up(); const n = (await D()).ex[2].sets.length; await p.waitForTimeout(300); ok(n > 7 && (await D()).ex[2].sets.length === n, "按住連續加,放開就停", n);
    await m.focus(); await p.keyboard.press("Enter"); ok((await D()).ex[2].sets.length === Math.min(20, n + 1), "鍵盤也能加");
    // 註冊後有重量
    await p.click(".exb >> nth=2"); await p.evaluate(() => scrollTo(0, 0)); await p.click("#join .join"); await p.waitForTimeout(200); ok(/40\/50\/50 公斤/.test(await small(0)), "註冊後摘要有重量", await small(0)); await p.click(".exb >> nth=0"); await press("重量加 2.5", 1); ok(/42.5\/52.5\/52.5/.test(await small(0)), "重量加一格", await small(0)); await p.click(".per button >> nth=1"); await p.fill('[aria-label="重量"]', "142.5"); await p.keyboard.press("Tab"); const cut = await p.$$eval(".line input", l => l.filter(e => e.scrollWidth > e.clientWidth).map(e => e.value)); ok(!cut.length, w + "數字被切掉", cut); await shot("h"); await p.fill('[aria-label="重量"]', "42.5"); await p.keyboard.press("Tab"); await shot("e");
    // 換動作:重量留著;換成算秒的再換回來
    await p.click("text=換動作"); ok(!await p.isVisible("#libF"), "換動作不用選練法"); await p.click("#libC >> text=核心"); await p.click('#libL span:text-is("棒式")'); ok(/棒式/.test((await names())[0]) && /30 秒/.test(await small(0)) && await p.isVisible('[aria-label="時間"]') && await p.isVisible(".more >> text=看示範"), "換成算秒的"); ok((await D()).ex[0].sets[0].kg === 42.5, "重量留著");
    // 一次加好幾個＋自己的動作、英文搜尋
    await p.click("#addex"); await p.fill("#libQ", "push-up"); ok((await p.$$eval("#libL span", l => l.map(e => e.textContent))).includes("伏地挺身"), "英文找得到"); await p.fill("#libQ", "壺鈴<b>擺盪"); await p.click("text=新增自己的動作"); await p.click("#libC >> text=背"); await p.click('#libL span:text-is("硬舉")'); await p.click('#libL span:text-is("引體向上")'); await p.click('#libL span:text-is("引體向上")'); await p.click("#libW >> text=力量"); ok(await p.textContent("#libOk") === "加入 2 個動作", "取消勾選", await p.textContent("#libOk")); await p.click("#libOk"); ok((await names()).slice(-2).join() === "壺鈴<b>擺盪,硬舉" && /^5 組 × 5 次，休息 180 秒/.test(await small(4)), "一次加好幾個", await names()); await wide("加好幾個"); await shot("f");
    // 刪除和復原、拖曳、上下鍵
    const N = await names(); await p.click(`[aria-label="刪除${N[1]}"]`); ok((await names()).length === N.length - 1, "刪除"); await p.click(".undo"); ok((await names()).join() === N.join(), "復原");
    await p.evaluate(() => { const y = document.querySelector("#list").getBoundingClientRect().top + scrollY - 120; scrollTo(0, y); }); const g = await p.locator(".grip >> nth=0").boundingBox(), g2 = await p.locator(".grip >> nth=2").boundingBox(); await p.mouse.move(g.x + 20, g.y + 30); await p.mouse.down(); await p.mouse.move(g.x + 20, g.y + 60, { steps: 4 }); await shot("g"); await p.mouse.move(g.x + 20, g2.y + 40, { steps: 10 }); await p.mouse.up(); ok((await names()).join() === [N[1], N[2], N[0], N[3], N[4]].join(), "拖曳排序", await names());
    await p.focus(".grip >> nth=2"); await p.keyboard.press("ArrowUp"); await p.keyboard.press("ArrowUp"); ok((await names()).join() === N.join() && (await D()).ex.map(e => e.n).join() === N.join(), "上下鍵排序", await names());
    // 新課表是空的,直接開動作庫
    await p.evaluate(() => scrollTo(0, 0)); await p.click(".new"); ok(await p.isVisible("#lib"), "新課表直接選動作"); await p.keyboard.press("Escape"); ok(await p.isVisible(".none") && await p.isDisabled("#start"), "空課表"); await p.reload(); await p.waitForTimeout(300); ok(await p.isVisible(".none"), "重開還在");
    await p.click("#addex"); await p.click("#libC >> text=腿"); await p.click('#libL span:text-is("深蹲")'); await p.click('#libL span:text-is("腿推")'); await p.click("#libOk"); await p.click("#start"); ok(/深蹲/.test(await p.textContent("#runMain")), "可以開始訓練"); await c.close();
  }));
  await b.close(); console.log(bad ? bad + " 項有問題" : "✓ 課表頁操作檢查通過(3 種螢幕)"); process.exitCode = bad ? 1 : 0;
})().catch(e => { console.log("✗ 中斷", e.message.slice(0, 500)); process.exit(1); });
