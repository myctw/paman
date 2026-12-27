// 徒手動作查詢的畫面。圖在 moves-body.js、內容在 moves-data.js
(() => {
  const $ = id => document.getElementById(id), h = (t, a = {}, ...k) => { const e = document.createElement(t); Object.entries(a).forEach(([n, v]) => { if (v == null || v === false) return; if (n.startsWith("on")) e.addEventListener(n.slice(2), v); else if (n === "svg") e.innerHTML = v; else e.setAttribute(n, v === true ? "" : v); }); e.append(...k.flat().filter(x => x != null && x !== false)); return e; };
  const L = MV.list, still = matchMedia("(prefers-reduced-motion:reduce)").matches, on = x => ({ ...Object.fromEntries(x.m2.map(k => [k, 2])), ...Object.fromEntries(x.m1.map(k => [k, 1])) });
  const pic = (x, p) => (x.view === "front" ? MB.front(p, on(x)) : MB.side(p, on(x), x.prop)).svg, keys = x => x.show || x.f.map((_, i) => i);
  function box(l) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; l.forEach(s => { for (const m of s.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) { const x = +m[1], y = +m[2]; if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y; } }); return [a - 4, c - 4, b - a + 8, Math.max(d, 1) - c + 8]; }
  const svg = (b, s, label, gd = true) => `<svg viewBox="${b.map(n => n.toFixed(1)).join(" ")}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${gd ? `<path class="gd" d="M${(b[0] - 500).toFixed(0)} .5h1400"/>` : ""}<g>${s}</g></svg>`;

  // ---------- 清單 ----------
  let cat = "", hay = L.map(x => [x.zh, x.en, x.en.replace(/-/g, " "), x.en.replace(/[- ]/g, ""), MV.CAT[x.cat], ...[...x.m1, ...x.m2].flatMap(k => MV.M[k])].join("|").toLowerCase());
  const cards = L.map(x => { const p = x.f[keys(x)[Math.min(1, keys(x).length - 1)]], s = pic(x, p).replace(/<path class="fb"[^>]*>/g, ""); return h("li", {}, h("a", { href: "#" + x.id }, h("div", { class: "art", svg: svg(box([s]), s) }), h("div", { class: "tx" }, h("b", {}, x.zh), h("span", { class: "en", lang: "en" }, x.en), h("span", { class: "mm" }, `${MV.LV[x.lv]}・${x.m1.map(k => MV.M[k][0]).join("、")}`)))); });
  $("grid").append(...cards);
  function filter() { const q = $("q").value.trim().toLowerCase().split(/\s+/); let n = 0; L.forEach((x, i) => { const ok = (!cat || x.cat === cat) && q.every(w => hay[i].includes(w)); cards[i].hidden = !ok; n += ok; }); $("none").hidden = n > 0; }
  const tabs = [["", "全部"], ...Object.entries(MV.CAT)].map(([k, t]) => h("button", { type: "button", "aria-pressed": String(!k), onclick: () => { cat = k; tabs.forEach(b => b.setAttribute("aria-pressed", String(b.textContent === t))); filter(); } }, t)); $("tabs").append(...tabs); $("q").addEventListener("input", filter);

  // ---------- 單一動作 ----------
  let raf = 0, y0 = 0;
  function player(x) {
    const F = x.f, seq = x.loop ? [...F, F[0]] : F.length > 1 ? [...F, ...F.slice(0, -1).reverse()] : F, bx = box(F.map(p => pic(x, p))), st = h("div", { class: "art", id: "stage" }), g = [], name = `${x.zh}的示範圖`; st.innerHTML = svg(bx, pic(x, F[0]), name); const G = st.querySelector("g"), set = p => { G.innerHTML = pic(x, p); };
    const bs = keys(x).map((k, i) => h("button", { type: "button", class: "wb", onclick: () => stop(k) }, x.lab[i])), pb = h("button", { type: "button", class: "wb", onclick: () => playing ? stop() : play() }); let playing = false, t = 0, last = 0;
    const mark = k => bs.forEach((b, i) => b.setAttribute("aria-pressed", String(keys(x)[i] === k))), HOLD = 450, MOVE = x.loop || F.length > 2 ? 420 : 1100;
    function stop(k) { playing = false; cancelAnimationFrame(raf); pb.textContent = "播放動作"; if (k != null) { set(F[k]); mark(k); } }
    function step(n) { if (!playing) return; if (!last) last = n; if (n - last >= 33) { t += Math.min(100, n - last); last = n; const S = MOVE + HOLD, N = seq.length - 1, all = N * S; t %= all; const i = Math.floor(t / S), u = Math.max(0, (t - i * S - HOLD) / MOVE), e = u * u * (3 - 2 * u); set(MB.lerp(seq[i], seq[i + 1], e)); } raf = requestAnimationFrame(step); }
    function play() { playing = true; last = 0; mark(null); pb.textContent = "暫停"; raf = requestAnimationFrame(step); }
    if (F.length > 1) { if (still) stop(keys(x)[0]); else play(); } else { bs.length = 0; }
    return [st, F.length > 1 && h("div", { class: "bar" }, pb, bs)];
  }
  function add(x) {
    let D; try { D = WK.clean(JSON.parse(localStorage.getItem("workout") || "null")); } catch (_) { D = WK.clean(null); } const p = D.plans[D.cur];
    if (p.ex.some(e => e.n === x.zh)) return toast(`「${p.n}」裡已經有${x.zh}了`); if (p.ex.length >= WK.LIM.ex) return toast(`「${p.n}」的動作已經滿了`);
    p.ex.push(WK.newEx(x.zh, 60)); try { localStorage.setItem("workout", JSON.stringify(D)); } catch (_) { return toast("沒有加入，這個瀏覽器不能儲存資料"); } toast(`已加入課表「${p.n}」`);
  }
  function show(x) {
    const list = a => a.map(t => h("li", {}, t)), i = L.indexOf(x), go = (y, t) => h("a", { class: "wb", href: "#" + y.id }, t), ms = (l, c, t) => l.map(k => h("li", { class: c }, h("i", { "aria-hidden": "true" }), h("span", {}, MV.M[k][0] + " ", h("small", { lang: "en" }, MV.M[k][1]), h("small", {}, "，" + t))));
    const o = on(x), mb = [-52, -184, 104, 190], map = h("div", { class: "art", id: "map", svg: svg(mb, MB.front(MB.STAND, o).svg, "正面肌肉圖", false) + svg(mb, MB.front(MB.STAND, o, true).svg, "背面肌肉圖", false) });
    $("one").replaceChildren(h("div", { class: "top" }, h("div", {}, h("h2", { tabindex: "-1" }, x.zh), h("p", { class: "en", lang: "en" }, x.en)), !x.hold && h("button", { type: "button", class: "wb pri", onclick: () => add(x) }, "加入我的課表")), ...player(x).filter(Boolean),
      h("div", { class: "two" }, h("div", {}, h("h3", {}, "怎麼做"), h("ol", {}, list(x.how)), h("h3", {}, "注意事項"), h("ul", {}, list(x.tip)), h("h3", {}, "常見錯誤"), h("ul", {}, list(x.err)), x.warn && h("p", { class: "warn" }, x.warn)),
        h("div", {}, h("h3", {}, "用到的肌肉"), map, h("ul", { id: "ms" }, ms(x.m1, "a", "主要"), ms(x.m2, "", "協助")), h("dl", { class: "facts" }, h("dt", {}, "呼吸"), h("dd", {}, x.br), h("dt", {}, "建議"), h("dd", {}, x.set), h("dt", {}, "難度"), h("dd", {}, MV.LV[x.lv])))),
      h("div", { class: "nx" }, go(L[(i + L.length - 1) % L.length], "← 上一個"), go(L[(i + 1) % L.length], "下一個 →")));
  }
  function route(first) {
    cancelAnimationFrame(raf); const x = L.find(m => "#" + m.id === location.hash), was = !$("view").hidden; if (x && !was) y0 = scrollY; $("all").hidden = !!x; $("view").hidden = !x; if (x) { show(x); scrollTo(0, Math.max(0, $("view").getBoundingClientRect().top + scrollY - (innerWidth < 900 ? 74 : 12))); if (first !== true) $("one").querySelector("h2").focus({ preventScroll: true }); } else { $("one").replaceChildren(); if (was) scrollTo(0, y0); }
  }
  addEventListener("hashchange", route); $("back").addEventListener("click", e => { e.preventDefault(); history.pushState(null, "", location.pathname); route(); }); addEventListener("popstate", () => { if (!location.hash && !$("view").hidden) route(); });
  route(true);
})();
