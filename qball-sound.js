// 職棒背號王的聲音:音效和音樂都用程式即時演奏,不用下載音檔。
// 音樂三首:home 主畫面(輕鬆)、match 比賽(緊張,局勢越緊配器越多)、thunder 雷鳴隊二壘或三壘有人時的應援曲。都是自己寫的。兩個音量和靜音開關存在這台裝置。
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
  const BIG = { hr: 1.6, launch: 1.9, space: 2.6, boom: 1.6, rare: .9 }; let hushed = false;     // 這些音效響的時候,音樂先讓開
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
    else if (k === "crash") { nz(0, 1.1, .8, 260); tone(130, 0, .9, "sine", .5, 32); } else if (k === "pop") { nz(0, .5, .6, 700); tone(520, 0, .1, "triangle", .12, 160); }
    else if (k === "tap") tone(700, 0, .05, "sine", .06); else if (k === "card") tone(500, 0, .16, "triangle", .1, 1100); else if (k === "rare") [659, 784, 988, 1319].forEach((f, i) => tone(f, i * .09, .22, "triangle", .1));
  }

  // 播動畫的時候背景音樂先降到幾乎聽不見
  function hush(on) { hushed = !!on; if (ac) { const g = duckG.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(on ? .06 : 1, t, on ? .12 : .5); } }

  // ---------- 樂器 ----------
  // 一首歌開始時先接好線:dry 直接出去、soft 和 dark 是比較悶的聲音、echo 有回音
  function rig(cx, out, bpm) {
    const g = cx.createGain(); g.gain.value = 1.6; g.connect(out); const lp = f => { const q = cx.createBiquadFilter(); q.type = "lowpass"; q.frequency.value = f; q.Q.value = .4; q.connect(g); return q; }, soft = lp(2400), dark = lp(1150), hp = cx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 6500; hp.connect(g);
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
  const SONG = { home, match, thunder };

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
    if (!ac) return; const name = vol.m && !off ? want : null; if ((cur && cur.name) === (name || undefined) || (!cur && !name)) return; fade(); if (name) { cur = { name, n: 0, lv: heat, t: ac.currentTime + .12, r: rig(ac, mus, SONG[name].bpm) }; tick(); } clearInterval(timer); if (cur) timer = setInterval(tick, 110);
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
      async render(name, lv, from, bars, rate = 32000) { const q = 15 / SONG[name].bpm, cx = new OfflineAudioContext(1, Math.ceil((bars * 16 * q + 1) * rate), rate), r = rig(cx, cx.destination, SONG[name].bpm); for (let i = 0; i < bars * 16; i++) step(r, name, from * 16 + i, .02 + i * q, lv); return cx.startRendering(); } } };
})();
