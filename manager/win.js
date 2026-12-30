// 勝率表:用一般球隊的「每個壘包出局狀態會變成什麼」推算任何局面的勝率,以及這個打席有多關鍵
import { RULE, bases } from "./sim.js";
import { TRANS } from "./win-data.js";
const D = 12, W = 2 * D + 1, N = RULE.max * 2, S = 24, cl = d => d < -D ? 0 : d > D ? W - 1 : d + D;
// we[半局][狀態][分差] = 主隊拿到的勝場(和局算半場);分差 = 主隊 - 客隊
let we, li, avg;
function build() {
  for (const half of TRANS) for (const r of half) { const n = r.reduce((a, x) => a + x[2], 0); for (const x of r) x[2] /= n; }
  const start = []; we = []; li = [];
  const after = (h, d) => {                                 // 半局 h 打完
    const inn = (h >> 1) + 1, bot = h & 1;
    if (!bot && inn >= RULE.innings && d > 0) return 1;
    if (bot && inn >= RULE.innings && d) return d > 0 ? 1 : 0;
    if (h + 1 >= N) return d > 0 ? 1 : d < 0 ? 0 : .5;
    return start[h + 1][cl(d)];
  };
  for (let h = N - 1; h >= 0; h--) {
    const bot = h & 1, inn = (h >> 1) + 1, sgn = bot ? 1 : -1, tab = Array.from({ length: S }, () => new Float64Array(W).fill(.5)), end = Float64Array.from({ length: W }, (_, i) => after(h, i - D));
    const val = (to, d) => bot && inn >= RULE.innings && d > 0 ? 1 : to === S ? end[cl(d)] : tab[to][cl(d)];
    for (let it = 0; it < 60; it++) { let mx = 0; for (let st = S - 1; st >= 0; st--) for (let i = 0; i < W; i++) { let v = 0; for (const [to, r, p] of TRANS[bot][st]) v += p * val(to, i - D + sgn * r); mx = Math.max(mx, Math.abs(v - tab[st][i])); tab[st][i] = v; } if (mx < 1e-7) break; }
    we[h] = tab; start[h] = tab[0];
    li[h] = tab.map((row, st) => Float64Array.from(row, (v, i) => { let x = 0; for (const [to, r, p] of TRANS[bot][st]) x += p * Math.abs(val(to, i - D + sgn * r) - v); return x; }));
  }
  avg = .0342;
}
const ix = s => [(s.inn - 1) * 2 + s.half, bases(s) * 3 + s.out, cl(s.t[1].run - s.t[0].run)];
// 主隊勝率
export function winP(s) { if (!we) build(); if (s.over) { const d = s.t[1].run - s.t[0].run; return d > 0 ? 1 : d < 0 ? 0 : .5; } const [h, st, d] = ix(s); return Math.min(1, Math.max(0, we[h][st][d])); }
// 關鍵程度:1 是一般打席,2 是兩倍重要
export function lev(s) { if (!we) build(); const [h, st, d] = ix(s); return li[h][st][d] / avg; }
