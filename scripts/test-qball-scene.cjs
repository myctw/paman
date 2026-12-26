// 職棒背號王主畫面動作檢查:每個場景、每個站位、每個時間點都要畫得出來,座標不能是 NaN,手腳不能瞬間跳位。
// 執行:node scripts/test-qball-scene.cjs
const fs = require("fs"), path = require("path"), rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
let where = "", depth = 0, bad = 0; const seen = {}, fail = (m, x) => { bad++; if ((seen[m] = (seen[m] || 0) + 1) <= 3) console.log("✗ " + m + " " + where + " " + (x || "")); };
const c = new Proxy({}, { get: (o, k) => k in o ? o[k] : (...a) => { if (k === "save") depth++; if (k === "restore") depth--; if (a.some(v => typeof v === "number" && !Number.isFinite(v))) fail("座標不是數字", String(k)); if (k === "ellipse" && (a[2] < 0 || a[3] < 0) || k === "arc" && a[2] < 0) fail("半徑是負的", String(k)); return { addColorStop() {} }; }, set: (o, k, v) => { if (typeof v === "number" && !Number.isFinite(v)) fail("數值不對", String(k)); if (k !== "globalAlpha") o[k] = v; return true; } });
const { QB, QBS } = new Function(rd("qball-art.js") + rd("qball-scene.js") + ";return { QB, QBS };")(), T = QB.TEAM.G; let n = 0;
for (const bg of [0, 1, 2, 3, 4, 5, 6, "t0", "t1", "t2", "t3", "t4", "t5"]) for (const m of bg === 5 ? [3, 5] : [5]) {   // 只有河堤會因為人數不同換動作
  const at = [[400, 500, 2.35], [240, 468, 1.75], [560, 468, 1.75], [118, 424, 1.35], [682, 424, 1.35]].slice(0, m);
  for (let s = 0; s < m; s++) for (const pit of [false, true]) { let prev = null; for (let t = 5; t < 11000; t += 20) {
    where = `場景 ${bg} 站位 ${s} ${pit ? "投手" : "打者"} ${t}ms`; let a; try { a = QBS.act(bg, s, t, pit, T, 23, m); QB.draw(c, ...at[s], { ...a, team: "G", num: 23 }); } catch (e) { fail("畫不出來", e.message); break; } n++;
    if (depth) { fail("畫布狀態沒有還原"); depth = 0; } if (!QB.FACE[a.face]) fail("沒有這個表情", a.face); const now = [...a.P.hands, ...a.P.feet, a.P.hip, [0, a.P.y || 0]];
    if (prev) now.forEach((p, i) => { const d = Math.hypot(p[0] - prev[i][0], p[1] - prev[i][1]); if (d > 26) fail("手腳跳位", `${i} 移動 ${d.toFixed(0)}`); }); prev = now;
  } }
  for (let t = 0; t < 11000; t += 20) { where = `場景 ${bg} 背景 ${t}ms`; try { QBS.world(c, bg, t, at); } catch (e) { fail("背景動畫畫不出來", e.message); break; } if (depth) { fail("畫布狀態沒有還原"); depth = 0; } }
}
// 抽卡動畫:每一級從頭到尾、每種畫面寬度都要畫得出來
{ const fs = require("fs"), QA = new Function("QB", fs.readFileSync(require("path").join(__dirname, "../qball-anim.js"), "utf8") + ";return QBA")(QB), look = { skin: 0, hair: "short" }; if (QA.END.length !== 5 || QA.CUE.length !== 5) fail("每一級都要有抽卡動畫", QA.END.length);
  for (let r = 0; r < 5; r++) for (const W of [860, 960, 1200]) for (let t = r === 4 ? 0 : 3000; t <= QA.END[r] + 40; t += r === 4 ? 30 : 60) { n++; where = `抽卡動畫 ${r} 級 寬 ${W} ${t}ms`; try { QA.frame(c, t, { W, r, bat: { ...look, num: "1" }, team: "C", pit: { ...look, num: "2" }, pteam: "Y", bg: { top: "13,11,38" } }); } catch (e) { fail("抽卡動畫畫不出來", e.message); break; } if (depth) { fail("畫布狀態沒有還原"); depth = 0; } } }
console.log(bad ? `✗ 共 ${bad} 個問題` : `✓ 主畫面動作檢查全部通過(${n} 個畫面)`); process.exitCode = bad ? 1 : 0;
