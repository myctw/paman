// 徒手動作查詢的畫面。圖在 fitness-body.js、內容在 fitness-data.js
(() => {
  const $ = id => document.getElementById(id), h = (t, a = {}, ...k) => { const e = document.createElement(t); Object.entries(a).forEach(([n, v]) => { if (v == null || v === false) return; if (n.startsWith("on")) e.addEventListener(n.slice(2), v); else if (n === "svg") e.innerHTML = v; else e.setAttribute(n, v === true ? "" : v); }); e.append(...k.flat().filter(x => x != null && x !== false)); return e; };
  const L = MV.list, { svg, on, thumb } = MP;
  // ---------- 清單 ----------
  let cat = "", hay = L.map(x => [x.zh, x.en, x.en.replace(/-/g, " "), x.en.replace(/[- ]/g, ""), ...(x.aka || []), MV.CAT[x.cat], ...[...x.m1, ...x.m2].flatMap(k => MV.M[k])].join("|").toLowerCase());
  const cards = L.map(x => { return h("li", {}, h("a", { href: "#" + x.id }, h("div", { class: "art", svg: thumb(x) }), h("div", { class: "tx" }, h("b", {}, x.zh), h("span", { class: "en", lang: "en" }, x.en), h("span", { class: "mm" }, `${MV.LV[x.lv]}・${x.m1.map(k => MV.M[k][0]).join("、")}`)))); });
  $("grid").append(...cards);
  function filter() { const q = $("q").value.trim().toLowerCase().split(/\s+/); let n = 0; L.forEach((x, i) => { const ok = (!cat || x.cat === cat) && q.every(w => hay[i].includes(w)); cards[i].hidden = !ok; n += ok; }); $("none").hidden = n > 0; }
  const tabs = [["", "全部"], ...Object.entries(MV.CAT)].map(([k, t]) => h("button", { type: "button", "aria-pressed": String(!k), onclick: () => { cat = k; tabs.forEach(b => b.setAttribute("aria-pressed", String(b.textContent === t))); filter(); } }, t)); $("tabs").append(...tabs); $("q").addEventListener("input", filter);

  // ---------- 單一動作 ----------
  let show1 = null, y0 = 0;
  function add(x) {
    let D; try { D = WK.clean(JSON.parse(localStorage.getItem("workout") || "null")); } catch (_) { D = WK.clean(null); } const p = D.plans[D.cur];
    if (p.ex.some(e => e.n === x.zh)) return toast(`「${p.n}」裡已經有${x.zh}了`); if (p.ex.length >= WK.LIM.ex) return toast(`「${p.n}」的動作已經滿了`);
    const e = WK.newEx(x.zh, 60); if (x.sec) e.sets.forEach(s => { s.sec = x.sec; }); p.ex.push(e); try { localStorage.setItem("workout", JSON.stringify(D)); } catch (_) { return toast("沒有加入，這個瀏覽器不能儲存資料"); } toast(`已加入課表「${p.n}」`);
  }
  function show(x) {
    const list = a => a.map(t => h("li", {}, t)), i = L.indexOf(x), go = (y, t) => h("a", { class: "wb", href: "#" + y.id }, t), ms = (l, c, t) => l.map(k => h("li", { class: c }, h("i", { "aria-hidden": "true" }), h("span", {}, MV.M[k][0] + " ", h("small", { lang: "en" }, MV.M[k][1]), h("small", {}, "，" + t))));
    const o = on(x), mb = [-52, -184, 104, 190], map = h("div", { class: "art", id: "map", svg: svg(mb, MB.front(MB.STAND, o).svg, "正面肌肉圖", false) + svg(mb, MB.front(MB.STAND, o, true).svg, "背面肌肉圖", false) });
    $("one").replaceChildren(h("div", { class: "top" }, h("div", {}, h("h2", { tabindex: "-1" }, x.zh), h("p", { class: "en", lang: "en" }, x.en)), h("button", { type: "button", class: "wb pri", onclick: () => add(x) }, "加入我的課表")), ...(show1 = MP.player(x)).el,
      h("div", { class: "two" }, h("div", {}, h("h3", {}, "怎麼做"), h("ol", {}, list(x.how)), h("h3", {}, "注意事項"), h("ul", {}, list(x.tip)), h("h3", {}, "常見錯誤"), h("ul", {}, list(x.err)), x.warn && h("p", { class: "warn" }, x.warn)),
        h("div", {}, h("h3", {}, "用到的肌肉"), map, h("ul", { id: "ms" }, ms(x.m1, "a", x.st ? "伸展" : "主要"), ms(x.m2, "", "協助")), h("dl", { class: "facts" }, h("dt", {}, "呼吸"), h("dd", {}, x.br), h("dt", {}, "建議"), h("dd", {}, x.set), h("dt", {}, "難度"), h("dd", {}, MV.LV[x.lv])))),
      h("div", { class: "nx" }, go(L[(i + L.length - 1) % L.length], "← 上一個"), go(L[(i + 1) % L.length], "下一個 →")));
  }
  function route(first) {
    if (show1) show1.stop(); show1 = null; const x = L.find(m => "#" + m.id === location.hash), was = !$("view").hidden; if (x && !was) y0 = scrollY; $("all").hidden = !!x; $("view").hidden = !x; if (x) { show(x); scrollTo(0, Math.max(0, $("view").getBoundingClientRect().top + scrollY - (innerWidth < 900 ? 74 : 12))); if (first !== true) $("one").querySelector("h2").focus({ preventScroll: true }); } else { $("one").replaceChildren(); if (was) scrollTo(0, y0); }
  }
  addEventListener("hashchange", route); $("back").addEventListener("click", e => { e.preventDefault(); history.pushState(null, "", location.pathname); route(); }); addEventListener("popstate", () => { if (!location.hash && !$("view").hidden) route(); });
  route(true);
})();
