// 聲音:全部是真實錄音或取樣樂器(來源見 README)。每一組有自己的音量,0~100
export const GROUPS = [
  ["比賽", "g1", [["bat", "擊球聲", "木棒打到球"], ["mitt", "接球聲", "投球進捕手手套"], ["glove", "野手接球", "接殺、傳球到壘"]]],
  ["觀眾", "g2", [["bed", "平常人聲", "一直有的現場聲"], ["cheer", "歡呼和掌聲", "得分、好守備"], ["groan", "驚呼和嘆息", "高飛球、失分"], ["whistle", "口哨聲", "偶爾一聲"]]],
  ["音樂", "g3", [["rally", "應援曲", "你進攻的關鍵時刻、全場應援"], ["drum", "鼓聲", "全場應援時你打的鼓"], ["tense", "防守音樂", "你防守的關鍵時刻"], ["jingle", "提示音樂", "關鍵時刻、得分、輸贏"]]]];
export const CATCH = [["b", "厚實"], ["a", "清脆"], ["c", "短促"], ["d", "柔和"]];
const DEF = { all: 80, g1: 100, g2: 100, g3: 100, bat: 90, mitt: 80, glove: 60, bed: 35, cheer: 65, groan: 60, whistle: 20, rally: 50, drum: 80, tense: 45, jingle: 55 };
export const PRESETS = { "預設": DEF, "像在現場": { ...DEF, bat: 100, mitt: 90, glove: 75, bed: 60, cheer: 85, groan: 75, whistle: 30, rally: 35, drum: 80, tense: 0, jingle: 0 }, "只聽球聲": { ...DEF, bat: 100, mitt: 95, glove: 80, bed: 0, cheer: 0, groan: 0, whistle: 0, rally: 0, drum: 0, tense: 0, jingle: 0 } };
const FILE = { bat: ["bat1", "bat2", "bat3", "bat4"], tap: ["tap1", "tap2"], whistle: ["whistle1", "whistle2"], bed: ["bed"], cheer: ["cheer"], clap: ["clap"], groan: ["groan"], rise: ["rise"], rally: ["rally"], fever: ["fever"], chant1: ["chant1"], chant2: ["chant2"], chant3: ["chant3"], drum: ["drum1", "drum2", "drum3"], tense: ["tense"], key: ["key"], score: ["score"], bad: ["bad"], win: ["win"] };
const MITT = { a: 4, b: 3, c: 2, d: 3 }, files = k => k === "mitt" || k === "glove" ? Array.from({ length: MITT[style] }, (_, i) => `mitt-${style}${i + 1}`) : FILE[k], ALL = [...Object.values(FILE).flat(), ...Object.keys(MITT).flatMap(k => Array.from({ length: MITT[k] }, (_, i) => `mitt-${k}${i + 1}`))];
const GRP = { tap: "bat", clap: "cheer", rise: "groan", key: "jingle", score: "jingle", bad: "jingle", win: "jingle", fever: "rally", chant1: "rally", chant2: "rally", chant3: "rally" }, LOOP = { fever: 32 * .52, bed: 16, rally: 32 * 60 / 144, tense: 16 * 60 / 92 };
let ac, out, far, bus = {}, buf = {}, live = {}, last = {}, set = { ...DEF }, off = false, style = "b", inMatch = false, want = null, wt = 0;
try { const o = JSON.parse(localStorage["mgr-try-vol"] || "{}"); for (const k in DEF) if (Number.isFinite(o[k])) set[k] = Math.min(100, Math.max(0, o[k])); off = !!o.off; if (CATCH.some(c => c[0] === o.mitt2)) style = o.mitt2; } catch {}
const store = () => { try { localStorage["mgr-try-vol"] = JSON.stringify({ ...set, off, mitt2: style }); } catch {} };
const amp = v => (v / 100) ** 1.6 * 1.6;   // 滑桿對耳朵聽起來平均
const levels = () => { if (!ac) return; const t = ac.currentTime; out.gain.setTargetAtTime(off ? 0 : amp(set.all) * .7, t, .04); for (const k in bus) bus[k].gain.setTargetAtTime(k[0] === "g" && k[1] < 4 ? (set[k] / 100) ** 1.6 : amp(set[k]), t, .04); };
export function start() {
  try {
    if (ac) { if (ac.state !== "running") ac.resume(); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)(); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -6; lim.ratio.value = 8; lim.attack.value = .012; lim.connect(ac.destination);
    out = ac.createGain(); out.gain.value = 0; out.connect(lim); const mk = (k, to) => { bus[k] = ac.createGain(); bus[k].gain.value = 0; bus[k].connect(to); }; for (const [, g, r] of GROUPS) { mk(g, out); for (const [k] of r) mk(k, bus[g]); } far = ac.createBiquadFilter(); far.type = "lowpass"; far.frequency.value = 2600; far.connect(bus.glove); levels();
    for (const n of ALL) fetch(`snd/${n}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).then(b => { buf[n] = b; sync(); }).catch(() => {});
  } catch { ac = null; }
}
export const get = k => k ? set[k] : { ...set, off, style };
export function put(k, v) { set[k] = v; off = false; store(); levels(); }
export function catchStyle(k) { style = k; store(); }
export function mute(m) { off = m; store(); levels(); }
export function preset(n) { set = { ...PRESETS[n] }; off = false; store(); levels(); }
function hit(kind, v = 1, at = 0) {
  if (!ac || ac.state !== "running") return; const fs = files(kind).filter(n => buf[n]); if (!fs.length) return; let n = fs[Math.random() * fs.length | 0]; if (n === last[kind] && fs.length > 1) n = fs[(fs.indexOf(n) + 1) % fs.length]; last[kind] = n;   // 不連續用同一支
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[n]; g.gain.value = v * (["bat", "tap", "mitt", "glove"].includes(kind) ? .88 + Math.random() * .2 : 1); s.connect(g).connect(kind === "glove" ? far : bus[GRP[kind] || kind]); s.start(ac.currentTime + at); return s;
}
function sync() {   // 循環的聲音:該響的淡入,其他淡出
  if (!ac) return; const on = inMatch ? ["bed", want].filter(Boolean) : [];
  for (const n of Object.keys(live)) if (!on.includes(n)) { const { s, g } = live[n]; g.gain.setTargetAtTime(0, ac.currentTime, .25); s.stop(ac.currentTime + 1.6); delete live[n]; }
  for (const n of on) if (!live[n] && buf[n]) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[n]; s.loop = true; s.loopStart = .15; s.loopEnd = .15 + LOOP[n]; g.gain.value = 0; g.gain.setTargetAtTime(1, ac.currentTime + (n === "bed" ? 0 : .9), n === "bed" ? .8 : .3); s.connect(g).connect(bus[GRP[n] || n]); s.start(0, .15 + (n === "bed" ? Math.random() * 14 : 0)); live[n] = { s, g }; }
}
export function match(on) { inMatch = on; if (!on) want = null; clearInterval(wt); if (on) wt = setInterval(() => { if (Math.random() < .22) hit("whistle", .4 + Math.random() * .3); }, 9000); sync(); }   // 平均約 40 秒一聲口哨
// 全場應援的歌:回傳第一拍打鼓的時間(performance.now 的毫秒),沒聲音時回傳 null。各瀏覽器解 mp3 的開頭空白不同,所以從波形找第一聲哨子
export function chant(k, lead) {
  const b = buf["chant" + k], h = ac?.state === "running" && b && hit("chant" + k, 1, .08); if (!h) return null; const x = b.getChannelData(0); let i = 0; while (i < x.length && Math.abs(x[i]) < .06) i++;
  return performance.now() + (.08 + i / b.sampleRate + (ac.outputLatency || ac.baseLatency || 0)) * 1e3 + lead;
}
export function theme(n) { want = n; sync(); }
export const drum = v => hit("drum", v), bat = v => hit("bat", v), tap = v => hit("tap", v), mitt = v => hit("mitt", v), glove = v => hit("glove", v), play = n => hit(n);
export function crowd(n, v = 1) { hit(n, v); if (n === "cheer" && Math.random() < .45) hit("whistle", .8, .8 + Math.random() * 1.5); }
let tryS; export function test(k) { start(); k = { all: "bat", g1: "mitt", g2: "cheer", g3: "rally" }[k] || k; try { tryS?.stop(); } catch {} tryS = hit(k === "jingle" ? "score" : k); if (tryS && LOOP[k]) tryS.stop(ac.currentTime + 6); }
document.addEventListener("visibilitychange", () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });
export const state = () => ({ loaded: Object.keys(buf), live: Object.keys(live), ac: ac?.state, want: ALL.length });
