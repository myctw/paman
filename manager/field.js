// 球場畫面:背景是一張固定鏡頭的圖,球員和球照同一個鏡頭的透視畫上去
const W = 1170, H = 1080, CAM = [0, 19, 35], LOOK = [0, 0, -19], F = H / 2 / Math.tan(25 * Math.PI / 180);
const fw = (() => { const d = LOOK.map((v, i) => v - CAM[i]), n = Math.hypot(...d); return d.map(v => v / n); })(), up = [0, -fw[2], fw[1]].map(v => v * 1);
export function proj(x, y, z) { const dx = x - CAM[0], dy = y - CAM[1], dz = z - CAM[2], dep = dy * fw[1] + dz * fw[2], u = dy * up[1] + dz * up[2]; return [W / 2 + F * dx / dep, H / 2 - F * u / dep, F / dep]; }
export const BASE = [[0, 0], [19.4, -19.4], [0, -38.8], [-19.4, -19.4], [0, 0]];
export const SPOT = { 1: [0, -18.4], 2: [0, 2], 3: [17, -25], 4: [9.5, -37], 5: [-17, -25], 6: [-9.5, -37], 7: [-33, -74], 8: [0, -88], 9: [33, -74] };
const S = 1.55, mix = (a, b, t) => typeof a === "number" ? a + (b - a) * t : a.map((v, i) => mix(v, b[i], t)), cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ez = t => t * t * (3 - 2 * t);
const P = {
  stand: { h: .93, l: .05, k: [[-.14, .5, .06], [.14, .5, .06]], f: [[-.16, .06, 0], [.16, .06, 0]], e: [[-.3, 1.13, -.02], [.3, 1.13, -.02]], d: [[-.22, .95, .2], [.22, .95, .2]] },
  ready: { h: .7, l: .5, k: [[-.33, .45, .22], [.33, .45, .22]], f: [[-.42, .06, 0], [.42, .06, 0]], e: [[-.34, .82, .32], [.34, .82, .32]], d: [[-.2, .58, .5], [.2, .58, .5]] },
  squat: { h: .42, l: .3, k: [[-.34, .45, .3], [.34, .45, .3]], f: [[-.32, .06, .02], [.32, .06, .02]], e: [[-.32, .68, .3], [.32, .62, .25]], d: [[-.05, .78, .55], [.3, .4, .2]] },
  bat: { h: .86, l: .16, k: [[-.28, .47, .12], [.3, .47, .1]], f: [[-.42, .06, 0], [.42, .06, 0]], e: [[-.34, 1.2, .3], [.44, 1.36, .02]], d: [[.16, 1.42, .26], [.21, 1.5, .24]], b: [.52, 2.12, -.16] },
  load: { h: .84, l: .16, k: [[-.3, .58, .2], [.32, .45, .05]], f: [[-.4, .2, .1], [.42, .06, 0]], e: [[-.24, 1.22, .34], [.52, 1.4, -.08]], d: [[.3, 1.42, .16], [.36, 1.5, .1]], b: [.5, 2.1, -.42] },
  swing: { h: .82, l: .1, k: [[-.4, .48, .08], [.16, .45, .14]], f: [[-.58, .06, 0], [.36, .1, 0]], e: [[-.42, 1.16, .26], [.12, 1.08, .4]], d: [[-.2, 1.08, .58], [-.12, 1.1, .6]], b: [-.75, 1.05, .95] },
  follow: { h: .84, l: .0, k: [[-.38, .48, .05], [.1, .45, .14]], f: [[-.58, .06, 0], [.34, .12, .05]], e: [[-.5, 1.25, .05], [-.2, 1.25, .32]], d: [[-.5, 1.5, -.1], [-.44, 1.52, -.04]], b: [-.1, 1.75, -.75] },
  set: { h: .92, l: .02, k: [[-.1, .5, .05], [.12, .5, .03]], f: [[-.12, .06, 0], [.14, .06, 0]], e: [[-.3, 1.14, .12], [.3, 1.14, .12]], d: [[-.03, 1.18, .28], [.05, 1.18, .28]] },
  lift: { h: .93, l: -.08, k: [[-.05, .98, .32], [.05, .48, .02]], f: [[-.02, .62, .22], [.05, .06, 0]], e: [[-.3, 1.2, .14], [.3, 1.18, .1]], d: [[-.04, 1.22, .28], [.05, 1.2, .26]] },
  stride: { h: .8, l: .2, k: [[-.1, .52, .7], [.05, .44, -.3]], f: [[-.1, .1, 1.05], [.05, .1, -.7]], e: [[-.42, 1.32, .4], [.5, 1.42, -.2]], d: [[-.4, 1.3, .75], [.6, 1.8, -.25]] },
  fire: { h: .76, l: .75, k: [[-.12, .5, .75], [.05, .42, -.25]], f: [[-.12, .06, 1.1], [.1, .28, -.85]], e: [[-.42, 1.05, .25], [.4, 1.22, .55]], d: [[-.36, .92, .3], [.24, .9, .95]] },
  throw: { h: .84, l: .2, k: [[-.12, .5, .4], [.1, .46, -.2]], f: [[-.12, .06, .6], [.1, .1, -.5]], e: [[-.4, 1.25, .3], [.46, 1.42, 0]], d: [[-.36, 1.15, .6], [.5, 1.8, -.05]] },
  scoop: { h: .52, l: .95, k: [[-.32, .4, .25], [.32, .4, .2]], f: [[-.42, .06, .1], [.42, .06, -.1]], e: [[-.22, .5, .6], [.22, .52, .55]], d: [[-.05, .16, .78], [.08, .22, .72]] },
  catch: { h: .93, l: -.05, k: [[-.15, .5, .06], [.15, .5, .02]], f: [[-.2, .06, .08], [.2, .06, -.06]], e: [[-.3, 1.55, .15], [.3, 1.2, .15]], d: [[-.14, 1.92, .3], [.14, 1.45, .36]] },
  joy: { h: .95, l: 0, k: [[-.14, .5, .06], [.14, .5, .06]], f: [[-.18, .06, 0], [.18, .06, 0]], e: [[-.42, 1.6, 0], [.42, 1.6, 0]], d: [[-.4, 2, .05], [.4, 2, .05]] },
};
const blend = (a, b, t) => { const o = {}; for (const k in a) o[k] = b[k] ? mix(a[k], b[k], t) : a[k]; return o; };
const seq = (list, t) => { for (let i = 1; i < list.length; i++) if (t <= list[i][0]) return blend(P[list[i - 1][1]], P[list[i][1]], ez(cl((t - list[i - 1][0]) / (list[i][0] - list[i - 1][0])))); return P[list[list.length - 1][1]]; };
const running = q => { const a = Math.sin(q), c = Math.cos(q), leg = (s, b) => ({ k: [.1 * b, .52 + .14 * Math.max(0, s), .36 * s + .06], f: [.1 * b, .12 + .42 * Math.max(0, -Math.cos(q + (b < 0 ? 0 : Math.PI))) * .7, .5 * s - .16] }), L = leg(a, -1), R = leg(-a, 1); return { h: .9 + .04 * Math.abs(c), l: .3, k: [L.k, R.k], f: [L.f, R.f], e: [[-.3, 1.12, .1 - .3 * a], [.3, 1.12, .1 + .3 * a]], d: [[-.2, 1.12, .32 - .42 * a], [.2, 1.12, .32 + .42 * a]] }; };

export function field(cv, img) {
  const c = cv.getContext("2d"); let kit = null, idle = [], view = { x: W / 2, y: 545, z: 1 }, raf = 0, cur = null, big = null, tint = "#fff";
  const size = () => { const r = cv.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1); if (!r.width) return; cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); draw(); };
  function bone(a, b, w1, col, hi) { const p = proj(...a), q = proj(...b), s = (p[2] + q[2]) / 2; c.lineWidth = Math.max(.8, w1 * 2 * s); c.strokeStyle = col; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); if (hi && c.lineWidth > 2) { const o = c.lineWidth * .22; c.lineWidth *= .4; c.strokeStyle = hi; c.beginPath(); c.moveTo(p[0] - o, p[1] - o * .5); c.lineTo(q[0] - o, q[1] - o * .5); c.stroke(); } }
  function man(m) {
    const J = m.pose, ca = Math.cos(m.ry), sa = Math.sin(m.ry), fx = m.flip ? -1 : 1, w = ([x, y, z]) => [m.x + (x * fx * ca + z * sa) * S, y * S + (m.y || 0), m.z + (-x * fx * sa + z * ca) * S], k = m.kit, g = proj(m.x, 0, m.z);
    c.globalAlpha = m.a ?? 1; c.fillStyle = "rgba(8,20,10,.20)"; for (const [ox, oy] of [[-.55, .1], [.55, .1], [0, .12]]) { c.beginPath(); c.ellipse(g[0] + ox * g[2] * S, g[1] + oy * g[2], .62 * g[2] * S, .15 * g[2] * S, 0, 0, 7); c.fill(); }
    const hip = [0, J.h, -J.l * .12], nk = [0, J.h + Math.cos(J.l) * .5, hip[2] + Math.sin(J.l) * .5], sh = [-.2, .2].map(x => [x, nk[1] - .06, nk[2]]), skin = "#b98058";
    c.lineCap = "round"; const back = Math.cos(m.ry) < 0;
    for (const i of [0, 1]) { const h = [i ? .1 : -.1, J.h - .04, hip[2]]; bone(w(h), w(J.k[i]), .1 * S, k.pant, k.hi); const an = mix(J.f[i], J.k[i], .22); bone(w(J.k[i]), w(an), .068 * S, k.pant, k.hi); bone(w(an), w(J.f[i]), .05 * S, k.cap); bone(w([J.f[i][0], .05 + J.f[i][1] - .06, J.f[i][2] - .05]), w([J.f[i][0], .04 + J.f[i][1] - .06, J.f[i][2] + .15]), .05 * S, "#14171a"); }
    const arms = () => { for (const i of [0, 1]) { bone(w(sh[i]), w(J.e[i]), .064 * S, k.top, k.hi); bone(w(J.e[i]), w(J.d[i]), .042 * S, skin); if (!i && k.glove) bone(w(J.d[i]), w([J.d[i][0], J.d[i][1] + .06, J.d[i][2] + .02]), .105 * S, "#74451f"); } if (J.b) { const a = w(mix(J.d[0], J.d[1], .5)); bone(a, w(J.b), .03 * S, "#caa067", "#ecd2a2"); } };
    if (back) arms(); const lo = mix(hip, nk, .1), hi2 = mix(hip, nk, .84); bone(w(lo), w(hi2), .165 * S, k.top, k.hi); bone(w([-.1, hi2[1], hi2[2]]), w([.1, hi2[1], hi2[2]]), .13 * S, k.top);
    if (back && k.no && g[2] * S * m.zoom > 40) { const q = proj(...w([0, J.h + .34, -.18])); c.fillStyle = k.cap; c.font = `600 ${.3 * S * q[2]}px Num,sans-serif`; c.textAlign = "center"; c.fillText(k.no, q[0], q[1] + .1 * S * q[2]); }
    const hd = [0, nk[1] + .2, nk[2] + .05], q = proj(...w(hd)), r = .125 * S * q[2]; bone(w(nk), w(hd), .06 * S, skin); c.fillStyle = skin; c.beginPath(); c.ellipse(q[0], q[1], r * .92, r * 1.12, 0, 0, 7); c.fill();
    c.fillStyle = k.cap; c.beginPath(); c.ellipse(q[0], q[1] - r * .12, r * 1.06, r * 1.08, 0, Math.PI, 0); if (back) c.ellipse(q[0], q[1] - r * .12, r * 1.06, r * .5, 0, 0, Math.PI); c.fill(); const v = proj(...w([0, hd[1] + .03, hd[2] + .2])); if (!back) { c.lineWidth = r * .32; c.strokeStyle = k.cap; c.beginPath(); c.moveTo(v[0] - r * .55, v[1]); c.lineTo(v[0] + r * .55, v[1]); c.stroke(); }
    if (!back) arms(); c.globalAlpha = 1;
  }
  function draw(t = 0) {
    const w = cv.width, h = cv.height, fit = Math.max(w / W, h / H * 1.02), z = fit * view.z, x = cl(view.x, w / 2 / z, W - w / 2 / z), y = cl(view.y, h / 2 / z, H - h / 2 / z);
    c.setTransform(z, 0, 0, z, w / 2 - x * z, h / 2 - y * z); c.drawImage(img, 0, 0, W, H); if (!kit) return;
    const ms = (cur ? cur.men(t) : idle).sort((a, b) => a.z - b.z); for (const m of ms) { m.zoom = z; man(m); }
    if (cur) { const b = cur.ball(t); if (b) { const s = proj(b[0], 0, b[2]), p = proj(...b), tr = [1, 2, 3, 4].map(i => cur.ball(t - i * .035)).filter(Boolean); if (b[2] > -125) { c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.ellipse(s[0], s[1], .2 * s[2], .09 * s[2], 0, 0, 7); c.fill(); } tr.forEach((q, i) => { const g = proj(...q); c.fillStyle = `rgba(255,255,255,${.34 - i * .07})`; c.beginPath(); c.arc(g[0], g[1], .15 * g[2], 0, 7); c.fill(); }); c.fillStyle = "#fff"; c.beginPath(); c.arc(p[0], p[1], Math.max(2.2, .17 * p[2]), 0, 7); c.fill(); } }
    if (big) { c.setTransform(1, 0, 0, 1, 0, 0); const f = w * (big.length > 6 ? .085 : .115), a = cl((t - (cur?.tell ?? 0)) / .12); if (!cur || t >= cur.tell) { c.globalAlpha = a; c.font = `900 ${f}px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`; c.textAlign = "center"; c.lineJoin = "round"; c.lineWidth = f * .2; c.strokeStyle = "#0f2233"; c.strokeText(big, w / 2, h * .93); c.fillStyle = tint; c.fillText(big, w / 2, h * .93); c.globalAlpha = 1; } }
  }
  const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
  // s = { def:守備隊色, off:攻擊隊色, bats, thr, no, on:[壘上打者或 null], in:趨前 }
  function men(s) {
    const D = { top: s.def.top, pant: s.def.pant, cap: s.def.cap, hi: s.def.hi, glove: 1 }, O = { ...s.off, glove: 0 }, bx = s.bats === "L" ? 1.15 : -1.15, o = [];
    for (let i = 1; i < 10; i++) { let [x, z] = SPOT[i]; if (s.in && i >= 3 && i <= 6) z *= .8, x *= .95; o.push({ k: "f" + i, x, z, ry: i === 2 ? Math.PI : face(x, z, 0, 0), kit: D, pose: i === 1 ? P.set : i === 2 ? P.squat : i > 6 ? P.stand : P.ready, flip: i === 1 && s.thr === "L" }); }
    o.push({ k: "b", x: bx, z: .1, ry: s.bats === "L" ? -Math.PI / 2 - .25 : Math.PI / 2 + .25, flip: s.bats !== "L", kit: { ...O, no: s.no }, pose: P.bat });
    s.on.forEach((r, i) => { if (r) { const [x, z] = BASE[i + 1], [nx, nz] = BASE[i + 2]; o.push({ k: "r" + (i + 1), x: x + (nx - x) * .12, z: z + (nz - z) * .12, ry: face(x, z, 0, -10), kit: O, pose: P.ready }); } });
    return o;
  }
  const api = {
    size, setKit(s) { kit = s; idle = men(s); if (!cur) draw(); }, draw,
    look(v) { view = v; draw(); }, say(t, col) { big = t; tint = col || "#fff"; draw(9); },
    // 播一個打席。a = { ev, ty, to, dp, home, runs, moves:[{from,to,out}], text, steal, bunt, rnd }
    play(a, speed, quick, onHit, onTell, onGrab) {
      cancelAnimationFrame(raf); const an = plan(a, kit, men(kit), quick), t0 = performance.now(); let hit = false, told = false, gi = 0; big = a.text; tint = a.good > 0 ? "#ffd766" : a.good < 0 ? "#ffb09a" : "#fff"; cur = an;
      return new Promise(ok => { let off = quick ? an.tc - .25 : 0, last = t0, t = off, hid = false; api.stop = () => { hid = true; };
        const f = now => { t += Math.min(.1, (now - last) / 1000) * (typeof speed === "function" ? speed() : speed); last = now; if (!hit && t >= an.tc) { hit = true; onHit?.(a); } if (!told && t >= an.tell) { told = true; onTell?.(a); } while (gi < an.grabs.length && t >= an.grabs[gi][0]) onGrab?.(an.grabs[gi++][1]);
          view = an.cam(t, quick); if (t >= an.end || hid) { cur = null; api.stop = null; ok(); return; } draw(t); raf = requestAnimationFrame(f); };
        raf = requestAnimationFrame(f); });
    },
    rest() { big = null; view = { x: W / 2, y: 545, z: 1 }; draw(); },
    close() { big = null; const p = proj(0, 1, -5); view = { x: p[0], y: p[1] - 30, z: 1.75 }; draw(); },
  };
  addEventListener("resize", size); return api;
}
// 把打席結果變成時間軸(秒)
function plan(a, s, base, quick) {
  const tr = .95, tc = 1.42, R = a.rnd, V = 7.4, by = Object.fromEntries(base.map(m => [m.k, m])), hitEv = ["1B", "2B", "3B"].includes(a.ev), bip = hitEv || ["HR", "GO", "LO", "FO", "PO", "E", "SH"].includes(a.ev) || a.ev === "SQX" && 0;
  const grabs = [], pts = [], go = {}, act = {}; let end = tc + 1.1, tell = tc + .3; const hand = [s.thr === "L" ? -.6 : .6, 2.1, -17.2];
  pts.push([tr, ...hand], [tc, a.ev === "HBP" ? by.b.x * .7 : a.ev === "BB" || a.ev === "IBB" ? (R - .5) * 2.2 : (R - .5) * .5, a.ev === "BB" ? .6 : 1.15, 0]);
  if (!bip) { pts.push([tc + .1, 0, 1, 1.4]); if (a.ev !== "HBP") grabs.push([tc + .08, "mitt"]); }
  const fielder = (k, x, z, t0, t1, pose) => { go[k] = [[0, by[k].x, by[k].z], [t0, by[k].x, by[k].z], [t1, x, z]]; act[k] = [t1, pose]; };
  const arc = (t0, t1, p, q, h) => { for (let i = 1; i <= 14; i++) { const u = i / 14; pts.push([t0 + (t1 - t0) * u, p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u + h * 4 * u * (1 - u), p[2] + (q[2] - p[2]) * u]); } };
  const toss = (t0, k, bi) => { const p = pts[pts.length - 1], [bx, bz] = BASE[bi], d = Math.hypot(p[1] - bx, p[3] - bz), t1 = t0 + Math.max(.3, d / 34); fielder(k, bx, bz - (bi ? -.4 : -.5), tc + .2, Math.min(t1, tc + 1.6), "catch"); arc(t0, t1, [p[1], 1.6, p[3]], [bx, 1.6, bz], d * .025); grabs.push([t1, "glove"]); return t1; };
  const H0 = [0, 1.1, 0]; let run0 = tc + .12;
  if (bip) {
    let to = a.to || (R < .5 ? 5 : 1), [fx, fz] = SPOT[to], of = to > 6; const j = (R - .5) * 2;
    if (a.ev === "HR") { const an = j * .62, d = 128 + R * 14; arc(tc, tc + 3.7, H0, [Math.sin(an) * d, 6, -Math.cos(an) * d], 17); end = tc + 4.6; tell = tc + 3; const k = an < -.25 ? "f7" : an > .25 ? "f9" : "f8"; fielder(k, Math.sin(an) * 100, -Math.cos(an) * 100, tc + .4, tc + 3.4, "stand"); }
    else if (hitEv) {
      const g = a.ty === 0, dir = Math.atan2(fx, -fz) + (of ? j * .12 : j * .16 || .1), k = dir < -.3 ? 7 : dir > .3 ? 9 : 8, deep = a.ev === "3B" ? 104 : a.ev === "2B" ? 92 : g ? 66 : of ? 68 : 56, dd = a.ev === "1B" ? dir : dir < 0 ? Math.min(-.2, dir * 1.12) : Math.max(.2, dir * 1.12), sx = Math.sin(dd) * deep, sz = -Math.cos(dd) * deep, tl = tc + (g ? 2 : a.ev === "1B" ? 1.7 : 3);
      const fl = g ? .3 : a.ev === "1B" ? .86 : .82, mx = sx * fl, mz = sz * fl; arc(tc, tc + (tl - tc) * (g ? .2 : .8), H0, [mx, .1, mz], g ? .2 : a.ev === "1B" ? 5 : 13); arc(tc + (tl - tc) * (g ? .2 : .8), tl, [mx, .1, mz], [sx, .15, sz], .6); fielder("f" + k, sx, sz, tc + .3, tl, "scoop"); tell = tc + (g ? .9 : 1.5);
      if (g && !of) { const q = "f" + to; fielder(q, fx * 1.05 + j * 2, fz * 1.02, tc + .15, tc + .8, "scoop"); }
      const tb = a.ev === "1B" ? 2 : a.ev === "2B" ? 2 : 3, e = toss(tl + .5, tb === 3 ? "f5" : dir < 0 ? "f4" : "f6", tb); end = e + .8;
    } else if (a.ev === "GO" || a.ev === "E" || a.ev === "SH") {
      if (a.ev === "SH" || a.bunt) { to = R < .4 ? 1 : R < .7 ? 5 : 3; fx = (to === 1 ? j * 2 : to === 5 ? -5 : 5); fz = -7; } else { fx += j * 2.2; fz *= .97; }
      const t1 = tc + (a.bunt ? 1.3 : .95); arc(tc, t1, H0, [fx, .3, fz], .5); fielder("f" + to, fx, fz + .3, tc + .1, t1, "scoop"); tell = t1 + .5;
      if (a.ev === "E" && !a.bunt) { arc(t1, t1 + .5, [fx, .3, fz], [fx + 2.5, .15, fz - 2], .5); end = t1 + 2.4; tell = t1 + .1; }
      else { act["f" + to].push(t1 + .3); const cover = to === 3 || to === 1 && R < .1 ? "f1" : "f3"; let t = t1 + .45; if (a.home) { t = toss(t, "f2", 0); } else { if (a.dp || a.force) t = toss(t, to === 4 || to === 3 ? "f6" : "f4", 2) + .28; if (!a.force) t = toss(t, cover, 1); } end = t + .9; tell = t; if (a.outBy) a.outBy(t); }
    } else { const h = { LO: 3, FO: 13, PO: 11 }[a.ev], tl = tc + { LO: .95, FO: 3.1, PO: 2.9 }[a.ev]; fx += j * (of ? 9 : 3); fz *= of ? .98 + R * .1 : 1.02; arc(tc, tl, H0, [fx, 2.6, fz], h); fielder("f" + to, fx, fz, tc + .25, tl - .15, "catch"); tell = tl; grabs.push([tl, "glove"]); end = tl + 1.1; if (a.moves.some(m => m.from && m.to > m.from && !m.out)) { run0 = tl; toss(tl + .4, "f2", 0); end = tl + 2.6; } }
  }
  if (a.ev === "BB" || a.ev === "HBP" || a.ev === "IBB") end = tc + 2.6;
  const mv = {}; for (const m of a.moves) {
    const k = m.from ? "r" + m.from : "b", st = m.steal || a.steal && m.from ? tr - .1 : m.from && a.ty === 0 ? tc + .05 : m.from ? run0 : tc + .28, p = by[k]; if (!p) continue; if (!m.from && a.ev === "K") continue;
    const w = [[0, p.x, p.z], [st, p.x, p.z]]; let t = st, v = a.ev === "HR" ? 13 : a.ev === "BB" || a.ev === "HBP" || a.ev === "IBB" ? 11 : V + (m.spd || 0) * .4, [x, z] = [p.x, p.z]; for (let b = m.from + 1; b <= m.to; b++) { const [nx, nz] = BASE[b]; t += Math.hypot(nx - x, nz - z) / v; w.push([t, nx, nz]); x = nx; z = nz; } mv[k] = { w, out: m.out, done: t }; end = Math.max(end, Math.min(t + .5, tc + (a.ev === "HR" ? 6.5 : 7)));
  }
  const at = (w, t) => { for (let i = 1; i < w.length; i++) if (t < w[i][0]) { const p = w[i - 1], q = w[i], u = cl((t - p[0]) / (q[0] - p[0] || 1)); return [p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u, q[1] - p[1], q[2] - p[2]]; } const l = w[w.length - 1]; return [l[1], l[2], 0, 0]; };
  const lastHit = tc; pts.sort((p, q) => p[0] - q[0]);
  return {
    tc, end, tell, grabs: grabs.sort((p, q) => p[0] - q[0]),
    ball(t) { if (t < tr || t > end) return null; for (let i = 1; i < pts.length; i++) if (t < pts[i][0]) { const p = pts[i - 1], q = pts[i], u = (t - p[0]) / (q[0] - p[0] || 1); return [1, 2, 3].map(k => p[k] + (q[k] - p[k]) * u); } const l = pts[pts.length - 1]; return a.ev === "HR" ? null : l.slice(1); },
    men(t) {
      return base.map(m => {
        const o = { ...m };
        if (m.k === "f1" && t < tc + .5 && !(go.f1 && t > go.f1[1][0])) o.pose = seq([[0, "set"], [.5, "lift"], [.8, "stride"], [tr + .08, "fire"], [tc + .5, "ready"]], t);
        if (m.k === "b") { const sw = a.ev === "K" ? R < .7 : bip; if (a.bunt) o.pose = t < .5 ? P.bat : seq([[.5, "bat"], [.8, "swing"]], t); else if (sw) o.pose = seq([[tr - .1, "bat"], [tc - .17, "load"], [tc + .02, "swing"], [tc + .22, "follow"]], t); }
        const g = go[m.k]; if (g && t > g[1][0]) { const [x, z, dx, dz] = at(g, t); o.x = x; o.z = z; const moving = Math.hypot(dx, dz) > 1.2 && t < g[2][0] - .12; o.y = 0; if (moving) { o.ry = Math.atan2(dx, dz); o.pose = running(t * 13); } else { const [t1, ps, th] = act[m.k]; o.ry = Math.atan2(-x, -z + .01); o.pose = th && t > th ? seq([[th, "scoop"], [th + .16, "throw"], [th + .32, "fire"], [th + .9, "stand"]], t) : t > t1 + 1 && ps === "catch" ? P.stand : P[ps]; if (Math.hypot(x, z) < 1) o.ry = Math.PI; } }
        const r = mv[m.k]; if (r && t > r.w[1][0]) { const [x, z, dx, dz] = at(r.w, t), st = Math.hypot(dx, dz) < .01; o.x = x; o.z = z; if (!st) { o.ry = Math.atan2(dx, dz); o.pose = running(t * (a.ev === "HR" ? 9 : 14)); } else { o.pose = P.stand; if (r.out || r.w.length > 2 && r.w[r.w.length - 1][2] === 0 && r.w[r.w.length - 1][1] === 0) o.a = cl(1 - (t - r.done) * 2); } o.flip = false; o.kit = { ...m.kit, no: 0 }; }
        else if (m.k === "b" && a.ev === "K" && t > tc + .8) o.a = cl(1 - (t - tc - .8) * 2);
        return o;
      });
    },
    cam(t, q) { const p = proj(0, 1, -5), A = { x: p[0], y: p[1] - 30, z: 1.75 }, B = { x: W / 2, y: a.ev === "HR" || a.ty > 0 && a.to > 6 || hitEv ? 470 : 545, z: 1 }; if (q) return { x: W / 2, y: 545, z: 1 }; const u = bip || a.moves.some(m => m.to > m.from) ? ez(cl((t - lastHit - .02) / .5)) : 0; return { x: mix(A.x, B.x, u), y: mix(A.y, B.y, u), z: mix(A.z, B.z, u) }; },
  };
}
