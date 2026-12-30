// 總教練(電腦操作,玩家不在線上時也用這套)、關鍵時刻、教練團的機率估計
import { play, clone, change, pinch, runTo, runFor, can, stealP, tired, cap, stuff, bases, batter, odds, rng } from "./sim.js";
import { winP, lev } from "./win.js";
const z = r => (r - 50) / 10;
// 賽前方針的預設值:每項 0~2,1 是一般
export const PLAN = { bunt: 1, steal: 1, hook: 1, bat: 1, zone: 1 };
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
// ---------- 對手的盤算 ----------
// 每一隊有自己的習慣(由隊名決定),同一種打法會用得比較多
const HO = ["swing", "take", "push", "steal", "bunt"], HD = ["hard", "edge", "in", "deep", "dp"];
export function habit(name) { let h = 7; for (const c of name) h = h * 31 + c.charCodeAt(0) >>> 0; return [HO[h % 5], HD[(h >>> 4) % 5]]; }
// 這個局面每一招的份量。off:要看的是進攻方
export function weights(s, off) {
  const T = s.t[s.half], D = s.t[1 - s.half], b = batter(s), c = D.cur, d = T.run - D.run, late = s.inn >= 7, w = {}, up = x => Math.max(.1, x), f = tired(c, D.start), risk = s.b[2] && s.out < 2;
  if (off) {
    w.hit = 1.1; w.swing = up(.5 + z(b.pow) * .3 + (d < -1 ? .25 : 0)); w.take = up(.5 + z(b.eye) * .22 - z(c.p.ctl) * .25 + f * .5 + (bases(s) ? 0 : .15)); w.push = up(.35 + z(b.con) * .15 - z(b.pow) * .15 + (risk ? .4 : 0));
    if (can(s, "steal") && s.out < 3) w.steal = Math.max(0, (stealP(s) - .5) * 1.7); if (can(s, "hitrun")) w.hitrun = .16;
    if (can(s, "bunt") && !s.out && Math.abs(d) <= 1) w.bunt = up(.35 - z(b.con) * .2 - z(b.pow) * .2) * (late ? 1.5 : .7); if (can(s, "squeeze") && late && Math.abs(d) <= 1) w.squeeze = up(.1 - z(b.con) * .12);
  } else {
    const open = !s.b[0] && (s.b[1] || s.b[2]), q = batQ(b, c.p);
    w.pitch = 1; w.hard = up(.55 - q * .35 + z(c.p.ctl) * .12 + (open ? -.2 : .15)); w.edge = up(.45 + q * .35 + (open ? .5 : 0));
    if (can(s, "dp")) w.dp = .5; if (can(s, "deep")) w.deep = d === -1 && late || s.out === 2 && late ? .5 : .12; if (can(s, "out")) w.out = up((stealP(s) - .55) * 1.2); if (can(s, "in")) w.in = risk ? (Math.abs(d) <= 1 ? .7 : .12) : !s.out && Math.abs(d) <= 1 && z(b.pow) < .3 ? .3 : 0;
  }
  const h = habit(T.name && off ? T.name : D.name)[off ? 0 : 1]; if (w[h]) w[h] *= 1.8; return w;
}
const draw = (w, R) => { let t = 0; for (const k in w) t += w[k]; let u = R() * t; for (const k in w) if ((u -= w[k]) < 0) return k; return Object.keys(w)[0]; };
export const intent = (s, R, off) => { if (!off && defense(s) === "walk") return "walk"; return draw(weights(s, off), R); };
export const lead = w => Object.keys(w).filter(k => ["hit", "pitch", "swing", "take", "push", "hard", "edge"].includes(k)).sort((a, b) => w[b] - w[a])[0];   // 教練平常會建議的
// 看對手動向:站位看得到,一定準;想法只能猜,資料中心越好越準
export const SEEN = ["in", "dp", "deep", "walk"];
export function peek(s, R, off, data = 0) { const real = intent(s, R, off), sure = SEEN.includes(real), acc = Math.min(.9, .66 + data * .06); let k = real; if (!sure && R() > acc) { const w = weights(s, off); for (const x of [real, ...SEEN]) delete w[x]; k = draw(w, R); } return { real, k, sure, acc: sure ? 1 : acc }; }

// 電腦打完一個打席。方針裡的打擊、投球習慣也在這裡生效
const wish = (t, k, v) => { const i = t.plan?.[k] ?? 1; return i === 1 ? "" : v[i]; };
export function auto(s, R, keep) { const p = !keep && pullTo(s); if (p) change(s, 1 - s.half, p); const h = pinchTo(s); if (h) pinch(s, h); const o = offense(s, R); return play(s, R, o === "hit" && wish(s.t[s.half], "bat", ["take", "", "swing"]) || o, defense(s) || wish(s.t[1 - s.half], "zone", ["edge", "", "hard"])); }

// ---------- 關鍵時刻 ----------
// n:這場已經停過幾次。越停越挑,一場約 5~8 次
export function keyMoment(s, n) { const ahead = n - 6 * Math.min(1, (s.inn - .5 + s.half * .5) / 9); return (n < 8 || n < 10 && lev(s) > 6) && lev(s) >= Math.min(6, Math.max(.95, 1.9 + ahead * (ahead > 0 ? 1 : .3))); }

// 進攻方、守備方這時候有哪些選項。[代號, 說明, 人]
export function choices(s, sideNo) {
  const o = [], d = Math.abs(s.t[0].run - s.t[1].run);
  if (sideNo === s.half) {
    for (const k of ["hit", "swing", "take", "push"]) o.push([k]); for (const k of ["bunt", "squeeze", "steal", "hitrun"]) if (can(s, k) && !(k === "steal" && stealP(s) < .4) && !(k === "bunt" && d > 3)) o.push([k]);
    const p = s.t[1 - s.half].cur.p, b = s.t[s.half].bench.slice().sort((a, c) => batQ(c, p) - batQ(a, p))[0]; if (b) o.push(["pinch", b]); const r = runTo(s); if (r) o.push(["run", r[1]]);
  } else {
    for (const k of ["pitch", "hard", "edge"]) o.push([k]); if (can(s, "in") && (s.b[2] || !s.out && d <= 2)) o.push(["in"]); if (can(s, "dp")) o.push(["dp"]); if (can(s, "deep") && s.inn >= 6) o.push(["deep"]); if (can(s, "out") && stealP(s) > .5) o.push(["out"]); if (can(s, "walk")) o.push(["walk"]);
    fresh(s.t[sideNo]).sort((a, b) => penQ(b) - penQ(a)).slice(0, 2).forEach(p => o.push(["change", p]));
  }
  return o;
}
// 照選項打這個打席;另一方不指定就由總教練決定。opp:對手已經想好的招
export function act(s, R, off, def, opp) {
  if (def?.[0] === "keep") return auto(s, R, true);   // 照方針守,但先不換投手
  if (def) { if (def[0] === "change") change(s, 1 - s.half, def[1]); } else { const p = pullTo(s); if (p) change(s, 1 - s.half, p); }
  if (off) { if (off[0] === "pinch") pinch(s, off[1]); if (off[0] === "run") { const r = runTo(s); if (r) runFor(s, r); } } else { const h = pinchTo(s); if (h) pinch(s, h); }
  if (!off && !def) return auto(s, R);
  const o = off ? (off[0] === "pinch" || off[0] === "run" ? "hit" : off[0]) : opp || intent(s, R, true), d = def ? (def[0] === "change" ? "pitch" : def[0]) : opp || intent(s, R, false);
  return play(s, R, o, d);
}
// 教練團估計:把這半局模擬 n 次。回傳 { run 得分機率, dp 雙殺, win 這一方勝率 }
// see:看到的對手動向,照它的準度混進去;不給就當作完全不知道
export function estimate(s, sideNo, opt, n, seed, see) {
  const R = rng(seed), half = s.half, inn = s.inn, r0 = s.t[half].run; let run = 0, dp = 0, win = 0;
  for (let i = 0; i < n; i++) {
    const g = clone(s), L = act(g, R, sideNo === half ? opt : null, sideNo === half ? null : opt, see && R() < see.acc ? see.k : null); dp += L.dp ? 1 : 0;
    while (!g.over && g.half === half && g.inn === inn) auto(g, R);
    run += g.t[half].run > r0 ? 1 : 0; const w = winP(g); win += sideNo ? w : 1 - w;
  }
  return { run: run / n, dp: dp / n, win: win / n };
}
