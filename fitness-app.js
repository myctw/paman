// 動作圖解的畫面。圖在 fitness-body.js、內容在 fitness-data.js
(() => {
  const $ = id => document.getElementById(id), h = (t, a = {}, ...k) => { const e = document.createElement(t); Object.entries(a).forEach(([n, v]) => { if (v == null || v === false) return; if (n.startsWith("on")) e.addEventListener(n.slice(2), v); else if (n === "svg") e.innerHTML = v; else e.setAttribute(n, v === true ? "" : v); }); e.append(...k.flat().filter(x => x != null && x !== false)); return e; };
  const L = MV.list, { svg, on, thumb } = MP;
  // ---------- 清單 ----------
  // 每個部位一段:正反面肌肉圖、暖身動作、訓練動作
  const flat = s => s.replace(/<path class="fb"[^>]*>/g, ""), body = (o, t) => { const b = [-52, -184, 104, 190]; return svg(b, flat(MB.front(MB.STAND, o).svg), t && t + "正面肌肉圖", false) + svg(b, flat(MB.front(MB.STAND, o, true).svg), t && t + "背面肌肉圖", false); };
  const KIND = [["w", "暖身動作"], ["g", "健身房器材", "都是插銷選重量，不用自己搬槓片"], ["t", "徒手動作"]], kd = x => x.w ? "w" : x.g ? "g" : "t";
  let cat = "", kind = "", hay = L.map(x => [x.zh, x.en, x.en.replace(/-/g, " "), x.en.replace(/[- ]/g, ""), ...(x.aka || []), MV.CAT[x.cat], { w: "暖身", g: "器材 插銷", t: "徒手" }[kd(x)], ...[...x.m1, ...x.m2].flatMap(k => MV.M[k])].join("|").toLowerCase());
  const cards = L.map(x => h("li", {}, h("a", { href: "#" + x.id }, h("div", { class: "art", svg: thumb(x) }), h("div", { class: "tx" }, h("b", {}, x.zh), h("span", { class: "en", lang: "en" }, x.en), h("span", { class: "mm" }, `${MV.LV[x.lv]}・${x.m1.map(k => MV.M[k][0]).join("、")}`)))));
  const secs = Object.entries(MV.CAT).map(([c, t]) => {
    const sub = KIND.map(([k, n, d]) => { const l = L.map((x, i) => i).filter(i => L[i].cat === c && kd(L[i]) === k); return { l, el: h("div", {}, h("h3", {}, n, d && h("small", {}, d)), h("ul", { class: "gr" }, l.map(i => cards[i]))) }; });
    return { c, sub, el: h("section", { class: "part", "aria-label": t }, h("div", { class: "ph" }, h("div", { class: "art bm", svg: body(Object.fromEntries(MV.PART[c].map(k => [k, 1])), t) }), h("div", {}, h("h2", {}, t), h("p", {}, MV.PART[c].map(k => MV.M[k][0]).join("、")))), sub.map(s => s.el)) };
  }); $("grid").append(...secs.map(s => s.el));
  function filter() { const q = $("q").value.trim().toLowerCase().split(/\s+/); let n = 0; L.forEach((x, i) => { const ok = (!cat || x.cat === cat) && (!kind || kd(x) === kind) && q.every(w => hay[i].includes(w)); cards[i].hidden = !ok; n += ok; }); secs.forEach(s => { s.sub.forEach(g => { g.el.hidden = g.l.every(i => cards[i].hidden); }); s.el.hidden = s.sub.every(g => g.el.hidden); }); $("none").hidden = n > 0; }
  const mini = k => svg([-34, -184, 68, 190], flat(MB.front(MB.STAND, Object.fromEntries((MV.PART[k] || []).map(m => [m, 1])), k === "back" || k === "glute").svg), "", false), row = (id, l, set, pic) => { const bs = l.map(([k, t]) => h("button", { type: "button", "aria-pressed": String(!k), onclick: e => { set(k); bs.forEach(b => b.setAttribute("aria-pressed", String(b === e.currentTarget))); filter(); } }, pic && h("span", { class: "art", "aria-hidden": "true", svg: pic(k) }), t)); $(id).append(...bs); };
  row("tabs", [["", "全部"], ...Object.entries(MV.CAT)], k => { cat = k; }, mini); row("kinds", [["", "全部"], ["w", "暖身"], ["g", "器材"], ["t", "徒手"]], k => { kind = k; }); $("q").addEventListener("input", filter);

  // ---------- 單一動作 ----------
  let show1 = null, y0 = 0;
  function add(x) {
    let D; try { D = WK.clean(JSON.parse(localStorage.getItem("workout") || "null")); } catch (_) { D = WK.clean(null); } const p = D.plans[D.cur];
    if (p.ex.some(e => e.n === x.zh)) return toast(`「${p.n}」裡已經有${x.zh}了`); if (p.ex.length >= WK.LIM.ex) return toast(`「${p.n}」的動作已經滿了`);
    const e = WK.newEx(x.zh, x.w ? 15 : 60); if (x.w) e.sets.length = 1; if (x.sec) e.sets.forEach(s => { s.sec = x.sec; }); p.ex.push(e); try { localStorage.setItem("workout", JSON.stringify(D)); } catch (_) { return toast("沒有加入，這個瀏覽器不能儲存資料"); } toast(`已加入課表「${p.n}」`);
  }
  function show(x) {
    const list = a => a.map(t => h("li", {}, t)), i = L.indexOf(x), go = (y, t) => h("a", { class: "wb", href: "#" + y.id }, t), ms = (l, c, t) => l.map(k => h("li", { class: c }, h("i", { "aria-hidden": "true" }), h("span", {}, MV.M[k][0] + " ", h("small", { lang: "en" }, MV.M[k][1]), h("small", {}, "，" + t))));
    const o = on(x), mb = [-52, -184, 104, 190], map = h("div", { class: "art", id: "map", svg: svg(mb, MB.front(MB.STAND, o).svg, "正面肌肉圖", false) + svg(mb, MB.front(MB.STAND, o, true).svg, "背面肌肉圖", false) });
    $("one").replaceChildren(h("div", { class: "top" }, h("div", {}, h("h2", { tabindex: "-1" }, x.zh), h("p", { class: "en", lang: "en" }, x.en), h("p", { class: "tag" }, h("span", { class: "k" }, { w: "暖身動作", g: "健身房器材", t: "徒手動作" }[kd(x)]), h("span", {}, MV.CAT[x.cat]))), h("button", { type: "button", class: "wb pri", onclick: () => add(x) }, "加入我的課表")), ...(show1 = MP.player(x)).el,
      ...(x.g ? [h("section", { class: "mach" }, h("div", { class: "art", svg: MP.machine(x) }), h("div", {}, h("h3", {}, "這台長這樣"), h("p", {}, x.look), h("ol", {}, list(x.parts))))] : []),
      h("div", { class: "two" }, h("div", {}, h("h3", {}, "怎麼做"), h("ol", {}, list(x.how)), h("h3", {}, "注意事項"), h("ul", {}, list(x.tip)), h("h3", {}, "常見錯誤"), h("ul", {}, list(x.err)), x.warn && h("p", { class: "warn" }, x.warn)),
        h("div", {}, h("h3", {}, "用到的肌肉"), map, h("ul", { id: "ms" }, ms(x.m1, "a", x.st ? "伸展" : "主要"), ms(x.m2, "", "協助")), h("dl", { class: "facts" }, h("dt", {}, "呼吸"), h("dd", {}, x.br), h("dt", {}, "建議"), h("dd", {}, x.set), ...(x.g ? [h("dt", {}, "第一次用多重"), h("dd", {}, x.first || "先插在上面第 2 或第 3 片，試做 10 下。太輕鬆就一次加 1 片。"), h("dt", {}, "健身房沒有這台"), h("dd", {}, x.alt)] : []), h("dt", {}, "難度"), h("dd", {}, MV.LV[x.lv])))),
      h("div", { class: "nx" }, go(L[(i + L.length - 1) % L.length], "← 上一個"), go(L[(i + 1) % L.length], "下一個 →")));
  }
  function route(first) {
    if (show1) show1.stop(); show1 = null; const x = L.find(m => "#" + m.id === location.hash), was = !$("view").hidden; if (x && !was) y0 = scrollY; $("all").hidden = !!x; $("view").hidden = !x; if (x) { show(x); scrollTo(0, Math.max(0, $("view").getBoundingClientRect().top + scrollY - (innerWidth < 900 ? 74 : 12))); if (first !== true) $("one").querySelector("h2").focus({ preventScroll: true }); } else { $("one").replaceChildren(); if (was) scrollTo(0, y0); }
  }
  addEventListener("hashchange", route); $("back").addEventListener("click", e => { e.preventDefault(); history.pushState(null, "", location.pathname); route(); }); addEventListener("popstate", () => { if (!location.hash && !$("view").hidden) route(); });
  route(true);
})();
