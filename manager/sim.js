// 棒球經營遊戲:比賽模擬核心(沒有畫面,瀏覽器和伺服器都能跑)
// 以「打席」為單位計算。能力 20~80,50 是一軍平均,每 10 分一個標準差。
// 同一個亂數種子一定得到同一場比賽。

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const lg = p => Math.log(p / (1 - p)), sg = x => 1 / (1 + Math.exp(-x)), z = r => (r - 50) / 10, cl = (x, a, b) => x < a ? a : x > b ? b : x;

// 校準用的常數,全部集中在這裡
export const K = {
  k: lg(.182), bb: lg(.069), hbp: lg(.011), hr: lg(.0132),   // hr:打進場內的球變全壘打
  type: [.45, .20, .28, .07],                             // 滾地、平飛、高飛、內野小飛球
  hit: [.268, .662, .146, .02].map(lg),
  home: .028,                                             // 主場優勢(三振、保送、安打各加一點)
  err: [.062, .016, .016, .008],
  dp: .47, wp: .020,
  sb: lg(.64), sb3: lg(.68),
};
export const RULE = { innings: 9, max: 12 };               // 12 局打完平手

// ---------- 守備位置:1 投 2 捕 3 一 4 二 5 三 6 游 7 左 8 中 9 右 ----------
const ZONE = [
  { R: [[1, .07], [2, .02], [3, .10], [4, .22], [5, .24], [6, .35]], L: [[1, .07], [2, .02], [3, .22], [4, .36], [5, .10], [6, .23]] },
  { R: [[4, .12], [6, .16], [5, .08], [3, .04], [7, .24], [8, .22], [9, .14]], L: [[4, .16], [6, .12], [5, .04], [3, .08], [7, .14], [8, .22], [9, .24]] },
  { R: [[7, .36], [8, .36], [9, .28]], L: [[7, .28], [8, .36], [9, .36]] },
  { R: [[2, .2], [3, .2], [4, .18], [5, .2], [6, .22]], L: [[2, .2], [3, .2], [4, .22], [5, .18], [6, .2]] },
];
const pick = (list, u) => { for (const [k, w] of list) if ((u -= w) < 0) return k; return list[list.length - 1][0]; };

// ---------- 開一場比賽 ----------
// team = { name, lineup:[9 人,含 pos 守備位置,指定打擊 pos 0], bench:[], sp:投手, pen:[後援], plan:{} }
const newP = p => ({ p, n: 0, bf: 0, r: 0, er: 0, out: 0, h: 0, bb: 0, k: 0, hr: 0 });
function side(t) {
  const field = []; for (const b of t.lineup) if (b.pos) field[b.pos] = b;
  return { name: t.name, plan: t.plan || {}, order: t.lineup.slice(), pos: t.lineup.map(b => b.pos), field, bench: t.bench.slice(), pen: t.pen.slice(), at: 0, run: 0, hit: 0, err: 0, cur: newP(t.sp), used: [], start: true };
}
export function newGame(away, home, seed) {
  for (const t of [away, home]) for (const p of [t.sp, ...t.pen]) p._s = p._q = undefined;   // 能力可能成長過,重算
  const s = { inn: 1, half: 0, out: 0, b: [null, null, null], t: [side(away), side(home)], over: false, ghost: 0, line: [[], []], seed };
  s.t[0].used.push(s.t[0].cur); s.t[1].used.push(s.t[1].cur); return s;
}
export function clone(s) {
  const cs = t => { const cur = { ...t.cur }; return { ...t, order: t.order.slice(), pos: t.pos.slice(), field: t.field.slice(), bench: t.bench.slice(), pen: t.pen.slice(), cur, used: [...t.used.slice(0, -1), cur] }; };
  return { ...s, b: s.b.slice(), t: s.t.map(cs), line: s.line.map(l => l.slice()) };
}
export const bases = s => (s.b[0] ? 1 : 0) + (s.b[1] ? 2 : 0) + (s.b[2] ? 4 : 0);
export const batter = s => { const t = s.t[s.half]; return t.order[t.at]; };

// 投手體力:先發約 90 球、後援約 25 球開始明顯掉;tired 0 正常,1 完全沒力
export const cap = (c, start) => (start ? 88 + z(c.p.sta) * 20 : 26 + z(c.p.sta) * 6) - (c.p.load || 0) * .45;
export const tired = (c, start) => cl(cl((c.n / Math.max(8, cap(c, start)) - .78) / .55, 0, 1.4) + (start ? 0 : (c.p.load || 0) * cl(.012 - z(c.p.sta) * .007, .001, .026)), 0, 1.6);   // 後援前幾天投太多,一上場就沒那麼好
export const stuff = p => p._s ??= z(p.velo) * .5 + p.pit.reduce((a, x) => a + z(x), 0) / p.pit.length * .5;

// ---------- 打法和投法:互相剋制,沒有一種永遠最好 ----------
// 進攻 swing 全力揮擊 > hard 搶好球 > take 等好球 > edge 閃邊角 > swing;push 推打少三振,專打往前站的內野
// 守備 dp 雙殺守備、deep 外野深守、in 往前站、out 防盜壘。數字加在 logit 上
export const OFFS = ["swing", "take", "push"], DEFS = ["hard", "edge", "dp", "deep", "in", "out"];
const MOD = {
  swing: { k: .28, bb: -.10, hr: .52, c: -.045 }, take: { k: .10, bb: .28, hr: -.12, c: -.05 }, push: { k: -.38, bb: -.24, hr: -1.0, c: -.01 },
  hard: { k: .03, bb: -.42, hr: .12, c: .035 }, edge: { k: .02, bb: .38, hr: -.24, c: -.055 }, out: { k: -.06, bb: .32, hr: 0, c: .02 },
  "swing-hard": { k: -.18, bb: 0, hr: .36, c: .08 }, "swing-edge": { k: .34, bb: -.18, hr: -.30, c: -.06 }, "take-hard": { k: .46, bb: -.22, hr: 0, c: -.07 }, "take-edge": { k: -.16, bb: .42, hr: 0, c: .04 }, "push-in": { k: 0, bb: 0, hr: 0, c: .14 },
};
// 這一招對上那一招:1 進攻方猜中,-1 守備方猜中,0 沒有特別
export function clash(s, off, def) {
  const m = off + "-" + def; if (["swing-hard", "take-edge", "push-in"].includes(m)) return 1; if (["swing-edge", "take-hard"].includes(m)) return -1;
  if (["steal", "hitrun"].includes(off)) return def === "out" ? -1 : 0; if (["bunt", "squeeze"].includes(off)) return def === "in" ? -1 : ["dp", "deep"].includes(def) ? 1 : 0; return 0;
}
// 一個打席各種結果的機率(給模擬,也給教練團估計)
export function odds(s, o, d) {
  const D = s.t[1 - s.half], c = D.cur, p = c.p, b = batter(s), hands = b.bats === "S" || b.bats !== p.thr, h = (hands ? 1 : -1.25) * (1 + z(b.split ?? 50) * .35);
  const f = tired(c, D.start), loop = D.start ? Math.max(0, Math.floor(c.bf / 9) - .8) * (.055 - .008 * Math.min(4, p.pit.length)) * 2 : 0;
  const st = stuff(p) - f * 1.15 - loop * 2, ct = z(p.ctl) - f * 1.1, e = s.half ? K.home : -K.home;
  const con = z(b.con), pw = z(b.pow), ey = z(b.eye), hr = o === "hitrun";
  const A = { k: 0, bb: 0, hr: 0, c: 0 }; for (const m of [MOD[o], MOD[d], MOD[o + "-" + d]]) if (m) for (const k in A) A[k] += m[k];
  return {
    k: sg(A.k + K.k - con * .27 + pw * .07 - ey * .06 + st * .27 - h * .05 - e - (hr ? .12 : 0)),
    bb: sg(A.bb + K.bb + ey * .30 + pw * .06 - ct * .34 + h * .05 + e - (hr ? .9 : 0)),
    hbp: sg(K.hbp - ct * .15),
    hr: sg(A.hr + K.hr + pw * .56 + con * .04 - st * .17 + h * .08 + e - (hr ? .8 : 0)),
    c: A.c + con * .135 + pw * .035 - st * .055 + h * .035 + e,
  };
}

const score = (s, r, n, L) => { if (!r) return 0; const T = s.t[s.half], c = s.t[1 - s.half].cur; T.run++; c.r++; if (!r.ue && s.out + s.ghost < 3) c.er++; L.runs++; (L.sc ??= []).push(r.b.id); return 1; };
const outs = (s, n) => { s.out += n; s.t[1 - s.half].cur.out += n; };
const walkoff = s => s.half === 1 && s.inn >= RULE.innings && s.t[1].run > s.t[0].run;
// 壘上的人用 { b:打者, ue:失誤上壘 } 表示
function pushBases(s, me, L) { const b = s.b; if (b[0]) { if (b[1]) { if (b[2]) score(s, b[2], 0, L); b[2] = b[1]; } b[1] = b[0]; } b[0] = me; }
function adv1(s, L) { score(s, s.b[2], 0, L); s.b[2] = s.b[1]; s.b[1] = s.b[0]; s.b[0] = null; }

// 能不能用這個戰術
export function can(s, o) {
  const [a, b, c] = s.b, m = s.t[s.half];
  if (o === "hit" || OFFS.includes(o)) return true;
  if (o === "bunt") return s.out < 2 && !!(a || b) && !c;
  if (o === "squeeze") return s.out < 2 && !!c && !(a && b);
  if (o === "steal") return !!((a && !b) || (b && !c));
  if (o === "hitrun") return s.out < 2 && !!a && !b;
  if (o === "pinch") return m.bench.length > 0;
  if (o === "run") return !!runTo(s);
  // 守備
  if (o === "pitch" || o === "hard" || o === "edge") return true;
  if (o === "in") return s.out < 2 && !!(a || b || c);
  if (o === "dp") return s.out < 2 && !!a;
  if (o === "deep") return !!(a || b) || s.out === 2;
  if (o === "out") return can(s, "steal");
  if (o === "walk") return !a && !!(b || c);
  return false;
}
// 盜壘:回傳成功率
export function stealP(s) {
  const D = s.t[1 - s.half], third = !!(s.b[1] && !s.b[2]), r = third ? s.b[1] : s.b[0], ca = D.field[2];
  return sg((third ? K.sb3 - .25 : K.sb) + z(r.b.spd) * .36 - z(ca.arm) * .32 - z(D.cur.p.hold ?? 50) * .12);
}

// 打一個打席。off:進攻戰術,def:守備布陣(""、"in" 趨前、"walk" 故意保送)
export function play(s, R, off = "hit", def = "") {
  const T = s.t[s.half], D = s.t[1 - s.half], c = D.cur, B = batter(s), L = { b: B, p: c.p, inn: s.inn, half: s.half, out0: s.out, base0: bases(s), runs: 0, dp: 0, ev: "", off, def, sb: 0, cs: 0 };
  const me = { b: B, ue: false };
  if (!can(s, off)) off = "hit";
  if (def === "pitch" || def !== "walk" && !can(s, def)) def = "";
  if (def === "walk") { pushBases(s, me, L); c.bb++; c.bf++; L.ev = "IBB"; return done(s, L, true); }
  // 暴投、捕逸
  if ((s.b[0] || s.b[1] || s.b[2]) && R() < K.wp * (1 - z(D.cur.p.ctl) * .25)) { adv1(s, L); L.wp = 1; if (walkoff(s)) { L.ev = "WP"; return done(s, L, false); } }
  if (off === "steal" && can(s, "steal")) {
    const third = !!(s.b[1] && !s.b[2]), i = third ? 1 : 0, both = third && s.b[0], ok = R() < stealP(s) - (def === "out" ? .30 : 0);
    L.thief = s.b[i].b.id; if (ok) { L.sb = 1; s.b[i + 1] = s.b[i]; s.b[i] = null; if (both) { s.b[1] = s.b[0]; s.b[0] = null; L.sb = 2; } }
    else { L.cs = 1; s.b[i] = null; if (both) { s.b[1] = s.b[0]; s.b[0] = null; } outs(s, 1); if (s.out >= 3) { c.n += 2; L.ev = "CS"; return done(s, L, false); } }
  }
  if (off === "hitrun" && def === "out" && can(s, "hitrun") && R() < .5) { L.thief = s.b[0].b.id; L.cs = 1; s.b[0] = null; outs(s, 1); off = "hit"; if (s.out >= 3) { c.n += 2; L.ev = "CS"; return done(s, L, false); } }   // 被捕手料到
  c.bf++; if (off === "take") c.n += 1 + Math.floor(R() * 2);
  if (off === "bunt" && !can(s, "bunt") || off === "squeeze" && !can(s, "squeeze")) off = "hit";
  if (off === "bunt" || off === "squeeze") return bunt(s, R, off, def, L, me);
  const q = odds(s, off, def); let u = R();
  const tot = q.bb + q.hbp + q.k, sc = tot > .85 ? .85 / tot : 1;
  if ((u -= q.bb * sc) < 0) { c.n += 4 + Math.floor(R() * 4); c.bb++; L.ev = "BB"; pushBases(s, me, L); return done(s, L, true); }
  if ((u -= q.hbp * sc) < 0) { c.n += 1 + Math.floor(R() * 5); L.ev = "HBP"; pushBases(s, me, L); return done(s, L, true); }
  if ((u -= q.k * sc) < 0) {
    c.n += 3 + Math.floor(R() * 4.6); c.k++; L.ev = "K"; outs(s, 1);
    if (off === "hitrun" && s.out < 3 && s.b[0] && R() < .62) { s.b[0] = null; outs(s, 1); L.cs = 1; L.dp = 1; }
    return done(s, L, true);
  }
  c.n += 1 + Math.floor(R() * 5.6);
  if (R() < q.hr) { L.ev = "HR"; c.h++; c.hr++; T.hit++; for (let i = 2; i >= 0; i--) { score(s, s.b[i], 0, L); s.b[i] = null; } score(s, me, 0, L); return done(s, L, true); }
  // 場內球
  const gb = K.type[0] - z(B.pow) * .025 + (off === "push" ? .05 : off === "swing" ? -.05 : 0); u = R(); const ty = u < gb ? 0 : (u -= gb) < K.type[1] ? 1 : (u -= K.type[1]) < K.type[2] ? 2 : 3;
  const side = B.bats === "S" ? (c.p.thr === "R" ? "L" : "R") : B.bats, fp = pick(ZONE[ty][side], R()), F = fp === 1 ? null : D.field[fp], fz = F ? z(F.fld) : 0;
  L.ty = ty; L.to = fp;
  let hp = K.hit[ty] + q.c - fz * .115 - (ty === 0 && F && fp > 2 ? z(F.arm) * .045 : 0) - (ty > 0 && fp > 6 ? z(F.spd) * .05 : 0) + (ty === 0 ? z(B.spd) * .045 : 0);
  if (def === "in") hp += s.b[2] ? (ty === 0 ? .42 : ty === 3 ? .6 : .12) : ty === 0 ? .26 : .06;
  if (def === "dp" && ty === 0) hp += .15; if (def === "deep") hp += [0, .10, -.30, .5][ty];
  if (off === "hitrun" && ty === 0) hp += .04;
  if (R() < sg(hp)) {
    c.h++; T.hit++; u = R();
    const p3 = ty === 0 ? .004 : ty === 1 ? .016 : .06, p2 = ty === 0 ? .055 : ty === 1 ? .19 : ty === 2 ? .45 : 0, xb = (1 + z(B.spd) * .10) * (def === "deep" ? .5 : off === "push" ? .6 : off === "swing" ? 1.15 : 1);
    if (fp > 0 && u < p3 * (1 + z(B.spd) * .5)) { L.ev = "3B"; for (let i = 2; i >= 0; i--) { score(s, s.b[i], 0, L); s.b[i] = null; } s.b[2] = me; }
    else if (u < p3 + p2 * xb) hit2(s, R, L, me, off, F); else hit1(s, R, L, me, off, F, ty);
    return done(s, L, true);
  }
  if (R() < K.err[ty] * (1 - fz * .35)) { L.ev = "E"; D.err++; me.ue = true; s.ghost++; if (s.b[0] && !s.b[1] || !s.b[0]) { adv1(s, L); s.b[0] = me; } else pushBases(s, me, L); return done(s, L, true); }
  L.ev = ["GO", "LO", "FO", "PO"][ty];
  if (ty === 0) ground(s, R, L, me, off, def, B, F, fz);
  else {
    outs(s, 1);
    if (s.out < 3) {
      if (ty === 1 && (s.b[0] || s.b[1]) && R() < (off === "hitrun" ? .52 : .045)) { const i = s.b[0] ? 0 : 1; s.b[i] = null; outs(s, 1); L.dp = 1; }
      else if (ty === 2) {
        const arm = F ? z(F.arm) : 0;
        if (s.b[2] && R() < .64 + z(s.b[2].b.spd) * .06 - arm * .10) { score(s, s.b[2], 0, L); s.b[2] = null; L.sf = 1; }
        if (s.b[1] && !s.b[2] && R() < .22 + z(s.b[1].b.spd) * .05 - arm * .04) { s.b[2] = s.b[1]; s.b[1] = null; }
      }
    }
  }
  return done(s, L, true);
}
function hit1(s, R, L, me, off, F, ty) {
  L.ev = "1B"; const b = s.b, two = s.out === 2, arm = F ? z(F.arm) : 0, go = off === "hitrun" ? .22 : 0;
  score(s, b[2], 0, L); b[2] = null;
  if (b[1]) { const r = b[1]; b[1] = null; if (R() < .55 + z(r.b.spd) * .065 - arm * .09 + (two ? .22 : 0)) { if (R() < .035 + arm * .01) { outs(s, 1); L.oob = 1; } else score(s, r, 0, L); } else b[2] = r; }
  if (s.out >= 3) return;
  if (b[0]) { const r = b[0]; b[0] = null; if (!b[2] && R() < .27 + z(r.b.spd) * .055 - arm * .06 + (two ? .08 : 0) + go) b[2] = r; else b[1] = r; }
  b[0] = me;
}
function hit2(s, R, L, me, off, F) {
  L.ev = "2B"; const b = s.b; score(s, b[2], 0, L); score(s, b[1], 0, L); b[2] = b[1] = null;
  if (b[0]) { const r = b[0]; b[0] = null; if (R() < .40 + z(r.b.spd) * .08 - (F ? z(F.arm) * .08 : 0) + (s.out === 2 ? .2 : 0) + (off === "hitrun" ? .3 : 0)) score(s, r, 0, L); else b[2] = r; }
  b[1] = me;
}
function ground(s, R, L, me, off, def, B, F, fz) {
  const b = s.b, o = s.out;
  if (o === 2) { outs(s, 1); return; }
  // 三壘有人、內野趨前:先擋得分
  if (def === "in" && b[2]) {
    if (!b[0] || R() > .35) {
      const u = R(); if (u < .30) { outs(s, 1); L.home = 1; if (b[0]) { b[2] = b[1]; b[1] = b[0]; } else { b[2] = b[1]; b[1] = null; } b[0] = me; return; }   // 本壘觸殺
      outs(s, 1); if (u > .88) { score(s, b[2], 0, L); b[2] = null; } if (b[0] && !b[1]) { b[1] = b[0]; b[0] = null; } return;
    }
  }
  if (b[0]) {
    if (off !== "hitrun" && R() < K.dp + (def === "dp" ? .13 : off === "push" ? -.10 : 0) - z(B.spd) * .05 + fz * .03 + (F ? z(F.arm) * .03 : 0)) {          // 雙殺
      outs(s, 2); L.dp = 1; b[0] = null; if (s.out < 3) { score(s, b[2], 0, L); b[2] = b[1]; b[1] = null; } return;
    }
    if (off !== "hitrun" && R() < .55) { outs(s, 1); if (b[2] && R() < .8) { score(s, b[2], 0, L); b[2] = null; } if (b[1] && !b[2]) { b[2] = b[1]; b[1] = null; } b[0] = me; return; }   // 封殺二壘
    outs(s, 1); adv1(s, L); return;
  }
  outs(s, 1);
  if (b[2] && R() < (off === "push" ? .70 : .56) + z(b[2].b.spd) * .05) { score(s, b[2], 0, L); b[2] = null; }
  if (b[1] && !b[2] && R() < (off === "push" ? .82 : .62)) { b[2] = b[1]; b[1] = null; }
}
function bunt(s, R, off, def, L, me) {
  const D = s.t[1 - s.half], c = D.cur, B = me.b, sk = z(B.con) * .035 + z(B.eye) * .01 - stuff(c.p) * .02, b = s.b, u = R(); c.n += 1 + Math.floor(R() * 3.4);
  if (off === "squeeze") {
    const ok = .76 + sk + z(b[2].b.spd) * .02 - (def === "in" ? .16 : 0), hit = .07 + z(B.spd) * .02 - (def === "in" ? .04 : 0);
    if (u < hit) { L.ev = "1B"; c.h++; s.t[s.half].hit++; adv1(s, L); b[0] = me; }
    else if (u < ok) { L.ev = "SH"; outs(s, 1); adv1(s, L); }
    else if (u < ok + .16) { L.ev = "SQX"; b[2] = null; outs(s, 1); if (s.out < 3) { c.bf--; return done(s, L, false); } return done(s, L, false); }   // 沒碰到,三壘跑者出局,打者還在
    else if (u < ok + .21) { L.ev = "PO"; b[2] = null; outs(s, 2); L.dp = 1; }
    else { L.ev = "GO"; b[2] = null; outs(s, 1); if (b[0]) { b[1] = b[0]; } b[0] = me; L.home = 1; }
    return done(s, L, true);
  }
  const hit = .085 + z(B.spd) * .03 + (def === "dp" || def === "deep" ? .06 : 0), ok = .83 + sk + (b[1] ? -.05 : 0) - (def === "in" ? .22 : 0);
  if (u < hit) { L.ev = "1B"; c.h++; s.t[s.half].hit++; adv1(s, L); b[0] = me; }
  else if (u < hit + .025) { L.ev = "E"; D.err++; s.ghost++; me.ue = true; adv1(s, L); b[0] = me; }   // 處理短打失誤
  else if (u < ok) { L.ev = "SH"; outs(s, 1); adv1(s, L); }
  else if (u < ok + .10) { L.ev = "GO"; outs(s, 1); if (b[1]) { b[1] = b[0]; } b[0] = me; }       // 前位跑者被封殺
  else if (u < ok + .12) { L.ev = "GO"; L.dp = 1; outs(s, 2); b[b[0] ? 0 : 1] = null; if (s.out < 3 && b[1]) { b[2] = b[1]; b[1] = null; } }
  else { L.ev = u < ok + .17 ? "PO" : "K"; if (L.ev === "K") c.k++; outs(s, 1); }
  return done(s, L, true);
}
// 打席結束:換打者、換局、判斷比賽結束
function done(s, L, next) {
  const T = s.t[s.half]; if (next) T.at = (T.at + 1) % 9;
  const row = s.line[s.half]; row[s.inn - 1] = (row[s.inn - 1] || 0) + L.runs;
  if (walkoff(s)) { s.over = true; return L; }
  if (s.out >= 3) {
    s.out = 0; s.ghost = 0; s.b = [null, null, null]; L.end = 1;
    if (s.half === 0) { s.half = 1; if (s.inn >= RULE.innings && s.t[1].run > s.t[0].run) s.over = true; }
    else { if (s.inn >= RULE.innings && s.t[0].run !== s.t[1].run || s.inn >= RULE.max) s.over = true; else { s.inn++; s.half = 0; } }
  }
  return L;
}
// 換人
export function change(s, sideNo, p) { const t = s.t[sideNo]; t.pen = t.pen.filter(x => x !== p); t.cur = newP(p); t.used.push(t.cur); t.start = false; }
export function pinch(s, p) {
  const t = s.t[s.half], i = t.at, ps = t.pos[i]; t.bench = t.bench.filter(x => x !== p); t.order[i] = p;
  if (ps) t.field[ps] = p.can?.includes(ps) ? p : { ...p, fld: Math.max(20, p.fld - 12) };                  // 守不熟的位置守備打折
}
// 代跑:最前面、跑得慢的一二壘跑者,換上板凳最快的人。回傳 [壘, 代跑的人] 或 null
export function runTo(s) {
  const t = s.t[s.half]; if (s.inn < 6 || t.bench.length < 2) return null; const i = s.b[1] ? 1 : s.b[0] ? 0 : -1; if (i < 0) return null;
  const x = t.bench.slice().sort((a, b) => b.spd - a.spd)[0]; return x.spd >= s.b[i].b.spd + 12 ? [i, x] : null;
}
export function runFor(s, [i, p]) {
  const t = s.t[s.half], k = t.order.findIndex(x => x.id === s.b[i].b.id); if (k < 0) return; const ps = t.pos[k]; t.bench = t.bench.filter(x => x !== p); t.order[k] = p; s.b[i] = { ...s.b[i], b: p };
  if (ps) t.field[ps] = p.can?.includes(ps) ? p : { ...p, fld: Math.max(20, p.fld - 12) };
}
