// 總教練(電腦操作,玩家不在線上時也用這套)、關鍵時刻、教練團的機率估計
import { play, clone, change, pinch, can, stealP, tired, cap, stuff, bases, batter, odds, rng } from "./sim.js";
import { winP, lev } from "./win.js";
const z = r => (r - 50) / 10;
// 賽前方針的預設值:每項 0~2,1 是一般
export const PLAN = { bunt: 1, steal: 1, hook: 1 };
export const penQ = p => p._q ??= stuff(p) * .6 + z(p.ctl) * .4;
export const batQ = (b, p) => z(b.con) * .45 + z(b.pow) * .35 + z(b.eye) * .25 + (b.bats === "S" || b.bats !== p.thr ? .15 : -.15);
const fresh = t => t.pen.filter(p => (p.load || 0) < 28 + z(p.sta) * 9);

// 要換誰:回傳投手或 null
export function pullTo(s) {
  const no = 1 - s.half, t = s.t[no], c = t.cur, f = tired(c, t.start), pl = { ...PLAN, ...t.plan }, L = lev(s), d = t.run - s.t[s.half].run, clean = !s.out && !bases(s);
  let pull = false;
  if (t.start) pull = f > [.62, .42, .22][pl.hook] || (f > .15 && L > 1.7) || (c.r >= 5 && s.inn <= 6 && c.er >= 5) || c.r >= 8 || (clean && s.inn >= 8 && Math.abs(d) <= 3 && f > .05);
  else pull = f > .45 || (clean && c.out >= 3 && (L > .6 || f > .2)) || (c.r >= 3 && L > .8);
  if (!pull) return null;
  const f1 = fresh(t); if (!f1.length) { if (f < .9) return null; const any = t.pen.slice().sort((a, b) => (a.load || 0) - (b.load || 0)); return any[0] || null; }
  f1.sort((a, b) => penQ(b) - penQ(a));
  if (s.inn >= 9 && d >= 1 && d <= 3 || s.inn >= 9 && d === 0) return f1[0];                              // 守成、平手用最好的
  if (Math.abs(d) >= 5 || L < .5) return f1[f1.length - 1];
  const best = f1.length > 1 && s.inn < 9 && L < 2.2 ? 1 : 0;                                               // 把守護神留到最後
  return d >= -1 ? f1[Math.min(best, f1.length - 1)] : f1[f1.length >> 1];
}
// 代打:後段落後或平手、板凳明顯比較強才換
export function pinchTo(s) {
  const t = s.t[s.half], b = batter(s), p = s.t[1 - s.half].cur.p; if (s.inn < 7 || t.run > s.t[1 - s.half].run || lev(s) < 1.2) return null;
  let best = null, bq = batQ(b, p) + .55; for (const x of t.bench) { if (x.can?.includes(2) && t.bench.filter(y => y.can?.includes(2)).length < 2) continue; const q = batQ(x, p); if (q > bq) { bq = q; best = x; } } return best;
}
export function offense(s, R) {
  const t = s.t[s.half], pl = { ...PLAN, ...t.plan }, b = batter(s), d = t.run - s.t[1 - s.half].run, weak = z(b.con) * .5 + z(b.pow) * .5;
  if (can(s, "steal") && !(s.b[1] && s.out === 2)) { const p = stealP(s), third = !!(s.b[1]); if (p > .62 && Math.abs(d) <= 4 && R() < (third ? .05 : .24) * [.3, 1, 2.2][pl.steal] * (p > .78 ? 1.6 : 1)) return "steal"; }
  if (can(s, "squeeze") && s.inn >= 7 && Math.abs(d) <= 1 && weak < -.6 && R() < .10 * pl.bunt) return "squeeze";
  if (can(s, "bunt") && !s.out && Math.abs(d) <= 1 && R() < (s.inn >= 7 ? .75 : .34) * pl.bunt * (weak < -.3 ? 1.2 : weak < .4 ? .6 : .08)) return "bunt";
  if (can(s, "hitrun") && Math.abs(d) <= 3 && z(b.con) > .3 && R() < .03) return "hitrun";
  return "hit";
}
export function defense(s) {
  const d = s.t[1 - s.half].run - s.t[s.half].run;
  if (s.b[2] && s.out < 2 && s.inn >= 7 && d <= 1 && d >= -1) return "in";
  if (s.half && s.inn >= 9 && d === 0 && s.out < 2 && s.b[2] && !s.b[0]) return "walk";
  if (s.out === 2 && !s.b[0] && (s.b[1] || s.b[2]) && s.inn >= 7 && Math.abs(d) <= 1) { const t = s.t[s.half], n = t.order[(t.at + 1) % 9], p = s.t[1 - s.half].cur.p; if (batQ(batter(s), p) - batQ(n, p) > .9) return "walk"; }
  return "";
}
// 電腦打完一個打席
export function auto(s, R) { const p = pullTo(s); if (p) change(s, 1 - s.half, p); const h = pinchTo(s); if (h) pinch(s, h); return play(s, R, offense(s, R), defense(s)); }

// ---------- 關鍵時刻 ----------
// n:這場已經停過幾次。越停越挑,一場約 5~8 次
export function keyMoment(s, n) { const ahead = n - 6 * Math.min(1, (s.inn - .5 + s.half * .5) / 9); return (n < 8 || n < 10 && lev(s) > 6) && lev(s) >= Math.min(6, Math.max(.95, 1.9 + ahead * (ahead > 0 ? 1 : .3))); }

// 進攻方、守備方這時候有哪些選項。[代號, 說明, 人]
export function choices(s, sideNo) {
  const o = [];
  if (sideNo === s.half) {
    o.push(["hit"]); for (const k of ["bunt", "squeeze", "steal", "hitrun"]) if (can(s, k) && !(k === "steal" && stealP(s) < .4)) o.push([k]);
    const p = s.t[1 - s.half].cur.p, b = s.t[s.half].bench.slice().sort((a, c) => batQ(c, p) - batQ(a, p))[0]; if (b) o.push(["pinch", b]);
  } else {
    o.push(["pitch"]); if (s.b[2] && s.out < 2) o.push(["in"]); if (!s.b[0] && (s.b[1] || s.b[2])) o.push(["walk"]);
    fresh(s.t[sideNo]).sort((a, b) => penQ(b) - penQ(a)).slice(0, 3).forEach(p => o.push(["change", p]));
  }
  return o;
}
// 照選項打這個打席;另一方不指定就由總教練決定
export function act(s, R, off, def) {
  if (def) { if (def[0] === "change") change(s, 1 - s.half, def[1]); } else { const p = pullTo(s); if (p) change(s, 1 - s.half, p); }
  if (off) { if (off[0] === "pinch") pinch(s, off[1]); } else { const h = pinchTo(s); if (h) pinch(s, h); }
  const o = off ? (off[0] === "pinch" ? "hit" : off[0]) : offense(s, R), d = def ? (def[0] === "in" || def[0] === "walk" ? def[0] : "") : defense(s);
  return play(s, R, o, d);
}
// 教練團估計:把這半局模擬 n 次。回傳 { run 得分機率, dp 雙殺, win 這一方勝率 }
export function estimate(s, sideNo, opt, n, seed) {
  const R = rng(seed), half = s.half, inn = s.inn, r0 = s.t[half].run; let run = 0, dp = 0, win = 0;
  for (let i = 0; i < n; i++) {
    const g = clone(s), L = act(g, R, sideNo === half ? opt : null, sideNo === half ? null : opt); dp += L.dp ? 1 : 0;
    while (!g.over && g.half === half && g.inn === inn) auto(g, R);
    run += g.t[half].run > r0 ? 1 : 0; const w = winP(g); win += sideNo ? w : 1 - w;
  }
  return { run: run / n, dp: dp / n, win: win / n };
}
