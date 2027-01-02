// Q 版棒球的比賽畫面。規則都在 qball-core.js,這裡只管畫面、操作和連線同步。
// 每一球的暫時資料全部放在 cur 這一個物件,換下一球時整個換掉(newPitch),不會有東西留到下一球。
const QM = (() => {
  const H = 540, INK = QB.INK, FONT = '"Huninn","Microsoft JhengHei","PingFang TC",system-ui,sans-serif', ZX = QC.ZX, ZY = QC.ZY, ZCY = 350, SWING = 110;
  let W = 960, cv, c, M = null, bg = {}, raf = 0, S = null;           // S:這場比賽;M:比賽狀態(core)
  const R = Math.random, clamp = QC.clamp, ease = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
  // P:職棒聯盟的電腦隊,顏色跟玩家那六隊一樣、隊徽不同。J 日本、T 高階、M 大聯盟的電腦隊:自己的顏色。後面再加 2:兩隊顏色太像時,客隊穿白色
  const OWN = { J: { Y: { main: "#ffd21f", dark: "#2b2b33", light: "#ffeb8f", ink: "#2b2230" }, R: { main: "#5ab4e6", dark: "#2b78ad", light: "#a9dcf7", ink: "#fff" }, C: { main: "#2b3f80", dark: "#18254f", light: "#6a80c0", ink: "#ffd976" }, B: { main: "#0b5cb8", dark: "#073e80", light: "#6fb2f2", ink: "#fff" }, G: { main: "#3a3a45", dark: "#202028", light: "#7a7a88", ink: "#ffd21f" }, O: { main: "#f47a20", dark: "#33303a", light: "#ffb277", ink: "#fff" } },
    T: { Y: { main: "#f5877a", dark: "#c4544a", light: "#ffc0b6", ink: "#fff" }, R: { main: "#d92b34", dark: "#9c1a22", light: "#ff8a86", ink: "#fff" }, C: { main: "#7a4e2c", dark: "#52321a", light: "#b5835a", ink: "#ffd976" }, B: { main: "#1f6fc4", dark: "#134a87", light: "#7fb4ee", ink: "#fff" }, G: { main: "#17939c", dark: "#0d646b", light: "#6fd0d4", ink: "#fff" }, O: { main: "#4b3fa3", dark: "#30276f", light: "#968bdd", ink: "#ffd976" } },
    M: { Y: { main: "#f0b429", dark: "#1d2c56", light: "#ffdc85", ink: "#1d2c56" }, R: { main: "#c8202f", dark: "#1c2b52", light: "#f08088", ink: "#fff" }, C: { main: "#7a1f33", dark: "#50111f", light: "#b7596d", ink: "#fff" }, B: { main: "#1558b0", dark: "#0c3873", light: "#74a9ec", ink: "#fff" }, G: { main: "#8cc4ee", dark: "#24467c", light: "#c6e3fa", ink: "#1f3b6b" }, O: { main: "#2f4379", dark: "#1a2748", light: "#6f82b8", ink: "#fff" } } };
  Object.keys(QB.TEAM).filter(k => k.length === 1).forEach(k => { const t = QB.TEAM[k]; QB.TEAM[k + "P"] = { ...t, ch: k + "P" }; Object.keys(OWN).forEach(j => { QB.TEAM[k + j] = { ...t, ...OWN[j][k], ch: k + j }; }); ["", "P", ...Object.keys(OWN)].forEach(j => { const t = QB.TEAM[k + j]; QB.TEAM[k + j + "2"] = { ...t, main: "#f5efe2", dark: t.main, light: "#fff", pants: t.light, ink: t.dark, ch: t.ch + "2" }; }); });

  // ---------- 聲音(都在 qball-sound.js) ----------
  const Q = typeof QS === "undefined" ? null : QS, snd = k => { if (Q) Q.snd(k); };
  // 音樂跟著局勢:0 平常、1 得點圈有人或兩好三壞、2 最後一局比分接近或滿壘
  const tense = () => { const d = Math.abs(M.sides[0].score - M.sides[1].score), on = M.bases.filter(x => x != null).length; return (M.inn >= QC.INN && d <= 2) || (on === 3 && d <= 4) ? 2 : M.bases[1] != null || M.bases[2] != null || (M.s === 2 && M.b === 3) ? 1 : 0; };

  // 比賽音樂:五首洗牌後每半局換一首,全部放過才會重複;最後一局比分接近固定放緊張的 match。
  // 雷鳴隊進攻、二壘或三壘有人:換成他們的應援曲。不管是玩家還是對手,換局或壘上清空就換回這半局的歌
  const POOL = ["march", "funk", "surf", "latin", "chip"]; let deck = [], played = "";
  const nextSong = () => { if (!deck.length) { deck = POOL.slice(); for (let i = deck.length - 1; i; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; } if (deck[0] === played) deck.push(deck.shift()); } return played = deck.shift(); };
  const song = () => { const k = M.inn + "-" + M.half; if (S.sk !== k) { S.sk = k; S.song = !S.bp && M.inn >= QC.INN && Math.abs(M.sides[0].score - M.sides[1].score) <= 2 ? "match" : nextSong(); } return ["C", "CP"].includes(kit0(M.half)) && !S.bp && (M.bases[1] != null || M.bases[2] != null) ? "thunder" : S.song; }, tune = () => { if (Q) { Q.music(song()); Q.heat(tense()); } };

  // ---------- 投影:打擊畫面(低鏡頭)和全景(高鏡頭) ----------
  const near = (x, y) => { const d = Math.max(3, y + 8.33); return { x: W / 2 + x * 400 / d, y: 130 + 2899 / d, s: .92 * Math.pow(26.3 / d, .78), m: 400 / d }; };
  const wide = (x, y) => { const p = QC.cam(x, y); p.x += W / 2; return p; };
  const zone = (x, y) => [W / 2 + x * ZX, ZCY + y * ZY];

  const text = (s, x, y, z, col, ol, w, al) => { c.font = `900 ${z}px ${FONT}`; c.textAlign = al || "center"; c.textBaseline = "middle"; c.lineJoin = "round"; if (w !== 0) { c.strokeStyle = ol || INK; c.lineWidth = w || z * .24; c.strokeText(s, x, y); } c.fillStyle = col; c.fillText(s, x, y); };
  const poly = (pts, col, w) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p.x == null ? p[0] : p.x, p.y == null ? p[1] : p.y) : c.moveTo(p.x == null ? p[0] : p.x, p.y == null ? p[1] : p.y)); c.closePath(); if (col) { c.fillStyle = col; c.fill(); } if (w) { c.strokeStyle = INK; c.lineWidth = w; c.lineJoin = "round"; c.stroke(); } };

  // ---------- 球場(先畫好存起來) ----------
  function layer(key, paint) {
    if (bg.W !== W) bg = { W }; if (!bg[key]) { const k = document.createElement("canvas"), r = cv.width / W; k.width = cv.width; k.height = cv.height; const old = c; c = k.getContext("2d"); c.scale(r, r); paint(); c = old; bg[key] = k; }
    c.drawImage(bg[key], 0, 0, W, H);
  }
  function crowd(y0, rows, sz, off, seat) {                            // seat:巨蛋的灰白座椅,有些位子沒坐人
    const skin = ["#ffdcb8", "#f3c08f", "#ffdcb8", "#c98a5a"], hats = ["#e8483f", "#2f7fd6", "#ffd84d", "#fff", "#f47a20", "#1f8f5a"];
    for (let r = 0; r < rows; r++) for (let i = -1; i < W / (sz * 2.7) + 1; i++) { const x = i * sz * 2.7 + (r % 2) * sz * 1.35, y = y0(x) + r * sz * 1.9, k = i * 7 + r * 3 + 50 + off; if (seat) { c.fillStyle = (i + r * 2 + 40) % 3 ? "#e4e7ea" : "#a3aab2"; c.beginPath(); c.roundRect(x - sz * 1.15, y - sz * .5, sz * 2.3, sz * 2.2, sz * .5); c.fill(); if ((i * 5 + r * 11 + 90) % 7 < 3) continue; } c.fillStyle = hats[k % 6]; c.beginPath(); c.roundRect(x - sz, y + sz * .6, sz * 2, sz * 1.8, sz * .6); c.fill(); c.fillStyle = skin[k % 4]; c.beginPath(); c.arc(x, y, sz * .95, 0, 7); c.fill(); c.fillStyle = hats[(k + 2) % 6]; c.beginPath(); c.arc(x, y - sz * .2, sz * .95, Math.PI, 0); c.fill(); if (S.rain && k % 3 === 0) { c.fillStyle = hats[Math.floor(k / 3 + r) % 6]; c.beginPath(); c.arc(x, y - sz * .5, sz * 1.75, Math.PI, 0); c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = sz * .16; c.stroke(); } c.fillStyle = INK; const e = sz * .2; c.fillRect(x - sz * .45, y + e * .3, e, e * 1.2); c.fillRect(x + sz * .25, y + e * .3, e, e * 1.2); c.fillRect(x - e, y + sz * .5, e * 2, e * .7); }
  }
  const arcPts = (P, r0, a, b, n = 24) => { const o = []; for (let i = 0; i <= n; i++) { const d = a + (b - a) * i / n, q = d * Math.PI / 180, r = typeof r0 === "function" ? r0(d) : r0; o.push(P(Math.sin(q) * r, Math.cos(q) * r)); } return o; };
  function diamond(P, ln) {                                          // 紅土、內野草皮、投手丘、壘線、壘包
    if (S.dome) return turf(P, ln); const D = "#dd9b62", G = "#7cc254", hy = 18.4, inf = []; for (let i = 0; i <= 40; i++) { const q = (-100 + 200 * i / 40) * Math.PI / 180; const x = Math.sin(q) * 29, y = hy + Math.cos(q) * 29; if (y > Math.abs(x) - 3) inf.push(P(x, y)); }
    poly([P(0, -4), ...inf.reverse()], D); poly([P(0, 3.6), P(16.4, 19.4), P(0, 35.6), P(-16.4, 19.4)], G);
    const e = P(0, 18), l = P(-3, 18); c.fillStyle = D; c.beginPath(); c.ellipse(e.x, e.y, e.x - l.x, (e.x - l.x) * .28, 0, 0, 7); c.fill();
    c.strokeStyle = "#fff"; c.lineWidth = ln; c.lineCap = "butt"; [-1, 1].forEach(s => { const a = P(s * .9, .9), b = P(s * 69.3, 69.3); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); });
    [1, 2, 3].forEach(i => { const [x, y] = QC.BP[i], z = ln > 3 ? 1.5 : .95, a = [P(x - z, y), P(x, y + z), P(x + z, y), P(x, y - z)]; poly(a, "#fff", 1.4); });
  }
  // ---------- 台北大巨蛋:照實景畫。人工草皮,紅土只有本壘、投手丘和壘包旁邊幾塊,外圈是橘紅色警戒區;黑色屋頂的弧形鋼架、一圈燈、灰色大牆、主螢幕 ----------
  const TURF = "#83bf50", TURF2 = "#8dc75a", TRACK = "#dc6a3c", CLAY = "#c9744a";
  function turf(P, ln) {
    const path = (l, w, a) => { c.save(); c.globalAlpha = a; c.strokeStyle = "#fff"; c.lineWidth = w; c.beginPath(); l.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke(); c.restore(); }, arc = []; c.lineCap = "butt";
    for (let i = 0; i <= 60; i++) { const q = (-110 + 220 * i / 60) * Math.PI / 180, x = Math.sin(q) * 29, y = 18.4 + Math.cos(q) * 29; if (y > Math.abs(x)) arc.push(P(x, y)); } path(arc, ln * .6, .5);
    [[18.6, 19.4], [0, 37.6], [-18.6, 19.4]].forEach(([x, y]) => poly(Array.from({ length: 25 }, (_, i) => P(x + Math.sin(i / 24 * 6.283) * 4.6, y + Math.cos(i / 24 * 6.283) * 4.2)), CLAY));
    const e = P(0, 18), l = P(-3, 18); c.fillStyle = CLAY; c.beginPath(); c.ellipse(e.x, e.y, e.x - l.x, (e.x - l.x) * .28, 0, 0, 7); c.fill();
    [-1, 1].forEach(s => path([P(s * .9, .9), P(s * 69.3, 69.3)], ln, 1)); [1, 2, 3].forEach(i => { const [x, y] = QC.BP[i], z = ln > 3 ? 1.5 : .95; poly([P(x - z, y), P(x, y + z), P(x + z, y), P(x, y - z)], "#fff", 1.4); });
  }
  function screen(x, y, w, hh, big) {                                 // 螢幕:主螢幕寫球場名字,旁邊的小螢幕只有色塊
    c.fillStyle = "#0e1118"; c.fillRect(x - w / 2 - 3, y - 3, w + 6, hh + 6); const g = c.createLinearGradient(0, y, 0, y + hh); g.addColorStop(0, "#2fb5dc"); g.addColorStop(1, "#1d5fc4"); c.fillStyle = g; c.fillRect(x - w / 2, y, w, hh);
    if (big) { c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `900 ${Math.round(w * .165)}px ${FONT}`; c.fillText("台北大巨蛋", x, y + hh * .46); c.fillStyle = "#ffd84d"; c.fillRect(x - w * .34, y + hh * .8, w * .68, 3); } else { c.fillStyle = "#eaf7ff"; c.fillRect(x - w * .3, y + hh * .3, w * .6, hh * .14); c.fillRect(x - w * .3, y + hh * .58, w * .4, hh * .14); }
  }
  function roof(rim) {                                                // rim(x):屋頂下緣的高度
    const edge = []; for (let x = 0; x <= W; x += 10) edge.push([x, rim(x)]); c.save(); c.beginPath(); c.moveTo(0, 0); edge.forEach(p => c.lineTo(...p)); c.lineTo(W, rim(W)); c.lineTo(W, 0); c.closePath(); c.fillStyle = "#1b1d24"; c.fill(); c.clip();
    c.strokeStyle = "#7f868d"; c.lineWidth = 1.7; for (let i = -14; i <= 14; i++) [-1, 1].forEach(s => { const x = W / 2 + i * W / 15; c.beginPath(); c.moveTo(x, rim(x) + 6); c.quadraticCurveTo(x + s * 34, 22, x + s * 150, -26); c.stroke(); });
    c.strokeStyle = "#5b6168"; c.lineWidth = 1.3; [16, 32, 46].forEach(d => { c.beginPath(); edge.forEach(([x, y], i) => i ? c.lineTo(x, y - d) : c.moveTo(x, y - d)); c.stroke(); }); c.restore();
    c.strokeStyle = "#d5d9dc"; c.lineWidth = 2.4; c.beginPath(); edge.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke();
    for (let i = 0; i < 13; i++) { const x = W * (i + .5) / 13, y = rim(x) - 3, g = c.createRadialGradient(x, y, 1, x, y, 17); g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(.3, "rgba(236,246,255,.5)"); g.addColorStop(1, "rgba(220,238,255,0)"); c.fillStyle = g; c.fillRect(x - 18, y - 18, 36, 36); c.fillStyle = "#fff"; [-6, 0, 6].forEach(d => c.fillRect(x + d - 2, y - 2, 4, 4)); }
  }
  function shell(y0, y1) {                                            // 灰色內凹的大牆,一片一片的
    const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, "#8d9195"); g.addColorStop(1, "#a9acae"); c.fillStyle = g; c.fillRect(0, y0, W, y1 - y0); c.strokeStyle = "rgba(60,64,70,.28)"; c.lineWidth = 1.2; for (let i = -12; i <= 12; i++) { c.beginPath(); c.moveTo(W / 2 + i * 40, y0); c.lineTo(W / 2 + i * 47, y1); c.stroke(); }
  }
  const pole = (x, y, l) => { c.strokeStyle = INK; c.lineWidth = 7; c.lineCap = "butt"; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - l); c.stroke(); c.strokeStyle = "#ffc93a"; c.lineWidth = 4; c.stroke(); };
  function domeNear() {
    const rim = x => 47 + 9 * Math.cos((x / W - .5) * 9); shell(36, 100); roof(rim); screen(W / 2, 53, 112, 42, true);
    c.fillStyle = "#e9e6df"; c.fillRect(0, 98, W, 8); c.fillStyle = "#3a3f47"; c.fillRect(0, 106, W, 40); crowd(() => 113, 2, 7.6, 2, true); [-1, 1].forEach(s => { const p = near(s * 69.3, 69.3); c.fillStyle = "#c9c8c3"; c.fillRect(p.x - s * 27 - 21, 84, 42, 58); screen(p.x - s * 27, 92, 30, 26); });
    poly([[0, 139], [W, 139], [W, 157], [0, 157]], "#54443c", 2.4); c.fillStyle = "#ffc93a"; c.fillRect(0, 139, W, 2.6); c.fillStyle = "rgba(255,255,255,.5)"; for (let i = -8; i < 9; i++) if (i % 4) c.fillRect(W / 2 + i * 62 - 17, 146, 34, 4);
    c.fillStyle = TURF; c.fillRect(0, 157, W, H); for (let i = -9; i < 10; i += 2) poly([[W / 2 + i * 34, 157], [W / 2 + (i + 1) * 34, 157], [W / 2 + (i + 1) * 170, H], [W / 2 + i * 170, H]], TURF2); c.fillStyle = TRACK; c.fillRect(0, 157, W, 6);
    [-1, 1].forEach(s => poly([near(s * 74, 64), near(s * 200, 64), near(s * 60, -2), near(s * 21, -2), near(s * 24, 9)], TRACK)); diamond(near, 4); [-1, 1].forEach(s => { const p = near(s * 69.3, 69.3); pole(p.x, p.y - 4, 104); });
  }
  function domeWide() {
    const wall = arcPts(wide, QC.fence, -47, 47, 40), top = wall.map(p => ({ x: p.x, y: p.y - 20 })), yAt = x => { const t = clamp((x - wall[0].x) / (wall[40].x - wall[0].x), 0, 1), i = Math.min(39, Math.floor(t * 40)); return wall[i].y; };
    c.fillStyle = "#3a3f47"; c.fillRect(0, 0, W, H); crowd(x => yAt(x) - 118, 8, 8.4, 3, true); const band = (d0, d1, f) => poly([...top.map(p => ({ x: p.x, y: p.y - d0 })), ...top.map(p => ({ x: p.x, y: p.y - d1 })).reverse()], f); band(46, 56, "#e9e6df"); screen(W / 2, 4, 126, 42, true);
    const gr = [{ x: -10, y: wall[0].y }, ...wall, { x: W + 10, y: wall[40].y }, { x: W + 10, y: H + 10 }, { x: -10, y: H + 10 }]; poly(gr, TRACK); const lawn = [...arcPts(wide, d => QC.fence(d) - 5, -45, 45, 40), ...[[67, 58], [32, 23], [24, 13], [19.5, 3], [18, -14], [-18, -14], [-19.5, 3], [-24, 13], [-32, 23], [-67, 58]].map(p => wide(...p))]; poly(lawn, TURF);
    c.save(); c.beginPath(); lawn.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.clip(); for (let r = 40; r < 124; r += 20) poly([...arcPts(wide, r, -60, 60), ...arcPts(wide, r + 10, -60, 60).reverse()], TURF2); c.restore();
    diamond(wide, 3); poly([...wall, ...top.slice().reverse()], "#54443c", 2.4); c.strokeStyle = "#ffc93a"; c.lineWidth = 3; c.beginPath(); top.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke(); [-1, 1].forEach(s => { const p = arcPts(wide, QC.fence, s * 45, s * 45, 1)[0]; pole(p.x, p.y, 92); });
  }
  // ---------- 戶外的天氣:白天、晚上、下雨(晚上也會下雨)。只有畫面不同 ----------
  function sky() {
    const n = S.night, r = S.rain, g = c.createLinearGradient(0, 0, 0, 110), [a, b, k] = n ? r ? ["#0d1428", "#2c3854", "#333e58"] : ["#0a1233", "#30468a", null] : r ? ["#8393a8", "#bcc7d0", "#74839a"] : ["#74c8ee", "#c6ecfb", "#fff"]; g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (n && !r) { c.fillStyle = "#fff"; for (let i = 0; i < 46; i++) { const x = i * 137.5 % W, y = i * 53.7 % 74, z = i % 5 ? 1 : 1.8; c.globalAlpha = .45 + i % 4 * .16; c.beginPath(); c.arc(x, y, z, 0, 7); c.fill(); } c.globalAlpha = 1; c.fillStyle = "#fff2c4"; c.beginPath(); c.arc(W / 2 + 6, 30, 15, 0, 7); c.fill(); c.fillStyle = a; c.beginPath(); c.arc(W / 2 + 13, 26, 13, 0, 7); c.fill(); }
    if (k) (r ? [[.06, 24, 1.7], [.24, 40, 1.5], [.42, 20, 1.8], [.56, 44, 1.4], [.72, 22, 1.8], [.92, 40, 1.7]] : [[.14, 44, 1.2], [.7, 34, 1], [.9, 58, .8]]).forEach(([x, y, z]) => { c.fillStyle = k; [[0, 0, 30, 10], [-12, -8, 14, 10], [10, -10, 17, 13]].forEach(e => { c.beginPath(); c.ellipse(W * x + e[0] * z, y + e[1] * z, e[2] * z, e[3] * z, 0, 0, 7); c.fill(); }); });
  }
  function tower(x, y, foot, z) {                                     // 晚上的燈塔:兩排燈,外面一大圈光
    c.strokeStyle = "#2a3350"; c.lineWidth = 6 * z; c.lineCap = "butt"; c.beginPath(); c.moveTo(x, y); c.lineTo(x, foot); c.stroke(); c.fillStyle = "#39456a"; c.beginPath(); c.roundRect(x - 34 * z, y - 16 * z, 68 * z, 32 * z, 5 * z); c.fill();
    c.save(); c.globalCompositeOperation = "lighter"; const g = c.createRadialGradient(x, y, 4, x, y, 120 * z); g.addColorStop(0, "rgba(255,250,220,.85)"); g.addColorStop(.25, "rgba(255,240,180,.34)"); g.addColorStop(1, "rgba(255,236,170,0)"); c.fillStyle = g; c.fillRect(x - 122 * z, y - 122 * z, 244 * z, 244 * z); c.restore();
    for (let i = 0; i < 8; i++) { const a = x + (i % 4 - 1.5) * 15 * z, b = y + (i < 4 ? -7 : 7) * z; c.fillStyle = "#fffbe6"; c.beginPath(); c.arc(a, b, 6 * z, 0, 7); c.fill(); c.strokeStyle = "#ffe48a"; c.lineWidth = 1.6 * z; c.stroke(); }
  }
  function beam(x, y, a, b, yy, k) { const g = c.createLinearGradient(0, y, 0, yy); g.addColorStop(0, `rgba(255,248,205,${k})`); g.addColorStop(1, "rgba(255,248,205,0)"); c.fillStyle = g; c.beginPath(); c.moveTo(x - 24, y); c.lineTo(x + 24, y); c.lineTo(b, yy); c.lineTo(a, yy); c.closePath(); c.fill(); }   // 從燈塔照下來的光
  function pool(x, y, a, b, k) { c.save(); c.translate(x, y); c.scale(1, b / a); const g = c.createRadialGradient(0, 0, a * .1, 0, 0, a); g.addColorStop(0, `rgba(255,246,190,${k})`); g.addColorStop(.6, `rgba(255,246,190,${k * .55})`); g.addColorStop(1, "rgba(255,246,190,0)"); c.fillStyle = g; c.beginPath(); c.arc(0, 0, a, 0, 7); c.fill(); c.restore(); }   // 地上照亮的一塊
  function puddle(x, y, a) {                                          // 積水:深色的水面,邊緣亮一圈,中間有反光
    const n = S.night, e = (dx, dy, p, q, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(x + dx * a, y + dy * a, p * a, q * a, 0, 0, 7); c.fill(); }; e(0, 0, 1.06, .27, n ? "rgba(200,215,255,.35)" : "rgba(235,245,255,.6)"); e(0, .012, 1, .235, n ? "rgba(34,52,104,.72)" : "rgba(86,122,158,.72)"); e(-.28, -.05, .4, .045, n ? "rgba(255,246,190,.85)" : "rgba(255,255,255,.8)"); e(.3, .07, .26, .032, n ? "rgba(255,246,190,.5)" : "rgba(255,255,255,.5)");
  }
  function wxNear() {
    if (S.rain) { c.fillStyle = "rgba(52,70,98,.2)"; c.fillRect(0, 78, W, H); [[-250, 212, 34], [262, 222, 30], [-120, 300, 44], [170, 356, 50], [-285, 420, 58], [300, 470, 54], [-60, 512, 40]].forEach(([x, y, a]) => puddle(W / 2 + x, y, a)); }
    if (!S.night) return; c.fillStyle = "rgba(10,16,58,.46)"; c.fillRect(0, 78, W, 79); c.fillStyle = "rgba(12,20,66,.4)"; c.fillRect(0, 157, W, H);
    c.save(); c.globalCompositeOperation = "lighter"; pool(W / 2, 250, W * .34, 92, .3); pool(W / 2, 470, W * .42, 120, .34); pool(W * .1, 330, 190, 80, .15); pool(W * .9, 330, 190, 80, .15); const l = [[W / 2 - 122, 30], [W / 2 + 122, 30]]; beam(...l[0], W / 2 - 230, W / 2 + 130, 330, .3); beam(...l[1], W / 2 - 130, W / 2 + 230, 330, .3); c.restore(); l.forEach(p => tower(...p, 84, .86)); [28, W - 28].forEach(x => tower(x, 40, 84, .8));
  }
  function wxWide() {
    if (S.rain) { c.fillStyle = "rgba(52,70,98,.2)"; c.fillRect(0, 0, W, H); [[-52, 74, 26], [50, 80, 24], [-8, 92, 22], [-30, 48, 28], [34, 54, 26], [16, 28, 30], [-22, 20, 30], [40, 10, 34], [-46, 12, 34]].forEach(([x, y, a]) => { const p = wide(x, y); puddle(p.x, p.y, a); }); }
    if (!S.night) return; c.fillStyle = "rgba(10,16,58,.5)"; c.fillRect(0, 0, W, H); const w0 = wide(0, 0);
    c.save(); c.globalCompositeOperation = "lighter"; [[0, 22, 300, 130, .4], [-46, 72, 200, 62, .3], [46, 72, 200, 62, .3], [0, 100, 210, 46, .3]].forEach(([x, y, a, b, k]) => { const p = wide(x, y); pool(p.x, p.y, a, b, k); }); pool(w0.x, w0.y, 170, 66, .2);
    const l = [[34, 92, 1], [W - 34, 92, 1], [W / 2 - 92, 26, .86], [W / 2 + 92, 26, .86]]; beam(34, 92, W * .16, W * .5, 400, .26); beam(W - 34, 92, W * .5, W * .84, 400, .26); beam(W / 2 - 92, 26, W * .22, W * .5, 300, .22); beam(W / 2 + 92, 26, W * .5, W * .78, 300, .22); c.restore(); l.forEach(([x, y, z]) => tower(x, y, y + 62, z));
  }
  const still = !!window.matchMedia && !!matchMedia("(prefers-reduced-motion: reduce)").matches;
  function rainFall(t, w) {                                           // 飄雨:畫在人物前面、資訊框後面。細又淡,不影響看球
    if (still) t = 0; c.save(); c.lineCap = "round"; c.strokeStyle = S.night ? "rgba(214,228,255,.5)" : "rgba(244,250,255,.75)"; const n = Math.round(W / 11), sl = -.2;
    for (let k = 0; k < 2; k++) { c.lineWidth = k ? 2 : 1.2; c.beginPath(); for (let i = k; i < n; i += 2) { const v = (k ? .62 : .44) * (w ? .8 : 1), y = (i * 97.3 + t * v) % (H + 60) - 30, x = ((i * 61.7 + y * sl) % W + W) % W, l = (k ? 21 : 14) * (w ? .75 : 1); c.moveTo(x, y); c.lineTo(x + l * sl, y + l); } c.stroke(); }
    c.lineWidth = 1.5; for (let i = 0; i < 16; i++) { const u = (t / 620 + i * .37) % 1, m = Math.floor(t / 620 + i * .37), x = (i * 173.1 + m * 91.7) % W, y0 = w ? 200 : 185, y = y0 + (i * 67.9 + m * 143.3) % (H - y0), z = (w ? 9 : 5 + (y - y0) / 26) * u; c.globalAlpha = 1 - u; c.beginPath(); c.ellipse(x, y, z, z * .32, 0, 0, 7); c.stroke(); } c.restore();
  }
  function bgNear() {
    if (S.dome) domeNear(); else {
    sky();
    c.fillStyle = "#e39a68"; c.fillRect(0, 78, W, 70); crowd(() => 86, 4, 7.6, 0);
    poly([[0, 140], [W, 140], [W, 156], [0, 156]], "#2f8f5b", 2.4);
    c.fillStyle = "#7cc254"; c.fillRect(0, 157, W, H); c.fillStyle = "#8ccd63"; for (let i = -9; i < 10; i += 2) poly([[W / 2 + i * 34, 157], [W / 2 + (i + 1) * 34, 157], [W / 2 + (i + 1) * 170, H], [W / 2 + i * 170, H]], "#8ccd63");
    diamond(near, 4); }
    const h = near(0, 0); c.fillStyle = S.dome ? CLAY : "#dd9b62"; c.beginPath(); c.ellipse(h.x, h.y + 6, 330, 66, 0, 0, 7); c.fill();
    c.strokeStyle = "#fff"; c.lineWidth = 3.5; [-1, 1].forEach(s => { const x = v => W / 2 + s * v; c.beginPath(); c.moveTo(x(70), 446); c.lineTo(x(178), 446); c.lineTo(x(206), 522); c.lineTo(x(80), 522); c.closePath(); c.stroke(); });
    wxNear();
    poly([[W / 2 - 30, 466], [W / 2 + 30, 466], [W / 2 + 37, 482], [W / 2, 497], [W / 2 - 37, 482]], "#fff", 2.4);
  }
  function bgWide() {
    if (S.dome) domeWide(); else {
    c.fillStyle = "#e39a68"; c.fillRect(0, 0, W, H); const wall = arcPts(wide, QC.fence, -47, 47, 40), top = wall.map(p => ({ x: p.x, y: p.y - 20 }));
    const yAt = x => { const t = clamp((x - wall[0].x) / (wall[40].x - wall[0].x), 0, 1), i = Math.min(39, Math.floor(t * 40)); return wall[i].y; }; crowd(x => yAt(x) - 118, 8, 8.4, 3);
    const gr = [{ x: -10, y: wall[0].y }, ...wall, { x: W + 10, y: wall[40].y }, { x: W + 10, y: H + 10 }, { x: -10, y: H + 10 }]; poly(gr, "#7cc254");
    c.save(); c.beginPath(); gr.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.clip(); for (let r = 40; r < 124; r += 20) { const a = arcPts(wide, r, -60, 60), b = arcPts(wide, r + 10, -60, 60).reverse(); poly([...a, ...b], "#8ccd63"); } c.restore();
    poly([...arcPts(wide, d => QC.fence(d) - 4, -45, 45), ...arcPts(wide, QC.fence, -45, 45).reverse()], "#dd9b62"); diamond(wide, 3); poly([...wall, ...top.reverse()], "#2f8f5b", 2.4);
    c.strokeStyle = "#ffd84d"; c.lineWidth = 3; c.beginPath(); top.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();
    }
    const h = wide(0, 0); c.fillStyle = S.dome ? CLAY : "#dd9b62"; c.beginPath(); c.ellipse(h.x, h.y, 62, 26, 0, 0, 7); c.fill(); poly([[h.x - 9, h.y - 5], [h.x + 9, h.y - 5], [h.x + 9, h.y + 1], [h.x, h.y + 7], [h.x - 9, h.y + 1]], "#fff", 1.6);
    wxWide();
  }

  // ---------- 人物 ----------
  const club = sd => QC.CLUB[M.sides[sd].npc], rgb = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)), kit0 = sd => QC.TEAMS[M.sides[sd].team].k + (club(sd) ? club(sd).k : "");
  const kit = sd => { const a = kit0(sd); if (sd) return a; const p = rgb(QB.TEAM[a].main), q = rgb(QB.TEAM[kit0(1)].main); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 58 ? a + "2" : a; };
  const nameOf = (p, sd) => club(sd) ? club(sd).n[p.t].slice(2) + " " + p.tag : p.name;   // 有正式球隊的聯盟:電腦隊的球員名字跟著隊名走,例如「綠鷹 98 號」
  const who = (card, sd, o) => { const p = QC.P(card); return { ...p.look, num: p.num, team: kit(sd), veil: S.veil != null && S.veil === card.p, ...o }; };
  // 晚上四面都有燈,腳下多兩道淡淡的影子
  const by = (o, x, y, s) => { if (S.night && !o.noShadow) { c.fillStyle = "rgba(6,10,40,.24)"; [-1, 1].forEach(k => { c.beginPath(); c.ellipse(x + k * 21 * s, y + 3 * s, 25 * s, 3.6 * s, k * .12, 0, 7); c.fill(); }); } if (o.veil) return shade(o, x, y, s); QB.draw(c, x, y, s, o); };
  // 還沒開放的球員(技能動畫的預告):整個人塗黑,外面一圈橘光
  let dark = null; function shade(o, x, y, s) {
    const T = c.getTransform(), k = dark || (dark = document.createElement("canvas")), x0 = Math.floor(T.a * (x - 120 * s) + T.e), y0 = Math.floor(T.d * (y - 165 * s) + T.f), w = Math.ceil(T.a * 240 * s), h = Math.ceil(T.d * 195 * s); if (k.width < w) k.width = w; if (k.height < h) k.height = h;
    const g = k.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, k.width, k.height); g.setTransform(T.a, 0, 0, T.d, T.e - x0, T.f - y0); QB.draw(g, x, y, s, { ...o, noShadow: true }); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = "#0d0a10"; g.fillRect(0, 0, k.width, k.height);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.shadowColor = "#ffb347"; c.shadowBlur = 7 * T.a; c.drawImage(k, 0, 0, w, h, x0, y0, w, h); c.restore();
  }
  function batFace(card) { const o = QC.stats(card), b = QC.off(M).score < QC.def(M).score; return M.s === 2 ? (o.men < 50 ? "nervous" : o.men > 72 ? "fire" : "focus") : b && o.men < 42 ? "nervous" : QC.P(card).r > 2 ? "smirk" : QC.P(card).look.face === "happy" ? "happy" : "focus"; }
  function pitFace(card) { const o = QC.stats(card), d = QC.def(M); return d.en < 30 ? "tired" : M.b === 3 || M.bases.filter(x => x != null).length > 1 ? (o.men < 52 ? "nervous" : "focus") : M.s === 2 ? "fire" : QC.P(card).look.mark === "tape" ? "focus" : "normal"; }

  // ---------- 流程 ----------
  const SLAM = 900, BRAWL = 11200;                                   // 摔球棒的時間點、雙方衝突動畫的長度
  const SLOW = .36;                                                  // 第二次重播的速度
  const tx = o => S.net.send({ ...o, a: S.ac });                     // 連線訊息都帶著「目前挑戰過幾次」:挑戰開始之前送出的動作,對方收到時就作廢
  const seal = () => { if (S.last && !S.last.after) S.last.after = QC.snap(M); };   // 有人做了下一個動作(投球、牽制、換投手):不能再挑戰上一球
  const now = () => S.pause ? S.pause : performance.now() - S.off;
  const meBat = () => M.half === S.me, act = () => !S.co || S.turn === S.co.seat, coTx = o => { if (S.co && act()) S.co.net.send(o); }, ez = () => S.bp && S.bp.dy ? QC.DERBY.ez : S.net || !meBat() ? 1 : QC.LEAGUE[S.lg].ez;   // 低聯盟的擊球判定放寬,只給玩家;畫出來的準心圈不變
  // 積分賽的進度交給外面存。ev:球剛有結果、動畫還沒演完,先在另一份上算好再存,免得看到壞結果就關掉重來
  const keep = ev => { if (!S || !S.onSave) return; let m = M; if (ev) { m = QC.loadMatch(JSON.parse(JSON.stringify(QC.packMatch(M)))); QC.apply(m, JSON.parse(JSON.stringify(ev))); } S.onSave(m, S.pk); };
  const first = () => { const f = S && S.onFirst; if (f) { S.onFirst = null; f(); } };   // 第一球出手(或直接故意四壞)才算正式開打
  function newPitch() { if (S.bp) bpReset(); const mine0 = S.turn; if (S.co) S.turn = ((M.sides[M.half].pa || 0) + (meBat() ? 0 : 1)) % 2; const o = S.cur, dg0 = o && o.st === "res" && o.r && !o.r.done && o.dg || 0; S.cur = { dg0, st: "ready", sd: M.half, bc: QC.batter(M), pc: QC.pitcher(M), L: QC.batL(M), pL: QC.pitL(M), bunt: false, bt: 0, t0: now(), pt: null, sw: null, ev: null, going: null, want: false, res: null, play: null, moves: [], cut: null, press: 0, lead: null, lt: 0, lon: true, pk: null }; const key = [M.inn, M.half, QC.off(M).idx].join(); if (!S.pk || S.pk.key !== key) S.pk = { key, n: 0 }; keep();
    if (!S.net && meBat()) M.inf = act() && !S.bp ? S.img && QC.canIn(M) ? +(R() < QC.imgRate(S.img, "di", .3)) : QC.npcStand(M, R) : 0; M.inf = QC.stand(M);
    if (!S.net && !meBat() && act()) { const p = QC.stealPlan(M), q = S.cur, G = S.img; q.bunt = G ? buntSpot() && R() < QC.imgRate(G, "bt", .05) : QC.npcBunt(M, R); const z = QC.squeezePlan(M); if (z && q.bunt && M.o < 2) q.plan = z.l; else if (p) { if (G ? R() < QC.imgRate(G, "st", .03) : QC.stealP(M, p.l[0]) > .68 && R() < (S.pk.n ? .06 : .14)) q.plan = p.l; if (q.plan || R() < .06) { q.lead = p.l; q.lt = now() + 150; } } }   /* 對手跑者想盜壘時會離壘很遠,偶爾是裝的 */
    const l = QC.P(QC.pitcher(M)).types; if (!l.includes(S.type)) S.type = "FB"; if (S.auto && !meBat()) autoAim(); tune(); if (S.co) { coTx({ t: "rd", inf: M.inf, l: S.cur.lead }); if (act() && mine0 !== S.turn) S.cur.res = { a: meBat() ? "換你打擊" : "換你投球", c: "#ffd84d", b: "", my: 1 }; } ui(); }
  function autoAim() { const a = QC.aimPitch(M, S.net ? 2 : S.lg, R); S.type = a.type; S.ax = clamp(a.x, -1.55, 1.55); S.ay = clamp(a.y, -1.55, 1.55); }   // 自動:每一球都重新選球種和落點,接著自己投出去(在 step 裡)
  const farLead = q => !meBat() && q.st === "ready" && !!q.lead && q.lon && q.lead.some(i => M.bases[i] != null);   // 對手的跑者離壘很遠
  // 投球速度:只改投手出手前等多久(毫秒),球速和揮棒時機都不變。五段,預設第四段「快」。記在這台裝置;連線和搭檔賽不套用,兩邊要一樣
  const PACE = "qbPace", PACES = [["最慢", 2700], ["慢", 1700], ["普通", 750], ["快", 0], ["最快", -750]];
  let pc5 = (() => { try { const v = localStorage.getItem(PACE); return /^[0-4]$/.test(v || "") ? +v : 3; } catch (_) { return 3; } })();
  const paced = ms => S.net || S.co || S.gone ? ms : Math.max(100, ms + PACES[pc5][1]);
  function pace(v) { if (v == null) return pc5; v = clamp(Math.round(+v) || 0, 0, 4); if (v === pc5) return v; pc5 = v; try { localStorage.setItem(PACE, String(v)); } catch (_) {} if (S && S.cur) S.cur.pw = now(); return v; }   // pw:改完重新等,才不會一按繼續球就飛過來
  function start(o) {
    stop(); S = { dome: !!o.dome, night: !o.dome && !!o.night, rain: !o.dome && !!o.rain, bp: o.bp ? { type: "RND", team: o.match.sides[1 - o.me].team, n: 0, h: 0, hr: 0, fb: null, dy: o.derby ? 1 : 0, out: 0, far: 0, goal: o.goal || 0 } : null, co: o.co || null, px: 0, py: 0, me: o.me, lg: o.lg == null ? 1 : o.lg, net: o.net || null, onEnd: o.onEnd, onSave: o.onSave || null, onFirst: o.onFirst || null, pk: o.pk || null, title: o.title || "", off: 0, pause: 0, cx: 0, cy: 0, ax: 0, ay: 0, type: "FB", box: o.box, inbox: [], ac: 0, n: 0, last: null, cur: null, shake: 0, kb: !!window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches, mouse: !!window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches }; S.rec = !o.net && !o.co && !o.bp && o.rec || null; S.img = !o.net && !o.co && !o.bp && o.img || null; M = o.match; if (!o.net && !o.co && !o.bp) { if (S.dome) delete M.wx; else M.wx = { ...(M.wx || QC.newWx(S.rain, Math.random)), r: S.rain ? 1 : 0 }; } cv = o.canvas; c = cv.getContext("2d"); o.box.replaceChildren(); buildUi(o.box); resize(o.w);
    S.cur = { st: "intro", sd: M.half, pc: QC.pitcher(M), bc: QC.batter(M), t0: now(), moves: [] }; ui(); bind(); keep(); tune(); if (S.bp) newPitch(); raf = requestAnimationFrame(loop); if (S.net || S.co) (S.net || S.co.net).onmessage = m => { S.inbox.push(m); };
  }
  function stop() { cancelAnimationFrame(raf); if (S && S.unbind) S.unbind(); if (S) S.box.replaceChildren(); S = null; }
  function resize(w) { W = w; const r = Math.min(2.5, Math.max(1.5, window.devicePixelRatio || 1)); cv.width = Math.round(W * r); cv.height = Math.round(H * r); cv.style.width = W + "px"; cv.style.height = H + "px"; c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); bg = {}; }
  let lt = 0; function loop() { if (!S) return; raf = requestAnimationFrame(loop); const t = performance.now(), ms = t - lt; lt = t; try { if (!S.pause && S.glide) S.glide(ms); step(); if (S) paint(); } catch (e) { console.error(e); } }

  // ---------- 打擊練習:電腦一直投,只判定這一球打得怎樣,不跑壘、不算球數,也不寫進任何紀錄 ----------
  function bpReset() {                                               // 每一球都從一局、無人在壘、沒有球數、投手體力全滿開始
    const b = S.bp, d = 1 - S.me; if (b.dy) return bpZero(d); if (b.lg != null) { S.lg = b.lg; b.lg = null; const f = QC.newMatch(QC.npcSide(S.lg, b.team, R), M.sides[S.me]).sides[0]; M.sides[d] = f; }
    bpZero(d);
  }
  function bpZero(d) {
    Object.assign(M, { inn: 1, half: S.me, o: 0, b: 0, s: 0, bases: [null, null, null], hb: 0, inf: 0, own: {}, eo: 0, led: 1 }); M.sides.forEach(s => { s.score = 0; }); Object.assign(M.sides[d], { en: 100, pn: 0, ip: 0, pit: "sp" });
  }
  function bpPitch() {                                               // 選「隨機」時六種球都會來。好球投多一點,才有得打;不會投到打者身上
    if (S.bp.dy) return QC.derbyPitch(S.bp.hr, R); const k = Object.keys(QC.PIT), a = QC.aimPitch({ ...M, b: 3 }, S.lg, R), p = QC.makePitch(M, S.bp.type === "RND" ? k[Math.floor(R() * k.length)] : S.bp.type, a.x, a.y, R); p.hb = 0; return p;
  }
  function bpSet(o) { if (o.type) S.bp.type = o.type; if (o.lg != null) { S.bp.lg = o.lg === S.lg ? null : o.lg; if (S.cur.st === "ready") newPitch(); } snd("tap"); ui(); }   // 球投出去之後才換聯盟:下一球開始算
  const bpLg = () => S.bp.lg == null ? S.lg : S.bp.lg;
  function bpClear() { Object.assign(S.bp, { n: 0, h: 0, hr: 0, fb: null }); snd("tap"); ui(); }
  function bpSettle(ev) {
    const q = S.cur, b = S.bp, s = q.sw, p = ev.k === "play" ? ev.play : null, hit = p && !!QC.HITS[p.kind]; q.ev = ev; q.t0 = now();
    if (s) { b.n++; if (hit) b.h++; if (p && p.kind === "hr") { b.hr++; b.far = Math.max(b.far, p.dist); } } if (b.dy && !(p && p.kind === "hr") && (s || ev.k === "strike")) b.out++;   // 全壘打大賽:沒打出全壘打、好球沒揮都算一個出局
    const T = p ? (s.bunt && p.kind === "single" ? "短打安打！" : KT[p.kind][0]) : ev.k === "foul" ? "界外球" : s ? (s.bunt ? "短打落空" : "揮棒落空") : ev.k === "strike" ? "好球，沒揮棒" : "壞球，沒揮棒", good = hit || p && p.kind === "error";
    q.res = { a: p || ev.k === "foul" || s ? T : ev.k === "strike" ? "好球" : "壞球", c: good ? "#ffd84d" : p ? "#ff8a78" : ev.k === "ball" ? "#8fe3a0" : "#fff", b: p && p.dist > 25 && !s.bunt ? p.dist + " 公尺" : "" };
    if (b.dy && !(p && p.kind === "hr") && q.res.a !== "壞球") q.res = { a: p && hit ? "差一點！" : q.res.a, c: "#ff8a78", b: b.out >= QC.DERBY.outs ? "結束！" : [q.res.b, /出局|殺/.test(q.res.a) ? "" : "出局"].filter(Boolean).join("，") };
    b.fb = { t: T, c: good ? "good" : "", s: s && { bunt: !!s.bunt, dt: Math.round(s.dt), x: (s.cx - s.bx) * ZX * QC.CM, y: (s.cy - s.by) * ZY * QC.CM, d: Math.hypot(s.cx - s.bx, s.cy - s.by) / (s.bunt ? 1 : curR(s.big)) } };
    if (p) { q.play = p; q.st = "hit"; q.dur = 1500; snd(p.kind === "hr" || p.ev > 150 ? "big" : "hit"); } else { q.st = "res"; q.dur = s ? 1000 : 800; snd(ev.k === "foul" ? "hit" : ev.k === "ball" ? "ball" : "strike"); if (ev.k !== "foul") snd("mitt"); } ui();
  }
  function bpTime(dt) { const a = Math.abs(dt); return a <= 20 ? "時機剛好" : (dt < 0 ? "太早" : "太晚") + " " + (a / 1000).toFixed(2) + " 秒"; }
  function bpAim(f) { const x = Math.round(Math.abs(f.x)), y = Math.round(Math.abs(f.y)), l = [x && `偏${f.x < 0 ? "左" : "右"} ${x}`, y && `偏${f.y < 0 ? "高" : "低"} ${y}`].filter(Boolean); return f.d <= .2 || !l.length ? "準心很準" : "準心" + l.join("、") + " 公分"; }
  function bpUi(box) {                                                // 上面兩排選聯盟和球種,左邊統計,右邊是上一球的回饋
    const el = (t, cls, ...k) => { const e = document.createElement(t); e.className = cls; e.append(...k); return e; }, B = S.u.bp = { lg: [], ty: [] }, chip = (l, t, f, key) => { const b = btn(t, "mt", f); l.push([b, key]); return b; };
    const row = (t, l) => { const r = el("div", "bprow", el("span", "", t), ...l); r.setAttribute("role", "group"); r.setAttribute("aria-label", t); return r; };
    B.n = el("b", ""); B.h = el("b", ""); B.hr = el("b", ""); B.fb = el("div", "bpfb"); B.fb.setAttribute("role", "status");
    if (S.bp.dy) { B.far = el("b", ""); B.dl = Array.from({ length: QC.DERBY.outs }, () => el("i", "")); B.dots = el("div", "dyd", ...B.dl); B.dots.setAttribute("role", "img"); box.append(el("div", "dyb", el("div", "", el("span", "", "全壘打"), B.hr), el("div", "", el("span", "", "最遠"), B.far), S.bp.goal ? el("div", "", el("span", "", "目標"), el("b", "", String(S.bp.goal))) : "", el("div", "dyo", el("span", "", "出局"), B.dots)), B.fb); return; }
    box.append(el("div", "bpset", row("聯盟", QC.LEAGUE.map((l, i) => chip(B.lg, l.n === "大聯盟" ? l.n : l.n.replace(/(棒球)?聯盟$/, ""), () => bpSet({ lg: i }), i))), row("球種", ["RND", ...Object.keys(QC.PIT)].map((k, i) => cap(chip(B.ty, k === "RND" ? "隨機" : QC.PIT[k].n, () => bpSet({ type: k }), k), String(i + 1))))),
      el("div", "bpst", ...[["揮棒", B.n], ["安打", B.h], ["全壘打", B.hr]].map(([t, b]) => el("div", "", el("span", "", t), b)), btn("重置", "mt", bpClear)), B.fb);
  }
  function bpShow() {
    const B = S.u.bp, b = S.bp, f = b.fb, mark = (l, v) => l.forEach(([e, k]) => { e.classList.toggle("on", k === v); e.setAttribute("aria-pressed", k === v); }); mark(B.lg, bpLg()); mark(B.ty, b.type); B.n.textContent = b.n; B.h.textContent = b.h; B.hr.textContent = b.hr; if (b.dy) { B.far.textContent = b.far ? b.far + " 公尺" : "–"; B.dots.setAttribute("aria-label", `${b.out} 個出局，共 ${QC.DERBY.outs} 個`); B.dl.forEach((e, i) => e.classList.toggle("on", i < b.out)); }
    if (B.last === f) return; B.last = f; B.fb.replaceChildren(); B.fb.hidden = !f; if (!f) return; const add = (t, cls, s) => { const e = document.createElement(t); e.className = cls; e.textContent = s; B.fb.append(e); return e; }; add("strong", f.c, f.t); if (!f.s) return;
    if (!f.s.bunt) { add("p", "", bpTime(f.s.dt)); const g = add("div", "bpbar", ""), i = document.createElement("i"); i.style.left = 50 + clamp(f.s.dt / 160, -1, 1) * 47 + "%"; g.setAttribute("aria-hidden", "true"); g.append(i); const k = add("div", "bpk", ""); ["早", "剛好", "晚"].forEach(t => { const e = document.createElement("span"); e.textContent = t; k.append(e); }); } add("p", "", bpAim(f.s));
  }

  // 玩家分身:記下這一球玩家怎麼打、怎麼投(只記單人打電腦的比賽)
  const buntSpot = () => M.bases.some(x => x != null) && M.o < 2 && M.s < 2;
  function recPitch(q, pt, plan) {
    const o = S.rec; if (!o || !act()) return;
    if (meBat()) { if (plan) QC.imgHit(o, "st", !!q.want && !q.sq); if (buntSpot()) QC.imgHit(o, "bt", !!q.bunt); return; }
    if (QC.canOut(M)) QC.imgHit(o, "po", !!pt.po); if (pt.po) return; QC.imgPit(o, QC.P(QC.pitcher(M)).types.indexOf(pt.type), S.ax, S.ay);
    if (M.bases.some(x => x != null)) QC.imgHit(o, "pk", false); if (QC.canIn(M)) QC.imgHit(o, "di", M.inf === 1); if (QC.threat(M).open) QC.imgHit(o, "ib", false);
  }
  // 分身投球前:照本人的習慣決定要不要故意四壞、牽制、外吊球。做了就回傳 true(這一球先不投)
  function ghostTac(q) {
    const G = S.img; if (q.tac) return false; q.tac = 1; if (QC.threat(M).open && R() < QC.imgRate(G, "ib", .02)) { walkIt(); return true; }
    const on = [0, 1, 2].filter(i => M.bases[i] != null); if (on.length && S.pk.n < MAXPICK && R() < QC.imgRate(G, "pk", .02)) { const i = on.find(k => leads(q, k)) ?? on[Math.floor(R() * on.length)]; startPick(i, R() < QC.pickP(M, i, leads(q, i) && q.want) ? 1 : 0); return true; }
    if (QC.canOut(M) && R() < QC.imgRate(G, "po", .02)) { q.res = null; throwPitch(QC.pitchOut(M, R)); return true; } return false;
  }
  const wantPlan = q => q.want ? (q.sq ? QC.squeezePlan(M) : QC.stealPlan(M)) : null;   // 玩家按了盜壘或強迫取分:誰會跑
  function throwPitch(pt) {                                          // 開始投一球(抬腿 → 出手)
    const q = S.cur; if (q.st !== "ready") return; q.pt = pt; q.st = "wind"; q.t0 = now(); q.fly = QC.travel(pt.km); seal(); QC.usePitch(M); first(); if (!act()) return ui();
    const p = QC.stealPlan(M); if (meBat()) { if (wantPlan(q)) q.going = wantPlan(q).l; } else if (!S.net && q.plan) q.going = q.plan;
    if (!meBat() && !S.net) { q.sw = S.img ? QC.imgSwing(S.img, M, pt, S.lg, R, q.bunt) : QC.npcSwing(M, pt, S.lg, R); } recPitch(q, pt, p); coTx({ t: "p", p: pt, go: q.going, sw: q.sw, bt: q.bunt ? 1 : 0 }); ui();
  }
  // 牽制:投手丟向有人的壘包。連線時由打擊那一方判定,和其他結果一樣
  const MAXPICK = 2, BAG = [["1B", 22.2, 19], ["SS", -3.4, 38.2], ["3B", -22.2, 19]], leads = (q, i) => !!q.lead && q.lead.includes(i), goes = (q, i) => !!q.going && q.going.includes(i), leadU = (q, t, i) => { if (!leads(q, i)) return 0; const e = ease(clamp((t - q.lt) / 500, 0, 1)); return (i === 1 ? .22 : .14) * (q.lon ? e : 1 - e); };
  function startPick(i, out) { const q = S.cur, t = now(); seal(); q.pk = { i, out, b0: M.bases.slice(), u: leadU(q, t, i) }; q.st = "pick"; q.t0 = t; q.res = null; S.pk.n++; ui(); }
  function doPick(i) { const q = S.cur; if (!act() || meBat() || q.st !== "ready" || M.bases[i] == null || S.pk.n >= MAXPICK) return; if (S.rec) QC.imgHit(S.rec, "pk", true); if (S.net) { tx({ t: "pk", i }); startPick(i, null); } else { const out = R() < QC.pickP(M, i, leads(q, i)) ? 1 : 0; coTx({ t: "pk", i, out }); startPick(i, out); } }
  function settlePick() { const q = S.cur, k = q.pk, good = meBat() !== !!k.out; q.r = QC.apply(M, { k: "pick", i: k.i, out: k.out }); keep(); q.st = "res"; q.t0 = now(); q.dur = 1250; q.res = { a: k.out ? "牽制出局！" : "安全回壘", c: k.out ? "#ffd84d" : "#fff", b: "" }; snd("mitt"); if (k.out) snd(good ? "good" : "out"); ui(); }
  // 短打:先擺好姿勢,球到的時候準心對到球就會碰到;再按一次收回
  function bunt() { const q = S.cur; if (!S || S.bp && S.bp.dy || !act() || !meBat() || !["ready", "wind", "fly"].includes(q.st) || q.sw) return; q.bunt = !q.bunt; q.bt = now(); if (q.st === "ready" && !q.bunt && q.sq) q.want = q.sq = false; if (S.net) tx({ t: "bt", on: q.bunt ? 1 : 0 }); coTx({ t: "bt", on: q.bunt ? 1 : 0 }); snd("tap"); ui(); }
  // 盜壘:誰會跑由 QC.stealPlan 決定,跑者會先離壘遠一點。二、三壘有人時沒有盜壘,S 鍵就當強迫取分
  const leadOff = (q, l, on) => { q.lead = l; q.lon = on; q.lt = now(); if (S.net) tx({ t: "ld", on: on ? 1 : 0 }); coTx({ t: "ld", l, on: on ? 1 : 0 }); };
  function steal() { const q = S.cur, p = QC.stealPlan(M); if (!act() || !meBat() || q.st !== "ready") return; if (!p) return squeeze(); if (q.sq) bunt(); q.want = !q.want; leadOff(q, p.l, q.want); snd("tap"); ui(); }
  // 強迫取分:三壘有人就能下。打者一起擺短打,跑者不先離壘太遠,免得被看出來。跟盜壘只能選一個
  function squeeze() { const q = S.cur; if (!act() || !meBat() || q.st !== "ready" || S.bp || !QC.squeezePlan(M)) return; if (q.want && !q.sq) leadOff(q, q.lead, false); q.want = q.sq = !q.sq; if (q.bunt !== q.sq) return bunt(); snd("tap"); ui(); }
  // 故意四壞:按兩次才算(第一次問「確定？」),打者直接上一壘,不用投球
  function ibb() { const q = S.cur; if (!act() || meBat() || q.st !== "ready" || S.bp) return; if (!q.ibk || now() - q.ibk > 2500) { q.ibk = q.mt = now(); snd("tap"); ui(); return; } if (S.rec && QC.threat(M).open) QC.imgHit(S.rec, "ib", true); if (S.net) tx({ t: "ib" }); coTx({ t: "ib" }); walkIt(); }
  const walkIt = () => { seal(); first(); settle({ k: "ibb" }); };
  // 換投手:按鈕(X)先打開名單(S.ask),選了人才真的換。名單開著時「自動」先不投
  const canSub = () => act() && S.cur.st === "ready" && !meBat() && !S.bp && M.sides[S.me].pit === "sp";
  function sub(p) { if (!canSub()) return; seal(); QC.subPitcher(M, S.me, p); p = M.sides[S.me].rp.p; if (S.net) tx({ t: "sub", p }); coTx({ t: "sub", p }); snd("tap"); newPitch(); }
  function askSub() { if (!canSub()) return; S.ask = !S.ask; S.cur.mt = now(); snd("tap"); ui(); }
  function armList() {                                               // 換投名單:一列一位,顯示上場時的能力
    const el = (t, cls, s) => { const e = document.createElement(t); if (cls) e.className = cls; if (s != null) e.textContent = s; return e; }, hd = el("div", "msh"), x = cap(btn("取消", "mt bk", askSub), "X"); hd.append(x, el("b", "", "換誰上場？"), el("span", "", `上場時體力 ${QC.RP_EN}，一場只能換一次`));
    const rows = QC.arms(M, S.me).map((cd, i) => { const p = QC.P(cd), o = QC.armOf(M, S.me, cd), b = cap(btn("", "msr", () => sub(cd.p)), String(i + 1)); b.style.borderLeftColor = QB.TEAM[QC.TEAMS[p.t].k].main; b.append(el("b", "", p.name), el("span", "", (p.hand[0] === "L" ? "左投" : "右投") + (i ? "" : "・後援")), el("span", "", "球速 " + Math.round(o.vel)), el("span", "", "準確 " + Math.round(o.ctl)), el("span", "", "體力 " + Math.round(o.sta)), el("span", "c" + cd.c, "狀態" + QC.COND[cd.c].n)); return b; });
    S.u.arms.replaceChildren(hd, ...rows);
  }
  // ---------- ABS 挑戰 ----------
  // 上一球沒揮棒、判決對自己不利時,下一球投出之前可以挑戰。S.last 記著那一球(落點、球種)、判決前的比賽狀態和結果
  const canAbs = sd => { const l = S.last; return !!l && !l.after && ["res", "ready"].includes(S.cur.st) && !(l.tag && S.cur.st === "res" && now() - S.cur.t0 < cutAt(S.cur.cs) + CST.tell) && l.side === sd && M.sides[sd].abs > 0; };
  function challenge(sd, far) {                                      // far:對手提出的(連線)
    const l = S.last; if (!l || (!far && (!act() || !canAbs(sd)))) return; if (!far) coTx({ t: "abs", sd }); const f = l.q.fly, z = QC.gapZone(l.q.pt.x, l.q.pt.y), after = l.after || QC.snap(M), pre = l.snap.m;
    if (S.net) { S.ac++; if (!far) S.net.send({ t: "abs", n: l.n }); } QC.back(M, l.snap); S.pk = { ...l.pk }; S.last = null;
    if (l.tag) return tagAbs(sd, l, after); const ok = QC.wrong(l.q.pt, l.ev), ev = ok ? QC.flip(l.ev) : l.ev, t1 = 2100, t2 = t1 + 450 + f + 650, t3 = t2 + (450 + f) / SLOW + 700, tv = t3 + 800 + 1100;
    S.cur = { ...l.q, st: "abs", t0: now(), sw: null, ev: null, r: null, res: null, moves: [], cut: null, cs: null, abs: { sd, ok, ev, was: l.ev.k, r: l.r, after, z, t1, t2, t3, tv, end: tv + 2400, last: ev.k === "ball" ? pre.b === 3 : pre.s === 2, n: 0 } }; ui();
  }
  // 盜二壘的判決也可以挑戰:同一個角度重播 → 慢動作,停在碰到的那一刻 → 鏡頭繞 360 度 → 推近看誰先碰到 → 宣布
  function tagAbs(sd, l, after) {
    const ok = QC.tagBad(l.ev), T = tagTime(l.q.cs), t1 = 2100, t2 = t1 + T.F + 520, t3 = t2 + TSLOW / TSP, t4 = t3 + 350 + SPIN, tv = t4 + 1900;
    S.cur = { ...l.q, st: "abs", t0: now(), sw: null, ev: null, r: null, res: null, moves: [], cut: null, abs: { tag: 1, sd, ok, ev: ok ? QC.tagFlip(l.ev) : l.ev, was: l.q.cs.out ? "out" : "safe", r: l.r, after, z: 0, t1, t2, t3, t4, tv, end: tv + 2400, last: false, n: 0, T } }; ui();
  }
  function stepAbs(d) {
    const q = S.cur, a = q.abs, at = (i, t, k) => { if (a.n === i && d > t) { a.n++; snd(k); } }; at(0, 620, "tap"); at(1, 900, "tap"); at(2, 1180, "tap"); if (a.tag) { at(3, a.t1 + a.T.tc, "mitt"); at(4, a.t3, "hit"); at(5, a.t3 + 350, "swing"); at(6, a.t4 + 200, "swing"); } else { at(3, a.t1 + 450 + q.fly, "mitt"); at(4, a.t2 + (450 + q.fly) / SLOW, "mitt"); }
    if (d > a.tv && !a.done) {                                       // 宣布結果:維持原判就回到判決後的狀態、扣一次;改判就用新的判決重算球數
      a.done = 1; a.n = 9; snd((a.sd === S.me) === a.ok ? "good" : "out"); if (!a.ok) { QC.back(M, a.after); M.sides[a.sd].abs--; } else if (!a.last) { a.r = QC.apply(M, a.ev); const i = a.after.m.inf; if (!S.net) M.inf = i; }
      if (S.net) M.inf = 0; a.b = M.b; a.s = M.s; if (!(a.ok && a.last)) keep();
    }
    if (d > a.end) { if (a.ok && a.last) settle(a.ev, true); else { q.r = a.r; adv(); } }   // 改判成保送或三振:照平常的動畫演一次
  }
  // 守備站位:守備方在投球前決定,按一下換下一種(趨前、雙殺要壘上有對的人才有)。連線時要告訴打擊那一方,因為結果由他那邊算
  function drawIn() { const q = S.cur; if (!act() || meBat() || q.st !== "ready" || S.bp) return; const l = QC.stands(M); M.inf = l[(l.indexOf(QC.stand(M)) + 1) % l.length]; q.mt = now(); if (S.net) tx({ t: "in", on: M.inf }); coTx({ t: "in", on: M.inf }); snd("tap"); ui(); }
  function decide() {                                                // 球到本壘:打擊這一方判定結果
    if (S.bp && !S.cur.sw) return { k: QC.inZone(S.cur.pt.x, S.cur.pt.y) ? "strike" : "ball", look: 1 };   // 練習時主審不會看錯
    const q = S.cur, s = q.sw, ev = QC.pitchEvent(M, q.pt, s, R, q.going && QC.runSteal(M, q.going, q.pt.type, S.pk.n * .07 + (q.pt.po ? QC.POUT : 0), R));
    ev.sw = s ? { dt: s.dt, cx: s.cx, cy: s.cy, big: s.big ? 1 : 0, bunt: s.bunt ? 1 : 0 } : null; return ev;
  }
  const curR = (big, ez) => { const o = QC.batStat(M); return QC.cursorR(o.con, big, ez, S.bp && S.bp.dy ? 1 : o.wide); };   // 準心半徑(強打的圈比較小;重砲會大一點)
  function hint(s) { if (!s) return ""; if (s.bunt) return "準心沒對到"; const r = curR(s.big, s.ez), d = Math.hypot(s.cx - s.bx, s.cy - s.by) / r; return s.dt < -48 ? "太早揮" : s.dt > 48 ? "太晚揮" : d > .95 ? "準心沒對到" : ""; }
  // 雙殺是誰傳給誰:照真正的傳球順序,自己踩壘包的人只寫一次
  const relay = p => [p.by, ...p.thr.filter(z => z.b).map(z => z.rc)].filter((k, i, l) => k !== l[i - 1]).map(k => QC.POSN[k]).join( "→");
  const KT = { single: ["安打！", "good"], double: ["二壘安打！", "good"], triple: ["三壘安打！", "good"], hr: ["全壘打！", "hr"], go: ["滾地球出局", "out"], dp: ["雙殺！", "out"], fc: ["封殺出局", "out"], fo: ["高飛球出局", "out"], lo: ["平飛球接殺", "out"], pop: ["內野高飛出局", "out"], foulout: ["界外接殺", "out"], error: ["守備失誤！", "good"] };
  const stealMsg = s => { const two = s.l.length > 1; return s.l[0] === 2 ? (s.out === 2 ? "強迫取分失敗，本壘觸殺！" : "盜本壘成功，得 1 分！") : s.out < 0 ? (two ? "雙盜壘成功！" : "盜壘成功！") : two ? "雙盜壘，" + (s.out ? "二壘" : "一壘") + "跑者出局！" : "盜壘失敗！"; };
  function settle(ev, redo) {                                              // 收到這一球的結果
    if (S.bp) return bpSettle(ev); const q = S.cur; if (S.rec && !redo && meBat() && act() && q.pt) QC.imgBat(S.rec, q.pt, q.sw); q.ev = ev; q.t0 = now(); keep(ev); const good = meBat() ? 1 : -1;
    if (ev.k === "play") { q.play = ev.play; q.st = "hit"; snd(ev.play.kind === "hr" || ev.play.ev > 150 ? "big" : "hit"); q.pre = { bases: M.bases.slice(), idx: QC.off(M).idx, o: M.o }; ui(); return; }
    const v0 = { inn: M.inn, half: M.half, b: M.b, s: M.s, o: M.o, bases: M.bases.slice() }, b0 = M.bases.slice(), off = QC.off(M), w = off.idx, bc = QC.batter(M), pc = QC.pitcher(M), sd = M.half, tip = meBat() ? hint(q.sw) : "", close = !!ev.look && Math.abs(QC.gapZone(q.pt.x, q.pt.y)) < QC.NEAR, edge = redo ? "ABS 改判" : close ? "很接近邊線" : "沒有揮棒", tg = !redo && QC.toSecond(ev.steal), pre = (ev.look || tg) && !redo ? QC.snap(M) : null, r = QC.apply(M, ev); q.r = r; q.st = "res"; let dur = close ? 1500 : ev.look ? 1150 : 950;
    S.n++; S.last = pre && { n: S.n, q: { ...q }, ev, r, snap: pre, side: QC.absSide({ half: sd }, ev), pk: { ...S.pk } };
    if (S.last && !ev.look) S.last = null; if (S.last && !S.net && act() && S.last.side !== S.me && M.sides[1 - S.me].abs > 0) { const key = pre.m.s === 2 || pre.m.b === 3, no = QC.wrong(q.pt, ev); q.npcAbs = R() < (no ? .45 + S.lg * .05 + (key ? .2 : 0) : close ? (key ? .16 : .05) : 0); }   // 電腦覺得判錯了也會挑戰,有時候會看錯
    const end = r.change || (r.over && r.outs) ? null : M.bases;                  // 跑者移動:用前後的壘包比對,動畫結束時一定剛好站在新的壘包上
    b0.forEach((x, i) => { if (x == null) return; const out = !!r.steal && r.steal.out === i, j = r.steal && r.steal.l.includes(i) ? i + 1 : end ? end.indexOf(x) : i; q.moves.push({ w: x, sd, a: i + 1, b: j < 0 ? 4 : j + 1, go: goes(q, i), out }); });
    const on1 = r.kind === "walk" || r.kind === "hbp" || r.d3 > 0; if (on1) { q.moves.push({ w, sd, a: 0, b: 1 }); dur = 1700; }
    // 觸身球:第一位生氣地上一壘;連續第二位摔球棒、瞪投手;連續第三位雙方衝出板凳區(q.lag:打者多久之後才走向一壘)
    if (r.kind === "hbp") { q.hb = r.hb; q.lag = r.hb === 1 ? 1300 : r.hb === 2 ? 3300 : 1e9; dur = r.hb === 1 ? 2800 : r.hb === 2 ? 4800 : 1900; if (r.hb === 2) q.cut = { at: 1450, len: 1750, glare: 1, l: who(bc, sd, { face: "angry", hat: "helmet" }), r: who(pc, 1 - sd, { face: "nervous" }), t: "瞪！", sd, sub: "連續兩位被觸身球" }; } if (r.wp) dur = 1700; if (q.going) dur = Math.max(dur, 1750); if (S.last && (r.change || r.over)) dur = Math.max(dur, 2600);   // 換局或比賽結束前,多留一點時間可以挑戰
    const T = { ball: ["壞球", "#8fe3a0"], strike: [ev.look ? "好球" : ev.bunt ? "短打落空" : "揮棒落空", "#ffd84d"], foul: ["界外球", "#fff"], walk: ["四壞球保送", "#8fe3a0"], k: r.d3 > 0 ? ["不死三振！", "#8fe3a0"] : ["三振！", "#ff8a78"], hbp: ["觸身球", "#8fe3a0"] }[r.kind], loose = k => k === 2 ? "捕逸" : "暴投"; q.res = { a: T[0], c: T[1], b: r.d3 > 0 ? loose(r.d3) + "，打者上一壘" + (r.runs ? "，得 1 分" : "") : r.wp ? loose(r.wp) + "，跑者推進" + (r.runs ? "，得 1 分" : "") : r.steal ? stealMsg(r.steal) : r.hb > 1 ? (r.hb > 2 ? "連續第三位！" : "摔球棒！") + (r.runs ? "擠回 1 分" : "") : on1 && r.runs ? "擠回 1 分" : r.kind === "strike" || r.kind === "foul" || r.kind === "k" ? tip || (ev.look && r.kind !== "foul" ? edge : "") : redo ? edge : r.kind === "ball" && close ? edge : "" };
    if (r.kind === "k" && !(r.d3 > 0)) { q.cut = { l: who(bc, sd, { face: "cry", hat: "helmet" }), r: who(pc, 1 - sd, { face: "joy" }), t: "三振！", sd, sub: r.fb ? "兩好球後短打成界外" : r.d3 ? "捕手漏接，傳一壘出局" : ev.look ? (redo ? edge : close ? "球" + edge + "，沒有揮棒" : edge) : "揮棒落空" }; dur = Math.max(dur, 1900); if (r.steal) q.cut.sub = stealMsg(r.steal); snd(sd === S.me ? "out" : "good"); } else { snd(ev.k === "ball" || ev.k === "hbp" ? "ball" : ev.k === "foul" ? "hit" : "strike"); if (ev.k !== "foul") snd("mitt"); }
    if (q.pt && q.pt.po && r.kind === "ball" && !r.steal) q.res.b = "外吊球，跑者沒有跑";
    if (r.ibb) q.res = { a: "故意四壞", c: "#8fe3a0", b: "打者直接上一壘" + (r.runs ? "，擠回 1 分" : "") };
    // 捕手傳二壘:先看捕手起身傳球,再切到二壘特寫,最後才宣布結果(比分板也等到那時候才變)
    const st = r.steal; if (QC.toSecond(st) && ["ball", "strike", "k"].includes(r.kind) && !r.d3 && !r.wp) { const D = M.sides[1 - sd], P = q.L ? "SS" : "2B"; q.cs = { po: q.pt.po ? 1 : 0, out: st.out === 0, g: QC.tagGap(ev.steal), w: b0[0], v: v0, n: 0, pos: P, c: D.bats.find(b => b.pos === "C"), f: D.bats.find(b => b.pos === P), sub: r.kind === "k" ? "三振加" + (st.out === 0 ? "阻殺，一次抓到兩個！" : "盜壘成功") : (q.pt.po ? "外吊球，" : q.res.a === "好球" || q.res.a === "壞球" ? q.res.a + "，" : "") + stealMsg(st) }; q.cut = null; q.res.b = ""; dur = cutAt(q.cs) + CSEND; q.npcAbs = 0;
      S.last = pre && { n: S.n, tag: 1, q: { ...q }, ev, r, snap: pre, side: st.out === 0 ? sd : 1 - sd, pk: { ...S.pk } }; if (S.last && !S.net && act() && S.last.side !== S.me && M.sides[1 - S.me].abs > 0) q.npcAbs = R() < (QC.tagBad(ev) ? .6 + S.lg * .06 : Math.abs(q.cs.g) < .06 ? .12 : 0); }   // 這一球改成挑戰盜壘的判決
    q.dur = dur; ui();
  }
  function endPlay() {                                               // 全景動畫播完,才把結果套進比分
    const q = S.cur, sd = M.half, bc = QC.batter(M), pc = QC.pitcher(M), r = QC.apply(M, { k: "play", play: q.play }), pk = q.play.kind, bt = !!(q.sw && q.sw.bunt), k = pk === "fc" && q.play.tag === 4 ? ["本壘觸殺！"] : bt && r.runs && goes(q, 2) ? ["強迫取分成功！"] : q.play.sac ? ["犧牲觸擊"] : bt && pk === "single" ? ["短打安打！"] : bt && (pk === "pop" || pk === "foulout") ? ["短打小飛球"] : KT[pk], good = !!QC.HITS[q.play.kind] || q.play.kind === "error"; q.r = r; q.st = "res"; q.t0 = now(); q.dur = 1500;
    q.res = { a: q.play.sf ? "高飛犧牲打" : k[0], c: good || k[0][0] === "強" ? "#ffd84d" : q.play.sac ? "#fff" : "#ff8a78", b: pk === "fc" && q.play.tag === 4 ? (r.runs ? "得 " + r.runs + " 分" : "打者上一壘") : q.play.tag ? ["", "", "二壘", "三壘", "本壘"][q.play.tag] + "觸殺出局" + (r.runs ? "，得 " + r.runs + " 分" : "") : q.play.dbl ? "跑者來不及回壘，雙殺" : pk === "dp" ? relay(q.play) + (r.runs ? "，得 " + r.runs + " 分" : "") : r.runs ? "得 " + r.runs + " 分" : q.play.near ? "一壘差一步，沒做成雙殺" : pk === "go" && q.play.step && q.play.by === "1B" ? "一壘手自己踩壘包" : q.play.nice ? "漂亮的接殺！" : q.play.inf ? "內野安打" : "" }; snd(q.play.kind === "hr" ? "hr" : (sd === S.me) === good ? "good" : "out");
    if (q.play.kind === "hr") { q.cut = { l: who(bc, sd, { face: "joy", hat: "helmet" }), r: who(pc, 1 - sd, { face: "shock" }), t: r.runs === 4 ? "滿貫全壘打！" : r.runs > 1 ? r.runs + " 分全壘打！" : "全壘打！", sd, sub: q.play.dist + " 公尺" }; q.dur = 2400; }
  }
  // ---------- 搭檔賽:輪到誰,就由誰的裝置決定這個人次的每一件事(電腦的投球、揮棒也是),另一台照著訊息播 ----------
  // 另一台播完一球就停住(hold),收到 nx 才換下一球,所以訊息的先後一定跟比賽一樣,交棒時兩邊狀態也相同
  function adv() { if (!act()) { S.cur.hold = 1; return; } coTx({ t: "nx" }); next(); }
  const COST = { cu: 0, rd: ["ready"], in: ["ready"], ld: ["ready"], ns: ["ready"], sub: ["ready"], pk: ["ready"], ib: ["ready"], p: ["ready"], bt: ["ready", "wind", "fly", "wait"], ev: ["wait"], abs: ["res", "ready"], nx: ["res", "abs", "brawl"] }, QUIET = 25000;
  const npcSub = q => { seal(); QC.subPitcher(M, 1 - S.me); q.sub = 1; q.pc = QC.pitcher(M); q.pL = QC.pitL(M); q.L = QC.batL(M); q.t0 = now(); q.res = { a: "對手換投手", c: "#fff", b: QC.P(QC.pitcher(M)).name }; };
  function coStep(t) {
    const C = S.co; while (S.inbox.length && S.co) {
      const m = S.inbox[0], q = S.cur, ok = COST[m.t]; if (ok === undefined || (act() && m.t !== "cu")) { S.inbox.shift(); continue; } if (ok && !ok.includes(q.st) || m.t === "nx" && !q.hold) break; S.inbox.shift(); C.at = t;
      if (m.t === "cu") { S.px = clamp(+m.x || 0, -1.55, 1.55); S.py = clamp(+m.y || 0, -1.55, 1.55); }
      else if (m.t === "rd") { M.inf = m.inf | 0; if (m.l) { q.lead = m.l; q.lt = t + 150; } ui(); } else if (m.t === "in") { M.inf = m.on | 0; ui(); } else if (m.t === "ld") { if (m.l) { q.lead = QC.stealPlan(M) ? m.l : null; q.lon = !!m.on; q.lt = t; } ui(); }
      else if (m.t === "bt") { q.bunt = !!m.on; q.bt = t; ui(); } else if (m.t === "ns") npcSub(q); else if (m.t === "sub") { seal(); QC.subPitcher(M, S.me, m.p); newPitch(); } else if (m.t === "pk") startPick(m.i | 0, m.out ? 1 : 0); else if (m.t === "ib") walkIt();
      else if (m.t === "p") { q.res = null; throwPitch(m.p); q.going = m.go || null; if (m.bt && !q.bunt) { q.bunt = true; q.bt = t; } q.sw = m.sw || null; } else if (m.t === "ev") { if (m.ev.sw && !q.sw) q.sw = { ...m.ev.sw, bx: q.pt.x, by: q.pt.y }; settle(m.ev); }
      else if (m.t === "abs") challenge(m.sd ? 1 : 0, true); else next();
    }
    if (!S.co) return; const q = S.cur, idle = !act() && (q.st === "ready" || q.st === "wait" || q.hold); if (!idle) C.at = t; else if (t - C.at > QUIET && !C.lost) { C.lost = 1; C.net.close(); }
    if (C.lost && !S.inbox.length) coAlone(); else if (act() && t - (C.cu || 0) > 90) { const k = meBat() ? [S.cx, S.cy] : [S.ax, S.ay]; if (k[0] !== C.x || k[1] !== C.y) { C.cu = t; [C.x, C.y] = k; coTx({ t: "cu", x: +k[0].toFixed(3), y: +k[1].toFixed(3) }); } }
  }
  function coAlone() {                                               // 隊友離線:剩下的都由自己打完,獎勵照拿
    const was = act(), q = S.cur; S.gone = S.co.name; S.goneAt = now(); S.co = null; if (!was) { if (q.st === "wait") return settle(decide()); if (q.st === "ready") return newPitch(); } ui();
  }
  const lost = () => { if (S && S.co) S.co.lost = 1; };
  function next() {
    if (S.bp && S.bp.dy && S.bp.out >= QC.DERBY.outs) { S.cur = { ...S.cur, st: "over", t0: now(), moves: [], res: null }; ui(); const f = S.onEnd, b = S.bp, s = S; setTimeout(() => { if (S === s) f({ hr: b.hr, far: b.far }); }, 1300); return; }
    const r = S.cur.r; if (M.over) { S.cur = { ...S.cur, st: "over", t0: now(), moves: [], cut: null, res: null }; ui(); if (Q) Q.music(null); const f = S.onEnd, s = S, u = S.cur; setTimeout(() => { if (S === s && s.cur === u) f(M, s.me); }, 1600); return; }
    if (r && r.change) { tune(); S.cur = { st: "change", sd: M.half, pc: QC.pitcher(M), bc: QC.batter(M), t0: now(), moves: [] }; ui(); return; } newPitch();
  }
  function step() {
    const t = now(), q = S.cur, d = t - q.t0;
    while (S.net && S.inbox.length) {                                // 連線:依序處理對手的訊息
      const m = S.inbox[0]; if (m.t === "abs") { S.inbox.shift(); if (S.last && S.last.n === m.n) { challenge(S.last.side, true); return; } continue; }
      if ((m.a || 0) < S.ac) { S.inbox.shift(); continue; }          // 對方還不知道有人挑戰時做的動作:作廢
      if (m.t === "p") { if (q.st !== "ready" || !meBat()) break; S.inbox.shift(); const p = m.p || {}, n = (v, z) => Number.isFinite(+v) ? +v : z; if (!QC.PIT[p.type]) p.type = "FB"; throwPitch({ type: p.type, x: clamp(n(p.x, 0), -2, 2), y: clamp(n(p.y, 0), -2, 2), vel: clamp(n(p.vel, 50), 5, 140), km: clamp(n(p.km, 130), 60, 180), hb: p.hb ? 1 : 0, po: p.po && QC.canOut(M) && Math.abs(+p.x) > 1.7 ? 1 : 0 }); return; }
      if (m.t === "ib") { if (q.st !== "ready" || !meBat()) break; S.inbox.shift(); walkIt(); return; }
      if (m.t === "ev") { if (q.st !== "wait") break; S.inbox.shift(); if (m.ev.sw && !q.sw) q.sw = { ...m.ev.sw, bx: q.pt.x, by: q.pt.y }; settle(m.ev); return; }
      if (m.t === "pk") { if (q.st !== "ready" || !meBat()) break; S.inbox.shift(); const i = m.i | 0, ok = i >= 0 && i < 3 && M.bases[i] != null, out = ok && R() < QC.pickP(M, i, q.want && leads(q, i)) ? 1 : 0; tx({ t: "pr", out }); startPick(ok ? i : 0, out); return; }
      if (m.t === "bt") { if (!["ready", "wind", "fly", "wait", "pick"].includes(q.st)) break; S.inbox.shift(); q.bunt = !!m.on; q.bt = t; ui(); continue; }
      if (m.t === "ld") { if (["res", "abs", "brawl"].includes(q.st)) break; S.inbox.shift(); const p = QC.stealPlan(M); if (q.st === "ready" && !meBat() && p) { q.lead = p.l; q.lon = !!m.on; q.lt = t; ui(); } continue; }
      if (m.t === "in") { if (q.st !== "ready" || !meBat()) break; S.inbox.shift(); M.inf = m.on | 0; M.inf = QC.stand(M); ui(); continue; }
      if (m.t === "pr") { if (q.st !== "pick") break; S.inbox.shift(); q.pk.out = m.out ? 1 : 0; continue; }
      if (m.t === "go") { S.inbox.shift(); if (q.st === "wind" || q.st === "fly" || q.st === "wait") { const p = (m.sq ? null : QC.stealPlan(M)) || QC.squeezePlan(M); q.going = p && p.l; } continue; }
      if (m.t === "sub") { if (q.st !== "ready") break; S.inbox.shift(); seal(); QC.subPitcher(M, 1 - S.me, m.p); newPitch(); return; } S.inbox.shift();
    }
    if (S.co) { coStep(t); if (!S || S.cur !== q || q.t0 === t) return; if (q.res && q.res.my && q.st === "ready" && d > 1100) q.res = null; }
    if (q.st === "intro" && d > (S.co ? 5200 : 2300)) newPitch();
    else if (q.st === "change" && d > 1900) newPitch();
    else if (q.st === "ready" && !act()) { /* 等隊友 */ }
    else if (q.st === "ready" && q.ibk && t - q.ibk > 2500) { q.ibk = 0; ui(); }   // 「確定保送？」沒按就收回
    else if (q.st === "ready" && S.co && !meBat() && !S.auto && t - Math.max(q.t0, q.mt || 0) > 15000) { if (!S.ax && !S.ay) autoAim(); doPitch(); }   // 搭檔賽不讓隊友一直等
    else if (q.st === "ready" && !meBat() && S.auto) { if (!S.ask && t - Math.max(q.t0, q.mt || 0, q.pw || 0) > paced(canAbs(S.me) ? 1800 : farLead(q) && S.pk.n < MAXPICK ? 2200 : 1200)) doPitch(); }   // 自動投球:留一點時間讓玩家牽制、換投手或改落點;跑者離壘遠時多等一下
    else if (q.st === "ready" && S.bp) { if (t - Math.max(q.t0, q.pw || 0) > paced(S.bp.fb ? 450 : 1100)) throwPitch(bpPitch()); }
    else if (q.st === "ready") { if (!S.net && meBat()) { if (t - Math.max(q.t0, q.pw || 0) > (q.sub ? Math.max(1250, paced(1250)) : paced(1250))) { const D = QC.def(M); if (D.en < 22 && D.pit === "sp" && !q.sub) { coTx({ t: "ns" }); npcSub(q); return; } if (S.img ? ghostTac(q) : QC.npcIbb(M, R) && (coTx({ t: "ib" }), walkIt(), 1)) return; q.res = null; throwPitch(S.img ? QC.imgPitch(S.img, M, S.lg, R) : QC.npcPitch(M, S.lg, R)); } } }
    else if (q.st === "pick") { if (d > 700 && q.pk.out != null) settlePick(); }
    else if (q.st === "wind") { if (d > 850) { q.st = "fly"; q.t0 = t; if (q.going && S.net && meBat()) tx({ t: "go", sq: q.sq ? 1 : 0 }); } }
    else if (q.st === "fly") {
      if (act() && meBat() && q.bunt && !q.sw && d >= q.fly) q.sw = { bunt: 1, ez: ez(), cx: S.cx, cy: S.cy, bx: q.pt.x, by: q.pt.y, dt: 0, snd: 1 };
      if (meBat() && q.sw && !q.sw.snd) { q.sw.snd = 1; snd("swing"); } const late = meBat() ? (q.sw ? Math.max(0, q.sw.dt) : 150) : q.sw ? Math.max(0, q.sw.dt) : 60;
      if (d >= q.fly + late) { if (act() && (meBat() || !S.net)) { const ev = decide(); if (S.net) tx({ t: "ev", ev }); coTx({ t: "ev", ev }); settle(ev); } else { q.st = "wait"; } }
    } else if (q.st === "hit") { if (d > 330) { q.st = S.bp ? "res" : "wide"; q.t0 = t; } }
    else if (q.st === "wide") { if (d / 1000 * 1.3 > q.play.T) endPlay(); }
    else if (q.st === "abs") stepAbs(d);
    else if (q.st === "res") { if (q.cs) [[CST.rel - 60 - (q.cs.po ? OUTQ : 0), "swing"], [cutAt(q.cs) + tagTime(q.cs).tc, "mitt"], [cutAt(q.cs) + CST.tell, q.cs.out === (q.sd !== S.me) ? "good" : "out"]].forEach(([z, k], i) => { if (q.cs.n === i && d > z) { q.cs.n++; snd(k); if (i === 2) ui(); } });
      if (q.npcAbs && d > (q.cs ? q.dur - 100 : Math.min(900, q.dur - 100))) challenge(1 - S.me); else if (d > q.dur) { if (q.hb > 2) { q.st = "brawl"; q.t0 = t; q.n = 0; q.cut = null; if (Q) Q.heat(2); ui(); } else adv(); } else if (q.hb > 1 && !q.slam && d > SLAM) { q.slam = 1; snd("hit"); } }
    else if (q.st === "brawl") { [900, 4300, 5100, 5900, 6700, 7500].forEach((z, i) => { if (q.n === i && d > z) { q.n++; snd(i ? "mitt" : "big"); } }); if (d > BRAWL) adv(); }
  }

  // ---------- 畫面 ----------
  function hand(x, y, P, L) { return [x + (L ? 41 : -41) * P, y - 57 * P]; }
  function ballAt(q, d) {                                            // 球飛向本壘,到了就停在判定好壞球的位置:遠小近大,先算出手點到本壘的直線,再加上旋轉和重力造成的弧度
    const u = Math.min(1, d / q.fly), K = 2.4, e = (1 / (1 + K * (1 - u)) - 1 / (1 + K)) / (1 - 1 / (1 + K)), [tx, ty] = zone(q.pt.x, q.pt.y), m = near(0, 18), [hx, hy] = hand(m.x, m.y, m.s, q.pL), B = QC.PIT[q.pt.type], k = (Math.pow(u, B.late) - u) / (1 + K * (1 - u));
    return [hx + (tx - hx) * e + (q.pL ? -B.bx : B.bx) * ZX * k, hy + (ty - hy) * e + B.by * ZY * k, 2.6 + 9.4 * e];
  }
  // 球進手套後,把剛才的球路畫出來,每個球種一個顏色
  function trace(q, al) { if (al <= 0) return; c.save(); c.lineCap = c.lineJoin = "round"; for (let i = 1; i <= 36; i++) { const a = ballAt(q, q.fly * (i - 1) / 36), b = ballAt(q, q.fly * i / 36); c.globalAlpha = al * (.25 + .5 * i / 36); c.strokeStyle = QC.PIT[q.pt.type].col; c.lineWidth = 1.5 + b[2] * .55; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } c.restore(); }
  // 被觸身球打到的打者:生氣;連續第二位開始會摔球棒(舉起來 → 砸到地上 → 握拳瞪著投手)
  const GLARE = { turn: .5, hip: [0, -16], lean: 5, feet: [[-14, 0], [14, 0]], hands: [[-25, -20], [25, -22]], bend: [7, -7], z: [1, 1] };
  function mad(q, d) {
    const sh = { ...GLARE, y: 0, head: [Math.sin(d / 38) * .8, 0, 0] }; if (q.hb === 1) return [{ ...QB.POSE.ready, lean: 4, head: [Math.sin(d / 38) * .8, 1, 0] }, "angry"];
    const up = { ...QB.POSE.ready, lean: -9, hands: [[-2, -92], [7, -95]], bend: [-10, 10], z: [2, 2], bat: -70 }, dn = { ...QB.POSE.ready, lean: 22, head: [4, 6, 8], hands: [[27, -14], [33, -10]], bend: [4, 4], z: [2, 2], bat: 48 };
    return [d < 700 ? QB.mix("ready", up, ease(clamp((d - 350) / 260, 0, 1))) : d < SLAM ? QB.mix(up, dn, ease((d - 700) / (SLAM - 700))) : d < SLAM + 160 ? { ...dn, bat: null } : QB.mix({ ...dn, bat: null, hands: dn.hands }, sh, ease(clamp((d - SLAM - 160) / 260, 0, 1))), "angry"];
  }
  function puff(x, y, r, al) { c.globalAlpha = al; c.beginPath(); [[-.7, .1, .7], [.6, .15, .65], [0, -.4, .85]].forEach(e => { c.moveTo(x + e[0] * r + e[2] * r, y + e[1] * r); c.arc(x + e[0] * r, y + e[1] * r, e[2] * r, 0, 7); }); c.strokeStyle = INK; c.lineWidth = Math.max(1.6, r * .28); c.stroke(); c.fillStyle = "#fff"; c.fill(); c.globalAlpha = 1; }
  function steam(x, y, s, t, k) { [0, .5].forEach(o => { const u = (t / 620 + o + k * .37) % 1; [-1, 1].forEach(g => puff(x + g * (26 + u * 20) * s, y - (88 + u * 16) * s, (3.5 + u * 5) * s, 1 - u)); }); }   // 氣到頭頂兩邊冒煙
  function spark(x, y, r, a) { if (a <= 0) return; c.save(); c.globalAlpha = Math.min(1, a); c.translate(x, y); c.rotate(r); c.beginPath(); for (let i = 0; i < 16; i++) { const l = r * (i % 2 ? .42 : i % 4 ? .8 : 1.15), g = i * Math.PI / 8; c.lineTo(Math.cos(g) * l, Math.sin(g) * l); } c.closePath(); c.fillStyle = "#ffd84d"; c.strokeStyle = "#e8483f"; c.lineWidth = r * .14; c.lineJoin = "round"; c.fill(); c.stroke(); c.beginPath(); c.arc(0, 0, r * .3, 0, 7); c.fillStyle = "#fff"; c.fill(); c.restore(); }
  function madFx(q, d, x) {
    const g = q.L ? -1 : 1; if (d < (q.lag || 0) && (q.hb === 1 || d > SLAM + 200)) steam(x, 498, 1.95, d, 0); if (q.hb < 2 || d < SLAM) return;
    const e = d - SLAM, u = Math.min(1, e / 620), h = Math.abs(Math.sin(u * Math.PI * 2)) * 34 * (1 - u); QB.bat(c, x + g * (66 + 22 * u), 506 - h, 1.95, g > 0 ? 8 + u * 352 : 172 - u * 352); spark(x + g * 78, 498, 30 + e / 14, 1 - e / 320);   // 球棒彈兩下,停在地上
    [-1, 1].forEach(k => { const v = e / 500; if (v < 1) puff(x + g * 74 + k * (20 + v * 46), 508 - v * 14, 7 + v * 9, 1 - v); });
  }
  // ---------- 捕手傳二壘。前段(本壘後方看):接球 → 起身拉弓 → 出手,球飛向二壘;後段(CSCUT 之後):二壘特寫,跑者滑壘、內野手接球觸殺 ----------
  const OUTQ = 210, cutAt = cs => CSCUT - (cs && cs.po ? OUTQ : 0), CSCUT = 1020, CSEND = 2500, CST = { rise: 170, cock: 430, rel: 590, tell: 960 };   // OUTQ:外吊球時捕手已經站著,傳球省下的時間
  const CC = { hip: [0, -11], lean: 0, head: [0, 4, 0], feet: [[-20, 0], [20, 0]], knee: [-9, 9], hands: [[-14, -40], [16, -24]], bend: [-6, 6], z: [0, 0], glove: 0 };
  const CK = { hip: [4, -17], lean: 9, head: [-2, 0, -4], feet: [[-19, 0], [17, 0]], knee: [-3, 4], hands: [[-27, -48], [36, -58]], bend: [-7, 11], z: [0, 2], glove: 0, ball: 1 };
  const CR = { hip: [-2, -17], lean: -7, head: [0, 0, 3], feet: [[-22, 0], [18, -2]], knee: [-4, 2], hands: [[-23, -27], [18, -89]], bend: [-7, 5], z: [0, 2], glove: 0 };
  const CF = { ...CR, hip: [-5, -15], lean: -15, feet: [[-23, 0], [20, -7]], hands: [[-25, -22], [-13, -44]], bend: [-6, -8], z: [0, 0] };
  // 外吊球:投手一抬腿,捕手就站起來往外側跨出去等球
  const COUT = { hip: [0, -17], lean: 0, head: [0, 0, 0], feet: [[-17, 0], [17, 0]], knee: [-2, 2], hands: [[-12, -46], [15, -34]], bend: [-7, 7], z: [0, 0], glove: 0 };
  const outX = (q, k) => W / 2 + (q.L ? 12 - 50 * k : 40 + 160 * k);   // 站在球的右邊一點,左手手套才不會被頭擋住
  function catcherOut(q, d) {
    const bye = q.st === "res" ? ease(clamp((d - q.dur + 380) / 280, 0, 1)) : 0; if (bye >= 1) return;   // 換下一球之前蹲回去
    const k = q.st === "wind" ? ease(clamp((d - 330) / 480, 0, 1)) : 1, up = q.st === "wind" ? ease(clamp((d - 60) / 260, 0, 1)) : 1, s = 2.35, x = outX(q, k), y = 572 + 250 * (1 - up + bye), g = q.pt && q.st !== "wind" ? ease(clamp((d / q.fly - .4) / .5, 0, 1)) : 0, [zx, zy] = zone(q.pt.x, q.pt.y), H1 = [clamp((zx - x) / s, -42, 34), clamp((zy - y) / s, -86, -14)];
    by(who(M.sides[1 - q.sd].bats.find(b => b.pos === "C"), 1 - q.sd, { P: { ...COUT, y: k > 0 && k < 1 ? -Math.abs(Math.sin(k * 6.3)) * 4 : 0, hands: [[COUT.hands[0][0] + (H1[0] - COUT.hands[0][0]) * g, COUT.hands[0][1] + (H1[1] - COUT.hands[0][1]) * g], COUT.hands[1]], ballIn: q.st === "res" }, back: true, hat: "helmet", face: "focus", noShadow: true }), x, y, s);
  }
  function catcherThrow(q, d) {
    const cs = q.cs, po = cs.po; if (po && d > 90) d += OUTQ * clamp((d - 90) / 60, 0, 1); const s = 2.35, [zx, zy] = zone(q.pt.x, q.pt.y), x = po ? outX(q, 1) : W / 2 + (q.L ? -34 : 34) + (zx - W / 2) * .3, y = 572 + (po ? 0 : 150 * (1 - ease(clamp(d / 130, 0, 1)))), C0 = { ...(po ? COUT : CC), hands: [[clamp((zx - x) / s, -42, 34), clamp((zy - y) / s, -86, -14)], CC.hands[1]], ballIn: d > 110 }, C1 = { ...(po ? COUT : CC), hip: [2, po ? -17 : -15], hands: [[-6, -38], [4, -37]], bend: [-9, 9], ballIn: 1 };
    const u = (a, b) => ease(clamp((d - a) / (b - a), 0, 1)), P = d < CST.rise + 130 ? QB.mix(C0, C1, u(CST.rise, CST.rise + 130)) : d < CST.cock + 40 ? QB.mix(C1, CK, u(CST.rise + 130, CST.cock)) : d < CST.rel ? QB.mix(CK, CR, u(CST.cock + 40, CST.rel)) : QB.mix(CR, CF, u(CST.rel, CST.rel + 190)); if (d >= CST.rel) P.ball = null;
    const x0 = x + 18 * s, y0 = y - 94 * s, b = near(-1.6, 38.6), at = v => { const e = clamp(v, 0, 1), z = 1 - Math.pow(1 - e, 1.7); return [x0 + (b.x - x0) * z, y0 + (b.y - 30 * b.s - y0) * z - Math.sin(e * Math.PI) * 34, 13 - 8.5 * z]; }, v = (d - CST.rel) / (CSCUT - CST.rel);
    if (v >= 0) { c.lineCap = "round"; for (let i = 7; i > 0; i--) { const [ax, ay, r] = at(v - i * .035); c.globalAlpha = .1 * (8 - i); c.fillStyle = "#fff"; c.beginPath(); c.arc(ax, ay, r * (1 - i * .08), 0, 7); c.fill(); } c.globalAlpha = 1; QB.ball(c, ...at(v)); }
    if (d > CST.cock + 40 && d < CST.rel + 130) { const k = (d - CST.cock - 40) / 250; c.strokeStyle = "#fff"; c.globalAlpha = .85 * (1 - k); c.lineCap = "round"; [[70, 11], [52, 6]].forEach(([r, w]) => { c.lineWidth = w; c.beginPath(); c.arc(x + 14 * s, y - 60 * s, r, -.5 - k * 1.5, .5 - k * 1.5); c.stroke(); }); c.globalAlpha = 1; }   // 揮臂的殘影
    by(who(cs.c, 1 - q.sd, { P, back: true, hat: "helmet", face: "focus", noShadow: true }), x, y, s);
  }
  const FT = { turn: .55, hip: [0, -16], lean: 4, feet: [[-19, 0], [15, 0]], knee: [4, -3], hands: [[-19, -25], [27, -47]], bend: [6, -5], z: [0, 2], glove: 1 }, FG = { ...FT, hip: [2, -12], lean: 30, head: [4, 3, 6], feet: [[-21, 0], [15, 0]], knee: [8, -8], hands: [[-19, -20], [43, -9]], bend: [6, 5], ballIn: 1 };
  const UMP0 = { hip: [0, -13], lean: 0, head: [0, 2, 0], feet: [[-15, 0], [15, 0]], knee: [5, -5], hands: [[-13, -15], [13, -15]], bend: [7, -7], z: [2, 2] }, UOUT = { hip: [2, -16], lean: 10, turn: .3, feet: [[-17, 0], [15, 0]], hands: [[-20, -22], [43, -62]], bend: [7, 12], z: [1, 2] }, USAFE = { hip: [0, -14], feet: [[-18, 0], [18, 0]], knee: [4, -4], hands: [[-47, -34], [47, -34]], bend: [2, -2], z: [1, 1] };
  // foot 腳碰到壘包、tt 手套碰到人、tc 接到球、F 先碰到的那一刻、end 跑者停在哪裡(差很多的出局:腳還沒到壘包就被擋下來)
  function tagTime(cs) { const g = cs.g, near = Math.abs(g) < .07; if (near) { const tt = 620 - g * 2000; return { near, foot: 620, tt, tc: tt - 170, F: Math.min(620, tt), end: 92 }; } return g > 0 ? { foot: 640, tt: 470, tc: 300, F: 640, end: 152 } : { foot: 610, tt: 610 - g * 1000, tc: 440 - g * 600, F: 610, end: 92 }; }
  function bagActors(q, e, tell) {
    const cs = q.cs, o = cs.out, X = W / 2, T = tagTime(cs), u = (a, b) => clamp((e - a) / (b - a), 0, 1), s = 2.7, fx = X - 104, fy = 416, t0 = u(T.tc + 20, T.tt), tk = T.near ? t0 : ease(t0), FP = { ...QB.mix(FT, FG, tk), z: [0, 2], glove: 1, ballIn: e >= T.tc };
    const end = X + T.end, k = u(200, T.foot), slide = k => X + 390 + (end - X - 390) * (T.near ? k : 1 - Math.pow(1 - k, 1.8)), rx = e < 200 ? W + 150 + (X + 390 - W - 150) * (e / 200) : slide(k), ry = 456, sl = ease(u(170, 300)), RP = { ...QB.mix({ ...QB.POSE.run, y: -Math.abs(Math.sin(e / 45)) * 5 }, QB.POSE.slide, sl), fx: k < 1 ? "dust" : null };
    return { T, tk, slide, gx: fx + FP.hands[1][0] * s, gy: fy + FP.hands[1][1] * s, F: { o: who(cs.f, 1 - q.sd, { P: FP, face: tell ? (o ? "joy" : "sad") : "focus" }), x: fx, y: fy, s }, R: { o: who(M.sides[q.sd].bats[cs.w], q.sd, { P: RP, flip: true, hat: "helmet", face: tell ? (o ? "cry" : "joy") : "focus" }), x: rx, y: ry, s } };
  }
  function bagScene(q, e, rep) {                                     // rep:挑戰時重播,不顯示判決、不揚起擋住視線的塵土
    const cs = q.cs, o = cs.out, X = W / 2, tell = !rep && e >= CST.tell, A = bagActors(q, e, tell), { T, tk, gx, gy, slide } = A, { tc, foot } = T, u = (a, b) => clamp((e - a) / (b - a), 0, 1), z = rep ? 1 : 1.1 - .1 * ease(u(0, 260)) + .05 * ease(u(foot - 90, foot + 60)) * (1 - ease(u(tell ? CST.tell : 9e9, CST.tell + 200))), hit = e - T.F, sh = !rep && hit > 0 && hit < 200 ? Math.sin(hit / 14) * 5 * (1 - hit / 200) : 0;
    c.save(); c.translate(X + sh, 400); c.scale(z, z); c.translate(-X, -400);
    // 背景:看台、全壘打牆、外野草地、二壘紅土
    c.fillStyle = "#3f3a5c"; c.fillRect(-60, -60, W + 120, 190); for (let r = 0; r < 5; r++) for (let i = -1; i < W / 26 + 1; i++) { const h = (i * 7 + r * 13 + 70) % 5; c.fillStyle = ["#e8594a", "#ffd84d", "#5b8fd9", "#f3ead8", "#7fc36b"][h]; const px = i * 26 + (r % 2) * 13, py = 14 + r * 25 - (tell ? Math.abs(Math.sin(e / 90 + i * 1.7 + r)) * 7 : 0); c.globalAlpha = .45; c.beginPath(); c.arc(px, py, 8.5, 0, 7); c.fill(); c.fillRect(px - 9, py + 8, 18, 14); } c.globalAlpha = 1;
    c.fillStyle = S.dome ? "#54443c" : "#1f6b4a"; c.fillRect(-60, 128, W + 120, 44); c.fillStyle = "#ffd84d"; c.fillRect(-60, 128, W + 120, 6); for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? "#79c25c" : "#6db852"; c.fillRect(-60, 172 + i * 22, W + 120, 23); }
    if (S.dome) { c.fillStyle = TRACK; c.fillRect(-60, 172, W + 120, 14); } c.fillStyle = S.dome ? CLAY : "#d79a62"; c.beginPath(); c.ellipse(X, 470, W * (S.dome ? .6 : .78), S.dome ? 190 : 220, 0, 0, 7); c.fill(); c.fillStyle = S.dome ? "#b9653d" : "#cb8c55"; for (let i = 0; i < 26; i++) { c.beginPath(); c.ellipse((i * 173 + 40) % (W + 60), 330 + (i * 67) % 210, 9 + i % 4 * 3, 2.6, 0, 0, 7); c.fill(); }
    if (S.rain) { c.fillStyle = "rgba(52,70,98,.22)"; c.fillRect(-60, -60, W + 120, H + 120); [[-330, 330, 60], [250, 316, 52], [-190, 492, 74], [330, 470, 66]].forEach(([x, y, a]) => puddle(X + x, y, a)); }
    if (S.night) { c.fillStyle = "rgba(10,16,58,.44)"; c.fillRect(-60, -60, W + 120, H + 120); c.save(); c.globalCompositeOperation = "lighter"; pool(X, 420, W * .46, 190, .42); beam(X - 300, 30, X - 330, X + 120, 420, .26); beam(X + 300, 30, X - 120, X + 330, 420, .26); c.restore(); [-300, 300].forEach(x => tower(X + x, 34, 128, 1)); }
    // 壘審
    const uk = ease(u(CST.tell - 60, CST.tell + 90)); by({ team: "ump", hat: "cap", face: "focus", P: { ...QB.mix(UMP0, o ? UOUT : USAFE, uk), z: tell ? (o ? UOUT : USAFE).z : UMP0.z } }, X - W * .33, 366, 1.95);
    // 壘包
    const bx = X - 26, by0 = 424; poly([[bx - 62, by0 - 4], [bx - 8, by0 - 24], [bx + 58, by0 - 8], [bx + 58, by0 + 6], [bx + 2, by0 + 28], [bx - 62, by0 + 10]], "#d9d2c4"); poly([[bx - 62, by0 - 4], [bx - 8, by0 - 24], [bx + 58, by0 - 8], [bx + 2, by0 + 14]], "#fff"); c.strokeStyle = INK; c.lineWidth = 4; c.lineJoin = "round"; c.beginPath(); c.moveTo(bx - 62, by0 - 4); c.lineTo(bx - 8, by0 - 24); c.lineTo(bx + 58, by0 - 8); c.lineTo(bx + 58, by0 + 6); c.lineTo(bx + 2, by0 + 28); c.lineTo(bx - 62, by0 + 10); c.closePath(); c.moveTo(bx - 62, by0 - 4); c.lineTo(bx + 2, by0 + 14); c.lineTo(bx + 58, by0 - 8); c.moveTo(bx + 2, by0 + 14); c.lineTo(bx + 2, by0 + 28); c.stroke();
    // 內野手接球、把手套往下壓;跑者跑兩步就滑進來
    const { F, R: Q } = A; by(F.o, F.x, F.y, F.s); for (let i = 0; i < 9; i++) { const a = (e - 230 - i * 48) / 520; if (a > 0 && a < 1) puff(slide(Math.min(1, i * 48 / (foot - 200))) + 40 + a * 46, Q.y - 6 - a * 34 - i % 3 * 7, 12 + a * 20, .9 * (1 - a)); }
    by(Q.o, Q.x, Q.y, Q.s);
    if (tk > .3) { c.save(); c.beginPath(); c.arc(gx, gy, 40, 0, 7); c.clip(); by({ ...F.o, noShadow: true }, F.x, F.y, F.s); c.restore(); }   // 手套壓在跑者腳上,要畫在跑者前面
    if (e < tc) { const v = e / tc, at = v => { const w = 1 - Math.pow(1 - Math.max(0, v), 1.4); return [X - 210 + (gx - X + 210) * w, H + 60 + (gy - H - 60) * w - Math.sin(w * Math.PI) * 60, 34 - 20 * w]; }; for (let i = 6; i > 0; i--) { const [a, b, r] = at(v - i * .05); c.globalAlpha = .1 * (7 - i); c.fillStyle = "#fff"; c.beginPath(); c.arc(a, b, r * (1 - i * .07), 0, 7); c.fill(); } c.globalAlpha = 1; QB.ball(c, ...at(v)); }
    if (e >= tc && e < tc + 160 && !rep) spark(gx, gy, 30, 1 - (e - tc) / 160);
    if (T.near && !rep) { const h = e - T.F + 90; if (h > 0 && h < 520) for (let i = 0; i < 7; i++) { const a = h / 520; puff(X - 62 + i * 27 + (i - 3) * a * 16, 446 - (i * 37 % 26) - a * 26, 20 + i * 5 % 9 + a * 16, Math.min(1, h / 70) * (1 - a * a)); } }   // 差一點點的時候,塵土剛好擋住
    else if (!rep) { if (cs.g > 0 && hit > 0) spark(gx + 14, gy + 6, 46 + hit / 8, 1 - hit / 260); if (cs.g < 0 && hit > 0 && hit < 260) for (let i = -1; i < 2; i += 2) puff(X - 20 + i * (30 + hit / 5), 440 - hit / 12, 12 + hit / 18, 1 - hit / 260); }
    c.restore(); const wh = e < 170 ? 1 - e / 170 : (e - CSEND + 150) / 150; if (wh > 0 && !rep) { c.fillStyle = `rgba(255,255,255,${Math.min(1, wh)})`; c.fillRect(0, 0, W, H); }
    if (tell) { const j = clamp((e - CST.tell) / 130, 0, 1); c.save(); c.translate(X, 98); c.rotate(-.03); text(o ? "阻殺成功！" : "安全上壘！", 0, 0, 68 + (1 - j) * 50, o ? "#ffd84d" : "#8fe3a0"); c.restore(); text(cs.sub, X, 152, 30, "#fff"); }
  }
  // ---------- 360 度環繞:以壘包旁碰到的地方為中心,把特寫裡的東西放回立體的位置,再從 th 這個角度看。th = 0 時跟特寫完全重疊 ----------
  const SPIN = 3800, TSP = .2, TSLOW = 230, FOC = 620, HOR = 172, CAM = 252, PX = 14, PZ = -40;
  const lift = (x, y) => { const d = CAM * FOC / (y - HOR); return [(x - W / 2) * d / FOC, d - FOC]; };                    // 特寫畫面上的地面位置 → 立體位置
  const spin = (x, z, th) => { const C = Math.cos(th), N = Math.sin(th), a = x - PX, b = z - PZ, d = FOC + PZ - a * N + b * C; return { x: W / 2 + (PX + a * C + b * N) * FOC / d, y: HOR + CAM * FOC / d, k: FOC / d, d }; };
  function turned(o, th, tilt) {                                      // 把一個姿勢轉成從 th 角度看到的樣子
    const f = o.flip ? -1 : 1, p = { hip: [0, -16], lean: 0, head: [0, 0, 0], knee: [0, 0], bend: [0, 0], z: [1, 1], turn: 0, ...o.P }, C = Math.cos(th), N = Math.sin(th), at = v => [v[0] * f * C, v[1] + v[0] * f * N * tilt], g = p.lean * f * Math.PI / 180, hx = 45 * Math.sin(g), hy = -45 * Math.cos(g), wx = hx * C, wy = hy + hx * N * tilt, l = Math.atan2(wx, -hy), face = Math.asin(p.turn) * f - th, hd = at(p.head);
    return { ...o, flip: false, turn: Math.sin(face), back: Math.cos(face) < -.12, P: { ...p, fx: null, hip: at(p.hip), lean: l * 180 / Math.PI, head: [hd[0] + wx - 45 * Math.sin(l), hd[1] + wy + 45 * Math.cos(l), p.head[2] * f * C], feet: p.feet.map(at), hands: p.hands.map(at), knee: p.knee.map(v => v * f * C), bend: p.bend.map(v => v * f * (Math.abs(C) < .35 ? .35 * (C < 0 ? -1 : 1) : C)), z: p.z.map((z, i) => { const d = -p.hands[i][0] * f * N + (z === 2 ? -12 : z === 0 ? 12 : 0) * C; return d < -5 ? 2 : d > 5 ? 0 : 1; }) } };
  }
  function orbit(q, e, th, dim) {
    const A = bagActors(q, e), cs = q.cs, C = Math.cos(th), N = Math.sin(th), col = [QB.TEAM[kit(q.sd)].main, QB.TEAM[kit(1 - q.sd)].main], far = (a, r) => { const x = PX + Math.sin(a - th) * r, d = FOC + PZ + Math.cos(a - th) * r; return d > 90 ? [W / 2 + x * FOC / d, FOC / d] : null; }, gp = (x, z) => { const p = spin(x, z, th); return p.d > 70 ? [p.x, p.y] : null; };
    c.save(); c.globalAlpha = dim; const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#0a1030"); bg.addColorStop(.32, "#1b2f6b"); bg.addColorStop(.33, "#0c1738"); bg.addColorStop(1, "#142a5c"); c.fillStyle = bg; c.fillRect(-W, -H, W * 3, H * 3);
    // 四周的看台和燈柱,跟著鏡頭轉
    for (let i = 0; i < 96; i++) { const a = i / 96 * 6.2832, p = far(a, 1500); if (!p) continue; for (let r = 0; r < 4; r++) { c.fillStyle = (i * 7 + r * 5) % 4 ? "#3f5fae" : col[(i + r) % 2]; c.globalAlpha = dim * .75; c.beginPath(); c.arc(p[0], HOR - (20 + r * 46 + (i % 2) * 14) * p[1] * 1.5, 26 * p[1], 0, 7); c.fill(); } if (i % 12 === 0) { c.globalAlpha = dim; c.fillStyle = "#6d86c9"; c.fillRect(p[0] - 5 * p[1], HOR - 345 * p[1], 10 * p[1], 150 * p[1]); c.fillStyle = "#fffbe0"; for (let k = 0; k < 6; k++) c.fillRect(p[0] + (k % 3 * 34 - 48) * p[1], HOR - (400 - (k > 2 ? 32 : 0)) * p[1], 26 * p[1], 24 * p[1]); const gl = c.createRadialGradient(p[0], HOR - 380 * p[1], 0, p[0], HOR - 380 * p[1], 210 * p[1]); gl.addColorStop(0, "rgba(255,250,210,.5)"); gl.addColorStop(1, "rgba(255,250,210,0)"); c.fillStyle = gl; c.fillRect(p[0] - 210 * p[1], HOR - 590 * p[1], 420 * p[1], 420 * p[1]); } }
    // 地上的格線:一圈圈的圓和放射線
    c.lineCap = "round"; const path = (l, w, a, s) => { c.strokeStyle = s; c.lineWidth = w; c.globalAlpha = dim * a; c.beginPath(); let on = false; l.forEach(p => { if (!p) { on = false; return; } on ? c.lineTo(...p) : c.moveTo(...p); on = true; }); c.stroke(); };
    { const l = Array.from({ length: 48 }, (_, k) => gp(PX + Math.sin(k / 48 * 6.2832) * 150, PZ + Math.cos(k / 48 * 6.2832) * 150)); if (l.every(Boolean)) { c.beginPath(); l.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fillStyle = "#4b74c9"; c.fill(); } }
    [150, 270, 420, 620, 900].forEach((r, i) => path(Array.from({ length: 73 }, (_, k) => gp(PX + Math.sin(k / 72 * 6.2832) * r, PZ + Math.cos(k / 72 * 6.2832) * r)), i ? 2 : 4, i ? .4 : .85, "#5fd4ff")); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832; path([150, 270, 420, 620, 900].map(r => gp(PX + Math.sin(a) * r, PZ + Math.cos(a) * r)), i % 6 ? 1.5 : 3.5, i % 6 ? .3 : .7, "#5fd4ff"); }
    c.restore();
    // 壘包:四個邊由遠到近,最後蓋上面
    const bx = W / 2 - 26, top = [[-62, -4], [-8, -24], [58, -8], [2, 14]].map(([x, y]) => { const [a, z] = lift(bx + x, 424 + y + 14), p = spin(a, z, th); return { d: p.d, g: [p.x, p.y], t: [p.x, p.y - 14 * (z + FOC) / FOC * p.k] }; }); c.lineJoin = "round"; const pl = (l, f) => { c.beginPath(); l.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fillStyle = f; c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); };
    [0, 1, 2, 3].map(i => [top[i], top[(i + 1) % 4]]).sort((a, b) => b[0].d + b[1].d - a[0].d - a[1].d).forEach(([a, b]) => pl([a.g, b.g, b.t, a.t], "#d9d2c4")); pl(top.map(p => p.t), "#fff");
    // 人:由遠到近。壘審離鏡頭太近時淡出,才不會擋住
    const act = [A.F, A.R, { o: { team: "ump", hat: "cap", face: "focus", P: UMP0 }, x: W / 2 - W * .33, y: 366, s: 1.95, ump: 1 }].map(m => { const [x, z] = lift(m.x, m.y), p = spin(x, z, th), s = m.s * (z + FOC) / FOC; return { ...m, p, k: s * p.k }; }).sort((a, b) => b.p.d - a.p.d), show = m => by(turned(m.o, th, CAM / m.p.d), m.p.x, m.p.y, m.k);
    act.forEach(m => { if (m.ump) { const al = clamp((m.p.d - 480) / 160, 0, 1); if (al <= 0) return; c.globalAlpha = al; } show(m); c.globalAlpha = 1; });
    const F = act.find(m => m.x === A.F.x && !m.ump), R2 = act.find(m => m.x === A.R.x && !m.ump), hand = (m, v) => { const f = m.o.flip ? -1 : 1; return [m.p.x + v[0] * f * C * m.k, m.p.y + (v[1] + v[0] * f * N * CAM / m.p.d) * m.k]; }, G = hand(F, A.F.o.P.hands[1]), T2 = hand(R2, [40, -10]);
    if (C > .3 && F.p.d > R2.p.d) { c.save(); c.beginPath(); c.arc(...G, 15 * F.k, 0, 7); c.clip(); show({ ...F, o: { ...F.o, noShadow: true } }); c.restore(); }
    return { G, T: T2 };
  }
  // 挑戰盜壘判決的畫面(拍帽子之後)
  function tagScene(q, a, d) {
    const T = a.T, slow = d >= a.t2, real = q.cs.g > 0; let deg = 0;
    if (d < a.t3) { bagScene(q, slow ? T.F - TSLOW + (d - a.t2) * TSP : Math.max(0, d - a.t1), true); if (slow) { const k = (d - a.t2) / (a.t3 - a.t2); c.fillStyle = `rgba(16,24,66,${.4 * k})`; c.fillRect(0, 0, W, H); } }
    else {
      const v = clamp((d - a.t3 - 350) / SPIN, 0, 1), w = v < .5 ? 2 * v * v : 1 - 2 * (1 - v) * (1 - v), th = w * Math.PI * 2, dim = ease(clamp((d - a.t3) / 350, 0, 1)), zk = ease(clamp((d - a.t4) / 650, 0, 1)), zm = 1 + .16 * Math.sin(v * Math.PI) + 1.25 * zk; deg = Math.round(w * 360);
      const cx = W / 2 + 26, cy = 412; c.save(); c.translate(W / 2 + 26 * (1 - zk), 412 + (300 - 412) * zk); c.scale(zm, zm); c.translate(-cx, -cy); if (dim < 1) { bagScene(q, T.F, true); c.fillStyle = "rgba(16,24,66,.4)"; c.fillRect(-60, -60, W + 120, H + 120); } const P = orbit(q, T.F, v >= 1 ? 0 : th, dim);
      if (zk > .6) {                                                 // 先碰到的地方圈起來
        const al = (zk - .6) / .4, pu = 1 + .12 * Math.sin(d / 110), ring = (p, r, col) => { c.globalAlpha = al; [[INK, 6], [col, 3]].forEach(([s, l]) => { c.strokeStyle = s; c.lineWidth = l; c.beginPath(); c.arc(...p, r * pu, 0, 7); c.stroke(); }); c.globalAlpha = 1; }, foot = [P.T[0] - 8, P.T[1] + 6]; if (real) ring(P.G, 27, "#ffd84d"); else ring(foot, 24, "#8fe3a0");
      }
      c.restore(); const fl = 1 - (d - a.t3) / 260; if (fl > 0) { c.fillStyle = `rgba(255,255,255,${fl})`; c.fillRect(0, 0, W, H); }
      if (v > 0 && v < 1) { const x = W - (QM.inset || [0, 0])[1] - 74, y = 118; c.beginPath(); c.arc(x, y, 44, 0, 7); c.fillStyle = "rgba(12,20,50,.8)"; c.fill(); c.strokeStyle = "#33508f"; c.lineWidth = 9; c.stroke(); c.strokeStyle = "#5fd4ff"; c.beginPath(); c.arc(x, y, 44, -Math.PI / 2, -Math.PI / 2 + th); c.stroke(); text(deg + "°", x + 3, y + 1, 25, "#fff", INK, 0); }
      if (zk >= 1) text((real ? "手套先碰到跑者" : "腳先碰到壘包") + "，早了 " + Math.max(.01, Math.abs(q.cs.g)).toFixed(2) + " 秒", W / 2, 462, 34, real ? "#ffd84d" : "#8fe3a0");
    }
    c.fillStyle = "rgba(24,20,38,.88)"; c.fillRect(0, H - 44, W, 44); text("原本判" + CALL[a.was][0] + "・盜二壘", W / 2, H - 21, 20, "#fff", INK, 0);
    if (!a.done) { const s = d >= a.t4 ? "放大" : d >= a.t3 + 350 ? "360 度環繞" : slow ? "慢動作重播" : "重播"; c.fillStyle = "#e0322b"; c.beginPath(); c.roundRect(W / 2 - 92, 14, 184, 40, 20); c.fill(); if (Math.floor(d / 400) % 2) { c.fillStyle = "#fff"; c.beginPath(); c.arc(W / 2 - 74, 34, 6, 0, 7); c.fill(); } text(s, W / 2 + 10, 35, 21, "#fff", INK, 0); return; }
    const j = clamp((d - a.tv) / 150, 0, 1), now2 = CALL[real ? "out" : "safe"]; c.fillStyle = `rgba(12,16,40,${.72 * j})`; c.fillRect(0, 60, W, 150); text(a.ok ? "改判！" : "維持原判", W / 2, 108, 78 + (1 - j) * 34, a.ok ? "#ffd84d" : "#fff"); text(a.ok ? CALL[a.was][0] + " → " + now2[0] : now2[0] + "・挑戰剩 " + M.sides[a.sd].abs + " 次", W / 2, 178, 36, now2[1]);
  }
  function drawNear(t) {
    const q = S.cur, d = t - q.t0; layer("near", bgNear); const sd = q.sd, def = 1 - sd, D = M.sides[def], O = M.sides[sd], list = [], live = !["intro", "over", "change"].includes(q.st);
    const pk = q.pk, bag = pk && BAG[pk.i], iw = QC.stand(M), I = S.inK || (S.inK = { w: [0, 1, 2, 3].map(i => +(i === iw)), t }), it = (t - I.t) / 600; I.w.forEach((v, i) => { I.w[i] += clamp(+(i === iw) - v, -it, it); }); I.t = t; const inRun = I.w[iw] !== 1, iz = I.w.map(ease);   // I.w:四種站位各佔多少,慢慢走過去
    D.bats.forEach(b => { if (b.pos === "DH" || b.pos === "C") return; let [x, y] = QC.posOf(b.pos, iz), mv = 0; if (q.cs && q.st === "res" && b.pos === q.cs.pos) { const e = clamp(d / 700, 0, 1), k = ease(e), p = near(x += (-2.4 - x) * k, y += (38.4 - y) * k); return list.push([y, () => by(who(b, def, { P: e < 1 ? { ...QB.POSE.run, glove: 1, fx: null, y: -Math.abs(Math.sin(t / 45)) * 4 } : QB.POSE.field, flip: e < 1 && b.pos === "2B", face: "focus" }), p.x, p.y, p.s)]); } const step = inRun && ["1B", "2B", "3B", "SS"].includes(b.pos); if (pk && bag[0] === b.pos) { mv = q.st === "pick" ? ease(clamp(d / 420, 0, 1)) : 1 - ease(clamp((d - 650) / 500, 0, 1)); x += (bag[1] - x) * mv; y += (bag[2] - y) * mv; } const p = near(x, y); list.push([y, () => by(who(b, def, { P: step || (mv > 0 && mv < 1) ? { ...QB.POSE.run, fx: null, y: -Math.abs(Math.sin(t / 60)) * 4 } : QB.POSE.field, flip: mv > 0 && mv < 1 && (bag[1] < QC.FP[b.pos][0]) === (q.st === "pick"), face: mv && pk.out && q.st === "res" ? "joy" : q.cut && !q.cut.glare ? "happy" : QC.P(b).look.face === "fire" ? "focus" : QC.P(b).look.face }), p.x, p.y, p.s)]); });
    // 跑者:平常站在壘包上;盜壘、保送時照 moves 移動
    const put = (sd, w, a, b, u, o) => { const A = QC.BP[a], B = QC.BP[b], x = A[0] + (B[0] - A[0]) * u + (a === 0 ? (q.L ? 3.25 : -3.25) * Math.max(0, 1 - u * 3) : 0), y = A[1] + (B[1] - A[1]) * u, p = near(x, y), mv = u > 0 && u < 1, left = B[0] < A[0]; list.push([y - .3, () => { c.globalAlpha = o.al == null ? 1 : o.al; by(who(M.sides[sd].bats[w], sd, { P: o.P || mv ? o.P || { ...QB.POSE.run, y: -3 - Math.abs(Math.sin(t / 70)) * 5 } : QB.POSE.stand, flip: mv && (o.back ? !left : left), hat: "helmet", face: o.face || "focus", noShadow: false }), p.x, p.y, p.s); c.globalAlpha = 1; }]); };
    const RUN = 1900, LEAD = { ...QB.POSE.field, glove: 0 }, stay = (sd, w, a, u) => put(sd, w, a, a + 1, u, u > 0 ? { P: LEAD, face: "smirk" } : {});
    if (pk) pk.b0.forEach((w, i) => {
      if (w == null) return; if (i !== pk.i) return stay(sd, w, i + 1, leads(q, i) ? leadU(q, t, i) * (q.st === "res" ? 1 - Math.min(1, d / 400) : 1) : 0); const el = q.st === "res" ? 700 + d : d, u = Math.max(pk.u, .05) * (el < 260 ? Math.min(1, pk.u ? 1 : el / 200) : 1 - ease(clamp((el - 260) / (pk.out ? 520 : 340), 0, 1)));
      put(sd, w, i + 1, i + 2, u, { P: u > 0 && el > 260 ? { ...QB.POSE.run, y: -Math.abs(Math.sin(t / 45)) * 4 } : u > 0 ? LEAD : null, back: 1, face: q.st === "res" ? (pk.out ? "sad" : "normal") : el > 260 ? "shock" : "smirk", al: q.st === "res" && pk.out ? clamp((q.dur - d) / 300, 0, 1) : 1 });
    });
    else if (q.st === "res" && q.moves.length) q.moves.forEach(m => {
      const el = d + q.fly + 60; if (m.go) { const u0 = Math.min(1, (q.fly + 60) / RUN); if (m.b === m.a) put(m.sd, m.w, m.a, m.a + 1, Math.max(0, u0 - d / 900), { back: 1 }); else { const u = Math.min(1, el / RUN); put(m.sd, m.w, m.a, m.a + 1, u, { face: u >= 1 ? (m.out ? "sad" : "joy") : "focus", al: m.out ? clamp((q.dur - d) / 300, 0, 1) : 1 }); } }
      else if (m.a === 0 && d <= (q.lag || 250)) return; else if (m.b > m.a) { const u = clamp((d - (q.lag || 250)) / 1200, 0, 1), l = leadU(q, t, m.a - 1); put(m.sd, m.w, m.a, Math.min(m.b, 4), Math.max(l, u), { face: q.hb ? (m.a ? "focus" : "angry") : "happy", P: u <= l && l ? LEAD : null }); } else stay(m.sd, m.w, m.a, leadU(q, t, m.a - 1) * (1 - Math.min(1, d / 400)));
    }); else if (live) M.bases.forEach((w, i) => { if (w == null) return; const l = leadU(q, t, i), u = goes(q, i) && ["fly", "wait", "hit"].includes(q.st) ? Math.min(1, (q.st === "hit" ? q.fly + d : d) / RUN) : 0; if (u > l) put(sd, w, i + 1, i + 2, u, {}); else stay(sd, w, i + 1, l); });
    // 投手
    const m0 = near(0, 18), pc = q.pc; let P = QB.POSE.set; if (q.st === "wind") P = d < 520 ? QB.mix("set", "windup", ease(d / 520)) : QB.mix("windup", "throw", ease((d - 520) / 330)); else if (["fly", "wait", "hit"].includes(q.st) || (q.st === "res" && d < 400)) P = { ...QB.POSE.throw, ball: null }; else if (pk && (q.st === "pick" || d < 300)) P = q.st === "pick" && d < 280 ? QB.mix("set", "throw", ease(d / 280)) : { ...QB.POSE.throw, ball: null };
    if (q.cs && q.st === "res") { const k = ease(clamp((d - 260) / 260, 0, 1)); P = QB.mix({ ...QB.POSE.throw, ball: null }, { ...QB.POSE.field, hip: [0, -8], head: [0, 9, 0], lean: 0 }, k); m0.x += (q.cs.pos === "SS" ? 1 : -1) * 62 * k; m0.y += 8 * k; }   // 投手蹲低、往旁邊讓開,球才過得去
    const outNow = q.st === "res" && q.r; list.push([18, () => by(who(pc, def, { P, flip: pk && P !== QB.POSE.set ? pk.i === 0 : !!q.pL, back: !!pk && pk.i === 1 && P !== QB.POSE.set && (q.st === "res" || d > 90), face: outNow && q.r.outs ? "happy" : outNow && (q.r.kind === "walk" || q.r.kind === "hbp") ? "sad" : pitFace(pc) }), m0.x, m0.y, m0.s)]);
    if (q.st === "pick" && d > 270 && d < 640) list.push([pk.i === 1 ? 18.1 : 0, () => { const u = (d - 270) / 370, b = near(bag[1], bag[2]), at = v => [m0.x + (b.x - m0.x) * v, m0.y - 42 * m0.s + (b.y - 26 * b.s - m0.y + 42 * m0.s) * v - Math.sin(v * Math.PI) * (pk.i === 1 ? 58 : 10)]; c.fillStyle = "#fff"; for (let i = 3; i > 0; i--) { c.globalAlpha = .14 * (4 - i); c.beginPath(); c.arc(...at(Math.max(0, u - i * .07)), 5, 0, 7); c.fill(); } c.globalAlpha = 1; QB.ball(c, ...at(u), 6.5); }]);
    list.sort((a, b) => b[0] - a[0]).forEach(l => l[1]());
    if (!live) return;
    if (farLead(q) && t >= q.lt) for (const i of q.lead) { const A = QC.BP[i + 1], B = QC.BP[i + 2], u = leadU(q, t, i), p = near(A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u), y = p.y - 88 * p.s - 24 - Math.abs(Math.sin(t / 220)) * 5; text("離壘較遠！", clamp(p.x, 80, W - 80), y, 25, "#ffd84d"); }
    // 好球帶
    const [zx, zy] = zone(-1, -1); c.fillStyle = "rgba(255,255,255,.16)"; c.strokeStyle = "rgba(255,255,255,.92)"; c.lineWidth = 3; c.beginPath(); c.roundRect(zx, zy, ZX * 2, ZY * 2, 8); c.fill(); c.stroke(); c.lineWidth = 1.2; c.setLineDash([5, 5]); c.beginPath(); [-1 / 3, 1 / 3].forEach(k => { const a = zone(k, -1), b = zone(k, 1), e = zone(-1, k), f = zone(1, k); c.moveTo(...a); c.lineTo(...b); c.moveTo(...e); c.lineTo(...f); }); c.stroke(); c.setLineDash([]);
    // 打者。球往身上飛來時往後閃開(躲不掉的只來得及縮一下);下一球再站回來
    const bh = q.pt && !q.sw && ["fly", "wait", "res"].includes(q.st) ? QC.bodyHit(q.pt.x, q.pt.y, q.L) : 0, dk = bh > 0 ? (q.st === "fly" ? ease(clamp((d / q.fly - .45) / .4, 0, 1)) : 1) : q.dg0 ? 1 - ease(clamp((q.st === "ready" ? d : 999) / 380, 0, 1)) : 0, dg = bh > 0 ? (q.pt.hb ? 0 : bh + 9) * dk : (q.dg0 || 0) * dk; if (bh > 0) q.dg = q.pt.hb ? 0 : bh + 9;
    const bc = q.bc; let BPz = { ...QB.POSE.ready, y: Math.sin(t / 260) * .7 }, face = batFace(bc);
    const sq = q.bunt && (meBat() || q.st !== "ready") && (q.sw ? !!q.sw.bunt : meBat() || S.net || !(q.st === "fly" && d > q.fly * .55) && q.st !== "res") && !(q.st === "res" && q.r && q.r.done && !q.sw);
    if (q.sw ? q.sw.bunt : sq) { BPz = q.st === "ready" ? QB.mix("ready", "bunt", ease(clamp((t - q.bt) / 200, 0, 1))) : q.st === "wind" && !meBat() ? QB.mix("ready", "bunt", ease(clamp((d - 300) / 250, 0, 1))) : QB.POSE.bunt; face = "focus"; }
    else if (q.sw) { const at = q.fly + q.sw.dt - SWING, el = (q.st === "fly" || q.st === "wait" ? d : q.fly + Math.max(0, q.sw.dt) + d) - at; if (el > 0 && q.st !== "wind" && q.st !== "ready") BPz = el < SWING ? QB.mix("ready", "swing", ease(el / SWING)) : QB.POSE.swing; if (el > 0) face = q.sw.big ? "fire" : "focus"; }
    if (q.st === "res" && q.r) face = q.r.kind === "hbp" ? "shock" : q.r.d3 > 0 ? "focus" : q.r.kind === "k" ? "sad" : q.r.kind === "walk" ? "happy" : face; if (dk > 0 && !q.sw) { BPz = QB.mix(BPz, { ...QB.POSE.ready, lean: q.pt && q.pt.hb ? 5 : -15, head: [q.pt && q.pt.hb ? 0 : -3, 2, q.pt && q.pt.hb ? 8 : -8] }, dk); if (bh > 0) face = "shock"; } if (q.st === "res" && q.hb && d > 350) [BPz, face] = mad(q, d); if (!(q.st === "res" && q.moves.some(m => m.a === 0) && d > (q.lag || 250))) by(who(bc, sd, { P: BPz, face, noFx: !q.sw || !!q.sw.bunt, flip: !!q.L }), W / 2 + (q.L ? 1 : -1) * (QC.BATX + dg), 498, 1.95);   // 左打站在右邊
    if (q.st === "res" && q.hb && d > 350) madFx(q, d, W / 2 + (q.L ? 1 : -1) * QC.BATX);
    // 準心
    if (meBat() && !q.rep && ["ready", "wind", "fly"].includes(q.st)) { const [x, y] = act() ? zone(S.cx, S.cy) : zone(S.px, S.py), r = curR(0); [[1, "#ffd84d"], [curR(1) / r, "#ff7a5c"]].forEach(([k, col]) => { c.beginPath(); c.ellipse(x, y, r * k * ZX, r * k * ZY * .86, 0, 0, 7); c.strokeStyle = INK; c.lineWidth = 5; c.stroke(); c.strokeStyle = col; c.lineWidth = 2.6; c.stroke(); }); c.fillStyle = "#ffd84d"; c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fill(); }
    if (!meBat() && q.st === "ready") { const [x, y] = act() ? zone(S.ax, S.ay) : zone(S.px, S.py); c.strokeStyle = INK; c.lineWidth = 7; const cr = () => { c.beginPath(); c.arc(x, y, 13, 0, 7); c.moveTo(x - 21, y); c.lineTo(x - 7, y); c.moveTo(x + 7, y); c.lineTo(x + 21, y); c.moveTo(x, y - 21); c.lineTo(x, y - 7); c.moveTo(x, y + 7); c.lineTo(x, y + 21); c.stroke(); }; cr(); c.strokeStyle = "#ffd84d"; c.lineWidth = 3; cr(); }
    if (S.bp && q.sw && ["hit", "res"].includes(q.st)) { const s = q.sw, [x, y] = zone(s.cx, s.cy), [a, b] = zone(s.bx, s.by), r = s.bunt ? .3 : curR(s.big); c.beginPath(); c.ellipse(x, y, r * ZX, r * ZY * .86, 0, 0, 7); c.strokeStyle = INK; c.lineWidth = 5; c.stroke(); c.strokeStyle = "#ffd84d"; c.lineWidth = 2.6; c.stroke(); c.setLineDash([5, 4]); c.beginPath(); c.moveTo(x, y); c.lineTo(a, b); c.stroke(); c.setLineDash([]); c.fillStyle = "#ffd84d"; c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fill(); if (q.play || q.ev.k === "foul") { c.globalAlpha = .75; QB.ball(c, a, b, 11); c.globalAlpha = 1; } }   // 打擊練習:留下揮棒時的準心和球的位置,看得出差多少
    // 球
    if (q.st === "fly") { const [x, y, r] = ballAt(q, d); for (let i = 9; i > 0; i--) { const [a, b, z] = ballAt(q, Math.max(0, d - i * 16)); c.globalAlpha = .055 * (10 - i); c.fillStyle = "#fff"; c.beginPath(); c.arc(a, b, z * (1 - i * .06), 0, 7); c.fill(); } c.globalAlpha = 1; c.save(); c.translate(x, y); c.rotate((q.pL ? -1 : 1) * QC.PIT[q.pt.type].spin * d / 60); QB.ball(c, 0, 0, r); c.restore(); }
    else if (S.bp && q.st === "res" && q.play) {                      // 打擊練習:球一直飛到落地或被接到
      const l = q.play.ball, at = v => { const e = lerpK(l, Math.min(v, q.play.tf || 9)), g = near(e[0], Math.max(4, e[1])); return [g.x, g.y - e[2] * g.m * .8]; }, s = l[Math.min(l.length - 1, 5)][0] + d / 1000 * 1.6; c.fillStyle = "#fff"; for (let i = 6; i > 0; i--) { c.globalAlpha = .1 * (7 - i); c.beginPath(); c.arc(...at(s - i * .05), 4.5 - i * .4, 0, 7); c.fill(); } c.globalAlpha = 1; QB.ball(c, ...at(s), 5);
    }
    else if (q.st === "wait" || q.st === "res" && q.pt && !q.cut) { const [x, y] = zone(q.pt.x, q.pt.y); if (!(q.ev && q.ev.k === "foul")) trace(q, q.st === "wait" ? 1 : clamp(((q.cs ? 420 : q.dur) - d) / 350, 0, 1)); if (q.cs) { if (d < 110) QB.ball(c, x, y, 11); } else if (q.ev && q.ev.k === "foul") { const s = q.ev.play && q.ev.play.ball.slice(-1)[0][1] < 0 ? -1 : 1, u = Math.min(1, d / 700); QB.ball(c, x + s * u * W * .5, y - Math.sin(u * 2.2) * 260, 11 - 6 * u); } else if (q.r && (q.r.wp || q.r.d3)) { const u = Math.min(1, d / 600); QB.ball(c, x + (q.pt.x < 0 ? -1 : 1) * u * 90, y + (520 - y) * u + 60 * u * u, 11 + 5 * u); } else if (q.r && q.r.kind === "hbp") { const u = Math.min(1, d / 450); QB.ball(c, x + (q.L ? -1 : 1) * u * 26, y + (505 - y) * u * u, 11); } else QB.ball(c, x, y, 11); }
    else if (q.st === "hit") { const [x, y] = zone(q.pt.x, q.pt.y), e = q.play.ball[Math.min(q.play.ball.length - 1, 5)], p = near(e[1], Math.max(4, e[2])), u = d / 330, r = 26 + u * 40; c.strokeStyle = "#fff"; c.lineWidth = 5 * (1 - u); c.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; c.moveTo(x + Math.cos(a) * r * .5, y + Math.sin(a) * r * .5); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.stroke(); QB.ball(c, x + (p.x - x) * u, y + (p.y - e[3] * p.m * .8 - y) * u, 11 - 6 * u); }
    if (q.st === "fly" && q.pt && d < q.fly && !q.demo || q.st === "res" && q.pt && !q.cut) { const f = QC.PIT[q.pt.type]; text(f.n + " " + q.pt.km + " km/h", W / 2 + (q.L ? -172 : 172), 300, 19, f.col); }
    if (q.cs && q.st === "res") catcherThrow(q, d); else if (q.pt && q.pt.po && ["wind", "fly", "wait", "res"].includes(q.st)) catcherOut(q, d);
  }
  const lerpK = (k, t) => { if (t <= k[0][0]) return k[0].slice(1); for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const a = k[i - 1], b = k[i], u = (t - a[0]) / (b[0] - a[0] || 1); return a.slice(1).map((v, j) => v + (b[j + 1] - v) * u); } return k[k.length - 1].slice(1); };
  // 全景的跑者位置。w 誰、[a, b] 從哪個壘包到哪個壘包;經過壘包時會繞出弧線,打者跑過一壘後再走回來
  const HOLD = { ...QB.POSE.field, glove: 0 }, AIR = ["fo", "lo", "pop", "foulout"], lead0 = (q, i) => goes(q, i) ? Math.min(.5, (q.fly + 330) / 1900) : 0;
  function runAt(q, m, sec) {
    const p = q.play, u0 = m.a > 0 && m.t0 === 0 && m.b > m.a ? lead0(q, m.a - 1) : 0, u = clamp((sec - m.t0) / (m.t1 - m.t0), 0, 1); let i, e;
    if (m.b === m.a) { i = m.a; e = Math.max(lead0(q, i - 1), .12) * (sec < m.t0 ? Math.min(1, .5 + sec) : 1 - u); } else { const f = m.a + u0 + (m.b - m.a - u0) * u; i = Math.min(m.b - 1, Math.floor(f)); e = f - i; }
    const A = QC.BP[i], B = QC.BP[Math.min(4, i + 1)]; let x = A[0] + (B[0] - A[0]) * e, y = A[1] + (B[1] - A[1]) * e; const cx = (A[0] + B[0]) / 2, cy = (A[1] + B[1]) / 2 - 19.4, n = Math.hypot(cx, cy) || 1;
    if (i + 1 < m.b) { const o = 2.6 * Math.sin(Math.PI * Math.pow(e, 2.4)); x += cx / n * o; y += cy / n * o; }
    let back = false, over = false; if (m.a === 0 && m.b === 1 && u >= 1) { const z = clamp((sec - m.t1) / Math.max(.4, p.T - m.t1), 0, 1), o = 3 * Math.sin(Math.PI * z), of = ["LF", "CF", "RF"].includes(p.by); over = z > 0 && z < 1; back = z > .5; x += o * (of ? -.45 : .72); y += o * (of ? .7 : .69); }
    return { x, y, u, run: (u > 0 && u < 1) || over, left: back !== (m.b === m.a ? B[0] > A[0] : over ? ["LF", "CF", "RF"].includes(p.by) : B[0] < A[0]) };
  }
  // 沒有推進的跑者:高飛球先離壘觀望再退回來(深遠的就踩著壘包準備起跑),兩出局則球一打出去就跑
  function holdAt(q, i, sec) {
    const p = q.play, u0 = lead0(q, i), z = p.tf || 1; let e; if (AIR.includes(p.kind)) { const deep = p.by && p.by.length === 2 && "LFCFRF".includes(p.by) && p.dist > 60 && i > 0; if (q.pre.o === 2) e = u0 + Math.min(.95 - u0, sec / 3.9); else { const top = deep ? 0 : Math.min(.3, z * .08); e = sec < z ? u0 + (top - u0) * ease(Math.min(1, sec / (z * .8))) : top * (1 - ease(clamp((sec - z) / (p.T - z - .05), 0, 1))); } }
    else { const h = .1; e = sec < 1.2 ? u0 + (h - u0) * ease(sec / 1.2) : h * (1 - ease(clamp((sec - z) / Math.max(.6, p.T - z - .1), 0, 1))); } const A = QC.BP[i + 1], B = QC.BP[i + 2]; return { x: A[0] + (B[0] - A[0]) * e, y: A[1] + (B[1] - A[1]) * e, e, left: B[0] < A[0] };
  }
  // 天網:有這個技能的外野手去追球、把球傳回來,這兩個時機各顯示一次「技能發動」。由球是誰處理的算出來,連線兩邊會一樣
  const NETT = 1.5;                                                       // 顯示多久(全景的秒數)
  function netAt(p, D) { const b = D.bats.find(x => x.pos === p.by); if (!b || !QC.netOn(b)) return []; const th = p.thr.find(z => z.by === p.by); return [{ t: .15, pos: p.by }, ...(th ? [{ t: th.t0 - .25, pos: p.by, th }] : [])]; }
  function netShow(p, D, s) {
    const e = netAt(p, D).filter(z => s >= z.t && s < z.t + NETT).pop(); if (!e) return; const u = (s - e.t) / NETT, [x, y] = lerpK(p.f[e.pos], s), g = wide(x, y), fade = clamp((1 - u) * 5, 0, 1), cy = g.y - 26 * g.s;
    c.save(); c.globalAlpha = fade * .95; c.lineCap = "round";            // 腳下到頭頂張開一張網
    const R0 = 74 * ease(clamp(u * 4, 0, 1)), n = 10, at = (i, r) => { const a = i / n * 6.283 + u * .5; return [g.x + Math.cos(a) * r, cy + Math.sin(a) * r * .72]; };
    [["rgba(122,36,0,.6)", 5], ["#ffe27a", 2.4]].forEach(([k, w]) => { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); for (let i = 0; i < n; i++) { c.moveTo(...at(i, R0 * .45)); c.lineTo(...at(i, R0)); } [.45, .72, 1].forEach(r => { for (let i = 0; i < n; i++) { c.moveTo(...at(i, R0 * r)); c.quadraticCurveTo(...at(i + .5, R0 * r * .9), ...at(i + 1, R0 * r)); } }); c.stroke(); });
    if (e.th && s > e.th.t0) { const l = [0, .03, .06, .09, .12, .16, .2].map(d => lerpK(p.ball, clamp(s - d, e.th.t0, e.th.te))).map(([bx, bY, bz]) => { const w = wide(bx, bY); return [w.x, w.y - QC.lift(bz, w.m, w.s) - 3]; }); for (let i = l.length - 1; i > 0; i--) { c.strokeStyle = i > 3 ? "#ff8a1f" : "#ffd84d"; c.globalAlpha = fade * (1 - i / l.length); c.lineWidth = 11 - i; c.beginPath(); c.moveTo(...l[i]); c.lineTo(...l[i - 1]); c.stroke(); } }   // 回傳球的光尾
    c.restore(); skillTag("天網", u, 0);
  }
  // 「技能發動:○○」橫幅,放左下角:上面會蓋住外野手,中間下面是本壘。row:兩個技能同時出現時往上疊
  function skillTag(name, u, row) {
    const k = ease(clamp(u * 7, 0, 1)), bw = 352; c.save(); c.globalAlpha = clamp((1 - u) * 5, 0, 1); c.translate(((QM.inset || [0])[0] || 0) + 206 - (1 - k) * 420, 482 - row * 70); c.transform(1, 0, -.18, 1, 0, 0);
    c.fillStyle = INK; c.fillRect(-bw / 2 - 5, -31, bw + 10, 62); c.fillStyle = "#ff8a1f"; c.fillRect(-bw / 2, -26, bw, 52); c.fillStyle = "#ffb347"; c.fillRect(-bw / 2, -26, bw, 9); text("技能發動：" + name, 0, 2, 38, "#fff", INK, 8); c.restore();
  }
  // 重砲:Moya 把球打飛出去(滾地球、短打不算)時顯示,球拖著火焰
  const boomOn = (q, p) => QC.P(q.bc).sk === "boom" && !(q.sw && q.sw.bunt) && p.dist > 30 && (p.kind === "hr" || !!p.land);
  function boomShow(q, p, s) {
    if (!boomOn(q, p)) return; const u = (s - .1) / 1.7, end = p.land ? p.land.t : Math.min(p.T, p.ball[p.ball.length - 1][0]);
    if (s < end) for (let i = 9; i > 0; i--) { const v = s - i * .05; if (v < 0) continue; const [x, y, z] = lerpK(p.ball, v), g = wide(x, y); c.globalAlpha = .75 * (1 - i / 11); c.fillStyle = i > 6 ? "#e8483f" : i > 3 ? "#ff8a1f" : "#ffe27a"; c.beginPath(); c.arc(g.x + Math.sin(v * 60) * 2, g.y - QC.lift(z, g.m, g.s) - 3, 11 - i * .8, 0, 7); c.fill(); } c.globalAlpha = 1;
    if (u >= 0 && u < 1) skillTag("重砲", u, netAt(p, M.sides[1 - q.sd]).some(z => s >= z.t && s < z.t + NETT) ? 1 : 0);
  }
  function drawWide(t) {
    const q = S.cur, p = q.play, live = q.st === "wide", sec = live ? (t - q.t0) / 1000 * 1.3 : p.T, fs = live ? sec : p.T + (t - q.t0) / 1000 * 1.3, sd = q.sd, def = 1 - sd; layer("wide", bgWide);
    const D = M.sides[def], O = M.sides[sd], list = [], end = sec >= p.T - .01, pc = q.pc, tf = p.tf || 0, [bx, bY, bz] = lerpK(p.ball, sec), air = AIR.includes(p.kind), held = (p.hold || []).find(z => sec >= z[1] && sec < z[2]), mitt = {}, jog = k => ({ ...QB.POSE.run, glove: 1, fx: null, y: -Math.abs(Math.sin(t / 60)) * 4 });
    [...D.bats.filter(b => b.pos !== "DH"), { ...pc, pos: "P" }].forEach(b => {
      const k = p.f[b.pos] || [[0, ...QC.FP[b.pos]]], [x, y] = lerpK(k, fs), nx = lerpK(k, fs + .06), dx = nx[0] - x, dy = nx[1] - y, mv = Math.hypot(dx, dy) > .1, w = wide(x, y), here = p.by === b.pos, bad = p.e === b.pos && sec > tf && sec < tf + 1.4;
      const th = p.thr.find(z => z.by === b.pos && fs > z.t0 - .32 && fs < z.t0 + .28), rc = p.thr.find(z => z.rc === b.pos && fs > z.te - .4 && fs < z.te + .25), done = p.outs && fs > (p.thr.length ? p.thr[p.thr.length - 1].te : tf) + .1, got = here || p.thr.some(z => z.rc === b.pos) || (p.step && p.step.by === b.pos);
      const src = here && lerpK(p.ball, Math.max(0, tf - .45)), own = held && held[0] === b.pos, near1 = here && Math.abs(sec - tf) < .32;   // src:球從哪邊來,手套就伸向那一邊
      let P = QB.POSE.field, flip = here && sec > tf - .5 ? src[0] < x : bx < x, back = false, fc = p.kind === "hr" && sec > 1.5 ? "sad" : bad ? "shock" : done && got ? "joy" : "focus";
      if (th) { const g = lerpK(p.ball, th.te); flip = g[0] < x; back = g[1] > y + 14 && Math.abs(g[0] - x) < 9; P = { ...(fs < th.t0 ? QB.mix("windup", "throw", ease(clamp((fs - th.t0 + .32) / .32, 0, 1))) : QB.POSE.throw), turn: .7, ball: null, ...(fs < th.t0 ? {} : { hands: [[-6, -22], [27, -27]], lean: 14 }) }; }
      else if (rc) { const g = lerpK(p.ball, rc.t0); flip = g[0] < x; P = { ...QB.POSE.stand, turn: .6, lean: 9, hip: [3, -14], feet: [[-14, 0], [17, 0]], hands: [[-19, -20], [35, -46]], glove: 1, ballIn: fs >= rc.te ? 1 : 0 }; }
      else if (here && air && p.nice && sec > tf - .28 && sec < tf + .35) P = { ...QB.POSE.jump, ballIn: 0 };
      else if (here && air && sec > tf - .35 && sec < tf + .5) P = { ...QB.POSE.stand, turn: .45, lean: 3, feet: [[-13, 0], [14, 0]], hands: [[-15, -32], [34, -66]], bend: [-6, 7], z: [1, 2], glove: 1 };   // 單手把手套舉到臉旁邊接
      else if (here && !air && near1) P = { ...QB.POSE.field, turn: .6, lean: 16, hip: [-2, -11], feet: [[-18, 0], [15, 0]], hands: [[14, -11], [32, sec < tf ? -7 : -7 - 12 * ease(clamp((sec - tf) / .3, 0, 1))]], z: [2, 2] };   // 彎腰把手套放到地上接滾地球
      else if (mv) { P = jog(); flip = dx < 0; back = dy > 0 && dy > Math.abs(dx) * 1.6; }
      if (own) P = th && fs < th.t0 ? { ...P, ball: 0, ballIn: 0 } : { ...P, glove: 1, ballIn: 1 };
      const hd = i => [w.x + (flip ? -1 : 1) * P.hands[i][0] * w.s, w.y + (P.hands[i][1] + (P.y || 0) - (i ? 3 : 0)) * w.s]; mitt[b.pos] = [hd(0), hd(1), [w.x + (flip ? 1 : -1) * 45 * w.s, w.y - 57 * w.s]];
      list.push([y, () => by(who(b, def, { P, flip, back, hat: b.pos === "C" ? "catcher" : "cap", face: fc }), w.x, w.y, w.s)]);
    });
    const bases = q.pre.bases, moved = new Set(), hop = () => ({ ...QB.POSE.run, y: -Math.abs(Math.sin(t / 55)) * 5 }), put = (w, a, o, al) => { const z = wide(a.x, a.y); list.push([a.y - .4, () => { c.globalAlpha = al; by(who(O.bats[w], sd, { hat: "helmet", ...o }), z.x, z.y, z.s); c.globalAlpha = 1; }]); };
    p.moves.forEach(m => {
      moved.add(m.w); const a = runAt(q, m, p.kind === "hr" ? fs : sec), u = a.u; let al = u >= 1 && (m.x || m.b === 4) ? clamp(1 - (sec - m.t1) / .5, 0, 1) : 1; if (end && (m.x || m.b === 4)) al = p.kind === "hr" && u < 1 ? clamp(1 - (fs - p.T) / .5, 0, 1) : 0; if (al <= 0) return;
      const tight = (m.b > 1 || m.a > 1) && p.thr.some(z => z.b === m.b && Math.abs(z.te - m.t1) < .8), sl = tight && sec > m.t1 - .32 && sec < m.t1 + .22;   // 球和人差不多時間到:滑壘
      put(m.w, a, { P: sl ? QB.POSE.slide : a.run ? hop() : m.x && u >= 1 ? QB.POSE.down : u > 0 ? QB.POSE.stand : HOLD, flip: (a.run || sl) && a.left, face: u >= 1 ? (m.x ? "sad" : "joy") : "focus" }, al);
    });
    bases.forEach((w, i) => { if (w == null || moved.has(w)) return; const a = holdAt(q, i, sec), b = holdAt(q, i, Math.min(p.T, sec + .05)), mv = Math.abs(b.e - a.e) > .002; put(w, a, { P: mv ? hop() : a.e > .02 ? HOLD : QB.POSE.stand, flip: mv && (b.e > a.e ? a.left : !a.left), face: "normal" }, 1); });
    if (!moved.has(q.pre.idx) && sec < p.T) { const e = Math.min(.9, sec / 4.1), al = air || p.outs ? clamp(1 - (sec - tf - .3) / .5, 0, 1) : 1; if (al > 0) put(q.pre.idx, { x: 19.4 * e, y: 19.4 * e }, { P: hop(), face: sec > tf && air ? "sad" : "focus" }, al); }
    const ld = p.land, lw = ld && wide(...ld.p), since = ld ? sec - ld.t : -9;
    if (ld && since < 0 && sec > .25) { const k = 1 + .5 * clamp(-since / 2, 0, 1); c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = 3; c.setLineDash([9, 6]); c.beginPath(); c.ellipse(lw.x, lw.y, 30 * lw.s * k + 4, 13 * lw.s * k + 2, 0, 0, 7); c.stroke(); c.setLineDash([]); }
    if (ld && !ld.c && since >= 0 && since < 1.1) { const u = since / 1.1; c.globalAlpha = 1 - u; c.strokeStyle = "#fff"; c.lineWidth = 4 * (1 - u) + 1; c.beginPath(); c.ellipse(lw.x, lw.y, 12 + 40 * u, 5 + 17 * u, 0, 0, 7); c.stroke(); c.fillStyle = "#d9b98a"; for (let i = 0; i < 7; i++) { const a = Math.PI * (i + .5) / 7, g = 10 + 26 * ease(u); c.beginPath(); c.arc(lw.x + Math.cos(a) * g, lw.y - Math.sin(a) * g * .7, 5.5 * (1 - u * .6), 0, 7); c.fill(); } c.globalAlpha = 1; }
    (p.hops || []).forEach(([ht, hx, hy], i) => { const u = (sec - ht) / (i || ld ? .45 : .7); if (u < 0 || u >= 1) return; const g = wide(hx, hy), k = i || ld ? .75 : 1.25; c.globalAlpha = 1 - u; c.strokeStyle = "#fff"; c.lineWidth = 3 * (1 - u) + 1; c.beginPath(); c.ellipse(g.x, g.y, (6 + 20 * u) * k, (2.5 + 8 * u) * k, 0, 0, 7); c.stroke(); c.fillStyle = "#e3c394"; for (let j = 0; j < 5; j++) { const a = Math.PI * (j + .5) / 5, d = (6 + 15 * ease(u)) * k; c.beginPath(); c.arc(g.x + Math.cos(a) * d, g.y - Math.sin(a) * d * .75, 4.6 * k * (1 - u * .5), 0, 7); c.fill(); } c.globalAlpha = 1; });
    const w = wide(bx, bY), top = []; // 球在空中或地上才另外畫;被拿著的時候,球畫在手套或傳球的手裡。接到前、離手後的瞬間把球順順地帶到手的位置
    if (!held && !(p.kind === "hr" && end)) {
      const spot = u => { const [x, y, z] = lerpK(p.ball, Math.max(0, u)), g = wide(x, y); let q = [g.x, g.y - QC.lift(z, g.m, g.s) - 3]; const to = (h, k) => { if (h && k > 0) q = [q[0] + (h[0] - q[0]) * k, q[1] + (h[1] - q[1]) * k]; }, H = p.hold || [], nx = H.find(z => z[1] > sec && z[1] - sec < .3), pv = H.filter(z => z[2] <= sec).pop(), dt = p.drop && sec - tf;
        if (nx) to(mitt[nx[0]] && mitt[nx[0]][1], ease(clamp(1 - (nx[1] - u) / .26, 0, 1))); if (pv) to(mitt[pv[0]] && mitt[pv[0]][2], 1 - clamp((u - pv[2]) / .16, 0, 1)); if (p.drop && Math.abs(dt) < .3) to(mitt[p.by] && mitt[p.by][1], 1 - ease(clamp(Math.abs(u - tf) / .2, 0, 1))); return q; };
      c.fillStyle = "rgba(15,30,15,.5)"; c.beginPath(); c.ellipse(w.x, w.y, 7 * w.s + 3, 3 * w.s + 1.4, 0, 0, 7); c.fill();
      const nx = (p.hold || []).find(z => z[1] > sec && z[1] - sec < .3), pv = (p.hold || []).find(z => z[2] <= sec && sec - z[2] < .16), own = [nx, pv].filter(Boolean).map(z => lerpK(p.f[z[0]], sec)[1]), ball = () => {
      if (live && sec < tf) { c.fillStyle = "#fff"; for (let i = 5; i > 0; i--) { c.globalAlpha = .09 * (6 - i); c.beginPath(); c.arc(...spot(sec - i * .045), 5 - i * .5, 0, 7); c.fill(); } c.globalAlpha = 1; }   // 飛行中的尾巴
      QB.ball(c, ...spot(sec), 6 + Math.min(5, bz * .12)); };
      if (bz > 2.6) top.push(ball); else list.push([Math.min(bY, ...own) - .5, ball]);
    }
    list.sort((a, b) => b[0] - a[0]).forEach(l => l[1]()); top.forEach(f => f());
    if (ld && since >= 0 && since < 1) { const y = Math.min(H - 30, lw.y + 34); c.globalAlpha = clamp((1 - since) * 4, 0, 1); text(ld.c ? "接殺！" : "落地！", clamp(lw.x, 60, W - 60), y, 32, ld.c ? "#ff8a78" : "#ffd84d"); c.globalAlpha = 1; }
    if (live) { netShow(p, D, fs); boomShow(q, p, fs); }
    if (p.dist > 55 && !["foulout"].includes(p.kind) && sec > 1) text(p.dist + " 公尺", W - 92, 92, 32, "#fff");
  }
  function drawCut(q, d) {                                            // 表情特寫
    const k = clamp(d / 180, 0, 1), o = clamp(((q.cut.len || q.dur) - d) / 160, 0, 1), sh = (1 - ease(Math.min(k, o))) * W * .6; const half = (pts, col, li, o2, x, y, dx) => { c.save(); c.translate(dx, 0); c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fillStyle = col; c.fill(); c.save(); c.clip(); c.fillStyle = li; for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 900, y + Math.sin(a) * 900); c.lineTo(x + Math.cos(a + .15) * 900, y + Math.sin(a + .15) * 900); c.fill(); } QB.face(c, x, y + Math.sin(d / 60) * 3, 4, o2); c.restore(); c.strokeStyle = INK; c.lineWidth = 6; c.stroke(); c.restore(); };
    half([[-10, 60], [W * .56, 60], [W * .44, 480], [-10, 480]], "#ffc93c", "#ffe08a", q.cut.l, W * .25, 285, -sh); half([[W * .57, 60], [W + 10, 60], [W + 10, 480], [W * .45, 480]], "#5b8fd9", "#7fabe8", { ...q.cut.r, turn: 0 }, W * .76, 285, sh);
    if (k >= 1) { c.save(); c.translate(W / 2, 420); c.rotate(-.05); text(q.cut.t, 0, 0, 74, "#e8483f", INK, 20); c.strokeStyle = "#fff"; c.lineWidth = 9; c.strokeText(q.cut.t, 0, 0); c.fillStyle = "#e8483f"; c.fillText(q.cut.t, 0, 0); if (q.cut.sub) text(q.cut.sub, 0, 62, 38, "#fff"); c.restore(); }
    if (q.cut.glare && k >= 1 && o >= 1) { const z = Math.floor(d / 70); c.save(); c.lineJoin = "round"; [[INK, 17], ["#ffd84d", 9], ["#fff", 3]].forEach(([col, w]) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let i = 0; i <= 8; i++) { const x = W * .36 + W * .28 * i / 8, y = 262 + (i % 8 ? ((i * 37 + z * 53) % 50 - 25) : 0); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }); c.restore(); spark(W / 2, 262, 30 + (z % 3) * 6, 1); steam(W * .25, 520, 3.2, d, 0); }
  }
  // 連續三位觸身球:雙方從板凳區衝出來,在投手丘前互相推擠(只推,不動手打人),主審拉開後各自回去
  const PUSH = { turn: .75, hip: [2, -15], lean: 15, head: [2, 1, 3], feet: [[-20, 0], [13, 0]], knee: [-2, 5], hands: [[31, -33], [35, -27]], bend: [3, 3], z: [1, 2] }, BACK = { turn: .7, hip: [-2, -15], lean: -15, head: [-3, 0, -8], feet: [[-16, 0], [17, -3]], knee: [3, 3], hands: [[10, -46], [27, -40]], bend: [6, 6], z: [1, 2] },
    POINT = { turn: .6, hip: [0, -16], lean: 8, feet: [[-14, 0], [13, 0]], hands: [[-20, -20], [40, -38]], bend: [6, 1], z: [1, 2] }, STOP = { hip: [0, -16], feet: [[-14, 0], [14, 0]], hands: [[-41, -34], [41, -34]], bend: [-3, 3], z: [1, 2] };
  function brawlCast(q) {                                            // 每個人從哪裡出發、站到哪裡。先到場中央的是投打兩人
    const sd = q.sd, def = 1 - sd, O = M.sides[sd], D = M.sides[def], out = [], side = i => i ? 1 : -1, bench = (i, n) => [side(i) * 39, 4 + n * 1.5], add = (l, i) => l.forEach((e, n) => { const col = Math.floor(n / 4), row = [2, 1, 3, 0][n % 4]; const to = [side(i) * (2.9 + col * 5.7 + (row % 2) * .6), 28.5 - row * 5.6 - (col % 2) * 2.4]; out.push({ ...e, i, n, col, row, to, t0: e.t0 + n * .04, dist: Math.hypot(e.from[0] - to[0], e.from[1] - to[1]) }); });
    const on = q.moves.filter(m => m.a > 0).map(m => ({ card: O.bats[m.w], from: QC.BP[m.a], t0: .5, helmet: 1 })), used = new Set([q.bc, ...on.map(e => e.card)]); let k = 0;
    add([{ card: q.bc, from: [q.L ? 3 : -3, 0], t0: .1, helmet: 1 }, ...on, ...O.all.filter(x => !used.has(x)).map(card => ({ card, from: bench(sd, k++), t0: .7 }))], sd); k = 0;
    const fl = D.bats.filter(b => b.pos !== "DH").map(card => ({ card, from: QC.FP[card.pos], t0: .5, gear: card.pos === "C" })).sort((a, b) => Math.hypot(a.from[0], a.from[1] - 18) - Math.hypot(b.from[0], b.from[1] - 18)), us = new Set([q.pc, ...fl.map(e => e.card)]), be = D.all.filter(x => !us.has(x)).map(card => ({ card, from: bench(def, k++), t0: .7 }));
    add([{ card: q.pc, from: [0, 18], t0: .9 }, ...fl.slice(0, 6), ...be, ...fl.slice(6)], def); return out;
  }
  function dugout(i) {                                               // 板凳區:紅土邊的小屋子
    const g = i ? 1 : -1, p = (x, y, z) => { const w = wide(g * x, y); return [w.x, w.y - z * w.m]; }, col = QB.TEAM[kit(i)].main; poly([p(36, 0, 0), p(36, 14, 0), p(36, 14, 2.6), p(36, 0, 2.6)], "#3a2f3c", 3); poly([p(36, 0, 2.6), p(36, 14, 2.6), p(47, 14, 3), p(47, 0, 3)], col, 3); poly([p(36, 0, 0), p(47, 0, 0), p(47, 0, 3), p(36, 0, 2.6)], "#54465a", 3);
  }
  function brawlScene(t) {
    const q = S.cur, d = t - q.t0, sec = d / 1000, C = q.cast || (q.cast = brawlCast(q)), T1 = 4, T2 = 8.3, list = [], fx = [], Z = 1 + .55 * ease(clamp((sec - 2.6) / 1.2, 0, 1)) * (1 - ease(clamp((sec - T2 - .5) / 1.2, 0, 1))), m0 = wide(0, 19), sway = Math.sin(sec * 2.1) * .7 * clamp((sec - T1) / .5, 0, 1) * (1 - clamp((sec - T2) / .5, 0, 1));
    const jolt = sec > T1 && sec < T2 ? Math.max(0, Math.sin(sec * 7.8)) ** 12 * 3 : 0; c.save(); c.translate(W / 2 + jolt, H / 2 + (m0.y + 20 - H / 2) * (1 - clamp((Z - 1) / .55, 0, 1))); c.scale(Z, Z); c.translate(-m0.x, -m0.y - 20); layer("wide", bgWide); [0, 1].forEach(dugout);
    C.forEach(e => {
      const run = 9.5, ta = e.t0 + e.dist / run, g = e.i ? 1 : -1, u = clamp((sec - e.t0) / (ta - e.t0), 0, 1), v = ease(clamp((sec - T2 - .3 - e.col * .1) / 2.2, 0, 1)); let [x, y] = [e.from[0] + (e.to[0] - e.from[0]) * u, e.from[1] + (e.to[1] - e.from[1]) * u], P, f, mv = u > 0 && u < 1, left = e.to[0] < e.from[0];
      const ph = Math.sin(sec * 3.9 + e.row * 1.9) * (sec < T2 ? 1 : 0), my = ph * -g, on = u >= 1 && sec < T2;           // my > 0:這一排輪到我推,對面那個往後退
      if (on) { x += sway + ph * (e.col ? .25 : .75); P = e.col ? (e.n % 3 === 1 ? { ...POINT, y: -Math.abs(Math.sin(sec * 6 + e.n)) * 3 } : { ...PUSH, lean: 9 + my * 5 }) : my > 0 ? { ...PUSH, lean: 10 + my * 9 } : QB.mix(PUSH, BACK, Math.min(1, -my * 1.6)); left = g > 0; if (sec < T1 && !e.col) P = { ...POINT, lean: 10 + Math.sin(sec * 9 + e.n) * 3 }; }
      else if (u >= 1) { x += g * 7 * v; mv = v > 0 && v < 1; left = v > .02 ? g < 0 : g > 0; P = mv ? null : GLARE; }
      if (mv) P = { ...QB.POSE.run, y: -3 - Math.abs(Math.sin(t / 60 + e.n)) * 5, ...(u < 1 ? {} : { fx: null }) }; if (!P) P = GLARE;
      f = sec > T2 + .6 ? (e.n % 3 ? "focus" : "angry") : !e.n && e.i !== q.sd && sec < 1 ? "nervous" : ["angry", "angry", "fire", "angry", "focus"][(e.n + e.i) % 5]; const w = wide(x, y);
      list.push([y, () => by(who(e.card, e.i, { P, face: f, hat: e.helmet ? "helmet" : e.gear ? "catcher" : "cap", flip: left, noShadow: false }), w.x, w.y, w.s)]); if (on) fx.push(() => steam(w.x, w.y, w.s, t, e.n + e.i * .5));
      if (on && !e.col && e.i && sec > T1) { const a = (Math.abs(ph) - .5) * 4, z = wide(x - g * 2.6, y); if (a > 0) fx.push(() => { spark(z.x, z.y - 34 * w.s, (13 + 5 * ((e.row + Math.floor(t / 90)) % 3)) * w.s * 1.9, Math.min(1, a)); }); }
    });
    [[0, 6.4, 0], [0, 33, 1]].forEach(([x, y, k]) => { const u = clamp((sec - .8 - k * .4) / 2, 0, 1), a = k ? [26, 14] : [0, -3], w = wide(a[0] + (x - a[0]) * ease(u) + sway * .5, a[1] + (y - a[1]) * ease(u)); list.push([y, () => by({ team: "ump", hat: "cap", face: sec > T2 ? "calm" : "nervous", P: u < 1 ? { ...QB.POSE.run, fx: null } : { ...STOP, y: -Math.abs(Math.sin(sec * 7 + k)) * 3 * (sec < T2 + .6 ? 1 : 0) } }, w.x, w.y, w.s)]); });   // 主審、壘審在中間把人隔開
    if (sec > T1 - .5 && sec < T2 + .4) for (let i = 0; i < 9; i++) { const u = (sec * .9 + i * .37) % 1, w = wide(((i * 53) % 23 - 11) * 1.15, 8.5 + (i * 7) % 5 + (i % 3) * 7); list.push([99, () => puff(w.x + (i % 2 ? 1 : -1) * u * 16, w.y - u * 12, 4 + u * 7, .75 * (1 - u))]); }   // 腳下揚起的塵土
    list.sort((a, b) => b[0] - a[0]).forEach(l => l[1]()); fx.forEach(f => f()); c.restore();
    const say = (a, z, s, b, col, y = 104) => { const k = clamp((sec - a) / .15, 0, 1), o = clamp((z - sec) / .2, 0, 1); if (k <= 0 || o <= 0) return; c.globalAlpha = o; text(s, W / 2, y, 66 + (1 - k) * 34, col); if (b) text(b, W / 2, 162, 30, "#fff"); c.globalAlpha = 1; };
    say(.5, 3.4, "板凳清空！", "連續三位被觸身球，雙方球員衝進場內", "#ffd84d"); say(4.1, 6.6, "推擠！", "", "#ff7a5c", 488); say(T2 + .2, 11.1, "主審把雙方拉開", "警告兩隊，比賽繼續", "#fff");
  }
  // ABS 挑戰的畫面:拍帽子 → 正常速度重播 → 慢動作重播、定格 → 放大看有沒有壓到線 → 宣布結果
  const TAP = { hip: [0, -16], feet: [[-13, 0], [13, 0]], hands: [[-24, -18], [33, -88]], bend: [4, 24], z: [1, 0] }, CALL = { ball: ["壞球", "#8fe3a0"], strike: ["好球", "#ffd84d"], out: ["出局", "#ffd84d"], safe: ["安全", "#8fe3a0"] };
  function absScene(t) {
    const q = S.cur, a = q.abs, d = t - q.t0, bat = a.sd === q.sd, bar = (y, h) => { c.fillStyle = "rgba(24,20,38,.88)"; c.fillRect(0, y, W, h); };
    const rep = u => { const f = S.cur; S.cur = { ...q, rep: 1, going: null, lead: null, bunt: false, st: u < 0 ? "wind" : u < q.fly ? "fly" : "wait", t0: t - (u < 0 ? 850 + u : u) }; drawNear(t); S.cur = f; };
    if (d < a.t1) {                                                  // 拍帽子
      if (a.tag) bagScene(q, 1500, true); else rep(q.fly + 1); c.fillStyle = "rgba(24,20,38," + .72 * Math.min(1, d / 250) + ")"; c.fillRect(0, 0, W, H); const k = ease(clamp(d / 300, 0, 1)), up = ease(clamp((d - 320) / 260, 0, 1)), tap = d > 580 && d < 1420 ? Math.abs(Math.sin((d - 580) / 280 * Math.PI)) * 9 : 0, col = QB.TEAM[kit(a.sd)].main;
      c.save(); c.globalAlpha = k; c.beginPath(); c.moveTo(0, 150); c.lineTo(W, 110); c.lineTo(W, 440); c.lineTo(0, 480); c.closePath(); c.fillStyle = col; c.fill(); c.strokeStyle = INK; c.lineWidth = 6; c.stroke(); c.restore();
      const P = QB.mix({ ...TAP, hands: [TAP.hands[0], [30, -30]], bend: [4, 6] }, { ...TAP, hands: [TAP.hands[0], [33 + tap, -88 - tap * .6]] }, up), w0 = a.tag ? (bat ? M.sides[q.sd].bats[q.cs.w] : q.cs.f) : bat ? q.bc : q.pc, fist = g => { const [hx, hy] = P.hands[1]; g.beginPath(); g.arc(hx, hy, 6.4, 0, 7); g.fillStyle = QB.SKIN[QC.P(w0).look.skin || 0]; g.fill(); g.strokeStyle = INK; g.lineWidth = 2.6; g.stroke(); };   /* 手臂在頭後面,拳頭在帽子前面 */ c.save(); c.beginPath(); c.rect(0, 0, W, 474); c.clip(); by(who(w0, a.sd, { P, over: fist, hat: bat ? "helmet" : "cap", face: "focus", noShadow: true }), W * .27 - (1 - k) * 300, 560, 4.1); c.restore();
      if (tap > 6) { c.strokeStyle = "#ffd84d"; c.lineWidth = 6; c.lineCap = "round"; const x = W * .27 + 168, y = 158; c.beginPath(); [-.9, -.35, .2].forEach(g => { c.moveTo(x + Math.cos(g) * 14, y + Math.sin(g) * 14); c.lineTo(x + Math.cos(g) * 36, y + Math.sin(g) * 36); }); c.stroke(); }
      const j = clamp((d - 520) / 160, 0, 1); if (j > 0) { c.globalAlpha = j; text(a.tag ? (bat ? "跑者拍頭盔了！" : QC.POSN[q.cs.pos] + "手拍帽子了！") : bat ? "打者拍頭盔了！" : "投手拍帽子了！", W * .66, 238 + (1 - j) * 14, 50, "#fff"); c.globalAlpha = 1; } const v = clamp((d - 950) / 160, 0, 1); if (v > 0) { c.globalAlpha = v; text((bat ? "打擊" : "守備") + "方要挑戰！", W * .66, 312 + (1 - v) * 14, 58, "#ffd84d"); text((a.tag ? "ABS 重播判定・原本判" : "ABS 自動好球帶・原本判") + CALL[a.was][0], W * .66, 374, 26, "#fff"); c.globalAlpha = 1; } return;
    }
    if (a.tag) return tagScene(q, a, d);
    const k = ease(clamp((d - a.t3) / 800, 0, 1)), slow = d >= a.t2, [x, y] = zone(q.pt.x, q.pt.y), ex = W / 2 + clamp(q.pt.x, -1, 1) * ZX, ey = ZCY + clamp(q.pt.y, -1, 1) * ZY, hit = a.z <= 0;
    if (k <= 0) rep(slow ? (d - a.t2) * SLOW - 450 : d - a.t1 - 450);
    else {                                                           // 放大:用向量重畫好球帶和球,邊線外緣就是判定的線,球的外緣就是球的大小
      const deep = a.z < -QC.BALL, z = deep ? 2.6 : clamp(9 / Math.max(.1, Math.abs(a.z)), 5, 18), s = 1 + (z - 1) * k, fx = W / 2 + ((x + ex) / 2 - W / 2) * k, fy = H / 2 + ((y + ey) / 2 - H / 2) * k; c.save(); c.translate(W / 2, H / 2 + 62 * k); c.scale(s, s); c.translate(-fx, -fy); if (k < 1) rep(q.fly + 1); c.restore();
      c.fillStyle = "rgba(20,26,54," + k + ")"; c.fillRect(0, 0, W, H); c.save(); c.globalAlpha = k; c.translate(W / 2, H / 2 + 62 * k); c.scale(s, s); c.translate(-fx, -fy);
      const X = W / 2 - ZX, Y = ZCY - ZY, lw = Math.min(1.6, 20 / z), rim = Math.min(2, 20 / z), far = Math.hypot(x - ex, y - ey), nud = deep || !far ? 0 : (Math.max(.1 / QC.CM, Math.abs(a.z)) * (hit ? -1 : 1) - a.z) / far, bx = x + (x - ex) * nud, by2 = y + (y - ey) * nud; c.fillStyle = "rgba(120,190,255,.16)"; c.fillRect(X, Y, ZX * 2, ZY * 2); c.strokeStyle = "#fff"; c.lineWidth = lw; c.strokeRect(X + lw / 2, Y + lw / 2, ZX * 2 - lw, ZY * 2 - lw); c.lineWidth = .7; c.setLineDash([4, 4]); c.strokeStyle = "rgba(255,255,255,.55)"; c.beginPath(); [1, 2].forEach(i => { c.moveTo(X + ZX * 2 / 3 * i, Y); c.lineTo(X + ZX * 2 / 3 * i, Y + ZY * 2); c.moveTo(X, Y + ZY * 2 / 3 * i); c.lineTo(X + ZX * 2, Y + ZY * 2 / 3 * i); }); c.stroke(); c.setLineDash([]);
      // 線越放越細,縫隙不到 0.1 公分也照字幕的 0.1 公分畫;縫隙上不畫任何東西,球緣和邊框才看得清楚
      QB.ball(c, bx, by2, QC.BALL - rim); c.strokeStyle = "#fff"; c.lineWidth = rim; c.beginPath(); c.arc(bx, by2, QC.BALL - rim / 2, 0, 7); c.stroke(); const p = d > a.t3 + 800 ? .55 + .3 * Math.sin(t / 130) : 0;
      if (p && hit) { c.save(); c.beginPath(); c.arc(bx, by2, QC.BALL, 0, 7); c.clip(); c.fillStyle = "rgba(255,200,40," + p + ")"; c.fillRect(X, Y, ZX * 2, ZY * 2); c.restore(); }
      c.restore(); if (p) { const cm = Math.max(.1, Math.abs(a.z) * QC.CM).toFixed(1); text(hit ? (deep ? "整顆球都在好球帶裡" : "有壓到邊框，壓到 " + cm + " 公分") : "沒有碰到邊框，差 " + cm + " 公分", W / 2, 466, 32, hit ? "#ffd84d" : "#ff9a88"); }
      const m = deep ? clamp((d - a.t3 - 1200) / 180, 0, 1) : 0; if (m) {   // 整顆球都在裡面還要挑戰:主審在旁邊小聲嘀咕
        const mx = W - (QM.inset || [0, 0])[1] - 112, my = 392; c.save(); c.globalAlpha = m; c.translate(mx, my + (1 - m) * 12); c.save(); c.rotate(.13 + Math.sin(d / 420) * .02); QB.face(c, 0, 0, 1.25, { team: "ump", hat: "cap", face: "calm", brow: 0 }); c.restore();
        c.beginPath(); c.roundRect(-78, -118, 156, 46, 16); c.moveTo(-9, -73); c.lineTo(2, -58); c.lineTo(11, -73); c.fillStyle = "#fff"; c.strokeStyle = INK; c.lineWidth = 5; c.stroke(); c.fill(); text("主審：？？", 0, -94, 24, INK, INK, 0); c.restore(); }
    }
    bar(H - 44, 44); text("原本判" + CALL[a.was][0] + "・" + QC.PIT[q.pt.type].n + " " + q.pt.km + " km/h", W / 2, H - 21, 20, "#fff", INK, 0);
    if (!a.done) { const s = k > 0 ? "放大" : slow ? "慢動作重播" : "重播"; c.fillStyle = "#e0322b"; c.beginPath(); c.roundRect(W / 2 - 92, 14, 184, 40, 20); c.fill(); if (Math.floor(d / 400) % 2 || k > 0) { c.fillStyle = "#fff"; c.beginPath(); c.arc(W / 2 - 68, 34, 6, 0, 7); c.fill(); } text(s, W / 2 + 10, 35, 21, "#fff", INK, 0); return; }
    const j = clamp((d - a.tv) / 150, 0, 1), end = a.last ? (a.ev.k === "ball" ? "四壞球保送" : a.r.d3 > 0 && !a.ok ? "不死三振" : "三振") : "球數 " + a.b + " 壞 " + a.s + " 好";
    text(a.ok ? "改判！" : "維持原判", W / 2, 112, 78 + (1 - j) * 34, a.ok ? "#ffd84d" : "#fff"); if (a.ok) { text(CALL[a.was][0] + " → " + CALL[a.ev.k][0] + "，" + end, W / 2, 186, 38, CALL[a.ev.k][1]); } else text(CALL[a.was][0] + "，" + end + "・挑戰剩 " + M.sides[a.sd].abs + " 次", W / 2, 186, 34, CALL[a.was][1]);
  }
  function hud() {
    if (S.bp) return;
    const q = S.cur, bar = (x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
    const V = q.cs && q.st === "res" && now() - q.t0 < cutAt(q.cs) + CST.tell ? q.cs.v : M, [IL, IR] = QM.inset || [0, 0]; c.save(); c.translate(IL, 0);   // 兩端留給手機的圓角和瀏海
    bar(12, 10, 326, 46, 13, INK); [0, 1].forEach(i => { const s = M.sides[i], T = QB.TEAM[kit(i)], x = 20 + i * 82; bar(x, 17, 76, 32, 8, T.main); QB.logo(c, x + 18, 33, 1.1, T.ch); text(String(s.score), x + 54, 34, 23, T.ink || "#fff", INK, 0); });
    text(V.inn + " 局" + (V.half ? "下" : "上"), 214, 33, 16, "#fff", INK, 0); [["#8fe3a0", V.b, 3], ["#ffd84d", V.s, 2], ["#ff7a5c", V.o, 2]].forEach(([k, n, z], r) => { for (let i = 0; i < z; i++) { c.fillStyle = i < n ? k : "#5a5063"; c.beginPath(); c.arc(252 + i * 13, 21 + r * 12, 4.4, 0, 7); c.fill(); } });
    [[0, 322, 37], [1, 309, 24], [2, 296, 37]].forEach(([i, x, y]) => poly([[x, y - 8], [x + 8, y], [x, y + 8], [x - 8, y]], V.bases[i] != null ? "#ffd84d" : "#5a5063")); c.restore();
    if (M.wx) { const v = QC.windV(M), x = IL + 346, k = Math.min(1, v / 6); bar(x, 14, M.wx.r ? 126 : 92, 34, 17, "rgba(43,34,48,.86)"); if (v < .5) text("無風", x + 46, 32, 16, "#fff", INK, 0); else { text("風", x + 19, 32, 16, "#fff", INK, 0); text(v.toFixed(0), x + 74, 32, 18, v >= 3 ? "#ffd84d" : "#fff", INK, 0); } if (M.wx.r) text("雨", x + 106, 32, 16, "#9fd3ff", INK, 0);
      if (v >= .5) { c.save(); c.translate(x + 48, 31); c.rotate(Math.atan2(M.wx.w[0], M.wx.w[1])); c.strokeStyle = "#8fe3a0"; c.lineWidth = 3.4; c.lineCap = c.lineJoin = "round"; c.beginPath(); c.moveTo(0, 5 + 5 * k); c.lineTo(0, -5 - 5 * k); c.moveTo(-5.5, .5 - 5 * k); c.lineTo(0, -5 - 5 * k); c.lineTo(5.5, .5 - 5 * k); c.stroke(); c.restore(); } }   // 風向:箭頭往上是順風吹向外野,數字是每秒幾公尺
    if (S.co && !["intro", "over", "change"].includes(q.st)) { const my = act(), s = my ? (meBat() ? "輪到你打擊" : "輪到你投球") : S.co.name + (meBat() ? " 打擊中" : " 投球中"); c.font = `900 18px ${FONT}`; const z = c.measureText(s).width + 28; const px = Math.max(W / 2 + 45, IL + 350 + z / 2); bar(px - z / 2, 15, z, 34, 17, my ? "#ffd84d" : "rgba(43,34,48,.86)"); text(s, px, 33, 18, my ? INK : "#fff", INK, 0); }
    if (QC.fansOn(M) && !S.gone && !q.r && ["ready", "wait", "wind", "fly"].includes(q.st)) { c.font = `900 17px ${FONT}`; const s = "百萬球迷：第一個打席加成中", z = c.measureText(s).width + 28; bar(W / 2 - z / 2, S.co ? 56 : 62, z, 32, 16, "#ff8a1f"); text(s, W / 2, S.co ? 73 : 79, 17, INK, INK, 0); }
    if (S.gone && now() - S.goneAt < 5000) { c.font = `900 18px ${FONT}`; const s = S.gone + " 離線了，剩下由你打完", z = c.measureText(s).width + 28; bar(W / 2 - z / 2, 64, z, 34, 17, "#c9483a"); text(s, W / 2, 82, 18, "#fff", INK, 0); }
    if (["intro", "over", "change", "wide", "abs", "brawl"].includes(q.st) || q.r) return;   // 俯視角收起資料卡,才看得到外野手接球
    const card = (x, y, cd, sd, pit) => { const p = QC.P(cd), o = pit ? QC.pitStat(M) : QC.batStat(M), T = QB.TEAM[kit(sd)]; const hh = pit ? 86 : 58, base = pit && QC.effOf(M.sides[sd], cd); bar(x, y, 256, hh, 12, "rgba(43,34,48,.86)"); bar(x, y, 8, hh, 4, T.main); text(nameOf(p, sd), x + 18, y + 18, 18, "#fff", INK, 0, "left"); text((pit ? (M.sides[sd].pit === "sp" ? "先發" : "後援") + (QC.pitL(M) ? " 左投" : " 右投") : (M.sides[sd].idx + 1) + " 棒" + (QC.batL(M) ? " 左打" : " 右打")) + " 狀態" + QC.COND[cd.c].n, x + 247, y + 18, 15, cd.c === 2 ? "#8fe3a0" : cd.c ? "#fff" : "#ff9a88", INK, 0, "right");
      (pit ? [["球速", o.vel, base.vel], ["準確", o.ctl, base.ctl]] : [["力量", o.pow], ["技巧", o.con], ["跑速", o.spd]]).forEach(([n, v, b], i) => { const dn = pit && o.tired > .02 && Math.round(v) < Math.round(b); text(n + " " + Math.round(v) + (dn ? " ▼" : ""), x + 18 + i * (pit ? 118 : 78), y + 42, 15.5, dn ? "#ff9a88" : "#ffe9b0", INK, 0, "left"); });
      if (pit) { const e = M.sides[sd].en / 100; text("體力", x + 18, y + 67, 15.5, "#ffe9b0", INK, 0, "left"); bar(x + 56, y + 61, 112, 12, 6, "#5a5063"); if (e > .01) bar(x + 56, y + 61, Math.max(12, 112 * e), 12, 6, e > .5 ? "#8fe3a0" : e > .28 ? "#ffd84d" : "#ff7a5c"); text(M.sides[sd].pn + " 球", x + 247, y + 67, 15.5, "#fff", INK, 0, "right"); } };
    card(W - IR - 268, 62, QC.pitcher(M), 1 - M.half, true); card(IL + 12, 62, QC.batter(M), M.half, false);
    if (!meBat() && !S.bp) { const z = QC.threat(M), l = [z.big && "強打者", z.mid && "中心棒次"].filter(Boolean); if (l.length) { const s = "注意！" + l.join("・") + (z.open && z.weak ? "，可考慮故意四壞" : ""); c.font = `900 16px ${FONT}`; const w = c.measureText(s).width + 26; bar(IL + 12, 126, w, 30, 15, "#e0322b"); text(s, IL + 12 + w / 2, 141, 16, "#fff", INK, 0); } }   // 投球時提醒:危險的打者
  }
  function paint() {
    const t = now(), q = S.cur, d = t - q.t0; c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); c.globalAlpha = 1;
    const w = q.st === "wide" || (q.st === "res" && q.play && !S.bp); if (q.st === "abs") absScene(t); else if (q.st === "brawl") brawlScene(t); else if (w) drawWide(t); else if (q.cs && q.st === "res" && d >= cutAt(q.cs)) bagScene(q, d - cutAt(q.cs)); else drawNear(t); if (S.rain && q.st !== "abs" && q.st !== "brawl") rainFall(t, w); hud();
    if (q.st === "brawl") { /* 自己的畫面 */ } else if (q.cut && q.st === "res" && d >= (q.cut.at || 0) && (!q.cut.len || d < q.cut.at + q.cut.len)) drawCut(q, d - (q.cut.at || 0));
    else if (q.cs && q.st === "res" && d >= cutAt(q.cs)) { /* 結果寫在特寫裡 */ }
    else if (q.res && (q.st === "res" || q.st === "ready")) { const k = Math.min(1, d / 130), y = w || S.bp ? 150 : 112, z = w ? 88 : S.bp ? 50 : 62; text(q.res.a, W / 2, y, z + (1 - k) * 30, q.res.c); if (q.res.b) text(q.res.b, W / 2, y + z * .92, w ? 56 : 34, "#fff"); }
    if (q.st === "intro") { c.fillStyle = "rgba(43,34,48,.55)"; c.fillRect(0, 0, W, H); [0, 1].forEach(i => { const s = M.sides[i], x = W * (i ? .74 : .26) + (i ? 1 : -1) * Math.max(0, 1 - d / 350) * 400, l = [...s.bats].sort((a, b) => QC.power(b) - QC.power(a)); by(who(l[1], i, { pose: "stand", face: "focus", flip: !!i }), x - 74, 372, 1.7); by(who(l[2], i, { pose: "stand", face: "smirk" }), x + 74, 372, 1.7); by(who(l[0], i, { pose: "cheer", face: "fire" }), x, 400, 2.3); text(s.name, x, 446, 28, "#fff"); text(i ? "後攻" : "先攻", x, 484, 18, "#ffd84d"); const b = s.all.filter(q => q.b); if (b.length) text("安靜：" + b.map(q => QC.P(q).tag).join("、") + " 最佳狀態", x, 516, 17, "#ffb65c"); }); text("VS", W / 2, 270, 76, "#ffd84d"); if (S.title) text(S.title, W / 2, 104, 24, "#fff"); }
    if (q.st === "change") { c.fillStyle = "rgba(43,34,48,.6)"; c.fillRect(0, 170, W, 190); text(M.inn + " 局" + (M.half ? "下" : "上") + " " + (meBat() ? "換你打擊" : "換你投球"), W / 2, 238, 46, "#ffd84d"); text(M.sides[0].name + " " + M.sides[0].score + " : " + M.sides[1].score + " " + M.sides[1].name, W / 2, 306, 28, "#fff"); }
    if (q.st === "over") { c.fillStyle = "rgba(43,34,48,.6)"; c.fillRect(0, 0, W, H); if (S.bp) { text(`${S.bp.hr} 支全壘打！`, W / 2, H / 2, 80, "#ffd84d"); return; } const a = M.sides[S.me].score, b = M.sides[1 - S.me].score; text(a > b ? "勝利！" : a < b ? "輸了…" : "平手", W / 2, H / 2, 90, a > b ? "#ffd84d" : "#fff"); }
    if (S.pause) { c.fillStyle = "rgba(43,34,48,.55)"; c.fillRect(0, 0, W, H); text("暫停中", W / 2, H / 2, 54, "#fff"); }
  }

  // ---------- 操作 ----------
  const btn = (t, cls, f) => { const b = document.createElement("button"); b.type = "button"; b.className = cls; b.textContent = t; b.addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); f(e); }); b.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); e.stopPropagation(); f(e); } }); return b; };
  // 按住方向鍵會平順地移動(glide),不靠鍵盤的重複輸入
  const held = new Set(), ARROW = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const autoBall = () => { if (!act() || meBat()) return; S.auto = !S.auto; if (S.auto && S.cur.st === "ready") { autoAim(); S.cur.mt = now() - 700; } snd("tap"); ui(); };
  const KEYS = { Space: () => meBat() ? swing(0) : doPitch(), KeyF: () => meBat() ? swing(1) : autoBall(), KeyD: () => meBat() ? bunt() : drawIn(), KeyS: () => steal(), KeyC: () => { if (meBat()) squeeze(); }, KeyA: () => doOut(), KeyX: () => askSub(), KeyR: () => challenge(S.me), KeyQ: () => doPick(0), KeyW: () => doPick(1), KeyE: () => doPick(2), KeyZ: () => ibb() };
  function pickType(i) {                                              // 數字鍵選球種;打擊練習是選電腦投什麼(1 是隨機)
    if (S.bp) { const k = ["RND", ...Object.keys(QC.PIT)][i]; if (k && !S.bp.dy) bpSet({ type: k }); return; } const k = QC.P(QC.pitcher(M)).types[i]; if (!k || !act() || meBat() || S.cur.st !== "ready") return; S.type = k; S.cur.mt = now(); snd("tap"); ui();
  }
  const cap = (b, k) => { b.setAttribute("data-k", k); b.setAttribute("aria-keyshortcuts", k === "空白鍵" ? "Space" : k); return b; };   // 按鈕角落標出是哪個鍵(有滑鼠或按過鍵盤才顯示)
  function buildUi(box) {
    const u = S.u = {}; u.hit = btn("巧打", "mb mb-hit", () => swing(0)); u.pow = btn("強打", "mb mb-pow", () => swing(1)); u.bunt = btn("短打", "mb mb-bt", bunt); u.steal = btn("盜壘", "mb mb-st", steal); u.sqz = btn("強迫取分", "mb mb-in", squeeze);
    u.thr = btn("投球", "mb mb-hit", doPitch); u.sub = btn("換投手", "mb mb-st", askSub); u.arms = document.createElement("div"); u.arms.className = "marms"; u.arms.hidden = true; u.arms.setAttribute("role", "group"); u.arms.setAttribute("aria-label", "換投手"); u.abs = btn("", "mb mb-abs", () => challenge(S.me)); u.auto = btn("自動", "mb mb-st mb-au", autoBall); u.inf = btn("守備站位", "mb mb-in", drawIn); u.pick = document.createElement("div"); u.pick.className = "mpick"; u.types = document.createElement("div"); u.types.className = "mtypes"; u.tip = document.createElement("div"); u.tip.className = "mtip";
    // 左邊的圓形方向控制:在上面滑動,打擊時移動準心、投球時移動落點
    u.pad = document.createElement("div"); u.pad.className = "mpad"; u.pad.setAttribute("aria-hidden", "true"); u.pad.innerHTML = '<svg viewBox="0 0 168 168"><path d="M84 13l13 17H71zM84 155l13-17H71zM13 84l17-13v26zM155 84l-17-13v26z"/></svg>'; u.knob = document.createElement("i"); u.pad.append(u.knob);
    [["hit", "空白鍵"], ["pow", "F"], ["bunt", "D"], ["steal", "S"], ["sqz", "C"], ["thr", "空白鍵"], ["auto", "F"], ["inf", "D"], ["sub", "X"], ["abs", "R"]].forEach(([k, t]) => cap(u[k], t));
    box.append(u.pad, u.hit, u.pow, u.bunt, u.steal, u.sqz, u.thr, u.sub, u.abs, u.auto, u.inf, u.types, u.pick, u.tip, u.arms); if (S.bp) bpUi(box);
  }
  function ui() {
    if (S.bp) bpShow();
    S.box.classList.toggle("kb", !!S.kb); const u = S.u, q = S.cur, plan = QC.stealPlan(M), live = !!S.bp || ["ready", "wind", "fly", "wait"].includes(q.st) && act(), bat = live && meBat(), pit = live && !meBat(); u.hit.hidden = u.pow.hidden = !bat; u.pad.hidden = !(bat || (pit && q.st === "ready")); u.bunt.hidden = !(bat && q.st !== "wait") || !!(S.bp && S.bp.dy); u.bunt.classList.toggle("on", !!q.bunt); u.bunt.textContent = q.bunt ? "短打 ✓" : "短打"; u.steal.hidden = !(bat && q.st === "ready" && !!plan); const run = !!q.want && !q.sq, ds = !!plan && plan.k === "ds"; u.steal.classList.toggle("on", run); u.steal.classList.toggle("long", run && ds); u.steal.textContent = run ? (ds ? "雙盜壘 ✓" : "盜壘 ✓") : "盜壘"; u.steal.setAttribute("aria-pressed", run); u.sqz.hidden = !(bat && q.st === "ready" && !S.bp && QC.squeezePlan(M)); u.sqz.classList.toggle("on", !!q.sq); u.sqz.textContent = q.sq ? "強迫取分 ✓" : "強迫取分"; u.sqz.setAttribute("aria-pressed", !!q.sq);
    const ab = act() && canAbs(S.me); u.abs.hidden = !ab; if (ab) u.abs.innerHTML = "ABS 挑戰<small>剩 " + M.sides[S.me].abs + " 次</small>";
    const low = pit && M.sides[S.me].en < 30, far = farLead(q); u.thr.hidden = u.types.hidden = !(pit && q.st === "ready"); u.auto.hidden = !pit; const sd = QC.stand(M); u.inf.hidden = !(pit && q.st === "ready" && !S.bp); u.inf.classList.toggle("on", !!sd); u.inf.textContent = sd ? QC.STN[sd] + " ✓" : "守備站位"; u.inf.setAttribute("aria-label", "守備站位：" + QC.STN[sd] + "，按一下換下一種"); u.auto.classList.toggle("on", !!S.auto); u.auto.textContent = S.auto ? "自動 ✓" : "自動"; u.auto.setAttribute("aria-pressed", !!S.auto); u.sub.hidden = !(pit && q.st === "ready" && M.sides[S.me].pit === "sp"); u.sub.classList.toggle("warn", low); if (!canSub()) S.ask = false; if (S.ask && u.arms.hidden) armList(); u.arms.hidden = !S.ask; u.sub.classList.toggle("on", !!S.ask); if (!u.types.hidden) u.types.replaceChildren(...QC.P(QC.pitcher(M)).types.map((k, i) => { const b = cap(btn(QC.PIT[k].n, "mt" + (S.type === k ? " on" : ""), () => pickType(i)), String(i + 1)); b.setAttribute("aria-pressed", S.type === k); return b; }));
    const pks = S.pk && S.pk.n < MAXPICK ? [0, 1, 2].filter(i => M.bases[i] != null) : [], ot = QC.canOut(M); const ib = !!q.ibk && now() - q.ibk <= 2500, tz = pit ? QC.threat(M) : {}; u.pick.hidden = !(pit && q.st === "ready" && !S.bp); u.pick.classList.toggle("pk2", pks.length + (ot ? 1 : 0) + 1 > 3); if (!u.pick.hidden) { u.pick.replaceChildren(...(ot ? [cap(btn("外吊球", "mt out" + (far && q.lead.includes(0) ? " warn" : ""), doOut), "A")] : []), ...pks.map(i => cap(btn("牽制" + "一二三"[i] + "壘", "mt" + (far && q.lead === i ? " warn" : ""), () => doPick(i)), "QWE"[i])), cap(btn(ib ? "確定保送？" : "故意四壞", "mt" + (ib || tz.open && tz.weak && (tz.big || tz.mid) ? " warn" : ""), ibb), "Z")); }
    u.tip.textContent = !act() && ["ready", "wind", "fly", "wait"].includes(q.st) ? "換隊友" + (meBat() ? "打擊" : "投球") + "，下一個人次輪到你" : pit && ib ? "再按一次「確定保送」，打者直接上一壘" : pit && q.st === "ready" && !S.bp && (tz.big || tz.mid) ? (tz.big ? "強打者" : "中心棒次") + "上場：" + (tz.open && tz.weak ? "一壘空著、下一棒比較弱，可以考慮故意四壞" : "力量 " + Math.round(QC.batStat(M).pow) + "，球別投在正中間，多用邊角和變化球") : bat && q.sq ? "強迫取分：跑者會直接衝本壘，準心一定要對到球" + (QC.drawnIn(M) ? "。對手趨前防守，比較容易在本壘被抓" : "。沒碰到，三壘跑者幾乎會出局") : bat && run && ds && q.st === "ready" ? "雙盜壘：球一投出，一、二壘跑者一起跑" : bat && q.bunt ? "短打：準心對著球就好，不用按。再按一次收回" : bat && q.st === "ready" && QC.drawnIn(M) ? "對手內野趨前防守：強迫取分比較難，強勁的滾地球比較容易穿過去" : bat && q.st === "ready" && QC.stand(M) === 2 ? "對手擺雙殺站位：往一二壘、三游之間打，比較容易穿過去" : bat && q.st === "ready" && QC.stand(M) === 3 ? "對手外野退後：不容易打長打，但前面空間變大" : bat ? (S.net && q.st === "ready" ? "等對手投球" : S.kb ? "用滑鼠或方向鍵瞄準，空白鍵巧打，F 強打" : S.mouse ? "移動滑鼠瞄準，左鍵巧打、右鍵強打" : "滑動左邊圓盤移動準心，球到時按巧打或強打") : pit && q.st === "ready" ? (far && !u.pick.hidden ? "跑者離壘較遠，可能要盜壘。" + (QC.canOut(M) ? "外吊球能幫捕手抓人，但會多一個壞球" : "牽制比較有機會，但不一定抓得到") : low ? (M.sides[S.me].pit === "sp" ? "投手累了，球速和控球都在掉，可以換投手，自己選換誰" : "投手累了，球速和控球都在掉") : sd ? QC.STN[sd] + "：" + ["", "傳本壘比較快，但滾地球比較容易穿過去", "雙殺比較容易，但兩側的洞變大", "比較不會被打長打，但前面容易掉安打"][sd] : QC.canIn(M) && q.bunt ? "打者擺短打，小心強迫取分！可以按「守備站位」換成趨前防守" : S.auto ? "自動投球中，再按一次「自動」就停止" : S.kb ? "數字鍵選球種，用滑鼠或方向鍵選落點，按空白鍵投球" : "選球種，滑動左邊圓盤選落點，再按投球") : "";
  }
  function swing(big) { const q = S.cur; if (!S || !act() || !meBat() || q.st !== "fly" || q.sw) return; if (q.bunt) { q.bunt = false; ui(); } q.sw = { ez: ez(), cx: S.cx, cy: S.cy, bx: q.pt.x, by: q.pt.y, big: !!big, dt: now() + SWING - (q.t0 + q.fly), dy: S.bp && S.bp.dy ? 1 : 0 }; }
  function doPitch() { const q = S.cur; if (!act() || meBat() || q.st !== "ready") return; const pt = QC.makePitch(M, S.type, S.ax, S.ay, R); if (S.net) tx({ t: "p", p: pt }); throwPitch(pt); }
  function doOut() { const q = S.cur; if (!act() || meBat() || q.st !== "ready" || !QC.canOut(M)) return; const pt = QC.pitchOut(M, R); if (S.net) tx({ t: "p", p: pt }); throwPitch(pt); }
  function bind() {
    const pos = e => QM.xy ? QM.xy(e) : [e.offsetX, e.offsetY];        // 手指在舞台上的位置(畫面轉 90 度時也對)
    let drag = null; const lim = 1.55, move = (dx, dy) => { S.cur.mt = now(); const k = meBat() ? ["cx", "cy"] : ["ax", "ay"]; S[k[0]] = clamp(S[k[0]] + dx / ZX, -lim, lim); S[k[1]] = clamp(S[k[1]] + dy / ZY, -lim, lim); }, abs = e => { const [ox, oy] = pos(e); S.cur.mt = now(); const k = meBat() ? ["cx", "cy"] : ["ax", "ay"]; S[k[0]] = clamp((ox - W / 2) / ZX, -lim, lim); S[k[1]] = clamp((oy - ZCY) / ZY, -lim, lim); };
    // 圓盤中間的鈕跟著手指走,放開彈回中間
    const KN = 46, knob = (x, y) => { const d = Math.hypot(x, y), k = d > KN ? KN / d : 1; S.u.knob.style.transform = `translate(${x * k}px,${y * k}px)`; S.u.pad.classList.toggle("on", !!drag); };
    const slide = e => { const [ox, oy] = pos(e); move((ox - drag[1]) * 1.25, (oy - drag[2]) * 1.25); drag[1] = ox; drag[2] = oy; knob(ox - drag[3], oy - drag[4]); }, grab = (el, e) => { const [ox, oy] = pos(e); drag = [e.pointerId, ox, oy, ox, oy]; try { el.setPointerCapture(e.pointerId); } catch (_) {} };
    const inZone = e => { const [ox, oy] = pos(e); return Math.abs(ox - W / 2) <= ZX * lim && Math.abs(oy - ZCY) <= ZY * lim; }, free = e => { if (S.padm && inZone(e)) S.padm = false; return !S.padm; };   // 滑鼠用過圓盤後,移回好球帶附近才改成跟著滑鼠走
    const dn = e => { if (!S) return; if (e.pointerType === "mouse") { if (meBat()) { if (free(e)) abs(e); swing(e.button === 2); } else if (e.button === 0) { abs(e); try { cv.setPointerCapture(e.pointerId); } catch (_) {} } return; } e.preventDefault(); grab(cv, e); knob(0, 0); const [ox, oy] = pos(e); if (!meBat() && Math.abs(ox - W / 2) < ZX * 2 && Math.abs(oy - ZCY) < ZY * 1.8) abs(e); };
    const mv = e => { if (!S) return; if (e.pointerType === "mouse") { if (meBat() ? free(e) : e.buttons & 1) abs(e); return; }   /* 投球:點一下就固定落點,按住才會移動,這樣滑鼠才能去按「投球」 */ if (drag && drag[0] === e.pointerId) slide(e); }, up = e => { if (S && drag && drag[0] === e.pointerId) { drag = null; knob(0, 0); } }, ctx = e => e.preventDefault();
    // 電腦鍵盤:左手只用左邊一小區(對照表 KEYS),右手用滑鼠或方向鍵瞄準。看實體位置(e.code),開著注音輸入法也按得到
    const key = e => {
      if (!S || S.pause || e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === "INPUT" || document.querySelector("dialog[open],.modal:not([hidden])")) return; const k = e.code; if (e.target.tagName === "BUTTON" && (k === "Space" || k === "Enter")) return;
      const run = ARROW[k] || KEYS[k] || /^(Digit|Numpad)[1-7]$/.test(k) && (() => pickType(+k.slice(-1) - 1)); if (!run) return; e.preventDefault(); if (e.repeat) return; if (!S.kb) { S.kb = true; ui(); }
      if (S.ask && !ARROW[k]) { const n = /^(Digit|Numpad)[1-9]$/.test(k) ? QC.arms(M, S.me)[+k.slice(-1) - 1] : null; if (k === "KeyX") askSub(); else if (n) sub(n.p); return; }   // 換投名單開著:數字鍵選人,X 收起來
      if (ARROW[k]) { held.add(k); move(ARROW[k][0] * 4, ARROW[k][1] * 4); } else run();
    }, keyUp = e => held.delete(e.code), blur = () => held.clear(); held.clear();
    S.glide = ms => { if (!held.size) return; let x = 0, y = 0; held.forEach(k => { x += ARROW[k][0]; y += ARROW[k][1]; }); if (x || y) { const v = 300 * Math.min(ms, 50) / 1000 / Math.hypot(x, y); move(x * v, y * v); } };
    const pad = S.u.pad; pad.addEventListener("pointerdown", e => { if (!S || e.button) return; e.preventDefault(); e.stopPropagation(); if (e.pointerType === "mouse" && meBat()) S.padm = true; grab(pad, e); knob(0, 0); });
    pad.addEventListener("pointermove", e => { if (S && drag && drag[0] === e.pointerId) slide(e); }); ["pointerup", "pointercancel", "lostpointercapture"].forEach(k => pad.addEventListener(k, up)); pad.addEventListener("contextmenu", ctx);
    const vis = () => { if (S && !S.net && !S.co) pause(document.hidden || S.held); }; cv.addEventListener("pointerdown", dn); cv.addEventListener("pointermove", mv); cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up); cv.addEventListener("contextmenu", ctx); addEventListener("keydown", key); addEventListener("keyup", keyUp); addEventListener("blur", blur); document.addEventListener("visibilitychange", vis);
    S.unbind = () => { cv.removeEventListener("pointerdown", dn); cv.removeEventListener("pointermove", mv); cv.removeEventListener("pointerup", up); cv.removeEventListener("pointercancel", up); cv.removeEventListener("contextmenu", ctx); removeEventListener("keydown", key); removeEventListener("keyup", keyUp); removeEventListener("blur", blur); document.removeEventListener("visibilitychange", vis); };
  }
  function pause(on) { if (!S || S.net || S.co || S.gone) return; if (on && !S.pause) S.pause = now(); else if (!on && S.pause) { S.off = performance.now() - S.pause; S.pause = 0; } }
  function hold(on) { const a = document.activeElement; if (!on && a && a.tagName === "BUTTON") a.blur();   /* 焦點留在「暫停」的話,空白鍵會變成再按一次暫停 */ if (S) { S.held = on; pause(on || document.hidden); } }

  // 技能動畫(qball-demo.js):在另一張畫布畫一格比賽畫面。畫的時候借用上面的變數,畫完馬上還原,所以不影響進行中的比賽。k 是 null:把存起來的球場丟掉
  let vbg = {}; function view(k, o) {
    if (!k) { vbg = {}; return; } const old = [W, cv, c, M, bg, S], ins = QM.inset;
    try {
      W = 960; cv = k; c = k.getContext("2d"); M = o.match; bg = vbg; QM.inset = null; S = { me: M.half, off: 0, pause: 0, cx: o.cx || 0, cy: o.cy || 0, px: 0, py: 0, ax: 0, ay: 0, lg: 2, veil: o.veil, cur: o.cur };
      const z = o.zoom, A = o.aim; c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); c.globalAlpha = 1; c.save(); if (z !== 1) { c.translate(W / 2, ZCY); c.scale(z, z); c.translate(-W / 2 - (o.cur.L ? 1 : -1) * (z - 1) * 75, -ZCY); } (o.wide ? drawWide : drawNear)(o.t);
      if (A) {                                      // 強打的準心:橘色圈。有重砲的,再用虛線畫出原本多大
        const [x, y] = zone(S.cx, S.cy), ring = (r, col, w, f) => { c.beginPath(); c.ellipse(x, y, r * ZX, r * ZY * .86, 0, 0, 7); if (f) { c.fillStyle = f; c.fill(); } c.strokeStyle = INK; c.lineWidth = w + 3; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
        ring(A.on ? A.r1 : A.r0, "#ff7a5c", 3.4, "rgba(255,138,31,.3)"); if (A.on) { c.setLineDash([5, 4]); ring(A.r0, "#fff", 1.6); c.setLineDash([]); } if (o.cur.st === "fly" && o.t - o.cur.t0 > o.cur.fly - 30) QB.ball(c, ...zone(o.cur.pt.x, o.cur.pt.y), 11);
      }
      c.restore(); c.font = `900 30px ${FONT}`; const w = c.measureText(o.chip[0]).width + 44; c.fillStyle = INK; c.beginPath(); c.roundRect(16, 14, w + 8, 56, 28); c.fill(); c.fillStyle = o.chip[1]; c.beginPath(); c.roundRect(20, 18, w, 48, 24); c.fill(); text(o.chip[0], 20 + w / 2, 43, 30, "#fff", INK, 6);
      if (o.res) text(o.res[0], W / 2, o.res[3], 84 + (1 - Math.min(1, o.res[2] / 130)) * 30, o.res[1]);
    } finally { vbg = bg; [W, cv, c, M, bg, S] = old; QM.inset = ins; }
  }

  return { lost, view, start, stop, resize, hold, snd, pace, PACES: PACES.map(p => p[0]), live: () => !!S, kb: () => !!(S && S.kb), W: () => W,
    dbg: { act, song, bpSet, bpClear, bpTime, bpAim, fresh: () => newPitch(), S: () => S, M: () => M, step: (ms, quiet) => { S.off -= ms; step(); if (S && !quiet) paint(); }, swing, bunt, steal, squeeze, drawIn, doPitch, doOut, doPick, sub, challenge, ibb, canAbs, crowd, wide, setCtx(x, w) { c = x; W = w; }, bgNear, bgWide, ballAt, trace } };
})();
