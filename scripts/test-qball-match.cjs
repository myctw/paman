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
  sb.QS = { snd() {}, heat() {}, hush() {}, music(k) { sb.want = k; } };
  sb.window = sb; vm.createContext(sb); vm.runInContext("(()=>{let s=" + seed + ";Math.random=()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}})()", sb); ["qball-art.js", "qball-players.js", "qball-looks.js", "qball-core.js", "qball-match.js"].forEach(f => vm.runInContext(rd(f), sb, { filename: f }));
  sb.figs = []; const made = {}, run = c => (made[c] || (made[c] = c.length < 90 ? new vm.Script(c) : { runInContext: s => vm.runInContext(c, s) })).runInContext(sb); run("QB.draw = (c, x, y, s, o) => { figs.push({ k: o.team + '#' + o.num, x, y, al: c.globalAlpha == null ? 1 : c.globalAlpha, helmet: o.hat === 'helmet' }); }; QB.face = () => {}; QB.ball = () => {}; QB.logo = () => {}; D = QM.dbg");
  return { sb, run, el, now: () => clock, tick(ms, quiet) { clock += ms; sb.figs.length = 0; const D = sb.DBG || (sb.DBG = run("D")); D.step(0, quiet); return sb.figs.map(f => ({ ...f })); }, S: () => (sb.DBG || run("D")).S(), M: () => (sb.DBG || run("D")).M() };
}
const atBat = a => { const d = Math.abs(a.x - 480); return Math.abs(a.y - 498) < 2 && d > 156 && d < 215; };   // 打者站的地方(右打在左邊,左打在右邊)
const kinds = {}; let bad = 0, n = 0; const seen = {}, fail = (m, x) => { bad++; if ((seen[m] = (seen[m] || 0) + 1) <= 2) console.log("✗ " + m + " " + (x || "")); };
const mk = (w, t, nm) => w.run(`(() => { const s = QC.newSave("${nm}", ${t}, Date.now()); return QC.side(s); })()`);
// ABS 挑戰:改判後的球數、出局數、壘包要跟「一開始就判對」完全一樣;維持原判要跟判決後一樣,而且扣一次
function watch(w, q) {
  const a = q.abs, M = w.M(), sig = m => JSON.stringify([m.b, m.s, m.o, m.inn, m.half, m.bases, m.over, m.box, m.sides.map(d => [d.score, d.idx, d.line, d.en, d.pn])]); if (!q.w) { q.w = { left: M.sides[a.sd].abs }; w.sb.Z = a; q.w.want = w.run("(() => { const m = JSON.parse(JSON.stringify(D.M())); if (Z.ok) QC.apply(m, Z.ev); else QC.back(m, Z.after); return m; })()"); kinds[a.ok ? "改判" : "維持"] = (kinds[a.ok ? "改判" : "維持"] || 0) + 1; if (a.last) kinds.改變打席 = (kinds.改變打席 || 0) + 1; if (!a.ok !== (a.z <= 0) === (a.was === "strike")) fail("改判和落點不合", a.was + a.z); }
  if (a.done && !q.w.end) { q.w.end = 1; if (M.sides[a.sd].abs !== q.w.left - (a.ok ? 0 : 1)) fail("挑戰次數"); if (!(a.ok && a.last) && sig(M) !== sig(q.w.want)) fail("挑戰後的比賽狀態不對", (a.ok ? "改判" : "維持") + sig(M).slice(0, 90) + sig(q.w.want).slice(0, 90)); if (a.ok && a.last) w.after = { q, want: sig(q.w.want), sig }; }
}
function act(w, skill) {                                              // 假玩家
  const S = w.S(), q = S.cur; if (!q) return; if (S.co && !w.run("D.act()")) return; if (S.last && !q.absTry && (q.st === "res" || q.st === "ready") && (w.rnd || (w.rnd = w.run("Math.random")))() < .02 && (q.absTry = 1) && w.run("D.canAbs(D.S().me)") && (w.run("QC.wrong(D.S().last.q.pt, D.S().last.ev)") || w.rnd() < .12)) { w.run("D.challenge(D.S().me)"); return; }
  if (q.st === "ready" && !q.sgOk) { q.sgOk = 1; const M = w.M(), z = M.sides[M.half].team === 2 && (M.bases[1] != null || M.bases[2] != null); if (z) kinds.雷鳴應援 = (kinds.雷鳴應援 || 0) + 1; if ((w.sb.want === "thunder") !== z) fail("雷鳴隊二、三壘有人才放應援曲", w.sb.want); const hk = M.inn + "-" + M.half, a = w.S().song, ls = w.songs = w.sgS === w.S() ? w.songs : []; w.sgS = w.S(); if (!z && w.sb.want !== a) fail("要放這半局的歌", w.sb.want); if (!ls.length || ls.at(-1)[0] !== hk) { ls.push([hk, a]); if (a !== "match") { kinds["歌" + a] = (kinds["歌" + a] || 0) + 1; const p = ls.at(-2); if (p && p[1] === a) fail("連續兩個半局同一首", a); } else if (M.inn < w.run("QC.INN")) fail("緊張的歌只在最後一局", hk); } else if (ls.at(-1)[1] !== a) fail("半局中間不能換歌", hk); }
  if (q.st === "abs") { watch(w, q); return; } const mine = w.M().half === S.me, r = w.rnd || (w.rnd = w.run("Math.random"));
  if (mine && w.rig && q.st === "ready" && !q.rig) { q.rig = 1; if (r() < .35) { const M = w.M(), i = M.sides[M.half].idx, z = k => (i + 9 - k) % 9; M.bases = [[null, z(2), z(3)], [z(1), z(2), null], [z(1), null, z(3)]][Math.floor(r() * 3)]; w.run("D.step(0)"); } }
  if (q.st === "ready" && !q.hbTry) { q.hbTry = 1; if (S.net || S.co || w.co ? false : r() < .02) { w.M().hb = 1 + Math.floor(r() * 2); q.rigHb = 1; } }   // 偶爾排一次連續觸身球
  if (q.rigHb && q.pt && q.st === "wind" && !q.sw) { q.pt.x = q.L ? 1.9 : -1.9; q.pt.y = .2; q.pt.hb = 1; q.skip = 1; q.bunt = false; }
  if (q.st === "brawl" && !q.bw) { q.bw = 1; kinds.衝突 = (kinds.衝突 || 0) + 1; } if (q.hb === 2 && !q.b2) { q.b2 = 1; kinds.摔棒 = (kinds.摔棒 || 0) + 1; }   // 多排幾次強迫取分、雙盜壘、一三壘有人的局面
  if (mine) { if (q.st === "ready" && !q.want && r() < .02) { w.run("D.steal()"); } if (q.st === "ready" && !q.btry) { q.btry = 1; if (r() < .12) w.run("D.bunt()"); } if (q.bunt && q.st === "fly") { S.cx = q.pt.x + (r() - .5) * .6; S.cy = q.pt.y + (r() - .5) * .6; if (r() < .001) w.run("D.bunt()"); return; } if (q.st === "fly" && !q.sw && !q.skip) { if (q.plan == null) q.plan = r() < .75 ? q.fly - 110 + (r() - .5) * skill : 1e9; const d = w.now() - S.off - q.t0; if (d >= q.plan) { S.cx = q.pt.x + (r() - .5) * .8; S.cy = q.pt.y + (r() - .5) * .8; w.run("D.swing(" + (r() < .4) + ")"); } } }
  else if (q.st === "ready" && !q.inTry && (q.inTry = 1) && w.M().bases[2] != null && w.M().o < 2 && r() < .5) { const z = w.M().inf; w.run("D.drawIn()"); if (w.M().inf !== z) kinds.趨前 = (kinds.趨前 || 0) + 1; }
  else if (q.st === "ready" && r() < .05 && w.M().bases.some(b => b != null)) { const k = w.S().pk.n; w.run("D.doPick(D.M().bases.findIndex(b => b != null))"); if (w.S().pk.n > k) kinds.牽制 = (kinds.牽制 || 0) + 1; }
  else if (S.auto) kinds.自動投球 = (kinds.自動投球 || 0) + (q.st === "wind" && !q.cnt ? (q.cnt = 1) : 0);
  else if (q.st === "ready" && r() < .08) { S.ax = (r() - .5) * 2; S.ay = (r() - .5) * 2; w.run("D.doPitch()"); }
}
const speed = q => { if (q.spOk) return; q.spOk = 1; kinds.球速 = (kinds.球速 || 0) + 1; if (Math.abs(q.fly * q.pt.km - 120000) > 1) fail("球的動畫速度跟顯示的球速不合", q.pt.km + " km/h " + q.fly.toFixed(0) + " 毫秒"); };   // 不分聯盟、投打、連線,同樣的時速飛行時間要一樣
const easy = w => { const S = w.S(), q = S.cur, mine = q.sd === S.me; if (!q.sw || q.ezOk) return; q.ezOk = 1; const z = q.sw.ez || 1, want = mine && !S.net ? [1.2, 1.1, 1, 1, 1][S.lg] : 1; if (z !== want) fail("打擊放寬只給玩家、只在低聯盟", [z, want, S.lg, mine, !!S.net].join()); };
const t0 = Date.now();
for (let g = 0; g < 24; g++) { if (g % N !== PART) continue;                                        // 對電腦:24 場
  const w = world(100 + g), lg = g % 5, me = g % 2; const my = mk(w, 0, "我"); w.sb.A = my; w.run(`{ const npc = QC.npcSide(${lg}, 3, Math.random); [...npc.bats, npc.sp, npc.rp].forEach(c => c.lv = 60); D0 = ${me} ? QC.newMatch(npc, A) : QC.newMatch(A, npc); QM.start({ canvas: null || document.createElement("canvas"), box: document.createElement("div"), w: 960, match: D0, me: ${me}, lg: ${lg}, onEnd: () => { ended = true; } }); ended = false }`); if (g % 4 === 1) w.S().auto = true; w.rig = g % 3 === 0;   // 有幾場用自動投球打完
  let prev = null, pst = "", pq = null, i = 0; while (w.S() && w.S().cur.st !== "over" && i++ < 60000) {
    act(w, 170); if (w.S().cur.pt) speed(w.S().cur); easy(w); const f = w.S().cur.st === "abs" ? w.tick(20, i % 8) : w.tick(20), q = w.S().cur; if (w.after && q.st !== "abs") { if (q.r) { if (w.after.sig(w.M()) !== w.after.want) fail("改判後的打席結果不對"); w.after = null; } } if (q !== pq && pq && pq.st === "res" && q.st === "ready") {
      n++; const M = w.M(), O = M.sides[M.half], label = (pq.ev ? pq.r.kind : "") + (pq.going ? "+盜" + pq.going.join("") : "") + " 第" + g + "場"; kinds[pq.r.kind] = (kinds[pq.r.kind] || 0) + 1; ["wp", "d3"].forEach(z => { if (pq.r[z]) kinds[z] = (kinds[z] || 0) + 1; }); if (pq.sw && pq.sw.bunt) kinds.短打 = (kinds.短打 || 0) + 1; if (pq.going) { const z = "跑" + pq.going.join(""); kinds[z] = (kinds[z] || 0) + 1; } if (pq.r.steal) { const z = pq.r.steal.out < 0 ? "sb" : "cs"; kinds[z] = (kinds[z] || 0) + 1; }
      // 觸身球要跟畫面一致:沒判觸身球就不能打到人(打者會閃開),判了就一定有碰到
      if (pq.pt && !pq.sw && !pq.play && pq.r.kind !== "pick") { const L = pq.L, h = w.run("QC.bodyHit")(pq.pt.x, pq.pt.y, L), man = prev.find(a => atBat(a)), out = man ? Math.abs(man.x - 480) - 158 : null; if (pq.r.kind === "hbp") { kinds.觸身 = (kinds.觸身 || 0) + 1; if (h <= 0) fail("沒碰到人卻判觸身球", label + h.toFixed(1)); } else if (h > 0) { kinds.閃開 = (kinds.閃開 || 0) + 1; if (out != null && out < h) fail("球打到人卻沒判觸身球", label + h.toFixed(1) + "/" + out); } }
      // 好壞球要跟畫面一致:球停的位置(畫出來半徑 11)有沒有壓到九宮格
      if (pq.ev && pq.ev.look) { const [bx, by] = w.run("D.ballAt")(pq, pq.fly * 1.3), W = 960, off = Math.hypot(Math.max(0, Math.abs(bx - W / 2) - 60), Math.max(0, Math.abs(by - 350) - 70)), k = pq.ev.k; if (k === "strike" ? off > 10.01 : off <= 10 - .01) { kinds.主審看錯 = (kinds.主審看錯 || 0) + 1; if (off > 20.01 || off === 0 && Math.min(60 - Math.abs(bx - W / 2), 70 - Math.abs(by - 350)) > .01) fail("主審錯得離譜", label + k + " 離格線 " + off.toFixed(1)); } kinds.沒揮棒 = (kinds.沒揮棒 || 0) + 1; if (k === "strike" && pq.res.a !== "好球" || k === "ball" && pq.res.a !== "壞球" && pq.r.kind === "ball") if (pq.r.kind === "strike" || pq.r.kind === "ball") fail("判決文字不對", label + pq.res.a); }
      else if (pq.r.kind === "strike" && !/落空/.test(pq.res.a)) fail("揮棒落空沒有寫清楚", label + pq.res.a);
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
  let i = 0; while (i++ < 90000 && (a.S().cur.st !== "over" || b.S().cur.st !== "over")) { t[0] += 20; [a, b].forEach((w, k) => { q[k].sort((x, y) => x[0] - y[0]); while (q[k].length && q[k][0][0] <= t[0]) w.sb.net.onmessage(JSON.parse(q[k].shift()[1])); act(w, 200); if (w.S().cur.pt) speed(w.S().cur); easy(w); w.tick(20, i % 6);   /* 連線只比對結果,每六格畫一次就好 */ if (w.S().cur.st === "ready" && w.M().half !== w.S().me && w.M().sides[w.S().me].en < 40 && w.M().sides[w.S().me].pit === "sp" ) w.run("D.sub()"); }); }
  const sig = w => JSON.stringify(w.run("(m => [m.sides.map(s => [s.score, s.line, s.idx, s.pit, s.pn, s.abs]), m.inn, m.half, m.box])(D.M())")); if (sig(a) !== sig(b)) fail("兩邊比賽結果不同", g + "\n" + sig(a).slice(0, 300) + "\n" + sig(b).slice(0, 300)); if (i >= 90000) fail("連線比賽卡住", g + a.S().cur.st + "/" + b.S().cur.st); nets++;
}
// 搭檔賽:兩個世界同一隊、輪流一個人次。每四場有一場中途斷線,兩邊都要能自己打完
let cos = 0, cut = 0; const who = [0, 0];
for (let g = 0; g < 16; g++) { if (g % N !== PART) continue;
  const a = world(2500 + g), b = world(2900 + g), q = [[], []], W = [a, b], me = g % 2, lg = g % 5, off = g % 4 === 3 ? 60000 + g * 9000 : 1e12; let T = 0, down = false; a.sb.H = JSON.stringify([mk(a, g % 6, "主"), mk(b, (g * 2 + 1) % 6, "客")]);
  const d = a.run(`(() => { const [h, v0] = JSON.parse(H).map(QC.cleanSide), v = ${g % 5 === 1} ? { ...h, bats: h.bats.map((c, i, l) => l[(i + 4) % 9]) } : v0; /* 兩人用同一批人、只差棒次:避不開重複,也要能打完 */ return JSON.stringify({ team: QC.coTeam(h, v, Math.random), npc: QC.npcSide(${lg}, 5, Math.random) }); })()`);
  W.forEach((w, i) => { w.co = 1; w.sb.d = d; w.sb.net = { send: m => { if (!down) q[1 - i].push([w.sent = Math.max((w.sent || 0) + .01, T + 40 + (g * 37 + T) % 160), JSON.stringify(m)]); }, onmessage: null, close() {} }; w.run(`{ const x = JSON.parse(d), t = QC.cleanCo(x.team), n = QC.cleanCo(x.npc); QM.start({ canvas: document.createElement("canvas"), box: document.createElement("div"), w: 960, lg: ${lg}, match: ${me} ? QC.newMatch(n, t) : QC.newMatch(t, n), me: ${me}, co: { net, seat: ${i}, name: "友" }, onEnd() {} }); }`); });
  const over = w => w.S().cur.st === "over", sig = w => JSON.stringify(w.run("(m => [m.sides.map(s => [s.score, s.line, s.idx, s.pit, s.pn, s.abs, s.pa, s.en]), m.inn, m.half, m.o, m.bases, m.box])(D.M())")); let i = 0, last = null;
  while (i++ < 90000 && !(over(a) && over(b))) { T += 20; if (T > off && !down) { down = true; q[0].length = q[1].length = 0; W.forEach(w => w.run("QM.lost()")); cut++; }
    W.forEach((w, k) => { while (q[k].length && q[k][0][0] <= T) w.sb.net.onmessage(JSON.parse(q[k].shift()[1])); act(w, 170); if (w.S().cur.pt) speed(w.S().cur); w.tick(20, i % 6); });
    if (!down) { const x = [a, b].map(w => w.run("D.act()") && ["ready", "fly"].includes(w.S().cur.st)); if (x[0] && x[1]) fail("兩個人同時在操作", g); const z = a.S().cur; if (z.r && z !== last) { last = z; who[a.S().turn]++; } } }
  if (i >= 90000) fail("搭檔賽卡住", g + JSON.stringify(W.map(w => [w.S().cur.st, w.S().cur.hold, w.run("D.act()"), w.S().inbox[0]]))); else if (!down && sig(a) !== sig(b)) fail("搭檔賽兩邊結果不同", g + "\n" + sig(a).slice(0, 400) + "\n" + sig(b).slice(0, 400)); cos++;
}
kinds.搭檔賽 = cos; kinds.搭檔斷線 = cut; kinds.輪到房主 = who[0]; kinds.輪到隊友 = who[1];
// 接著打:隨時關掉,用最後存的進度重開,要能打完;球一有結果就存,存的要跟動畫演完之後的一樣
let rsn = 0, same = 0; for (let g = 0; g < 8; g++) { if (g % N !== PART) continue; const w = world(3300 + g), r = w.run("Math.random"), me = g % 2; w.sb.A = mk(w, g % 6, "我"); w.sb.put = s => { w.saved = s; }; const pack = m => w.run("(m => JSON.stringify(QC.packMatch(m)))")(m);
  w.run(`GO = (m, pk) => QM.start({ canvas: document.createElement("canvas"), box: document.createElement("div"), w: 960, lg: ${g % 5}, me: ${me}, match: m, pk, onSave: (m, pk) => put(JSON.stringify({ m: QC.packMatch(m), pk })), onEnd() {} }); { const n = QC.npcSide(${g % 5}, 5, Math.random); GO(${me} ? QC.newMatch(n, A) : QC.newMatch(A, n)); }`);
  let i = 0, wait = null; while (i++ < 60000 && w.S().cur.st !== "over") { act(w, 170); const q0 = w.S().cur; w.tick(20, i % 8); const q = w.S().cur; if (q.ev && !q.kept) { q.kept = 1; wait = { q, m: JSON.stringify(JSON.parse(w.saved).m) }; } if (wait && wait.q === q && q.r && !q.chk) { q.chk = 1; same++; if (pack(w.M()) !== wait.m) fail("動畫前存的進度跟演完不同", g + "\n" + wait.m.slice(-900) + "\n" + pack(w.M()).slice(-900)); }
    if (r() < .0012 && w.saved && !JSON.parse(w.saved).m.over) { w.sb.d = w.saved; const b = w.saved; w.run("{ const x = JSON.parse(d); GO(QC.loadMatch(x.m), x.pk); }"); rsn++; if (pack(w.M()) !== JSON.stringify(JSON.parse(b).m)) fail("接著打的進度不同", g); if (!w.run("(m => m.sides.every(s => s.all.length === 11 && s.all[0] === s.bats[0]))")(w.M())) fail("名單沒有接回來"); } }
  if (i >= 60000) fail("接著打卡住", g + w.S().cur.st); }
kinds.接著打 = rsn; kinds.先存比對 = same;
// 打擊練習:一直投、不會出局或換局,統計要跟每一球的結果相同,中途可以換聯盟和球種;不寫任何成績
if (PART < 4) {
  const w = world(1300 + PART), r = w.run("Math.random"); w.sb.A = mk(w, PART, "練"); w.run(`{ const m = QC.newMatch(A, QC.npcSide(1, 5, Math.random)); m.sides[0].idx = ${PART * 2}; QM.start({ canvas: document.createElement("canvas"), box: document.createElement("div"), w: 960, match: m, me: 0, lg: 1, bp: 1 }); }`);
  const S = w.S(), my = { n: 0, h: 0, hr: 0 }, ty = new Set(), HR = w.run("QC.HITS"); let balls = 0, pq = null, plan = null, i = 0;
  while (balls < 260 && i++ < 90000) {
    const q = S.cur, M = w.M(); if (q !== pq) { pq = q; plan = null; if (balls === 100) w.run("D.bpSet({ type: 'CB' })"); if (balls === 180) { w.run("D.bpSet({ lg: 4, type: 'RND' })"); pq = S.cur; } }
    if (M.half !== 0 || M.o || M.b || M.s || M.inn !== 1 || M.sides[0].idx !== PART * 2 || M.bases.some(b => b != null)) fail("打擊練習的比賽狀態跑掉", JSON.stringify([M.half, M.o, M.b, M.s, M.sides[0].idx]));
    if (q.st === "fly" && !q.sw) { if (plan == null) plan = r() < .8 ? q.fly - 110 + (r() - .5) * 120 : 1e9; if (w.now() - S.off - q.t0 >= plan) { S.cx = q.pt.x + (r() - .5) * .7; S.cy = q.pt.y + (r() - .5) * .7; w.run(`D.swing(${r() < .3 ? 1 : 0})`); } }
    w.tick(20, i % 8); const z = S.cur; if (z.ev && !z.seen) { z.seen = 1; balls++; ty.add(z.pt.type); if (balls > 102 && balls < 178 && z.pt.type !== "CB") fail("練習的球種不對", z.pt.type); speed(z); easy(w); if (z.pt.hb) fail("練習投到人"); if (z.sw) { my.n++; if (z.ev.k === "play" && HR[z.ev.play.kind]) my.h++; if (z.ev.k === "play" && z.ev.play.kind === "hr") my.hr++; if (!S.bp.fb.s) fail("練習沒有回饋"); } if (["n", "h", "hr"].some(k => my[k] !== S.bp[k])) fail("練習統計不對", JSON.stringify([my, S.bp])); }
  }
  if (balls < 260) fail("打擊練習卡住", balls + S.cur.st); if (ty.size < 6) fail("隨機沒有投出六種球", [...ty].join()); if (S.lg !== 4 || w.M().sides[1].npc !== 4) fail("練習換聯盟沒有生效"); if (Object.keys(w.M().box[0]).length) fail("練習寫進成績"); w.run("D.bpClear()"); if (S.bp.n || S.bp.fb) fail("重置沒有清掉"); if (!my.h) fail("練習都打不到"); kinds.練習球 = balls; kinds.練習揮棒 = my.n; kinds.練習安打 = my.h; kinds.練習全壘打 = my.hr;
}
// 全壘打大賽:剛好十個出局就結束,支數和出局數要跟每一球的結果一樣,不能短打,不寫成績
if (PART < 4) {
  const w = world(4400 + PART), r = w.run("Math.random"); w.sb.A = mk(w, PART, "大"); w.sb.end = o => { w.o = o; }; w.run(`{ const m = QC.newMatch(A, QC.npcSide(2, 5, Math.random)); [...m.sides[0].bats].forEach(c => { c.l = 40; c.s = 3; }); m.sides[0].idx = 3; QM.start({ canvas: document.createElement("canvas"), box: document.createElement("div"), w: 960, match: m, me: 0, lg: 2, bp: 1, derby: 1, onEnd: o => end(o) }); }`);
  w.sb.setTimeout = f => { f(); return 0; }; const S = w.S(), my = { hr: 0, out: 0, far: 0 }; let i = 0, plan = null, pq = null; while (S.cur.st !== "over" && i++ < 90000) { const q = S.cur; if (q !== pq) { pq = q; plan = null; w.run("D.bunt()"); if (q.bunt) fail("大賽不能短打"); }
    if (q.st === "fly" && !q.sw) { if (plan == null) plan = r() < .9 ? q.fly - 110 + (r() - .5) * 80 : 1e9; if (w.now() - S.off - q.t0 >= plan) { S.cx = q.pt.x + (r() - .5) * .4; S.cy = q.pt.y + (r() - .5) * .4; w.run("D.swing(0)"); if (!q.sw.dy || q.sw.ez !== w.run("QC.DERBY.ez")) fail("大賽的手感沒有套用"); } }
    w.tick(20, i % 8); const z = S.cur; if (z.ev && !z.seen && z.st !== "over") { z.seen = 1; speed(z); if (z.ev.k === "play" && z.ev.play.kind === "hr") { my.hr++; my.far = Math.max(my.far, z.ev.play.dist); } else if (z.sw || z.ev.k === "strike") my.out++; if (["hr", "out", "far"].some(k => my[k] !== S.bp[k])) fail("大賽統計不對", JSON.stringify([my, S.bp])); } }
  if (my.out !== 10 || S.cur.st !== "over") fail("大賽沒有在十個出局結束", JSON.stringify(my)); if (Object.keys(w.M().box[0]).length) fail("大賽寫進成績"); kinds.大賽全壘打 = my.hr; kinds.大賽結束 = w.o ? 1 : 0;
}
console.log(`第 ${PART + 1} 份:對電腦共 ${n} 次換球,連線 ${nets} 場,${((Date.now() - t0) / 1000).toFixed(1)} 秒`); console.log(Object.entries(kinds).map(([k, v]) => k + ":" + v).join(" ")); process.exitCode = bad ? 1 : 0;
