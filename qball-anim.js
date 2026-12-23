// 職棒背號王的抽卡動畫。開頭都一樣(投球、揮棒),打出去才看得出這次最好的卡是哪一級:
// N/R 短短的飛球、SR 藍色全壘打加煙火、SSR 打到外太空變成彩色彗星。
// QBA.play({ W, r: 最高等級 0~3, bat: 打者外觀, team, snd, done }) 回傳要放進畫面的元素;QBA.frame 可以單獨畫某一格(檢查用)。
const QBA = (() => {
  const H = 540, HIT = 760, END = [1650, 1650, 2750, 5500], UP = 1250, SPACE = 2850, LOOP = 4850, RB = ["#ff5d6c", "#ff9f43", "#ffe14d", "#5fe08a", "#4dc3ff", "#b07bff"], S = 2.9;
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ez = k => k * k * (3 - 2 * k), rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const lerp = (a, b, k) => a + (b - a) * k, hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), mixc = (l, k) => { const p = cl(k, 0, .9999) * (l.length - 1), i = Math.floor(p), a = hex(l[i]), b = hex(l[i + 1]); return "rgb(" + a.map((v, j) => Math.round(lerp(v, b[j], p - i))).join(",") + ")"; };
  const oval = (c, x, y, a, b, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); };
  const star = (c, x, y, r, f, rot) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + (rot || 0), q = i % 2 ? r * .3 : r; c.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } c.closePath(); c.fill(); };
  const at = W => ({ x: W * .3, y: 486 }), hitP = W => [at(W).x + 60 * S, at(W).y - 42 * S], cam = t => ez(cl((t - UP) / (SPACE - UP))) * 2300;
  // 球在畫面上的位置(SSR):打中 → 畫面中央 → 在太空畫一個 8 字
  function pos(t, W) {
    const [hx, hy] = hitP(W); if (t <= UP) return [hx, hy]; if (t < SPACE - 750) { const k = ez(cl((t - UP) / 700)); return [lerp(hx, W / 2, k), lerp(hy, 270, k)]; }
    const a = Math.pow(cl((t - SPACE + 750) / (LOOP - SPACE + 750)), 1.55) * Math.PI * 2; return [W / 2 + W * .37 * Math.sin(a), 270 - 165 * Math.sin(2 * a)];
  }
  function rays(c, x, y, n, rot, col) { for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + rot; c.fillStyle = col(i); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 1500, y + Math.sin(a) * 1500); c.lineTo(x + Math.cos(a + 3.1416 / n) * 1500, y + Math.sin(a + 3.1416 / n) * 1500); c.fill(); } }
  function text(c, s, x, y, z, f, ol) { c.font = `900 ${z}px "Huninn","Microsoft JhengHei",sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.strokeStyle = QB.INK; c.lineWidth = z * .34; c.strokeText(s, x, y); c.strokeStyle = ol; c.lineWidth = z * .16; c.strokeText(s, x, y); c.fillStyle = f; c.fillText(s, x, y); }
  function batter(c, t, o) {
    const { x, y } = at(o.W), k = cl((t - 620) / 130), pose = k <= 0 ? { ...QB.POSE.ready, y: -Math.abs(Math.sin(t / 130)) * 2 } : k < 1 ? QB.mix("ready", "swing", k) : t < HIT + 220 ? QB.POSE.swing : { ...QB.POSE.swing, fx: null }, hot = t > HIT;
    QB.draw(c, x, y, S, { ...o.bat, team: o.team, P: pose, hat: "helmet", face: hot ? (o.r === 3 ? "fire" : "joy") : "focus" });
  }
  function ground(c, t, o) { c.drawImage(o.bg, 0, 0, o.W, H); c.fillStyle = "rgba(48,36,92,.24)"; c.fillRect(0, 0, o.W, H); batter(c, t, o); }
  function pitch(c, t, o) { const [hx, hy] = hitP(o.W), k = cl((t - 260) / (HIT - 260)); if (t < 260 || t >= HIT) return; const x = lerp(o.W + 60, hx, k), y = lerp(hy - 60, hy, k) - Math.sin(k * 3.14) * 26; c.strokeStyle = "rgba(255,255,255,.6)"; c.lineWidth = 6; c.lineCap = "round"; [-8, 0, 8].forEach((d, i) => { c.beginPath(); c.moveTo(x + 24, y + d); c.lineTo(x + 80 + i % 2 * 40, y + d - 6); c.stroke(); }); QB.ball(c, x, y, 14); }
  function flash(c, t, o, cols) { const [x, y] = hitP(o.W), k = (t - HIT) / 260; if (k < 0 || k > 1) return; c.globalAlpha = 1 - k; star(c, x, y, 40 + 130 * k, "#fff", .4); star(c, x, y, 30 + 90 * k, cols, 0); c.globalAlpha = 1; }
  function trail(c, p, t, n, dt, w, f) { for (let i = n; i > 0; i--) { const [x, y] = p(t - i * dt), u = i / n; oval(c, x, y, w * (1 - u) + 1, w * (1 - u) + 1, f); } }
  // N、R、SR:在球場裡結束
  function plain(c, t, o) {
    const W = o.W, [hx, hy] = hitP(W), sr = o.r === 2, col = ["#c9cad1", "#7fd0a0", "#6fb1ff"][o.r]; ground(c, t, o); pitch(c, t, o); flash(c, t, o, col); if (t < HIT) return;
    if (!sr) { const p = q => { const k = cl((q - HIT) / 620); return [lerp(hx, W * .66, k), lerp(hy, 230, k) - Math.sin(k * 3.14) * 110]; }, k = cl((t - HIT) / 620), [x, y] = p(t); c.globalAlpha = .75; trail(c, p, t, 12, 14, 13, col); c.globalAlpha = 1; QB.ball(c, x, y, 13 + k * 8); const z = cl((t - 1330) / 260); if (z > 0) oval(c, x, y, ez(z) * W, ez(z) * W, col); return; }
    const p = q => { const k = cl((q - HIT) / 950); return [lerp(hx, W * .8, k), lerp(hy, 96, k) - Math.sin(k * 3.14) * 130]; }, [x, y] = p(t), k = cl((t - HIT) / 950); if (k < 1) { trail(c, p, t, 26, 14, 20, col); trail(c, p, t, 16, 14, 10, "#dcecff"); QB.ball(c, x, y, 15 - k * 8); }
    [[1650, .8, 110, 0], [1850, .56, 90, 3], [2020, .7, 210, 5], [2150, .38, 130, 1]].forEach(([s, fx, fy, h], j) => { const q = (t - s) / 700; if (q < 0 || q > 1) return; const R = 175 * (1 - Math.pow(1 - q, 3)); c.globalAlpha = 1 - q * q; for (let i = 0; i < 40; i++) { const a = i / 20 * 6.283 + j, R2 = i < 20 ? R : R * .55; star(c, W * fx + Math.cos(a) * R2, fy + Math.sin(a) * R2 + q * q * 40, (i < 20 ? 22 : 15) * (1 - q * .4), i % 3 ? ["#6fb1ff", "#a9d2ff", "#fff"][(i + h) % 3] : "#fff", a); } c.globalAlpha = 1; });
    if (t > HIT + 120) { const z = cl((t - HIT - 120) / 160); c.save(); c.translate(W * .56, 420); c.rotate(-.05); c.scale(1.5 - .5 * z, 1.5 - .5 * z); c.globalAlpha = z; text(c, "全壘打!", 0, 0, 62, "#2f78d6", "#fff"); c.restore(); }
    const z = cl((t - 2430) / 300); if (z > 0) oval(c, W * .6, 200, ez(z) * W, ez(z) * W, "#8cc0ff");
  }
  function comet(c, t, o, grow) {                                    // 彩色彗星:六色尾巴 + 星星
    const W = o.W, C = cam(t), P = q => { const [x, y] = pos(q, W); return [x, y + (C - cam(q)) * .55]; }, n = 44, pts = []; for (let i = 0; i <= n; i++) pts.push(P(Math.max(UP - 1, t - i * 17)));
    const h = pts[0], g = c.createRadialGradient(h[0], h[1], 4, h[0], h[1], 120 * grow); g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(.35, "rgba(214,190,255,.5)"); g.addColorStop(1, "rgba(150,120,255,0)");
    c.lineCap = "round"; RB.forEach((f, b) => { c.strokeStyle = f; for (let i = n - 1; i >= 0; i--) { const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], d = Math.hypot(x2 - x1, y2 - y1); if (d < .4) continue; const nx = -(y2 - y1) / d, ny = (x2 - x1) / d, u = i / n, w = (5.2 + u * 5) * Math.min(1.6, grow), off = (b - 2.5) * w + Math.sin(t / 90 - i * .32) * 4 * u; c.lineWidth = w * 1.25 * Math.pow(1 - u, .45); c.beginPath(); c.moveTo(x1 + nx * off, y1 + ny * off); c.lineTo(x2 + nx * off, y2 + ny * off); c.stroke(); } });
    const k0 = Math.floor(t / 34); for (let i = 2; i < 42; i++) { const k = k0 - i, q = k * 34; if (q < UP + 40) break; const age = (t - q) / 1430, [x, y] = P(q); star(c, x + (rnd(k) - .5) * (50 + age * 150), y + (rnd(k + 99) - .5) * (50 + age * 150), 11 * (1 - age) + 1, i % 4 ? RB[(k % 6 + 6) % 6] : "#fff", age * 3); }
    c.fillStyle = g; c.beginPath(); c.arc(h[0], h[1], 120 * grow, 0, 7); c.fill(); c.save(); c.translate(...h); c.rotate(t / 90); QB.ball(c, 0, 0, 17 * grow); c.restore();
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
    if (t < HIT) { ground(c, t, o); pitch(c, t, o); return; }
    if (t < UP) {                                                    // 打中的瞬間:停格、彩色放射線
      const k = (t - HIT) / (UP - HIT), q = (1 - k) * 9; c.save(); c.translate(Math.sin(t * .9) * q, Math.cos(t * 1.3) * q); c.fillStyle = "#33206b"; c.fillRect(-30, -30, W + 60, H + 60); c.globalAlpha = .8; rays(c, hx, hy, 18, t / 900, i => RB[i % 6]); c.globalAlpha = 1; const g = c.createRadialGradient(hx, hy, 10, hx, hy, 420); g.addColorStop(0, "#fff"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H); batter(c, t, o); star(c, hx, hy, 60 + Math.sin(t / 25) * 14, "#fff", t / 300); QB.ball(c, hx, hy, 19); c.restore();
    } else {
      const C = cam(t), a = C / 2300; c.fillStyle = mixc(["#8b96c8", "#5a5fb0", "#2b2468", "#150f38"], a); c.fillRect(0, 0, W, H);
      if (a > .35) for (let i = 0; i < 90; i++) { const z = .3 + rnd(i) * .7, y = (rnd(i + 200) * H + C * z * .25 + (t - UP) * .012 * z) % H, tw = .55 + .45 * Math.sin(t / 240 + i); c.globalAlpha = cl((a - .35) / .4) * tw; if (i % 9) oval(c, rnd(i + 50) * W, y, 1.1 + z * 1.4, 1.1 + z * 1.4, "#fff"); else star(c, rnd(i + 50) * W, y, 8 * z, i % 2 ? "#ffe9b0" : "#cfe0ff"); } c.globalAlpha = 1;
      if (a > .55) { const g = c.createLinearGradient(0, H, W, 0); g.addColorStop(.2, "rgba(120,80,220,0)"); g.addColorStop(.42, "rgba(214,120,220,.2)"); g.addColorStop(.58, "rgba(110,150,255,.22)"); g.addColorStop(.8, "rgba(120,80,220,0)"); c.globalAlpha = cl((a - .55) / .4); c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
      if (C < H) { const g = c.createLinearGradient(0, C - 420, 0, C); g.addColorStop(0, `rgba(${o.bg.top},0)`); g.addColorStop(1, `rgb(${o.bg.top})`); c.fillStyle = g; c.fillRect(0, C - 420, W, 421); c.save(); c.translate(0, C); ground(c, t, o); c.restore(); }
      for (let i = 0; i < 9; i++) { const y = C - 160 - i * 150, x = rnd(i + 7) * W; if (y > -60 && y < H + 60) { c.globalAlpha = .75; [[0, 0, 58, 26], [-46, 10, 38, 18], [48, 10, 42, 18]].forEach(q => oval(c, x + q[0], y + q[1], q[2], q[3], "#e3e5f6")); c.globalAlpha = 1; } }
      const sp = Math.sin(cl((t - UP) / (SPACE - UP)) * 3.14); c.strokeStyle = `rgba(255,255,255,${.5 * sp})`; c.lineWidth = 3; c.lineCap = "round"; for (let i = 0; i < 26; i++) { const x = rnd(i + 31) * W, y = (rnd(i + 77) * 700 + C * 1.6) % 760 - 110; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 110 * sp); c.stroke(); }
      const pa = cl((t - SPACE + 450) / 500); if (pa > 0) planets(c, t, o, pa);
      const gr = t > LOOP ? 1 + Math.pow((t - LOOP) / 300, 2) * 2 : 1; comet(c, t, o, Math.min(gr, 5));
      if (t > LOOP + 120) { const [x, y] = pos(t, W); RB.forEach((f, i) => { const R = (t - LOOP - 120 - i * 45) * 2.2; if (R > 0) { c.strokeStyle = f; c.lineWidth = 26; c.beginPath(); c.arc(x, y, R, 0, 7); c.stroke(); } }); for (let i = 0; i < 30; i++) { const s = rnd(i + 400), q = (t - LOOP - 120) * (.5 + s), b = i / 30 * 6.283; star(c, x + Math.cos(b) * q, y + Math.sin(b) * q, 16, RB[i % 6], b); } const z = cl((t - 5180) / 270); c.fillStyle = `rgba(255,255,255,${z})`; c.fillRect(0, 0, W, H); }
    }
    if (t > HIT + 60 && t < 1900) { const z = cl((t - HIT - 60) / 140), out = cl((t - 1650) / 250); c.save(); c.globalAlpha = z * (1 - out); c.translate(W * .6, 96); c.rotate(-.06); c.scale(1.8 - .8 * z, 1.8 - .8 * z); text(c, "強棒出擊!", 0, 0, 78, "#8f3fe8", "#fff"); c.restore(); }
  }
  function frame(c, t, o) { c.save(); (o.r === 3 ? ssr : plain)(c, t, o); c.restore(); }
  const CUE = { 0: [[620, "swing"], [HIT, "hit"]], 1: [[620, "swing"], [HIT, "hit"]], 2: [[620, "swing"], [HIT, "big"], [1650, "hr"]], 3: [[620, "swing"], [HIT, "big"], [UP, "launch"], [SPACE, "space"], [LOOP + 120, "boom"]] };
  function back(W) { const b = document.createElement("canvas"); b.width = W; b.height = H; const x = b.getContext("2d"); QBG.paint(x, 6, W, QB.TEAM.B); const p = x.getImageData(Math.round(W * .5), 1, 1, 1).data, f = [48, 36, 92]; b.top = [0, 1, 2].map(i => Math.round(p[i] * .76 + f[i] * .24)).join(","); return b; }
  function play(o) {
    const k = document.createElement("canvas"), r = 1.5, c = k.getContext("2d"); k.width = Math.round(o.W * r); k.height = H * r; k.style.cssText = `position:absolute;left:0;top:0;width:${o.W}px;height:${H}px`; o.bg = back(o.W); let t0 = 0, id = 0, i = 0, over = false; const cue = CUE[o.r];
    const stop = () => { if (over) return; over = true; cancelAnimationFrame(id); o.done(); };
    const step = now => { if (over) return; if (!k.isConnected && t0) { over = true; return; } t0 = t0 || now; const t = now - t0; if (t >= END[o.r]) return stop(); id = requestAnimationFrame(step); while (i < cue.length && t >= cue[i][0]) { if (t - cue[i][0] < 400) o.snd(cue[i][1]); i++; } c.setTransform(r, 0, 0, r, 0, 0); frame(c, t, o); };
    id = requestAnimationFrame(step); return { el: k, skip: stop };
  }
  return { play, frame, back, END };
})();
