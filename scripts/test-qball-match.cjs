// Q 版棒球比賽畫面檢查:用假的畫布和時鐘,讓真正的 qball-match.js 打完整場。
// 1. 換下一球、下一棒時不能有人突然消失、冒出來或跳位  2. 連線兩邊的比賽狀態必須完全一樣
// 執行:node scripts/test-qball-match.cjs
const fs = require("fs"), vm = require("vm"), path = require("path"), rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const N = +process.env.N || Math.max(4, Math.min(8, require("os").cpus().length - 2));
if (process.env.PART == null) {                                       // 分成幾份同時跑
  const cp = require("child_process"); let left = N, code = 0; for (let i = 0; i < N; i++) cp.execFile(process.execPath, [__filename], { env: { ...process.env, PART: i } }, (e, o, x) => { console.log(o.trim() + (x ? "\n" + x.slice(0, 800) : "")); if (e) code = 1; if (!--left) { console.log(code ? "有問題" : "✓ 比賽畫面檢查全部通過"); process.exitCode = code; } });
  return;
}
const PART = +process.env.PART;
function world(seed) {
  let clock = 1000; const g = new Proxy({}, { get: (o, k) => k in o ? o[k] : k === "measureText" ? () => ({ width: 40 }) : () => ({ addColorStop() {} }), set: (o, k, v) => (o[k] = v, true) });
  const el = () => { const t = { style: {}, classList: { toggle() {} }, addEventListener() {}, removeEventListener() {}, setAttribute() {}, append() {}, replaceChildren() {}, getContext: () => g, width: 960, height: 540 }; return t; };
  const sb = { document: { createElement: el, addEventListener() {}, removeEventListener() {}, querySelector: () => null, hidden: false }, performance: { now: () => clock }, localStorage: { getItem: () => "1", setItem() {} }, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, addEventListener() {}, removeEventListener() {}, setTimeout: f => { sb.end = f; }, console: { ...console, error: e => { throw e; } }, devicePixelRatio: 1 };
  sb.window = sb; vm.createContext(sb); vm.runInContext("(()=>{let s=" + seed + ";Math.random=()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}})()", sb); ["qball-art.js", "qball-players.js", "qball-looks.js", "qball-core.js", "qball-match.js"].forEach(f => vm.runInContext(rd(f), sb, { filename: f }));
  sb.figs = []; const made = {}, run = c => (made[c] || (made[c] = c.length < 90 ? new vm.Script(c) : { runInContext: s => vm.runInContext(c, s) })).runInContext(sb); run("QB.draw = (c, x, y, s, o) => { figs.push({ k: o.team + '#' + o.num, x, y, al: c.globalAlpha == null ? 1 : c.globalAlpha, helmet: o.hat === 'helmet' }); }; QB.face = () => {}; QB.ball = () => {}; QB.logo = () => {}; D = QM.dbg");
  return { sb, run, el, now: () => clock, tick(ms, quiet) { clock += ms; sb.figs.length = 0; const D = sb.DBG || (sb.DBG = run("D")); D.step(0, quiet); return sb.figs.map(f => ({ ...f })); }, S: () => (sb.DBG || run("D")).S(), M: () => (sb.DBG || run("D")).M() };
}
const atBat = a => Math.abs(a.x - 348) < 2 || Math.abs(a.x - 612) < 2;   // 打者站的地方(右打在左邊,左打在右邊)
const kinds = {}; let bad = 0, n = 0; const seen = {}, fail = (m, x) => { bad++; if ((seen[m] = (seen[m] || 0) + 1) <= 2) console.log("✗ " + m + " " + (x || "")); };
const mk = (w, t, nm) => w.run(`(() => { const s = QC.newSave("${nm}", ${t}, Date.now()); return QC.side(s); })()`);
function act(w, skill) {                                              // 假玩家
  const S = w.S(), q = S.cur; if (!q) return; const mine = w.M().half === S.me, r = w.rnd || (w.rnd = w.run("Math.random"));
  if (mine && w.rig && q.st === "ready" && !q.rig) { q.rig = 1; if (r() < .35) { const M = w.M(), i = M.sides[M.half].idx, z = k => (i + 9 - k) % 9; M.bases = [[null, z(2), z(3)], [z(1), z(2), null], [z(1), null, z(3)]][Math.floor(r() * 3)]; w.run("D.step(0)"); } }   // 多排幾次強迫取分、雙盜壘、一三壘有人的局面
  if (mine) { if (q.st === "ready" && !q.want && r() < .02) { w.run("D.steal()"); } if (q.st === "ready" && !q.btry) { q.btry = 1; if (r() < .12) w.run("D.bunt()"); } if (q.bunt && q.st === "fly") { S.cx = q.pt.x + (r() - .5) * .6; S.cy = q.pt.y + (r() - .5) * .6; if (r() < .001) w.run("D.bunt()"); return; } if (q.st === "fly" && !q.sw && !q.skip) { if (q.plan == null) q.plan = r() < .75 ? q.fly - 110 + (r() - .5) * skill : 1e9; const d = w.now() - S.off - q.t0; if (d >= q.plan) { S.cx = q.pt.x + (r() - .5) * .8; S.cy = q.pt.y + (r() - .5) * .8; w.run("D.swing(" + (r() < .4) + ")"); } } }
  else if (q.st === "ready" && !q.inTry && (q.inTry = 1) && w.M().bases[2] != null && w.M().o < 2 && r() < .5) { const z = w.M().inf; w.run("D.drawIn()"); if (w.M().inf !== z) kinds.趨前 = (kinds.趨前 || 0) + 1; }
  else if (q.st === "ready" && r() < .05 && w.M().bases.some(b => b != null)) { const k = w.S().pk.n; w.run("D.doPick(D.M().bases.findIndex(b => b != null))"); if (w.S().pk.n > k) kinds.牽制 = (kinds.牽制 || 0) + 1; }
  else if (S.auto) kinds.自動投球 = (kinds.自動投球 || 0) + (q.st === "wind" && !q.cnt ? (q.cnt = 1) : 0);
  else if (q.st === "ready" && r() < .08) { S.ax = (r() - .5) * 2; S.ay = (r() - .5) * 2; w.run("D.doPitch()"); }
}
const t0 = Date.now();
for (let g = 0; g < 24; g++) { if (g % N !== PART) continue;                                        // 對電腦:24 場
  const w = world(100 + g), lg = g % 5, me = g % 2; const my = mk(w, 0, "我"); w.sb.A = my; w.run(`{ const npc = QC.npcSide(${lg}, 3, Math.random); [...npc.bats, npc.sp, npc.rp].forEach(c => c.lv = 60); D0 = ${me} ? QC.newMatch(npc, A) : QC.newMatch(A, npc); QM.start({ canvas: null || document.createElement("canvas"), box: document.createElement("div"), w: 960, match: D0, me: ${me}, lg: ${lg}, onEnd: () => { ended = true; } }); ended = false }`); if (g % 4 === 1) w.S().auto = true; w.rig = g % 3 === 0;   // 有幾場用自動投球打完
  let prev = null, pst = "", pq = null, i = 0; while (w.S() && w.S().cur.st !== "over" && i++ < 60000) {
    act(w, 170); const f = w.tick(20), q = w.S().cur; if (q !== pq && pq && pq.st === "res" && q.st === "ready") {
      n++; const M = w.M(), O = M.sides[M.half], label = (pq.ev ? pq.r.kind : "") + (pq.going ? "+盜" + pq.going.join("") : "") + " 第" + g + "場"; kinds[pq.r.kind] = (kinds[pq.r.kind] || 0) + 1; ["wp", "d3"].forEach(z => { if (pq.r[z]) kinds[z] = (kinds[z] || 0) + 1; }); if (pq.sw && pq.sw.bunt) kinds.短打 = (kinds.短打 || 0) + 1; if (pq.going) { const z = "跑" + pq.going.join(""); kinds[z] = (kinds[z] || 0) + 1; } if (pq.r.steal) { const z = pq.r.steal.out < 0 ? "sb" : "cs"; kinds[z] = (kinds[z] || 0) + 1; }
      const run = f.filter(a => a.helmet), want = M.bases.filter(b => b != null).length; if (run.length !== want) fail("壘上人數和畫面不同", label + " " + run.length + "/" + want);
      if (!pq.play) { const vis = prev.filter(a => a.al > .1), bk = w.run("(c => { const p = QC.P(c); return p.num })")(pq.bc); f.forEach(a => { const b = vis.filter(z => z.k === a.k).sort((x, y) => Math.hypot(x.x - a.x, x.y - a.y) - Math.hypot(y.x - a.x, y.y - a.y))[0]; if (!b) { if (!atBat(a)) fail("有人突然冒出來", label + a.k); } else if (Math.hypot(b.x - a.x, b.y - a.y) > 9 && !atBat(a)) fail("有人跳位", label + " " + a.k + " " + Math.round(b.x) + "→" + Math.round(a.x)); }); vis.forEach(a => { if (!f.some(b => b.k === a.k) && !atBat(a) && !(pq.r.runs && a.y > 440)) fail("有人突然消失", label + a.k + JSON.stringify(a)); }); }
      else { const vis = prev.filter(a => a.al > .1 && a.helmet); if (vis.length !== want) fail("全景最後的跑者和下一球不同", label + vis.length + "/" + want + JSON.stringify(pq.play.moves)); M.bases.forEach((b, j) => { if (b == null) return; const p = w.run(`D.wide(...QC.BP[${j + 1}])`); if (!vis.some(a => Math.hypot(a.x - p.x, a.y - p.y) < 6)) fail("全景跑者沒有停在壘包上", label); }); }
    }
    prev = f; pq = q;
  }
  if (!w.S() || w.S().cur.st !== "over") fail("比賽沒有打完", g); const M = w.M(); if (!(M.sides[0].score !== M.sides[1].score || M.inn === 3)) fail("比分", g);
}
let nets = 0;
for (let g = 0; g < 12; g++) { if (g % N !== PART) continue;                                        // 連線:兩個世界互傳訊息,延遲 60~200 毫秒
  const a = world(500 + g), b = world(900 + g), q = [[], []], t = [0]; [a, b].forEach((w, i) => { w.sb.net = { send: m => q[1 - i].push([w.sent = Math.max((w.sent || 0) + 1, t[0] + 60 + (g * 37 + t[0]) % 140), JSON.stringify(m)]), onmessage: null }; w.sb.H = JSON.stringify([mk(a, g % 6, "主"), mk(b, (g * 2 + 1) % 6, "客")]); w.run(`{ const [h, v] = JSON.parse(H).map(QC.cleanSide); QM.start({ canvas: document.createElement("canvas"), box: document.createElement("div"), w: 960, match: QC.newMatch(v, h), me: ${1 - i}, net, onEnd() {} }); }`); });
  let i = 0; while (i++ < 90000 && (a.S().cur.st !== "over" || b.S().cur.st !== "over")) { t[0] += 20; [a, b].forEach((w, k) => { q[k].sort((x, y) => x[0] - y[0]); while (q[k].length && q[k][0][0] <= t[0]) w.sb.net.onmessage(JSON.parse(q[k].shift()[1])); act(w, 200); w.tick(20, i % 6);   /* 連線只比對結果,每六格畫一次就好 */ if (w.S().cur.st === "ready" && w.M().half !== w.S().me && w.M().sides[w.S().me].en < 40 && w.M().sides[w.S().me].pit === "sp" && w.run("QC.subPitcher(D.M(), D.S().me)")) { w.sb.net.send({ t: "sub" }); w.run("D.fresh()"); } }); }
  const sig = w => JSON.stringify(w.run("(m => [m.sides.map(s => [s.score, s.line, s.idx, s.pit, s.pn]), m.inn, m.half, m.box])(D.M())")); if (sig(a) !== sig(b)) fail("兩邊比賽結果不同", g + "\n" + sig(a).slice(0, 300) + "\n" + sig(b).slice(0, 300)); if (i >= 90000) fail("連線比賽卡住", g + a.S().cur.st + "/" + b.S().cur.st); nets++;
}
console.log(`第 ${PART + 1} 份:對電腦共 ${n} 次換球,連線 ${nets} 場,${((Date.now() - t0) / 1000).toFixed(1)} 秒`); console.log(Object.entries(kinds).map(([k, v]) => k + ":" + v).join(" ")); process.exitCode = bad ? 1 : 0;
