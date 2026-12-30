// 從大量模擬統計壘包狀態變化,產生 win-data.js。改過 sim.js 的常數後要重跑:node manager/trans.mjs
import { writeFileSync, existsSync } from "node:fs"; import { fileURLToPath } from "node:url";
const out = fileURLToPath(new URL("win-data.js", import.meta.url));
if (!existsSync(out)) writeFileSync(out, "export const TRANS=[0,1].map(()=>Array.from({length:24},()=>[[24,0,1]]));\n");
const { newGame, play, rng, bases } = await import("./sim.js"), { league } = await import("./make.js");
const C = [0, 1].map(() => Array.from({ length: 24 }, () => new Map())), G = +process.argv[2] || 60000;
for (let i = 0; i < G; i++) {
  const L = league(9e6 + (i >> 4), 2), R = rng(i * 7 + 1), s = newGame({ ...L[0], sp: L[0].rot[i % 5] }, { ...L[1], sp: L[1].rot[(i * 3) % 5] }, i);
  while (!s.over) { const st = bases(s) * 3 + s.out, h = s.half, inn = s.inn, x = s.t[1 - h]; if (x.cur.n > 95) x.cur.n = 20; const l = play(s, R); if (s.over && !l.end) break; const to = l.end ? 24 : bases(s) * 3 + s.out, k = to * 10 + l.runs; C[h][st].set(k, (C[h][st].get(k) || 0) + 1); }
}
const T = C.map(C1 => C1.map(m => { const n = [...m.values()].reduce((a, b) => a + b, 0); return [...m].sort((a, b) => b[1] - a[1]).map(([k, v]) => [Math.floor(k / 10), k % 10, +(v / n).toFixed(5)]).filter(x => x[2] > .0002); }).map(r => { const n = r.reduce((a, x) => a + x[2], 0); return r.map(x => [x[0], x[1], +(x[2] / n).toFixed(5)]); }));
writeFileSync(out, "// 由 trans.mjs 自動產生:[客隊進攻, 主隊進攻] 的每個壘包出局狀態(壘包*3+出局)之後會變成 [狀態(24 是換局), 得分, 機率]\nexport const TRANS = " + JSON.stringify(T) + ";\n");
