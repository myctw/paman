// 使用狀況儀表板。資料由 usage.js 收集;誰能看由 database.rules.json 決定(讀取要過 Firebase 的帳號驗證),不是靠這一頁擋
import A from "./account.js?v=20261230";
const { DB, PAGES, EV, dayNo } = window.USAGE, $ = id => document.getElementById(id), DAY = 864e5, OLD = 179;
const h = (t, a = {}, ...k) => { const e = document.createElement(t); Object.entries(a).forEach(([n, v]) => { if (v == null || v === false) return; if (n.startsWith("on")) e.addEventListener(n.slice(2), v); else e.setAttribute(n, v === true ? "" : v); }); e.append(...k.flat().filter(x => x != null && x !== false)); return e; };
const S = (t, a = {}, ...k) => { const e = document.createElementNS("http://www.w3.org/2000/svg", t); Object.entries(a).forEach(([n, v]) => e.setAttribute(n, v)); e.append(...k); return e; };
const num = n => Math.round(n).toLocaleString("zh-TW"), date = d => { const t = new Date(d * DAY); return `${t.getUTCMonth() + 1}/${t.getUTCDate()}`; }, week = d => "日一二三四五六"[new Date(d * DAY).getUTCDay()];
const dur = s => !s ? "–" : s < 60 ? `${Math.round(s)} 秒` : `${Math.floor(s / 60)} 分 ${Math.round(s % 60)} 秒`;
let data = null, span = 30, uid = "", timer = 0, seq = 0;

// ---------- 加總 ----------
const at = (d, k, n) => { const q = data["d" + d]; return (q && q[k] && q[k][n]) || 0; };
const sum = (from, to, k, n) => { let t = 0; for (let d = from; d <= to; d++) t += at(d, k, n); return t; };
const views = d => Object.keys(PAGES).reduce((t, p) => t + at(d, "v", p), 0);
const first = () => Math.min(...Object.keys(data).map(k => Number(k.slice(1))));

// 跟前一段時間比;前一段沒有完整資料就不比
function diff(a, b, ok) { if (!ok || !b) return h("span", { class: "df" }, "–"); const p = Math.round((a / b - 1) * 100); return h("span", { class: "df " + (p > 0 ? "up" : p < 0 ? "dn" : "") }, p ? `${p > 0 ? "▲" : "▼"} ${Math.abs(p)}%` : "持平"); }
const tile = (t, v, ...sub) => h("div", { class: "tile" }, h("span", {}, t), h("b", {}, v), h("small", {}, ...sub));

// ---------- 圖 ----------
const tip = $("tip"); function showTip(x, y, ...k) { tip.replaceChildren(...k.filter(Boolean)); tip.hidden = false; const w = tip.offsetWidth, r = document.documentElement.clientWidth; tip.style.left = Math.max(8, Math.min(r - w - 8, x - w / 2)) + "px"; tip.style.top = (y - tip.offsetHeight - 14 < 8 ? y + 18 : y - tip.offsetHeight - 14) + "px"; }
const hideTip = () => { tip.hidden = true; }; addEventListener("scroll", hideTip, { passive: true });
const nice = m => { if (m <= 4) return 4; const p = 10 ** Math.floor(Math.log10(m / 4)), s = [1, 2, 2.5, 5, 10].find(x => x * p * 4 >= m && x * p % 1 === 0) * p; return s * 4; };
function line(box, days, sers) {
  const W = Math.max(300, box.clientWidth), H = 250, L = 44, R = 12, T = 12, B = 28, top = nice(Math.max(...sers.flatMap(s => s.v))), x = i => days.length < 2 ? (L + W - R) / 2 : L + (W - L - R) * i / (days.length - 1), y = v => T + (H - T - B) * (1 - v / top);
  const g = S("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", tabindex: "0", "aria-label": `每天的${sers.map(s => s.n).join("和")}，左右鍵可以逐日看` });
  for (let i = 0; i <= 4; i++) { const v = top * i / 4; g.append(S("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), class: i ? "grid" : "axis" }), S("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end" }, num(v))); }
  const n = days.length, step = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - L) / 62)))); days.forEach((d, i) => { if ((n - 1 - i) % step === 0) g.append(S("text", { x: Math.min(x(i), W - 16), y: H - 8, "text-anchor": "middle" }, date(d))); });
  sers.forEach((s, k) => { g.append(S("polyline", { points: s.v.map((v, i) => `${x(i)},${y(v)}`).join(" "), class: "ln s" + (k + 1) })); if (n === 1) g.append(S("circle", { cx: x(0), cy: y(s.v[0]), r: 4, class: "dt s" + (k + 1) })); });
  const cur = S("line", { y1: T, y2: H - B, class: "cur", visibility: "hidden" }), dots = sers.map((s, k) => S("circle", { r: 5, class: "dt s" + (k + 1), visibility: "hidden" })); g.append(cur, ...dots); let at = n - 1;
  const mark = i => { at = i; cur.setAttribute("x1", x(i)); cur.setAttribute("x2", x(i)); [cur, ...dots].forEach(e => e.setAttribute("visibility", "visible")); dots.forEach((e, k) => { e.setAttribute("cx", x(i)); e.setAttribute("cy", y(sers[k].v[i])); }); const r = g.getBoundingClientRect(); showTip(r.left + x(i) * r.width / W, r.top + T, h("b", {}, `${date(days[i])}（${week(days[i])}）`), ...sers.map((s, k) => h("span", {}, h("i", { class: "k s" + (k + 1) }), `${s.n} `, h("strong", {}, num(s.v[i]))))); };
  const off = () => { hideTip(); [cur, ...dots].forEach(e => e.setAttribute("visibility", "hidden")); }, move = e => { const r = g.getBoundingClientRect(), p = (e.clientX - r.left) * W / r.width; mark(n < 2 ? 0 : Math.max(0, Math.min(n - 1, Math.round((p - L) / (W - L - R) * (n - 1))))); };
  g.addEventListener("pointermove", move); g.addEventListener("pointerdown", move); g.addEventListener("pointerleave", off); g.addEventListener("focus", () => { if (g.matches(":focus-visible")) mark(at); }); g.addEventListener("blur", off);
  g.addEventListener("keydown", e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); mark(Math.max(0, Math.min(n - 1, at + k))); } }); box.replaceChildren(g);
}
const bars = (l, all) => { const m = Math.max(1, ...l.map(q => q[1])); return h("ul", { class: "bars" }, l.map(([t, v]) => h("li", { class: v ? "" : "zero" }, h("span", {}, t), h("i", { "aria-hidden": "true" }, h("em", { style: `width:${v / m * 100}%` })), h("b", {}, num(v), all && v ? h("small", {}, ` ${Math.round(v / all * 100)}%`) : null)))); };

// ---------- 畫面 ----------
function draw() {
  const now = dayNo(Date.now()), a = now - span + 1, pa = a - span, pb = a - 1, days = Array.from({ length: span }, (_, i) => a + i), f = Object.keys(data).length ? first() : now, ok = f <= pa, since = Math.max(a, f), n = now - since + 1;
  const V = days.map(views), U = days.map(d => at(d, "u", "all")), v = V.reduce((x, y) => x + y, 0), u = U.reduce((x, y) => x + y, 0), pv = Array.from({ length: span }, (_, i) => views(pa + i)).reduce((x, y) => x + y, 0), pu = sum(pa, pb, "u", "all"), secs = Object.keys(PAGES).reduce((t, p) => t + sum(a, now, "t", p), 0);
  const tw = new Date(now * DAY), m1 = Math.floor(Date.UTC(tw.getUTCFullYear(), tw.getUTCMonth(), 1) / DAY);
  $("today").replaceChildren(tile("今天瀏覽", num(views(now)), `昨天全天 ${num(views(now - 1))}`), tile("今天裝置", num(at(now, "u", "all")), `昨天全天 ${num(at(now - 1, "u", "all"))}`), tile("今天新裝置", num(at(now, "x", "new")), "第一次來的手機或電腦"), tile("這個月裝置", num(sum(m1, now, "x", "month")), `${tw.getUTCMonth() + 1} 月 1 日到今天`));
  $("sum").replaceChildren(tile("瀏覽次數", num(v), diff(v, pv, ok), " 跟前一段比"), tile("平均每天裝置", num(n ? u / n : 0), diff(u, pu, ok), " 跟前一段比"), tile("每次平均停留", dur(v ? secs / v : 0), "畫面開著才算"), tile("新裝置", num(sum(a, now, "x", "new")), "第一次來的手機或電腦"));
  document.querySelectorAll("#span button").forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.n) === span)));
  $("since").textContent = f > a ? `從 ${date(f)} 開始統計，之前沒有資料。` : ""; line($("chart"), days, [{ n: "瀏覽次數", v: V }, { n: "裝置數", v: U }]);
  $("dayT").replaceChildren(...days.map((d, i) => h("tr", {}, h("th", { scope: "row" }, `${date(d)}（${week(d)}）`), h("td", {}, num(V[i])), h("td", {}, num(U[i])))).reverse());
  keep();
  const P = Object.entries(PAGES).map(([p, t]) => ({ p, t, v: sum(a, now, "v", p), u: sum(a, now, "u", p), s: sum(a, now, "t", p), o: sum(pa, pb, "v", p) })).sort((x, y) => y.v - x.v), mx = Math.max(1, P[0].v);
  $("pages").replaceChildren(...P.map(q => h("tr", { class: q.v ? "" : "zero" }, h("th", { scope: "row" }, h("a", { href: (q.p === "guide" ? "qball-guide" : q.p) + ".html", target: "_blank", rel: "noopener" }, q.t), h("i", { "aria-hidden": "true" }, h("em", { style: `width:${q.v / mx * 100}%` }))), h("td", {}, num(q.v)), h("td", { class: "wide" }, num(q.u)), h("td", {}, dur(q.v ? q.s / q.v : 0)), h("td", {}, diff(q.v, q.o, ok)))));
  $("feats").replaceChildren(...P.filter(q => EV[q.p]).map(q => h("section", { class: "ft" }, h("h3", {}, q.t, h("small", {}, `${num(q.v)} 次瀏覽`)), bars(EV[q.p].map((t, i) => [t, sum(a, now, "e", q.p + "_" + String(i + 1).padStart(2, "0"))]).sort((x, y) => y[1] - x[1])))));
  const H = Array.from({ length: 24 }, (_, i) => sum(a, now, "h", "h" + String(i).padStart(2, "0"))), hm = Math.max(1, ...H);
  $("hours").replaceChildren(...H.map((q, i) => { const t = `${i}:00 到 ${i + 1}:00`, e = h("button", { type: "button", "aria-label": `${t}，${num(q)} 次` }, h("em", { style: `height:${q / hm * 100}%` }), h("small", {}, i % 6 ? "" : `${i} 時`)), on = () => { const r = e.getBoundingClientRect(); showTip(r.left + r.width / 2, r.top, h("b", {}, t), h("span", {}, "瀏覽 ", h("strong", {}, num(q)))); }; ["pointerenter", "focus", "click"].forEach(k => e.addEventListener(k, on)); ["pointerleave", "blur"].forEach(k => e.addEventListener(k, hideTip)); return e; }));
  const x = l => { const q = l.map(([k, t]) => [t, sum(a, now, "x", k)]), all = q.reduce((s, r) => s + r[1], 0); return bars(q.sort((r, s) => s[1] - r[1]), all); };
  $("ref").replaceChildren(x([["direct", "直接打開或書籤"], ["google", "Google 搜尋"], ["search", "其他搜尋引擎"], ["social", "Threads、FB、IG"], ["line", "LINE"], ["ai", "AI 助理"], ["other", "其他網站"]])); $("dev").replaceChildren(x([["phone", "手機、平板"], ["desk", "電腦"]]));
}

// 職棒背號王新玩家留存:一列是同一天加入的人,往右是第幾天回來。只加總滿一整天的格子,今天還沒過完的另外標
const RB = 30; function keep() {
  const { RET, RETN } = window.USAGE, now = dayNo(Date.now()), N = (d, n) => at(d + n, "e", "qball_" + (RET + n)), ks = Object.keys(data).filter(k => Object.keys(data[k].e || {}).some(q => q >= "qball_" + RET && q <= "qball_" + (RET + RETN))).map(k => Number(k.slice(1))), f = ks.length ? Math.min(...ks) : 0, pct = (a, b) => Math.round(a / b * 100) + "%";
  $("keep").hidden = !f; $("keepNo").hidden = !!f; if (!f) return; const a = Math.max(f, now - RB + 1), L = Array.from({ length: now - a + 1 }, (_, i) => now - i), cols = Array.from({ length: RETN }, (_, i) => i + 1);
  const avg = n => { const l = L.filter(d => d + n < now && N(d, 0)), b = l.reduce((t, d) => t + N(d, 0), 0), r = l.reduce((t, d) => t + N(d, n), 0); return { b, r }; }, card = (t, n) => { const { b, r } = avg(n); return tile(t, b ? pct(r, b) : "–", b ? `${num(b)} 人中的 ${num(r)} 人` : "天數還不夠"); };
  $("keepSum").replaceChildren(tile("新玩家", num(L.reduce((t, d) => t + N(d, 0), 0)), a > f ? `最近 ${RB} 天` : `從 ${date(f)} 到今天`), card("隔天回來", 1), card("第 3 天回來", 3), card("第 7 天回來", 7));
  const cell = (d, n) => { const b = N(d, 0), r = N(d, n), t = d + n; if (t > now || !b) return h("td", { class: "zero" }, t > now ? "" : "–"); const on = e => { const q = e.currentTarget.getBoundingClientRect(); showTip(q.left + q.width / 2, q.top, h("b", {}, `${date(d)} 加入，第 ${n} 天（${date(t)}）`), h("span", {}, `${num(b)} 人裡有 ${num(r)} 人回來`), t === now ? h("span", {}, "今天還沒過完") : null); };
    return h("td", { class: "kc" + (t === now ? " now" : ""), tabindex: "0", style: `--p:${Math.round(Math.min(1, r / b) * 55)}%`, "aria-label": `第 ${n} 天 ${pct(r, b)}，${r} 人${t === now ? "，今天還沒過完" : ""}`, onpointerenter: on, onfocus: on, onclick: on, onpointerleave: hideTip, onblur: hideTip }, pct(r, b)); };
  const all = cols.map(avg); $("keepT").replaceChildren(h("tr", { class: "all" }, h("th", { scope: "row" }, "平均"), h("td", {}, ""), ...all.map(({ b, r }) => h("td", {}, b ? pct(r, b) : "–"))), ...L.map(d => h("tr", {}, h("th", { scope: "row" }, date(d), h("span", { class: "wide" }, `（${week(d)}）`)), h("td", {}, num(N(d, 0))), ...cols.map(n => cell(d, n)))));
}
const view = k => ["wait", "in", "no", "board"].forEach(i => { $(i).hidden = i !== k; });

async function load() {
  const me = ++seq, { user } = A.raw(); if (!user || user.isAnonymous) return; clearTimeout(timer); $("re").disabled = true;
  try {
    const t = await user.getIdToken(), d = dayNo(Date.now()), r = await fetch(`${DB}/use.json?orderBy=%22%24key%22&startAt=%22d${d - OLD}%22&auth=${encodeURIComponent(t)}`, { cache: "no-store", credentials: "omit" }); if (me !== seq) return;
    if (r.status === 401 || r.status === 403) { $("noWhy").textContent = "這個帳號沒有權限看使用狀況。"; return view("no"); }
    if (!r.ok) { $("noWhy").textContent = r.status === 404 ? "資料庫還沒建立。" : `讀取失敗（${r.status}），請稍後再試。`; return view("no"); }
    data = (await r.json()) || {}; if (me !== seq) return; view("board"); if (localStorage.getItem("noCount") == null) localStorage.setItem("noCount", "1"); $("me").checked = localStorage.getItem("noCount") === "1"; draw();
    $("when").textContent = new Date().toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" }) + " 更新";
  } catch (_) { if (me === seq && !data) { $("noWhy").textContent = "連不上資料庫，請檢查網路後再試。"; view("no"); } else if (me === seq) window.toast("更新失敗，畫面是上次的資料", 4000); }
  finally { if (me === seq) { $("re").disabled = false; timer = setTimeout(() => { if (document.visibilityState === "visible") load(); }, 5 * 6e4); } }
}
A.onChange(() => {
  const { user } = A.raw(), g = user && !user.isAnonymous ? user : null; if (!user) return; const id = g ? g.uid : "-"; if (id === uid) return; uid = id; data = null; seq++; $("uid").textContent = g ? g.uid : "";
  $("out").hidden = !g; if (!g) return view("in"); view("wait"); load();
}); A.start();
setTimeout(() => { if (!uid) view("in"); }, 12e3);

const sign = () => import("./login.js?v=3").then(m => { const s = A.state().user; m.open({ who: s && s.google ? s : null, done() {} }); });
$("go").addEventListener("click", sign); $("out").addEventListener("click", sign); $("re").addEventListener("click", load); $("again").addEventListener("click", load);
$("span").addEventListener("click", e => { const b = e.target.closest("button"); if (b && data) { span = Number(b.dataset.n); draw(); } });
$("me").addEventListener("change", e => localStorage.setItem("noCount", e.target.checked ? "1" : "0"));
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && data) load(); }); let rz = 0; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (data) draw(); }, 200); });
// 第一次設定(admin.html#setup):把安全規則填好目前登入的帳號,複製後貼到 Firebase
const setup = () => { $("setup").hidden = location.hash !== "#setup"; }; setup(); addEventListener("hashchange", setup);
$("copy").addEventListener("click", async () => { try { const t = await (await fetch("database.rules.json", { cache: "no-store" })).text(); await navigator.clipboard.writeText(t.replace("OWNER_UID", $("uid").textContent)); window.toast("已複製，到 Firebase 的「規則」全部取代後按「發布」", 5000); } catch (_) { window.toast("沒有複製成功，請再按一次", 4000); } });
