// 檢查有沒有必勝戰術、策略有沒有意義:node manager/tactics.mjs [局面數] [每個選項模擬次數] [對戰場數]
import { newGame, rng, bases, clone, change, pinch, play, can, batter } from "./sim.js";
import { auto, act, choices, estimate, keyMoment, PLAN, pullTo, pinchTo, offense, defense } from "./coach.js";
import { league } from "./make.js"; import { winP } from "./win.js";
const [M = 400, N = 400, G = 6000] = process.argv.slice(2).map(Number), pc = x => (x * 100).toFixed(1) + "%";
const start = (i, pa, pb, same) => { const [a, b] = league(5e5 + i, 2), H = same ? { ...structuredClone(a), name: "B" } : b, r = i % 5; return newGame({ ...a, sp: a.rot[r], plan: pa || {} }, { ...H, sp: H.rot[r], plan: pb || {} }, i); };
const nm = { hit: "放手打", bunt: "短打", squeeze: "強迫取分", steal: "盜壘", hitrun: "打帶跑", swing: "全力揮擊", take: "等好球", push: "推打", hard: "搶好球", edge: "閃邊角", dp: "雙殺守備", deep: "外野深守", out: "防盜壘", run: "代跑", pinch: "換代打", pitch: "照常投", in: "趨前", walk: "故意保送", change: "換投手" };
const { isMainThread, Worker, workerData, parentPort } = await import("node:worker_threads");
const force = f => (s, R, me) => { if (s.half !== me) return auto(s, R); return act(s, R, [f(s)], null); }, only = (k, extra) => force(s => can(s, k) && !(extra && extra(s)) ? k : "hit");
// 極端策略打一般總教練:[名稱, 打法, 下限, 上限]
const VS = [
  ["一般總教練", (s, R) => auto(s, R), .48, .52],
  ["有人就短打", only("bunt"), .33, .495], ["能跑就盜壘", only("steal", s => s.b[1]), .36, .505], ["一直打帶跑", only("hitrun"), .38, .512], ["三壘有人就強迫取分", only("squeeze"), .36, .505], ["從不下戰術", force(() => "hit"), .47, .525],
  ["每球全力揮擊", only("swing"), .38, .515], ["每球都等", only("take"), .36, .515], ["每球推打", only("push"), .36, .515],
  ...[["hard", "一直搶好球"], ["edge", "一直閃邊角"], ["dp", "一直雙殺守備"], ["deep", "一直外野深守"], ["out", "一直防盜壘"]].map(([k, n]) => [n, (s, R, me) => s.half === me ? auto(s, R) : act(s, R, null, [can(s, k) ? k : "pitch"]), .36, .515]),
  ["方針:打擊積極", (s, R, me) => { s.t[me].plan = { bat: 2 }; return auto(s, R); }, .45, .54], ["方針:打擊耐心", (s, R, me) => { s.t[me].plan = { bat: 0 }; return auto(s, R); }, .45, .54], ["方針:投球搶好球", (s, R, me) => { s.t[me].plan = { zone: 2 }; return auto(s, R); }, .45, .54], ["方針:投球閃邊角", (s, R, me) => { s.t[me].plan = { zone: 0 }; return auto(s, R); }, .45, .54],
  ["一直趨前守備", (s, R, me) => s.half === me ? auto(s, R) : act(s, R, null, s.b[2] && s.out < 2 ? ["in"] : null), .42, .51],
  ["第三棒一律保送", (s, R, me) => s.half === me || s.t[s.half].at !== 2 ? auto(s, R) : act(s, R, null, ["walk"]), .30, .49],
  ["先發投到底不換", (s, R, me) => s.half === me ? auto(s, R) : act(s, R, null, ["pitch"]), .2, .49],
];
// 1. 真的關鍵時刻裡,每種選項有多常是最好的;照最好的選比交給總教練多贏多少(用另一批亂數重算,避免只是運氣好)
function moments(def, from, m) {
  const o = { best: {}, seen: {}, gain: {}, gap: 0, n: 0, edge: 0, keys: 0, games: 0 }, add = (x, k, v) => x[k] = (x[k] || 0) + v;
  for (let i = from; o.n < m; i++) {
    const s = start(i), R = rng(i * 31 + 5); let k = 0; o.games++;
    while (!s.over) {
      if (keyMoment(s, k)) { k++; if (o.n < m && R() < .3) {
        const no = def ? 1 - s.half : s.half, sd = i * 977 + k * 13 + 1, cs = choices(s, no), e = cs.map(c => [c[0], estimate(s, no, c, N, sd).win, c]), by = {};
        for (const [c, w] of e) by[c] = Math.max(by[c] ?? 0, w); const base = by[def ? "pitch" : "hit"], top = Object.entries(by).sort((a, b) => b[1] - a[1]);
        for (const [c, w] of top) { add(o.seen, c, 1); add(o.gain, c, w - base); } add(o.best, top[0][0], 1); o.gap += top[0][1] - top[top.length - 1][1];
        const b = e.sort((x, y) => y[1] - x[1])[0][2]; o.edge += estimate(s, no, b, N, sd + 5e8).win - estimate(s, no, null, N, sd + 9e8).win; o.n++;
      } }
      auto(s, R);
    }
    o.keys += k;
  }
  return o;
}
// 連打 40 場、投手疲勞會累積:一方在每個守備關鍵時刻都換上最好的後援
function series(from, to) {
  let w = 0, n = 0; for (let i = from; i < to; i++) { const [a] = league(7e5 + i, 1), T = [a, structuredClone(a)];
    for (let g = 0; g < 40; g++) { for (const t of T) for (const p of t.pen) p.load *= .55; const h = g & 1, me = h, s = newGame({ ...T[h ? 1 : 0], sp: T[0].rot[g % 5] }, { ...T[h ? 0 : 1], sp: T[1].rot[g % 5] }, 0), R = rng(i * 101 + g * 7 + 9); let k = 0;
      while (!s.over) { let d = null; if (keyMoment(s, k)) { k++; if (s.half !== me && s.t[me].cur.n > 0) d = choices(s, me).find(c => c[0] === "change") || null; } act(s, R, null, d); }
      for (const t of s.t) t.used.forEach((c, j) => { if (j) c.p.load = (c.p.load || 0) + c.n; }); const d = s.t[me].run - s.t[1 - me].run; w += d > 0 ? 1 : d ? 0 : .5; n++; } }
  return w / n;
}
function versus(i, from, to) { let w = 0; const fn = VS[i][1]; for (let g = from; g < to; g++) { const me = g & 1, s = start(g >> 1, 0, 0, true), R = rng(g * 48271 + 11); while (!s.over) fn(s, R, me); const d = s.t[me].run - s.t[1 - me].run; w += d > 0 ? 1 : d ? 0 : .5; } return w; }
if (!isMainThread) parentPort.on("message", j => parentPort.postMessage(j.s ? series(0, G / 40) : j.v === undefined ? moments(j.def, j.from, j.m) : versus(j.v, 0, G)));
else {
  const C = 4, jobs = [0, 1].flatMap(def => Array.from({ length: C }, (_, c) => ({ def, from: c * 5000, m: M / C }))).concat(VS.map((_, v) => ({ v })), [{ s: 1 }]), res = []; let at = 0;
  await Promise.all([0, 1, 2].map(() => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) }); let cur; const go = () => { if (at >= jobs.length) { w.terminate(); return ok(); } cur = at++; w.postMessage(jobs[cur]); }; w.on("message", r => { res[cur] = r; go(); }).on("error", no); go(); })));
  let bad = 0; const chk = (ok, ...x) => { if (!ok) bad++; console.log(ok ? "通過" : "不符", ...x); };
  for (const def of [0, 1]) {
    const a = res.slice(def * C, def * C + C), sum = f => a.reduce((x, r) => x + f(r), 0), n = sum(r => r.n);
    console.log((def ? "守備方" : "進攻方") + ":" + n + " 個關鍵局面,最好和最差平均差勝率 " + pc(sum(r => r.gap) / n));
    for (const o in nm) { const sn = sum(r => r.seen[o] || 0); if (!sn) continue; const r = sum(x => x.best[o] || 0) / sn; chk(o === "change" || !(sn > M * .1 && r > .8), " ", nm[o].padEnd(5, "　"), "可選", String(sn).padStart(4), " 是最佳", pc(r).padStart(6), " 平均比「" + (def ? "照常投" : "放手打") + "」差勝率", pc(sum(x => x.gain[o] || 0) / sn)); }
    const e = sum(r => r.edge) / n, k = sum(r => r.keys) / sum(r => r.games); chk(e > 0 && e * k / 2 < .08, "  每次都選最好的,比交給總教練多贏", pc(e), "一場約多", pc(e * k / 2));
  }
  console.log("同陣容對戰,各 " + G + " 場(誤差約 ±" + pc(.98 / Math.sqrt(G)) + ")");
  VS.forEach(([n, , lo, hi], i) => { const r = res[2 * C + i] / G; chk(r >= lo && r <= hi, n.padEnd(12, "　"), "勝率", pc(r), " 合理範圍", pc(lo) + "~" + pc(hi)); });
  { const r = res[2 * C + VS.length]; chk(r > .42 && r < .525, "連續賽程中,每次關鍵都換上最強後援,勝率", pc(r)); }
  process.exitCode = bad ? 1 : 0;
}
