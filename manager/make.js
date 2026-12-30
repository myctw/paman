// 產生測試用的虛構聯盟(能力值而已,還沒有姓名)
import { rng } from "./sim.js";
const nm = R => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R()), rt = (R, m, sd) => Math.round(Math.min(80, Math.max(20, m + nm(R) * sd)));
// 各守備位置的先發傾向:[打擊, 長打, 選球, 跑壘, 守備, 傳球]
const POS = { 2: [46, 48, 49, 38, 52, 56], 3: [53, 58, 53, 40, 47, 46], 4: [51, 45, 50, 54, 53, 48], 5: [51, 53, 50, 46, 50, 55], 6: [49, 46, 48, 55, 56, 56], 7: [53, 54, 52, 51, 47, 47], 8: [52, 48, 51, 59, 56, 52], 9: [53, 55, 52, 50, 50, 56], 0: [54, 60, 54, 40, 40, 45] };
let id = 1;
export function hitter(R, pos, d = 0, talent = 0) {
  const m = POS[pos], g = nm(R) * 3 + talent + d, [con, pow, eye, spd, fld, arm] = m.map((x, i) => rt(R, x + (i < 3 ? g : d * .4), i < 3 ? 7 : 8)), u = R();
  const can = pos === 6 ? [6, 4, 5] : pos === 4 ? [4, 6] : pos === 5 ? [5, 3] : pos === 8 ? [8, 7, 9] : pos === 7 || pos === 9 ? [7, 9] : pos ? [pos] : [3];
  return { id: id++, pos, can, bats: u < .57 ? "R" : u < .94 ? "L" : "S", con, pow, eye, spd, fld, arm, split: rt(R, 50, 8) };
}
export function pitcher(R, start, d = 0, talent = 0) {
  const g = nm(R) * 3 + talent + d;
  return { id: id++, thr: R() < .72 ? "R" : "L", velo: rt(R, (start ? 50 : 52) + g, 8), ctl: rt(R, (start ? 51 : 48) + g, 7), sta: rt(R, 50, 8), hold: rt(R, 50, 8), pit: Array.from({ length: start ? 3 + (R() < .5 ? 1 : 0) : 2 + (R() < .4 ? 1 : 0) }, () => rt(R, 50 + g, 8)), load: 0 };
}
const ORDER = b => b.con * .4 + b.pow * .3 + b.eye * .3;
export function team(R, name, sd = 1.6) {
  const tb = nm(R) * sd, tp = nm(R) * sd, bat = [2, 3, 4, 5, 6, 7, 8, 9, 0].map(p => hitter(R, p, 0, tb)), top = bat.slice().sort((a, b) => ORDER(b) - ORDER(a)), lead = top.slice(0, 5).sort((a, b) => b.eye + b.spd - a.eye - a.spd)[0], rest = top.filter(x => x !== lead);
  const lineup = [lead, rest[1], rest[0], rest[2], ...rest.slice(3)];
  return { name, lineup, bench: [hitter(R, 2, -4, tb), hitter(R, 6, -4, tb), hitter(R, 8, -4, tb), hitter(R, 3, -4, tb)], rot: [3, 1.5, 0, -1.5, -3].map(d => pitcher(R, true, d, tp)), pen: [4, 2, 0, -2, -3, -4, -5, -6].map(d => pitcher(R, false, d, tp)) };
}
export const league = (seed, n = 12) => { const R = rng(seed); return Array.from({ length: n }, (_, i) => team(R, "隊" + (i + 1))); };
// 賽程:對其他隊各 10 場(主客各半),再對兩個宿敵各多 5 場,共 120 場
export function schedule(n = 12) {
  const days = []; const rr = []; const a = Array.from({ length: n }, (_, i) => i);
  for (let r = 0; r < n - 1; r++) { rr.push(a.slice(0, n / 2).map((x, i) => [x, a[n - 1 - i]])); a.splice(1, 0, a.pop()); }
  for (let k = 0; k < 10; k++) for (const d of rr) days.push(d.map(([x, y]) => k & 1 ? [y, x] : [x, y]));
  for (let k = 0; k < 10; k++) { const d = rr[k & 1]; days.push(d.map(([x, y]) => (k >> 1) & 1 ? [y, x] : [x, y])); }
  return days;
}
