// 動作圖的外框、縮圖和播放器,動作圖解和健身計時器共用。圖在 fitness-body.js、內容在 fitness-data.js
const MP = (() => {
  const h = (t, a = {}, ...k) => { const e = document.createElement(t); Object.entries(a).forEach(([n, v]) => { if (n === "onclick") e.addEventListener("click", v); else e.setAttribute(n, v); }); e.append(...k.flat()); return e; };
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches, on = x => ({ ...Object.fromEntries(x.m2.map(k => [k, 2])), ...Object.fromEntries(x.m1.map(k => [k, 1])) });
  const pic = (x, p) => { if (!x.view) return MB.side(p, on(x), x.prop).svg; const r = MB.front(p, on(x), x.view === "back"), q = x.prop ? x.prop(r.o) : ["", ""]; return q[0] + r.svg + q[1]; }, keys = x => x.show || x.f.map((_, i) => i);
  function box(l) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; l.forEach(s => { for (const m of s.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) { const x = +m[1], y = +m[2]; if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y; } }); return [a - 7, c - 7, b - a + 14, Math.max(d, 1) - c + 11]; }
  const svg = (b, s, label, gd = true) => `<svg viewBox="${b.map(n => n.toFixed(1)).join(" ")}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${gd ? `<path class="gd" d="M${(b[0] - 500).toFixed(0)} .5h1400"/>` : ""}<g>${s}</g></svg>`;
  // 只有器材、沒有人的外觀圖,加上編號
  function machine(x) { const o = x.view ? MB.front(x.f[0], {}, x.view === "back").o : MB.solve(x.f[0]), q = x.prop(o), s = q[0] + q[1], b = box([s]); b[0] -= 8; b[2] += 16; return svg(b, s + q[2].map((p, i) => `<g class="no"><circle cx="${p[0].toFixed(1)}" cy="${(-p[1]).toFixed(1)}" r="7.4"/><text x="${p[0].toFixed(1)}" y="${(3.6 - p[1]).toFixed(1)}">${i + 1}</text></g>`).join(""), x.zh + "的外觀"); }
  // 縮圖不畫肌肉紋理,比較清楚也比較小。flip:左右相反
  function thumb(x, flip) { const k = keys(x), s = pic(x, x.f[k[Math.min(1, k.length - 1)]]).replace(/<path class="fb"[^>]*>/g, ""), v = svg(box([s]), s); return flip ? v.replace("<svg ", '<svg class="flip" ') : v; }
  function player(x, o = {}) {
    let raf = 0; const F = x.f, seq = x.spin ? F : x.loop ? [...F, F[0]] : F.length > 1 ? [...F, ...F.slice(0, -1).reverse()] : F, bx = box(F.map(p => pic(x, p))), st = h("div", { class: "art", id: "stage" }), g = [], name = `${x.zh}的示範圖`; st.innerHTML = svg(bx, pic(x, F[0]), name); if (o.flip) st.classList.add("flip"); const G = st.querySelector("g"), set = p => { G.innerHTML = pic(x, p); };
    const bs = keys(x).map((k, i) => h("button", { type: "button", class: "wb", onclick: () => stop(k) }, x.lab[i])), pb = h("button", { type: "button", class: "wb", onclick: () => playing ? stop() : play() }); let playing = false, t = 0, last = 0;
    const mark = k => bs.forEach((b, i) => b.setAttribute("aria-pressed", String(keys(x)[i] === k))), HOLD = x.spin ? 0 : x.fast ? 90 : 450, MOVE = x.fast ? (x.id === "march" ? 330 : 240) : x.loop || F.length > 2 ? 420 : 1100;
    function stop(k) { playing = false; cancelAnimationFrame(raf); pb.textContent = "播放動作"; if (k != null) { set(F[k]); mark(k); } }
    function step(n) { if (!playing) return; if (!last) last = n; if (n - last >= 33) { t += Math.min(100, n - last); last = n; const S = MOVE + HOLD, N = seq.length - 1, all = N * S; t %= all; const i = Math.floor(t / S), u = Math.max(0, (t - i * S - HOLD) / MOVE), e = x.spin ? u : u * u * (3 - 2 * u); set(MB.lerp(seq[i], seq[i + 1], e)); } raf = requestAnimationFrame(step); }
    function play() { playing = true; last = 0; mark(null); pb.textContent = "暫停"; raf = requestAnimationFrame(step); }
    if (F.length > 1) { if (still) stop(keys(x)[0]); else play(); } else { bs.length = 0; }
    return { el: F.length > 1 ? [st, h("div", { class: "bar" }, pb, bs)] : [st], stop: () => stop() };
  }
  return { svg, on, thumb, player, machine };
})();
