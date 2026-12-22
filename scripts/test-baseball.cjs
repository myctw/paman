// 小小棒球王的自動檢查:用假的時鐘和畫布把每種打擊結果 × 壘上跑者 × 盜壘 × 出局數全部跑一遍,
// 確認「上一球的畫面」不會殘留到下一位打者(人物閃一下又消失、突然跳位、狀態沒清掉)。
// 執行:node scripts/test-baseball.cjs [其他版本的 baseball.html]
const fs = require("fs"), vm = require("vm"), path = require("path");
const [part, parts] = (process.env.PART || "").split("/").map(Number), file = process.argv[2] || path.join(__dirname, "..", "baseball.html");
if (!parts) {                                                               // 分成幾份同時跑
  const cp = require("child_process"), N = Math.max(1, Math.min(4, require("os").cpus().length - 1)), T = Date.now(); let left = N, n = 0; const all = {};
  for (let i = 0; i < N; i++) cp.execFile(process.execPath, [__filename, file], { env: { ...process.env, PART: i + "/" + N }, maxBuffer: 1e9 }, (e, out, err) => {
    try { const r = JSON.parse(out); n += r.n; for (const k in r.fails) all[k] = (all[k] || []).concat(r.fails[k]); } catch (x) { all["程式出錯:" + String(err || e).slice(0, 600)] = [""]; }
    if (--left) return;
    console.log(`檢查 ${n} 種情境,${((Date.now() - T) / 1000).toFixed(1)} 秒`);
    const ks = Object.keys(all); ks.forEach(k => console.log(`✗ ${k}:${all[k].length} 種,例如 ${all[k].slice(0, 3).join("、")}`));
    console.log(ks.length ? "有問題" : "✓ 全部通過"); process.exitCode = ks.length ? 1 : 0;
  });
  return;
}
const src = [...fs.readFileSync(file, "utf8").matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join("\n");

// ---------- 假的瀏覽器環境 ----------
let clock = 1000, seed = 1;
const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const el = () => {
  const t = { style: {}, dataset: {}, hidden: false, textContent: "", offsetHeight: 78, offsetTop: 70, clientWidth: 375, width: 750, height: 1200, lastChild: {}, value: "",
    classList: { toggle() {}, add() {}, remove() {}, contains: () => false } };
  return new Proxy(t, { get: (o, k) => k in o ? o[k] : k === "getBoundingClientRect" ? () => ({ left: 0, top: 70, width: 375, height: 600, right: 375, bottom: 670 })
    : k === "querySelectorAll" ? () => [] : k === "querySelector" ? () => el() : k === "getContext" ? () => ctx : typeof k === "string" ? () => el() : undefined });
};
const ctx = new Proxy({ globalAlpha: 1 }, { get: (o, k) => k in o ? o[k] : k === "measureText" ? () => ({ width: 50 }) : k === "canvas" ? {} : () => ({ addColorStop() {} }), set: (o, k, v) => (o[k] = v, true) });
const els = {}, M = Object.create(Math); Object.getOwnPropertyNames(Math).forEach(k => { M[k] = Math[k]; }); M.random = rand;
const doc = { getElementById: id => els[id] || (els[id] = el()), createElement: el, querySelectorAll: () => [], querySelector: () => el(), addEventListener() {}, body: el(), documentElement: el(), head: el() };
const sb = { document: doc, performance: { now: () => clock }, Math: M, navigator: {}, location: { search: "", href: "http://x/", pathname: "/" }, history: { replaceState() {} }, addEventListener() {}, requestAnimationFrame() {},
  setTimeout() {}, clearTimeout() {}, setInterval() {}, clearInterval() {}, innerHeight: 812, scrollY: 0, devicePixelRatio: 2, console, URLSearchParams, URL, getSelection: () => null, matchMedia: () => ({ matches: false, addEventListener() {} }),
  I18N: { t: k => k, lang: "zh-Hant", add() {}, apply() {}, ready() {}, langs: [] }, PA: null, localStorage: { getItem: () => null, setItem() {} } };
sb.window = sb; sb.globalThis = sb;
vm.createContext(sb);
vm.runInContext(src, sb, { filename: "baseball.html" });
const run = c => vm.runInContext(c, sb);

// 記錄每一格畫了哪些小人(位置、球隊、透明度)
sb.figs = []; sb.ctxA = () => ctx.globalAlpha;
run(`const _ru = runnerU; runnerU = function (x, f, s, col, now, run, slide, dir, glove) { figs.push({ x, y: f, col, a: ctxA(), glove: !!glove }); if (full) _ru.apply(this, arguments); };`);
// 大量情境時不真的畫(只要人物位置),另外抽一部分完整畫一次,確認畫圖程式不會出錯
sb.full = false;
["drawFieldU", "drawFieldP", "wideBg", "fig", "drawBatter", "drawPitcherFar", "drawPickoff", "drawPitcherView", "label", "seg", "line", "ell", "circ", "ball"].forEach(k => run(`{ const o = ${k}; ${k} = function () { if (full) return o.apply(this, arguments); }; }`));

// ---------- 情境 ----------
const HITS = ["single", "double", "triple", "hr"], KINDS = ["strike", "ball", "walk", "hbp", "k", "foul", "ground", "fly", "pop", "error", ...HITS, "bunt", "buntErr", "bpop", "buntFoul", "buntK", "buntMiss"];
const play = k => {
  run(`G.pitch.done = true; G.cross = G.pitch.target; ${k.startsWith("b") && k !== "ball" ? `G.swing = { bunt: true, time: NOW(), x: 200, y: 300 };` : ["strike", "ball", "walk", "hbp"].includes(k) ? "" : `G.swing = { time: NOW(), x: 200, y: 300, e: .2, d: 0, dt: 0, power: 1 };`}`);
  if (k === "strike" || k === "k") return run(`outcome("strike", "swing")`);
  if (k === "ball" || k === "walk") return run(`outcome("ball", "look")`);
  if (k === "hbp") return run(`outcome("hbp")`);
  if (k === "foul") return run(`startHit("foul", 1.6); outcome("foul")`);
  if (["ground", "fly", "pop"].includes(k)) return run(`startHit("${k}", .3); outcome("out", "${k}")`);
  if (k === "error") return run(`startHit("ground", .3, true); outcome("error")`);
  if (k === "bunt") return run(`{ const go = buntAdvance(); startHit("bunt", .3, false, go); outcome("bunt", go); }`);
  if (k === "buntErr") return run(`startHit("bunt", .3, true); outcome("error")`);
  if (k === "bpop") return run(`startHit("bpop", .3); outcome("out", "buntPop")`);
  if (k === "buntFoul" || k === "buntK") return run(`startHit("foul", 1.6); outcome("foul", "buntFoul")`);
  if (k === "buntMiss") return run(`outcome("strike", "bunt")`);
  return run(`startHit("${k}", .3); outcome("${k}")`);
};
const frame = () => { sb.figs.length = 0; ctx.globalAlpha = 1; run(`update(NOW()); draw(NOW())`); return sb.figs.map(f => ({ ...f })); };
const G = () => run("G");
// 換下一棒前後本來就會變的欄位;其他欄位在轉播播完時就必須已經是乾淨的
const MAY_CHANGE = new Set(["state", "res", "replay", "nextBatter", "order", "picks", "ump", "brawlPending", "hbpRun", "batAt", "hudAt", "cpuLead", "bases", "b", "s", "o", "top", "inning", "halfRuns", "bannerUntil", "autoAt", "score"]);
const snap = () => { const g = G(), r = {}; for (const k in g) if (!MAY_CHANGE.has(k)) { const v = g[k]; r[k] = v && typeof v === "object" ? "obj" : v ? String(v) : ""; } return r; };
const match = (a, b, tol) => { const left = b.slice(), miss = []; a.forEach(f => { let bi = -1, bd = tol; left.forEach((q, i) => { const d = Math.hypot(q.x - f.x, q.y - f.y); if (q.col === f.col && d <= bd) { bd = d; bi = i; } }); if (bi < 0) miss.push(f); else left.splice(bi, 1); }); return { miss, extra: left }; };

const fails = {}; let n = 0, total = 0;
const fail = (what, id) => { const l = fails[what] = fails[what] || []; if (l[l.length - 1] !== id) l.push(id); };
// 打擊:你打擊;投球:電腦打擊;連線:對方打擊,把真的同步訊息套到投手這一端
for (const side of ["打擊", "投球", "連線"]) for (const level of ["easy", "mlb"]) for (const kind of KINDS) for (let b = 0; b < 8; b++) for (let st = 0; st < 8; st++) for (let o = 0; o < 3; o++) {
  if (st & ~b) continue;                                                    // 沒有跑者的壘包不能盜
  if (level === "mlb" && !["strike", "ball", "walk", "hbp", "k", "foul", "buntMiss", "fly"].includes(kind)) continue;
  if (level === "mlb" && side !== "打擊") continue;
  if (++total % parts !== part) continue;
  n++; seed = total * 7919; sb.full = total % 97 === 0;
  const bat = side === "打擊", id = `${side}/${level}/${kind} 壘${[0, 1, 2].map(i => b >> i & 1).join("")} 盜${[0, 1, 2].map(i => st >> i & 1).join("")} ${o}出局`;
  const start = me => { run(`level = "${level}"; G = null; newGame(); G.top = ${me ? "" : "!"}G.youAway; if (${side === "連線"}) G.net = { conn: { send: m => { if (m.t === "sync") msg = JSON.stringify(m); } } }; $("banner").hidden = true; G.state = "ready"; G.batAt = 1e15; G.bases = [${[0, 1, 2].map(i => b >> i & 1)}]; G.stealReq = G.cpuLead = [${[0, 1, 2].filter(i => st >> i & 1)}]; G.o = ${o};
    G.b = ${kind === "walk" ? 3 : 0}; G.s = ${["k", "buntK"].includes(kind) ? 2 : 0}; G.bunt = ${/^b(unt|pop)/.test(kind)};`);
  for (let i = 0; i < 3; i++) { clock += 40; frame(); }
  run(`startWindup({ type: 0, target: { x: 0, y: 0 } }, 100); G.windEnd = NOW(); launch(NOW())`); };
  let sync = null;
  if (side === "連線") { start(true); sb.msg = null; play(kind); sync = sb.msg; if (!sync) { fail("沒有送出同步訊息", id); continue; } }
  start(bat);
  const arr = run("G.pitch.travel"); let prev = null;
  for (let t = 0; t < arr; t += 80) { clock += 80; run(`G.state = "result"; G.res = { until: 1e15, t0: 1e15, txt: "" }`); prev = frame(); }   // 球飛行中:只看畫面,不讓遊戲自己判定
  run(`G.state = "pitch"; G.res = null`);
  if (sync) { sb.msg = sync; run("applySync(JSON.parse(msg))"); } else play(kind);
  const wasDone = G().nextBatter, end = G().replay ? G().replay.end : 0;
  let afterTV = null, last = null, lastA = null, guard = 0;
  while (G().state === "result" && guard++ < 400) {
    clock += 40; const f = frame();
    if (G().state !== "result") {                                           // 剛換到下一球
      const over = G().state !== "ready", s2 = snap();
      const now = f, clean = last.filter(q => q.a > .15);
      if (!over) {
        // 1. 人物不能突然消失或冒出來(保送、觸身球時打者直接站上一壘,允許多一人)
        const forced = kind === "walk" || kind === "hbp";
        const m = match(clean, now, 26);
        if (m.miss.length) fail("換下一球時有人突然消失或跳位", id);
        if (m.extra.length > (forced ? 1 : 0)) fail("換下一球時有人突然冒出來", id);
        if (bat && now.filter(q => !q.glove).length !== G().bases.filter(Boolean).length) fail("壘上人數和畫面不一樣", id);
        if (bat && now.filter(q => q.glove).length !== 7) fail("守備員人數不對", id);
      }
      if (afterTV) { for (const k in s2) if ((lastA[k] || "") !== (s2[k] || "")) fail(`轉播播完後沒清掉的狀態:G.${k}`, id); }
      break;
    }
    if (end && run("NOW()") >= end) {                                        // 2. 轉播播完到下一棒之間,畫面要完全不動
      lastA = snap(); const col = f.filter(q => q.a > .15);
      if (afterTV) { const m = match(col, afterTV, 3); if (m.miss.length || m.extra.length) fail("轉播播完後有人還在動或閃現", id); }
      afterTV = col;
      if (G().o >= 3 && f.some(q => q.col === run("YOU"))) fail("三出局後壘上還有跑者", id);
    }
    last = f;
  }
  if (guard >= 400) fail("卡住沒有進到下一球", id);
}
process.stdout.write(JSON.stringify({ n, fails }));
