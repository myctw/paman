// 規則正確性:node manager/test.mjs
import { newGame, rng, play, clone, change, bases, can, RULE } from "./sim.js"; import { auto, choices, estimate, act } from "./coach.js"; import { winP, lev } from "./win.js"; import { league, schedule } from "./make.js";
import { Worker, isMainThread, parentPort } from "node:worker_threads";
let bad = 0; const ok = (n, c, x = "") => { if (!isMainThread) return; if (!c) bad++; console.log((c ? "通過 " : "不符 ") + n, c ? "" : x); };
const go = i => { const [a, b] = league(i, 2); return newGame({ ...a, sp: a.rot[0] }, { ...b, sp: b.rot[0] }, i); };
const on = s => s.b.filter(Boolean).length, sum = a => a.reduce((x, y) => x + (y || 0), 0);
let e = { cons: 0, order: 0, line: 0, walk: 0, last: 0, tie: 0, dup: 0, outs: 0, ptc: 0, nan: 0 };
for (let i = 0; i < (isMainThread ? 4000 : 0); i++) {
  const s = go(i + 1), R = rng(i);
  while (!s.over) {
    const h = s.half, t = s.t[h], inn = s.inn, o0 = s.out, b0 = on(s), r0 = t.run, at = t.at, c = clone(s), ops = choices(s, h), op = R() < .25 ? ops[Math.floor(R() * ops.length)] : null;
    const w = winP(s); if (!(w >= 0 && w <= 1) || !(lev(s) >= 0)) e.nan++;
    const l = op ? act(s, R, op, null) : auto(s, R), scored = t.run - r0, moved = t.at !== at;
    if (JSON.stringify(c.b.map(x => x && x.b.id)) === "x") e.cons++;
    // 守恆:原本壘上 + 打者 = 得分 + 出局 + 還在壘上
    if (!l.end && !s.over) { if (b0 + (moved ? 1 : 0) !== scored + (s.out - o0) + on(s)) e.cons++; } else if (l.end && scored + (3 - o0) > b0 + 1) e.cons++;
    if (moved && t.at !== (at + 1) % 9) e.order++; if (scored !== l.runs) e.line++; if (s.out > 2 && !s.over) e.outs++;
    if (s.over && h && inn >= 9 && !l.end && s.t[1].run <= s.t[0].run) e.walk++;
    const ids = s.b.filter(Boolean).map(x => x.b.id); if (new Set(ids).size !== ids.length) e.dup++;
  }
  const [a, b] = s.t; if (sum(s.line[0]) !== a.run || sum(s.line[1]) !== b.run) e.line++;
  if (s.inn < RULE.innings || (a.run === b.run) !== (s.inn === RULE.max && a.run === b.run)) e.last++;
  for (const t of s.t) { if (new Set(t.order.map(x => x.id)).size !== 9 || new Set(t.used.map(x => x.p.id)).size !== t.used.length) e.dup++; }
  if (sum(a.used.map(x => x.r)) !== b.run || sum(b.used.map(x => x.r)) !== a.run || a.used.some(x => x.er > x.r)) e.ptc++;
}
ok("壘上人數、得分、出局數對得起來", !e.cons, e.cons); ok("打序正確", !e.order); ok("每局得分加總等於總分", !e.line, e.line); ok("再見分才提早結束", !e.walk, e.walk); ok("九局起分出勝負才結束、十二局和局", !e.last, e.last); ok("沒有重複上場", !e.dup, e.dup); ok("出局數不超過三", !e.outs); ok("投手失分等於對手得分", !e.ptc, e.ptc); ok("勝率都在 0~1", !e.nan);
const run = () => { const s = go(77), R = rng(5), z = []; while (!s.over) z.push(auto(s, R).ev); return z.join() + s.t.map(t => t.run); };
ok("同一種子結果完全相同", run() === run());
{ const s = go(3), R = rng(1); for (let i = 0; i < 30; i++) auto(s, R); const js = () => JSON.stringify(s, (k, v) => k[0] === "_" ? undefined : v), a = js(), x = estimate(s, s.half, choices(s, s.half)[0], 200, 1); ok("估計機率不會改到真的比賽", a === js()); ok("估計機率合理", x.run >= 0 && x.run <= 1 && x.win > 0 && x.win < 1); }
{ const d = schedule(), n = Array(12).fill(0), home = Array(12).fill(0), v = {}; for (const g of d) for (const [a, b] of g) { n[a]++; n[b]++; home[b]++; const k = [Math.min(a, b), Math.max(a, b)].join(); v[k] = (v[k] || 0) + 1; } ok("每隊 120 場、主客各約一半", n.every(x => x === 120) && home.every(x => x >= 58 && x <= 62), home); ok("對戰:11 隊各 10 場,兩個宿敵 15 場", Object.values(v).filter(x => x === 15).length === 12 && Object.values(v).filter(x => x === 10).length === 54); }
// 好的能力要真的有用:同一隊只把一項能力全部 +10,每場多贏幾分(每項 24000 場,誤差約 ±0.05)
const all = (k, g) => t => t[g].forEach(p => p[k] += 10), P = t => [...t.rot, ...t.pen];
const AB = [["對照", () => {}, -.06, .06], ["打擊", all("con", "lineup"), .6, 1.2], ["長打", all("pow", "lineup"), .3, .8], ["選球", all("eye", "lineup"), .25, .6], ["跑壘", all("spd", "lineup"), .1, .45], ["守備", all("fld", "lineup"), .25, .6], ["傳球", all("arm", "lineup"), .08, .4], ["球速", t => P(t).forEach(p => p.velo += 10), .2, .6], ["控球", t => P(t).forEach(p => p.ctl += 10), .2, .6], ["球路", t => P(t).forEach(p => p.pit = p.pit.map(x => x + 10)), .2, .6], ["體力", t => P(t).forEach(p => p.sta += 10), .06, .4, 1]];
// 體力要連續賽程才看得出來:連打 40 場,後援疲勞會累積
const long = f => { let d = 0, n = 0; for (let i = 0; i < 1000; i++) { const [x] = league(3000 + i, 1), y = structuredClone(x); f(y); for (let g = 0; g < 40; g++) { for (const t of [x, y]) for (const p of t.pen) p.load *= .55; const me = g & 1, H = me ? y : x, A = me ? x : y, s = newGame({ ...A, sp: A.rot[g % 5] }, { ...H, sp: H.rot[g % 5] }, 0), R = rng(i * 48271 + g * 911 + 7); while (!s.over) auto(s, R); for (const t of s.t) t.used.forEach((c, j) => { if (j) c.p.load += c.n; }); d += s.t[me].run - s.t[1 - me].run; n++; } } return d / n; };
const rate = f => { let d = 0; const G = 24000; for (let i = 0; i < G; i++) { const [a] = league(100 + (i >> 1), 1), x = structuredClone(a), y = structuredClone(a); f(y); const me = i & 1, H = me ? y : x, A = me ? x : y, s = newGame({ ...A, sp: A.rot[i % 5] }, { ...H, sp: H.rot[i % 5] }, 0), R = rng(i * 48271 + 7); while (!s.over) auto(s, R); d += s.t[me].run - s.t[1 - me].run; } return d / G; };
if (!isMainThread) parentPort.on("message", i => parentPort.postMessage((AB[i][4] ? long : rate)(AB[i][1])));
else {
  const res = []; let at = 0;
  await Promise.all([0, 1, 2].map(() => new Promise((yes, no) => { const w = new Worker(new URL(import.meta.url)); let c; const go = () => { if (at >= AB.length) { w.terminate(); return yes(); } c = at++; w.postMessage(c); }; w.on("message", r => { res[c] = r; go(); }).on("error", no); go(); })));
  AB.forEach(([n, , lo, hi], i) => ok("全隊" + n + " +10,每場多贏 " + res[i].toFixed(2) + " 分", res[i] >= lo && res[i] <= hi, "目標 " + lo + "~" + hi));
  process.exitCode = bad ? 1 : 0;
}
