// 大量模擬並檢查像不像真的棒球:node manager/check.mjs [季數]
import { Worker, isMainThread, workerData, parentPort } from "node:worker_threads"; import { cpus } from "node:os"; import { fileURLToPath } from "node:url";
import { newGame, rng } from "./sim.js"; import { auto, keyMoment } from "./coach.js"; import { lev, winP } from "./win.js"; import { league, schedule } from "./make.js";
const KEYS = ["g", "pa", "ab", "h", "d2", "d3", "hr", "bb", "hbp", "k", "sf", "sh", "sb", "cs", "dp", "e", "r", "er", "out", "wp", "homeW", "tie", "xtra", "one", "shut", "np", "spOut", "pit", "key", "liSum", "ko0", "ko5_8", "ko9", "sq", "ibb", "big"];
export function season(seed, A) {
  const T = league(seed), days = schedule(), W = T.map(() => [0, 0, 0]), P = new Map(), day = T.map(() => 0); let gi = 0;
  const get = b => { let x = P.get(b); if (!x) P.set(b, x = [0, 0, 0, 0]); return x; };
  for (const d of days) {
    for (const t of T) for (const p of t.pen) p.load *= .55;
    for (const [a, h] of d) {
      const s = newGame({ ...T[a], sp: T[a].rot[day[a]++ % 5] }, { ...T[h], sp: T[h].rot[day[h]++ % 5] }, 0), R = rng(seed * 7919 + ++gi * 104729); let kn = 0;
      while (!s.over) {
        const li = lev(s); A.liSum += li; if (keyMoment(s, kn)) kn++;
        const w0 = winP(s), wi = Math.min(9, Math.floor(w0 * 10)), l = auto(s, R), x = get(l.b), v = l.ev; (s.cal ??= []).push(wi);
        A.sb += l.sb; A.cs += l.cs && v !== "K" ? 1 : 0; A.dp += l.dp; A.wp += l.wp || 0;
        if (v === "CS" || v === "WP" || v === "SQX") continue;
        A.pa++; x[0]++;
        if (v === "BB" || v === "IBB") { A.bb++; if (v === "IBB") A.ibb++; } else if (v === "HBP") A.hbp++; else if (v === "SH") A.sh++; else if (l.sf) A.sf++;
        else { A.ab++; x[1]++; if (v === "1B" || v === "2B" || v === "3B" || v === "HR") { A.h++; x[2]++; } if (v === "2B") A.d2++; if (v === "3B") A.d3++; if (v === "HR") { A.hr++; x[3]++; } if (v === "K") A.k++; if (v === "E") A.e++; }
      }
      const [x, y] = s.t.map(t => t.run), hw = y > x ? 1 : y < x ? 0 : .5; for (const i of s.cal) { A.cal[i][0]++; A.cal[i][1] += hw; }
      A.g++; A.r += x + y; if (y > x) A.homeW++; if (x === y) A.tie++; if (s.inn > 9) A.xtra++; if (Math.abs(x - y) === 1) A.one++; if (!x) A.shut++; if (!y) A.shut++; if (Math.max(x, y) >= 10) A.big++;
      for (const r of [x, y]) A.dist[Math.min(15, r)]++;
      A.key += kn; if (kn <= 2) A.ko0++; if (kn >= 5 && kn <= 8) A.ko5_8++; if (kn >= 9) A.ko9++;
      W[h][y > x ? 0 : y < x ? 1 : 2]++; W[a][x > y ? 0 : x < y ? 1 : 2]++;
      for (const t of s.t) { A.pit += t.used.length; t.used.forEach((c, i) => { A.er += c.er; A.out += c.out; A.np += c.n; if (!i) { A.spOut += c.out; A.spN += c.n; } else c.p.load = (c.p.load || 0) + c.n; }); }
    }
  }
  const w = W.map(([a, b]) => a / (a + b)).sort((a, b) => b - a); A.top += w[0]; A.bot += w[11]; A.sd += Math.sqrt(w.reduce((q, x) => q + (x - .5) ** 2, 0) / 12);
  const q = [...P.values()].filter(x => x[0] >= 372); A.avgTop += Math.max(...q.map(x => x[2] / x[1])); A.hrTop += Math.max(...q.map(x => x[3])); A.n++;
}
const blank = () => ({ ...Object.fromEntries(KEYS.map(k => [k, 0])), spN: 0, dist: Array(16).fill(0), cal: Array.from({ length: 10 }, () => [0, 0]), top: 0, bot: 0, sd: 0, avgTop: 0, hrTop: 0, n: 0 });
export function report(A) {
  const g2 = A.g * 2, f = (x, n = 3) => x.toFixed(n), obp = (A.h + A.bb + A.hbp) / (A.ab + A.bb + A.hbp + A.sf), slg = (A.h + A.d2 + 2 * A.d3 + 3 * A.hr) / A.ab, lgr = A.r / g2;
  // [名稱, 模擬值, 下限, 上限, 小數位]
  const rows = [
    ["打擊率", A.h / A.ab, .243, .259, 3], ["上壘率", obp, .310, .326, 3], ["長打率", slg, .336, .362, 3], ["防禦率", A.er * 27 / A.out, 3.1, 3.5, 2], ["每隊每場得分", lgr, 3.4, 3.9, 2], ["兩隊每場全壘打", A.hr / A.g, .77, 1.07, 2],
    ["三振率", A.k / A.pa, .16, .20, 3], ["保送率", A.bb / A.pa, .068, .086, 3], ["每隊每場雙殺", A.dp / g2, .65, .95, 2], ["每隊每場失誤", A.e / g2, .5, .85, 2], ["每隊每場盜壘", A.sb / g2, .45, .9, 2], ["盜壘成功率", A.sb / (A.sb + A.cs), .68, .78, 3], ["每隊每場犧牲短打", A.sh / g2, .25, .65, 2],
    ["主場勝率", A.homeW / (A.g - A.tie), .52, .56, 3], ["和局", A.tie / A.g, .005, .035, 3], ["延長賽", A.xtra / A.g, .07, .12, 3], ["一分差", A.one / A.g, .26, .36, 3], ["完封", A.shut / g2, .05, .12, 3],
    ["每隊每場用球數", A.np / g2, 130, 150, 0], ["先發投幾局", A.spOut / g2 / 3, 5, 6, 2], ["每隊每場用幾位投手", A.pit / g2, 3.3, 4.8, 2],
    ["冠軍勝率", A.top / A.n, .56, .65, 3], ["墊底勝率", A.bot / A.n, .35, .44, 3], ["各隊勝率標準差", A.sd / A.n, .05, .08, 3], ["打擊王", A.avgTop / A.n, .325, .375, 3], ["全壘打王", A.hrTop / A.n, 17, 33, 1],
    ["平均每場關鍵時刻", A.key / A.g, 5, 8, 2],
  ];
  let bad = 0; for (const [n, v, a, b, d] of rows) { const ok = v >= a && v <= b; if (!ok) bad++; console.log((ok ? "通過 " : "不符 ") + n.padEnd(12, "　") + f(v, d) + "   目標 " + f(a, d) + "~" + f(b, d)); }
  console.log("得分分布", A.dist.map((x, i) => i + ":" + (x / g2 * 100).toFixed(1)).join(" "));
  console.log("勝率表準不準(預估→實際)", A.cal.map(([n, w], i) => (i * 10 + 5) + "%→" + (w / n * 100).toFixed(1)).join(" "));
  console.log("關鍵時刻 0~2 次", f(A.ko0 / A.g), " 5~8 次", f(A.ko5_8 / A.g), " 9 次以上", f(A.ko9 / A.g), " 平均關鍵程度", f(A.liSum / (A.pa || 1)));
  return bad;
}
if (!isMainThread) { const A = blank(); for (let i = workerData.a; i < workerData.b; i++) season(i + 1, A); parentPort.postMessage(A); }
else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const N = +process.argv[2] || 40, w = Math.min(3, cpus().length), t0 = Date.now(), add = (a, b) => { for (const k in b) if (Array.isArray(b[k])) add(a[k], b[k]); else a[k] += b[k]; return a; };
  const all = await Promise.all(Array.from({ length: w }, (_, i) => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { a: Math.floor(N * i / w), b: Math.floor(N * (i + 1) / w) } }).on("message", ok).on("error", no))));
  const A = all.reduce(add); console.log(`${A.n} 季、${A.g} 場、${A.pa} 打席,${((Date.now() - t0) / 1000).toFixed(1)} 秒`); process.exitCode = report(A) ? 1 : 0;
}
