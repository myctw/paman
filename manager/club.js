// 球團經營引擎:選秀、陣容、訓練、傷病、交易、合約、球場生意、賽季、季後賽、休季。
// 只有計算、沒有畫面。狀態 S 是純 JSON,之後可以原封不動搬到伺服器。金額單位都是「萬元」。
import { rng, newGame, stuff } from "./sim.js";
import { auto } from "./coach.js";
import { hitter, pitcher, schedule } from "./make.js";
import { CLUBS, fullname } from "./names.js";

export const DAYS = 40, PER = 3, CAP = 24000, ROSTER = 40, TOP = 26, DEADLINE = 28, HAND = 10;
const cl = (x, a, b) => x < a ? a : x > b ? b : x, nm = R => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R());
export const BK = ["con", "pow", "eye", "spd", "fld", "arm"], PK = ["velo", "brk", "ctl", "sta"];
export const KN = { con: "打擊", pow: "長打", eye: "選球", spd: "跑壘", fld: "守備", arm: "傳球", velo: "球速", brk: "變化", ctl: "控球", sta: "體力" };
export const rnd = S => rng((S.seed + 7919 * ++S.tick) >>> 0);
const pick = (R, a) => a[Math.floor(R() * a.length)];
const isP = p => p.t === "P", get = (p, k) => k === "brk" ? p.pit.reduce((a, x) => a + x, 0) / p.pit.length : p[k];
function bump(p, k, d) { const f = x => cl(x + d, 20, 80); if (k === "brk") p.pit = p.pit.map(f); else p[k] = f(p[k]); p._s = p._q = undefined; }

// ---------- 球員的價值(引擎內部用,畫面不直接顯示) ----------
const DW = { 0: 0, 2: .34, 3: .08, 4: .22, 5: .2, 6: .34, 7: .1, 8: .28, 9: .14 };
export const off = p => p.con * .42 + p.pow * .3 + p.eye * .2 + p.spd * .08;
const glove = (p, pos) => (pos === 2 ? p.fld * .45 + p.arm * .55 : p.fld * .65 + p.arm * .35) - (pos && !p.can.includes(pos) ? (pos === 2 ? 22 : 13) : 0);
export const at = (p, pos) => off(p) + (pos ? (glove(p, pos) - 50) * DW[pos] : -1.5);
export const val = p => isP(p) ? 50 + ((p.velo - 50) * .5 + (get(p, "brk") - 50) * .5) * .6 + (p.ctl - 50) * .4 + (p.role === "SP" ? (p.sta - 50) * .08 : -2.5) : Math.max(...p.can.map(k => at(p, k)), at(p, 0));
export const wage = p => Math.round((60 + Math.max(0, val(p) - 38) ** 2 * 4.1) / 10) * 10;      // 合理年薪
const worth = p => { const v = val(p), g = p.age < 27 ? p.gr * .55 : p.age > 31 ? -(p.age - 31) * 1.1 : 0; return Math.max(0, v + g - 40) ** 2 * (1 + Math.min(3, p.yrs) * .08) - Math.max(0, p.sal - wage(p)) * .12; };   // 交易價值
export const TIER = [[60, "明星級"], [54, "主力級"], [48, "一軍級"], [43, "板凳級"], [0, "二軍級"]];

// ---------- 球探看到的數字:有誤差,觀察越深越準 ----------
const hash = (a, b, c) => rng(((a * 73856093) ^ (b * 19349663) ^ (c * 83492791)) >>> 0);
const err = (S, p, i) => nm(hash(p.id, i + 1, S.seed)) * (S.club[0].ids.includes(p.id) ? 0 : [6.5, 4, 2, .8][p.k || 0] * (1 - S.fac.scout * .06));
export const see = (S, p, k) => cl(Math.round((get(p, k) + err(S, p, "con pow eye spd fld arm velo brk ctl sta".split(" ").indexOf(k))) / (S.club[0].ids.includes(p.id) ? 1 : 5)) * (S.club[0].ids.includes(p.id) ? 1 : 5), 20, 80);   // 自己的球員看得到確實數字
export const eye = (S, p) => val(p) + err(S, p, 11) * .6 + (p.age < 27 ? Math.max(0, p.gr + err(S, p, 12) * .7) * .3 : 0);   // 球探排名用
export const tier = (S, p) => TIER.find(t => val(p) + err(S, p, 11) * .6 >= t[0])[1];
export const hope = (S, p) => { const g = p.age >= 27 ? 0 : p.gr + err(S, p, 12) * .7; return p.age >= 32 ? "開始下滑" : p.age >= 27 ? "巔峰期" : g > 11 ? "潛力極高" : g > 7 ? "潛力看好" : g > 3 ? "還會進步" : "接近上限"; };

// ---------- 經營者(玩家本人)的能力:只影響經營,不影響場上 ----------
export const AB = { talk: "口才", run: "管理", deal: "政商" }, MAXSUM = 22;
export const BIO = { sales: ["業務高手", "先賺錢、蓋設施", [6, 3, 3]], coach: ["教練出身", "養年輕球員", [3, 6, 3]], agent: ["球員經紀人", "靠交易和簽約補強", [3, 3, 6]], fresh: ["全能新人", "還不確定玩法", [4, 4, 4]], own: ["自己分配", "每項 2 到 6 級", [4, 4, 4]] };
export const PERK = { talk: { 4: "談贊助時可以要求加價，每季一次", 7: "可以請董事會追加預算，每季一次", 10: "每個廣告位置多一家廠商可選" }, run: { 4: "多 1 個培養名額", 7: "可以讓全隊放鬆，疲勞減半，每季一次", 10: "31 歲以上球員退步較慢" }, deal: { 4: "每天多觀察 1 人", 7: "球探每次多帶回 1 人", 10: "交易被拒時，對方直接說缺什麼" } };
export const lv = (S, k) => S.boss?.a[k] || 1, up1 = (S, k, x) => 1 + (lv(S, k) - 1) * x;      // 每級加成,從 1 級之後算
export const FX = { talk: [["贊助金額", .02], ["主題日人潮", .03]], run: [["培養進步機率", .03], ["疲勞恢復", .02], ["士氣下滑", -.03]], deal: [["交易時對方的要求", -.008], ["簽約出價說服力", .005], ["球探出門時間", -.03], ["球場升級費用", -.015]] };
export const odds2 = (S, k) => Math.min(.9, .4 + (lv(S, k) - 1) * .04);                         // 說服成功率
export const setBoss = (S, bio, a) => { S.boss = { bio, a: { talk: a[0], run: a[1], deal: a[2] }, xp: { talk: 0, run: 0, deal: 0 }, day: -1, got: {}, use: {} }; S.look += lv(S, "deal") >= 4 ? 1 : 0; };
export const okBoss = a => a.length === 3 && a.every(x => Number.isInteger(x) && x >= 2 && x <= 6) && a[0] + a[1] + a[2] === 12;
export const need = n => 10 + n * 5;
// ---------- 上班時間 ----------
// 每個比賽日 8 小時,做事要花時間。比賽在晚上,不佔時間
export const DAY_H = 8, OVER_H = 2, HOURS = { spon: 2, raise: 1, theme: 2, tour: 2, cheer: 1, trade: 2, sign: 1, trip: 1, train: 1, build: 1, fixup: 1, mail: 1, sway: 2, relax: 1, budget: 2 };
export const PLAN = { coach: ["陪練", 3, "今天重點培養的進步機率多一半"], chat: ["談心", 2, "士氣最低的 5 人 +8"], fans: ["見球迷", 2, "球迷支持 +0.4"], visit: ["拜訪廠商", 3, "帶回一筆小額贊助"], watch: ["親自看人", 2, "今天多觀察 2 人"] };
export const left = S => S.hr ?? DAY_H;
export const costOf = (S, k) => S.phase !== "season" ? 0 : k === "sign" && check(S).length ? 0 : HOURS[k] ?? PLAN[k]?.[1] ?? 0;   // 人手不夠時簽人不花時間,才不會卡住
export const noTime = (S, k) => { const c = costOf(S, k); return c > left(S) ? `今天只剩 ${left(S)} 小時，這件事要 ${c} 小時` : ""; };
export function spend(S, k) { S.hr = Math.max(0, left(S) - costOf(S, k)); }
export const canOver = S => S.phase === "season" && !S.over && !S.late;
export function overtime(S) { if (!canOver(S)) return S.over ? "今天已經加班了" : "昨天才加班，今天要休息"; S.over = 1; S.hr = left(S) + OVER_H; return ""; }
export const mailCost = (S, m, n) => !m || m.k === "loan" || m.k === "trade" && n === 1 ? "" : n === 9 ? "sway" : "mail";
export function arrangeDay(S, k) {   // 主動安排,每件每天一次。回傳 [錯誤, 結果]
  if (S.phase !== "season" || !PLAN[k]) return ["現在不能安排"]; if (S.did?.[k]) return ["今天做過了"]; const e = noTime(S, k); if (e) return [e]; if (k === "coach" && !S.train.length) return ["先選要培養的球員"]; const R = rnd(S), c = S.club[0]; let t = ""; spend(S, k); (S.did ||= {})[k] = 1;
  if (k === "coach") { learn(S, "run", .5); t = "你陪他們練了一下午，今天更容易進步"; }
  if (k === "chat") { const L = c.top.map(id => S.P[id]).sort((a, b) => a.mood - b.mood).slice(0, 5); for (const p of L) p.mood = cl(p.mood + 8, 0, 100); learn(S, "run", .5); t = `${L[0].name}等 5 人的士氣變好了`; }
  if (k === "fans") { c.fan = cl(c.fan + .4, 10, 98); learn(S, "talk", .5); t = "球迷很開心，支持度上升"; }
  if (k === "visit") { const v = Math.round((50 + R() * 50) * up1(S, "talk", .04) / 10) * 10; put(S, "other", v); learn(S, "talk", .5); t = `談到一筆 ${v} 萬的小額贊助`; }
  if (k === "watch") { S.look += 2; learn(S, "deal", .5); t = "今天可以多觀察 2 位球員"; }
  return ["", t];
}
const DAYXP = 6;                                                                               // 每個比賽日每項最多拿到的經驗
export function learn(S, k, n) {
  const b = S.boss; if (!b || b.a[k] >= 10 || b.a.talk + b.a.run + b.a.deal >= MAXSUM) return; const d = S.season * 100 + S.day + (S.phase === "off" ? 50 : 0); if (b.day !== d) { b.day = d; b.got = {}; } n = Math.min(n, DAYXP - (b.got[k] || 0)); if (n <= 0) return; b.got[k] = (b.got[k] || 0) + n; b.xp[k] += n;
  if (b.xp[k] >= need(b.a[k])) { b.xp[k] -= need(b.a[k]); b.a[k]++; const t = `${AB[k]}升到 ${b.a[k]} 級`; (b.up ||= []).push(t + (PERK[k][b.a[k]] ? "，" + PERK[k][b.a[k]] : "")); say(S, `你的${t}`, 1); }
}
export function shift(S, from, to) { const b = S.boss; if (S.phase !== "off" || b.mv === S.season) return "每年休季只能調整一次"; if (from === to || b.a[from] <= 1 || b.a[to] >= 10) return "這樣不能調整"; b.a[from]--; b.a[to]++; b.xp[from] = b.xp[to] = 0; b.mv = S.season; return ""; }
export const can1 = (S, k) => S.phase === "season" && S.boss?.use[k] !== S.season && lv(S, k === "relax" ? "run" : "talk") >= (k === "raise" ? 4 : 7);
export function relax(S) { if (!can1(S, "relax")) return "這季用過了"; S.boss.use.relax = S.season; for (const id of S.club[0].ids) { S.P[id].fat *= .5; S.P[id].load *= .5; } return ""; }
export function budget(S) { if (!can1(S, "budget")) return "這季用過了"; S.boss.use.budget = S.season; const ok = rnd(S)() < odds2(S, "talk"); learn(S, "talk", ok ? 3 : 1); if (ok) put(S, "bonus", 1500); else S.board = cl(S.board - 3, 0, 100); return ok ? "董事會同意了，追加 1,500 萬。" : "董事會沒有同意，對你的信任少了一點。"; }
export const looks = S => 5 + S.fac.scout + (clv(S) >= 4 ? 2 : 0) + (lv(S, "deal") >= 4 ? 1 : 0);

// ---------- 產生球員 ----------
function mk(S, R, o) {
  const p = o.t === "P" ? pitcher(R, o.role === "SP", o.d) : hitter(R, o.pos, o.d); p.id = S.nid++; p.t = o.t || "B"; if (o.role) p.role = o.role;
  p.name = fullname(R, S.used); p.no = 1 + Math.floor(R() * 98); p.age = Math.round(cl(o.age + nm(R) * (o.sd ?? 3), 18, 38)); p.gr = p.age < 27 ? Math.max(0, (27 - p.age) * .95 + nm(R) * 3.6) : 0;
  Object.assign(p, { dur: Math.round(cl(50 + nm(R) * 12, 20, 80)), fat: 0, load: 0, inj: 0, mood: 60, k: 0, yrs: 1 + Math.floor(R() * 4), st: null }); delete p._s; delete p._q; p.sal = wage(p); S.P[p.id] = p; return p;
}
function pool(S, R) {
  const o = []; for (let c = 0; c < 12; c++) {
    for (const pos of [2, 3, 4, 5, 6, 7, 8, 9, 0]) o.push(mk(S, R, { pos, d: nm(R) * 1.6, age: 28 }));
    for (const pos of [2, 6, 8, 3]) o.push(mk(S, R, { pos, d: -4, age: 28, sd: 4 })); for (const pos of [2, 4, 5, 6, 7, 8, 9]) o.push(mk(S, R, { pos, d: -10, age: 21, sd: 2 }));
    for (const d of [3, 1.5, 0, -1.5, -3]) o.push(mk(S, R, { t: "P", role: "SP", d, age: 28 })); for (const d of [4, 2, 0, -2, -3, -4, -5, -6]) o.push(mk(S, R, { t: "P", role: "RP", d, age: 28 }));
    for (let i = 0; i < 7; i++) o.push(mk(S, R, { t: "P", role: i < 4 ? "SP" : "RP", d: -10, age: 21, sd: 2 }));
  }
  for (let i = 0; i < 48; i++) o.push(mk(S, R, i & 1 ? { t: "P", role: i & 2 ? "SP" : "RP", d: -8, age: 27, sd: 5 } : { pos: 2 + (i / 2) % 8, d: -8, age: 27, sd: 5 })); return o;
}

// ---------- 開新球團 ----------
export function create(o = {}) {
  const seed = o.seed ?? Math.floor(Math.random() * 1e9), S = { v: 1, seed, tick: 0, nid: 1, P: {}, used: new Set(), season: 1, day: 0, gi: 0, phase: "draft", club: CLUBS.map((c, i) => ({ ...c, ...(i ? {} : o.club), ids: [], top: [], line: [], rot: [], w: 0, l: 0, d: 0, rs: 0, ra: 0, run: 0, l10: [], fan: 46 + (i * 7) % 11 })), fa: [], news: [], mail: [], mid: 1, today: [], hist: [], rec: {}, plan: { bunt: 1, steal: 1, hook: 1, rest: true }, train: [], look: 5, cash: 6000, price: 350, conc: 0, theme: null, themes: 0, stage: 0, fac: { train: 0, med: 0, scout: 0, data: 0, seat: 0 }, spon: [], ledger: [], books: {}, goals: [], board: 60 };
  const R = rng(seed + 1); S.fa = pool(S, R).map(p => p.id); S.used = null;
  const ord = S.club.map((_, i) => i).sort((a, b) => hash(a, 3, seed)() - hash(b, 3, seed)()); S.draft = { ord, n: 0, rounds: ROSTER, log: [], kind: "open" }; S.look = 30; return S;
}

// ---------- 選秀 ----------
const WANT = { 2: 3, 3: 2, 4: 2, 5: 2, 6: 3, 7: 2, 8: 3, 9: 2, 0: 1, SP: 8, RP: 12 }, key = p => isP(p) ? p.role : p.pos;
export const onClock = S => { const d = S.draft, r = Math.floor(d.n / d.ord.length), i = d.n % d.ord.length; return d.n >= d.rounds * d.ord.length ? -1 : d.ord[d.kind === "open" && r & 1 ? d.ord.length - 1 - i : i]; };
function want(S, ci, p, eye) {   // 這一隊有多想要這個人
  const have = S.club[ci].ids.reduce((a, id) => a + (key(S.P[id]) === key(p) ? 1 : 0), 0), w = WANT[key(p)], left = ROSTER - S.club[ci].ids.length;
  let v = val(p) + Math.min(9, p.gr) * (p.age < 25 ? .34 : .2) - (p.age > 32 ? (p.age - 32) * 1.2 : 0) + eye; v += have >= w ? -9 - (have - w) * 5 : have === 0 ? 3 : 0; if (p.pos === 2 && !isP(p) && have < 2 && left < 12) v += 14;
  if (left <= 14 && have < w) v += 8; return v;
}
export function advice(S, ci = 0, n = 3) { return S.fa.map(id => S.P[id]).map(p => [p, want(S, ci, p, ci ? nm(hash(p.id, 60 + ci, S.seed)) * 2.2 : err(S, p, 11) * .5)]).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]); }
const join = (S, ci, p) => { S.fa = S.fa.filter(x => x !== p.id); S.club[ci].ids.push(p.id); };
function drop(S, ci, id) { const c = S.club[ci]; c.ids = c.ids.filter(x => x !== id); c.top = c.top.filter(x => x !== id); c.rot = c.rot.filter(x => x !== id); c.line = c.line.filter(x => x[0] !== id); if (!ci) S.train = S.train.filter(x => x.id !== id); }
export function draftPick(S, id) {
  const ci = onClock(S), p = S.P[id]; if (ci < 0 || !S.fa.includes(id)) return null; join(S, ci, p); if (S.draft.kind === "rookie") { p.yrs = 3; p.sal = Math.max(80, Math.round(wage(p) * .7 / 10) * 10); }
  S.draft.log.push([ci, id]); S.draft.n++; return p;
}
export function draftRun(S, toMe = true) { while (onClock(S) >= 0 && !(toMe && onClock(S) === 0)) draftPick(S, advice(S, onClock(S), 1)[0].id); }   // 其他隊選到輪到你為止
export function draftDone(S) { S.draft = null; for (let i = 0; i < 12; i++) { numbers(S, i); arrange(S, i); } if (S.phase === "draft") open(S); }
function numbers(S, ci) { const u = new Set(); for (const id of S.club[ci].ids) { const p = S.P[id]; while (u.has(p.no)) p.no = p.no % 98 + 1; u.add(p.no); } }

// ---------- 陣容 ----------
const fit = p => !p.inj, cond = p => 1 - Math.max(0, p.fat - 45) * .0045;
const ORDER = p => p.con * .4 + p.pow * .3 + p.eye * .3;
export const usable = (S, ci) => S.club[ci].top.map(id => S.P[id]).filter(fit);
export function bestLine(S, ci, rest = true) {   // 排出最強的 9 人和守位
  const A = usable(S, ci).filter(p => !isP(p)), sc = (p, k) => at(p, k) - (rest && p.fat > 62 ? (p.fat - 62) * .5 : 0) - Math.max(0, p.fat - 45) * .05, L = [], used = new Set();
  for (const k of [2, 6, 8, 4, 5, 9, 7, 3, 0]) { let b = null, bs = -99; for (const p of A) if (!used.has(p.id)) { const s = sc(p, k) + (p.can.includes(k) ? 0 : -3) + (k === p.pos ? .5 : 0); if (s > bs) { bs = s; b = p; } } if (b) { used.add(b.id); L.push([b, k]); } }
  for (let it = 0; it < 3; it++) {
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (sc(L[i][0], L[j][1]) + sc(L[j][0], L[i][1]) > sc(L[i][0], L[i][1]) + sc(L[j][0], L[j][1]) + .01) [L[i][1], L[j][1]] = [L[j][1], L[i][1]];
    for (const p of A) if (!L.some(x => x[0] === p)) for (const x of L) if (sc(p, x[1]) > sc(x[0], x[1]) + .01) { x[0] = p; break; }
  }
  const o = L.sort((a, b) => ORDER(b[0]) - ORDER(a[0])), lead = o.slice(0, 5).sort((a, b) => b[0].eye + b[0].spd - a[0].eye - a[0].spd)[0], r = o.filter(x => x !== lead); return [lead, r[1], r[0], r[2], ...r.slice(3)].filter(Boolean).map(([p, k]) => [p.id, k]);
}
export function arrange(S, ci) {   // 自動分一軍二軍、排打線和輪值
  const c = S.club[ci], all = c.ids.map(id => S.P[id]).filter(fit), v = p => val(p) - Math.max(0, p.fat - 60) * .1, by = a => a.sort((x, y) => v(y) - v(x)), B = by(all.filter(p => !isP(p))), sp = by(all.filter(p => p.role === "SP")), rp = by(all.filter(p => p.role === "RP")), T = [];
  for (const k of [2, 6, 8, 4, 5, 3, 7, 9]) { const n = T.filter(p => p.can.includes(k)).length, need = k === 2 ? 2 : 1; B.filter(p => p.can.includes(k) && !T.includes(p)).slice(0, Math.max(0, need - n)).forEach(p => T.push(p)); }
  for (const p of B) if (T.length < 13 && !T.includes(p)) T.push(p); const bats = T.slice(0, 13), arms = [...sp.slice(0, 5), ...by([...rp, ...sp.slice(5)]).slice(0, 8)];
  c.top = [...bats, ...arms].map(p => p.id); c.rot = arms.slice(0, 5).map(p => p.id); c.line = bestLine(S, ci); return c;
}
export function check(S, ci = 0) {   // 有問題就回傳說明
  const c = S.club[ci], o = [], T = c.top.map(id => S.P[id]).filter(Boolean);
  if (T.length > TOP) o.push(`一軍最多 ${TOP} 人，現在 ${T.length} 人`); if (c.line.length !== 9 || c.line.some(([id]) => !c.top.includes(id) || S.P[id].inj)) o.push("打線有人不能上場"); if (new Set(c.line.map(x => x[1])).size !== 9 && c.line.length === 9) o.push("守備位置重複");
  if (c.rot.length !== 5 || c.rot.some(id => !c.top.includes(id) || S.P[id].inj)) o.push("先發輪值有人不能投"); if (T.filter(p => isP(p) && !p.inj && !c.rot.includes(p.id)).length < 4) o.push("後援投手不到 4 人"); if (T.filter(p => !isP(p) && !p.inj).length < 10) o.push("一軍野手不夠"); if (!T.some(p => !p.inj && !isP(p) && p.can.includes(2)) && c.ids.some(id => { const p = S.P[id]; return !p.inj && !isP(p) && p.can.includes(2); })) o.push("一軍沒有捕手"); return o;
}
export function fix(S, ci = 0) {   // 盡量少動:只補有問題的地方
  const c = S.club[ci]; c.top = c.top.filter(id => c.ids.includes(id)); if (c.top.length > TOP || c.top.some(id => S.P[id].inj)) { const out = c.top.filter(id => S.P[id].inj); c.top = c.top.filter(id => !S.P[id].inj); while (c.top.length > TOP) c.top.pop(); for (const id of out) { const p = S.P[id], r = c.ids.map(x => S.P[x]).filter(x => !x.inj && !c.top.includes(x.id) && isP(x) === isP(p) && (isP(p) || p.pos !== 2 || x.can.includes(2))).sort((a, b) => val(b) - val(a))[0]; if (r && c.top.length < TOP) c.top.push(r.id); } }
  c.rot = c.rot.filter(id => c.top.includes(id) && !S.P[id].inj); if (c.rot.length < 5) { for (const p of usable(S, ci).filter(p => isP(p) && !c.rot.includes(p.id)).sort((a, b) => (b.role === "SP") - (a.role === "SP") || val(b) - val(a))) if (c.rot.length < 5) c.rot.push(p.id); }
  if (c.line.length !== 9 || c.line.some(([id]) => !c.top.includes(id) || S.P[id].inj) || new Set(c.line.map(x => x[1])).size !== 9) c.line = bestLine(S, ci, !!S.plan.rest); if (check(S, ci).length) arrange(S, ci);
}
export function move(S, id) {   // 升降一二軍
  const c = S.club[0]; if (c.top.includes(id)) { c.top = c.top.filter(x => x !== id); S.P[id].mood = cl(S.P[id].mood - 4, 0, 100); return "已下放二軍"; } if (S.P[id].inj) return "受傷中，不能升一軍"; if (c.top.length >= TOP) return `一軍已滿 ${TOP} 人，先下放一位`; c.top.push(id); S.P[id].mood = cl(S.P[id].mood + 5, 0, 100); return "已升上一軍";
}

// ---------- 比賽 ----------
const form = (p, k) => cl(p[k] + (p.mood - 55) * .05 - Math.max(0, p.fat - 45) * .09, 20, 80);
function skill(p) { if (!p.tr || !p.brk) return p; const q = { ...p, pit: p.pit?.slice() }; bump(q, p.tr, TB[p.brk]); q.tn = TR[p.tr][0]; return q; }
function game1(p0, pos) { const p = skill(p0); return isP(p) ? { ...p, ctl: form(p, "ctl"), _s: undefined, _q: undefined } : { ...p, pos, con: form(p, "con"), pow: form(p, "pow"), fld: pos && !p.can.includes(pos) ? Math.max(20, p.fld - (pos === 2 ? 20 : 12)) : p.fld }; }
export function side(S, ci, n = S.gi) {
  const c = S.club[ci]; if (check(S, ci).length) fix(S, ci); if (ci || S.plan.rest) { const L = c.line.some(([id]) => S.P[id].fat > 62); if (L || ci && n % 3 === 0) c.line = bestLine(S, ci); }
  const U = usable(S, ci), on = new Set(c.line.map(x => x[0])); return { name: c.name, club: c, lineup: c.line.map(([id, k]) => game1(S.P[id], k)), bench: U.filter(p => !isP(p) && !on.has(p.id)).map(p => game1(p, p.pos)), sp: game1({ ...S.P[c.rot[n % 5]], load: 0 }), pen: U.filter(p => isP(p) && !c.rot.includes(p.id)).map(p => game1(p)), plan: ci ? {} : S.plan };
}
export const box = () => ({ b: {}, lead: 0, win: 0, lose: 0 });
export function tally(x, g, L) {   // 每個打席記一筆
  const s = x.b[L.b.id] ??= Array(12).fill(0), e = L.ev, r = (id, i) => { (x.b[id] ??= Array(12).fill(0))[i]++; };
  if (!["CS", "WP", "SQX"].includes(e)) { s[0] = 1; if (!["BB", "IBB", "HBP", "SH"].includes(e) && !L.sf) s[1]++; if (["1B", "2B", "3B", "HR"].includes(e)) s[2]++; if (e === "2B") s[3]++; if (e === "3B") s[4]++; if (e === "HR") s[5]++; if (!["E"].includes(e) && !(e === "GO" && L.dp)) s[6] += L.runs; if (e === "BB" || e === "IBB") s[8]++; if (e === "HBP") s[11]++; if (e === "K") s[9]++; }
  for (const id of L.sc || []) r(id, 7); if (L.sb) r(L.thief, 10);
  const d = Math.sign(g.t[1].run - g.t[0].run); if (d !== x.lead) { x.lead = d; if (d) { x.win = g.t[d > 0 ? 1 : 0].cur.p.id; x.lose = L.p.id; } }
}
export function simGame(S, away, home, seed) { const g = newGame(side(S, away), side(S, home), seed), R = rng(seed), x = box(); while (!g.over) tally(x, g, auto(g, R)); return { g, x }; }
// 打完一場:戰績、個人成績、疲勞、受傷。回傳摘要
export function settle(S, away, home, g, x, po = false) {
  const R = rnd(S), d = g.t[1].run - g.t[0].run, C = [S.club[away], S.club[home]], hurt = [];
  if (!po) C.forEach((c, i) => { const r = i ? d : -d; r > 0 ? c.w++ : r < 0 ? c.l++ : c.d++; c.rs += g.t[i].run; c.ra += g.t[1 - i].run; c.run = r > 0 ? Math.max(1, c.run + 1) : r < 0 ? Math.min(-1, c.run - 1) : c.run; c.l10.push(Math.sign(r)); if (c.l10.length > 10) c.l10.shift(); c.fan = cl(c.fan + (r > 0 ? .2 : r < 0 ? -.2 * (c === S.club[0] ? 1 - pro(S, "museum") * .12 : 1) : 0) + (50 + (c === S.club[0] ? pro(S, "museum") * 1.5 : 0) - c.fan) * .0055, 10, 98); });
  const F = po ? "ps" : "st"; for (const id in x.b) { const p = S.P[id]; if (!p) continue; const s = p[F] ??= Array(12).fill(0); x.b[id].forEach((v, i) => s[i] += v); }
  let sv = 0; if (d) { const w = d > 0 ? 1 : 0, u = g.t[w].used; let wp = u.find(c => c.p.id === x.win) || u[0]; if (wp === u[0] && wp.out < 15 && u.length > 1) wp = u.slice(1).sort((a, b) => b.out - a.out || a.r - b.r)[0]; x.win = wp.p.id; const last = u[u.length - 1]; if (last !== wp && Math.abs(d) <= 3) sv = last.p.id; } else x.win = x.lose = 0;
  g.t.forEach((t, i) => {
    const c = C[i], me = [away, home][i] === 0, med = me ? S.fac.med : 1, seen = new Set(t.used.map(u => u.p.id));
    t.used.forEach((u, k) => { const p = S.P[u.p.id]; if (!p) return; const s = p[F] ??= Array(12).fill(0); [1, k ? 0 : 1, u.out, u.h, u.r, u.er, u.bb, u.k, u.hr, x.win === p.id, x.lose === p.id, sv === p.id].forEach((v, j) => s[j] += +v); if (k) p.load += u.n; });
    for (const id of c.top) { const p = S.P[id], on = isP(p) ? seen.has(id) : c.line.some(l => l[0] === id); if (isP(p)) p.load *= .55; else p.fat = cl(p.fat + (on ? (c.line.find(l => l[0] === id)[1] === 2 ? 3.3 : c.line.find(l => l[0] === id)[1] ? 2.3 : 1.6) : -7), 0, 100);
      if (on && !p.inj && R() < .0013 * (1 + p.fat / 45 + Math.max(0, p.age - 30) * .08) * (1.6 - p.dur / 80) * (1 - med * .08)) { p.inj = Math.max(2, Math.round((2 + Math.abs(nm(R)) * 8) * (1 - med * .07))); hurt.push(id); if (me) say(S, `${p.name}受傷，大約要休息 ${p.inj} 個比賽日`, 1); } }
    if (me) played(S, c, x, g, i);
  });
  return { d, hurt, win: x.win, lose: x.lose, sv };
}
export const say = (S, t, hot = 0) => { S.news.unshift([S.season, S.day + 1, t, hot]); if (S.news.length > 60) S.news.pop(); };

// ---------- 賽季 ----------
let SCH; export const sched = () => SCH ??= schedule(12);
export const tonight = S => [0, 1, 2].map(i => sched()[S.day * PER + i]?.find(m => m.includes(0))).filter(Boolean).map(([h, a]) => ({ home: h, away: a, foe: h || a, atHome: !h }));
export const rivals = () => [120 - 10, 120 - 9].map(i => sched()[i].find(m => m.includes(0)).find(x => x));
export const table = S => S.club.map((c, i) => ({ i, c, p: c.w + c.l ? c.w / (c.w + c.l) : 0 })).sort((a, b) => b.p - a.p || (b.c.rs - b.c.ra) - (a.c.rs - a.c.ra));
export const rank = (S, i = 0) => table(S).findIndex(x => x.i === i) + 1;
export function open(S) {   // 開季
  S.mail = []; S.phase = "season"; S.look = looks(S); S.day = 0; S.gi = 0; S.today = []; S.po = null; S.themes = 0; S.theme = null; S.books = {}; S.ledger = []; S.hr = DAY_H; S.did = {}; S.over = S.late = 0;
  for (const c of S.club) Object.assign(c, { w: 0, l: 0, d: 0, rs: 0, ra: 0, run: 0, l10: [] }); for (const id in S.P) { const p = S.P[id]; p.st = p.ps = null; p.fat = p.load = p.inj = 0; }
  const str = S.club.map((c, i) => [i, power(S, i)]).sort((a, b) => b[1] - a[1]).findIndex(x => !x[0]) + 1, goal = str <= 4 ? 4 : str <= 8 ? 6 : 9; S.goals = [{ k: "rank", n: goal, t: goal === 4 ? "打進季後賽（前 4 名）" : `例行賽至少第 ${goal} 名`, pay: 2500 }, { k: "att", n: Math.round((6200 + S.fac.seat * 900 + S.stage * 1200) / 100) * 100, t: "主場平均進場人數", pay: 1200 }, { k: "young", n: 3, t: "三名 24 歲以下球員各出賽 30 場", pay: 1200 }];
  S.snap = shot(S); offers(S); say(S, `第 ${S.season} 季開打，專家預測${S.club[0].name}第 ${str} 名`, 1);
}
export const shot = S => { const c = S.club[0]; return { avg: Math.round(c.top.reduce((a, id) => a + val(S.P[id]), 0) / Math.max(1, c.top.length) * 10) / 10, fan: Math.round(c.fan), city: land(S).own.length, lv: clv(S) }; };   // 開季和季末對照用
export const power = (S, i) => { const c = S.club[i], L = c.line.reduce((a, [id, k]) => a + at(S.P[id], k), 0) / 9, P = c.rot.reduce((a, id) => a + val(S.P[id]), 0) / 5, B = c.top.map(id => S.P[id]).filter(p => isP(p) && !c.rot.includes(p.id)); return L * .5 + P * .32 + B.reduce((a, p) => a + val(p), 0) / Math.max(1, B.length) * .18; };
export function result(S, i, g, x) {   // 你的第 i 場打完(i 從 0)
  const m = tonight(S)[i], r = settle(S, m.away, m.home, g, x), me = m.atHome ? 1 : 0, mine = g.t[me].run, his = g.t[1 - me].run, gate = m.atHome ? homeGame(S, m.foe) : null;
  const star = Object.entries(x.b).filter(([id]) => S.club[0].ids.includes(+id)).map(([id, s]) => [+id, s[2] + s[5] * 3 + s[6] * 1.2 + s[7] * .6]).sort((a, b) => b[1] - a[1])[0]; const vs = (S.vs ??= {})[m.foe] ??= [0, 0]; if (mine !== his) vs[mine > his ? 0 : 1]++; const o = { foe: m.foe, home: m.atHome, mine, his, gate, win: r.win, lose: r.lose, sv: r.sv, star: star?.[0], sl: star ? x.b[star[0]].slice(0, 7) : null, inn: g.inn }; S.today.push(o); S.gi++; rest12(S, i); return o;
}
function rest12(S, i) { for (const [h, a] of sched()[S.day * PER + i]) if (h && a) { const { g, x } = simGame(S, a, h, (S.seed ^ (S.season * 1e6 + S.day * 100 + i * 12 + h)) >>> 0); settle(S, a, h, g, x); } }
export function quick(S) { const i = S.today.length, m = tonight(S)[i], { g, x } = simGame(S, m.away, m.home, Math.floor(rnd(S)() * 1e9)); return result(S, i, g, x); }

const soft = (S, d) => d < 0 ? d * up1(S, "run", -.03) : d;   // 管理好,士氣掉得慢
export function endDay(S) {   // 三場打完,進下一個比賽日
  const R = rnd(S), rep = { w: 0, l: 0, up: [], back: [], money: money(S) }; for (const r of S.today) r.mine > r.his ? rep.w++ : r.mine < r.his ? rep.l++ : 0;
  S.club.forEach((c, ci) => { for (const id of c.ids) { const p = S.P[id], me = !ci; if (p.inj && --p.inj <= 0) { p.inj = 0; if (me) { rep.back.push(id); say(S, `${p.name}傷癒，可以上場了`); } } p.fat = cl(p.fat - ((c.top.includes(id) ? 5 : 14) + (me ? S.fac.med * .7 : 1)) * (me ? up1(S, "run", .02) : 1), 0, 100); if (me) { if (!c.top.includes(id) && !p.inj) { gain(S, p, FARM * (1 + pro(S, "farm") * .15)); if (p.br) p.br.n = Math.min(p.br.need, p.br.n + p.br.need / 14); } } else if (p.gr > 0 && p.age < 27 && R() < RIVAL) grow(S, p, pick(R, isP(p) ? PK : BK), 1);
    if (me) p.mood = cl(p.mood + soft(S, (60 - p.mood) * .04 + (rep.w - rep.l) * .8 + (c.top.includes(id) ? .2 : val(p) > 50 ? -1.2 : 0)), 0, 100); } if (ci) { if (R() < .12) tidy(S, ci); if (S.day % 4 === 3) arrange(S, ci); } });
  for (const t of S.train) { const p = S.P[t.id]; if (p && !p.inj) gain(S, p, COACH * (1 + S.fac.train * .12) * up1(S, "run", .03) * (S.did?.coach ? 1.5 : 1)); }
  rep.up = S.ups || []; S.ups = []; chase(S, R); rep.city = mapDay(S); rep.ch = S.ch?.up || []; if (S.ch) delete S.ch.up; clubXp(S, rep.w * 10 + rep.l * 4 + rep.up.length);
  learn(S, "run", Math.min(4, rep.up.length)); S.look = looks(S); if (S.theme?.day === S.day) S.theme = null; if (S.stage) S.cond = cl(wear(S) - .7, 20, 100); S.day++; S.today = []; S.did = {}; S.late = S.over ? 1 : 0; S.over = 0; S.hr = DAY_H - (S.late ? OVER_H : 0); mail(S, R); if (S.day === DEADLINE) say(S, "交易截止了，今年不能再交易", 1); if (S.club[0].run >= 5) say(S, `${S.club[0].name}${S.club[0].run} 連勝！`, 1);
  if (S.gc) { for (const x of S.gc.list) x[1]--; for (const x of S.gc.list.filter(x => x[1] <= 0)) { say(S, `${S.P[x[0]].name}等不到合約，離開了`); S.gc.due += swap(S, x[0]); } }
  if (S.day >= DAYS) playoff(S); return rep;
}
function grow(S, p, k, n) { if (p.gr <= 0) return; p.gr -= n * .5; if (get(p, k) < 78) bump(p, k, n); }   // 其他隊的球員

// ---------- 球員升級、突破 ----------
// 經驗來自出賽表現、二軍、重點培養。每級 1 點能力;重點培養的人由玩家加,其他人教練自動加
const FARM = 20, COACH = 26, RIVAL = .035, LAG = -.5, XQ = 1.6;
const avgTop = (S, i) => S.club[i].top.reduce((a, id) => a + val(S.P[id]), 0) / Math.max(1, S.club[i].top.length);
function chase(S, R) {   // 你變強,對手也會加緊練:每隊離你的差距目標不同,最強的幾隊幾乎跟得上
  const mine = Math.max(49.6, avgTop(S, 0)); S.club.forEach((c, i) => { if (!i) return; const aim = mine - LAG - hash(i, S.season, S.seed)() * 5; for (let n = Math.min(12, Math.ceil((aim - avgTop(S, i)) * 12)); n > 0; n--) { const p = S.P[pick(R, c.top)], k = pick(R, isP(p) ? PK : BK); if (get(p, k) < 76) bump(p, k, 1); } });
}
export const step = (p, k) => get(p, k) < 60 ? 2 : 1, xpNeed = n => Math.round((100 + 40 * n) * XQ / 10) * 10, plv = p => p.lv || 1, capLv = p => 5 * ((p.brk || 0) + 1);
export const pot = p => p.pot ??= p.age >= 31 ? 1 : p.gr > 9 ? 3 : p.gr > 4 || hash(p.id, 77, 5)() < .4 ? 2 : 1;   // 一生能突破幾次
const young = p => p.age <= 22 ? 1.4 : p.age < 27 ? 1.2 : p.age < 31 ? .8 : .45;
export const xpPart = p => plv(p) >= capLv(p) ? 1 : Math.min(1, (p.xp || 0) / xpNeed(plv(p)));
export function gain(S, p, n) {
  n *= young(p) * (1 + (clv(S) >= 8 ? .1 : 0) + (clv(S) >= 15 ? .1 : 0)); if (plv(p) >= capLv(p)) { if (!p.br && (p.brk || 0) < pot(p)) p.br = quest(p); return; } p.xp = (p.xp || 0) + n;
  while (plv(p) < capLv(p) && p.xp >= xpNeed(plv(p))) { p.xp -= xpNeed(plv(p)); p.lv = plv(p) + 1; p.gr = Math.max(0, p.gr - .4); if (S.train.some(t => t.id === p.id)) p.pt = (p.pt || 0) + 1; else autoPt(p); (S.ups ||= []).push([p.id, p.lv]); }
  if (plv(p) >= capLv(p)) { p.xp = 0; if ((p.brk || 0) < pot(p)) p.br = quest(p); }
}
export const bestKey = p => (isP(p) ? PK : BK).filter(k => get(p, k) < 78).map(k => { const q = { ...p, pit: p.pit?.slice() }; bump(q, k, step(p, k)); return [k, val(q) - val(p) - Math.max(0, get(p, k) - 62) * .03]; }).sort((a, b) => b[1] - a[1])[0]?.[0];
function autoPt(p) { const k = bestKey(p); if (k) bump(p, k, step(p, k)); }
export function addPt(S, id, k) { const p = S.P[id]; if (!p?.pt) return "升級後才有點數可以加"; if (!(isP(p) ? PK : BK).includes(k)) return "不能加這項"; if (get(p, k) >= 80) return "這項已經練到頂了"; bump(p, k, step(p, k)); p.pt--; return ""; }
// 突破:練到上限後要在比賽達成條件,成功學會或強化絕活
const quest = p => { const x = 1 + (p.brk || 0) * .5, q = isP(p) ? ["k", p.role === "SP" ? 16 : 7] : p.pow > p.con + 4 ? ["hr", 3] : ["h", 14]; return { k: q[0], n: 0, need: Math.round(q[1] * x) }; };
export const QN = { k: "三振", hr: "全壘打", h: "安打" }, BCOST = [40, 80, 150];
export const TR = { velo: ["火球", "球速"], brk: ["魔球", "變化"], ctl: ["精準", "控球"], sta: ["鐵臂", "體力"], con: ["巧打", "打擊"], pow: ["重砲", "長打"], eye: ["慧眼", "選球"], spd: ["飛毛腿", "跑壘"], fld: ["鐵壁", "守備"], arm: ["雷射肩", "傳球"] }, TB = [0, 4, 6, 9];
export const ready = p => !!p.br && p.br.n >= p.br.need;
export const traits = p => p.tr ? [p.tr] : (isP(p) ? PK : BK).slice().sort((a, b) => get(p, b) - get(p, a)).slice(0, 3);
export function breakUp(S, id, k) { const p = S.P[id]; if (!p || !ready(p)) return "還沒達成突破條件"; if (!traits(p).includes(k)) return "不能選這招"; p.tr = k; p.brk = (p.brk || 0) + 1; p.br = null; p.pt = (p.pt || 0) + 2; say(S, `${p.name}突破成功，${p.brk > 1 ? "絕活更強了" : `學會「${TR[k][0]}」`}`, 1); clubXp(S, 15); return ""; }
function played(S, c, x, g, i) {   // 我方這場的經驗和突破進度
  S.gx = [];   // [球員, 經驗, 前等級, 前進度, 後等級, 後進度],賽後畫面用
  for (const id of c.top) { const p = S.P[id], s = x.b[id], u = isP(p) ? g.t[i].used.find(q => q.p.id === id) : null; let n = 4; if (u) { n = 8 + u.out * 3 + u.k * 2 + (x.win === id ? 15 : 0); if (p.br) p.br.n = Math.min(p.br.need, p.br.n + u.k); } else if (s && !isP(p)) { n = 12 + s[2] * 4 + s[5] * 8 + s[6] * 2 + s[8] * 2; if (p.br) p.br.n = Math.min(p.br.need, p.br.n + (p.br.k === "hr" ? s[5] : s[2])); } if (!p.inj) { const a = [plv(p), xpPart(p)]; gain(S, p, n); S.gx.push([id, Math.round(n * young(p)), ...a, plv(p), xpPart(p)]); } }
  S.gx = S.gx.sort((a, b) => b[4] - b[2] - a[4] + a[2] || b[1] - a[1]).slice(0, 4);
}

// ---------- 球團等級 ----------
export const clv = S => S.cl?.lv || 1, clNeed = n => 100 + 40 * n, CLMAX = 30;
export const CLP = { 3: "園區擴建，培養名額 +1", 4: "每天多觀察 2 人", 5: "贊助金額 +10%", 6: "園區全部完工", 8: "球員經驗 +10%", 10: "培養名額 +1", 12: "贊助金額 +10%", 15: "大型園區，球員經驗 +10%", 20: "培養名額 +1" };
export const clCash = n => 200 + 100 * n, townArt = S => S.stage === 0 ? (clv(S) < 3 ? "a" : clv(S) < 6 ? "b" : 0) : S.stage === 2 && clv(S) >= 15 ? 3 : S.stage;   // 首頁園區圖
export function clubXp(S, n) { const c = S.cl ||= { lv: 1, xp: 0 }; if (c.lv >= CLMAX) return; c.xp += n; while (c.lv < CLMAX && c.xp >= clNeed(c.lv)) { c.xp -= clNeed(c.lv); c.lv++; put(S, "bonus", clCash(c.lv)); (c.up ||= []).push(c.lv); say(S, `球團升到 ${c.lv} 級`, 1); } }

// ---------- 全台地圖:把各地球迷變成自己的 ----------
// 名稱: [區, 地圖上的位置 %, 牌子的位置 %, 相鄰]
export const CITY = { 基隆: [0, [78.9, 19.8], [90, 12], "臺北 新北 宜蘭"], 臺北: [0, [73.1, 21.2], [72, 10], "基隆 新北"], 新北: [0, [69.2, 22.5], [54, 12], "臺北 基隆 桃園 宜蘭"], 桃園: [0, [63.9, 22.9], [39, 18], "新北 新竹"], 新竹: [0, [55.4, 25.9], [33, 27], "桃園 苗栗"], 苗栗: [1, [50.3, 30.6], [29, 36], "新竹 臺中"], 臺中: [1, [45.6, 38.7], [50, 36], "苗栗 彰化 南投 花蓮"], 彰化: [1, [40.5, 42.0], [22, 44], "臺中 南投 雲林"], 南投: [1, [51.4, 45.2], [56, 47], "臺中 彰化 雲林 嘉義"], 雲林: [1, [35.6, 49.1], [20, 53], "彰化 南投 嘉義"], 嘉義: [2, [37.1, 54.0], [43, 56], "雲林 南投 臺南 澎湖"], 臺南: [2, [28.0, 65.6], [20, 68], "嘉義 高雄 澎湖"], 高雄: [2, [31.5, 74.9], [22, 78], "臺南 屏東"], 屏東: [2, [39.8, 80.5], [49, 83], "高雄 臺東"], 宜蘭: [3, [80.2, 27.6], [91, 28], "基隆 新北 花蓮"], 花蓮: [3, [76.4, 43.0], [89, 43], "宜蘭 臺中 臺東"], 臺東: [3, [61.8, 71.3], [76, 71], "花蓮 屏東"], 澎湖: [2, [7.1, 51.6], [8, 61], "嘉義 臺南"] };
export const AREA = ["北部", "中部", "南部", "東部"], OWN = 60, TOUR = 40, near = k => CITY[k][3].split(" ");
export function land(S) { if (S.map) return S.map; const c = S.club[0], home = [c.city, c.short].find(x => CITY[x]) || "基隆", s = {}; for (const k in CITY) s[k] = k === home ? OWN : near(home).includes(k) ? 25 : 8; return S.map = { home, s, own: [home], area: [], day: "" }; }
export const reach = (S, k) => land(S).own.includes(k) || near(k).some(x => S.map.own.includes(x));
export const rivalAt = (S, k) => S.club.findIndex((c, i) => i && c.short === k);
function addFan(S, k, n) {   // 某地支持度增加,滿 60 就成為據點
  const m = land(S), a = m.own.includes(k); m.s[k] = Math.min(100, m.s[k] + n); if (a || m.s[k] < OWN) return null; m.own.push(k); put(S, "bonus", 200); clubXp(S, 60); say(S, `${k}成為${S.club[0].name}的據點`, 1); const z = CITY[k][0]; if (Object.keys(CITY).every(x => CITY[x][0] !== z || m.own.includes(x))) { m.area.push(z); (m.up ||= []).push(z); clubXp(S, 150); put(S, "bonus", 1000); say(S, `拿下整個${AREA[z]}！`, 1); } return k;
}
export const tourGain = (S, k) => Math.round((rivalAt(S, k) > 0 ? 7 : 10) * up1(S, "talk", .04));
export function tour(S, k) { if (S.phase !== "season") return ["季賽期間才能巡迴"]; if (S.did?.tour) return ["今天已經巡迴過了"]; if (!CITY[k] || !reach(S, k)) return ["要先拿下旁邊的城市"]; if (land(S).s[k] >= 100) return ["這裡已經全是你的球迷"]; const e = noTime(S, "tour"); if (e) return [e]; if (S.cash < TOUR) return ["資金不夠"]; spend(S, "tour"); (S.did ||= {}).tour = 1; put(S, "other", -TOUR); learn(S, "talk", 1); const n = tourGain(S, k), o = addFan(S, k, n); return ["", o ? `${k}成為你的據點！` : `${k}的支持度 +${n}`, o]; }
function mapDay(S) { const m = land(S), o = []; for (const r of S.today) if (r.mine > r.his) { const h = S.club[r.foe].short; if (!r.home && CITY[h] && reach(S, h)) o.push(addFan(S, h, 2)); else o.push(addFan(S, m.home, 1)); } for (const k in CITY) if (!m.own.includes(k) && reach(S, k)) o.push(addFan(S, k, .3)); return o.filter(Boolean); }
export const mapPay = S => (S.map?.own.length || 1) * 6 - 6;

// ---------- 啦啦隊 ----------
// 虛構成員。每人一個專長,主場比賽和排練會升級
export const CHK = { dance: ["舞蹈", "進場人數"], lead: ["帶動", "全場應援"], star: ["人氣", "商品收入"] }, CHMAX = 10;
export const chNeed = n => 60 + 40 * n, chRoom = S => Math.min(8, 4 + Math.floor(clv(S) / 4)), chCost = S => 100 * (cheer(S).m.length + 1);
const CHN = ["小晴", "安安", "沐沐", "阿樂", "星星", "米亞", "可可", "阿飛", "蕾蕾", "小葵", "妮可", "阿凱", "小夏", "糖糖", "彩虹", "阿布", "小鹿", "朵朵", "阿洛", "艾咪", "小雨", "波波", "琪琪", "大寶"];
function mate(R, used, k, lv = 1) { let n; do n = pick(R, CHN); while (used.has(n)); used.add(n); let no; do no = 1 + Math.floor(R() * 98); while (used.has(no)); used.add(no); return { n, no, k, lv, xp: 0 }; }
export function cheer(S) { if (S.ch) return S.ch; const R = hash(S.seed, 41, 7), u = new Set(); return S.ch = { m: ["dance", "lead", "star"].map(k => mate(R, u, k)), cand: null, day: "" }; }
const chSum = (S, k) => S.ch ? S.ch.m.reduce((a, x) => a + (x.k === k ? x.lv : 0), 0) : 0;
export const chFx = S => (cheer(S), { dance: Math.min(.15, chSum(S, "dance") * .006), lead: Math.min(14, 6 + chSum(S, "lead") * .4), star: Math.min(.4, chSum(S, "star") * .015) });
function chGain(S, n) { for (const x of cheer(S).m) { if (x.lv >= CHMAX) continue; x.xp += n; if (x.xp >= chNeed(x.lv)) { x.xp -= chNeed(x.lv); x.lv++; (S.ch.up ||= []).push([x.n, x.lv]); } } }
export function practice(S) { if (S.phase !== "season") return "季賽期間才能排練"; if (S.did?.cheer) return "今天排練過了"; const e = noTime(S, "cheer"); if (e) return e; spend(S, "cheer"); (S.did ||= {}).cheer = 1; learn(S, "talk", .5); chGain(S, 25); return ""; }
export function audition(S) { const c = cheer(S), d = `${S.season}-${S.day}`; if (c.cand && c.day === d) return c.cand; const R = rnd(S), u = new Set(c.m.flatMap(x => [x.n, x.no])); c.day = d; return c.cand = ["dance", "lead", "star"].map(k => mate(R, u, k, R() < .12 ? 3 : R() < .4 ? 2 : 1)); }   // 每個比賽日換一批
export function hireCh(S, i) { const c = cheer(S), x = c.cand?.[i]; if (!x) return "這位已經離開了"; if (c.m.length >= chRoom(S)) return `目前最多 ${chRoom(S)} 人，球團升級後會增加`; const p = chCost(S); if (S.cash < p) return "資金不夠"; put(S, "sign", -p); c.cand.splice(i, 1); c.m.push(x); say(S, `${x.n}加入啦啦隊`); return ""; }
export function dropCh(S, no) { const c = cheer(S); if (c.m.length <= 3) return "至少要留 3 人"; c.m = c.m.filter(x => x.no !== no); return ""; }

// ---------- 球場生意 ----------
export const STAGE = [["租用市立球場", "付場租，廣告和餐飲只分到一部分", 0], ["委託經營", "餐飲、廣告都歸自己，要自己維護", 7000], ["球場園區", "非比賽日也有演唱會和餐廳收入", 16000]];
export const FAC = { train: ["訓練中心", "訓練更容易進步，多 1 個培養名額"], med: ["醫療室", "恢復更快、比較不會受傷"], scout: ["球探部", "看人更準，每天多觀察 1 人"], data: ["數據室", "關鍵時刻的機率估得更準"], seat: ["看台座位", "多 1,500 個座位"] };
export const COST = [1800, 3400, 5600, 8400, 12000], MIN = [5, 45, 180, 480, 720];
export const seats = S => 9000 + S.stage * 2500 + S.fac.seat * 1500;
export const THEMES = [["童樂日", "家庭客變多", 1.18, 1.1, 60], ["復古球衣日", "商品大賣", 1.1, 2.1, 120], ["應援團之夜", "氣氛最熱，球迷更死忠", 1.24, 1.2, 100]];
export const DECK = [["外包", "廠商承包，每位觀眾分 70 元，不會虧"], ["直營", "每位觀眾約賺 190 元，但每場固定成本 70 萬"]];
export function crowd(S, foe, R = null) {
  const c = S.club[0], o = S.club[foe], w = c.w + c.l ? (c.w + 8) / (c.w + c.l + 16) : .5, stars = c.top.filter(id => val(S.P[id]) >= 60).length, th = S.theme?.day === S.day ? THEMES[S.theme.k] : null, tired = th && S.themes > 4 ? 1 - (S.themes - 4) * .06 : 1;
  const d = (2600 + c.fan * 92 + (w - .5) * 9000 + stars * 230 + (o.fan - 45) * 30 + (rivals().includes(foe) ? 1500 : 0) + (S.map ? S.map.own.length - 1 : 0) * 110) * Math.exp(-(S.price - 350) / 390) * (th ? 1 + (th[2] - 1) * tired * up1(S, "talk", .03) : 1) * (R ? 1 + nm(R) * .09 : 1) * (1 - wornOut(S)) * (S.ch ? 1 + chFx(S).dance : 1); return Math.round(cl(d, 900, seats(S)));
}
function homeGame(S, foe) {
  const R = rnd(S), n = crowd(S, foe, R), th = S.theme?.day === S.day ? THEMES[S.theme.k] : null, st = S.stage, tix = n * S.price / 1e4, food = S.conc ? n * 190 / 1e4 - 70 : n * 70 / 1e4, f = food * [.75, 1, 1.15][st], goods = n * (55 + S.club[0].fan * .35) / 1e4 * (th ? th[3] : 1) * (1 + chFx(S).star), cost = (th ? th[4] : 0) + [38, 26, 34][st]; put(S, "tix", tix); put(S, "food", f); put(S, "goods", goods); put(S, "game", -cost); if (th) S.club[0].fan = cl(S.club[0].fan + .5, 10, 98); if (S.price > 450) S.club[0].fan = cl(S.club[0].fan - .12, 10, 98);
  S.books.att = (S.books.att || 0) + n; S.books.hg = (S.books.hg || 0) + 1; chGain(S, 10); return n;
}
export const LN = { tix: "門票", food: "餐飲停車", goods: "周邊商品", spon: "贊助廣告", tv: "轉播權利金", event: "場外活動", bonus: "獎金", share: "聯盟共享", pay: "球員薪水", staff: "人事行政", game: "場租和開場", keep: "設施維護", build: "工程", sign: "簽約金", other: "其他" };
function put(S, k, v) { v = Math.round(v); S.cash += v; S.books[k] = (S.books[k] || 0) + v; (S.led ??= {})[k] = (S.led[k] || 0) + v; }
export const earn = put;
export const payroll = (S, ci = 0) => S.club[ci].ids.reduce((a, id) => a + S.P[id].sal, 0);
function money(S) {   // 每個比賽日結帳
  const w = S.today.filter(r => r.mine > r.his).length, inc = S.led || {}; for (const s of S.spon) if (s.on) put(S, "spon", s.on.base / DAYS + s.on.win * w + s.on.fan * Math.max(0, S.club[0].fan - 45)); if (S.stage === 2) put(S, "event", 55 + S.club[0].fan * .8); if (mapPay(S)) put(S, "event", mapPay(S)); if (pro(S, "museum")) put(S, "event", pro(S, "museum") * 6);
  const loc = ["tix", "food", "goods", "spon", "event"].reduce((a, k) => a + Math.max(0, inc[k] || S.led?.[k] || 0), 0); put(S, "share", 250 - loc * .3); put(S, "tv", 190); put(S, "pay", -payroll(S) / DAYS); put(S, "staff", -165 - (S.ch ? S.ch.m.length * 1.5 : 0)); put(S, "keep", -Object.values(S.fac).reduce((a, x) => a + x * (4 + x * 2), 0) - S.stage * 22 - Object.keys(PROJ).reduce((a, k) => a + pro(S, k) * PROJ[k][3], 0));
  const l = S.led; S.led = null; const net = Object.values(l).reduce((a, x) => a + x, 0); S.ledger.unshift({ d: S.day + 1, net, l }); if (S.ledger.length > 12) S.ledger.pop(); if (S.cash < 0) { S.board = cl(S.board - 2, 0, 100); if (S.cash < -1500 && !S.mail.some(m => m.k === "loan")) S.mail.unshift({ id: S.mid++, k: "loan", day: S.day }); } return { net, l };
}
const CO = ["海港銀行", "青田茶飲", "北極星電信", "大稻米行", "飛魚運動", "鐵牛機車", "晨光牛奶", "山海旅行社", "小熊超市", "月台便當", "河岸書店", "星塵遊戲"];
function offers(S) { const R = rnd(S), v = 1 + (S.club[0].fan - 48) * .008 + S.stage * .15 + Math.min(.3, S.hist.length * .04), n = CO.slice().sort(() => R() - .5); S.spon = [["球衣胸前", 4300], ["外野看板", 3000], ["球場冠名", 3600]].map(([t, b], i) => ({ t, on: null, o: [["保底型", 1, 0, 0], ["拚戰型", .55, .0088, 0], ["人氣型", .6, 0, .00042], ["均衡型", .85, .0045, .0001]].map(([k, a, w, f], j) => ({ co: n[j < 3 ? i * 3 + j : 9 + i], k, base: Math.round(b * v * a / 10) * 10, win: Math.round(b * v * w), fan: +(b * v * f).toFixed(1) })) })); }
export const offer = (S, o) => { const x = up1(S, "talk", .02) * (o.up || 1) * (1 + (clv(S) >= 5 ? .1 : 0) + (clv(S) >= 12 ? .1 : 0)); return { ...o, base: Math.round(o.base * x / 10) * 10, win: Math.round(o.win * x), fan: +(o.fan * x).toFixed(1) }; };
export const offersFor = (S, s) => s.o.slice(0, lv(S, "talk") >= 10 ? 4 : 3).map(o => offer(S, o));
export const sponsor = (S, i, j) => { S.spon[i].on = offer(S, S.spon[i].o[j]); learn(S, "talk", 3); };
export function raise(S, i) { if (!can1(S, "raise") || S.spon[i].on) return "這季用過了"; S.boss.use.raise = S.season; const ok = rnd(S)() < odds2(S, "talk"); for (const o of S.spon[i].o) o.up = ok ? 1.15 : .96; learn(S, "talk", ok ? 3 : 1); return ok ? "廠商點頭了，這個位置的報價都加 15%。" : "廠商不太高興，這個位置的報價少了 4%。"; }
export const slots = S => 3 + S.fac.train + (clv(S) >= 3 ? 1 : 0) + (clv(S) >= 10 ? 1 : 0) + (clv(S) >= 20 ? 1 : 0) + (lv(S, "run") >= 4 ? 1 : 0), stageCost = S => { const c = STAGE[S.stage + 1]?.[2]; return c && Math.round(c * up1(S, "deal", -.015) / 10) * 10; };
// 長期建設:後期花錢的地方,只幫助養成和人氣,不直接加強場上能力。[名稱, 說明, 各級造價, 每級每日維護]
export const PROJ = { farm: ["二軍基地", "二軍年輕球員成長更快", [4000, 8000, 14000, 22000, 32000], 7], museum: ["球團博物館", "輸球時球迷比較不會流失，還有門票收入", [3000, 6000, 10000, 16000, 24000], 3], youth: ["社區棒球", "每季開打時，有一位在地新秀想加入", [2000, 4000, 7000, 11000, 16000], 5] };
export const pro = (S, k) => S.pro?.[k] || 0, wear = S => S.stage ? S.cond ?? 100 : 100;          // 球場狀況。租用的球場由市府維護,不會老舊
export const wornOut = S => Math.max(0, 80 - wear(S)) * .005, fixCost = S => Math.round((100 - wear(S)) * [0, 90, 160][S.stage] / 10) * 10;
export function renovate(S) { const c = fixCost(S); if (c <= 0) return "球場還很新"; if (S.cash < c) return "資金不夠"; put(S, "keep", -c); S.cond = 100; say(S, "球場翻新完成，球迷看球更舒服"); return ""; }
function local(S) {   // 社區棒球帶來的在地新秀
  const v = pro(S, "youth"); if (!v) return; const R = rnd(S); S.used = new Set(Object.values(S.P).map(p => p.name)); const d = -9 + v * .9 + nm(R) * 2, p = mk(S, R, R() < .5 ? { t: "P", role: R() < .7 ? "SP" : "RP", d, age: 19, sd: 1 } : { pos: 2 + Math.floor(R() * 8), d, age: 19, sd: 1 }); S.used = null; p.gr += 2 + v; p.k = 3; p.no = 1 + Math.floor(R() * 98); S.fa.push(p.id); S.found = [p.id, ...(S.found || [])].slice(0, 8); say(S, `在地新秀${p.name}想加入球隊`, 1);
}
export function upgrade(S, k, now, half = 0) { if (S.build) return "已經有一個工程在進行"; const lv = k === "stage" ? S.stage : PROJ[k] ? pro(S, k) : S.fac[k], c = k === "stage" ? stageCost(S) : (PROJ[k]?.[2] || COST)[lv]; if (c == null) return "已經是最高等級"; if (S.cash < c) return "資金不夠"; put(S, "build", -c); S.build = { k, from: now, end: now + (k === "stage" ? [360, 1440][lv] : MIN[lv]) * 6e4 }; return ""; }
export function built(S, now) { const b = S.build; if (!b || now < b.end) return null; if (b.k === "stage") { S.stage++; S.cond = 100; } else if (PROJ[b.k]) (S.pro ||= {})[b.k] = pro(S, b.k) + 1; else S.fac[b.k]++; S.build = null; clubXp(S, 40); say(S, `${b.k === "stage" ? STAGE[S.stage][0] : (FAC[b.k] || PROJ[b.k])[0] + `升到 ${S.fac[b.k] ?? pro(S, b.k)} 級`}，完工啟用`, 1); return b.k; }
export function setTheme(S, k) { if (S.theme) return "已經排了一個主題日"; if (!tonight(S).some(m => m.atHome) || S.today.length) return "今天沒有主場比賽，或已經開打"; S.theme = { k, day: S.day }; S.themes++; learn(S, "talk", 2); return ""; }

// ---------- 合約、市場、交易 ----------
export const ask = (S, p) => Math.round(wage(p) * (p.age < 25 ? .9 : 1) * (S.phase === "season" ? .8 : 1.08) / 10) * 10;
export function sign(S, id, yrs = 1, sal = ask(S, S.P[id])) { const c = S.club[0], p = S.P[id]; if (!S.fa.includes(id)) return "這位球員已經被簽走了"; if (c.ids.length >= ROSTER) return `全隊最多 ${ROSTER} 人，先釋出或交易一位`; if (payroll(S) + sal > CAP) return "會超過薪資上限"; join(S, 0, p); p.sal = sal; p.yrs = yrs; p.mood = 68; numbers(S, 0); learn(S, "deal", 1); say(S, `簽下自由球員${p.name}`); return ""; }
export function release(S, id) { const p = S.P[id]; if (S.club[0].ids.length <= 30) return "全隊至少要留 30 人"; const pay = Math.round(p.sal * (S.phase === "season" ? (1 - S.day / DAYS) * .5 : .2)); drop(S, 0, id); S.fa.push(id); p.yrs = 0; put(S, "sign", -pay); return ""; }
export function deal(S, ci, give, take, tip = true) {   // 對方怎麼看這筆交易:回傳 { ok, r 比例, why }
  const A = give.map(id => S.P[id]), B = take.map(id => S.P[id]), c = S.club[ci], need = p => { const h = c.ids.filter(id => key(S.P[id]) === key(p)).length; return h < WANT[key(p)] ? 1.12 : h > WANT[key(p)] + 1 ? .82 : 1; };
  const sum = (L, f) => { const v = L.map(p => worth(p) * f(p)).sort((a, b) => b - a); return v.reduce((a, x, i) => a + x * [1, .75, .5][i], 0); }, a = sum(A, need), b = sum(B, () => 1.06) * up1(S, "deal", -.008), r = b ? a / b : 9;
  if (S.phase === "season" && S.day >= DEADLINE) return { ok: false, r, why: "交易截止日已過" }; if (!A.length || !B.length) return { ok: false, r, why: "兩邊都要選人" };
  const n0 = S.club[0].ids.length - A.length + B.length, n1 = c.ids.length - B.length + A.length; if (n0 > ROSTER) return { ok: false, r, why: "換完你的球隊會超過 40 人" }; if (n1 > ROSTER + 1) return { ok: false, r, why: "換完對方人數太多" }; if (payroll(S) - A.reduce((x, p) => x + p.sal, 0) + B.reduce((x, p) => x + p.sal, 0) > CAP) return { ok: false, r, why: "會超過你的薪資上限" }; if ([...A, ...B].some(p => p.inj)) return { ok: false, r, why: "受傷的球員不能交易" };
  return { ok: r >= 1, r, why: r >= 1.35 ? "對方非常滿意，你可能給太多了" : r >= 1 ? "對方願意接受" : r >= .85 ? "差一點，再加一點誠意" : r >= .6 ? "對方覺得不划算" : "差太多，對方不考慮", tip: r < 1 && tip && lv(S, "deal") >= 10 ? hint(S, ci, give, take) : "" };
}
function hint(S, ci, give, take) { if (give.length > 2) return ""; const p = S.club[0].ids.filter(id => !give.includes(id)).map(id => S.P[id]).sort((a, b) => worth(a) - worth(b)).find(p => deal(S, ci, [...give, p.id], take, false).ok); return p ? `再加上${p.name}就願意` : ""; }
export function trade(S, ci, give, take) { learn(S, "deal", 2); const A = give.map(id => S.P[id].name).join("、"), B = take.map(id => S.P[id].name).join("、"); for (const id of give) { drop(S, 0, id); S.club[ci].ids.push(id); } for (const id of take) { drop(S, ci, id); S.club[0].ids.push(id); S.P[id].mood = 60; } while (S.club[ci].ids.length > ROSTER) { const id = S.club[ci].ids.slice().sort((a, b) => worth(S.P[a]) - worth(S.P[b]))[0]; drop(S, ci, id); S.fa.push(id); } numbers(S, 0); numbers(S, ci); arrange(S, ci); fix(S, 0); say(S, `交易成立：${A} 換來${S.club[ci].name}的 ${B}`, 1); }
function tidy(S, ci) { const c = S.club[ci], p = advice(S, ci, 1)[0], worst = c.ids.map(id => S.P[id]).filter(x => key(x) === key(p || {})).sort((a, b) => val(a) - val(b))[0]; if (p && worst && val(p) > val(worst) + 4) { drop(S, ci, worst.id); S.fa.push(worst.id); join(S, ci, p); p.sal = ask(S, p); p.yrs = 1; numbers(S, ci); } }
function propose(S, R) {   // 其他隊主動提的交易
  const ci = 1 + Math.floor(R() * 11), c = S.club[ci], mine = S.club[0].ids.map(id => S.P[id]).filter(p => !p.inj && val(p) > 46), get1 = pick(R, mine); if (!get1) return; const cand = c.ids.map(id => S.P[id]).filter(p => !p.inj && (key(p) !== key(get1) || p.age < get1.age)); let best = null, bd = 9; for (const p of cand) { const r = deal(S, ci, [get1.id], [p.id]); const d = Math.abs(r.r - 1.02); if (r.ok && d < bd) { bd = d; best = p; } } if (best && bd < .3) S.mail.unshift({ id: S.mid++, k: "trade", day: S.day, ci, give: [get1.id], take: [best.id] });
}

// ---------- 信箱:每個比賽日可能有事要你決定 ----------
// 每個選項:[按鈕, 效果, 結果說明]。效果:m 士氣(當事人)、M 全隊士氣、f 球迷、c 資金、b 董事會、t 疲勞、g 成長、i 受傷日數
export const EVENTS = {
  time: { who: p => !p.top && p.v > 47, t: "想要上場機會", x: "{n}找你談：「我在二軍調整得很好，希望能給我機會。」", o: [["答應盡快升他", { m: 12 }, "他很高興。記得真的給他機會。"], ["請他再等等", { m: -6 }, "他點點頭，但看得出來有點失望。"], ["幫他安排加強訓練", { m: 4, g: 1 }, "他決定把力氣用在練習上，能力進步了。"]] },
  media: { who: p => p.top && p.v > 54, t: "媒體想採訪", x: "體育台想拍{n}的一日專訪，要占用休息時間。", o: [["接受採訪", { f: 1.6, t: 8, c: 40 }, "節目反應很好，球迷變多了，但他也累了一點。"], ["婉拒，專心比賽", { m: 3 }, "他鬆了一口氣，早早回家休息。"]] },
  fan: { t: "球迷見面會", x: "後援會想辦見面會，希望球員到場簽名。", o: [["全隊參加", { f: 2, T: 4 }, "現場大排長龍，照片洗版社群。"], ["派三位球員代表", { f: .9 }, "氣氛不錯，大家也沒太累。"], ["這次先不辦", { f: -.8 }, "球迷有點失望。"]] },
  slump: { who: p => p.top && p.v > 48, t: "球員低潮", x: "{n}最近悶悶不樂，練習也心不在焉。", o: [["單獨聊聊", { m: 14 }, "聊開之後，他的笑容回來了。"], ["讓他休息一天", { m: 6, t: -25 }, "休息過後，精神好多了。"], ["公開喊話激勵", { m: -8, M: 2 }, "他不太高興，其他人倒是繃緊了神經。"]] },
  charity: { t: "偏鄉學校求助", x: "一所國小棒球隊缺球具，寫信來問球團能不能幫忙。", o: [["捐 120 萬的球具", { c: -120, f: 2.4, b: 2 }, "孩子們寄來卡片，新聞也報了。"], ["捐二手球具", { c: -15, f: 1 }, "他們收到後開心地拍了影片。"], ["這次幫不上忙", {}, "你回信祝他們好運。"]] },
  late: { who: p => p.top, t: "集合遲到", x: "{n}連續兩天遲到，教練團問你怎麼處理。", o: [["照規定罰款", { m: -7, M: 2, c: 5 }, "他不高興，但隊友覺得公平。"], ["私下提醒", { m: 2 }, "他道歉了，隔天第一個到。"], ["當作沒看到", { M: -3 }, "休息室裡有人在小聲抱怨。"]] },
  drill: { who: p => p.age < 26, t: "加練申請", x: "{n}想要賽後留下來加練，防護員擔心太累。", o: [["讓他練", { g: 1, t: 18, m: 5 }, "有進步，但身體累積了不少疲勞。"], ["限制時間", { m: 1, t: 5 }, "他乖乖練了半小時就回家。"], ["不准，去休息", { m: -4, t: -12 }, "他嘟囔了幾句，還是去睡了。"]] },
  food: { t: "球場美食票選", x: "場內攤位想推新口味，廠商請你拍板。", o: [["鹽酥雞拼盤", { c: 45, f: .5 }, "開賣一小時就賣完。"], ["在地小農便當", { f: 1.4 }, "賺得不多，但評價很好。"], ["巨無霸熱狗挑戰", { c: 70, f: -.3 }, "話題十足，也有人抱怨太油。"]] },
  rain: { t: "場地積水", x: "昨夜大雨，外野有積水。場務問要不要加派人力。", o: [["花 60 萬徹底整理", { c: -60, b: 1 }, "草皮恢復得很好。"], ["簡單處理", { T: 5 }, "可以比賽，但大家跑得比較吃力。"]] },
  vet: { who: p => p.age >= 32 && p.top, t: "老將的建議", x: "{n}主動說想多帶年輕球員。", o: [["請他當小老師", { m: 8, G: 1 }, "幾位年輕球員都有收穫。"], ["請他專心顧好自己", { m: -3 }, "他笑笑說了解。"]] },
  board: { t: "董事會關心", x: "董事會想知道你打算怎麼用今年的預算。", o: [["投資設施，看長期", { b: 4 }, "董事會認同你的計畫。"], ["補強即戰力", { b: 2, f: 1 }, "球迷很期待，董事會說要看成績。"], ["先存錢", { b: 1, c: 80 }, "財務長鬆了一口氣。"]] },
  kid: { who: p => p.age <= 23, t: "新人想家", x: "{n}第一次離家這麼久，晚上睡不好。", o: [["放他兩天假回家", { m: 16, t: -20 }, "他帶了一箱水果回來請大家吃。"], ["請學長照顧他", { m: 9 }, "現在他和學長每天一起吃早餐。"]] },
  song: { t: "新應援曲", x: "應援團寫了一首新歌，想在主場首播。", o: [["馬上採用", { f: 1.5 }, "全場跟著唱，氣氛很好。"], ["請他們再修一版", { f: .6, M: 1 }, "新版更順口，球員也很喜歡。"]] },
  check: { who: p => p.top && p.f > 45, t: "防護員警告", x: "防護員說{n}累積太多疲勞，再硬撐容易受傷。", o: [["停賽休養", { t: -45, m: -2 }, "他不太甘願，但身體明顯恢復了。"], ["減少練習量", { t: -18 }, "狀況稍微好轉。"], ["相信他沒問題", { m: 4, r: .25 }, "希望你是對的。"]] },
};
function mail(S, R) {
  S.mail = S.mail.filter(m => m.k === "loan" || S.day - m.day < 3); if (S.mail.length < 6 && R() < .8) { const c = S.club[0], L = c.ids.map(id => S.P[id]).filter(p => !p.inj), ks = Object.keys(EVENTS).filter(k => !(S.used2 ||= []).includes(k)); let k = pick(R, ks.length ? ks : Object.keys(EVENTS)), e = EVENTS[k], id = 0; if (e.who) { const w = L.filter(p => e.who({ v: val(p), top: c.top.includes(p.id), age: p.age, f: p.fat })); if (!w.length) { k = "fan"; e = EVENTS[k]; } else id = pick(R, w).id; } S.used2.push(k); if (S.used2.length > 9) S.used2.shift(); S.mail.unshift({ id: S.mid++, k: "ev", ev: k, p: id, day: S.day }); }
  if (S.day > 1 && S.day < DEADLINE && R() < .4) propose(S, R);
}
// 說服:看成功率決定要不要試。[按鈕, 用哪項能力, 成功效果, 成功說明, 失敗效果, 失敗說明]
export const SWAY = {
  time: ["說服他多留一年", "deal", { m: 6, y: 1 }, "他願意相信你，合約多了一年。", { m: -4 }, "他說想先看到上場機會。"],
  media: ["談成系列專題", "talk", { f: 2.6, c: 120, t: 4 }, "電視台答應連播四集，球團還拿到授權金。", { f: .6, t: 6 }, "電視台只願意拍一集。"],
  fan: ["拉廠商贊助見面會", "talk", { f: 2.2, c: 90 }, "廠商包下場地，球迷和球團都開心。", { f: .5 }, "廠商沒興趣，只好辦個小型的。"],
  charity: ["說服廠商一起捐", "talk", { f: 2.6, c: 30, b: 2 }, "廠商出錢、球團出力，新聞大篇幅報導。", { c: -30, f: .8 }, "廠商婉拒，球團自己捐了一些。"],
  food: ["跟廠商談更高分紅", "talk", { c: 160, f: .3 }, "廠商讓步了，分紅比想像中多。", { c: 15 }, "廠商不肯讓，照舊合作。"],
  board: ["爭取額外經費", "talk", { c: 400, b: 1 }, "董事會被你說服，撥了 400 萬。", { b: -2 }, "董事會覺得你準備不夠。"],
  song: ["找唱片公司合作發行", "talk", { f: 2, c: 110 }, "新歌上架，下載次數很漂亮。", { f: .6 }, "唱片公司沒接，還是在主場首播了。"],
  slump: ["請他一起訂目標", "deal", { m: 20, g: 1 }, "他眼睛亮了起來，練習也更投入。", { m: 2 }, "他聽完點點頭，沒有多說什麼。"],
  kid: ["說服家人搬來附近", "deal", { m: 22, f: .4 }, "家人答應了，他整個人都安定下來。", { m: 3 }, "家人走不開，但他感謝你的心意。"],
};
export const sway = (S, m) => m.k === "ev" && SWAY[m.ev] ? [SWAY[m.ev][0], SWAY[m.ev][1]] : m.k === "trade" ? ["要求對方補貼 300 萬", "deal"] : null;
export function decide(S, mid, n) {
  const m = S.mail.find(x => x.id === mid); if (!m) return ""; S.mail = S.mail.filter(x => x !== m); const R = rnd(S);
  if (m.k === "loan") { put(S, "bonus", 2500); S.board = cl(S.board - 8, 0, 100); return "董事會撥了 2,500 萬，但對你的信任下降了。"; }
  let pre = ""; const w = n === 9 && sway(S, m), win = w && R() < odds2(S, w[1]); if (w) { learn(S, w[1], win ? 3 : 1); pre = win ? "談成了！" : "沒談成。"; }
  if (m.k === "trade") { if (w && !win) return pre + "對方收回了這筆交易。"; if (n && !w) return "你回絕了這筆交易。"; if (![...m.give, ...m.take].every(id => S.P[id]) || !m.give.every(id => S.club[0].ids.includes(id)) || !m.take.every(id => S.club[m.ci].ids.includes(id))) return "球員已經不在原本的球隊，交易取消。"; const d = deal(S, m.ci, m.give, m.take); if (!d.ok) return d.why; trade(S, m.ci, m.give, m.take); if (win) put(S, "other", 300); return pre + "交易成立！"; }
  const q9 = SWAY[m.ev], [, f, msg] = w ? [0, q9[win ? 2 : 4], pre + q9[win ? 3 : 5]] : EVENTS[m.ev].o[n], c = S.club[0], p = S.P[m.p], all = c.top.map(id => S.P[id]); if (p) { p.mood = cl(p.mood + soft(S, f.m || 0), 0, 100); if (f.y) p.yrs = Math.min(4, p.yrs + f.y); p.fat = cl(p.fat + (f.t || 0), 0, 100); if (f.g) grow(S, p, pick(R, isP(p) ? PK : BK), 1, null, true); if (f.r && R() < f.r) { p.inj = 4; say(S, `${p.name}硬撐上場後受傷，要休息 4 個比賽日`, 1); } }
  for (const q of all) { q.mood = cl(q.mood + (f.M || 0), 0, 100); q.fat = cl(q.fat + (f.T || 0), 0, 100); } if (f.G) c.ids.map(id => S.P[id]).filter(q => q.age < 25).sort(() => R() - .5).slice(0, 3).forEach(q => grow(S, q, pick(R, isP(q) ? PK : BK), 1)); if (f.f) c.fan = cl(c.fan + f.f, 10, 98); if (f.c) put(S, "other", f.c); if (f.b) S.board = cl(S.board + f.b, 0, 100); return msg;
}

// ---------- 球探派遣(真實時間) ----------
export const TRIPS = [["高中聯賽", "18 到 20 歲，現在不強但成長空間大", 60, 19, -13, 4], ["業餘城棒", "22 到 26 歲，可以當板凳和二軍深度", 240, 24, -8, 1], ["日本獨立聯盟", "25 到 31 歲，有機會直接上一軍", 480, 28, -3.5, 0]];
export const tripMin = (S, i) => Math.round(TRIPS[i][2] * up1(S, "deal", -.03));
export const send = (S, i, now) => { if (S.trip) return "球探已經出門了"; S.trip = { i, from: now, end: now + tripMin(S, i) * 6e4 }; return ""; };
export function back(S, now) { if (!S.trip || now < S.trip.end) return null; const R = rnd(S), [, , , age, d, extra] = TRIPS[S.trip.i]; S.used = new Set(Object.values(S.P).map(p => p.name)); learn(S, "deal", 1); const L = [0, 1, 2, 3].slice(0, lv(S, "deal") >= 7 ? 4 : 3).map(() => { const pos = R() < .45, p = mk(S, R, pos ? { t: "P", role: R() < .5 ? "SP" : "RP", d: d + nm(R) * 3 + S.fac.scout * .4, age, sd: 1 } : { pos: 2 + Math.floor(R() * 8), d: d + nm(R) * 3 + S.fac.scout * .4, age, sd: 1 }); p.gr += extra; p.k = 2; p.no = 1 + Math.floor(R() * 98); return p.id; }); S.used = null; S.trip = null; S.found = [...L, ...(S.found || [])].slice(0, 8); S.fa.push(...L); for (const id in S.P) if (!alive(S, +id)) delete S.P[id]; return L; }
const alive = (S, id) => S.fa.includes(id) || S.gc?.list.some(x => x[0] === id) || S.club.some(c => c.ids.includes(id));
export function observe(S, id) { const p = S.P[id]; if (S.look <= 0) return "今天的觀察次數用完了，下一個比賽日會補滿"; if (p.k >= 3) return "已經看得很透徹了"; S.look--; p.k = (p.k || 0) + 1; return ""; }

// ---------- 抽卡:抽到的是新球員,先進待簽名單 ----------
// 每級 [名稱, 機率 %, 換回點數, 真實能力下限, 上限, 最小年齡, 最大年齡]
export const PULL = [["S", 3, 60, 60, 67, 22, 31], ["A", 12, 20, 54, 60, 21, 31], ["B", 35, 10, 48, 54, 19, 31], ["C", 50, 5, 43, 48, 18, 29]];
export const PRICE = 60, SURE = 50, HOLD = 7, HOLDMAX = 20;   // 一抽點數、幾抽內必得 S、待簽幾個比賽日、待簽上限
const FIRST = .6;
export const cardPay = (S, p) => Math.round(ask(S, p) * FIRST / 10) * 10;   // 抽到的球員首年打折,續約恢復行情
export const gacha = S => S.gc || (S.gc = { n: 0, tot: 0, s: 0, list: [], due: 0 });   // n = 上次 S 之後抽了幾次
const seen = (S, p, own) => val(p) + nm(hash(p.id, 12, S.seed)) * (own ? 0 : .8) * .6;   // 簽約前後看到的評價
function card(S, R, g) {   // 等級說到做到:真實能力、簽約前後顯示的等級都要一致
  const [, , , lo, hi, a0, a1] = PULL[g], pos = R() < .45 ? 0 : 2 + Math.floor(R() * 8), role = R() < .55 ? "SP" : "RP", age = a0 + Math.floor(R() * (a1 - a0 + 1)), mid = lo + (hi - lo) * (.2 + R() * .6); let d = mid - 50, p;
  for (let i = 0; i < 400; i++) { if (p) { delete S.P[p.id]; S.used.delete(p.name); } p = mk(S, R, pos ? { pos, d, age, sd: 0 } : { t: "P", role, d, age, sd: 0 }); const v = [val(p), seen(S, p), seen(S, p, 1)]; if (v.every(x => x >= lo && (x < hi || !g))) break; d += (mid - v[0]) * .25; if (Math.abs(d) > 30) d = mid - 50; }
  p.k = 3; p.pot = g ? Math.max(g === 1 ? 2 : 1, pot(p)) : 3; return p.id;
}
export function pull(S, n) {   // 回傳 [[球員, 等級], …],或一句話說明不能抽
  if (S.phase !== "season" && S.phase !== "playoff") return "選秀結束後才能抽"; const G = gacha(S); if (G.list.length + n > HOLDMAX) return `待簽名單最多 ${HOLDMAX} 人，先簽下或換掉幾位`;
  const R = rnd(S), out = []; S.used = new Set(Object.values(S.P).map(p => p.name));
  for (let i = 0; i < n; i++) { let u = R() * 100, g = PULL.findIndex(x => (u -= x[1]) < 0); if (g < 0) g = 3; if (n >= 10 && i === n - 1 && !out.some(x => x[1] < 2) && g > 1) g = 1; if (G.n >= SURE - 1) g = 0; G.n = g ? G.n + 1 : 0; G.tot++; if (!g) G.s++; const id = card(S, R, g); G.list.push([id, HOLD, g]); out.push([id, g]); }
  S.used = null; return out;
}
export function take(S, id) {   // 簽下待簽名單的人,條件和自由球員一樣,不花上班時間
  const G = gacha(S), i = G.list.findIndex(x => x[0] === id), p = S.P[id]; if (i < 0) return "這位球員已經離開了"; if (S.club[0].ids.length >= ROSTER) return `全隊最多 ${ROSTER} 人，先釋出或交易一位`; const sal = cardPay(S, p); if (payroll(S) + sal > CAP) return "會超過薪資上限";
  G.list.splice(i, 1); join(S, 0, p); p.sal = sal; p.yrs = 1; p.mood = 68; numbers(S, 0); say(S, `簽下${p.name}`); return "";
}
export function swap(S, id) { const G = gacha(S), i = G.list.findIndex(x => x[0] === id); if (i < 0) return 0; const g = G.list[i][2]; G.list.splice(i, 1); delete S.P[id]; return PULL[g][2]; }

// ---------- 季後賽 ----------
function playoff(S) { S.phase = "playoff"; const T = table(S).slice(0, 4).map(x => x.i); S.seed4 = T; S.po = { r: 0, s: [{ a: T[0], b: T[3], w: [0, 0], n: 3 }, { a: T[1], b: T[2], w: [0, 0], n: 3 }], n: 0, log: [] }; for (const c of S.club) for (const id of c.ids) { S.P[id].fat *= .4; S.P[id].load = 0; } S.today = []; say(S, T.includes(0) ? "打進季後賽！" : "今年沒有打進季後賽", 1); for (let i = 1; i < 12; i++) arrange(S, i); }
export const series = S => S.po?.s.find(s => (s.a === 0 || s.b === 0) && Math.max(...s.w) < s.n);
export const poGame = (S, s) => { const k = s.w[0] + s.w[1], high = s.n === 3 ? [1, 1, 0, 0, 1][k] : [1, 1, 0, 0, 0, 1, 1][k], home = high ? s.a : s.b; return { home, away: home === s.a ? s.b : s.a }; };
function poWin(S, s, m, g, x) { const r = settle(S, m.away, m.home, g, x, true), w = g.t[1].run === g.t[0].run ? (rnd(S)() < .5 ? m.home : m.away) : r.d > 0 ? m.home : m.away; s.w[w === s.a ? 0 : 1]++; return w; }
export function poPlay(S, g, x) {   // 你的季後賽一場(不給 g 就由總教練打);其他對戰跟著打一場
  const s = series(S); let o = null; if (s) { const m = poGame(S, s); if (!g) ({ g, x } = simGame(S, m.away, m.home, Math.floor(rnd(S)() * 1e9))); const w = poWin(S, s, m, g, x), me = m.home ? 0 : 1; if (!m.home) put(S, "tix", seats(S) * S.price * 1.25 / 1e4); o = { win: w === 0, mine: g.t[me].run, his: g.t[1 - me].run, foe: m.home || m.away }; S.po.log.push(o); }
  for (const t of S.po.s) if (t !== s && t.a && t.b && Math.max(...t.w) < t.n && (!s || t.w[0] + t.w[1] < s.w[0] + s.w[1])) { const m = poGame(S, t), q = simGame(S, m.away, m.home, Math.floor(rnd(S)() * 1e9)); poWin(S, t, m, q.g, q.x); } S.gi++; poNext(S); return o;
}
export function poRest(S) { let n = 0; while (S.phase === "playoff" && !series(S) && n++ < 40) poPlay(S); }
function poNext(S) {
  if (S.po.s.some(t => Math.max(...t.w) < t.n)) { if (!series(S)) for (const t of S.po.s) while (Math.max(...t.w) < t.n) { const m = poGame(S, t), q = simGame(S, m.away, m.home, Math.floor(rnd(S)() * 1e9)); poWin(S, t, m, q.g, q.x); } else return; }
  const W = S.po.s.map(t => t.w[0] >= t.n ? t.a : t.b); if (S.po.r === 0) { W.sort((a, b) => S.seed4.indexOf(a) - S.seed4.indexOf(b)); S.po.old = S.po.s; S.po.r = 1; S.po.s = [{ a: W[0], b: W[1], w: [0, 0], n: 4 }]; for (const c of S.club) for (const id of c.ids) S.P[id].load = 0; if (W.includes(0)) say(S, "闖進總冠軍賽！", 1); return; } finish(S, W[0]);
}

// ---------- 休季 ----------
export const avg = s => s && s[1] ? s[2] / s[1] : 0, ops = s => { if (!s || !s[1]) return 0; const pa = s[1] + s[8] + s[11]; return (s[2] + s[8] + s[11]) / pa + (s[2] + s[3] + s[4] * 2 + s[5] * 3) / s[1]; }, era = s => s && s[2] ? s[5] * 27 / s[2] : 99;
const wins = p => { const s = p.st; if (!s) return -9; return isP(p) ? (s[2] / 27) * (5.2 - era(s)) * .8 + s[11] * .06 : (ops(s) - .62) * (s[1] + s[8]) / 26 + (p.fld - 50) * .012; };
export const leaders = (S, k, n = 10) => { const all = Object.values(S.P).filter(p => p.st && alive(S, p.id)), g = Math.max(1, S.phase === "season" ? S.gi : 120), Q = { avg: [p => !isP(p) && p.st[1] >= g * 2.4, p => avg(p.st), -1], hr: [p => !isP(p), p => p.st[5], -1], rbi: [p => !isP(p), p => p.st[6], -1], sb: [p => !isP(p), p => p.st[10], -1], ops: [p => !isP(p) && p.st[1] >= g * 2.4, p => ops(p.st), -1], era: [p => isP(p) && p.st[2] >= g * 2.7, p => era(p.st), 1], w: [p => isP(p), p => p.st[9], -1], k: [p => isP(p), p => p.st[7], -1], sv: [p => isP(p), p => p.st[11], -1] }[k]; return all.filter(Q[0]).map(p => [p, Q[1](p)]).sort((a, b) => (a[1] - b[1]) * (Q[2])).slice(0, n); };
export const clubOf = (S, id) => S.club.findIndex(c => c.ids.includes(id));
export function goalNow(S, g) { if (g.k === "rank") return [rank(S), rank(S) <= g.n]; if (g.k === "att") { const a = S.books.hg ? Math.round(S.books.att / S.books.hg) : 0; return [a, a >= g.n]; } const n = S.club[0].ids.map(id => S.P[id]).filter(p => p.age <= 24 && p.st && p.st[0] >= 30).length; return [n, n >= g.n]; }
function finish(S, champ) {
  const all = Object.values(S.P).filter(p => p.st && alive(S, p.id)), best = f => all.filter(f).sort((a, b) => wins(b) - wins(a))[0], aw = [["年度最有價值球員", best(() => true)], ["最佳打者", best(p => !isP(p))], ["最佳投手", best(isP)], ["最佳新人", best(p => p.age <= 23)], ["全壘打王", leaders(S, "hr", 1)[0]?.[0]], ["防禦率王", leaders(S, "era", 1)[0]?.[0]]].filter(a => a[1]).map(([t, p]) => [t, p.name, clubOf(S, p.id), p.id]);
  const c = S.club[0], r = rank(S), g = S.goals.map(x => [x.t, goalNow(S, x)[1], x.pay]); for (const x of g) if (x[1]) put(S, "bonus", x[2]); S.board = cl(S.board + g.filter(x => x[1]).length * 8 - 10 + (champ ? 0 : 20), 0, 100); if (!champ) put(S, "bonus", 6000); else if (S.seed4.includes(0)) put(S, "bonus", 1500);
  S.hist.unshift({ s: S.season, champ, name: S.club[champ].name, r, w: c.w, l: c.l, d: c.d, aw, g, po: S.seed4.includes(0), books: { ...S.books } }); S.led = null; S.phase = "off"; S.step = 0; say(S, `${S.club[champ].name}拿下第 ${S.season} 季總冠軍！`, 1);
  const top = (k, L) => { const x = L[0]; if (x && clubOf(S, x[0].id) === 0) { const o = S.rec[k], b = k === "era" ? !o || x[1] < o[1] : !o || x[1] > o[1]; if (b) S.rec[k] = [x[0].name, x[1], S.season]; } }; for (const k of ["avg", "hr", "rbi", "era", "w", "sv"]) top(k, Object.values(S.P).filter(p => clubOf(S, p.id) === 0 && p.st).map(p => [p, k === "avg" ? (p.st[1] >= 280 && !isP(p) ? avg(p.st) : 0) : k === "era" ? (isP(p) && p.st[2] >= 240 ? era(p.st) : 99) : k === "hr" ? (isP(p) ? 0 : p.st[5]) : k === "rbi" ? (isP(p) ? 0 : p.st[6]) : isP(p) ? p.st[k === "w" ? 9 : 11] : 0]).sort((a, b) => k === "era" ? a[1] - b[1] : b[1] - a[1]));
}
export function winter(S) {   // 年齡增長、合約到期;其他隊續約
  const R = rnd(S), rep = { up: [], down: [], gone: [] }; S.expire = []; const T0 = S.club.flatMap(c => c.top).map(id => S.P[id]).filter(Boolean), hot = Math.max(0, T0.reduce((a, p) => a + val(p), 0) / T0.length - 49.6) * .8;   // 聯盟整體太強時成長放慢,免得一季比一季誇張
  for (const id in S.P) { const p = S.P[id], me = clubOf(S, p.id) === 0, v0 = val(p), K = isP(p) ? PK : BK; p.inj = 0; p.age++; if (me && p.age <= 30) p.gr = Math.max(0, p.gr - .5); else if (p.age <= 27 && p.gr > 0) { const n = Math.min(p.gr, Math.max(0, (isP(p) ? 1.15 : 1.4) - hot + nm(R) * 1.4)); p.gr -= n; for (const k of K) bump(p, k, Math.round(n * (.6 + R() * .8))); } else if (p.age >= 31) { const n = Math.max(0, ((p.age - 29.5) * .5 + hot * .5 + nm(R) * 1.1) * (me && lv(S, "run") >= 10 ? .75 : 1)); for (const k of K) bump(p, k, -Math.round(n * (k === "eye" || k === "ctl" ? .3 : k === "spd" || k === "velo" ? 1.4 : 1) * (.6 + R() * .8))); } if (me) { const d = val(p) - v0; if (d >= 1.5) rep.up.push([p.id, d]); if (d <= -1.5) rep.down.push([p.id, d]); } }
  S.club.forEach((c, ci) => { for (const id of c.ids.slice()) { const p = S.P[id]; if (p.age >= 35 && R() < (p.age - 34) * .22 || p.age > 38) { drop(S, ci, id); delete S.P[id]; if (!ci) rep.gone.push(p.name); continue; } if (--p.yrs <= 0) { if (!ci) S.expire.push(id); else if (R() < .7 && (val(p) > 44 || p.gr > 5)) { p.yrs = 1 + Math.floor(R() * 3); p.sal = wage(p); } else { drop(S, ci, id); S.fa.push(id); p.yrs = 0; } } } });
  S.fa = S.fa.filter(id => { const p = S.P[id]; if (p.age > 35 || val(p) < 36 && p.age > 25) { delete S.P[id]; return false; } return true; }); S.found = []; S.trip = null; rep.up.sort((a, b) => b[1] - a[1]); rep.down.sort((a, b) => a[1] - b[1]); S.wrep = rep; S.step = 1; return rep;
}
export const askNew = (S, p) => Math.round(wage(p) * (1.06 - (p.mood - 55) * .003 - (rank(S) <= 4 ? .04 : 0)) * up1(S, "deal", -.005) / 10) * 10;
export function renew(S, id, yrs) { const p = S.P[id], sal = Math.round(askNew(S, p) * [1.06, 1, .96, .95][yrs - 1] / 10) * 10; if (payroll(S) - p.sal + sal > CAP) return "會超過薪資上限"; p.sal = sal; p.yrs = yrs; p.mood = cl(p.mood + 8, 0, 100); S.expire = S.expire.filter(x => x !== id); learn(S, "deal", 1); return ""; }
export function letGo(S) { for (const id of S.expire) { drop(S, 0, id); S.fa.push(id); S.P[id].yrs = 0; } S.expire = []; S.step = 2; }
export const BID = [["照行情", 1.04], ["多一成", 1.14], ["志在必得", 1.3]];
export function bids(S, of) {   // 自由球員暗標。of = { 球員id: { lv, yrs } };球員看錢,也看戰績和年數
  const R = rnd(S), out = []; for (const id of Object.keys(of).map(Number).sort((a, b) => val(S.P[b]) - val(S.P[a]))) { const p = S.P[id], o = of[id]; if (!p || !S.fa.includes(id)) continue; const sal = Math.round(wage(p) * BID[o.lv][1] / 10) * 10, mine = BID[o.lv][1] + (6 - rank(S)) * .008 + (o.yrs - 1) * .015 + (lv(S, "deal") - 1) * .005; let best = 0, who = 0; for (let i = 1; i < 12; i++) if (S.club[i].ids.length < ROSTER) { const v = .84 + R() * .3 + (want(S, i, p, 0) - val(p)) * .008; if (v > best && R() < .15 + Math.max(0, val(p) - 44) * .05) { best = v; who = i; } }
    if (mine >= best) { const e = sign(S, id, o.yrs, sal); out.push([id, e ? 0 : 1, e || "簽約成功"]); } else { join(S, who, p); p.sal = Math.round(wage(p) * Math.max(.9, best) / 10) * 10; p.yrs = o.yrs; out.push([id, 0, `被${S.club[who].name}搶走了`]); } } market(S); S.bid = 1; return out;
}
function market(S) {   // 自由市場:其他隊先補幾位
  const R = rnd(S); for (let k = 0; k < 2; k++) for (const x of table(S).reverse()) if (x.i && S.club[x.i].ids.length < ROSTER - 4) { const p = advice(S, x.i, 1)[0]; if (p && val(p) > 45) { join(S, x.i, p); p.sal = wage(p); p.yrs = 1 + Math.floor(R() * 3); } }
}
export function rookies(S) {   // 進入選秀
  S.bid = 0;   // 新秀選秀:後 4 名抽籤,4 輪
  const R = rnd(S); S.used = new Set(Object.values(S.P).map(p => p.name)); const L = []; for (let i = 0; i < 60; i++) { const b = R() < .5, p = mk(S, R, b ? { pos: 2 + Math.floor(R() * 8), d: -9 + nm(R) * 3.4, age: 20, sd: 1.6 } : { t: "P", role: R() < .6 ? "SP" : "RP", d: -9 + nm(R) * 3.4, age: 20, sd: 1.6 }); p.gr += 2.5; L.push(p.id); } S.used = null; S.stash = S.fa; S.fa = L;
  const o = table(S).map(x => x.i).reverse(), low = o.splice(0, 4); while (low.length) o.splice(4 - low.length, 0, low.splice(Math.floor(R() * Math.min(low.length, 3)), 1)[0]); S.draft = { ord: o, n: 0, rounds: 4, log: [], kind: "rookie" }; S.step = 3;
}
export function newSeason(S) {
  S.fa = [...S.stash, ...S.fa]; S.stash = null; S.draft = null; for (let i = 0; i < 12; i++) { const c = S.club[i]; while (c.ids.length < (i ? ROSTER : 34)) { const p = advice(S, i, 1)[0]; if (!p) break; join(S, i, p); p.sal = i ? wage(p) : Math.min(ask(S, p), 90); p.yrs = 1; } while (c.ids.length > ROSTER) { const id = c.ids.slice().sort((a, b) => worth(S.P[a]) - worth(S.P[b]))[0]; drop(S, i, id); S.fa.push(id); } numbers(S, i); if (i || check(S, 0).length) arrange(S, i); }
  S.fa.sort((a, b) => worth(S.P[b]) - worth(S.P[a])); for (const id of S.fa.splice(110)) delete S.P[id]; S.season++; S.step = null; open(S); local(S);
}
export const pack = S => JSON.stringify(S, (k, v) => k === "_s" || k === "_q" ? undefined : typeof v === "number" ? Math.round(v * 100) / 100 : v), unpack = t => { const S = JSON.parse(t); if (S?.v !== 1 || !S.club || !S.P) throw Error("存檔格式不對"); return S; };
