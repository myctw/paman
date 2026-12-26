// 職棒背號王的聲音:音效和音樂都用程式即時演奏,不用下載音檔。
// 音樂:home 主畫面(輕鬆)、march funk surf latin chip 五首在比賽中每半局輪換、match 最後一局比分接近時(緊張)、thunder 雷鳴隊二壘或三壘有人時的應援曲。
// 比賽的歌都會隨局勢加配器。全部是自己寫的。兩個音量和靜音開關存在這台裝置。
const QS = (() => {
  const KEY = "qbVol", BASE = { m: 60, s: 80 }; let vol = { ...BASE }, last = { ...BASE }, off = false;                       // off = 靜音:音量的數字留著,但什麼都不出聲
  try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && typeof v === "object") ["m", "s"].forEach(k => { if (Number.isFinite(v[k])) vol[k] = Math.max(0, Math.min(100, Math.round(v[k]))); }), off = v.off === true; else off = localStorage.getItem("qbMute") === "1"; } catch (_) {}   // 以前關掉音效的人,先幫他打開靜音
  ["m", "s"].forEach(k => { if (vol[k]) last[k] = vol[k]; });
  const gainOf = k => vol[k] ? Math.pow(vol[k] / BASE[k], 1.5) : 0, hz = n => 440 * Math.pow(2, (n - 69) / 12);

  // ---------- 音源 ----------
  let ac = null, sfx = null, mus = null, out = null, duckG = null, noiseB = new WeakMap();
  function boot() {
    if (ac) return ac; const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; try { ac = new C(); } catch (_) { return null; }
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 4; lim.ratio.value = 14; lim.attack.value = .002; lim.release.value = .12; out = ac.createGain(); out.gain.value = off ? 0 : 1; lim.connect(out).connect(ac.destination);
    sfx = ac.createGain(); mus = ac.createGain(); duckG = ac.createGain(); sfx.gain.value = gainOf("s"); mus.gain.value = gainOf("m"); sfx.connect(lim); mus.connect(duckG).connect(lim); return ac;
  }
  const wake = () => { if (document.hidden) return; if (boot() && ac.state !== "running") { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); } play(); };
  const noise = cx => { let b = noiseB.get(cx); if (!b) { b = cx.createBuffer(1, cx.sampleRate, cx.sampleRate); const x = b.getChannelData(0); let s = 7; for (let i = 0; i < x.length; i++) { s = (s * 16807) % 2147483647; x[i] = s / 1073741823.5 - 1; } noiseB.set(cx, b); } return b; };

  // ---------- 音效 ----------
  const BIG = { hr: 1.6, launch: 1.9, space: 2.6, boom: 1.6, burn: 2.2, rare: .9 }; let hushed = false;     // 這些音效響的時候,音樂先讓開
  function snd(k) {
    if (off || !vol.s || document.hidden || !boot()) return; if (ac.state !== "running") { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); }
    if (BIG[k] && !hushed) { const g = duckG.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(.18, t, .05); g.setTargetAtTime(1, t + BIG[k], .5); }
    const t = ac.currentTime, tone = (f, a, d, type, v, f2) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type || "square"; o.frequency.setValueAtTime(f, t + a); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d); g.gain.setValueAtTime(v || .06, t + a); g.gain.exponentialRampToValueAtTime(.0008, t + a + d); o.connect(g).connect(sfx); o.start(t + a); o.stop(t + a + d); };
    const nz = (a, d, v, f) => { const n = ac.sampleRate * d, b = ac.createBuffer(1, n, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = ac.createBufferSource(), g = ac.createGain(), q = ac.createBiquadFilter(); q.type = "bandpass"; q.frequency.value = f || 900; g.gain.value = v; s.buffer = b; s.connect(q).connect(g).connect(sfx); s.start(t + a); };
    if (k === "hit") { nz(0, .06, .9, 1800); tone(900, 0, .07, "triangle", .2, 300); } else if (k === "big") { nz(0, .1, 1.2, 1500); tone(1300, 0, .12, "triangle", .25, 200); } else if (k === "mitt") nz(0, .07, .7, 500); else if (k === "swing") nz(0, .16, .25, 700);
    else if (k === "strike") tone(520, 0, .12, "square", .05); else if (k === "ball") tone(300, 0, .12, "sine", .08); else if (k === "out") { tone(400, 0, .1); tone(260, .11, .18); } else if (k === "good") [523, 659, 784].forEach((f, i) => tone(f, i * .08, .14)); else if (k === "hr") { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * .11, .18)); nz(0, 1.4, .3, 1000); }
    else if (k === "launch") { tone(180, 0, 1.6, "sawtooth", .05, 2200); nz(0, 1.6, .35, 1400); } else if (k === "space") [0, 4, 7, 11, 14, 16, 19, 23, 19, 16, 14, 11, 7, 11, 16, 23].forEach((n, i) => tone(392 * Math.pow(2, n / 12), i * .12, .5, "sine", .07)); else if (k === "boom") { nz(0, .9, .9, 420); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .05 + i * .06, .7, "triangle", .1)); }
    // 抽卡動畫:心跳、眼神一閃、切畫面、蓄力、出手、火球、撞擊、煙火
    else if (k === "beat") { tone(78, 0, .2, "sine", .5, 38); tone(70, .17, .22, "sine", .32, 34); } else if (k === "glint") { [2093, 2637, 3136].forEach((f, i) => tone(f, i * .035, .5, "sine", .07)); } else if (k === "slash") { nz(0, .28, .7, 2600); tone(1400, 0, .2, "sawtooth", .06, 180); }
    else if (k === "rise") { tone(110, 0, .8, "sawtooth", .055, 660); tone(165, 0, .8, "triangle", .1, 990); } else if (k === "throw") { nz(0, .3, .8, 900); tone(300, 0, .26, "triangle", .22, 60); } else if (k === "zoom") { nz(0, .42, .75, 1500); tone(900, 0, .42, "sawtooth", .05, 240); }
    else if (k === "crash") { nz(0, 1.1, .8, 260); tone(130, 0, .9, "sine", .5, 32); } else if (k === "fall") { nz(0, 1.1, .7, 700); tone(1500, 0, 1.1, "sawtooth", .06, 90); }
    else if (k === "burn") { nz(0, 2.2, .8, 240); nz(.1, 1.9, .35, 900); for (let i = 0; i < 16; i++) nz(.15 + i * .12 + Math.random() * .07, .035, .5, 2200 + Math.random() * 2200); } else if (k === "pop") { nz(0, .5, .6, 700); tone(520, 0, .1, "triangle", .12, 160); }
    else if (k === "tap") tone(700, 0, .05, "sine", .06); else if (k === "card") tone(500, 0, .16, "triangle", .1, 1100); else if (k === "rare") [659, 784, 988, 1319].forEach((f, i) => tone(f, i * .09, .22, "triangle", .1));
  }

  // 播動畫的時候背景音樂先降到幾乎聽不見
  function hush(on) { hushed = !!on; if (ac) { const g = duckG.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(on ? .06 : 1, t, on ? .12 : .5); } }

  // ---------- 樂器 ----------
  // 一首歌開始時先接好線:dry 直接出去、soft 和 dark 是比較悶的聲音、echo 有回音
  function rig(cx, out, bpm, v = 1) {                               // v 每首歌自己的音量,讓每首聽起來一樣大聲
    const g = cx.createGain(); g.gain.value = 1.6 * v; g.connect(out); const lp = f => { const q = cx.createBiquadFilter(); q.type = "lowpass"; q.frequency.value = f; q.Q.value = .4; q.connect(g); return q; }, soft = lp(2400), dark = lp(1150), hp = cx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 6500; hp.connect(g);
    const echo = cx.createGain(), dl = cx.createDelay(1), fb = cx.createGain(), wet = cx.createGain(); dl.delayTime.value = 45 / bpm; fb.gain.value = .3; wet.gain.value = .26; echo.connect(g); echo.connect(dl); dl.connect(fb).connect(dl); dl.connect(wet).connect(g); return { cx, g, dry: g, soft, dark, hp, echo };
  }
  function note(r, to, type, n, t, d, v, o = {}) {                   // a 起音、s 維持的音量比例、det 走音幾音分、vib 抖音
    const cx = r.cx, w = cx.createOscillator(), g = cx.createGain(), a = o.a || .008, e = t + d; w.type = type; w.frequency.setValueAtTime(hz(n), t); if (o.det) w.detune.value = o.det; if (o.fall) w.frequency.exponentialRampToValueAtTime(hz(n - o.fall), t + (o.ft || .1));
    if (o.vib && d > .3) { const l = cx.createOscillator(), lg = cx.createGain(); l.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(o.vib, t + .35); l.connect(lg).connect(w.detune); l.start(t); l.stop(e + .1); }
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); if (o.s) { g.gain.setTargetAtTime(v * o.s, t + a, .12); g.gain.setTargetAtTime(.0001, Math.max(t + a, e - .05), .04); } else g.gain.exponentialRampToValueAtTime(.0002, Math.max(e, t + a + .02)); w.connect(g).connect(r[to]); w.start(t); w.stop(e + (o.s ? .2 : .03));
  }
  function puff(r, to, t, d, v, f) { const cx = r.cx, s = cx.createBufferSource(), g = cx.createGain(); s.buffer = noise(cx); s.loop = true; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0003, t + d); if (f) { const q = cx.createBiquadFilter(); q.type = "bandpass"; q.frequency.value = f; q.Q.value = .8; s.connect(q).connect(g); } else s.connect(g); g.connect(r[to]); s.start(t, (t * 7.3) % .9); s.stop(t + d + .02); }

  // ---------- 樂譜 ----------
  // 旋律:一格是一小節,"拍點:音高:長度",十六分音符為單位
  const parse = l => l.map(b => b ? b.split(" ").map(x => x.split(":").map(Number)) : []);
  const HA = parse(["0:69:3 3:72:3 6:77:7", "0:76:3 4:74:2 6:72:2 8:69:7", "0:70:3 3:74:3 6:77:5 12:79:4", "0:77:6 8:76:4 12:74:2 14:72:2", "0:69:3 3:72:3 6:81:7", "0:79:3 4:76:2 6:72:2 8:76:7", "0:77:3 4:74:2 6:70:2 8:74:3 12:77:2 14:76:2", "0:72:9"]);
  const HE = parse(["0:77:3 4:79:2 6:81:5 12:79:2 14:76:2", "0:77:11"]), HB = parse(["0:82:3 4:81:2 6:77:5 12:74:2 14:77:2", "0:79:3 4:76:2 6:72:7", "0:74:3 4:77:2 6:82:5 12:81:2 14:79:2", "0:76:9 12:72:4", "0:82:3 4:81:2 6:77:5 12:79:2 14:81:2", "0:79:3 4:76:2 6:73:7", "0:74:3 4:77:2 6:81:8", "0:79:3 4:77:2 6:74:2 8:76:7"]);
  const F = [41, 57, 60, 64], DM = [38, 57, 60, 65], BB = [34, 57, 62, 65], CS = [36, 58, 60, 65], C7 = [36, 58, 60, 64], AM = [33, 55, 60, 64], GM = [43, 58, 62, 65], A7 = [33, 55, 61, 64];
  const hA = [F, DM, BB, [CS, C7], F, AM, BB, C7], hE = [F, DM, BB, [CS, C7], F, AM, [BB, C7], F], hB = [BB, AM, GM, C7, BB, A7, DM, [GM, C7]], at = (c, s) => Array.isArray(c[0]) ? c[s < 8 ? 0 : 1] : c;
  const home = {
    bpm: 90, bars: 32, swing: .16, chords: [...hA, ...hE, ...hB, ...hE], tune: [...HA, ...HA.slice(0, 6), ...HE, ...HB, ...HA.slice(0, 6), ...HE],
    play(r, bar, s, t, q) {
      const c = at(this.chords[bar], s), sec = bar >> 3, i = bar % 8, half = Array.isArray(this.chords[bar][0]);
      // 電鋼琴伴奏
      const hit = { 0: .05, 6: .036, 10: .03 }[s]; if (hit) c.slice(1).forEach((n, k) => { note(r, "soft", "sine", n, t + k * .012, q * 5, hit); note(r, "soft", "triangle", n + 12, t + k * .012, q * 2.4, hit * .28); });
      // 貝斯:根音、五度
      if (s === 0) note(r, "dark", "triangle", c[0], t, q * 6, .2); else if (s === 8) note(r, "dark", "triangle", half ? c[0] : c[0] + 7, t, q * 4.5, .15); else if (s === 14 && i % 2) note(r, "dark", "triangle", c[0] + 12, t, q * 1.8, .09);
      // 刷子和輕輕的大鼓
      if (s % 4 === 0) puff(r, "hp", t, s % 8 === 4 ? .13 : .06, s % 8 === 4 ? .035 : .02); else if (s % 4 === 2 && sec) puff(r, "hp", t, .035, .012); if (s === 0 || (s === 10 && sec > 0)) note(r, "dark", "sine", 40, t, .14, .16, { fall: 14, ft: .07 });
      // 撥弦分散和弦:第二段之後加進來
      if (sec > 0 && s % 2 === 0) { const k = [1, 2, 3, 2, 1, 3, 2, 3][s / 2]; note(r, "echo", "triangle", c[k] + 12, t, q * 2.2, .017); }
      // 鐵琴旋律;中段換成口哨
      this.tune[bar].forEach(([a, n, l]) => { if (a !== s) return; if (sec === 2) note(r, "echo", "sine", n, t, q * l, .05, { a: .05, s: .8, vib: 14 }); else { note(r, "echo", "sine", n, t, q * l + .5, .068); note(r, "echo", "sine", n + 24, t, .16, .013); } });
    }
  };
  const Dm = [38, 62, 65, 69], Bb = [34, 62, 65, 70], Gm = [31, 62, 67, 70], A = [33, 61, 64, 69], C = [36, 60, 64, 67], Eb = [39, 63, 67, 70], mA = [Dm, Dm, Bb, Bb, Gm, Gm, A, A], mB = [Dm, C, Bb, A, Gm, Dm, Eb, A];
  const MB = parse(["0:69:4 4:74:4 8:77:6 14:76:2", "0:76:6 6:74:2 8:72:8", "0:70:4 4:74:4 8:77:6 14:79:2", "0:76:8 8:73:8", "0:79:6 6:77:2 8:74:8", "0:77:6 6:76:2 8:74:8", "0:75:4 4:79:4 8:82:8", "0:81:13"]), MA = parse(["0:74:2 3:74:2 6:77:2 8:74:5", "", "0:74:2 3:74:2 6:77:2 8:70:5", "", "0:74:2 3:74:2 6:79:2 8:74:5", "", "0:73:2 3:73:2 6:76:2 8:81:7", ""]), no = parse(Array(8).fill(""));
  const match = {
    bpm: 136, bars: 32, swing: 0, chords: [...mA, ...mB, ...mA, ...mB], tune: [...no, ...MB, ...MA, ...MB],
    play(r, bar, s, t, q, lv) {                                      // lv 0 平常、1 有機會得分、2 最後關頭
      const c = this.chords[bar], sec = bar >> 3, i = bar % 8;
      // 一直往前推的低音
      if (s % 2 === 0) { const n = c[0] + [0, 0, 12, 0, 0, 7, 0, 10][s / 2]; note(r, "dark", "sawtooth", n < 33 ? n + 12 : n, t, q * 1.5, s % 8 ? .075 : .1); note(r, "dark", "sine", n < 36 ? n + 12 : n, t, q * 1.6, .08); }
      // 像時鐘的滴答聲和低音鼓
      if (s % 2 === 0 || lv) puff(r, "hp", t, .03, s % 4 === 0 ? .04 : s % 2 ? .012 : .022); if (s === 0 || s === 6 || (lv && s === 10)) { note(r, "dry", "sine", 45, t, .24, .26, { fall: 19, ft: .1 }); }
      if (lv && (s === 4 || s === 12)) { puff(r, "dry", t, .13, .11, 1900); note(r, "dry", "triangle", 55, t, .09, .06, { fall: 7 }); }
      if (i === 7 && s >= 8 && (s % 2 === 0 || lv > 1)) puff(r, "dry", t, .07, .03 + (s - 8) * .009, 1500);   // 每八小節一次過門
      // 弦樂短音
      if (s === 0 || s === 6 || s === 12) c.slice(1).forEach(n => { note(r, "soft", "sawtooth", n, t, q * 1.7, s ? .02 : .028, { a: .012, det: -6 }); note(r, "soft", "sawtooth", n, t, q * 1.7, s ? .02 : .028, { a: .012, det: 6 }); });
      // 密集的分散和弦
      if (sec || lv) { const k = [1, 2, 3, 2][s % 4]; if (lv || s % 2 === 0) note(r, "echo", "triangle", c[k] + 12, t, q * 1.1, lv > 1 ? .026 : .02); }
      // 最後關頭:高音弦樂顫音
      if (lv > 1) note(r, "soft", "sawtooth", c[3] + 12, t, q * .9, s % 2 ? .012 : .018, { a: .01 });
      // 銅管旋律
      this.tune[bar].forEach(([a, n, l]) => { if (a !== s) return; const n2 = sec === 1 ? n : n - 12; note(r, "soft", "sawtooth", n2, t, q * l, .042, { a: .03, s: .7, vib: 9, det: -5 }); note(r, "soft", "square", n2 - 12, t, q * l, .018, { a: .03, s: .7, det: 5 }); });
    }
  };
  // 雷鳴隊的得點圈應援曲:小號領唱、觀眾拍手回應。原創旋律
  const tC = [36, 60, 64, 67], tF = [41, 60, 65, 69], tG = [43, 59, 62, 67], tA = [33, 60, 64, 69], tE = [40, 59, 64, 67], tD = [38, 62, 65, 69];
  const TA = parse(["0:67:2 3:72:3 6:76:5 12:74:2 14:72:2", "0:74:6", "0:69:2 3:72:3 6:77:5 12:76:2 14:72:2", "0:74:7", "0:76:2 3:76:3 6:79:5 12:76:2 14:74:2", "0:72:3 3:72:3 6:69:8", "0:71:4 4:74:4 8:79:7", "0:79:2 4:79:2 8:79:5"]);
  const TB = parse(["0:81:6 6:79:2 8:77:4 12:76:4", "0:79:6 6:77:2 8:74:7", "0:76:6 6:74:2 8:71:4 12:76:4", "0:72:10", "0:74:4 4:77:4 8:81:6 14:79:2", "0:77:4 4:76:4 8:77:4 12:81:4", "0:79:3 3:79:3 6:81:2 8:83:8", "0:83:2 4:83:2 8:83:5"]);
  const thunder = {
    bpm: 144, bars: 16, swing: 0, chords: [tC, tC, tF, tG, tA, tF, tG, tG, tF, tG, tE, tA, tD, tF, tG, tG], tune: [...TA, ...TB],
    play(r, bar, s, t, q, lv) {
      const c = this.chords[bar], i = bar % 8, call = i % 2 === 1;   // 單數小節旋律停下來,換拍手
      if (s % 2 === 0) { const n = c[0] + (s % 4 ? 12 : 0); note(r, "dark", "sawtooth", n, t, q * 1.5, s % 8 ? .07 : .095); note(r, "dark", "sine", n, t, q * 1.6, .08); }
      // 大鼓、小鼓、鈸
      if (s === 0 || s === 8 || s === 6 || (lv > 1 && s === 14)) note(r, "dry", "sine", 46, t, .26, .27, { fall: 19, ft: .1 }); if (s === 4 || s === 12) { puff(r, "dry", t, .13, .11, 1900); note(r, "dry", "triangle", 55, t, .09, .06, { fall: 7 }); } if (s % 2 === 0) puff(r, "hp", t, .03, s % 4 ? .035 : .02); if (s === 0 && i === 0) puff(r, "hp", t, .9, .1);
      if (i === 7 && s >= 10) puff(r, "dry", t, .07, .03 + (s - 8) * .009, 1500);
      // 觀眾拍手:咚、咚、咚咚咚
      if (call && [0, 4, 8, 10, 12].includes(s)) [0, .011, .023].forEach((d, k) => puff(r, "dry", t + d, .07, .1 - k * .02, 1250 + k * 350));
      // 銅管短音和分散和弦
      if (s === 0 || s === 6 || s === 12) c.slice(1).forEach(n => { note(r, "soft", "sawtooth", n, t, q * 1.8, s ? .018 : .025, { a: .012, det: -6 }); note(r, "soft", "sawtooth", n, t, q * 1.8, s ? .018 : .025, { a: .012, det: 6 }); });
      if (bar > 7 || lv > 1) note(r, "echo", "triangle", c[[1, 2, 3, 2][s % 4]] + 12, t, q * 1.1, .018);
      // 小號旋律,第二段低八度再疊一把
      this.tune[bar].forEach(([a, n, l]) => { if (a !== s) return; note(r, "soft", "sawtooth", n, t, q * l, .05, { a: .02, s: .7, vib: 9, det: -5 }); note(r, "soft", "square", bar > 7 ? n - 12 : n, t, q * l, .02, { a: .02, s: .7, det: 5 }); });
    }
  };
  // ---------- 比賽輪播的五首(原創):march 進行曲、funk 放克、surf 衝浪搖滾、latin 熱帶拉丁、chip 電玩 ----------
  // 和弦用名字寫,轉成 [低音, 三個中音];一首 = A A' B A,主旋律 A 和 B 各八小節
  const PC = { C: 0, "C#": 1, D: 2, Eb: 3, E: 4, F: 5, "F#": 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
  const V = l => l.split(" ").map(x => { const [, n, k] = x.match(/^([A-G][#b]?)(m7|m|7|)$/), p = PC[n], m = k[0] === "m" ? 3 : 4, up = k.endsWith("7") ? [m, 7, 10] : [0, m, 7]; return [31 + (p - 7 + 12) % 12, ...up.map(d => 57 + (p + d - 9 + 12) % 12).sort((a, b) => a - b)]; });
  const form = (ca, cb, a, b) => ({ bars: 32, chords: [...V(ca), ...V(ca), ...V(cb), ...V(ca)], tune: [...parse(a), ...parse(a), ...parse(b), ...parse(a)] });
  const kick = (r, t, v = .26) => note(r, "dry", "sine", 45, t, .22, v, { fall: 19, ft: .1 }), snare = (r, t, v = .1) => { puff(r, "dry", t, .13, v, 1900); note(r, "dry", "triangle", 55, t, .09, v * .55, { fall: 7 }); }, hat = (r, t, v = .025, d = .03) => puff(r, "hp", t, d, v), clap = (r, t, v = .08) => [0, .011, .023].forEach((d, k) => puff(r, "dry", t + d, .07, v * (1 - k * .2), 1250 + k * 350)), tom = (r, t, n, v = .16) => note(r, "dry", "sine", n, t, .18, v, { fall: 9, ft: .12 });
  const lead = (z, bar, s, f) => z.tune[bar].forEach(([a, n, l]) => { if (a === s) f(n, l); });

  const march = {                                                    // 樂隊進場:低音號和小鼓踏步,小號主旋律
    v: 1.14, bpm: 120, swing: 0, ...form("Bb Gm Eb F Bb Gm F7 Bb", "Eb Bb F7 Bb Eb Bb C7 F7",
      ["0:70:3 4:74:3 8:77:6 14:74:2", "0:79:4 4:77:2 6:74:2 8:70:6", "0:75:3 4:79:3 8:82:6 14:79:2", "0:77:8 8:72:2 10:74:2 12:75:2 14:76:2", "0:77:3 4:74:3 8:70:4 12:74:2 14:77:2", "0:82:4 4:79:2 6:77:2 8:74:6", "0:75:4 4:72:4 8:74:2 10:75:2 12:72:4", "0:70:3 4:70:2 6:70:2 8:70:6"],
      ["0:79:6 6:77:2 8:75:4 12:79:4", "0:77:6 6:75:2 8:74:8", "0:72:4 4:74:2 6:75:2 8:77:4 12:75:4", "0:74:4 4:77:4 8:82:7", "0:79:6 6:82:2 8:79:4 12:75:4", "0:77:6 6:74:2 8:70:8", "0:72:3 4:76:3 8:79:4 12:82:4", "0:81:4 4:77:2 6:75:2 8:72:2 10:74:2 12:75:2 14:77:2"]),
    play(r, bar, s, t, q, lv) {
      const c = this.chords[bar], sec = bar >> 3, i = bar % 8;
      if (s === 0 || s === 8) { const n = c[0] + (s ? (c[0] > 36 ? -5 : 7) : 0); note(r, "dark", "sawtooth", n, t, q * 2.8, .12); note(r, "dark", "sine", n, t, q * 3, .11); kick(r, t, .22); }
      if (s === 4 || s === 12 || (s === 14 && lv)) c.slice(1).forEach(n => note(r, "soft", "sawtooth", n, t, q * 1.6, .022, { a: .012 }));
      if ([4, 7, 12, 14, 15].includes(s) || (lv && s === 10)) puff(r, "dry", t, .08, s % 8 === 4 ? .075 : .04, 2300); if (i === 7 && s >= 8) puff(r, "dry", t, .06, .025 + (s - 8) * .007, 2300);
      if (s === 0 && i === 0) hat(r, t, .09, .9); else if (s % 8 === 4 && (sec || lv)) hat(r, t, .03, .12);
      lead(this, bar, s, (n, l) => { note(r, "soft", "sawtooth", n, t, q * l * .9, .046, { a: .018, s: .7, vib: 8, det: -5 }); note(r, "soft", "square", n - 12, t, q * l * .9, .018, { a: .02, s: .7, det: 5 }); if (sec === 1 || sec === 3) note(r, "echo", "sine", n + 12, t, q * l * .8, .026, { a: .02, s: .8 }); });
      if (lv > 1 && s % 2 === 0) note(r, "soft", "sawtooth", c[3] + 12, t, q * 1.2, .014);
    }
  };
  const funk = {                                                     // 切分低音、短促的吉他刷弦,銅管一問一答
    v: 1.05, bpm: 106, swing: .1, ...form("Dm7 Dm7 G7 G7 Dm7 Dm7 Bb A7", "Gm7 C7 F Bb Gm7 A7 Dm A7",
      ["0:74:2 3:72:2 6:74:3 10:69:2 12:72:3", "2:74:2 4:77:3 8:74:2 11:72:1 12:69:4", "0:71:2 3:74:2 6:77:3 10:74:2 12:71:3", "2:74:2 4:71:3 8:67:6", "0:74:2 3:72:2 6:74:3 10:77:2 12:79:3", "2:81:2 4:79:2 6:77:2 8:74:6", "0:77:3 4:74:3 8:70:3 12:74:4", "0:73:3 4:76:3 8:79:2 10:76:2 12:73:4"],
      ["0:70:6 8:74:4 12:77:4", "0:76:6 6:74:2 8:72:6", "0:69:4 4:72:4 8:77:4 12:76:2 14:74:2", "0:74:10", "0:79:4 4:77:2 6:74:2 8:70:4 12:74:4", "0:73:4 4:76:4 8:81:6", "0:77:2 3:77:2 6:74:3 10:72:2 12:74:4", "0:76:3 4:73:3 8:69:2 10:71:2 12:73:4"]),
    play(r, bar, s, t, q, lv) {
      const c = this.chords[bar], sec = bar >> 3, i = bar % 8, b = { 0: 0, 3: 0, 6: 12, 7: 10, 10: 0, 11: 7, 14: 10 }[s];
      if (b != null) { const n = c[0] + b; note(r, "dark", "sawtooth", n, t, q * (s ? 1.1 : 2), s ? .1 : .13); note(r, "dark", "sine", n, t, q * 1.5, .1); if (b === 12) note(r, "soft", "square", n, t, q * .6, .018); }
      if ([0, 3, 10].includes(s) || (lv && s === 7)) kick(r, t); if (s === 4 || s === 12) { snare(r, t, .11); if (sec === 2 || lv) clap(r, t, .05); } if (lv && s === 15) snare(r, t, .04); hat(r, t, s % 4 === 2 ? .035 : s % 2 ? .012 : .02, s === 14 ? .12 : .03);
      if ([2, 5, 6, 9, 13].includes(s)) c.slice(1).forEach((n, k) => note(r, "soft", "square", n + 12, t + k * .004, q * .55, .012));
      if (sec === 2 && (s === 0 || s === 6)) c.slice(1).forEach(n => note(r, "echo", "triangle", n + 12, t, q * 4, .016));
      lead(this, bar, s, (n, l) => { note(r, "soft", "sawtooth", n, t, q * l * .85, .044, { a: .014, s: .6, det: -7 }); if (sec === 2) note(r, "soft", "sawtooth", n - 12, t, q * l * .85, .03, { a: .014, s: .6, det: 7 }); if (sec === 3) note(r, "soft", "square", n - 12, t, q * l * .85, .018, { a: .014, s: .6 }); });
      if (i === 7 && s >= 12) tom(r, t, 57 - (s - 12) * 4, .14); if (lv > 1 && s % 2) note(r, "echo", "triangle", c[1 + (s >> 1) % 3] + 24, t, q, .013);
    }
  };
  const surf = {                                                     // 快節奏:吉他快速撥弦、通鼓,像追著球跑
    v: 0.88, bpm: 156, swing: 0, ...form("Am Am F G Am Am E7 Am", "Dm Am E7 Am Dm Am B7 E7",
      ["0:69:2 2:69:2 4:72:2 6:76:4 10:74:2 12:72:4", "0:71:2 2:72:2 4:71:2 6:69:6 12:64:4", "0:69:2 2:69:2 4:72:2 6:77:4 10:76:2 12:72:4", "0:74:4 4:71:4 8:67:4 12:71:4", "0:76:2 2:76:2 4:81:4 8:79:2 10:76:2 12:72:4", "0:74:2 2:76:2 4:74:2 6:72:4 10:71:2 12:69:4", "0:68:4 4:71:4 8:74:4 12:76:4", "0:69:4 4:69:2 6:69:2 8:69:6"],
      ["0:77:6 6:76:2 8:74:4 12:77:4", "0:76:6 6:74:2 8:72:8", "0:71:4 4:74:4 8:80:4 12:76:4", "0:81:12", "0:77:3 3:77:3 6:81:4 10:79:2 12:77:4", "0:76:3 3:76:3 6:81:4 10:76:2 12:72:4", "0:75:4 4:78:4 8:81:4 12:78:4", "0:80:4 4:76:4 8:74:2 10:76:2 12:71:4"]),
    play(r, bar, s, t, q, lv) {
      const c = this.chords[bar], sec = bar >> 3, i = bar % 8;
      if (s % 2 === 0) { const n = c[0] + [0, 0, 7, 0, 12, 0, 7, 0][s / 2]; note(r, "dark", "triangle", n, t, q * 1.7, .2); note(r, "dark", "sawtooth", n, t, q * 1.3, .05); }
      if (s === 0 || s === 8 || s === 10) kick(r, t, .24); if (s === 4 || s === 12) snare(r, t); if (s === 6 && (sec === 1 || lv)) snare(r, t, .05); if (s % 2 === 0) hat(r, t, s % 4 ? .032 : .02);
      if (i === 7 && s >= 8 && s % 2 === 0) tom(r, t, 60 - (s - 8), .2); if (sec === 2 && [0, 3, 6, 11, 14].includes(s)) tom(r, t, s % 2 ? 50 : 46, .1); if (s === 0 && i === 0) hat(r, t, .09, .9);
      if (s === 2 || s === 6 || s === 10 || s === 14) c.slice(1).forEach((n, k) => note(r, "soft", "sawtooth", n + (lv > 1 ? 12 : 0), t + k * .005, q * 1.1, .017));
      // 旋律:長音用快速來回撥弦
      lead(this, bar, s, (n, l) => { const m = sec === 1 ? n - 12 : n; if (l < 4) { note(r, "echo", "triangle", m, t, q * l + .08, .085); note(r, "echo", "sawtooth", m, t, q * l * .8, .016); } else for (let k = 0; k < l; k++) { note(r, "echo", "triangle", m, t + k * q, q * 1.2, k ? .058 : .085); note(r, "echo", "sawtooth", m, t + k * q, q * .7, k ? .009 : .016); } });
    }
  };
  const latin = {                                                    // 熱帶:木琴、康加鼓、響棒
    v: 0.85, bpm: 112, swing: 0, ...form("G Em C D7 G Em D7 G", "C Bm Am D7 C G Am D7",
      ["0:71:3 3:74:3 6:79:4 12:76:2 14:74:2", "0:76:3 3:74:1 4:71:4 10:67:2 12:71:4", "0:72:3 3:76:3 6:79:4 12:76:2 14:72:2", "0:74:6 6:72:2 8:69:6", "0:71:3 3:74:3 6:79:4 12:81:2 14:79:2", "0:76:3 3:79:3 6:76:2 8:71:6", "0:72:3 3:69:3 6:74:4 10:72:2 12:69:4", "0:67:3 3:71:3 6:67:6"],
      ["0:76:6 6:74:2 8:72:3 11:76:5", "0:74:6 6:71:2 8:66:3 11:71:5", "0:72:6 6:71:2 8:69:3 11:72:5", "0:74:3 3:78:3 6:81:8", "0:79:6 6:76:2 8:72:3 11:76:5", "0:74:6 6:71:2 8:67:3 11:71:5", "0:72:3 3:72:3 6:76:4 10:74:2 12:72:4", "0:74:3 3:74:3 6:78:2 8:81:5"]),
    play(r, bar, s, t, q, lv) {
      const c = this.chords[bar], sec = bar >> 3, i = bar % 8, two = bar % 2;
      const b = { 0: 0, 6: 7, 8: 0, 14: 7 }[s]; if (b != null) { const n = c[0] + (b && c[0] > 36 ? -5 : b); note(r, "dark", "triangle", n, t, q * (s % 8 ? 1.8 : 3.5), .23); note(r, "dark", "sine", n, t, q * 3, .07); }
      if (s === 0 || s === 8) kick(r, t, .18); if ((two ? [4, 8] : [0, 6, 12]).includes(s)) { note(r, "dry", "sine", 98, t, .05, .06); note(r, "dry", "triangle", 91, t, .035, .03); }   // 響棒
      hat(r, t, s % 4 === 2 ? .028 : .013, .04); const g = { 3: 57, 6: 62, 7: 62, 11: 57, 14: 62, 15: 55 }[s]; if (g) tom(r, t, g, s % 2 ? .08 : .11); if (lv && (s === 4 || s === 12)) clap(r, t, .055); if (i === 7 && s >= 10) tom(r, t, 66 - (s - 10) * 2, .11);
      if ([0, 3, 6, 10, 12].includes(s)) c.slice(1).forEach(n => note(r, "soft", "triangle", n, t, q * 1.8, s ? .036 : .046));
      if (sec === 1 || sec === 3 || lv > 1) { if (s % 2 === 0) note(r, "echo", "sine", c[1 + [0, 2, 1, 2, 0, 1, 2, 1][s / 2]] + 12, t, q * 1.6, .026); }
      lead(this, bar, s, (n, l) => { if (sec === 2) { note(r, "echo", "sine", n, t, q * l, .06, { a: .03, s: .8, vib: 14 }); note(r, "echo", "triangle", n - 12, t, q * l, .022, { a: .03, s: .7 }); } else { note(r, "echo", "sine", n, t, q * l * .5 + .22, .09); note(r, "echo", "triangle", n, t, .12, .04); note(r, "echo", "sine", n + 24, t, .06, .02); } });
    }
  };
  const chip = {                                                     // 老電玩:方波、跑得很快的分散和弦
    v: 0.89, bpm: 134, swing: 0, ...form("D A Bm G D A G A", "G A F#m Bm G A D A7",
      ["0:74:2 2:78:2 4:81:4 8:78:2 10:81:2 12:86:4", "0:85:4 4:81:2 6:76:2 8:73:4 12:76:4", "0:74:2 2:78:2 4:83:4 8:81:2 10:78:2 12:74:4", "0:79:6 6:78:2 8:74:4 12:71:4", "0:74:2 2:78:2 4:81:4 8:78:2 10:81:2 12:86:4", "0:85:2 2:86:2 4:85:2 6:81:2 8:76:6", "0:79:3 3:83:3 6:86:4 12:83:4", "0:81:2 4:81:2 8:81:6"],
      ["0:83:4 4:79:4 8:74:4 12:79:4", "0:81:4 4:76:4 8:73:4 12:76:4", "0:78:4 4:81:4 8:85:4 12:81:4", "0:83:6 6:81:2 8:78:8", "0:79:2 2:81:2 4:83:4 8:86:4 12:83:4", "0:85:2 2:83:2 4:81:4 8:76:4 12:81:4", "0:86:6 6:85:2 8:81:4 12:78:4", "0:76:2 4:76:2 8:79:2 10:78:2 12:76:4"]),
    play(r, bar, s, t, q, lv) {
      const c = this.chords[bar], sec = bar >> 3, i = bar % 8;
      if (s % 2 === 0) note(r, "dark", "square", c[0] + (s % 4 ? 12 : 0), t, q * 1.5, .1); if (s % 4 === 0) note(r, "dark", "sine", c[0], t, q * 3, .1);
      if (s === 0 || s === 8 || (lv && (s === 6 || s === 14))) kick(r, t, .22); if (s === 4 || s === 12) puff(r, "dry", t, .11, .12, 3000); if (s % 2 === 0) hat(r, t, .02, .02); if (i === 7 && s >= 12) puff(r, "dry", t, .05, .07, 2200);
      if (sec || lv || i > 3) note(r, "echo", "square", c[1 + s % 3] + 12, t, q * .8, .0085);
      if (sec === 2 && (s === 0 || s === 6 || s === 12)) c.slice(1).forEach(n => note(r, "soft", "square", n, t, q * 1.6, .015));
      lead(this, bar, s, (n, l) => { note(r, "echo", "square", n - 12, t, q * l * .85, .032, { a: .004, s: .6, vib: 12 }); if (sec !== 2) note(r, "soft", "triangle", n, t, q * l * .85, .03, { a: .004, s: .6 }); if (sec === 3) note(r, "soft", "square", n, t, q * l * .7, .011, { a: .004, s: .5 }); });
      if (lv > 1 && s % 4 === 2) note(r, "echo", "square", c[3] + 24, t, q * .5, .009);
    }
  };
  const SONG = { home, match, thunder, march, funk, surf, latin, chip };

  // ---------- 播放 ----------
  let want = null, cur = null, heat = 0, timer = 0;
  const step = (r, name, n, t, lv) => { const z = SONG[name], q = 15 / z.bpm, s = n % 16; z.play(r, Math.floor(n / 16) % z.bars, s, t + (s % 2 ? z.swing * q : 0), q, lv); return q; };
  function tick() {
    if (!cur || !ac || ac.state !== "running") return; const now = ac.currentTime, q = 15 / SONG[cur.name].bpm;
    if (cur.t < now - .02) { const k = Math.ceil((now + .05 - cur.t) / q); cur.n += k; cur.t += k * q; }   // 畫面卡住來不及排:直接跳過,不要一次全部擠出來
    while (cur.t < now + .55) { if (cur.n % 16 === 0) cur.lv = heat; step(cur.r, cur.name, cur.n, cur.t, cur.lv); cur.n++; cur.t += q; }
  }
  function fade() { if (!cur) return; const g = cur.r.g, t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .22); setTimeout(() => g.disconnect(), 2200); cur = null; }
  function play() {
    if (!ac) return; const name = vol.m && !off ? want : null; if ((cur && cur.name) === (name || undefined) || (!cur && !name)) return; fade(); if (name) { cur = { name, n: 0, lv: heat, t: ac.currentTime + .12, r: rig(ac, mus, SONG[name].bpm, SONG[name].v) }; tick(); } clearInterval(timer); if (cur) timer = setInterval(tick, 110);
  }
  function music(name) { want = name; if (!name || name === "home") heat = 0; play(); }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...vol, off })); } catch (_) {} };
  function mute(on) {                                                // 總開關:正在響的聲音也馬上切掉
    off = !!on; keep(); if (ac) { const g = out.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(off ? 0 : 1, t); } play();
  }
  function set(k, v) {
    vol[k] = Math.max(0, Math.min(100, Math.round(+v) || 0)); if (vol[k]) last[k] = vol[k]; keep();
    if (ac) (k === "m" ? mus : sfx).gain.setTargetAtTime(gainOf(k), ac.currentTime, .03); if (k === "m") play();
  }
  // 瀏覽器規定要先碰過畫面才能出聲;切到別的 App 就停
  ["pointerdown", "pointerup", "click", "touchend", "keydown"].forEach(e => addEventListener(e, wake, { capture: true, passive: true }));
  document.addEventListener("visibilitychange", () => { if (!ac) return; const p = document.hidden ? ac.suspend() : ac.resume(); if (p && p.catch) p.catch(() => {}); });

  return { snd, music, hush, mute, muted: () => off, set, get: k => vol[k], toggle(k) { set(k, vol[k] ? 0 : last[k] || BASE[k]); }, heat(n) { heat = n; },
    dbg: { SONG, state: () => ({ want, cur: cur && cur.name, n: cur && cur.n, lv: cur && cur.lv, heat, ac: ac && ac.state, mus: mus && mus.gain.value, sfx: sfx && sfx.gain.value, out: out && out.gain.value, node: out }),
      async render(name, lv, from, bars, rate = 32000) { const q = 15 / SONG[name].bpm, cx = new OfflineAudioContext(1, Math.ceil((bars * 16 * q + 1) * rate), rate), r = rig(cx, cx.destination, SONG[name].bpm, SONG[name].v); for (let i = 0; i < bars * 16; i++) step(r, name, from * 16 + i, .02 + i * q, lv); return cx.startRendering(); } } };
})();
