// 音效:只有擊球、進手套和球場風琴短樂句,沒有持續的背景聲
let ac, out, on = true;
export function start() { try { if (ac) { ac.resume(); return; } ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = on ? .8 : 0; out.connect(ac.destination); } catch { ac = null; } }
export function mute(m) { on = !m; if (ac) out.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .03); }
function tone(type, f0, f1, t, len, vol) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len * .6); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02); }
export function bat(hard) { if (!ac) return; const t = ac.currentTime; tone("triangle", hard ? 1500 : 1050, hard ? 520 : 380, t, .09, .5); tone("sine", 420, 180, t, .12, .35); }
export function mitt() { if (!ac) return; tone("sine", 210, 80, ac.currentTime, .12, .45); }
// 風琴:每個音疊三個泛音,淡入淡出
function organ(m, at, len, vol) { const t = ac.currentTime + at, f = 440 * 2 ** ((m - 69) / 12); for (const [k, v] of [[1, 1], [2, .45], [4, .14]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + .02); g.gain.setValueAtTime(vol * v, t + len * .75); g.gain.linearRampToValueAtTime(0, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02); } }
const TUNE = {
  key: [[60, 0, .14], [64, .15, .14], [67, .3, .34]],                                     // 關鍵時刻
  good: [[67, 0, .12], [72, .13, .12], [76, .26, .3]],                                    // 對你有利
  score: [[67, 0, .12], [67, .13, .12], [72, .26, .2], [76, .47, .2], [79, .68, .5], [72, .68, .5]],   // 你得分
  bad: [[64, 0, .2], [60, .22, .36]],
  win: [[60, 0, .16], [64, .17, .16], [67, .34, .16], [72, .51, .3], [67, .83, .16], [72, 1, .8], [76, 1, .8], [64, 1, .8]],
};
export function play(n) { if (ac && on) for (const [m, at, len] of TUNE[n]) organ(m, at, len, .09); }
