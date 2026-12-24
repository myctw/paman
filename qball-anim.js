// 職棒背號王的抽卡動畫。開場都一樣:王牌投手登場 → 投打對看 → 抬腿、出手 → 球飛過來 → 揮棒。
// 打出去才看得出這次最好的卡是哪一級:N/R 普通的飛球、SR 藍色全壘打加煙火、SSR 打到外太空變成彩色彗星。
// QBA.play({ W, r: 最高等級 0~3, bat: 打者外觀, team, pit: 投手外觀, pteam, snd, done }) 回傳要放進畫面的元素;QBA.frame 可以單獨畫某一格(檢查用)。
const QBA = (() => {
  const H = 540, DUEL = 950, KICK = 1600, REL = 2560, FLY = 2760, EYE = 3130, SW = 3430, HIT = 3600, END = [4950, 4950, 8250, 16500], LOOK = 4800, HERO = 6000, UP = 7300, SPACE = 10700, LOOP = 14700, BANG = 15650, RB = ["#ff5d6c", "#ff9f43", "#ffe14d", "#5fe08a", "#4dc3ff", "#b07bff"], S = 2.9;
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ez = k => k * k * (3 - 2 * k), rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const lerp = (a, b, k) => a + (b - a) * k, hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), mixc = (l, k) => { const p = cl(k, 0, .9999) * (l.length - 1), i = Math.floor(p), a = hex(l[i]), b = hex(l[i + 1]); return "rgb(" + a.map((v, j) => Math.round(lerp(v, b[j], p - i))).join(",") + ")"; };
  const oval = (c, x, y, a, b, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); };
  const star = (c, x, y, r, f, rot) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + (rot || 0), q = i % 2 ? r * .3 : r; c.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } c.closePath(); c.fill(); };
  const at = W => ({ x: W * .3, y: 486 }), hitP = W => [at(W).x + 60 * S, at(W).y - 42 * S], cam = t => ez(cl((t - UP) / (SPACE - UP))) * 2300;
  // 球在畫面上的位置(SSR):從球場衝上來 → 畫面中央 → 在太空畫一個 8 字
  function pos(t, W) {
    const [hx, hy] = [W * .56, H + 90]; if (t <= UP) return [hx, hy]; if (t < SPACE - 750) { const k = ez(cl((t - UP) / 900)); return [lerp(hx, W / 2, k), lerp(hy, 270, k)]; }
    const a = Math.pow(cl((t - SPACE + 750) / (LOOP - SPACE + 750)), 1.55) * Math.PI * 2; return [W / 2 + W * .37 * Math.sin(a), 270 - 165 * Math.sin(2 * a)];
  }
  function rays(c, x, y, n, rot, col) { for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + rot; c.fillStyle = col(i); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 1500, y + Math.sin(a) * 1500); c.lineTo(x + Math.cos(a + 3.1416 / n) * 1500, y + Math.sin(a + 3.1416 / n) * 1500); c.fill(); } }
  function text(c, s, x, y, z, f, ol) { c.font = `900 ${z}px "Huninn","Microsoft JhengHei",sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.strokeStyle = QB.INK; c.lineWidth = z * .34; c.strokeText(s, x, y); c.strokeStyle = ol; c.lineWidth = z * .16; c.strokeText(s, x, y); c.fillStyle = f; c.fillText(s, x, y); }
  function batter(c, t, o) {
    const { x, y } = at(o.W), k = cl((t - SW) / 140), pose = k <= 0 ? { ...QB.POSE.ready, y: -Math.abs(Math.sin(t / 130)) * 2 } : k < 1 ? QB.mix("ready", "swing", k) : t < HIT + 320 ? QB.POSE.swing : { ...QB.POSE.swing, fx: null }, hot = t > HIT;
    QB.draw(c, x, y, S, { ...o.bat, team: o.team, P: pose, hat: "helmet", face: hot ? (o.r === 3 ? "fire" : "joy") : "focus" });
  }
  function ground(c, t, o, no) { c.drawImage(o.bg, 0, 0, o.W, H); if (!no) batter(c, t, o); }
  function pitch(c, t, o) { const [hx, hy] = hitP(o.W), k = cl((t - 3280) / (HIT - 3280)); if (t >= HIT) return; const x = lerp(o.W + 90, hx, k), y = lerp(hy - 70, hy, k) - Math.sin(k * 3.14) * 22; fire(c, x, y, 17, t, 1); QB.ball(c, x, y, 15); }
  function flash(c, t, o, cols) { const [x, y] = hitP(o.W), k = (t - HIT) / 420; if (k < 0 || k > 1) return; c.globalAlpha = 1 - k; star(c, x, y, 40 + 130 * k, "#fff", .4); star(c, x, y, 30 + 90 * k, cols, 0); c.globalAlpha = 1; }
  function trail(c, p, t, n, dt, w, f) { for (let i = n; i > 0; i--) { const [x, y] = p(t - i * dt), u = i / n; oval(c, x, y, w * (1 - u) + 1, w * (1 - u) + 1, f); } }
  // ---------- 開場:投打對決 ----------
  // 王牌投手:頭比較小、手腳修長。每個姿勢是關節的位置(腳底是 0,往上是負的):p 骨盆、n 脖子、h 頭、
  // l0/l1 後腳和前腳 [膝, 踝]、a0/a1 投球手和手套手 [肘, 手]、z 投球手畫在前面還是後面
  const HERO_P = {
    set:   { p: [0, -57], n: [0, -93], h: [0, -110, 0], l0: [[-10, -30], [-12, -4]], l1: [[10, -30], [12, -4]], a0: [[-23, -76], [-4, -81]], a1: [[23, -76], [5, -82]], z: 1 },
    kick:  { p: [-5, -57], n: [-13, -92], h: [-13, -109, -5], l0: [[-7, -29], [-7, -4]], l1: [[23, -76], [21, -45]], a0: [[-35, -86], [-9, -96]], a1: [[13, -103], [-1, -98]], z: 1 },
    drive: { p: [-6, -47], n: [-15, -81], h: [-13, -98, -3], l0: [[-22, -29], [-22, -4]], l1: [[24, -47], [44, -26]], a0: [[-38, -70], [-54, -54]], a1: [[13, -86], [37, -87]], z: 0 },
    cock:  { p: [4, -39], n: [-5, -74], h: [0, -91, 3], l0: [[-22, -24], [-47, -5]], l1: [[30, -29], [41, -4]], a0: [[-35, -83], [-40, -113]], a1: [[21, -83], [41, -78]], z: 0 },
    rel:   { p: [11, -40], n: [11, -76], h: [17, -92, 7], l0: [[-13, -22], [-43, -13]], l1: [[31, -31], [38, -4]], a0: [[-13, -95], [-14, -124]], a1: [[34, -67], [22, -62]], z: 0 },
    done:  { p: [14, -45], n: [27, -73], h: [35, -85, 13], l0: [[-9, -37], [-38, -48]], l1: [[27, -27], [29, -4]], a0: [[14, -50], [38, -34]], a1: [[46, -60], [36, -48]], z: 1 },
    stand: { p: [0, -57], n: [0, -93], h: [0, -110, 0], l0: [[-11, -30], [-14, -4]], l1: [[11, -30], [14, -4]], a0: [[-22, -73], [-19, -51]], a1: [[22, -73], [20, -51]], z: 0 }
  };
  const mixH = (a, b, k) => { const A = HERO_P[a] || a, B = HERO_P[b] || b, L = (u, v) => Array.isArray(u) ? u.map((x, i) => L(x, v[i])) : u + (v - u) * k, o = {}; ["p", "n", "h", "l0", "l1", "a0", "a1"].forEach(q => { o[q] = L(A[q], B[q]); }); o.z = k < .5 ? A.z : B.z; return o; };
  // x2:{ face, turn, ball 手上有沒有球, flip }
  function ace(c, x, y, s, o, pose, x2 = {}) {
    const P = typeof pose === "string" ? HERO_P[pose] : pose, T = QB.TEAM[o.pteam], K = QB.INK, skin = QB.SKIN[o.pit.skin || 0], flip = !!o.pit.left; c.save(); c.translate(x, y); c.scale(flip ? -s : s, s); c.lineCap = c.lineJoin = "round";
    oval(c, P.p[0], 1, 44, 6, "rgba(10,6,30,.38)"); const ln = (pts, w, f) => { c.strokeStyle = f; c.lineWidth = w; c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.stroke(); }, at = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
    const d = [P.n[0] - P.p[0], P.n[1] - P.p[1]], L = Math.hypot(...d) || 1, up = [d[0] / L, d[1] / L], rt = [-up[1], up[0]], off = (q, a, b) => [q[0] + rt[0] * a + up[0] * b, q[1] + rt[1] * a + up[1] * b];
    const leg = (l, sd) => { const h = off(P.p, sd * 6, 1), [k, a] = l, m = at(k, a, .5), v = Math.atan2(a[1] - k[1], a[0] - k[0]); ln([h, k], 19.4, K); ln([k, a], 16, K); ln([h, k], 15, T.pants); ln([k, a], 11.6, T.pants); ln([m, a], 11.6, T.main); ln([at(k, a, .5), at(k, a, .56)], 11.6, T.light);
      c.save(); c.translate(...a); c.rotate(Math.max(-1.1, Math.min(1.1, v - Math.PI / 2)) * .8); c.beginPath(); c.moveTo(-6.5, -3); c.quadraticCurveTo(-7.5, 5.5, 0, 5.5); c.lineTo(sd * 3 + 6, 5.5); c.quadraticCurveTo(9, -1, 5, -4); c.closePath(); c.fillStyle = K; c.strokeStyle = K; c.lineWidth = 2.4; c.fill(); c.stroke(); c.strokeStyle = "rgba(255,255,255,.65)"; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-3, .5); c.lineTo(3.5, .5); c.stroke(); c.restore(); };
    const sh = sd => off(P.n, sd * 13.5, -5), arm = (a, sd) => { const S0 = sh(sd), [e, h] = a; ln([S0, e], 15, K); ln([e, h], 12.4, K); ln([S0, e], 10.6, T.main); ln([e, h], 8.2, skin); ln([at(S0, e, .82), e], 10.6, T.light); ln([at(S0, e, .9), e], 8.6, skin); };
    const hand = (h, on) => { if (on) { QB.ball(c, h[0] + 1, h[1] - 7, 5.6); } oval(c, h[0], h[1], 6.6, 6.4, K); oval(c, h[0], h[1], 4.6, 4.4, skin); }, glove = h => { c.save(); c.translate(...h); c.beginPath(); c.moveTo(-8, 7); c.quadraticCurveTo(-14, -2, -9, -9); c.quadraticCurveTo(-5, -14, -1, -11); c.quadraticCurveTo(4, -15, 8, -9); c.quadraticCurveTo(13, -4, 10, 3); c.quadraticCurveTo(6, 11, -2, 10); c.closePath(); c.fillStyle = "#c0702f"; c.fill(); c.strokeStyle = K; c.lineWidth = 2.6; c.stroke(); oval(c, 1, 0, 5, 5.4, "#94491d"); c.restore(); };
    const head = () => { c.save(); c.translate(P.h[0], P.h[1]); c.rotate(P.h[2] * Math.PI / 180); QB.face(c, 0, 0, .74, { ...o.pit, team: o.pteam, hat: "cap", face: x2.face || "focus", turn: x2.turn || 0 }); c.restore(); };
    leg(P.l0, -1); if (!P.z) { arm(P.a0, -1); hand(P.a0[1], x2.ball); } leg(P.l1, 1);
    // 身體:寬肩窄腰
    c.beginPath(); const q = [off(P.p, -9.5, -3), off(P.p, -9.8, 8), off(P.n, -16.5, -8), off(P.n, -12, 0), off(P.n, 0, 2.5), off(P.n, 12, 0), off(P.n, 16.5, -8), off(P.p, 9.8, 8), off(P.p, 9.5, -3)]; q.forEach((z, i) => i ? c.lineTo(...z) : c.moveTo(...z)); c.closePath(); c.strokeStyle = K; c.lineWidth = 5; c.stroke(); c.fillStyle = T.main; c.fill(); c.save(); c.clip(); ln([off(P.p, 11, -4), off(P.n, 17.5, 2)], 9, T.dark); ln([off(P.p, -14, -3.6), off(P.p, 14, -3.6)], 5, T.pants); ln([off(P.p, -14, .4), off(P.p, 14, .4)], 3.4, K); ln([off(P.p, 0, 2), off(P.n, 0, 2)], 1.3, "rgba(255,255,255,.55)"); c.restore();
    c.save(); c.translate(...off(P.p, 0, L * .5)); c.rotate(Math.atan2(rt[1], rt[0])); if (flip) c.scale(-1, 1); c.font = "900 15px system-ui,sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.strokeStyle = T.dark; c.lineWidth = 2.6; c.strokeText(o.pit.num, 0, 0); c.fillStyle = T.ink || "#fff"; c.fillText(o.pit.num, 0, 0); c.restore();
    ln([P.n, at(P.n, P.h, .5)], 9, K); ln([P.n, at(P.n, P.h, .5)], 5.4, skin); if (P.z === 1 && P.a1[1][1] < P.n[1] - 2) { head(); arm(P.a0, -1); arm(P.a1, 1); hand(P.a0[1], 0); glove(P.a1[1]); } else { arm(P.a1, 1); if (P.z) { arm(P.a0, -1); hand(P.a0[1], x2.ball); } glove(P.a1[1]); head(); }
    c.restore();
  }
  // 一顆畫得仔細的大球:有光影和一針一針的紅線
  function big(c, x, y, R, rot) {
    c.save(); c.translate(x, y); const g = c.createRadialGradient(-R * .35, -R * .4, R * .1, 0, 0, R * 1.05); g.addColorStop(0, "#fff"); g.addColorStop(.62, "#f7efe2"); g.addColorStop(1, "#c9a98e"); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); c.strokeStyle = QB.INK; c.lineWidth = Math.max(2, R * .045); c.stroke(); c.clip(); c.rotate(rot); c.strokeStyle = "#d8372f"; c.lineCap = "round";
    [-1, 1].forEach(d => { const ox = d * R * 1.22, q = R * .86; c.lineWidth = R * .035; c.beginPath(); c.arc(ox, 0, q, 0, 7); c.stroke(); c.lineWidth = R * .045; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, u = q - R * .085, v = q + R * .085; c.beginPath(); c.moveTo(ox + Math.cos(a - .06) * u, Math.sin(a - .06) * u); c.lineTo(ox + Math.cos(a + .03) * q, Math.sin(a + .03) * q); c.lineTo(ox + Math.cos(a - .06) * v, Math.sin(a - .06) * v); c.stroke(); } }); c.restore();
  }
  function fire(c, x, y, r, t, dir) {                                // 球後面的火焰尾巴。dir 1 = 尾巴往右
    c.save(); c.globalCompositeOperation = "lighter"; [[1.5, 10, "rgba(255,60,20,.55)", 0], [1.18, 7.6, "rgba(255,130,30,.6)", 2], [.82, 5.2, "rgba(255,215,110,.75)", 4]].forEach(([w, l, f, p]) => {
      const g = c.createLinearGradient(x - dir * r, 0, x + dir * r * l, 0); g.addColorStop(0, f); g.addColorStop(.35, f); g.addColorStop(1, "rgba(255,60,20,0)"); c.fillStyle = g; c.beginPath(); c.arc(x, y, r * w, -Math.PI / 2, Math.PI / 2, dir > 0); const n = 9, e = (i, d) => { const u = i / n; return [x + dir * u * r * l, y + d * r * w * (1 - u) * (1 + .28 * Math.sin(t / 34 - i * 1.5 + p + d)) + Math.sin(t / 50 - i * .9 + p) * r * .2 * u]; };
      for (let i = 1; i <= n; i++) c.lineTo(...e(i, 1)); for (let i = n - 1; i >= 0; i--) c.lineTo(...e(i, -1)); c.fill(); }); c.restore();
  }
  // 夜間球場:照明燈、看台的閃光燈。lo 是地平線的高度
  function night(c, t, o, lo, dx = 0) {
    const W = o.W, g = c.createLinearGradient(0, 0, 0, lo); g.addColorStop(0, "#0d0b26"); g.addColorStop(.6, "#2b2560"); g.addColorStop(1, "#6b4a94"); c.fillStyle = g; c.fillRect(-60, -60, W + 120, H + 120);
    c.save(); c.globalCompositeOperation = "lighter"; [[.1, 1], [.9, -1]].forEach(([q, d]) => { const x = W * q + dx * .5, y = 92; [-.1, .3, .72].forEach((a, i) => { const e = c.createLinearGradient(x, y, x + d * 420, y + 460); e.addColorStop(0, "rgba(190,215,255,.26)"); e.addColorStop(1, "rgba(190,215,255,0)"); c.fillStyle = e; c.beginPath(); c.moveTo(x, y); c.lineTo(x + d * Math.sin(a) * 900, y + Math.cos(a) * 900); c.lineTo(x + d * Math.sin(a + .2) * 900, y + Math.cos(a + .2) * 900); c.fill(); }); const h = c.createRadialGradient(x, y, 4, x, y, 170); h.addColorStop(0, "rgba(235,244,255,.85)"); h.addColorStop(1, "rgba(150,190,255,0)"); c.fillStyle = h; c.fillRect(x - 170, y - 170, 340, 340); }); c.restore();
    [.1, .9].forEach(q => { const x = W * q + dx * .5; c.fillStyle = "#17132f"; c.fillRect(x - 5, 92, 10, lo - 92); c.fillRect(x - 52, 62, 104, 58); for (let i = 0; i < 12; i++) oval(c, x - 39 + i % 4 * 26, 74 + Math.floor(i / 4) * 17, 9, 6.5, "#fdfdff"); });
    c.fillStyle = "#1c1738"; c.beginPath(); c.moveTo(-60, lo); c.lineTo(-60, lo - 118); c.quadraticCurveTo(W / 2, lo - 62, W + 60, lo - 118); c.lineTo(W + 60, lo); c.fill();
    for (let i = 0; i < 150; i++) { const u = rnd(i), x = u * (W + 80) - 40 + dx * .6, e = 62 + 224 * (u - .5) * (u - .5), y = lo - 6 - rnd(i + 300) * (e - 12); oval(c, x, y, 5, 4.4, ["#40366e", "#5a4a86", "#332b5c", "#6d5a96"][i % 4]); const b = Math.sin(t / 90 + i * 9.7); if (i % 7 === 0 && b > .86) star(c, x, y, 15, "#fff", i); }
    const f = c.createLinearGradient(0, lo, 0, H); f.addColorStop(0, "#2f6a52"); f.addColorStop(1, "#153a38"); c.fillStyle = f; c.fillRect(-60, lo, W + 120, H - lo + 60);
  }
  function mound(c, W, y) { oval(c, W / 2, y + 60, W * .44, 84, "#5e3524"); oval(c, W / 2, y + 52, W * .41, 72, "#a8653d"); oval(c, W / 2, y + 40, W * .28, 40, "#bd784a"); c.fillStyle = "#fff"; c.fillRect(W / 2 - 46, y - 1, 92, 9); }
  // 鬥氣:從腳邊往上竄的火舌
  function aura(c, x, y, h, w, t, a, cols) {
    c.save(); c.globalCompositeOperation = "lighter"; const base = c.createRadialGradient(x, y - h * .3, 10, x, y - h * .3, h * .8); base.addColorStop(0, cols[0]); base.addColorStop(1, "rgba(0,0,0,0)"); c.globalAlpha = a * .5; c.fillStyle = base; c.fillRect(x - h, y - h * 1.2, h * 2, h * 1.6);
    for (let i = 0; i < 34; i++) { const u = (t / (520 + rnd(i) * 420) + rnd(i + 60)) % 1, q = rnd(i + 120) * 2 - 1, l = h * (.28 + .3 * rnd(i + 9)), bx = x + q * w * (1 - u * .3), by = y - u * h * .8, sw = Math.sin(t / 110 + i * 2) * 16, z = 5 + 11 * rnd(i + 33); c.globalAlpha = a * Math.sin(u * 3.14) * .5; c.fillStyle = cols[i % cols.length]; c.beginPath(); c.moveTo(bx - z, by); c.quadraticCurveTo(bx - z * .4 + sw, by - l * .5, bx + sw * 1.5, by - l); c.quadraticCurveTo(bx + z + sw * .4, by - l * .4, bx + z, by); c.quadraticCurveTo(bx, by + z, bx - z, by); c.fill(); }
    for (let i = 0; i < 26; i++) { const u = (t / (900 + rnd(i) * 600) + rnd(i + 210)) % 1; c.globalAlpha = a * (1 - u); oval(c, x + (rnd(i + 230) * 2 - 1) * w * 1.7 + Math.sin(t / 200 + i) * 14, y - u * h * 1.25, 3.2 * (1 - u) + 1, 3.2 * (1 - u) + 1, cols[(i + 1) % cols.length]); } c.restore();
  }
  function speed(c, W, t, n, a, col, v) { c.strokeStyle = col; c.lineCap = "round"; for (let i = 0; i < n; i++) { const y = rnd(i + 11) * H, l = 160 + rnd(i + 5) * 380, x = ((rnd(i) * 1900 + t * v * (1 + rnd(i + 9))) % (W + 900)) - 450; c.globalAlpha = a * (.35 + rnd(i + 3) * .65); c.lineWidth = 2 + rnd(i + 21) * 7; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y); c.stroke(); } c.globalAlpha = 1; }
  function bars(c, W, k) { c.fillStyle = "#08061a"; c.fillRect(-70, -70, W + 140, 70 + 34 * k); c.fillRect(-70, H - 34 * k, W + 140, 34 * k + 70); }
  function intro(c, t, o) {
    const W = o.W;
    if (t < DUEL) {                                                  // 王牌投手站上投手丘:鏡頭慢慢推近,帽簷下眼睛一閃
      const k = t / DUEL, z = 1 + .16 * ez(k), s = 2.75, gl = t > 560, cy = 110; c.save(); c.translate(W / 2, cy); c.scale(z, z); c.translate(-W / 2, -cy); night(c, t, o, 372, -20 + 40 * k); mound(c, W, 474);
      aura(c, W / 2, 482, 360, 150, t, cl((t - 200) / 400) * .9, ["#2f5dff", "#6a4bff", "#36b8ff", "#8fd0ff"]); ace(c, W / 2, 476, s, o, "set", { face: gl ? "smirk" : "focus" }); c.restore();
      const e = (t - 560) / 340; if (e > 0 && e < 1) { const q = Math.sin(e * 3.14), x = W / 2 + (o.pit.left ? -1 : 1) * 10 * s * z * .74, y = cy + (476 - 108 * s - cy) * z; c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = .6 * q; oval(c, x, y, 360 * q, 3.5, "#bfe0ff"); c.restore(); star(c, x, y, 70 * q, "#fff", e * .9); star(c, x, y, 32 * q, "#9fd0ff", .78 - e); }
      const g = c.createRadialGradient(W / 2, 280, 200, W / 2, 280, W * .66); g.addColorStop(0, "rgba(8,6,26,0)"); g.addColorStop(1, "rgba(8,6,26,.72)"); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = `rgba(8,6,26,${1 - cl(t / 260)})`; c.fillRect(0, 0, W, H); bars(c, W, 1); return;
    }
    if (t < KICK) {                                                  // 投打對看:兩張臉從兩邊切進來
      const d = t - DUEL, k = ez(cl(d / 190)), sh = (1 - k) * W * .7, out = cl((d - 540) / 110), slow = d * .02;
      const half = (pts, a, b, dx, face, x, y, rev) => { c.save(); c.translate(dx, 0); c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); c.save(); c.clip(); const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(-60, -60, W + 120, H + 120); speed(c, W, rev ? 1e5 - t : t, 26, .34, "#fff", 1.5); QB.face(c, x, y, 5.2, face); c.restore(); c.restore(); };
      c.fillStyle = "#08061a"; c.fillRect(0, 0, W, H);
      half([[-20, -20], [W * .62, -20], [W * .38, H + 20], [-20, H + 20]], "#141a4e", "#4a6fe0", -sh, { ...o.pit, team: o.pteam, face: "smirk", turn: .5, hat: "cap" }, W * .24 + slow, 290, 0);
      half([[W * .62, -20], [W + 20, -20], [W + 20, H + 20], [W * .38, H + 20]], "#ff8a3c", "#8e1430", sh, { ...o.bat, team: o.team, face: "focus", turn: -.5, hat: "helmet" }, W * .77 - slow, 290, 1);
      if (k > .9) { const j = q => Math.sin(q * 5.1 + Math.floor(t / 45) * 2.3) * 17; c.lineJoin = "round"; [["#fff6c9", 24], ["#ffd84d", 13], ["#fff", 5]].forEach(([f, w]) => { c.strokeStyle = f; c.lineWidth = w; c.beginPath(); for (let i = 0; i <= 9; i++) { const u = i / 9; c.lineTo(lerp(W * .62, W * .38, u) + j(i), lerp(-20, H + 20, u)); } c.stroke(); }); }
      if (d < 260 && d > 150) { c.fillStyle = `rgba(255,255,255,${.8 * (1 - (d - 150) / 110)})`; c.fillRect(0, 0, W, H); } bars(c, W, 1); if (out > 0) { c.fillStyle = `rgba(255,255,255,${out})`; c.fillRect(0, 0, W, H); } return;
    }
    if (t < FLY) {                                                   // 低角度看投手:高抬腿、停一下、出手,球直衝鏡頭
      const d = t - KICK, up = ez(cl(d / 420)), s = 2.85, x = W * .5, y = 478, seq = [[2010, "kick"], [2190, "drive"], [2330, "cock"], [2440, "cock"], [2520, "rel"], [2650, "done"], [9999, "done"]]; let P = d < 420 ? mixH("set", "kick", up) : "kick"; for (let i = 0; i < seq.length - 1; i++) if (t >= seq[i][0] && t < seq[i + 1][0]) P = mixH(seq[i][1], seq[i + 1][1], ez((t - seq[i][0]) / (seq[i + 1][0] - seq[i][0])));
      const th = cl((t - 2440) / 200), hot = cl((t - 2100) / 200) * (t < 2520 ? 1 : 0), roll = lerp(.05, -.05, ez(cl(d / 960))), z = .98 + .1 * up + .14 * th; c.save(); c.translate(W / 2, 200); c.rotate(roll); c.scale(z, z); c.translate(-W / 2, -200); night(c, t, o, 402, 20 - d * .03); c.save(); c.globalAlpha = .1 + .16 * up; rays(c, x, 250, 14, t / 2600, i => i % 2 ? "#ffb04a" : "#ff5d3a"); c.restore(); mound(c, W, 474);
      aura(c, x, 484, 420, 190, t, .35 + .65 * up, ["#ff4a1e", "#ff8a2a", "#ff2f2f", "#ffc84a"]); ace(c, x, y, s, o, P, { face: t < 2190 ? "focus" : t < 2440 ? "focus" : "fire", ball: t >= 2010 && t < 2520 });
      if (hot > 0) { const hp = (typeof P === "string" ? HERO_P[P] : P).a0[1], hx = x + (o.pit.left ? -1 : 1) * hp[0] * s, hy = y + (hp[1] - 7) * s; c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = hot; const R = 96 + Math.sin(t / 22) * 12, g = c.createRadialGradient(hx, hy, 3, hx, hy, R); g.addColorStop(0, "rgba(255,240,190,1)"); g.addColorStop(.3, "rgba(255,150,60,.6)"); g.addColorStop(1, "rgba(255,70,20,0)"); c.fillStyle = g; c.fillRect(hx - R, hy - R, R * 2, R * 2); c.restore(); star(c, hx, hy, 46 * hot, "#fff", t / 120); }
      if (t > 2440 && t < 2620) { const u = (t - 2440) / 180, d2 = o.pit.left ? -1 : 1; c.save(); c.globalCompositeOperation = "lighter"; c.lineCap = "round"; [["rgba(255,120,40,.8)", 34], ["rgba(255,230,160,.9)", 13]].forEach(([f, w]) => { c.strokeStyle = f; c.lineWidth = w * (1 - u * .7); c.beginPath(); for (let i = 0; i <= 12; i++) { const a = lerp(-2.5, lerp(-2.5, .5, ez(cl(u * 1.5))), i / 12); c.lineTo(x + d2 * (10 + Math.cos(a) * 62) * s, y + (-72 + Math.sin(a) * 54) * s); } c.stroke(); }); c.restore(); }   // 甩臂的弧光
      if (th > .2) { c.save(); for (let i = 0; i < 18; i++) { const a = rnd(i) * 3.14, q = cl((t - 2470) / 290); c.globalAlpha = .9 * (1 - q); oval(c, x + (o.pit.left ? -1 : 1) * 40 * s + Math.cos(a) * (30 + q * 210), 484 - Math.sin(a) * q * 90, 18 * (1 - q * .5), 11 * (1 - q * .5), "#d9a477"); } c.restore(); } c.restore();
      bars(c, W, 1); const b = cl((t - 2520) / (FLY - 2520)); if (b > 0) { const q = Math.pow(b, 2.6), bx = lerp(x + (o.pit.left ? 1 : -1) * 48, W / 2, Math.sqrt(b)), by = lerp(110, H / 2, Math.sqrt(b)), R = 19 + q * 560; c.save(); c.globalCompositeOperation = "lighter"; const g = c.createRadialGradient(bx, by, R * .6, bx, by, R * 1.7); g.addColorStop(0, "rgba(255,170,70,.9)"); g.addColorStop(1, "rgba(255,80,30,0)"); c.fillStyle = g; c.fillRect(-60, -60, W + 120, H + 120); c.restore(); big(c, bx, by, R, t / 70); } return;
    }
    if (t < EYE) {                                                   // 球的特寫:帶著火焰飛過去
      const k = (t - FLY) / (EYE - FLY), g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#1a1346"); g.addColorStop(.5, "#6a2b62"); g.addColorStop(1, "#1a1346"); c.fillStyle = g; c.fillRect(0, 0, W, H); speed(c, W, t, 46, .75, "#ffb68a", 3.4); speed(c, W, t + 900, 16, .9, "#fff", 4.6);
      const x = W * (.46 - .06 * k) + Math.sin(t / 17) * 3, y = H / 2 + Math.cos(t / 13) * 4, R = 92 - 14 * k; fire(c, x, y, R, t, 1); big(c, x, y, R, -t / 46); c.save(); c.globalCompositeOperation = "lighter"; [1.16, 1.34].forEach((q, i) => { c.globalAlpha = .55 - i * .3; c.beginPath(); c.arc(x, y, R * q, 2.05, 4.23); c.strokeStyle = "#ffd9a0"; c.lineWidth = 11 - i * 4; c.lineCap = "round"; c.stroke(); }); c.restore();
      const w = 1 - cl((t - FLY) / 90); if (w > 0) { c.fillStyle = `rgba(255,255,255,${w})`; c.fillRect(0, 0, W, H); } bars(c, W, 1); return;
    }
    ground(c, t, o); if (t > 3280) pitch(c, t, o); c.save(); c.globalAlpha = .5; speed(c, W, t, 14, .5, "#fff", 3); c.restore();
    if (t < 3400) {                                                  // 打者的眼神:一條橫的特寫
      const k = ez(cl((t - EYE) / 60)), q = ez(cl((t - 3330) / 70)), hh = 150 * k * (1 - q); if (hh > 1) { c.save(); c.beginPath(); c.rect(0, H / 2 - hh, W, hh * 2); c.clip(); const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, "#8e1430"); g.addColorStop(1, "#ff8a3c"); c.fillStyle = g; c.fillRect(0, 0, W, H); speed(c, W, t, 24, .5, "#fff", 3.2); QB.face(c, W * .5 + (t - EYE) * .05, H / 2 - 42, 9.5, { ...o.bat, team: o.team, face: "fire", turn: .4, hat: "helmet" }); c.restore(); c.fillStyle = "#fff"; c.fillRect(0, H / 2 - hh - 6, W, 6); c.fillRect(0, H / 2 + hh, W, 6); }
    }
    bars(c, W, 1 - cl((t - 3400) / 120));
  }
  // 打出去之後,投手抬頭看著球飛過去。cols 是球的光
  function gaze(c, t, o, a, b, cols) {
    const W = o.W, k = (t - a) / (b - a); night(c, t, o, 372, 0); mound(c, W, 470); const p = q => { const u = cl(q * 1.25); return [lerp(-40, W * .95, u), lerp(400, -80, Math.pow(u, .9))]; };
    c.save(); c.globalCompositeOperation = "lighter"; cols.forEach((f, i) => { const off = (i - (cols.length - 1) / 2) * (cols.length > 3 ? 12 : 9); c.strokeStyle = f; c.lineCap = "round"; for (let j = 0; j < 22; j++) { const [x1, y1] = p(k - j * .016), [x2, y2] = p(k - (j + 1) * .016); c.globalAlpha = (1 - j / 22) * .95; c.lineWidth = 17 * (1 - j / 26); c.beginPath(); c.moveTo(x1 + off * .8, y1 + off); c.lineTo(x2 + off * .8, y2 + off); c.stroke(); } }); c.restore();
    const [x, y] = p(k); star(c, x, y, 66, "#fff", t / 150); big(c, x, y, 23, t / 60);
    const u0 = ez(cl(k * 1.5)), m = o.pit.left ? -1 : 1, G = { ...HERO_P.stand, h: [m * lerp(-2, 3, u0), -110, m * lerp(-5, 10, u0)] }; ace(c, W * .5, 478, 2.85, o, G, { face: "shock", turn: m * lerp(-.4, .5, u0) });
    bars(c, W, 1); const w = 1 - cl((t - a) / 140); if (w > 0) { c.fillStyle = `rgba(255,255,255,${w})`; c.fillRect(0, 0, W, H); }
  }
  // 打中的瞬間:停格、放射線、畫面震動
  function impact(c, t, o, end, cols, base) {
    const W = o.W, [hx, hy] = hitP(W), k = (t - HIT) / (end - HIT), q = Math.pow(1 - k, 2) * 13, z = 1 + .16 * ez(k); c.save(); c.translate(hx, hy); c.scale(z, z); c.translate(-hx + Math.sin(t * .9) * q, -hy + Math.cos(t * 1.3) * q); c.fillStyle = base; c.fillRect(-60, -60, W + 120, H + 120); c.globalAlpha = .8; rays(c, hx, hy, 18, t / 900, i => cols[i % cols.length]); c.globalAlpha = 1;
    const g = c.createRadialGradient(hx, hy, 10, hx, hy, 420); g.addColorStop(0, "#fff"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(-60, -60, W + 120, H + 120); batter(c, Math.min(t, HIT + 200), o); star(c, hx, hy, 74 + Math.sin(t / 25) * 14, "#fff", t / 300); big(c, hx, hy, 21, .6); [0, 130, 300].forEach(h => { const u = (t - HIT - h) / 480; if (u > 0 && u < 1) { c.globalAlpha = 1 - u; c.strokeStyle = "#fff"; c.lineWidth = 22 * (1 - u); c.beginPath(); c.arc(hx, hy, 40 + u * 520, 0, 7); c.stroke(); c.globalAlpha = 1; } }); c.restore();
    const w = 1 - cl((t - HIT) / 150); if (w > 0) { c.fillStyle = `rgba(255,255,255,${w})`; c.fillRect(0, 0, W, H); }
  }
  // N、R、SR:在球場裡結束
  function plain(c, t, o) {
    const W = o.W, [hx, hy] = hitP(W), sr = o.r === 2, col = ["#c9cad1", "#7fd0a0", "#6fb1ff"][o.r];
    if (!sr) {
      const p = q => { const k = cl((q - HIT) / 1050); return [lerp(hx, W * .7, k), lerp(hy, 220, k) - Math.sin(k * 3.14) * 130]; }, k = cl((t - HIT) / 1050), [x, y] = p(t); ground(c, t, o); flash(c, t, o, col); c.globalAlpha = .75; trail(c, p, t, 16, 16, 14, col); c.globalAlpha = 1; QB.ball(c, x, y, 13 + k * 9); const z = cl((t - 4560) / 330); if (z > 0) oval(c, x, y, ez(z) * W, ez(z) * W, col); return;
    }
    const A = 4250, B = 5250, BL = ["#2f78d6", "#6fb1ff", "#a9d2ff", "#4a93ea"]; if (t < A) return impact(c, t, o, A, BL, "#123a7a"); if (t < B) return gaze(c, t, o, A, B, ["#3f8cff", "#8cc6ff", "#3f8cff"]);
    const p = q => { const k = cl((q - B) / 1300); return [lerp(hx, W * .8, k), lerp(hy, 92, k) - Math.sin(k * 3.14) * 130]; }, [x, y] = p(t), k = cl((t - B) / 1300); ground(c, t, o, 1); const jump = Math.abs(Math.sin((t - B) / 190)) * 26; if (t < B + 900) batter(c, t, o); else QB.draw(c, at(W).x, at(W).y - jump, S, { ...o.bat, team: o.team, pose: "cheer", hat: "helmet", face: "joy", noBat: true });
    if (k < 1) { trail(c, p, t, 26, 18, 20, col); trail(c, p, t, 16, 18, 10, "#dcecff"); QB.ball(c, x, y, 15 - k * 8); }
    [[6500, .8, 110, 0], [6720, .56, 90, 3], [6930, .7, 210, 5], [7110, .38, 130, 1], [7290, .87, 220, 2], [7440, .5, 190, 4], [7580, .74, 90, 0]].forEach(([s, fx, fy, h], j) => { const q = (t - s) / 850; if (q < 0 || q > 1) return; const R = 180 * (1 - Math.pow(1 - q, 3)); c.globalAlpha = 1 - q * q; for (let i = 0; i < 40; i++) { const a = i / 20 * 6.283 + j, R2 = i < 20 ? R : R * .55; star(c, W * fx + Math.cos(a) * R2, fy + Math.sin(a) * R2 + q * q * 40, (i < 20 ? 22 : 15) * (1 - q * .4), i % 3 ? ["#6fb1ff", "#a9d2ff", "#fff"][(i + h) % 3] : "#fff", a); } c.globalAlpha = 1; });
    if (t > 6400) { const z = cl((t - 6400) / 180); c.save(); c.translate(W * .6, 420); c.rotate(-.05); c.scale(1.7 - .7 * z, 1.7 - .7 * z); c.globalAlpha = z; text(c, "全壘打！", 0, 0, 74, "#2f78d6", "#fff"); c.restore(); }
    const f = 1 - cl((t - B) / 140); if (f > 0) { c.fillStyle = `rgba(255,255,255,${f})`; c.fillRect(0, 0, W, H); } const z = cl((t - 7850) / 340); if (z > 0) oval(c, W * .6, 200, ez(z) * W, ez(z) * W, "#8cc0ff");
  }
  function comet(c, t, o, grow) {                                    // 彩色彗星:六色尾巴 + 星星
    const W = o.W, C = cam(t), P = q => { const [x, y] = pos(q, W); return [x, y + (C - cam(q)) * .55]; }, n = 44, pts = []; for (let i = 0; i <= n; i++) pts.push(P(Math.max(UP - 1, t - i * 19)));
    const h = pts[0], g = c.createRadialGradient(h[0], h[1], 4, h[0], h[1], 120 * grow); g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(.35, "rgba(214,190,255,.5)"); g.addColorStop(1, "rgba(150,120,255,0)");
    c.lineCap = "round"; RB.forEach((f, b) => { c.strokeStyle = f; for (let i = n - 1; i >= 0; i--) { const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], d = Math.hypot(x2 - x1, y2 - y1); if (d < .4) continue; const nx = -(y2 - y1) / d, ny = (x2 - x1) / d, u = i / n, w = (5.2 + u * 5) * Math.min(1.6, grow), off = (b - 2.5) * w + Math.sin(t / 90 - i * .32) * 4 * u; c.lineWidth = w * 1.25 * Math.pow(1 - u, .45); c.beginPath(); c.moveTo(x1 + nx * off, y1 + ny * off); c.lineTo(x2 + nx * off, y2 + ny * off); c.stroke(); } });
    const k0 = Math.floor(t / 34); for (let i = 2; i < 42; i++) { const k = k0 - i, q = k * 34; if (q < UP + 40) break; const age = (t - q) / 1430, [x, y] = P(q); star(c, x + (rnd(k) - .5) * (50 + age * 150), y + (rnd(k + 99) - .5) * (50 + age * 150), 11 * (1 - age) + 1, i % 4 ? RB[(k % 6 + 6) % 6] : "#fff", age * 3); }
    c.fillStyle = g; c.beginPath(); c.arc(h[0], h[1], 120 * grow, 0, 7); c.fill(); big(c, h[0], h[1], 17 * grow, t / 90);
  }
  function planets(c, t, o, a) {
    const W = o.W, d = (t - SPACE) / 1000; c.save(); c.globalAlpha = a;
    const gy = 640 + d * 22; oval(c, W * .42, gy + 330, 520, 520, "rgba(130,190,255,.22)"); oval(c, W * .42, gy + 330, 490, 490, "#5b8fd6"); c.save(); c.beginPath(); c.arc(W * .42, gy + 330, 490, 0, 7); c.clip(); [[-230, -390, 130, 44], [60, -430, 170, 36], [270, -350, 90, 50]].forEach(q => oval(c, W * .42 + q[0], gy + 330 + q[1], q[2], q[3], "#86c29a")); c.restore();          // 地球
    c.save(); c.translate(W * .17 - d * 6, 150); c.rotate(-.35); c.lineWidth = 13; c.strokeStyle = "#f3cf9a"; c.beginPath(); c.ellipse(0, 0, 92, 24, 0, Math.PI, 0); c.stroke(); oval(c, 0, 0, 54, 54, "#e59ab8"); c.save(); c.beginPath(); c.arc(0, 0, 54, 0, 7); c.clip(); c.fillStyle = "#f3b9cd"; c.fillRect(-60, -30, 120, 15); c.fillRect(-60, 14, 120, 11); c.restore(); c.beginPath(); c.ellipse(0, 0, 92, 24, 0, 0, Math.PI); c.stroke(); c.restore();     // 有環的行星
    c.save(); c.translate(W * .87 + d * 5, 380); oval(c, 0, 0, 46, 46, "#e9e4d2"); [[-16, -12, 10], [14, 6, 13], [-10, 20, 7], [16, -22, 6]].forEach(q => oval(c, q[0], q[1], q[2], q[2] * .85, "#cfc8b2")); c.restore();     // 月球
    const ux = W * .63 + Math.sin(d * 3) * 10, uy = 250 + Math.sin(d * 5) * 7; c.save(); c.translate(ux, uy); c.rotate(Math.sin(d * 4) * .12); c.scale(1.25, 1.25); c.fillStyle = "rgba(200,240,255,.6)"; c.beginPath(); c.arc(0, -4, 42, Math.PI, 0); c.fill(); c.save(); c.beginPath(); c.rect(-40, -70, 80, 68); c.clip(); c.strokeStyle = QB.INK; c.lineWidth = 2.5; [-9, 9].forEach(q => { c.beginPath(); c.moveTo(q * .6, -26); c.lineTo(q * 1.2, -37); c.stroke(); oval(c, q * 1.2, -37, 3, 3, "#ffe14d"); }); oval(c, 0, -14, 23, 18, QB.INK); oval(c, 0, -14, 20.5, 15.5, "#b4e39a"); [-8, 8].forEach(q => { oval(c, q, -18, 5, 5.5, "#fff"); oval(c, q, -18, 2, 2.4, QB.INK); }); oval(c, 0, -8, 3, 3.6, QB.INK); c.restore(); c.strokeStyle = QB.INK; c.lineWidth = 3; c.beginPath(); c.arc(0, -4, 42, Math.PI, 0); c.stroke(); c.beginPath(); c.ellipse(0, 2, 60, 15, 0, 0, 7); c.fillStyle = "#b9c3dd"; c.fill(); c.stroke(); [-34, 0, 34].forEach((q, i) => oval(c, q, 5, 5, 4, RB[(i * 2 + Math.floor(t / 160)) % 6])); c.restore();     // 被嚇到的外星人
    c.restore();
  }
  function ssr(c, t, o) {
    const W = o.W, [hx, hy] = hitP(W);
    if (t < LOOK) { impact(c, t, o, LOOK, RB, "#33206b"); }
    else if (t < HERO) gaze(c, t, o, LOOK, HERO, RB);
    else if (t < UP) {                                               // 打者特寫:彩色光芒裡慢慢放下球棒
      const d = t - HERO, k = d / (UP - HERO); c.fillStyle = "#33206b"; c.fillRect(0, 0, W, H); c.save(); c.globalAlpha = .62; rays(c, W * .34, 300, 18, t / 2600, i => RB[i % 6]); c.restore(); const g = c.createRadialGradient(W * .34, 290, 20, W * .34, 290, 430); g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H);
      const u = ez(cl((d - 420) / 260)), P = u <= 0 ? { ...QB.POSE.swing, fx: null } : u < 1 ? { ...QB.mix({ ...QB.POSE.swing, fx: null }, "cheer", u), bat: null, fx: null } : { ...QB.POSE.cheer, y: -13 - Math.abs(Math.sin((d - 680) / 170)) * 9 }; QB.draw(c, W * .33 - k * 16, 522, 4.4 - u * .75, { ...o.bat, team: o.team, P, hat: "helmet", face: d < 420 ? "fire" : "joy", noShadow: true });
      for (let i = 0; i < 26; i++) { const q = (t / 1300 + rnd(i + 70)) % 1; c.globalAlpha = Math.sin(q * 3.14); star(c, rnd(i + 20) * W, H - q * 580, 7 + rnd(i) * 13, i % 3 ? RB[i % 6] : "#fff", q * 3); } c.globalAlpha = 1; const w = Math.max(1 - cl(d / 140), cl((d - 1180) / 120)); if (w > 0) { c.fillStyle = `rgba(255,255,255,${w})`; c.fillRect(0, 0, W, H); }
    } else {
      const C = cam(t), a = C / 2300; c.fillStyle = mixc(["#0d0b26", "#2f3580", "#2b2468", "#150f38"], a); c.fillRect(0, 0, W, H);
      if (a > .35) for (let i = 0; i < 90; i++) { const z = .3 + rnd(i) * .7, y = (rnd(i + 200) * H + C * z * .25 + (t - UP) * .012 * z) % H, tw = .55 + .45 * Math.sin(t / 240 + i); c.globalAlpha = cl((a - .35) / .4) * tw; if (i % 9) oval(c, rnd(i + 50) * W, y, 1.1 + z * 1.4, 1.1 + z * 1.4, "#fff"); else star(c, rnd(i + 50) * W, y, 8 * z, i % 2 ? "#ffe9b0" : "#cfe0ff"); } c.globalAlpha = 1;
      if (a > .55) { const g = c.createLinearGradient(0, H, W, 0); g.addColorStop(.2, "rgba(120,80,220,0)"); g.addColorStop(.42, "rgba(214,120,220,.2)"); g.addColorStop(.58, "rgba(110,150,255,.22)"); g.addColorStop(.8, "rgba(120,80,220,0)"); c.globalAlpha = cl((a - .55) / .4); c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
      if (C < H) { const g = c.createLinearGradient(0, C - 420, 0, C); g.addColorStop(0, `rgba(${o.bg.top},0)`); g.addColorStop(1, `rgb(${o.bg.top})`); c.fillStyle = g; c.fillRect(0, C - 420, W, 421); c.save(); c.translate(0, C); ground(c, t, o, 1); c.restore(); }
      for (let i = 0; i < 9; i++) { const y = C - 160 - i * 150, x = rnd(i + 7) * W; if (y > -60 && y < H + 60) { c.globalAlpha = .75; [[0, 0, 58, 26], [-46, 10, 38, 18], [48, 10, 42, 18]].forEach(q => oval(c, x + q[0], y + q[1], q[2], q[3], "#e3e5f6")); c.globalAlpha = 1; } }
      const sp = Math.sin(cl((t - UP) / (SPACE - UP)) * 3.14); c.strokeStyle = `rgba(255,255,255,${.5 * sp})`; c.lineWidth = 3; c.lineCap = "round"; for (let i = 0; i < 26; i++) { const x = rnd(i + 31) * W, y = (rnd(i + 77) * 700 + C * 1.6) % 760 - 110; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 110 * sp); c.stroke(); }
      const pa = cl((t - SPACE + 450) / 500); if (pa > 0) planets(c, t, o, pa);
      const gr = t > LOOP ? 1 + Math.pow((t - LOOP) / (BANG - LOOP), 2) * 3.4 : 1; comet(c, t, o, Math.min(gr, 5));
      if (t > LOOP && t < BANG) { const [x, y] = pos(t, W), a = cl((t - LOOP) / 250); for (let i = 0; i < 54; i++) { const u = ((t - LOOP) / (430 + rnd(i) * 300) + rnd(i + 40)) % 1, b = rnd(i + 90) * 6.283, d = (1 - u * u) * 620 + 30; c.globalAlpha = a * u; star(c, x + Math.cos(b) * d, y + Math.sin(b) * d, 5 + 15 * u, i % 3 ? RB[i % 6] : "#fff", b); } c.globalAlpha = 1; }
      if (t > BANG) { const [x, y] = pos(t, W); RB.forEach((f, i) => { const R = (t - BANG - i * 55) * 2; if (R > 0) { c.strokeStyle = f; c.lineWidth = 26; c.beginPath(); c.arc(x, y, R, 0, 7); c.stroke(); } }); for (let i = 0; i < 30; i++) { const s = rnd(i + 400), q = (t - BANG) * (.5 + s), b = i / 30 * 6.283; star(c, x + Math.cos(b) * q, y + Math.sin(b) * q, 16, RB[i % 6], b); } const z = cl((t - BANG - 330) / 380); c.fillStyle = `rgba(255,255,255,${z})`; c.fillRect(0, 0, W, H); }
    }
    if (t > HERO + 480 && t < UP) { const z = cl((t - HERO - 480) / 160), out = 0; c.save(); c.globalAlpha = z * (1 - out); c.translate(W * .69, 250); c.rotate(-.06); c.scale(1.8 - .8 * z, 1.8 - .8 * z); text(c, "強棒出擊！", 0, 0, 86, "#8f3fe8", "#fff"); c.restore(); }
  }
  function frame(c, t, o) { c.save(); (t < HIT ? intro : o.r === 3 ? ssr : plain)(c, t, o); c.restore(); }
  const OPEN = [[0, "beat"], [430, "beat"], [570, "glint"], [860, "beat"], [DUEL, "slash"], [KICK, "rise"], [2380, "throw"], [FLY, "zoom"], [EYE, "beat"], [SW - 10, "swing"]];
  const CUE = [[[HIT, "hit"]], [[HIT, "hit"]], [[HIT, "big"], [4250, "rise"], [6400, "hr"], [6720, "pop"], [7110, "pop"], [7440, "pop"]], [[HIT, "big"], [HIT + 60, "crash"], [LOOK, "rise"], [HERO + 480, "hr"], [UP, "launch"], [SPACE - 200, "space"], [SPACE + 1900, "space"], [LOOP, "rise"], [BANG, "boom"]]].map(l => [...OPEN, ...l]);
  // 打擊區的背景:跟投手那邊同一座夜間球場,先畫好放著
  function back(W) {
    const b = document.createElement("canvas"), r = 1.5; b.width = Math.round(W * r); b.height = H * r; const x = b.getContext("2d"); x.scale(r, r); night(x, 0, { W }, 336); const a = at(W);
    x.strokeStyle = "rgba(255,255,255,.75)"; x.lineWidth = 6; x.beginPath(); x.moveTo(a.x + 150, 500); x.lineTo(W * .86, 338); x.moveTo(a.x - 60, 470); x.lineTo(W * .02, 372); x.stroke(); oval(x, a.x + 40, 512, 330, 74, "#5e3524"); oval(x, a.x + 40, 508, 318, 66, "#a8653d"); oval(x, a.x + 40, 500, 210, 36, "#bd784a");
    x.lineWidth = 5; x.beginPath(); x.moveTo(a.x - 74, 522); x.lineTo(a.x - 50, 470); x.lineTo(a.x + 66, 470); x.lineTo(a.x + 82, 522); x.closePath(); x.stroke(); x.fillStyle = "#fff"; x.beginPath(); x.moveTo(a.x + 118, 484); x.lineTo(a.x + 172, 484); x.lineTo(a.x + 180, 497); x.lineTo(a.x + 150, 508); x.lineTo(a.x + 118, 497); x.closePath(); x.fill();
    b.top = "13,11,38"; return b;
  }
  function play(o) {
    const k = document.createElement("canvas"), r = 1.5, c = k.getContext("2d"); k.width = Math.round(o.W * r); k.height = H * r; k.style.cssText = `position:absolute;left:0;top:0;width:${o.W}px;height:${H}px`; o.bg = back(o.W); let t0 = 0, id = 0, i = 0, over = false; const cue = CUE[o.r], hush = v => { if (o.hush) o.hush(v); }; hush(true);
    const stop = () => { if (over) return; over = true; cancelAnimationFrame(id); hush(false); o.done(); };
    const step = now => { if (over) return; if (!k.isConnected && t0) { over = true; hush(false); return; } t0 = t0 || now; const t = now - t0; if (t >= END[o.r]) return stop(); id = requestAnimationFrame(step); while (i < cue.length && t >= cue[i][0]) { if (t - cue[i][0] < 400) o.snd(cue[i][1]); i++; } c.setTransform(r, 0, 0, r, 0, 0); frame(c, t, o); };
    id = requestAnimationFrame(step); return { el: k, skip: stop };
  }
  return { play, frame, back, END, CUE };
})();
