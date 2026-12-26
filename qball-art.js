// Q 版棒球的角色繪圖。所有人物都由這支程式即時畫出來,沒有用到圖片檔。
// 規則:眼睛永遠是兩個點、嘴巴是一條線,情緒只靠「眉毛、嘴巴、臉色」表現。
// 座標:腳底中央是 (0,0),往上是負的;一個人大約 92 單位高,頭佔一半以上。
const QB = (() => {
  const INK = "#2b2230", OL = 2.6;
  const SKIN = ["#ffdcb8", "#f3c08f", "#c98a5a", "#e2a874", "#74492f", "#ffe4d3", "#9c6645"], HAIR = ["#2f2630", "#7a4a2a", "#d9a441", "#8d8d98", "#a85f30"];
  const TEAM = {
    Y: { main: "#f8c81e", dark: "#c78f00", light: "#ffe88a", pants: "#fffaf0", shade: "#e6dccb", ch: "Y", ink: "#2b2230" },
    R: { main: "#ea4335", dark: "#b52a22", light: "#ff8f80", pants: "#fffaf0", shade: "#e6dccb", ch: "R", ink: "#fff" },
    C: { main: "#8f1d35", dark: "#5f1024", light: "#c65a70", pants: "#fffaf0", shade: "#e6dccb", ch: "C", ink: "#fff" },
    B: { main: "#2c6fd6", dark: "#1b4a9b", light: "#7db0f5", pants: "#fffaf0", shade: "#d3dce8", ch: "B", ink: "#fff" },
    G: { main: "#1f8f5a", dark: "#12623c", light: "#6ac795", pants: "#fffaf0", shade: "#d9e6dc", ch: "G", ink: "#fff" },
    O: { main: "#f47a20", dark: "#bd5307", light: "#ffb277", pants: "#fffaf0", shade: "#e6dccb", ch: "O", ink: "#fff" },
    red: { main: "#e8483f", dark: "#b82e2b", light: "#ff8a78", pants: "#fffaf0", shade: "#e6dccb", ch: "mochi" },
    blue: { main: "#2f7fd6", dark: "#1f5aa3", light: "#79b4f2", pants: "#f4f7fb", shade: "#d3dce8", ch: "onigiri" },
    ump: { main: "#3b3f4c", dark: "#262933", light: "#6b7080", pants: "#8b909d", shade: "#6d7280", ch: "" }
  };
  // 表情:b=[眉毛高度, 斜度(正=怒、負=八字), 彎度, 長度];m=嘴型;e=[點的寬, 高];look=臉色
  const FACE = {
    normal:  { n: "平常",   b: [0, 0, 1, 9],     m: "line",   e: [2.7, 3.7] },
    focus:   { n: "認真",   b: [2.5, 5, 0, 10],  m: "flat",   e: [2.7, 3.2] },
    smirk:   { n: "有自信", b: [0, 3, 0, 10],    m: "smirk",  e: [2.7, 3.5], uneven: 4 },
    happy:   { n: "開心",   b: [-3, -1, 3, 9],   m: "smile",  e: [2.7, 3.7], blush: 1 },
    joy:     { n: "超開心", b: [-4.5, -2, 4, 10],  m: "grin",   e: [2.9, 4.2], blush: 1 },
    nervous: { n: "緊張",   b: [-2, -5, 0, 8],   m: "wave",   e: [2.2, 2.8], sweat: 1 },
    angry:   { n: "生氣",   b: [3.5, 7, 0, 12],  m: "teeth",  e: [2.7, 3], tint: "#ff5a3c", vein: 1 },
    shock:   { n: "嚇到",   b: [-6, -2, 3, 8],   m: "o",      e: [1.7, 1.9], tint: "#7fb2ff", lines: 1 },
    sad:     { n: "失望",   b: [0, -6, 0, 9],    m: "frown",  e: [2.5, 3.2] },
    cry:     { n: "大哭",   b: [-1, -7, 0, 10],  m: "wail",   e: [2.5, 3], tears: 1, blush: 1 },
    tired:   { n: "累了",   b: [1, -3, 0, 9],    m: "tongue", e: [3.4, 1.3], sweat: 1 },
    calm:    { n: "沉著",   b: [.8, 2, .3, 9.5], m: "flat",  e: [2.7, 3.6] },
    glad:    { n: "親切",   b: [-1.5, -.5, 2, 9.5], m: "soft", e: [2.7, 3.7] },
    star:    { n: "明星",   b: [.5, 2.5, 0, 10], m: "smirk", e: [2.8, 3.8], tint: "#ffb45c", ta: .22, fire: 1 },
    fire:    { n: "燃燒",   b: [2, 8, 0, 13],    m: "shout",  e: [2.9, 3.8], tint: "#ff8a3c", fire: 1 }
  };

  let c;
  const rot = (p, a) => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const fs = (fill, w = OL) => { if (fill) { c.fillStyle = fill; c.fill(); } if (w) { c.strokeStyle = INK; c.lineWidth = w; c.stroke(); } };
  const oval = (x, y, rx, ry, fill, w = 0, a = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, 7); fs(fill, w); };
  // 有外框的粗線(手腳):p0 → p1,k = 往旁邊彎多少;t 可以只畫一段
  function limb(p0, p1, k, w, col, t0 = 0, t1 = 1, ol = OL) {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], L = Math.hypot(dx, dy) || 1, m = [(p0[0] + p1[0]) / 2 - dy / L * k, (p0[1] + p1[1]) / 2 + dx / L * k];
    const q = t => [(1 - t) ** 2 * p0[0] + 2 * t * (1 - t) * m[0] + t * t * p1[0], (1 - t) ** 2 * p0[1] + 2 * t * (1 - t) * m[1] + t * t * p1[1]];
    c.lineJoin = "round";
    [[w + ol * 2, INK], [w, col]].forEach(([lw, s]) => { if (lw === w + ol * 2 && !ol) return; c.lineCap = "round"; c.beginPath(); for (let i = 0; i <= 10; i++) { const r = q(t0 + (t1 - t0) * i / 10); i ? c.lineTo(...r) : c.moveTo(...r); } c.lineWidth = lw; c.strokeStyle = s; c.stroke(); });
    return q;
  }
  // 麻糬頭:比圓形方一點、下面寬一點
  let jaw = 0;                                                             // 下巴:正 = 尖、長一點,負 = 方、寬一點(每次畫頭時設定)
  function headPath(g = 0) {
    c.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = i / 48 * Math.PI * 2, C = Math.cos(a), S = Math.sin(a), n = 2 / 2.5;
      const x = Math.sign(C) * Math.abs(C) ** n * (31 + g) * (1 + .05 * S - (S > 0 ? jaw * S : 0)), y = Math.sign(S) * Math.abs(S) ** n * (26 + g) * (S > 0 ? 1 + jaw * .55 : 1);
      i ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.closePath();
  }

  // 張開的嘴:先塗裡面,再重畫一次外框
  function inside(path, paint) { c.save(); c.fillStyle = "#9c2f38"; c.fill(); c.clip(); paint(); c.restore(); path(); c.strokeStyle = INK; c.lineWidth = 2.5; c.lineJoin = "round"; c.stroke(); }
  function mouth(k, x, y) {
    c.lineCap = "round"; c.lineJoin = "round"; c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath();
    const P = (...p) => p.forEach((q, i) => i ? c.lineTo(x + q[0], y + q[1]) : c.moveTo(x + q[0], y + q[1]));
    const RED = "#9c2f38", TONG = "#ff8c8c";
    if (k === "line") { P([-5, 0], [5, 0]); c.stroke(); }
    else if (k === "flat") { P([-7, 0], [7, 0]); c.stroke(); }
    else if (k === "smirk") { c.moveTo(x - 6, y + 1); c.quadraticCurveTo(x + 3, y + 4, x + 9, y - 4); c.stroke(); }
    else if (k === "smile") { c.moveTo(x - 8, y - 2); c.quadraticCurveTo(x, y + 7, x + 8, y - 2); c.stroke(); }
    else if (k === "soft") { c.moveTo(x - 7, y - 1.5); c.quadraticCurveTo(x, y + 4.5, x + 7, y - 1.5); c.stroke(); }
    else if (k === "small") { P([-4, 0], [4, 0]); c.stroke(); }
    else if (k === "down") { c.moveTo(x - 6.5, y + 1.3); c.quadraticCurveTo(x, y - 1.5, x + 6.5, y + 1.3); c.stroke(); }
    else if (k === "lips") { c.moveTo(x - 6.8, y); c.quadraticCurveTo(x - 3, y - 4, x, y - 2.5); c.quadraticCurveTo(x + 3, y - 4, x + 6.8, y); c.quadraticCurveTo(x, y + 6.2, x - 6.8, y); c.closePath(); c.fillStyle = "rgba(168,82,64,.42)"; c.fill(); c.beginPath(); c.lineWidth = 2.2; P([-6.8, 0], [6.8, 0]); c.stroke(); }
    else if (k === "kiss") { oval(x, y, 4.6, 3.8, "#e58a8a", 2.2); c.beginPath(); c.lineWidth = 1.6; P([-1.8, 0], [1.8, 0]); c.stroke(); }
    else if (k === "tooth") { c.beginPath(); c.moveTo(x - 9.5, y - 4); c.quadraticCurveTo(x, y - 1.6, x + 9.5, y - 4); c.quadraticCurveTo(x + 8, y + 5.6, x, y + 5.6); c.quadraticCurveTo(x - 8, y + 5.6, x - 9.5, y - 4); c.closePath(); fs("#fff", 2.4); }
    else if (k === "frown") { c.moveTo(x - 7, y + 3); c.quadraticCurveTo(x, y - 5, x + 7, y + 3); c.stroke(); }
    else if (k === "wave") { c.moveTo(x - 9, y); c.bezierCurveTo(x - 6, y - 5, x - 4, y + 5, x - 1, y); c.bezierCurveTo(x + 2, y - 5, x + 4, y + 5, x + 8, y); c.stroke(); }
    else if (k === "o") oval(x, y + 1, 4, 5.5, RED, 2.4);
    else if (k === "grin") { const path = () => { c.beginPath(); c.moveTo(x - 11, y - 5); c.quadraticCurveTo(x, y - 2, x + 11, y - 5); c.quadraticCurveTo(x + 9, y + 9, x, y + 9); c.quadraticCurveTo(x - 9, y + 9, x - 11, y - 5); c.closePath(); }; path(); inside(path, () => oval(x, y + 9, 7, 5, TONG)); }
    else if (k === "wail") { c.moveTo(x - 10, y + 7); c.quadraticCurveTo(x - 9, y - 6, x, y - 6); c.quadraticCurveTo(x + 9, y - 6, x + 10, y + 7); c.quadraticCurveTo(x, y + 3, x - 10, y + 7); c.closePath(); fs(RED, 2.4); }
    else if (k === "shout") { const path = () => { c.beginPath(); c.moveTo(x - 9, y - 5); c.lineTo(x + 9, y - 5); c.lineTo(x + 6, y + 8); c.lineTo(x - 6, y + 8); c.closePath(); }; path(); inside(path, () => { c.fillStyle = "#fff"; c.fillRect(x - 10, y - 6, 20, 4.5); oval(x, y + 9, 6, 4, TONG); }); }
    else if (k === "teeth") { c.beginPath(); c.roundRect(x - 10, y - 4, 20, 8.5, 3.5); fs("#fff", 2.4); c.beginPath(); P([-10, .3], [10, .3]); [-4, 0, 4].forEach(i => { c.moveTo(x + i, y - 3); c.lineTo(x + i, y + 4); }); c.lineWidth = 1.3; c.stroke(); }
    else if (k === "tongue") { c.beginPath(); c.roundRect(x + 0, y, 6.5, 8, 3.2); fs(TONG, 2); c.beginPath(); c.lineWidth = 2.6; P([-7, 0], [8, 0]); c.stroke(); }
  }

  // 隊徽:麻糬(兩點一線)、飯糰
  // 六隊隊徽(都是自己畫的簡單造型,寬高約 18):工字、三色丸子串、L 字、盾牌、青蛙、老虎
  function emblem(k, x, y) {
    if (k && k.length > 1 && k.slice(-1) === "2") { const b = k.slice(0, -1); oval(x, y - .4, 12, 11.6, TEAM[b].main); c.save(); c.translate(x, y); c.scale(.82, .82); emblem(b, 0, 0); c.restore(); return; }   // 白色球衣:墊一塊球隊顏色,不然白色隊徽看不見
    if (k && k.length === 2 && k[1] === "P") return emblemP(k[0], x, y); if (k && k.length === 2) return emblemP(k, x, y);
    if (!k || k.length > 1) return emblem0(k, x, y);
    c.save(); c.translate(x, y); c.lineJoin = "round"; const W = "#fff", rr = (a, b, w, h, r) => { c.beginPath(); c.roundRect(a, b, w, h, r); c.fill(); }, poly = (pts, col) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fillStyle = col; c.fill(); };
    if (k === "Y") { c.fillStyle = INK; rr(-7.5, -7.5, 15, 4.2, 1.2); rr(-2.2, -5, 4.4, 10, .5); rr(-9, 3.3, 18, 4.4, 1.2); }
    if (k === "R") { c.strokeStyle = "#e9b36a"; c.lineCap = "round"; c.lineWidth = 2.1; c.beginPath(); c.moveTo(-9.8, 9.8); c.lineTo(9, -9); c.stroke(); [["#ffc4d2", 5.4], ["#fff", .1], ["#c9ea9f", -5.2]].forEach(([col, d]) => oval(d, -d, 3.8, 3.8, col)); }
    if (k === "C") poly([[-6.5, -8], [1.5, -8], [1.5, -5.4], [-.4, -5], [-.4, 4], [4.6, 4], [5, 1], [8, 1], [7.4, 8], [-6.5, 8], [-6.5, 5.6], [-4.8, 5], [-4.8, -5], [-6.5, -5.4]], W);
    if (k === "B") { const sh = (s, col) => { c.beginPath(); c.moveTo(0, -9 * s); c.quadraticCurveTo(4 * s, -6.6 * s, 8 * s, -6.6 * s); c.quadraticCurveTo(8.6 * s, 4 * s, 0, 9 * s); c.quadraticCurveTo(-8.6 * s, 4 * s, -8 * s, -6.6 * s); c.quadraticCurveTo(-4 * s, -6.6 * s, 0, -9 * s); c.fillStyle = col; c.fill(); }; sh(1, W); sh(.72, "#1b4a9b"); c.fillStyle = W; rr(-1.2, -5.4, 2.4, 10.4, .6); rr(-4.6, -2.6, 9.2, 2.4, .6); }
    if (k === "G") { oval(-4.7, -4.4, 3.5, 3.5, W); oval(4.7, -4.4, 3.5, 3.5, W); oval(0, 1.8, 9, 6.6, W); oval(-4.7, -4.2, 1.6, 1.6, INK); oval(4.7, -4.2, 1.6, 1.6, INK); oval(-1.3, -.6, .55, .55, INK); oval(1.3, -.6, .55, .55, INK); c.strokeStyle = INK; c.lineWidth = 1.5; c.lineCap = "round"; c.beginPath(); c.moveTo(-5, 2.6); c.quadraticCurveTo(0, 6.8, 5, 2.6); c.stroke(); }
    if (k === "O") { oval(-6, -5.6, 3, 3, W); oval(6, -5.6, 3, 3, W); oval(0, .6, 9, 7.8, W); c.strokeStyle = INK; c.lineCap = "round"; c.lineWidth = 1.7; c.beginPath(); [[0, -6.4, 0, -3.4], [-3, -5.8, -2.2, -3.6], [3, -5.8, 2.2, -3.6], [-8.2, .6, -5.8, 1], [8.2, .6, 5.8, 1], [-7.6, 3.6, -5.6, 3.2], [7.6, 3.6, 5.6, 3.2]].forEach(l => { c.moveTo(l[0], l[1]); c.lineTo(l[2], l[3]); }); c.stroke(); oval(-3, 0, 1.1, 1.4, INK); oval(3, 0, 1.1, 1.4, INK); c.lineWidth = 1.3; c.beginPath(); c.moveTo(-2, 4.2); c.lineTo(2, 4.2); c.stroke(); }
    c.restore();
  }
  // 職棒聯盟電腦隊的隊徽(也是自己畫的):象、龍、猿、武將頭盔、鷹、獅
  function emblemP(k, x, y) {
    c.save(); c.translate(x, y - .8); c.scale(.9, .9); c.lineJoin = c.lineCap = "round"; const W = "#fff", GOLD = "#ffd24a", eyes = (d, h, r = 1.15) => { oval(-d, h, r, r * 1.25, INK); oval(d, h, r, r * 1.25, INK); };
    const shape = (d, col, w = 0) => { const p = new Path2D(d); if (w) { c.strokeStyle = INK; c.lineWidth = w; c.stroke(p); } c.fillStyle = col; c.fill(p); }, line = (d, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.stroke(new Path2D(d)); };
    if (k === "Y") {
      [-1, 1].forEach(s => { oval(s * 6.4, -2.4, 4.4, 5.6, W, 1.8); oval(s * 6.7, -2, 2.4, 3.5, "#ffc2cf"); });
      line("M0 1 Q-.6 7.6 4.6 7.4", INK, 6.2); oval(0, -2.4, 5.7, 6, W, 1.8); line("M0 1 Q-.6 7.6 4.6 7.4", W, 4.2); line("M-1.6 3.6 L1.2 3.4 M-1 5.8 L1.4 5", INK, .8); eyes(2.8, -2.8);
    }
    if (k === "O") { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; oval(Math.cos(a) * 7.2, Math.sin(a) * 7, 2.9, 2.9, "#7a3410"); } oval(0, 0, 7.6, 7.4, "#7a3410"); [-1, 1].forEach(s => oval(s * 4.4, -4.6, 1.9, 1.9, W)); oval(0, .5, 5.9, 5.6, W); eyes(2.5, -.6, 1); shape("M-1.7 1.2 L1.7 1.2 L0 3 Z", INK); line("M-2.2 4 Q-1 4.9 0 3.2 Q1 4.9 2.2 4", INK, 1.1); }
    if (k === "C") { [-1, 1].forEach(s => { oval(s * 7.4, .2, 2.9, 3.2, W); oval(s * 7.4, .2, 1.4, 1.7, "#f0b48c"); }); oval(0, -.6, 7.1, 7.8, W); shape("M0 -3.8 C-2 -6 -5.6 -4.6 -5 -.6 C-4.8 1.2 -5.6 2.4 -5 4.4 C-4 7.8 4 7.8 5 4.4 C5.6 2.4 4.8 1.2 5 -.6 C5.6 -4.6 2 -6 0 -3.8 Z", "#f0b48c"); eyes(2.3, -1.4, 1.1); oval(-.8, 2, .5, .6, INK); oval(.8, 2, .5, .6, INK); line("M-2.6 4.2 Q0 6.2 2.6 4.2", INK, 1.2); }
    if (k === "B") { shape("M-6 0 L-10 7 L-5 6.4 Z M6 0 L10 7 L5 6.4 Z", "#cfe0f8"); shape("M-5.6 -1 L5.6 -1 L5 5 C4 9 -4 9 -5 5 Z", "#ffdcb8"); shape("M-7.4 -.6 C-7.6 -9 7.6 -9 7.4 -.6 Z", W); shape("M-8.8 -1.6 L8.8 -1.6 L8 1.2 L-8 1.2 Z", "#163470"); shape("M-1.4 -3 C-6 -3.2 -8.4 -6 -8.2 -10.4 C-6.4 -7 -3.6 -5.8 0 -5.8 C3.6 -5.8 6.4 -7 8.2 -10.4 C8.4 -6 6 -3.2 1.4 -3 Z", GOLD); oval(0, -4.2, 1.8, 1.8, "#e8483f"); line("M-3.8 2.2 L-1.4 3.1 M3.8 2.2 L1.4 3.1", INK, 1.2); eyes(2.3, 4, .8); line("M-1.4 6.4 L1.4 6.4", INK, 1.1); }
    if (k === "R") { shape("M-4 -4 L-11 -5.4 L-7.6 -1.6 L-11.4 -.4 L-7.8 2 L-11 5 L-6 5.4 Z", GOLD); shape("M-1.6 -5 C-4 -6 -6.4 -7.4 -8.4 -10.4 C-3.6 -10 -.4 -8.4 1.6 -5 Z", GOLD); shape("M-3 -5.8 C-1 -6.6 1 -5.6 2 -4.2 L5.6 -4 C6.4 -5.8 9 -5.6 9.8 -3.6 C10.2 -2 9.8 -.4 9 .6 L8.2 3 L7 1 L5 1.2 L4.2 3 L3.2 1.4 L.6 2 L4 4.2 L4.8 2.8 L5.6 4.2 L8 3.8 C8 6.6 5 7.8 1 7 C-1 6.8 -1.6 7.6 -1.6 8.8 L-7.6 8.8 C-9 3 -8 -3.6 -3 -5.8 Z", W); line("M-2.4 -3.8 L1.8 -2.2", INK, 1.6); oval(.2, -1.7, 1.1, 1.1, INK); oval(7.8, -2.9, .7, .6, INK); }
    // 日本聯盟:虎、戴頭帶的狐狸、牛、星星、展翅的鷹、戴頭盔的巨人
    if (k === "YJ") { [-1, 1].forEach(s => oval(s * 6, -6, 3, 3, "#f59a1d", 1.5)); oval(0, .2, 8.8, 8, "#f59a1d", 1.5); [-1, 1].forEach(s => oval(s * 2.6, 3.2, 3.5, 3, W)); shape("M0 -7.6 L1.2 -3.8 L-1.2 -3.8 Z M-3.6 -7 L-1.9 -4 L-4 -4.4 Z M3.6 -7 L1.9 -4 L4 -4.4 Z M-8.6 -.6 L-5.6 .4 L-8.6 1.4 Z M8.6 -.6 L5.6 .4 L8.6 1.4 Z M-7.8 3.4 L-5.4 3 L-6.6 5.4 Z M7.8 3.4 L5.4 3 L6.6 5.4 Z", INK); line("M-4.8 -2.8 L-1.8 -1.6 M4.8 -2.8 L1.8 -1.6", INK, 1.4); eyes(3, -.4, .95); shape("M-1.6 1.4 L1.6 1.4 L0 3 Z", INK); shape("M-3.4 4 L3.4 4 C3 7.6 -3 7.6 -3.4 4 Z", "#c8322b"); shape("M-3 4 L-1.6 4 L-2.2 5.8 Z M3 4 L1.6 4 L2.2 5.8 Z", W); }
    if (k === "RJ") { shape("M-8 -9.6 L-1.4 -5 L-7.6 .4 Z M8 -9.6 L1.4 -5 L7.6 .4 Z", "#f08a2c"); shape("M-6.8 -7.2 L-3.6 -4.8 L-6.6 -2.4 Z M6.8 -7.2 L3.6 -4.8 L6.6 -2.4 Z", INK); shape("M0 -6.6 C5 -6.6 8 -3 9.4 2.4 C6 4 3 9 0 9 C-3 9 -6 4 -9.4 2.4 C-8 -3 -5 -6.6 0 -6.6 Z", "#f08a2c"); shape("M-9.2 2.2 C-5 1 -2 2 0 5 C2 2 5 1 9.2 2.2 C6 4 3 9 0 9 C-3 9 -6 4 -9.2 2.2 Z", W); shape("M-7.4 -3.6 L7.4 -3.6 L8.2 -1 L-8.2 -1 Z", W); oval(0, -2.3, 1.2, 1.2, "#e8483f"); line("M-5 .4 L-2.4 1.6 M5 .4 L2.4 1.6", INK, 1.7); oval(0, 7.6, 1.5, 1.2, INK); }
    if (k === "CJ") { shape("M-4.6 -4 C-7.6 -3.4 -9 -5.4 -8.4 -9.4 C-11.6 -6 -11.4 -.4 -5.4 -.4 Z M4.6 -4 C7.6 -3.4 9 -5.4 8.4 -9.4 C11.6 -6 11.4 -.4 5.4 -.4 Z", GOLD); shape("M-5 -.6 L-9.4 1 L-5.4 2.8 Z M5 -.6 L9.4 1 L5.4 2.8 Z", "#c43a3a"); shape("M-5 -4.6 C-3 -6.4 3 -6.4 5 -4.6 C6.4 -1 4.6 2 4.4 5 C4 9.4 -4 9.4 -4.4 5 C-4.6 2 -6.4 -1 -5 -4.6 Z", "#c43a3a"); oval(0, 5.6, 4.7, 3.5, "#f3c9a0"); line("M-4.4 -1.8 L-1.4 -.4 M4.4 -1.8 L1.4 -.4", W, 1.6); oval(-2.7, .6, .95, .95, W); oval(2.7, .6, .95, .95, W); oval(-1.7, 4.8, .8, .8, INK); oval(1.7, 4.8, .8, .8, INK); c.beginPath(); c.arc(0, 6.6, 2.2, .3, Math.PI - .3); c.strokeStyle = GOLD; c.lineWidth = 1.3; c.stroke(); }
    if (k === "BJ") { const st = r => { let d = ""; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .52 : r; d += (i ? "L" : "M") + Math.cos(a) * q + " " + (Math.sin(a) * q + .8); } return d + "Z"; }; line(st(9.6), W, 2.6); shape(st(9.6), W); shape(st(7.6), GOLD); eyes(1.8, .2, .95); line("M-1.8 2.8 Q0 4.6 1.8 2.8", INK, 1.2); }
    if (k === "GJ") { [-1, 1].forEach(s => { c.save(); c.scale(s, 1); shape("M.6 -1.6 C4 -3 7 -5.6 11 -8 C11.2 -5.6 10.4 -4 9.6 -3 L10.4 -2.6 C9.6 -.8 8.8 0 7.8 .6 L8.4 1.4 C6.6 3.2 3.6 3.6 .6 3.4 Z", GOLD); line("M3.4 .8 L6.4 -1 M3.6 -.8 L7.6 -3.6", "#b57a00", .9); c.restore(); }); shape("M-2.8 2 L2.8 2 L4.4 9 L1.6 7.8 L0 9.6 L-1.6 7.8 L-4.4 9 Z", GOLD); oval(0, .6, 2.9, 4, GOLD); oval(0, -4.4, 3, 3, W); shape("M-1.1 -4.2 L1.1 -4.2 L0 -1.6 Z", "#f08a2c"); line("M-2.4 -5.6 L-.8 -4.8 M2.4 -5.6 L.8 -4.8", INK, 1); }
    if (k === "OJ") { line("M-6.4 -3.6 C-6 -11 6 -11 6.4 -3.6", "#33303a", 3.6); shape("M-7 -1.6 C-7 -9 7 -9 7 -1.6 L7 5 L3.4 8.8 L1.4 8.8 L1.4 1.8 L-1.4 1.8 L-1.4 8.8 L-3.4 8.8 L-7 5 Z", W); shape("M-1.4 1.8 L1.4 1.8 L1.4 8.8 L-1.4 8.8 Z", "#33303a"); shape("M-5.4 -.8 L-1.4 .4 L-1.4 2.6 L-4.6 2.2 Z M5.4 -.8 L1.4 .4 L1.4 2.6 L4.6 2.2 Z", "#33303a"); oval(-3, 1.1, .7, .7, GOLD); oval(3, 1.1, .7, .7, GOLD); line("M0 -7 L0 -1.4", "#d8d2c4", 1.4); }
    // 高階聯盟:大蝦、翅膀、牛仔、噴氣的牛、海浪、彗星
    const arc = (x, y, r, a, b, col, w) => { c.beginPath(); c.arc(x, y, r, a, b); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
    if (k === "YT") { line("M-5.6 -5.8 C-9.4 -8.6 -11 -5 -9.8 -.6 M-6 -4.4 C-8.4 -4.8 -8.8 -2 -7.8 1.4", INK, 1.2); line("M-3 -.8 L-4.2 2 M-.8 -.4 L-1.8 2.2 M1.2 .4 L-.2 2.6", INK, 1.5); shape("M-.8 6 L-4.6 3.8 L-8.6 4.6 L-6.6 7 L-7.6 9.8 L-3.6 9.2 Z", "#ff9d7e", 2.6); shape("M-8.4 -3 C-6.6 -7.8 -2.6 -9 1.4 -8.6 C7 -8 9.8 -4 9.4 .6 C9 6 4.4 9.4 -1.2 8.8 C-2 7.6 -2 6.2 -1.2 5.2 C2 5.6 4.2 4 4.2 1.6 C4.2 -.8 2 -1.6 -.6 -1.4 C-3.6 -1.2 -6 -1.6 -8.4 -3 Z", W, 2.6); line("M2.6 -7.6 L1.8 -2.4 M6.8 -5.4 L3.8 -1 M8.6 -.6 L4.6 .8 M7 4.6 L4 2.8 M2.8 7.6 L2 5.2", "#e8604f", 1.4); oval(-3.4, -5, 1.15, 1.3, INK); }
    if (k === "RT") { [-1, 1].forEach(s => { c.save(); c.scale(s, 1); shape("M1.4 3.6 C2 -2 5 -6.6 11 -8 C11 -5.6 10.4 -4.2 9.4 -3 C10 -3 10 -2.8 10 -2.6 C9.6 -.8 8.8 .2 7.6 1 C8.2 1 8.2 1.2 8 1.6 C7 3.4 5.6 4 4.4 4.4 C4.2 5.4 2.8 6 1.4 5.8 Z", W); line("M3.8 1.8 C5 -1 6.6 -2.6 8.8 -3.4 M3.6 3.4 C5 1.8 6 1 7.2 .8", "#d92b34", .9); c.restore(); }); oval(0, 1.6, 3.7, 3.7, W, 1.3); line("M-2.4 -.6 Q-.6 1.6 -2.4 3.8 M2.4 -.6 Q.6 1.6 2.4 3.8", "#d92b34", 1); }
    if (k === "CT") { shape("M-5.4 -1 L5.4 -1 L5 4 C4 8 -4 8 -5 4 Z", "#ffdcb8"); shape("M-5.6 4 L5.6 4 L3.4 7.4 L0 9.6 L-3.4 7.4 Z", "#d8392f"); eyes(2.2, 1.8, .95); line("M-3.8 -.2 L-1.4 .4 M3.8 -.2 L1.4 .4", INK, 1.2); shape("M-10.4 -4.4 C-8 -2.6 -6 -2.6 -5.2 -3 C-5.2 -7.4 -4 -9.6 -2 -9.4 C-1 -9.2 -.6 -8.6 0 -8.6 C.6 -8.6 1 -9.2 2 -9.4 C4 -9.6 5.2 -7.4 5.2 -3 C6 -2.6 8 -2.6 10.4 -4.4 C8.6 .8 -8.6 .8 -10.4 -4.4 Z", W); line("M-5 -3.2 Q0 -1.6 5 -3.2", "#d8392f", 1.5); }
    if (k === "BT") { shape("M-4 -3.4 C-7 -2.8 -8.6 -4.4 -8.2 -8 C-12 -5.6 -11.6 1 -4.6 .6 Z M4 -3.4 C7 -2.8 8.6 -4.4 8.2 -8 C12 -5.6 11.6 1 4.6 .6 Z", GOLD); shape("M-4.4 .4 L-9 2.2 L-5 3.8 Z M4.4 .4 L9 2.2 L5 3.8 Z", W); shape("M-4.8 -3.6 C-4 -5.4 -2 -6.4 0 -8 C2 -6.4 4 -5.4 4.8 -3.6 C6 0 4.4 3 4 5.6 C3.6 8.6 -3.6 8.6 -4 5.6 C-4.4 3 -6 0 -4.8 -3.6 Z", W); shape("M-3.8 4.6 C-2 3 2 3 3.8 4.6 C4 8.8 -4 8.8 -3.8 4.6 Z", "#ffb38a"); line("M-4.2 -.8 L-1.2 .8 M4.2 -.8 L1.2 .8", INK, 1.5); oval(-2.6, 1.6, .9, 1, INK); oval(2.6, 1.6, .9, 1, INK); oval(-1.5, 5.6, .7, .8, INK); oval(1.5, 5.6, .7, .8, INK); line("M-5.6 6.4 L-8.4 7.4 M-5.4 8 L-7.4 9.4 M5.6 6.4 L8.4 7.4 M5.4 8 L7.4 9.4", W, 1.3); }
    if (k === "GT") { shape("M-10 7.6 C-9.6 -2 -5 -8.6 2.6 -8.4 C7.6 -8 10 -4.4 9 -.4 C7.8 -3 4.6 -3.8 2.4 -2 C.2 0 1.2 3.4 4 4.4 C6.4 5.2 8.6 4.6 10 3.8 L10 7.6 Z", W); line("M-6.6 6 C-6.2 -.6 -3.6 -5 1.4 -5.8 M-3 6 C-3.4 2 -2.4 -1.4 0 -3.4", "#6fd0d4", 1.6); oval(7.6, -.2, 1.2, 1.2, W); oval(5.2, 1, .9, .9, W); line("M-9.4 8.4 Q-6.6 6.6 -3.8 8.4 T1.8 8.4 T8.6 8.4", W, 1.5); }
    if (k === "OT") { shape("M-10.4 -8.6 C-5 -7.6 -.4 -5 4.6 -4 L-1.6 6.8 C-3.4 2.6 -6 -.6 -9.4 -2.6 L-5.4 -2.8 C-7 -5 -8.6 -7 -10.4 -8.6 Z", "#ff8b3d"); shape("M-7 -5.6 C-3 -4.4 0 -3 3 -2 L-.6 4.6 C-2 .8 -4.4 -2.6 -7 -5.6 Z", W); oval(3.2, 2.4, 6.1, 6.1, GOLD); eyes(0, 1.6, 0); oval(1.4, 1.6, .95, 1.25, INK); oval(5.6, 1.6, .95, 1.25, INK); line("M1.8 4.6 Q3.6 6.4 5.4 4.6", INK, 1.2); }
    // 大聯盟:啤酒杯、交叉的斧頭、鐘、騎士棋、戴墨鏡的太陽、公雞
    if (k === "YM") { arc(6, 2, 3, -1.4, 1.4, INK, 4.2); arc(6, 2, 3, -1.4, 1.4, W, 1.8); c.beginPath(); c.roundRect(-6.4, -3.6, 12, 12.4, 2); c.fillStyle = "#e8841a"; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.7; c.stroke(); [INK, W].forEach((col, i) => [[-5, -4.6, 3], [-1.6, -6.4, 3.4], [2.4, -5.8, 3.2], [5, -4, 2.6], [-4.4, -1.6, 1.9]].forEach(q => oval(q[0], q[1], q[2] + (i ? 0 : 1.2), q[2] + (i ? 0 : 1.2), col))); c.fillStyle = W; c.fillRect(-5, -5, 10, 2.6); oval(-2.4, 2, .95, 1.25, INK); oval(1.8, 2, .95, 1.25, INK); line("M-2 4.8 Q-.3 6.6 1.4 4.8", INK, 1.2); }
    if (k === "RM") [-1, 1].forEach(s => { c.save(); c.scale(s, 1); line("M-6.6 9 L5 -8", INK, 3.6); line("M-6.6 9 L5 -8", "#e0a45c", 2); shape("M1.6 -6.6 L4.8 -3 C6.4 -1.4 9.6 -.6 10.6 -2.4 C10.8 -5.6 8 -9.4 4.6 -10 C3 -9.4 3.6 -7.8 1.6 -6.6 Z", W, 1.6); c.restore(); });
    if (k === "CM") { oval(0, 6.8, 2, 2, "#e09b1e"); shape("M-1.6 -8.2 L1.6 -8.2 L1.6 -6.4 C5 -5.6 5.2 -2 5.6 1 C6 3.2 7 4.4 8.4 5.6 L8.4 7 L-8.4 7 L-8.4 5.6 C-7 4.4 -6 3.2 -5.6 1 C-5.2 -2 -5 -5.6 -1.6 -6.4 Z", GOLD); line("M-5.4 2.4 L5.6 2.4", "#b57a00", 1.2); line("M1 7 L2 4.6 L.6 3 L1.8 .8 L.8 -1", "#5a2a10", 1.3); shape("M-6.6 -10 L6.6 -10 L6.6 -7.8 L-6.6 -7.8 Z", "#a9683a"); }
    if (k === "BM") { shape("M-6.4 9 L-6.4 6.8 L-4.4 6 C-4.6 2.4 -1 .8 -.6 -1.6 C-2.6 -.4 -4 .2 -5.4 1.2 C-7.4 1.8 -8.6 -.2 -7.6 -1.8 C-5.4 -4 -5 -7 -1.4 -8 L-.6 -10.4 L1.6 -8 C7.2 -6.6 7.8 0 5.6 6 L7.4 6.8 L7.4 9 Z", W); line("M2 -5.6 C5 -4 5.2 .4 3.6 5", "#1558b0", 1.4); oval(-2.2, -4.6, 1, 1, INK); oval(-6.4, -.6, .55, .55, INK); line("M-5 6.8 L6 6.8", "#1558b0", 1.1); }
    if (k === "GM") { for (let i = 0; i < 10; i++) { c.save(); c.rotate(i * Math.PI / 5); shape("M-2.2 -6.4 L0 -10.8 L2.2 -6.4 Z", "#ff9d2e"); c.restore(); } oval(0, 0, 7, 7, GOLD, 1.2); shape("M-6.6 -2.4 L6.6 -2.4 L6 .4 C5.4 2 1.6 2 1 -.6 L-1 -.6 C-1.6 2 -5.4 2 -6 .4 Z", INK); line("M-4.8 -1.4 L-3.6 -.2 M2.2 -1.4 L3.4 -.2", W, .9); line("M-2.6 3.4 Q0 5.6 2.6 3.4", INK, 1.3); }
    if (k === "OM") { shape("M-5.6 -4.4 C-7.6 -7 -5.6 -9.4 -3.6 -7.8 C-3.4 -10.8 0 -11 .4 -8.4 C2.4 -10.4 5 -8.4 3.6 -5 Z", "#e8483f"); shape("M-7.4 9 C-8 2 -7.6 -6.4 -.6 -6.6 C3.8 -6.6 5.4 -3.4 5 .2 C4.8 3.4 5.4 6 7 9 L4 7.6 L2 9.4 L-.6 7.6 L-3 9.4 L-5 7.6 Z", W); shape("M4.4 -3.4 L10 -.8 L4.6 1 Z", GOLD); shape("M3.6 1 C6.4 1.2 6.4 5.6 4.4 5.8 C2.6 5.6 2.6 2.4 3.6 1 Z", "#e8483f"); oval(1.4, -2.2, 1.15, 1.35, INK); line("M-.8 -4.4 L2.8 -3.6", INK, 1.3); }
    if (k === "G") { shape("M-9.4 8.4 C-9.6 0 -7.4 -8.4 .6 -8.4 C4.4 -8.4 6.4 -6 6.6 -3 L2.4 2.4 C2.6 4 3.4 5.4 5 6.6 L1.4 6.2 L1.8 8.8 L-1.8 7 L-3 9.4 L-5.4 7.2 Z", W); shape("M3 -4.4 C7.4 -5.6 10.4 -2.4 9 3.4 C7.8 1.2 5.6 .8 2.4 1.4 Z", GOLD); line("M3 -1.2 L7.6 -.8", "#b57a00", 1); line("M-2 -5 L3.2 -3.6", INK, 1.7); oval(1, -2.6, 1.2, 1.2, INK); }
    c.restore();
  }
  function emblem0(k, x, y) {
    if (k === "mochi") { c.beginPath(); c.moveTo(x - 9, y + 4); c.bezierCurveTo(x - 10, y - 8, x + 10, y - 8, x + 9, y + 4); c.quadraticCurveTo(x, y + 8, x - 9, y + 4); fs("#fff", 0); oval(x - 3.2, y + .4, 1.1, 1.4, INK); oval(x + 3.2, y + .4, 1.1, 1.4, INK); c.fillStyle = INK; c.fillRect(x - 1.8, y + 3, 3.6, 1.1); }
    if (k === "onigiri") { c.beginPath(); c.moveTo(x - 2, y - 6); c.quadraticCurveTo(x, y - 8, x + 2, y - 6); c.lineTo(x + 9, y + 4); c.quadraticCurveTo(x + 9, y + 7, x + 6, y + 7); c.lineTo(x - 6, y + 7); c.quadraticCurveTo(x - 9, y + 7, x - 9, y + 4); c.closePath(); fs("#fff", 0); c.fillStyle = INK; c.fillRect(x - 3.4, y + 1.2, 6.8, 5.8); }
  }
  // 帽子下面、頭後面露出來的長髮
  function mane(k, x0, col, col2) {
    if (k === "dread") return [-1, 1].forEach(s => [[20, 27, 36], [25, 32, 39], [29, 37, 37], [32, 41, 31]].forEach(([a, b, y], i) => {
      const line = (st, w, d) => { c.beginPath(); c.moveTo(x0 + s * a, -8); c.quadraticCurveTo(x0 + s * (b + 2), 8, x0 + s * b, y); c.strokeStyle = st; c.lineWidth = w; c.lineCap = d ? "butt" : "round"; c.setLineDash(d || []); c.lineDashOffset = i * 2.5; c.stroke(); c.setLineDash([]); };
      line(INK, 7.4); line(col, 4.2); line(col2 || "rgba(255,255,255,.28)", col2 ? 4.2 : 2.6, col2 ? [3.6, 3.6] : [1.2, 3.4]);
    }));
    [-1, 1].forEach(s => {
      const P = (x, y) => [x0 + s * x, y]; c.beginPath(); c.moveTo(...P(20, -10));
      if (k === "side") { c.quadraticCurveTo(...P(42, -12), ...P(38, 3)); c.lineTo(...P(24, 6)); }
      if (k === "tail") { c.lineTo(...P(33, 6)); c.quadraticCurveTo(...P(35, 18), ...P(31, 26)); c.lineTo(...P(27, 22)); c.lineTo(...P(22, 26)); c.lineTo(...P(18, 16)); }
      if (k === "long") { c.lineTo(...P(34, -2)); c.quadraticCurveTo(...P(40, 16), ...P(36, 36)); c.lineTo(...P(31, 31)); c.lineTo(...P(26, 36)); c.lineTo(...P(18, 22)); }
      if (k === "spike") { c.lineTo(...P(34, 0)); c.quadraticCurveTo(...P(35, 12), ...P(42, 18)); c.lineTo(...P(35, 19)); c.quadraticCurveTo(...P(36, 25), ...P(41, 29)); c.quadraticCurveTo(...P(30, 32), ...P(18, 20)); }
      if (k === "curl") { c.lineTo(...P(34, -4)); [[42, 4, 37, 10], [46, 14, 39, 20], [45, 29, 35, 30], [31, 39, 25, 30], [18, 32, 18, 20]].forEach(q => c.quadraticCurveTo(...P(q[0], q[1]), ...P(q[2], q[3]))); }
      c.closePath(); c.lineJoin = "round"; fs(col, OL);
    });
  }
  // 鬍子(畫在嘴巴之前)
  function whiskers(k, x, l, r, col) {
    const soft = (a, f) => { c.save(); c.globalAlpha *= a; f(); c.restore(); };
    if (k === "big") { l = Math.max(l, -31); r = Math.min(r, 32); c.beginPath(); c.moveTo(l + 3, 9); c.quadraticCurveTo(l + 1, 30, x - 11, 36); c.quadraticCurveTo(x, 40.5, x + 11, 36); c.quadraticCurveTo(r - 1, 32, r - 3, 9); c.quadraticCurveTo(r - 6, 20, x + 12, 20); c.lineTo(x - 12, 20); c.quadraticCurveTo(l + 6, 20, l + 3, 9); c.closePath(); fs(col, OL); }
    if (k === "full" || k === "big") { c.save(); headPath(-.6); c.clip(); c.beginPath(); c.moveTo(-44, -2); c.lineTo(l + 4, -2); c.quadraticCurveTo(l + 6, 15.5, x - 12, 13.5); c.quadraticCurveTo(x, 7, x + 12, 13.5); c.quadraticCurveTo(r - 6, 15.5, r - 4, -2); c.lineTo(44, -2); c.lineTo(44, 44); c.lineTo(-44, 44); c.closePath(); c.fillStyle = col; c.fill(); c.restore(); }
    if (k === "fade") soft(.55, () => { headPath(-.6); c.clip(); c.beginPath(); c.moveTo(-44, 3); c.lineTo(l + 5, 3); c.quadraticCurveTo(l + 8, 14, x - 13, 13.5); c.quadraticCurveTo(x, 8, x + 13, 13.5); c.quadraticCurveTo(r - 8, 14, r - 5, 3); c.lineTo(44, 3); c.lineTo(44, 44); c.lineTo(-44, 44); c.closePath(); c.fillStyle = col; c.fill(); });
    if (k === "strap") { c.save(); headPath(-.6); c.clip(); c.beginPath(); c.moveTo(-44, 0); c.lineTo(l + 4, 0); c.quadraticCurveTo(l + 6, 17, x - 10, 21.5); c.quadraticCurveTo(x, 23, x + 10, 21.5); c.quadraticCurveTo(r - 6, 17, r - 4, 0); c.lineTo(44, 0); c.lineTo(44, 44); c.lineTo(-44, 44); c.closePath(); c.fillStyle = col; c.fill(); c.restore(); }
    if (k === "mus") { c.beginPath(); c.moveTo(x, 9.4); c.quadraticCurveTo(x + 6, 7.6, x + 10.5, 13); c.quadraticCurveTo(x + 11.5, 15.4, x + 9.6, 16); c.quadraticCurveTo(x + 5, 12.6, x, 13.4); c.quadraticCurveTo(x - 5, 12.6, x - 9.6, 16); c.quadraticCurveTo(x - 11.5, 15.4, x - 10.5, 13); c.quadraticCurveTo(x - 6, 7.6, x, 9.4); c.closePath(); c.fillStyle = col; c.fill(); }
    if (k === "goat" || k === "ring") { c.beginPath(); c.moveTo(x - 7.5, 22.5); c.quadraticCurveTo(x - 8.5, 32, x, 32.5); c.quadraticCurveTo(x + 8.5, 32, x + 7.5, 22.5); c.quadraticCurveTo(x, 24.5, x - 7.5, 22.5); c.closePath(); c.fillStyle = col; c.fill(); }
    if (k === "ring") { c.strokeStyle = col; c.lineWidth = 3; c.lineCap = "round"; c.beginPath(); c.moveTo(x - 8, 24); c.quadraticCurveTo(x - 15, 17, x - 9, 11); c.quadraticCurveTo(x, 8, x + 9, 11); c.quadraticCurveTo(x + 15, 17, x + 8, 24); c.stroke(); }
    if (k === "tuft") soft(.85, () => oval(x, 24.2, 3.4, 2, col));
    if (k === "tash") soft(.7, () => { c.strokeStyle = col; c.lineWidth = 2; c.lineCap = "round"; c.beginPath(); c.moveTo(x - 6.5, 12.6); c.quadraticCurveTo(x - 3, 10.8, x, 11.6); c.quadraticCurveTo(x + 3, 10.8, x + 6.5, 12.6); c.stroke(); });
    if (k === "stub") { soft(.17, () => { headPath(-.6); c.clip(); c.beginPath(); c.moveTo(-44, 12); c.lineTo(l + 6, 12); c.quadraticCurveTo(x - 17, 18, x - 11, 12); c.quadraticCurveTo(x, 8, x + 11, 12); c.quadraticCurveTo(x + 17, 18, r - 6, 12); c.lineTo(44, 12); c.lineTo(44, 44); c.lineTo(-44, 44); c.closePath(); c.fillStyle = col; c.fill(); }); soft(.5, () => [[-13, 20], [-9, 22.4], [9, 22.4], [13, 20], [-4, 24], [4, 24]].forEach(p => oval(x + p[0], p[1], .8, .8, col))); }
  }
  // 頭:原點在頭的中心。o.like:照球員特徵畫的細節(qball-looks.js)。turn:-1(往左看)~ 1(往右看);back:背面
  function head(o) {
    const f = FACE[o.face] || FACE.normal, T = TEAM[o.team] || TEAM.red, skin = SKIN[o.skin || 0], hair = HAIR[o.hair || 0], turn = o.turn || 0, at = Math.abs(turn), sg = turn < 0 ? -1 : 1, fx = turn * 15;
    const hat = o.hat || "cap", K = o.like || {}, es = K.x || 1, pale = (o.hair || 0) > 3;
    jaw = K.j || 0; if (K.w) c.scale(K.w, 1); if (K.mane) mane(K.mane, -fx * .45, K.g != null && K.mane !== "dread" ? HAIR[K.g] : hair, K.g != null ? HAIR[K.g] : null);
    if (f.fire && !o.back) [[-21, -34, 11], [0, -43, 14], [21, -34, 11]].forEach(([x, y, r]) => { c.beginPath(); c.moveTo(x - r, y + r); c.quadraticCurveTo(x - r, y - r * .3, x + r * .1, y - r * 1.1); c.quadraticCurveTo(x + r * 1.1, y - r * .1, x + r, y + r); c.closePath(); fs("#ff9d2e", 2.2); });
    const ear = x => { oval(x + Math.sign(x) * (es - 1) * 8, 5, 6.5 * es, 7.5 * es, skin, OL); c.beginPath(); c.arc(x + Math.sign(x) * (es - 1) * 8, 5, 3 * es, -1.2, 1.9); c.strokeStyle = "rgba(160,80,50,.55)"; c.lineWidth = 1.6; c.stroke(); };
    if (at < .3 || o.back) { ear(-32); ear(32); }
    headPath(); fs(skin, OL);
    c.save(); headPath(-.6); c.clip();
    if (f.tint && !o.back) { const g = c.createLinearGradient(0, f.lines ? -22 : 24, 0, f.lines ? 20 : -20); g.addColorStop(0, f.tint); g.addColorStop(1, f.tint + "22"); c.globalAlpha = f.ta || .55; c.fillStyle = g; c.fillRect(-40, -40, 80, 80); c.globalAlpha = 1; }
    c.fillStyle = "rgba(150,70,40,.13)"; c.beginPath(); c.rect(-40, -40, 80, 80); c.moveTo(-sg * 2.5 + 32, -4); c.ellipse(-sg * 2.5, -4, 32, 27, 0, 0, Math.PI * 2); c.fill("evenodd");   // 下巴邊緣的陰影
    // 頭髮:帽子下面露出來的部分
    c.fillStyle = hair;
    if (o.back) { c.beginPath(); c.moveTo(-40, -30); c.lineTo(40, -30); c.lineTo(40, 6); c.quadraticCurveTo(0, 22, -40, 6); c.fill(); if (K.mane && K.mane !== "side") { c.beginPath(); c.moveTo(-40, 0); c.lineTo(40, 0); c.lineTo(40, 40); if (K.mane === "tail") c.lineTo(22, 16); [14, 7, 0, -7, -14].forEach((x, i) => c.lineTo(x, i % 2 ? 20 : 27)); if (K.mane === "tail") c.lineTo(-22, 16); c.lineTo(-40, 40); c.fill(); } }
    else {
      const l = -31 + fx * .9, r = 31 + fx * .9;                              // 鬢角跟著臉轉
      c.beginPath(); c.moveTo(-40, -30); c.lineTo(l + 5, -30); c.lineTo(l + 6, K.trim ? -6 : 2); c.lineTo(l + 1, K.trim ? 0 : 9); c.lineTo(-40, K.trim ? 0 : 9); c.fill();
      c.beginPath(); c.moveTo(40, -30); c.lineTo(r - 5, -30); c.lineTo(r - 6, K.trim ? -6 : 2); c.lineTo(r - 1, K.trim ? 0 : 9); c.lineTo(40, K.trim ? 0 : 9); c.fill();
      if (K.bang && hat !== "none") { c.beginPath(); c.moveTo(fx - 27, -26); c.lineTo(fx - 26, -9); [[-20, -5], [-17, -10], [-11, -4.5], [-7, -10], [-1, -5], [3, -11], [9, -5.5], [13, -11], [19, -7], [25, -12]].forEach(p => c.lineTo(fx + p[0], p[1])); c.lineTo(fx + 27, -26); c.fill(); }
      if (K.band && hat !== "none") { c.fillStyle = "#26304d"; c.beginPath(); c.moveTo(-40, -26); c.lineTo(-40, -7); c.quadraticCurveTo(fx, -15.5, 40, -7); c.lineTo(40, -26); c.fill(); c.fillStyle = hair; }
      if (hat === "none") { c.beginPath(); c.moveTo(-40, -40); c.lineTo(40, -40); c.lineTo(36, -8); [22, 10, 0, -12, -24].forEach((x, i) => c.lineTo(x + fx * .6, i % 2 ? -16 : -8)); c.lineTo(-38, -6); c.fill(); }
    }
    c.restore();
    if (at >= .3 && !o.back) ear(-sg * (31 - at * 20));
    if (hat !== "none") {                                                    // 帽子或頭盔(位置偏高,露出額頭給眉毛用)
      c.save(); c.translate(0, o.back ? -1 : -6);
      const low = o.back ? -4 : -9;
      c.beginPath(); c.moveTo(-32.5, low); c.bezierCurveTo(-34, -30, -20, -37, 0, -37); c.bezierCurveTo(20, -37, 34, -30, 32.5, low); c.quadraticCurveTo(fx * .5, low - (o.back ? -5 : 7), -32.5, low); c.closePath(); fs(T.main, OL);
      c.save(); c.clip(); oval(-sg * 13, -29, 11, 4.5, T.light, 0, -.35 * sg);
      if (hat === "cap") { c.strokeStyle = T.dark; c.lineWidth = 1.5; c.beginPath(); c.moveTo(fx * .5, -37); c.quadraticCurveTo(-17 + fx, -28, -18 + fx, -8); c.moveTo(fx * .5, -37); c.quadraticCurveTo(17 + fx, -28, 18 + fx, -8); c.stroke(); }
      c.restore();
      if (hat === "cap") oval(fx * .3, -37, 3.2, 2, T.dark, 1.6);
      if (o.back) { if (hat === "cap") { c.beginPath(); c.arc(0, -3, 8, Math.PI, 0); c.closePath(); fs(hair, 2); } }
      else {
        if (o.flip) { c.save(); c.translate(fx * 1.05, 0); c.scale(-1, 1); emblem(T.ch, 0, -24); c.restore(); } else emblem(T.ch, fx * 1.05, -24);   // 人左右翻轉時,隊徽要轉回來(L 才不會變成 J)
        if (hat === "helmet") { const x = -sg * (at < .3 ? 30 : 31 - at * 20); c.beginPath(); c.roundRect(x - 8, -14, 16, 31, 7); fs(T.main, OL); oval(x, 9, 2.6, 3.2, T.dark); }
        c.beginPath(); c.moveTo(-23 + fx * 1.35, -12); c.quadraticCurveTo(fx * 1.35, -21, 23 + fx * 1.35, -12); c.quadraticCurveTo(24 + fx * 1.5, -7.5, 19 + fx * 1.4, -8); c.quadraticCurveTo(fx * 1.4, -14, -19 + fx * 1.35, -8); c.quadraticCurveTo(-25 + fx * 1.3, -7.5, -23 + fx * 1.35, -12); c.closePath(); fs(T.dark, OL);
      }
      if (hat === "catcher" && !o.back) { c.beginPath(); c.roundRect(fx - 19, -48, 38, 17, 8); fs("#c9ced8", OL); c.beginPath(); [-7, 0, 7].forEach(i => { c.moveTo(fx + i, -47); c.lineTo(fx + i, -32); }); c.moveTo(fx - 18, -39.5); c.lineTo(fx + 18, -39.5); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke(); }
      c.restore();
    }
    if (K.braid) { c.strokeStyle = hair; c.lineWidth = 3; c.lineCap = "round"; c.beginPath(); (o.back ? [[-20, 12, -21, 24], [-8, 14, -8, 27], [6, 14, 6, 27], [19, 12, 20, 24]] : [[fx - 1, -16, fx + 1, -7], [30, -8, 35, 2], [31, -2, 36, 9], [-30, -8, -35, 1]]).forEach(q => { c.moveTo(q[0], q[1]); c.lineTo(q[2], q[3]); }); c.stroke(); }
    if (o.back) return;
    // 臉:兩個點、一條線、兩道眉毛
    const ex = 11 * (1 - at * .18), ey = 6.5, near = 1, far = 1 - at * .12;
    if (f.blush || o.blush || K.blush) { oval(fx - 19 * (1 - at * .2), 12, 5, 3, "rgba(255,110,100,.5)"); oval(fx + 19 * (1 - at * .2), 12, 5, 3, "rgba(255,110,100,.5)"); }
    if (f.lines) { c.strokeStyle = "rgba(60,80,150,.55)"; c.lineWidth = 1.7; c.beginPath(); [0, 4, 8].forEach(i => { c.moveTo(fx + 15 + i, -5); c.lineTo(fx + 15 + i, 4 + (8 - i) * .6); }); c.stroke(); }
    [-1, 1].forEach(s => {
      const k = s === sg ? far : near, x = fx + s * ex;
      oval(x, ey, f.e[0] * k * (K.e || 1) * (K.narrow ? 1.28 : 1), f.e[1] * (K.e || 1) * (K.narrow ? .66 : 1), INK); if (K.light) oval(x, ey, f.e[0] * k * .62, f.e[1] * .62, "#6fa3c4");
      const br = o.brow || 3.6, h = -4 + f.b[0] - (f.uneven && s === sg ? f.uneven : 0), L = f.b[3] * k * (K.l || 1) / 2, sl = (f.b[1] + (K.tilt || 0)) / 2;       // 眉毛:內側低 = 生氣,內側高 = 難過
      c.beginPath(); c.moveTo(x - s * L, h + sl); c.quadraticCurveTo(x, h - f.b[2], x + s * L, h - sl);
      c.strokeStyle = o.hair === 2 || o.hair === 3 ? "#5d4632" : pale ? "#8a4d27" : hair; c.lineWidth = br; c.lineCap = "round"; c.stroke();
    });
    (K.fz || []).forEach(k => whiskers(k, fx * 1.06, -31 + fx * .9, 31 + fx * .9, K.f != null ? HAIR[K.f] : hair));
    if (K.lines) { c.save(); c.globalAlpha *= .34; c.strokeStyle = "#8a4a34"; c.lineWidth = 1.3; c.lineCap = "round"; [-1, 1].forEach(s => { const q = fx * 1.06 + s * 9.5; c.beginPath(); c.moveTo(q, 9.5); c.quadraticCurveTo(q + s * 3.4, 12, q + s * 3.6, 15.5); c.stroke(); }); c.restore(); }
    const own = K.m && (f === FACE.normal || f === FACE.happy || f === FACE.focus || f === FACE.smirk || f === FACE.star || f === FACE.calm || f === FACE.glad) ? K.m : f.m;
    if (K.fz && /full|big/.test(K.fz) && /soft|flat|line|smirk|smile|small|lips|down/.test(own)) oval(fx * 1.06, 17.4, 9, 3.6, skin);
    mouth(own, fx * 1.06, 17);
    if (K.mole) oval(fx + K.mole[0], K.mole[1], 1.35, 1.35, "#4a3038");
    if (K.glass || K.rim) { c.strokeStyle = K.rim ? "#6d6a78" : "#40506a"; c.lineWidth = K.rim ? 1.4 : 2.4; [-1, 1].forEach(s => { c.beginPath(); K.rim ? c.ellipse(fx + s * ex, ey + .5, 9.4, 8.4, 0, 0, 7) : c.roundRect(fx + s * ex - 9, ey - 7, 18, 14, 5); c.fillStyle = "rgba(255,255,255,.22)"; c.fill(); c.stroke(); }); c.beginPath(); c.moveTo(fx - ex + 9, ey - 1); c.quadraticCurveTo(fx, ey - 3, fx + ex - 9, ey - 1); [-1, 1].forEach(s => { c.moveTo(fx + s * (ex + 9), ey - 2); c.lineTo(fx + s * (ex + 9) + s * 8, ey - 3); }); c.stroke(); }
    if (K.visor) { const g = c.createLinearGradient(fx - 24, 0, fx + 24, 0); g.addColorStop(0, "rgba(255,190,170,.42)"); g.addColorStop(.45, "rgba(150,140,255,.5)"); g.addColorStop(1, "rgba(190,235,255,.42)"); c.beginPath(); c.moveTo(fx - 25, -2); c.quadraticCurveTo(fx, -5, fx + 25, -2); c.quadraticCurveTo(fx + 25, 14, fx + 11, 14); c.quadraticCurveTo(fx + 4, 13, fx, 6.5); c.quadraticCurveTo(fx - 4, 13, fx - 11, 14); c.quadraticCurveTo(fx - 25, 14, fx - 25, -2); c.closePath(); c.fillStyle = g; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.7; c.stroke(); c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 1.8; c.beginPath(); c.moveTo(fx - 19, 1); c.lineTo(fx - 14, 9); c.stroke(); }
    if (o.mark === "tape") { c.save(); c.translate(fx, 6); c.rotate(-.1); c.beginPath(); c.roundRect(-5, -2, 10, 4, 1.5); fs("#fff", 1.4); c.restore(); }
    if (o.mark === "freckle") [[-3, 0], [0, 2], [3, 0]].forEach(p => [-1, 1].forEach(s => oval(fx + s * 17 + p[0], 11 + p[1], 1, 1, "#b5713f")));
    if (o.mark === "beard") [[-13, 15], [-9, 19], [-14, 20], [-4, 23], [1, 23.5], [6, 23], [10, 19], [14, 15], [14, 20]].forEach(p => oval(fx + p[0], p[1], .95, .95, "rgba(50,40,60,.75)"));
    if (o.mark === "glasses") { c.strokeStyle = INK; c.lineWidth = 1.8; [-1, 1].forEach(s => { c.beginPath(); c.roundRect(fx + s * ex - 7.5, ey - 6, 15, 12, 5); c.fillStyle = "rgba(255,255,255,.28)"; c.fill(); c.stroke(); }); c.beginPath(); c.moveTo(fx - ex + 7.5, ey); c.lineTo(fx + ex - 7.5, ey); c.stroke(); }
    if (o.mark === "black") { c.strokeStyle = INK; c.lineWidth = 3; c.lineCap = "round"; [-1, 1].forEach(s => { c.beginPath(); c.moveTo(fx + s * (ex - 3), ey + 6.6); c.lineTo(fx + s * (ex + 4), ey + 6); c.stroke(); }); }
    if (o.mark === "stache") { c.strokeStyle = hair; c.lineWidth = 3.4; c.lineCap = "round"; c.beginPath(); c.moveTo(fx * 1.06 - 7, 12.6); c.quadraticCurveTo(fx * 1.06 - 3, 9.6, fx * 1.06, 11.4); c.quadraticCurveTo(fx * 1.06 + 3, 9.6, fx * 1.06 + 7, 12.6); c.stroke(); }
    const drop = (x, y, s) => { c.beginPath(); c.moveTo(x, y - 7 * s); c.quadraticCurveTo(x + 5.5 * s, y + 1 * s, x, y + 4 * s); c.quadraticCurveTo(x - 5.5 * s, y + 1 * s, x, y - 7 * s); fs("#8fd3ff", 1.8); };
    if (f.sweat) { drop(fx - sg * 25, 1, 1); if (o.face === "nervous") drop(fx + sg * 26, -6, .75); }
    if (f.tears) [-1, 1].forEach(s => { const x = fx + s * ex; c.beginPath(); c.moveTo(x - 3, ey + 4); c.lineTo(x + 3, ey + 4); c.quadraticCurveTo(x + s * 4 + 4, 16, x + s * 5 + 4, 25); c.lineTo(x + s * 5 - 4, 25); c.quadraticCurveTo(x + s * 4 - 4, 16, x - 3, ey + 4); fs("#8fd3ff", 1.6); });
    if (f.vein) { c.save(); c.translate(fx * .4 - sg * 26, -26); c.strokeStyle = "#fff"; c.lineWidth = 6; c.lineCap = "round"; for (let p = 0; p < 2; p++) { c.beginPath(); [0, 1, 2, 3].forEach(i => { const a = i * Math.PI / 2 + .3, u = rot([2, 7], a), v = rot([2, 2], a), w = rot([7, 2], a); c.moveTo(...u); c.quadraticCurveTo(...v, ...w); }); c.stroke(); c.strokeStyle = "#e0322b"; c.lineWidth = 2.8; } c.restore(); }
  }

  // 動作:hip 腰的位置、lean 身體傾斜(度)、head 頭的位移和歪斜、feet/hands 左右、z 手的前後(0 身體後、1 身體前、2 頭前)
  const POSE = {
    stand:   { feet: [[-9, 0], [9, 0]], hands: [[-23, -17], [23, -17]], bend: [2, -2], z: [0, 0] },
    ready:   { turn: .75, hip: [-2, -15], lean: -4, feet: [[-15, 0], [13, 0]], knee: [3, 3], hands: [[-27, -38], [-20, -32]], bend: [-6, 5], z: [2, 1], batZ: 2, bat: -108 },
    swing:   { turn: .8, hip: [3, -15], lean: -10, head: [2, 1, 4], feet: [[-20, 0], [18, 0]], knee: [-2, 3], hands: [[21, -29], [28, -31]], bend: [5, 3], z: [2, 2], bat: -14, fx: "swing" },
    bunt:    { turn: .8, hip: [-3, -13], lean: 10, head: [0, 2, 2], feet: [[-15, 0], [13, 0]], knee: [5, 5], hands: [[17, -20], [31, -24]], bend: [4, 4], z: [2, 2], bat: -16, batAt: -14 },
    set:     { feet: [[-9, 0], [9, 0]], hands: [[-5, -28], [5, -29]], bend: [9, -9], z: [1, 1], glove: 1 },
    windup:  { turn: .3, hip: [-3, -18], lean: -9, head: [0, 0, -5], feet: [[-6, 0], [17, -22]], knee: [0, -11], hands: [[-3, -36], [6, -38]], bend: [9, -9], z: [1, 1], glove: 1 },
    throw:   { turn: -.15, hip: [2, -14], lean: -13, head: [1, 2, 9], feet: [[-20, 0], [17, 0]], knee: [3, 4], hands: [[-45, -57], [26, -25]], bend: [-5, -4], z: [0, 1], glove: 1, ball: 0 },
    field:   { hip: [0, -12], lean: 0, head: [0, 4, 0], feet: [[-17, 0], [17, 0]], knee: [5, -5], hands: [[-14, -13], [14, -12]], bend: [6, -6], z: [2, 2], glove: 1 },
    jump:    { turn: .25, y: -20, hip: [0, -16], lean: 8, head: [-3, 1, 5], feet: [[-14, 2], [8, 5]], knee: [6, 5], hands: [[-25, -31], [44, -80]], bend: [5, 4], z: [1, 0], glove: 1, ballIn: 1 },
    run:     { turn: .8, y: -3, hip: [0, -17], lean: 12, head: [1, 0, 0], feet: [[-22, -9], [19, -2]], knee: [8, -8], hands: [[-21, -24], [22, -33]], bend: [-7, 8], z: [0, 1], fx: "dust" },
    slide:   { turn: .75, hip: [2, -9], lean: -48, head: [3, 6, 22], feet: [[37, -8], [27, -2]], knee: [-4, 7], hands: [[-33, -7], [4, -39]], bend: [-4, -5], z: [0, 1], fx: "dust" },
    crouch:  { hip: [0, -9], lean: 0, head: [0, 5, 0], feet: [[-20, 0], [20, 0]], knee: [9, -9], hands: [[-21, -12], [21, -14]], bend: [3, -6], z: [1, 2], glove: 1, gear: 1 },
    strike:  { turn: -.3, hip: [0, -16], lean: -4, feet: [[-13, 0], [12, 0]], knee: [2, -2], hands: [[-46, -38], [20, -20]], bend: [-3, -4], z: [1, 0] },
    out:     { hip: [0, -16], lean: 6, head: [0, 0, 3], feet: [[-13, 0], [12, 0]], hands: [[-20, -21], [42, -61]], bend: [5, 12], z: [1, 2] },
    cheer:   { y: -13, hip: [0, -17], lean: 0, feet: [[-15, -3], [14, 1]], knee: [6, -6], hands: [[-41, -71], [41, -71]], bend: [-8, 8], z: [0, 0], fx: "star" },
    down:    { turn: .35, hip: [-6, -10], lean: 16, head: [2, 8, 10], feet: [[-23, 0], [7, 0]], knee: [-2, -7], hands: [[2, -3], [24, -3]], bend: [3, 3], z: [1, 1], fx: "gloom" }
  };

  function glove(p, a, big) {
    c.save(); c.translate(...p); c.rotate(a); const s = big ? 1.3 : 1; c.scale(s, s);
    c.beginPath(); c.moveTo(-8, 7); c.quadraticCurveTo(-13, -1, -9, -8); c.quadraticCurveTo(-6, -13, -2, -11); c.quadraticCurveTo(2, -14, 6, -10); c.quadraticCurveTo(11, -8, 10, -1); c.quadraticCurveTo(10, 8, 2, 9); c.quadraticCurveTo(-4, 10, -8, 7); c.closePath(); fs("#b9682f", OL);
    oval(1, 0, 5, 5, "#94491d"); c.restore();
  }
  function ball(x, y, r = 5) { oval(x, y, r, r, "#fff", 2); c.strokeStyle = "#e0423a"; c.lineWidth = 1.3; c.beginPath(); c.arc(x - r * 1.1, y, r * .8, -.8, .8); c.moveTo(x + r * .55, y - r * .58); c.arc(x + r * 1.1, y, r * .8, Math.PI + .8, Math.PI - .8, true); c.stroke(); }
  function bat(p, deg, at) {
    c.save(); c.translate(...p); c.rotate(deg * Math.PI / 180); c.translate(at || 0, 0);
    c.beginPath(); c.moveTo(-8, -2.4); c.lineTo(10, -2.6); c.quadraticCurveTo(28, -5.4, 46, -5.8); c.quadraticCurveTo(53, -5, 53, 0); c.quadraticCurveTo(53, 5, 46, 5.8); c.quadraticCurveTo(28, 5.4, 10, 2.6); c.lineTo(-8, 2.4); c.closePath(); fs("#e8b265", OL);
    c.fillStyle = "#4a3b45"; c.fillRect(-7, -1.6, 15, 3.2); oval(-9, 0, 2.6, 4.2, "#e8b265", 2); c.fillStyle = "rgba(255,255,255,.45)"; c.fillRect(24, -3.6, 22, 2); c.restore();
  }

  // o.base、under、hold、over:畫道具的函式,依序是地上、身體後面、頭後面、最前面(座標跟人物一樣)
  // 畫一個人。o:{ pose, face, team, num, skin, hair, hat, brow, mark, back, flip, turn, build }
  function draw(ctx, x, y, s, o = {}) {
    c = ctx; const p = Object.assign({ hip: [0, -16], lean: 0, head: [0, 0, 0], knee: [0, 0], bend: [0, 0], z: [1, 1], turn: 0 }, o.P || POSE[o.pose || "stand"]);
    const T = TEAM[o.team] || TEAM.red, skin = SKIN[o.skin || 0], turn = o.turn != null ? o.turn : p.turn, bw = o.build || 1;
    c.save(); c.translate(x, y); c.scale(s * (o.flip ? -1 : 1), s);
    if (!o.noShadow) oval(p.fx === "dust" ? 2 : 0, 2, (p.y ? 22 : 28) * bw, 5, "rgba(30,40,30,.2)");
    if (p.fx === "dust") [[-34, -4, 6], [-43, -9, 4.5], [-45, -1, 3.5]].forEach(d => oval(...d.slice(0, 2), d[2], d[2] * .85, "#f6e7cf", 1.8));
    if (p.fx === "star") [[-52, -44], [54, -46], [0, -122]].forEach(([a, b], i) => { c.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 3 : 7, g = k * Math.PI / 5 - Math.PI / 2; c.lineTo(a + Math.cos(g) * r, b + Math.sin(g) * r); } c.closePath(); fs(i ? "#ffd84d" : "#ffb52e", 1.8); });
    if (o.base) o.base(c); c.translate(0, p.y || 0); if (o.under) o.under(c);
    const a = p.lean * Math.PI / 180, hip = p.hip, at = v => add(hip, rot(v, a)), Sh = [at([-10 * bw, -21]), at([10 * bw, -21])], hc = add(at([0, -45]), p.head);
    // 腿:球褲、長襪、釘鞋
    [0, 1].forEach(i => {
      const h = at([(i ? 7 : -7) * bw, 0]), f = p.feet[i], an = [f[0], f[1] - 4], dir = turn > .4 ? 1 : turn < -.4 ? -1 : i ? .55 : -.55;
      limb(h, an, p.knee[i], 10.5 * bw, T.pants); limb(h, an, p.knee[i], 9, T.main, .72, 1, 0);
      c.beginPath(); c.ellipse(f[0] + dir * 3.5, f[1] - 3.6, 8.6, 5, 0, 0, 7); fs(INK, 1.4); oval(f[0] + dir * 4.5, f[1] - 5.6, 3.6, 1.3, "rgba(255,255,255,.35)");
    });
    const arm = i => { limb(Sh[i], p.hands[i], p.bend[i], 8, skin); limb(Sh[i], p.hands[i], p.bend[i], 9.5, T.main, 0, .5); };
    const hand = i => { const g = p.glove === i && !o.noGlove; if (g) { glove(p.hands[i], i ? .15 : -.15, p.gear); if (p.ballIn) ball(p.hands[i][0], p.hands[i][1] - 3); } else { if (p.ball === i) ball(p.hands[i][0] - 5, p.hands[i][1] - 6, 5.5); oval(...p.hands[i], 6, 5.8, o.team === "ump" ? skin : skin, OL); } };
    const layer = z => { [0, 1].forEach(i => { if (p.z[i] === z) arm(i); }); if (p.bat != null && !o.noBat && z === (p.batZ || p.z[1])) bat(p.hands[1], p.bat, p.batAt); [0, 1].forEach(i => { if (p.z[i] === z) hand(i); }); };
    layer(0);
    // 身體:圓圓的小水桶
    c.save(); c.translate(...hip); c.rotate(a); c.scale(bw, 1);
    c.beginPath(); c.moveTo(-13.5, 2); c.quadraticCurveTo(-17, -12, -11, -26); c.lineTo(11, -26); c.quadraticCurveTo(17, -12, 13.5, 2); c.quadraticCurveTo(0, 7, -13.5, 2); c.closePath(); fs(T.pants, OL);
    c.save(); c.clip(); c.fillStyle = T.main; c.fillRect(-20, -30, 40, 28); c.fillStyle = T.dark; c.fillRect(turn > .1 ? -20 : 10, -30, 6 + Math.abs(turn) * 3, 28); c.fillStyle = INK; c.fillRect(-20, -3.6, 40, 3.4);
    if (!o.back && !p.gear && o.num == null) { c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(turn * 9, -27); c.lineTo(turn * 9, -4); c.stroke(); }
    c.restore();
    if (p.gear && !o.back) { c.beginPath(); c.roundRect(-11, -23, 22, 21, 7); fs(T.dark, 2); c.strokeStyle = T.light; c.lineWidth = 1.8; c.beginPath(); [-17, -12, -7].forEach(v => { c.moveTo(-8, v); c.lineTo(8, v); }); c.stroke(); }
    if (o.num != null && !p.gear) { c.font = "900 " + (o.back ? 14 : 12) + "px system-ui,sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = T.ink || "#fff"; if (o.flip) c.scale(-1, 1); c.fillText(o.num, (o.back ? 0 : turn * 4) * (o.flip ? -1 : 1), -9.8); }
    c.restore();
    layer(1); if (o.hold) o.hold(c);
    c.save(); c.translate(...hc); c.rotate((p.head[2] || 0) * Math.PI / 180); head({ ...o, turn, hat: o.hat || (p.bat != null || p.fx === "dust" ? "helmet" : p.gear ? "catcher" : "cap") }); c.restore();
    layer(2); if (o.over) o.over(c);
    if (p.fx === "swing" && !o.noFx) { c.strokeStyle = "rgba(255,255,255,.95)"; c.lineCap = "round"; [[60, 6], [51, 3.5]].forEach(([r, w]) => { c.lineWidth = w; c.beginPath(); c.ellipse(14, -29, r, r * .42, 0, .12, 2.1); c.stroke(); }); }
    if (p.fx === "gloom") { c.strokeStyle = "rgba(70,80,130,.6)"; c.lineWidth = 2; c.beginPath(); [0, 6, 12, 18].forEach((i, k) => { c.moveTo(hc[0] - 6 + i, hc[1] - 56 + k % 2 * 4); c.lineTo(hc[0] - 6 + i, hc[1] - 43); }); c.stroke(); }
    c.restore();
  }
  // 兩個動作之間的中間姿勢(t:0 ~ 1),數字欄位漸變,其他照後面的動作
  const D0 = { hip: [0, -16], lean: 0, head: [0, 0, 0], knee: [0, 0], bend: [0, 0], turn: 0, y: 0, batAt: 0 };
  function mix(a, b, t) {
    const A = { ...D0, ...(typeof a === "string" ? POSE[a] : a) }, B = { ...D0, ...(typeof b === "string" ? POSE[b] : b) }, L = (p, q) => Array.isArray(p) ? p.map((v, i) => L(v, q[i] == null ? 0 : q[i])) : p + (q - p) * t, o = { ...(t < .5 ? A : B) };
    ["hip", "lean", "head", "feet", "hands", "knee", "bend", "turn", "y", "batAt"].forEach(k => { o[k] = L(A[k], B[k]); }); if (A.bat != null && B.bat != null) o.bat = L(A.bat, B.bat); return o;
  }
  function logo(ctx, x, y, s, k) { c = ctx; c.save(); c.translate(x, y); c.scale(s, s); emblem(k, 0, 0); c.restore(); }
  function face(ctx, x, y, s, o = {}) { c = ctx; c.save(); c.translate(x, y); c.scale(s, s); head(o); c.restore(); }
  function ballAt(ctx, x, y, r) { c = ctx; ball(x, y, r); }
  function batAt(ctx, x, y, s, deg) { c = ctx; c.save(); c.translate(x, y); c.scale(s, s); bat([0, 0], deg, -20); c.restore(); }
  return { draw, mix, logo, face, ball: ballAt, bat: batAt, FACE, POSE, TEAM, SKIN, INK };
})();
