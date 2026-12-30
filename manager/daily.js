// 每天回來玩的內容:簽到、每日和每週任務、今日一局、收藏、成就。只有計算,沒有畫面。日期用台灣時間
import { rng, newGame } from "./sim.js";
import { league } from "./make.js";
import { named, CLUBS } from "./names.js";
import { winP } from "./win.js";
export const dayNo = now => Math.floor((now + 288e5) / 864e5);
const weekNo = d => Math.floor((d + 3) / 7);                      // 週一換週
export const TASK = {
  game: ["親自指揮 1 場比賽", 1], win: ["贏 1 場比賽", 1], day: ["打完一個比賽日", 1], mail: ["處理 1 封信箱來信", 1], key: ["在關鍵時刻下 5 次指令", 5], look: ["觀察 3 位球員", 3], train: ["調整 1 位球員的訓練", 1], line: ["調整一次打線或名單", 1], one: ["挑戰今日一局", 1],
};
export const WEEK = { win: ["贏 10 場比賽", 10, 60], key: ["在關鍵時刻下 30 次指令", 30, 60], one: ["挑戰 4 次今日一局", 4, 80], day: ["打完 6 個比賽日", 6, 60] };
export const STAMP = [[20, 100, 0], [20, 0, 3], [30, 200, 0], [30, 0, 5], [40, 300, 0], [40, 0, 5], [100, 600, 5]];   // [應援點數, 資金, 觀察次數]
export const fresh = () => ({ v: 1, d: 0, w: 0, max: 0, days: 0, cnt: {}, wc: {}, got: [], wg: [], tasks: [], stamp: 0, stamped: 0, pts: 0, own: ["h0", "c0", "t0"], on: { h: "h0", c: "c0", t: "t0" }, one: null, run: 0, best: 0, oneWin: 0, tot: {}, ach: [] });
export function roll(D, now) {                                     // 換日。手機時間往回調也不會重新領
  const d = Math.max(dayNo(now), D.d); if (d === D.d) return false; const R = rng(d * 977), ks = Object.keys(TASK).filter(k => k !== "one").sort((a, b) => a < b ? -1 : 1).map(k => [R(), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  D.d = d; D.days++; D.cnt = {}; D.got = []; D.tasks = ["one", ...ks.slice(0, 2)]; if (weekNo(d) !== D.w) { D.w = weekNo(d); D.wc = {}; D.wg = []; } return true;
}
export const canStamp = D => D.stamped !== D.d;
export function stamp(D) { if (!canStamp(D)) return null; const r = STAMP[D.stamp % 7]; D.stamped = D.d; D.stamp++; D.pts += r[0]; return r; }
export function add(D, k, n = 1) { for (const o of [D.cnt, D.wc, D.tot]) o[k] = (o[k] || 0) + n; }
export const ready = D => D.tasks.filter(k => !D.got.includes(k) && (D.cnt[k] || 0) >= TASK[k][1]).length + Object.keys(WEEK).filter(k => !D.wg.includes(k) && (D.wc[k] || 0) >= WEEK[k][1]).length;
export const DAYPAY = [15, 150];
export function claim(D, k, week) { const L = week ? D.wg : D.got, t = week ? WEEK[k] : TASK[k], c = (week ? D.wc : D.cnt)[k] || 0; if (!t || L.includes(k) || c < t[1] || !week && !D.tasks.includes(k)) return null; L.push(k); const all = !week && D.got.length === 3, r = week ? [t[2], 400] : [DAYPAY[0] + (all ? 25 : 0), DAYPAY[1]]; D.pts += r[0]; return [...r, all]; }

// ---------- 今日一局:每天一題,所有人題目相同,一天一次 ----------
export function puzzle(d) {
  const seed = d * 7331 + 17, R = rng(seed), T = league(seed, 2); named(T, rng(seed + 1)); const a = d % 12, b = (a + 1 + d % 7) % 12, off = d % 2 === 0; T.forEach((t, i) => { t.club = CLUBS[i ? b : a]; t.name = t.club.name; t.sp = t.rot[0]; });
  let best = null; for (let i = 0; i < 60; i++) {
    const g = newGame(T[0], T[1], seed), h = off ? 1 : 0, gap = off ? -(R() < .7 ? 1 : 2) : R() < .75 ? 1 : 2, base = 1 + Math.floor(R() * 5); g.inn = 9; g.half = h; g.out = Math.floor(R() * 2); g.t[1].run = base + (off ? 0 : gap); g.t[0].run = base + (off ? -gap : 0);
    for (const t of g.t) { t.at = Math.floor(R() * 9); t.hit = 5 + Math.floor(R() * 6); const p = t.pen[Math.floor(R() * 3)]; t.pen = t.pen.filter(x => x !== p).slice(0, 4); t.cur = { p, n: Math.floor(R() * 12), bf: 2, r: 0, er: 0, out: 0, h: 0, bb: 0, k: 0, hr: 0 }; t.used = [t.cur]; t.start = false; }
    for (let k = 0; k < 3; k++) if (R() < .5) g.b[k] = { b: g.t[h].order[(g.t[h].at + 8 - k) % 9], ue: false };
    for (const s of [0, 1]) { const n = s ? 8 : off ? 9 : 8, L = Array(n).fill(0); for (let k = 0; k < g.t[s].run; k++) L[Math.floor(R() * 8)]++; g.line[s] = L; } const w = winP(g), e = Math.max(0, Math.abs(w - .46) - .11); if (!best || e < best.e) best = { e, g, w }; if (!e) break;
  }
  return { g: best.g, off, w: best.w, T, seed, club: T[1].club, foe: T[0].club, n: d - 20816 };
}
export function oneDone(D, win, keys) { const prev = D.one; D.one = { d: D.d, win, keys }; D.run = prev && prev.d === D.d - 1 ? D.run + 1 : 1; D.best = Math.max(D.best, D.run); if (win) D.oneWin++; add(D, "one"); const r = win ? 40 : 20; D.pts += r; return r; }

// ---------- 收藏(純外觀,用玩出來的應援點數換) ----------
export const SHOP = [
  ["h0", "球衣", "米白", 0, ["#eceae2"]], ["h1", "球衣", "天空藍", 120, ["#b9d6e6", "#eceae2"]], ["h2", "球衣", "薄荷綠", 120, ["#bfdcc8", "#eceae2"]], ["h3", "球衣", "奶油黃", 160, ["#f0dc9c", "#eceae2"]], ["h4", "球衣", "櫻花粉", 200, ["#edc3c9", "#eceae2"]], ["h5", "球衣", "深夜藍", 300, ["#24425c", "#dfe3e4"]], ["h6", "球衣", "全黑", 400, ["#23272b", "#23272b"]], ["h7", "球衣", "冠軍金", 800, ["#d9ae45", "#eceae2"]],
  ["c0", "帽子", "球隊原色", 0, null], ["c1", "帽子", "赤紅", 80, "#a3231c"], ["c2", "帽子", "橘橙", 80, "#c25a12"], ["c3", "帽子", "森林綠", 80, "#1c5a33"], ["c4", "帽子", "寶石藍", 80, "#1c49a8"], ["c5", "帽子", "葡萄紫", 120, "#5a2a7a"], ["c6", "帽子", "墨黑", 120, "#16181a"], ["c7", "帽子", "香檳金", 400, "#b08a2e"],
  ["t0", "稱號", "新任總管", 0], ["t1", "稱號", "眼光獨到", 60], ["t2", "稱號", "精打細算", 60], ["t3", "稱號", "關鍵先生的老闆", 150], ["t4", "稱號", "夜場常客", 150], ["t5", "稱號", "王朝建築師", 500],
];
export const item = id => SHOP.find(x => x[0] === id);
export function buy(D, id) { const i = item(id); if (!D.own.includes(id)) { if (D.pts < i[3]) return "應援點數不夠"; D.pts -= i[3]; D.own.push(id); } D.on[id[0]] = id; return ""; }
export const dress = (D, club) => { const h = item(D.on.h)[4], c = item(D.on.c)[4]; return { ...club, home: h[0], pant: h[1] || h[0], cap: c || club.cap }; };
// ---------- 成就 ----------
export const ACH = [
  ["g1", "初試啼聲", "親自指揮 1 場比賽", 20, (S, D) => D.tot.game >= 1], ["w10", "漸入佳境", "累積 10 勝", 30, (S, D) => D.tot.win >= 10], ["w100", "百勝總管", "累積 100 勝", 100, (S, D) => D.tot.win >= 100], ["w500", "五百勝", "累積 500 勝", 300, (S, D) => D.tot.win >= 500],
  ["st5", "五連勝", "單季五連勝", 50, S => S && S.club[0].run >= 5], ["st10", "十連勝", "單季十連勝", 150, S => S && S.club[0].run >= 10], ["po", "秋天的門票", "打進季後賽", 100, S => S?.hist.some(h => h.po) || S?.phase === "playoff" && S.seed4.includes(0)], ["ch", "總冠軍", "拿下總冠軍", 300, S => S?.hist.some(h => h.champ === 0)], ["ch3", "王朝", "拿下三次總冠軍", 600, S => S?.hist.filter(h => h.champ === 0).length >= 3],
  ["k100", "臨危不亂", "在關鍵時刻下 100 次指令", 80, (S, D) => D.tot.key >= 100], ["one7", "每日一題", "連續 7 天挑戰今日一局", 120, (S, D) => D.best >= 7], ["ow10", "解題高手", "今日一局成功 10 次", 120, (S, D) => D.oneWin >= 10], ["fan", "滿城熱血", "球迷支持度達到 80", 120, S => S && S.club[0].fan >= 80], ["fac", "現代化球團", "任一設施升到 3 級", 80, S => S && Object.values(S.fac).some(x => x >= 3)], ["park", "自己的球場", "升級到球場園區", 300, S => S?.stage >= 2], ["d30", "全勤總管", "累積 30 天來看球隊", 200, (S, D) => D.days >= 30], ["s5", "老牌球團", "完成 5 個賽季", 200, S => S?.hist.length >= 5],
];
export function achieve(S, D) { const n = ACH.filter(a => !D.ach.includes(a[0]) && a[4](S, D)); for (const a of n) { D.ach.push(a[0]); D.pts += a[3]; } return n; }
