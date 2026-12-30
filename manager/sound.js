// 聲音:真實觀眾錄音＋取樣樂器演奏(來源見 README)。mode 2 全部、1 只有球場音效、0 靜音
const F = ["bat1", "bat2", "bunt", "mitt", "bed", "cheer", "clap", "groan", "rise", "key", "tense", "rally", "score", "bad", "win"], buf = {};
const V = { bed: .5, rally: .62, tense: .5, cheer: .8, clap: .7, groan: .65, rise: .6, key: .6, score: .75, bad: .7, win: .8, bat1: 1, bat2: .9, bunt: .8, mitt: .75 }, MUSIC = ["key", "tense", "rally", "score", "bad", "win"];
let ac, out, fx, mu, mode = 2, inMatch = false, want = null, live = {};
export function start() {
  try {
    if (ac) { if (ac.state !== "running") ac.resume(); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 4; out.connect(ac.destination);
    fx = ac.createGain(); mu = ac.createGain(); fx.connect(out); mu.connect(out); level(0);
    for (const n of F) fetch(`snd/${n}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).then(b => { buf[n] = b; sync(); }).catch(() => {});
  } catch { ac = null; }
}
const level = (t = .08) => { if (!ac) return; fx.gain.setTargetAtTime(mode ? 1 : 0, ac.currentTime, t || .001); mu.gain.setTargetAtTime(mode === 2 ? 1 : 0, ac.currentTime, t || .001); };
export function setMode(m) { mode = m; level(); }
function hit(n, o = {}) { if (!ac || !buf[n] || ac.state !== "running") return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[n]; s.playbackRate.value = MUSIC.includes(n) ? 1 : 1 + (Math.random() - .5) * (o.vary ?? .08); g.gain.value = V[n] * (o.v ?? 1); s.connect(g).connect(MUSIC.includes(n) ? mu : fx); s.start(ac.currentTime + (o.at || 0)); }
// 循環播放的聲音:目前該響的只有 want 裡的,其他淡出
function sync() {
  if (!ac) return; const on = inMatch ? ["bed", want].filter(Boolean) : [];
  for (const n of Object.keys(live)) if (!on.includes(n)) { const { s, g } = live[n]; g.gain.setTargetAtTime(0, ac.currentTime, .25); s.stop(ac.currentTime + 1.6); delete live[n]; }
  for (const n of on) if (!live[n] && buf[n]) { const s = ac.createBufferSource(), g = ac.createGain(), b = buf[n]; s.buffer = b; s.loop = true; s.loopStart = .15; s.loopEnd = .15 + { bed: 20, rally: 32 * 60 / 144, tense: 16 * 60 / 92 }[n]; g.gain.value = 0; g.gain.setTargetAtTime(V[n], ac.currentTime + (n === "bed" ? 0 : .9), n === "bed" ? .8 : .3); s.connect(g).connect(n === "bed" ? fx : mu); s.start(0, .15 + (n === "bed" ? Math.random() * 18 : 0)); live[n] = { s, g }; }
}
export function match(on) { inMatch = on; if (!on) want = null; sync(); }
export function theme(n) { want = n; sync(); }   // "rally" 我方進攻、"tense" 我方防守、null 停
export function bat(k) { hit(k); }
export function mitt() { hit("mitt"); }
export function crowd(n, v = 1, at = 0) { hit(n, { v, at, vary: .06 }); }
export function play(n) { hit(n); }
if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });
export const state = () => ({ loaded: Object.keys(buf), live: Object.keys(live), mode, ac: ac?.state });
