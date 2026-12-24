// 高鐵轉乘王:查高鐵發車前、抵達後銜接的捷運和台鐵,以及各站的接駁車、客運、公車
import { STATIONS, LINES } from "./hsr-stations.js?v=1";
import { MAPS, build, draw as draw2, hsrOf } from "./metro-map.js?v=2";

const T = (k, v) => I18N.t("hsr." + k, v), ZH = I18N.lang.startsWith("zh") || I18N.lang === "ja";   // 日文也用漢字站名
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const nm = o => ZH ? o.zh : o.en;
const ST = Object.fromEntries(STATIONS.map(s => [s.id, s]));
const pad = n => String(n).padStart(2, "0");
const END = { 頂埔: "Dingpu", 亞東醫院: "Far Eastern Hospital", 昆陽: "Kunyang", 南港展覽館: "Nangang Exhibition Center", "廣慈/奉天宮": "Guangci/Fengtian Temple", 大安: "Daan", 北投: "Beitou", 淡水: "Tamsui", 小港: "Siaogang", 岡山車站: "Gangshan Station", 機場第一航廈: "Airport Terminal 1", 機場第二航廈: "Airport Terminal 2", 環北: "Huanbei", 老街溪: "Laojie River", 台北車站: "Taipei Main Station", 大坪林: "Dapinglin", 新北產業園區: "New Taipei Industrial Park" };
const end = x => ZH ? x : END[x] || x;                                    // 捷運終點站名
const hm = m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
const toMin = s => { const [a, b] = s.split(":").map(Number); return a * 60 + b; };
const tw = () => new Date(Date.now() + 8 * 3600e3);                       // 不管使用者在哪個時區,一律用臺灣時間
const today = () => tw().toISOString().slice(0, 10), nowHm = () => tw().toISOString().slice(11, 16);
const addDay = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);

// ---------- 記住上次的查詢 ----------
const KEY = "hsr";
const DEF = {
  tab: "go",
  go: { st: "1000", by: "time", time: "", no: "", sta: {}, line: {}, ld: {} },
  arr: { st: "1060", by: "time", time: "", no: "", sta: {}, line: {}, ld: {} },
  bus: { st: "1043", view: "map", city: "tp" },
  cfg: { shuttle: true, coach: true, bus: true, walkMin: 5 },
  favs: [], dirty: false, uid: ""
};
const S = (() => {
  let o = {}; try { o = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* 無痕模式 */ }
  const r = structuredClone(DEF);
  for (const k of Object.keys(DEF)) if (o[k] !== undefined) r[k] = DEF[k] && typeof DEF[k] === "object" && !Array.isArray(DEF[k]) ? { ...r[k], ...o[k] } : o[k];
  for (const k of ["go", "arr", "bus"]) if (!ST[r[k].st]) r[k].st = DEF[k].st;
  return r;
})();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* 存不了就算了 */ } };
const Q = { go: { date: today() }, arr: { date: today() } };              // 日期不記,每次打開都是今天

// 分享連結:?m=go&st=1000&no=621&d=2026-12-23
const shared = readShared();
if ((shared.get("m") === "go" || shared.get("m") === "arr") && ST[shared.get("st")]) {
  const m = shared.get("m"); S.tab = m; S[m].st = shared.get("st");
  if (/^\d{1,4}$/.test(shared.get("no") || "")) { S[m].by = "no"; S[m].no = shared.get("no"); }
  if (/^\d{4}-\d\d-\d\d$/.test(shared.get("d") || "") && shared.get("d") >= today()) Q[m].date = shared.get("d");
  save();
}

// ---------- 資料 ----------
const cache = {};
const load = f => cache[f] = cache[f] || fetch("data/hsr/" + f, { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(f); return r.json(); }).catch(e => { delete cache[f]; throw e; });
// 台鐵一站一個檔,只下載查詢的那一站
const loadTra = async st => { const r = st.rail.find(x => x.sys === "TRA"), [base, one] = await Promise.all([load("tra.json"), r && load(`tra/${r.st}.json`)]); return { ...base, st: r ? { [r.st]: one } : {} }; };
// 台鐵另一頭的車站:去程=從哪一站上車,抵達=要到哪一站。預設「不指定」
const staOf = (q, st) => { const v = q.sta[st] || ""; return v === "-" ? "" : v; };
const code4 = n => String(n).padStart(4, "0");
const traName = (tra, c) => { const n = tra.names[c]; return n ? (ZH ? n[0] : n[1]) : c; };
const farAt = (r, mode, sta) => { const a = r[mode === "go" ? 7 : 8], n = Number(sta); for (let i = 0; i < a.length; i += 2) if (a[i] === n) return a[i + 1]; return null; };
const onDay = (t, d) => t && t.dates[d] != null ? t.sets[t.dates[d]].map(i => t.trains[i]) : null;

// 國定假日(捷運平日、假日班表不同)。農曆節日每年要補
const FIXED = ["01-01", "02-28", "04-04", "05-01", "09-28", "10-10", "10-25", "12-25"];
const LUNAR = ["2027-02-04", "2027-02-05", "2027-02-06", "2027-02-07", "2027-02-08", "2027-04-05", "2027-06-09", "2027-09-15"];
const isHoliday = d => FIXED.includes(d.slice(5)) || LUNAR.includes(d);
const wday = d => (new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7;
const runs = (mask, d) => isHoliday(d) ? mask[7] === "1" : mask[wday(d)] === "1";

// 停在某站的高鐵:[{no,dir,arr,dep,from,to}],依時間排序
function hsrAt(t, d, st, mode) {
  const L = onDay(t, d); if (!L) return null;
  return L.map(([no, dir, s]) => { const x = s.find(x => x[0] === st); return x && { no: no.replace(/^0+/, ""), dir, arr: x[1], dep: x[2], from: s[0][0], to: s[s.length - 1][0] }; })
    .filter(x => x && (mode === "go" ? x.dep : x.arr) != null).map(x => ({ ...x, m: mode === "go" ? x.dep : x.arr })).sort((a, b) => a.m - b.m);
}

// 某條軌道路線在這一站的班次,依方向分組:[{ key, label, list:[{m,to,tag}] }]
function railGroups(rail, d, mode, tra, metro, sta) {
  if (rail.sys === "TRA") {
    const t = tra.st[rail.st], L = onDay(t, d); if (!L) return null;
    const seen = new Set(L.map(r => r[0]));
    const next = (onDay(t, addDay(d, 1)) || []).filter(r => (r[5] ?? r[6]) < 180 && !seen.has(r[0])).map(r => [...r.slice(0, 5), r[5] == null ? null : r[5] + 1440, r[6] == null ? null : r[6] + 1440, ...[r[7], r[8]].map(a => a.map((v, i) => i % 2 ? v + 1440 : v))]);
    const name = c => traName(tra, c);
    if (sta) {
      const list = [...L, ...next].map(r => ({ m: mode === "go" ? r[5] : r[6], s: farAt(r, mode, sta), no: r[0], tag: T("ty." + r[1]) })).filter(x => x.m != null && x.s != null).sort((x, y) => x.m - y.m);
      return list.length ? [{ key: "s", label: "", list }] : [];
    }
    const g = {};
    for (const [no, type, from, to, dir, a, b] of [...L, ...next]) { const m = mode === "go" ? a : b; if (m == null) continue; (g[dir] = g[dir] || []).push({ m, no, to: mode === "go" && dir === 2 ? T("from", { x: name(from) }) : T("to", { x: name(to) }), tag: T("ty." + type) }); }
    return Object.keys(g).sort().map(k => ({ key: k, label: k === "2" ? "" : T(k === "0" ? "north" : "south"), list: g[k].sort((x, y) => x.m - y.m) }));
  }
  const L = (metro.t[`${rail.sys}-${rail.st}-${LINES[rail.line].sys === "KRTC" ? "R" : rail.line}`] || []).filter(e => runs(e.days, d)), g = {};
  for (const e of L) { const x = g[e.dir] = g[e.dir] || { to: [], map: new Map() }; x.to.push([e.to, e.t.length]); for (const m of e.t) if (!x.map.has(m)) x.map.set(m, { m, to: T("to", { x: end(e.to) }), tag: rail.sys === "TYMC" ? T(e.x && e.x.includes(m) ? "express" : "commuter") : "" }); }
  return Object.keys(g).sort().map(k => ({ key: k, label: T("to", { x: end(g[k].to.sort((a, b) => b[1] - a[1])[0][0]) }), list: [...g[k].map.values()].sort((a, b) => a.m - b.m) }));
}

// 挑出要列的班次。台鐵(two)只列來得及的 2 班;捷運 go:發車前 3 班+發車後 1 班;arr:抵達前剛走的 1 班+抵達後 3 班。best = 照走路時間最剛好的那班
export function pick(list, at, mode, walk, two) {
  const gap = x => mode === "go" ? at - x.m : x.m - at;
  const fit = list.filter(x => gap(x) >= walk), best = mode === "go" ? fit[fit.length - 1] : fit[0];
  const rows = two ? (mode === "go" ? fit.slice(-2) : fit.slice(0, 2)) : mode === "go" ? [...list.filter(x => x.m <= at).slice(-3), ...list.filter(x => x.m > at).slice(0, 1)]
    : [...list.filter(x => x.m < at).slice(-1), ...list.filter(x => x.m >= at).slice(0, 3)];
  return { rows: rows.map(x => ({ ...x, gap: gap(x) })), best: best && { ...best, gap: gap(best) }, last: list[list.length - 1] };
}
const grade = g => g < 0 ? "miss" : g < S.cfg.walkMin ? "tight" : g <= S.cfg.walkMin + 7 ? "good" : g <= S.cfg.walkMin + 17 ? "ok" : "long";

// ---------- 畫面 ----------
const ICON = {
  go: '<path d="M4 17h16M6 13l1-6a3 3 0 0 1 3-2h4a3 3 0 0 1 3 2l1 6M8 9h8M8.5 13h.01M15.5 13h.01M7 21l2-4M17 21l-2-4"/>',
  arr: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  bus: '<path d="M5 17V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v10zM5 12h14M8 17v3M16 17v3M8.5 14.7h.01M15.5 14.7h.01"/>',
  fav: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 16.9l-5.3 2.8 1.1-5.9L3.5 9.7l5.9-.8z"/>',
  all: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M9 12h6"/>',
  full: '<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>',
  exit: '<path d="M20 10h-6V4M14 10l6-6M4 14h6v6M10 14l-6 6"/>',
  cfg: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'
};
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
const TABS = ["go", "arr", "bus", "fav", "cfg"];
$("tabs").innerHTML = TABS.map(k => `<button type="button" data-tab="${k}">${svg(k)}<span>${esc(T("tab." + k))}</span></button>`).join("");
$("tabs").addEventListener("click", e => { const b = e.target.closest("[data-tab]"); if (b) { S.tab = b.dataset.tab; save(); draw(); scrollTo(0, 0); } });

const opts = sel => STATIONS.map(s => `<option value="${s.id}"${s.id === sel ? " selected" : ""}>${esc(nm(s))}</option>`).join("");
const seg = (name, items, cur) => `<div class="seg" role="group">${items.map(([v, l]) => `<button type="button" data-${name}="${v}" aria-pressed="${String(v) === String(cur)}">${esc(l)}</button>`).join("")}</div>`;
const lineChip = (k, on, attr = "") => { const l = LINES[k]; return `<${attr ? "button type=\"button\" " + attr : "span"} class="line${on ? " on" : ""}" style="--lc:${l.color};--li:${l.ink || "#fff"}">${esc(nm(l))}</${attr ? "button" : "span"}>`; };

let token = 0;
async function draw() {
  const my = ++token, tab = S.tab, el = $("view");
  document.querySelectorAll("#tabs button").forEach(b => { if (b.dataset.tab === tab) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  try {
    const html = await ({ go: viewTrip, arr: viewTrip, bus: viewBus, fav: viewFav, cfg: viewCfg })[tab](tab);
    if (my !== token) return;
    el.innerHTML = html; initWheels(); initStrip(); initSta(); initMap();
    if (tab === "bus" || tab === "go" || tab === "arr") fillBus(tab, my);
  } catch (e) {
    if (my === token) el.innerHTML = `<div class="card pad"><p class="msg">${esc(T("loadFail"))}</p><button type="button" class="btn" data-a="retry">${esc(T("retry"))}</button></div>`;
  }
}

// ---------- 時、分滾輪:直接滑,不用點開 ----------
const ROW = 40;
const wheels = (time, label) => { const [h, m] = time.split(":").map(Number); const w = (k, n, v) => `<div class="wheel" data-w="${k}" tabindex="0" role="spinbutton" aria-label="${esc(label + " " + T(k))}" aria-valuemin="0" aria-valuemax="${n - 1}" aria-valuenow="${v}">${Array.from({ length: n }, (_, i) => `<span${i === v ? ' class="on"' : ""}>${pad(i)}</span>`).join("")}</div>`; return `<div class="wheels">${w("hour", 24, h)}<b aria-hidden="true">:</b>${w("minute", 60, m)}</div>`; };
const wheelAt = w => Math.min(w.children.length - 1, Math.max(0, Math.round(w.scrollTop / ROW)));
// 一組滾輪共用一個計時器,全部停下來才算選好
function bindWheels(all, done) {
  let timer = 0;
  for (const w of all) {
    let goal = [...w.children].findIndex(x => x.className === "on"), drag = null, moved = false;
    const go = i => { goal = Math.min(w.children.length - 1, Math.max(0, i)); w.scrollTo({ top: goal * ROW, behavior: "smooth" }); };
    w.scrollTop = goal * ROW;
    w.addEventListener("scroll", () => {
      const i = wheelAt(w), on = w.querySelector(".on"), x = w.children[i];
      if (on !== x) { on.classList.remove("on"); x.classList.add("on"); w.setAttribute("aria-valuenow", i); if (x.dataset.v) w.setAttribute("aria-valuetext", x.textContent); }
      clearTimeout(timer); timer = setTimeout(() => { if (drag) return; goal = wheelAt(w); done(); }, 160);
    }, { passive: true });
    w.addEventListener("keydown", e => { const d = { ArrowUp: -1, ArrowDown: 1, PageUp: -5, PageDown: 5 }[e.key]; if (d) { e.preventDefault(); go(goal + d); } });
    w.addEventListener("wheel", e => { if (Math.abs(e.deltaY) >= 50) { e.preventDefault(); go(goal + Math.sign(e.deltaY)); } }, { passive: false });   // 滑鼠滾輪一格換一個
    w.addEventListener("click", e => { if (!moved && e.target !== w) go([...w.children].indexOf(e.target)); });
    // 手指用瀏覽器原本的捲動;滑鼠要自己處理拖曳
    w.addEventListener("pointerdown", e => { moved = false; if (e.pointerType !== "mouse" || e.button) return; drag = { y: e.clientY, top: w.scrollTop }; });
    w.addEventListener("pointermove", e => { if (!drag) return; if (!moved && Math.abs(e.clientY - drag.y) < 4) return; if (!moved) { moved = true; w.setPointerCapture(e.pointerId); w.classList.add("drag"); } w.scrollTop = drag.top + drag.y - e.clientY; });
    const end = () => { if (!drag) return; drag = null; if (moved) { const i = wheelAt(w); w.classList.remove("drag"); go(i); clearTimeout(timer); timer = setTimeout(done, 220); } };
    w.addEventListener("pointerup", end); w.addEventListener("pointercancel", end); w.addEventListener("pointerleave", () => { if (!moved) drag = null; });
  }
}
const timeWheels = () => [...document.querySelectorAll('.wheel:not([data-w="sta"])')];
function initWheels() {
  const all = timeWheels(); if (!all.length) return;
  bindWheels(all, () => { const q = S[S.tab], t = all.map(w => pad(wheelAt(w))).join(":"); if (!all[0].isConnected || t === q.time || t === wheelAuto) return; wheelAuto = ""; q.time = t; Q[S.tab].pick = ""; save(); drawResults(true); });
}
// 台鐵車站滾輪:選好後只換下面的班次,滾輪本身不動
function initSta() {
  const w = document.querySelector('.wheel[data-w="sta"]'); if (!w) return;
  bindWheels([w], async () => {
    const q = S[S.tab], v = w.children[wheelAt(w)].dataset.v; if (!w.isConnected || v === w.dataset.cur) return;
    w.dataset.cur = v; q.sta[q.st] = v; save();
    const my = ++token, box = document.createElement("template");
    try { box.innerHTML = await viewTrip(S.tab); } catch { return draw(); }
    if (my === token) document.querySelector(".railbody").replaceWith(box.content.querySelector(".railbody"));
  });
}

// 上面的時間跟著班次列走:直接轉到那個時間,不算使用者自己滑滾輪
function setWheels(t) { wheelAuto = t; t.split(":").forEach((v, i) => { const w = timeWheels()[i]; if (w) w.scrollTop = Number(v) * ROW; }); }
let wheelAuto = "", stripAuto = true;

// ---------- 班次列:左右滑,最左邊那班就是選到的,時間和結果跟著變 ----------
const strip = () => document.querySelector(".trains");
const stripStep = el => el.children.length > 1 ? el.children[1].offsetLeft - el.children[0].offsetLeft : 1;
const press = b => { const o = b.parentNode.querySelector("[aria-pressed=true]"); if (o !== b) { if (o) o.setAttribute("aria-pressed", "false"); b.setAttribute("aria-pressed", "true"); } };
function toTrain(no, smooth) {                                           // 捲到某班;沒有(末班之後)就停在最後
  const el = strip(); if (!el) return; const L = [...el.children], i = L.findIndex(b => b.dataset.no === no);
  if (i >= 0) press(L[i]); else { const o = el.querySelector("[aria-pressed=true]"); if (o) o.setAttribute("aria-pressed", "false"); }
  stripAuto = true; el.scrollTo({ left: (i < 0 ? L.length - 1 : i) * stripStep(el), behavior: smooth ? "smooth" : "auto" });
}
function choose(b) { const m = S.tab; S[m].time = b.dataset.t; Q[m].pick = b.dataset.no; save(); setWheels(b.dataset.t); drawResults(); }
function initStrip() {
  const el = strip(); if (!el) return;
  const L = [...el.children]; let timer = 0, drag = null, moved = false;
  const at = () => L[Math.min(L.length - 1, Math.max(0, Math.round(el.scrollLeft / stripStep(el))))];
  const settle = () => { if (drag) return; if (!stripAuto && el.isConnected && (at().dataset.no !== Q[S.tab].sel?.no || at().dataset.t !== S[S.tab].time)) choose(at()); };
  const o = el.querySelector("[aria-pressed=true]"); toTrain(o ? o.dataset.no : "", false);
  el.addEventListener("scroll", () => { if (!stripAuto) { const b = at(); if (b.getAttribute("aria-pressed") !== "true") { press(b); setWheels(b.dataset.t); } } clearTimeout(timer); timer = setTimeout(settle, 160); }, { passive: true });
  for (const k of ["wheel", "touchstart", "keydown"]) el.addEventListener(k, () => { stripAuto = false; }, { passive: true });
  el.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; toTrain(b.dataset.no, true); choose(b); });
  el.addEventListener("pointerdown", e => { moved = false; if (e.pointerType !== "mouse" || e.button) return; drag = { x: e.clientX, left: el.scrollLeft }; });
  el.addEventListener("pointermove", e => { if (!drag || (!moved && Math.abs(e.clientX - drag.x) < 5)) return; if (!moved) { moved = true; stripAuto = false; el.setPointerCapture(e.pointerId); el.classList.add("drag"); } el.scrollLeft = drag.left + drag.x - e.clientX; });
  const end = () => { if (!drag) return; drag = null; if (!moved) return; const b = at(); el.classList.remove("drag"); toTrain(b.dataset.no, true); choose(b); };
  el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end); el.addEventListener("pointerleave", () => { if (!moved) drag = null; });
}
// 只換下面的結果,滾輪和班次列留著不動;同一站的公車清單也留著,展開的路線不會被收起來
async function drawResults(follow) {
  const my = ++token, tab = S.tab, box = document.createElement("template");
  try { box.innerHTML = await viewTrip(tab); } catch { return draw(); }
  if (my !== token) return;
  const rest = box.content.querySelector(".rest"), a = document.querySelector(".rest .busbox"), b = rest.querySelector(".busbox"), keep = a && b && a.children.length && a.dataset.bus === b.dataset.bus;
  if (keep) b.replaceWith(a);
  document.querySelector(".rest").replaceWith(rest); initSta();
  if (follow) toTrain(Q[tab].sel ? Q[tab].sel.no : "", true);
  if (!keep) fillBus(tab, my);
}

async function viewTrip(mode) {
  const q = S[mode], st = ST[q.st], d = Q[mode].date, [t, tra, metro, meta] = await Promise.all([load("thsr.json"), loadTra(st), load("metro.json"), load("meta.json").catch(() => ({}))]);
  const all = hsrAt(t, d, q.st, mode), maxD = Object.keys(t.dates).sort().pop();
  if (!q.time) q.time = nowHm();
  const at = toMin(q.time);
  let cand = [], sel = null;
  if (q.by === "no") sel = (all || []).find(x => x.no === q.no.replace(/^0+/, "")) || null;
  else { cand = all || []; sel = cand.find(x => x.no === Q[mode].pick) || cand.find(x => x.m >= at) || null;   /* 整天、南下北上一起列 */ }
  Q[mode].sel = sel;
  const form = `<section class="card pad form">
    <div class="f2"><div><label for="st">${esc(T(mode === "go" ? "stGo" : "stArr"))}</label><select id="st">${opts(q.st)}</select></div>
      <div><label for="date">${esc(T("date"))}</label><input id="date" type="date" min="${today()}" max="${maxD}" value="${d}"></div></div>
    ${seg("by", [["time", T("byTime")], ["no", T("byNo")]], q.by)}
    ${q.by === "time" ? `<div class="mt"><div class="now"><span class="lbl">${esc(T(mode === "go" ? "tGo" : "tArr"))}</span><button type="button" data-a="now">${esc(T("now"))}</button></div>${wheels(q.time, T(mode === "go" ? "tGo" : "tArr"))}</div>
      <div class="trainbox">${cand.length ? `<div class="trains" role="group" aria-label="${esc(T("pickTrain"))}">${cand.map(x => `<button type="button" data-no="${x.no}" data-t="${hm(x.m)}" aria-pressed="${x === sel}"><b>${hm(x.m)}</b><small>${esc(x.no)}・${esc(mode === "go" ? T("to", { x: nm(ST[x.to]) }) : T("from", { x: nm(ST[x.from]) }))}</small></button>`).join("")}</div>` : ""}</div>`
      : `<div class="mt"><label for="no">${esc(T("no"))}</label><input id="no" type="text" inputmode="numeric" maxlength="4" placeholder="${esc(T("noPh"))}" value="${esc(q.no)}"></div>`}
  </section>`;
  const rest = x => `${form}<div class="rest">${x}</div>`;
  if (!all) return rest(msg(T("noDate")));
  if (!sel) return rest(msg(q.by === "no" ? (q.no ? T("noTrain", { no: q.no, st: nm(st) }) : T("enterNo")) : T("noMore")) + busHolder(q.st));
  const ch = meta.changes && meta.changes[d], pad4 = sel.no.padStart(4, "0"), changed = ch && (ch.mod.includes(pad4) || ch.add.includes(pad4));
  const isFav = S.favs.some(f => f.m === mode && f.st === q.st && f.no === sel.no);
  const hero = `<section class="card hero"><div><small>${esc(T(mode === "go" ? "heroGo" : "heroArr", { st: nm(st) }))}</small><div class="big">${hm(sel.m)}</div><div class="sub"><b>${esc(T("trainNo", { no: sel.no }))}</b>　${esc(nm(ST[sel.from]))} → ${esc(nm(ST[sel.to]))}</div>${changed ? `<div class="chg">${esc(T("changed"))}</div>` : ""}${t.src === "general" && (wday(d) > 4 || isHoliday(d)) ? `<div class="gen">${esc(T("general"))}</div>` : ""}</div>
    <button type="button" class="star" data-a="fav" aria-pressed="${isFav}" aria-label="${esc(T(isFav ? "favOff" : "favOn"))}">${svg("fav")}</button></section>`;
  return rest(hero + railHtml(mode, q, st, d, sel, tra, metro) + busHolder(q.st));
}

const msg = t => `<div class="card pad"><p class="msg">${esc(t)}</p></div>`;
const busHolder = st => `<div class="busbox" data-bus="${st}"></div>`;

function railHtml(mode, q, st, d, sel, tra, metro) {
  if (!st.rail.length) return `<div class="card pad"><p class="msg">${esc(T("noRail", { st: nm(st) }))}</p></div>`;
  const cur = st.rail.find(r => r.line === q.line[q.st]) || st.rail[0], L = LINES[cur.line];
  const sta = cur.sys === "TRA" ? staOf(q, q.st) : "", pickSta = cur.sys === "TRA" && tra.st[cur.st].dates[d] != null ? staHtml(tra, cur.st, d, mode, sta) : "";
  const left = `<div><div class="lines">${st.rail.map(r => lineChip(r.line, r === cur, `data-line="${r.line}" aria-pressed="${r === cur}"`)).join("")}</div>${cur.zh ? `<p class="hint">${esc(nm(cur))}</p>` : ""}</div>`;
  const walk = st.walk ? `<p class="hint">${esc(T("walkTo"))} ${st.walk.map(w => lineChip(w.line, true) + " " + esc(nm(w))).join("、")}</p>` : "";
  const wrap = body => `<section class="card pad rail" style="--lc:${L.color};--rc:${L.color};--li:${L.ink || "#fff"}"><h2>${esc(T(mode === "go" ? "railGo" : "railArr"))}</h2>${pickSta ? `<div class="railhead">${left}${pickSta}</div>` : left}${walk}<div class="railbody">${body}</div></section>`;
  if (cur.sys === "TMRT") return wrap(freqHtml(metro.freq.TMRT, d, sel.m, mode));
  const groups = railGroups(cur, d, mode, tra, metro, sta);
  if (!groups) return wrap(`<p class="msg">${esc(T("noDate"))}</p>`);
  if (cur.sys === "TYMC" && cur.st === "A1" && mode === "go") return wrap(`<p class="msg">${esc(T("terminal"))}</p>`);
  const here = traName(tra, cur.st), far = sta && traName(tra, sta);
  if (!groups.length) return wrap(`<p class="msg">${esc(sta ? T("noDirect", { a: mode === "go" ? far : here, b: mode === "go" ? here : far }) : T("noRailToday"))}</p>`);
  const g = groups.find(x => x.key === String(q.ld[cur.line + q.st])) || groups[0], p = pick(g.list, sel.m, mode, S.cfg.walkMin, cur.sys === "TRA");
  const row = (x, extra = "") => { const k = grade(x.gap); return `<li class="${k}${extra}"><i></i><div class="tm">${hm(sta && mode === "go" ? x.s : x.m)}${sta ? `<small>${esc(T("dep", { x: mode === "go" ? far : here }))}</small>` : ""}</div><div class="to">${sta ? `<b>${hm(mode === "go" ? x.m : x.s)}</b> ${esc(T("arrive", { x: mode === "go" ? here : far }))}` : esc(x.to)}${x.tag ? `<small>${esc(x.tag)}${x.no ? "・" + esc(x.no) : ""}</small>` : ""}${mode === "arr" && x.m === p.last.m && x.gap >= 0 ? `<small class="lastt">${esc(T("last"))}</small>` : ""}</div><div class="gap"><b>${esc(gapText(x.gap, mode))}</b><small>${esc(T("g." + k))}</small></div></li>`; };
  const hsr = `<li class="hsr"><i></i><div class="tm">${hm(sel.m)}</div><div class="to">${esc(T(mode === "go" ? "hsrDep" : "hsrArr", { no: sel.no }))}</div></li>`;
  const before = p.rows.filter(x => mode === "go" ? x.gap >= 0 : x.gap < 0), after = p.rows.filter(x => !before.includes(x));
  const shown = p.best && p.rows.some(x => x.m === p.best.m), bestHtml = p.best && !shown ? row(p.best, " best") + `<li class="dots"><i></i></li>` : "";
  const list = mode === "go" ? (bestHtml + before.map(x => row(x, shown && x.m === p.best.m ? " best" : "")).join("") + hsr + after.map(x => row(x)).join(""))
    : (before.map(x => row(x)).join("") + hsr + after.map(x => row(x, shown && x.m === p.best.m ? " best" : "")).join("") + (bestHtml ? `<li class="dots"><i></i></li>` + row(p.best, " best") : ""));
  // 時間不夠走路而沒列的台鐵也要講,不然會以為漏了車
  const near = cur.sys === "TRA" ? g.list.map(x => ({ ...x, gap: mode === "go" ? sel.m - x.m : x.m - sel.m })).filter(x => x.gap >= 0 && x.gap < S.cfg.walkMin).sort((x, y) => y.gap - x.gap)[0] : null;
  const skip = near ? `<p class="hint">${esc(T(mode === "go" ? "skipGo" : "skipArr", { no: near.no, t: hm(near.m), n: near.gap, w: S.cfg.walkMin }))}</p>` : "";
  const none = mode === "arr" && !p.best ? `<p class="msg warn">${esc(T("missedLast", { t: hm(p.last.m) }))}</p>` : mode === "go" && !p.best ? `<p class="msg warn">${esc(T("tooEarly"))}</p>` : "";
  const sum = p.best ? `<p class="sum">${esc(bestText(mode, p.best, here, far))}</p>` : "";
  return wrap(`${groups.length > 1 ? seg("ld", groups.map(x => [x.key, x.label]), g.key) : ""}${sum}${none}${p.rows.length ? `<ol class="track">${list}</ol>` : ""}${skip}<p class="hint">${esc(T("walkNote", { n: S.cfg.walkMin }))}</p>`);
}
const bestText = (mode, b, here, far) => far ? T(mode === "go" ? "bestGoS" : "bestArrS", { s: hm(b.s), t: hm(b.m), n: b.gap, here, far }) : T(mode === "go" ? "bestGo" : "bestArr", { t: hm(b.m), n: b.gap });
// 選車站的滾輪:第一個是「不指定」,接著是當天有直達車的站,由近到遠
function staHtml(tra, code, d, mode, sta) {
  const M = new Map();
  for (const r of onDay(tra.st[code], d) || []) { const at = mode === "go" ? r[5] : r[6], a = r[mode === "go" ? 7 : 8]; if (at == null) continue; for (let i = 0; i < a.length; i += 2) { const c = code4(a[i]); if (!M.has(c)) M.set(c, { c, t: [] }); M.get(c).t.push(Math.abs(at - a[i + 1])); } }
  if (sta && !M.has(sta)) M.set(sta, { c: sta, t: [0] });
  const all = [...M.values()].map(x => ({ ...x, k: x.t.sort((p, q) => p - q)[x.t.length >> 1] })).sort((p, q) => p.k - q.k);
  const L = ["-", ...all.map(x => x.c)], cur = Math.max(0, L.indexOf(sta || "-")), name = c => c === "-" ? T("staAny") : traName(tra, c), label = T(mode === "go" ? "staGo" : "staArr");
  return `<div class="sta"><span class="lbl">${esc(label)}</span><div class="wheels"><div class="wheel" data-w="sta" data-cur="${L[cur]}" tabindex="0" role="spinbutton" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="${L.length - 1}" aria-valuenow="${cur}" aria-valuetext="${esc(name(L[cur]))}">${L.map((c, i) => `<span data-v="${c}"${i === cur ? ' class="on"' : ""}>${esc(name(c))}</span>`).join("")}</div></div></div>`;
}
const gapText = (g, mode) => g < 0 ? T(mode === "go" ? "lateBy" : "leftBy", { n: -g }) : T(mode === "go" ? "earlyBy" : "waitBy", { n: g });

function freqHtml(f, d, at, mode) {
  const e = f.list.find(x => runs(x[0], d)), h = e && e[1].find(x => at >= x[0] && at < x[1]);
  const t = h ? T("every", { n: h[2] === h[3] ? h[2] : `${h[2]}–${h[3]}` }) : T("noFreq");
  return `<p class="sum">${esc(t)}</p><p class="hint">${esc(T("tmrt", { a: hm(f.first), b: hm(f.last) }))}</p>${mode === "arr" && at + S.cfg.walkMin > f.last ? `<p class="msg warn">${esc(T("missedLast", { t: hm(f.last) }))}</p>` : ""}`;
}

// ---------- 接駁車、客運、公車 ----------
const KINDS = ["shuttle", "coach", "bus"];
let busQ = "", mapM = null, mapF = null, mapZ = 1, mapOff = [0, 0];
async function viewBus() {
  const top = seg("view", [["map", T("segMap")], ["list", T("segBus")]], S.bus.view);
  if (S.bus.view !== "list") return top + viewMap();
  return `${top}<section class="card pad form"><div class="f2"><div><label for="st">${esc(T("stBus"))}</label><select id="st">${opts(S.bus.st)}</select></div>
    <div><label for="busq">${esc(T("busFind"))}</label><input id="busq" type="search" placeholder="${esc(T("busPh"))}" value="${esc(busQ)}"></div></div></section>${railChips(ST[S.bus.st])}${busHolder(S.bus.st)}`;
}
// ---------- 捷運路網圖:拖曳移動、兩指或按鈕縮放、點車站看轉乘 ----------
function viewMap() {
  if (!MAPS[S.bus.city]) S.bus.city = "tp";
  mapM = build(S.bus.city, ZH); mapF = null;
  const M = mapM.M;
  return `${seg("city", Object.keys(MAPS).map(k => [k, nm(MAPS[k])]), S.bus.city)}
    <section class="card mapcard"><div class="mapbox" id="mapbox" tabindex="0" aria-label="${esc(T("segMap"))}">${mapSvg()}</div>
      <div class="mapbtn"><button type="button" data-z="1.35" aria-label="${esc(T("zoomIn"))}">＋</button><button type="button" data-z="0.74" aria-label="${esc(T("zoomOut"))}">－</button><button type="button" data-z="all" aria-label="${esc(T("zoomAll"))}">${svg("all")}</button><button type="button" data-z="full" aria-label="${esc(T("full"))}">${svg("full")}</button></div>
      <div class="mapinfo" id="mapinfo" aria-live="polite" hidden></div></section>
    <div class="lines legend">${M.focus.map(k => { const l = M.lines[k]; return `<button type="button" class="line" data-lf="${k}" aria-pressed="false" style="--lc:${l.color}">${esc(nm(l))}</button>`; }).join("")}</div>
    <p class="hint mapnote"><i class="hs"></i>${esc(T("mapHsr"))}${M.link ? `<i class="wk"></i>${esc(T("mapWalk"))}` : ""}<br>${esc(T("mapNote"))}</p>`;
}
const mapSvg = () => draw2(mapM, ZH, { title: `${nm(mapM.M)} ${T("segMap")}`, more: T("moreA") }, mapF ? [mapF] : undefined);
const mapFit = b => Math.min(b.clientWidth / (mapM.box[2] - mapM.box[0]), b.clientHeight / (mapM.box[3] - mapM.box[1]));
function mapZoom(z, cx, cy) {                                            // cx、cy:縮放時不動的那一點
  const b = $("mapbox"), s = b.firstElementChild, o = mapZ;
  cx ??= b.clientWidth / 2; cy ??= b.clientHeight / 2;
  const px = b.scrollLeft + cx - mapOff[0], py = b.scrollTop + cy - mapOff[1];
  mapZ = Math.min(2.4, Math.max(mapFit(b), z));
  const w = (mapM.box[2] - mapM.box[0]) * mapZ, h = (mapM.box[3] - mapM.box[1]) * mapZ;
  mapOff = [Math.max(0, (b.clientWidth - w) / 2), Math.max(0, (b.clientHeight - h) / 2)];   // 圖比框小時置中
  s.style.cssText = `width:${w}px;height:${h}px;margin:${mapOff[1]}px 0 0 ${mapOff[0]}px`;
  b.scrollLeft = px * mapZ / o + mapOff[0] - cx; b.scrollTop = py * mapZ / o + mapOff[1] - cy;
}
function mapTo(n) { const b = $("mapbox"); b.scrollLeft = (n.x - mapM.box[0]) * mapZ + mapOff[0] - b.clientWidth / 2; b.scrollTop = (n.y - mapM.box[1]) * mapZ + mapOff[1] - b.clientHeight / 2; }
function initMap() {
  const b = $("mapbox"); if (!b) { document.body.classList.remove("mapfull"); return; }
  mapZ = 1; mapOff = [0, 0]; mapZoom(Math.max(.9, mapFit(b))); mapTo(mapM.byCode[mapM.M.at]);
  let two = null, drag = null, moved = false;
  const gap = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  b.addEventListener("touchstart", e => { if (e.touches.length === 2) two = { d: gap(e.touches), z: mapZ }; }, { passive: true });
  b.addEventListener("touchmove", e => { if (!two || e.touches.length !== 2) return; e.preventDefault(); const r = b.getBoundingClientRect(), t = e.touches; mapZoom(two.z * gap(t) / two.d, (t[0].clientX + t[1].clientX) / 2 - r.left, (t[0].clientY + t[1].clientY) / 2 - r.top); }, { passive: false });
  b.addEventListener("touchend", e => { if (e.touches.length < 2) two = null; });
  b.addEventListener("wheel", e => { if (!e.ctrlKey) return; e.preventDefault(); const r = b.getBoundingClientRect(); mapZoom(mapZ * (e.deltaY < 0 ? 1.15 : .87), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  b.addEventListener("pointerdown", e => { moved = false; if (e.pointerType === "mouse" && e.button === 0) drag = { x: e.clientX, y: e.clientY, l: b.scrollLeft, t: b.scrollTop }; });
  b.addEventListener("pointermove", e => { if (!drag) return; const x = e.clientX - drag.x, y = e.clientY - drag.y; if (!moved && Math.hypot(x, y) < 5) return; if (!moved) { moved = true; b.setPointerCapture(e.pointerId); } b.scrollLeft = drag.l - x; b.scrollTop = drag.t - y; });
  for (const k of ["pointerup", "pointercancel"]) b.addEventListener(k, () => { drag = null; });
  const act = e => { const m = e.target.closest("[data-map]"), s = e.target.closest("[data-n]"); if (m) { S.bus.city = m.dataset.map; save(); draw(); } else mapInfo(s ? Number(s.dataset.n) : -1); };
  b.addEventListener("click", e => { if (!moved) act(e); });
  b.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.closest("[data-n],[data-map]")) { e.preventDefault(); act(e); } });
}
function mapInfo(i) {
  const el = $("mapinfo"), n = mapM.nodes[i], b = $("mapbox"); b.querySelectorAll(".sel").forEach(x => x.classList.remove("sel"));
  el.hidden = !n; if (!n) return;
  b.querySelector(`[data-n="${i}"]`).classList.add("sel");
  const h = hsrOf(mapM, i), sub = n.names.map(x => ZH ? x.en : x.zh).join(" / ");
  el.innerHTML = `<button type="button" class="x" data-a="mapx" aria-label="${esc(T("close"))}">✕</button><b>${esc(n.names.map(nm).join(" / "))}</b><small>${esc(sub)}</small>
    <div class="lines">${n.codes.map(c => { const l = mapM.M.lines[c.line]; return `<span class="line on" style="--lc:${l.color};--li:${l.ink}">${esc(c.code)} ${esc(nm(l))}</span>`; }).join("")}</div>
    ${h ? `<div class="mapgo"><button type="button" class="btn" data-hgo="go" data-st="${h}">${esc(T("mapGo"))}</button><button type="button" class="btn" data-hgo="arr" data-st="${h}">${esc(T("mapArr"))}</button><button type="button" class="btn out" data-hgo="bus" data-st="${h}">${esc(T("segBus"))}</button></div>` : ""}`;
}
$("view").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.view) { S.bus.view = d.view; save(); draw(); }
  else if (d.city) { S.bus.city = d.city; save(); draw(); }
  else if (d.a === "mapx") mapInfo(-1);
  else if (d.lf) {                                                       // 點路線名稱:只亮這一條,再點一次恢復
    mapF = mapF === d.lf ? null : d.lf; const x = $("mapbox"), l = x.scrollLeft, t = x.scrollTop, css = x.firstElementChild.style.cssText;
    x.innerHTML = mapSvg(); x.firstElementChild.style.cssText = css; x.scrollLeft = l; x.scrollTop = t; mapInfo(-1);
    document.querySelectorAll("[data-lf]").forEach(q => q.setAttribute("aria-pressed", String(q.dataset.lf === mapF)));
  } else if (d.hgo) { S.tab = d.hgo; S[d.hgo].st = d.st; if (d.hgo === "bus") S.bus.view = "list"; save(); draw(); scrollTo(0, 0); }
  else if (d.z === "full") {
    const x = $("mapbox"), cx = (x.scrollLeft + x.clientWidth / 2) / mapZ, cy = (x.scrollTop + x.clientHeight / 2) / mapZ, on = document.body.classList.toggle("mapfull");
    b.innerHTML = svg(on ? "exit" : "full"); b.setAttribute("aria-label", T(on ? "exitFull" : "full")); mapZoom(mapZ);
    x.scrollLeft = cx * mapZ - x.clientWidth / 2; x.scrollTop = cy * mapZ - x.clientHeight / 2;
  } else if (d.z) mapZoom(d.z === "all" ? 0 : mapZ * Number(d.z));
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && document.body.classList.contains("mapfull")) document.querySelector('[data-z="full"]').click(); });
const railChips = st => st.rail.length ? `<section class="card pad"><h2>${esc(T("railHere"))}</h2><div class="lines">${st.rail.map(r => lineChip(r.line, true) + (r.zh ? `<span class="hint">${esc(nm(r))}</span>` : "")).join("")}${(st.walk || []).map(w => lineChip(w.line, true) + `<span class="hint">${esc(nm(w))} ${esc(T("walkable"))}</span>`).join("")}</div></section>` : "";
async function fillBus(tab, my) {
  const box = document.querySelector(".busbox"); if (!box) return;
  const kinds = KINDS.filter(k => S.cfg[k]);
  if (!kinds.length) { box.innerHTML = msg(T("allOff")); return; }
  let data; try { data = await load(`bus/${box.dataset.bus}.json`); } catch { if (my === token) box.innerHTML = msg(T("loadFail")); return; }
  if (my !== token) return;
  const full = tab === "bus", q = full ? busQ.trim().toLowerCase() : "", bare = !ST[box.dataset.bus].rail.length;
  box.innerHTML = kinds.map(k => {
    const L = data.routes.map((r, i) => [r, i]).filter(([r]) => r.k === k && (!q || (r.no + r.name + r.v.map(v => v[1]).join()).toLowerCase().includes(q)));
    if (!L.length) return full && !q ? `<section class="card bus k-${k}"><div class="none"><b>${esc(T("k." + k))}</b><span>${esc(T("kNone"))}</span></div></section>` : "";
    return `<details class="card bus k-${k}"${full || k === "shuttle" || bare ? " open" : ""}><summary><b>${esc(T("k." + k))}</b><small>${esc(T("routes", { n: L.length }))}</small></summary>
      ${L.map(([r, i]) => `<details class="rt" data-i="${i}"><summary><span class="no">${esc(r.no)}</span><span class="nm">${esc(r.name)}${r.p ? `<small>${esc(r.p)}</small>` : ""}</span></summary><div class="stops"></div></details>`).join("")}</details>`;
  }).join("") || msg(T("busNone"));
  box.querySelectorAll(".rt").forEach(e => e.addEventListener("toggle", () => { if (e.open) stops(e, data.routes[e.dataset.i], 0); }));
}
const HSR_STOP = /高鐵|臺北車站|臺北轉運站|南港車站|捷運南港站|南港轉運站東站|板橋車站|新北板橋公車站|板橋客運站/;
function stops(el, r, i) {
  const box = el.querySelector(".stops"), op = r.op ? `<p class="hint">${esc(T("op", { x: r.op }))}</p>` : "";
  if (!r.v.length) { box.innerHTML = `${op}<p class="msg">${esc(T("noStops"))}</p>`; return; }
  box.innerHTML = `${op}${r.v.length > 1 ? seg("v", r.v.map((v, n) => [n, T("to", { x: v[0].replace(/^往 /, "") })]), i) : ""}<ol>${r.v[i][1].split("|").map(s => `<li${HSR_STOP.test(s) ? ' class="h"' : ""}>${esc(s)}</li>`).join("")}</ol>`;
  box.querySelectorAll("[data-v]").forEach(b => b.addEventListener("click", () => stops(el, r, Number(b.dataset.v))));
}

// ---------- 常用班次 ----------
let acct = null, acctSt = { user: null };
async function viewFav() {
  startAccount();
  const g = acctSt.user && acctSt.user.google;
  const login = `<section class="card pad acctbox"><p>${esc(g ? T("signedAs", { x: acctSt.user.name || "Google" }) : T("guest"))}</p><button type="button" class="btn${g ? " out" : ""}" data-a="${g ? "logout" : "login"}">${esc(T(g ? "signOut" : "signIn"))}</button></section>`;
  if (!S.favs.length) return login + `<div class="card pad"><p class="msg">${esc(T("favEmpty"))}</p></div>`;
  const [t, metro] = await Promise.all([load("thsr.json"), load("metro.json")]), d = today(), TR = {};
  await Promise.all([...new Set(S.favs.map(f => f.st))].map(async s => { TR[s] = await loadTra(ST[s]); }));
  return login + S.favs.map((f, i) => {
    const st = ST[f.st], x = (hsrAt(t, d, f.st, f.m) || []).find(x => x.no === f.no); let line = "";
    const r = st.rail.find(r => r.line === f.line) || st.rail[0];
    if (x && r && r.sys !== "TMRT") { const tra = TR[f.st], sta = r.sys === "TRA" ? f.sta || "" : "", gs = railGroups(r, d, f.m, tra, metro, sta) || [], gr = gs.find(z => z.key === String(f.ld)) || gs[0], b = gr && pick(gr.list, x.m, f.m, S.cfg.walkMin).best; if (b) line = `${lineChip(r.line, true)} ${esc(bestText(f.m, b, traName(tra, r.st), sta && traName(tra, sta)))}`; }
    return `<section class="card fav"><button type="button" class="open" data-open="${i}"><small>${esc(T(f.m === "go" ? "heroGo" : "heroArr", { st: nm(st) }))}・${esc(T("trainNo", { no: f.no }))}</small><b>${x ? hm(x.m) : esc(T("notToday"))}</b>${x && x.m !== f.t ? `<span class="chg">${esc(T("favChg", { a: hm(f.t), b: hm(x.m) }))}</span>` : ""}<span class="ln">${line}</span></button><button type="button" class="del" data-del="${i}" aria-label="${esc(T("favOff"))}">✕</button></section>`;
  }).join("");
}
function toggleFav() {
  const m = S.tab, q = S[m], x = Q[m].sel; if (!x) return;
  const i = S.favs.findIndex(f => f.m === m && f.st === q.st && f.no === x.no);
  if (i >= 0) S.favs.splice(i, 1);
  else if (S.favs.length >= 30) { toast(T("favMax")); return; }
  else { const line = q.line[q.st] || (ST[q.st].rail[0] || {}).line || ""; S.favs.push({ m, st: q.st, no: x.no, t: x.m, line, ld: String(q.ld[line + q.st] ?? ""), sta: line === "TRA" ? staOf(q, q.st) : "" }); }
  toast(T(i >= 0 ? "favDel" : "favAdd")); changedFavs();
}
function changedFavs() { S.dirty = true; save(); draw(); startAccount(); push(); }

// 登入 Google 後,常用班次存到 Firestore 的 hsrPrefs/{uid};沒登入就只存在這台裝置
async function startAccount() {
  if (acct) return acct;
  return acct = import("./account.js?v=20261224c").then(m => { const A = m.default; A.onChange(s => { const was = JSON.stringify(acctSt.user); acctSt = s; if (JSON.stringify(s.user) !== was) { if (s.user && s.user.google) pull(A); if (S.tab === "fav") draw(); } }); A.start(); return A; }).catch(() => { acct = null; return null; });
}
const favDoc = A => { const { fb, user } = A.raw(); return fb && user && !user.isAnonymous ? { fb, uid: user.uid, ref: fb.fs.doc(fb.db, "hsrPrefs", user.uid) } : null; };
const okFav = f => f && (f.m === "go" || f.m === "arr") && ST[f.st] && /^\d{1,4}$/.test(f.no) && Number.isFinite(f.t);
async function pull(A) {
  const c = favDoc(A); if (!c) return;
  try {
    const snap = await c.fb.fs.getDoc(c.ref), cloud = snap.exists() ? (snap.data().favs || []).filter(okFav) : [];
    if (S.uid === c.uid && !S.dirty) S.favs = cloud;                      // 這台已同步過:以雲端為準(別台刪掉的也會消失)
    else if (S.uid !== c.uid) { for (const f of cloud) if (!S.favs.some(x => x.m === f.m && x.st === f.st && x.no === f.no)) S.favs.push(f); S.favs = S.favs.slice(0, 30); S.dirty = true; }
    S.uid = c.uid; save(); if (S.dirty) await push(); if (S.tab === "fav") draw();
  } catch { /* 雲端讀不到(例如規則還沒發布):先用這台裝置的 */ }
}
async function push() {
  const A = await startAccount(), c = A && favDoc(A); if (!c) return;
  try { await c.fb.fs.setDoc(c.ref, { favs: S.favs, updatedAt: c.fb.fs.serverTimestamp() }); S.uid = c.uid; S.dirty = false; save(); } catch { /* 下次再送 */ }
}

// ---------- 設定 ----------
async function viewCfg() {
  const [t, tra, metro, meta] = await Promise.all([load("thsr.json"), load("tra.json"), load("metro.json"), load("meta.json").catch(() => ({}))]);
  const ch = Object.entries(meta.changes || {}).filter(([d]) => d >= today());
  return `<section class="card pad"><h2>${esc(T("cfgShow"))}</h2>${KINDS.map(k => `<label class="chk k-${k}"><input type="checkbox" data-cfg="${k}"${S.cfg[k] ? " checked" : ""}><span>${esc(T("k." + k))}</span><small>${esc(T("kd." + k))}</small></label>`).join("")}</section>
  <section class="card pad"><h2>${esc(T("cfgWalk"))}</h2><div class="step"><button type="button" data-walk="-1" aria-label="−1">−</button><b>${esc(T("min", { n: S.cfg.walkMin }))}</b><button type="button" data-walk="1" aria-label="+1">＋</button></div><p class="hint">${esc(T("cfgWalkD"))}</p></section>
  <section class="card pad"><h2>${esc(T("cfgData"))}</h2><dl><dt>${esc(T("d.thsr"))}</dt><dd>${esc(t.updated)}</dd><dt>${esc(T("d.tra"))}</dt><dd>${esc(tra.updated)}</dd><dt>${esc(T("d.metro"))}</dt><dd>${esc(metro.updated)}</dd></dl>
    <p class="hint">${esc(meta.checked ? T("checked", { x: meta.checked }) + " " + T(ch.length ? "chgYes" : "chgNo") : T("unchecked"))}</p>${t.src === "general" ? `<p class="hint">${esc(T("general"))}</p>` : ""}${ch.slice(0, 7).map(([d, c]) => `<p class="chgrow"><b>${esc(d.slice(5).replace("-", "/"))}</b> ${[["add", c.add], ["del", c.del], ["mod", c.mod]].filter(x => x[1].length).map(([k, a]) => `${esc(T("c." + k))} ${esc(a.map(n => n.replace(/^0+/, "")).join("、"))}`).join("　")}</p>`).join("")}
    <p class="hint">${esc(T("src"))}</p></section>`;
}

// ---------- 操作 ----------
$("view").addEventListener("click", async e => {
  const b = e.target.closest("button"); if (!b) return;
  const m = S.tab, q = S[m], D = b.dataset;
  if (D.v !== undefined) return;
  if (D.by) { if (D.by === "no" && !q.no && Q[m].sel) q.no = Q[m].sel.no; q.by = D.by; }
  else if (D.no) return;                                                 // 班次列自己處理
  else if (D.line) q.line[q.st] = D.line;
  else if (D.ld) q.ld[(q.line[q.st] || ST[q.st].rail[0].line) + q.st] = D.ld;
  else if (D.walk) S.cfg.walkMin = Math.min(40, Math.max(1, S.cfg.walkMin + Number(D.walk)));
  else if (D.del) { S.favs.splice(Number(D.del), 1); return changedFavs(); }
  else if (D.open) { const f = S.favs[Number(D.open)]; S.tab = f.m; Object.assign(S[f.m], { st: f.st, by: "no", no: f.no }); if (f.line) { S[f.m].line[f.st] = f.line; if (f.ld) S[f.m].ld[f.line + f.st] = f.ld; if (f.line === "TRA") S[f.m].sta[f.st] = f.sta || "-"; } Q[f.m].date = today(); scrollTo(0, 0); }
  else if (D.a === "now") { q.time = nowHm(); Q[m].date = today(); Q[m].pick = ""; }
  else if (D.a === "fav") return toggleFav();
  else if (D.a === "login" || D.a === "logout") {
    b.disabled = true; const A = await startAccount();
    try { if (!A) throw 0; if (D.a === "login") await A.linkGoogle(); else { await push(); await A.signOut(); S.uid = ""; if (!S.dirty) S.favs = [];   /* 還沒同步成功的就留在這台裝置 */ } } catch { toast(T("signFail")); }
    if (A && D.a === "login") await pull(A);
  } else if (D.a !== "retry") return;
  const y = scrollY; save(); await draw(); if (!D.open) scrollTo(0, y);
});
$("view").addEventListener("change", e => {
  const m = S.tab, q = S[m], t = e.target;
  if (t.id === "st") { q.st = t.value; if (Q[m]) Q[m].pick = ""; }
  else if (t.id === "date") { if (!t.value) return; Q[m].date = t.value; Q[m].pick = ""; }
  else if (t.id === "no") q.no = t.value.replace(/\D/g, "");
  else if (t.dataset.cfg) { S.cfg[t.dataset.cfg] = t.checked; save(); return; }
  else return;
  save(); draw();
});
$("view").addEventListener("input", e => { if (e.target.id === "busq") { busQ = e.target.value; fillBus("bus", token); } });
window.shareState = () => { const m = S.tab === "arr" ? "arr" : "go", x = Q[m].sel; return { m, st: S[m].st, no: x ? x.no : "", d: Q[m].date }; };
save(); draw();
if (S.uid || S.dirty) startAccount();
