// 比價單價王:比單價、我的紀錄、大家的價格
import { BIG, SMALL, SMALL_GROUPS, rank, unitPrice, normOpt, normName, money } from "./up-calc.js?v=20261216";
import { createLocalStore, takeLocalRecords, clearLocalRecords } from "./up-store-local.js?v=20261216";

var T = function (k, v) { return window.I18N ? I18N.t(k, v) : k; };
var $ = function (id) { return document.getElementById(id); };
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function say(msg, ms) { if (window.toast) window.toast(msg, ms); }
var LOCALE = { "zh-Hant": "zh-TW", "zh-Hans": "zh-CN", en: "en-US", ja: "ja-JP", ko: "ko-KR" }[window.I18N ? I18N.lang : "zh-Hant"] || "zh-TW";
function day(t) { return new Date(t).toLocaleDateString(LOCALE, { year: "numeric", month: "numeric", day: "numeric" }); }
// 「每包」這類說法用單數(英文 pack 而不是 packs);沒有單數字串的語言就用一般名稱
function buOne(k) { var s = T("up.bu1." + k); return s === "up.bu1." + k ? T("up.bu." + k) : s; }
function errText(e) { return (e && (e.code || e.message)) || String(e); }

var store = createLocalStore(), records = [], shared = null, tab = "compare";

// ---------- 比較草稿(存在本機,重新整理不會不見) ----------
var DRAFT_KEY = "up-draft";
// 新組合沿用上一個組合的單位,比較同一種商品時不用每次重選
function blankOpt(prev) { return { price: "", n: "", bu: prev ? prev.bu : "pc", qty: "", su: prev ? prev.su : "g", brand: "", place: "" }; }
function blankDraft() { return { id: null, name: "", opts: [blankOpt(), blankOpt()], createdAt: null, pub: null, dirty: false }; }
var draft = (function () {
  try {
    var d = JSON.parse(localStorage.getItem(DRAFT_KEY));
    if (d && Array.isArray(d.opts) && d.opts.length) {
      d.opts = d.opts.map(normOpt);
      while (d.opts.length < 2) d.opts.push(blankOpt(d.opts[0]));
      return Object.assign(blankDraft(), d);
    }
  } catch (e) {}
  return blankDraft();
})();
function keepDraft() { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch (e) {} }

// ---------- 小元件 ----------
function opt(v, sel, label) { return '<option value="' + v + '"' + (v === sel ? " selected" : "") + ">" + esc(label) + "</option>"; }
function bigSelect(sel) { return BIG.map(function (k) { return opt(k, sel, T("up.bu." + k)); }).join(""); }
function smallSelect(sel) {
  return opt("", sel, T("up.su.none")) + SMALL_GROUPS.map(function (g) {
    return '<optgroup label="' + esc(T("up.g." + g)) + '">' + SMALL.filter(function (u) { return u[1] === g; }).map(function (u) {
      return opt(u[0], sel, T("up.su." + u[0]));
    }).join("") + "</optgroup>";
  }).join("");
}
var CROWN = '<svg class="crown" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5z"/></svg>';
function perLabel(up, o) { return up.group === "each" ? T("up.perBig", { bu: buOne(o.bu) }) : T("up.per." + up.group, { u: T("up.su." + o.su) }); }
// 包裝:「12 包 × 100 抽」;沒填小單位時只有「10 顆」
function packText(o) {
  var s = (o.n || "1") + " " + T("up.bu." + o.bu);
  if (o.su) s += " × " + o.qty + " " + T("up.su." + o.su);
  return s;
}
// 最划算的組合寫成一句話:在好市多買的五月花衛生紙(24 包 × 110 抽)最便宜
function bestLine(rec) {
  var opts = rec.opts.map(normOpt), r = rank(opts);
  if (!r.best.length) return "";
  var o = opts[r.best[0]], up = r.rows[r.best[0]].up;
  var v = { place: esc(o.place), item: esc((o.brand ? o.brand + " " : "") + rec.name), pack: esc(packText(o)) };
  return '<span class="best1">' + CROWN + " " + T(o.place ? "up.bestAt" : "up.bestNoPlace", v) + "</span>" +
    '<span class="best2">' + esc(perLabel(up, o)) + ' <span class="v">$' + money(up.value) + "</span></span>";
}
function optTable(raw) {
  var opts = raw.map(normOpt), r = rank(opts);
  return '<div class="tscroll"><table class="otab"><thead><tr><th>' + esc(T("up.brandCol")) + "</th><th>" + esc(T("up.placeCol")) + "</th><th>" + esc(T("up.price")) +
    "</th><th>" + esc(T("up.packCol")) + '</th><th class="n">' + esc(T("up.upCol")) + "</th></tr></thead><tbody>" +
    opts.map(function (o, i) {
      var row = r.rows[i];
      return '<tr class="' + (row.best ? "win" : "") + '"><td>' + esc(o.brand || "—") + "</td><td>" + esc(o.place || "—") + "</td><td>$" + esc(o.price) + "</td><td>" + esc(packText(o)) +
        '</td><td class="n">' + (row.up ? (row.mismatch ? "—" : (row.best ? CROWN + " " : "") + esc(perLabel(row.up, o)) + " $" + money(row.up.value)) : "—") + "</td></tr>";
    }).join("") + "</tbody></table></div>";
}

// ---------- 比單價 ----------
function renderCompare() {
  $("pname").value = draft.name;
  var st = $("cmpState");
  if (draft.id) { st.className = "chip"; st.textContent = T("up.editing", { d: day(draft.createdAt || Date.now()) }); }
  else { st.className = "chip new"; st.textContent = T("up.newItem"); }
  renderOpts();
  if (!$("hist").hidden) renderHist();
}
function renderOpts() {
  var many = draft.opts.length > 2;
  $("opts").innerHTML = draft.opts.map(function (o, i) {
    var n = i + 1;
    function field(cls, f, label, attrs, val) {
      return '<label class="f ' + cls + '"><span class="lbl">' + label + '</span><input data-f="' + f + '" autocomplete="off" ' + attrs + ' value="' + esc(val) + '"></label>';
    }
    return '<div class="opt" data-i="' + i + '">' +
      '<div class="oh"><b>' + esc(T("up.opt", { n: n })) + "</b>" +
      (many ? '<button type="button" class="x" data-act="rm" aria-label="' + esc(T("up.remove", { n: n })) + '">×</button>' : "") + "</div>" +
      '<div class="og">' +
      field("c-brand", "brand", esc(T("up.brand")), 'maxlength="30" placeholder="' + esc(T("up.brandPh")) + '"', o.brand) +
      field("c-place", "place", esc(T("up.place")), 'maxlength="40" placeholder="' + esc(T("up.placePh")) + '"', o.place) +
      field("c-price", "price", esc(T("up.price")), 'class="money" inputmode="decimal" placeholder="$"', o.price) +
      field("c-n", "n", esc(T("up.n")), 'class="money" inputmode="decimal" placeholder="1"', o.n) +
      '<label class="f c-bu"><span class="lbl">' + esc(T("up.bu")) + '</span><select data-f="bu">' + bigSelect(o.bu) + "</select></label>" +
      field("c-qty", "qty", '<span class="perbu">' + esc(T("up.qty", { bu: buOne(o.bu) })) + "</span>", 'class="money" inputmode="decimal"' + (o.su ? "" : " disabled"), o.qty) +
      '<label class="f c-su"><span class="lbl">' + esc(T("up.su")) + '</span><select data-f="su">' + smallSelect(o.su) + "</select></label>" +
      '</div><div class="res" aria-live="polite"></div></div>';
  }).join("");
  renderResults();
}
function renderResults() {
  var r = rank(draft.opts), cards = $("opts").children;
  r.rows.forEach(function (row, i) {
    var card = cards[i], box = card.querySelector(".res");
    card.classList.toggle("win", !!row.best && r.valid >= 2);
    if (!row.up) { box.innerHTML = "<span>" + esc(T("up.incomplete")) + "</span>"; return; }
    var o = draft.opts[i];
    var head = "<span>" + esc(perLabel(row.up, o)) + '</span><span class="upv">$' + money(row.up.value) + "</span>" +
      (o.su && row.up.each !== row.up.value && (Number(o.n) || 1) > 1 ? '<span class="sub">' + esc(T("up.perBig", { bu: buOne(o.bu) })) + " $" + money(row.up.each) + "</span>" : "");
    if (row.mismatch) box.innerHTML = head + '<span class="tag bad">' + esc(T("up.mismatch")) + "</span>";
    else if (r.valid < 2) box.innerHTML = head;
    else if (row.best) box.innerHTML = head + '<span class="tag best">' + CROWN + " " + esc(T("up.best")) + "</span>";
    else box.innerHTML = head + '<span class="tag more">' + esc(T("up.more", { p: row.pct < 10 ? row.pct.toFixed(1) : Math.round(row.pct) })) + "</span>";
  });
}
function touch() { draft.dirty = true; keepDraft(); }

$("pname").addEventListener("input", function () { draft.name = this.value; touch(); if (!$("hist").hidden) renderHist(); });
$("opts").addEventListener("input", function (e) {
  var f = e.target.dataset.f, card = e.target.closest(".opt");
  if (!f || !card) return;
  var o = draft.opts[+card.dataset.i];
  o[f] = e.target.value;
  if (f === "bu") card.querySelector(".perbu").textContent = T("up.qty", { bu: buOne(o.bu) });
  if (f === "su") card.querySelector("[data-f=qty]").disabled = !o.su;
  touch(); renderResults();
});
// 品牌、地點填完(離開欄位)後,自動帶到其他還空著的組合;已經有填的不動
$("opts").addEventListener("change", function (e) {
  var f = e.target.dataset.f, card = e.target.closest(".opt");
  if ((f !== "brand" && f !== "place") || !card) return;
  var v = e.target.value.trim(), from = +card.dataset.i, cards = $("opts").children;
  if (!v) return;
  draft.opts.forEach(function (o, i) {
    if (i === from || o[f].trim()) return;
    o[f] = v;
    cards[i].querySelector("[data-f=" + f + "]").value = v;
  });
  touch();
});
$("opts").addEventListener("click", function (e) {
  var b = e.target.closest("[data-act=rm]");
  if (!b) return;
  draft.opts.splice(+b.closest(".opt").dataset.i, 1);
  touch(); renderOpts();
  var first = $("opts").querySelector("input"); if (first) first.focus();
});
$("addOpt").addEventListener("click", function () {
  draft.opts.push(blankOpt(draft.opts[draft.opts.length - 1]));
  touch(); renderOpts();
  var cards = $("opts").children; cards[cards.length - 1].querySelector("input").focus();
});

function confirmDiscard() { return !draft.dirty || confirm(T("up.confirmNew")); }
function startDraft(d) { draft = Object.assign(blankDraft(), d || {}); keepDraft(); renderCompare(); }
$("newBtn").addEventListener("click", function () { if (confirmDiscard()) { startDraft(); $("pname").focus(); } });
// 範例:同一種衛生紙、不同品牌和包裝(價格僅供示意)
$("exampleBtn").addEventListener("click", function () {
  if (!confirmDiscard()) return;
  startDraft({ name: T("up.exampleName"), opts: [
    { price: "239", n: "12", bu: "pack", qty: "100", su: "draw", brand: T("up.ex.b1"), place: T("up.ex.p1") },
    { price: "499", n: "24", bu: "pack", qty: "110", su: "draw", brand: T("up.ex.b2"), place: T("up.ex.p2") }
  ] });
  say(T("up.exampleToast"), 4000);
});
// 清除:欄位回到預設,但仍是同一筆紀錄(編輯中的話,儲存會覆蓋那一筆)
$("clearBtn").addEventListener("click", function () {
  if (!confirmDiscard()) return;
  startDraft({ id: draft.id, createdAt: draft.createdAt, pub: draft.pub });
});

$("saveBtn").addEventListener("click", async function () {
  var name = draft.name.trim();
  if (!name) { say(T("up.e.name")); $("pname").focus(); return; }
  var opts = draft.opts.filter(function (o) { return o.price || o.qty || o.n || o.brand || o.place; });
  if (!opts.some(unitPrice)) { say(T("up.e.opt")); return; }
  var btn = this; btn.disabled = true;
  try {
    var id = await store.save({ id: draft.id, name: name, opts: opts, createdAt: draft.createdAt, pub: draft.pub });
    records = await store.list();
    var saved = records.find(function (r) { return r.id === id; }) || {};
    draft.id = id; draft.createdAt = saved.createdAt || Date.now(); draft.pub = saved.pub || null; draft.dirty = false;
    keepDraft(); renderCompare(); renderRecords(); shared = null;
    say(T("up.saved"));
  } catch (e) { say(T("up.saveFail", { e: errText(e) }), 5000); }
  finally { btn.disabled = false; }
});

// 紀錄:同名商品的歷史比較;沒填名稱時列最近幾筆
$("histBtn").addEventListener("click", function () {
  var open = $("hist").hidden;
  $("hist").hidden = !open; this.setAttribute("aria-expanded", open);
  if (open) renderHist();
});
function renderHist() {
  var key = normName(draft.name), list, ttl;
  if (key) { list = records.filter(function (r) { return normName(r.name) === key; }); ttl = T("up.histTtl", { name: esc(draft.name.trim()) }); }
  else { list = records.slice(0, 5); ttl = esc(T("up.histRecent")); }
  $("hist").innerHTML = "<h3>" + ttl + "</h3>" + (list.length ? recItems(list, "hist") : '<div class="empty">' + esc(T("up.histEmpty")) + "</div>");
}

// ---------- 紀錄清單(我的紀錄、歷史、大家的價格共用) ----------
function recItems(list, kind) {
  var mine = {};
  records.forEach(function (r) { if (r.pub) mine[r.pub] = true; });
  return list.map(function (r) {
    var acts = kind === "browse"
      ? '<button type="button" class="btn small" data-act="use">' + esc(T("up.use")) + "</button>"
      : '<button type="button" class="btn small" data-act="edit">' + esc(kind === "hist" ? T("up.load") : T("up.edit")) + "</button>" +
        (kind === "rec" ? '<button type="button" class="btn small danger" data-act="del">' + esc(T("up.del")) + "</button>" : "");
    return '<div class="rec" data-id="' + esc(r.id) + '" data-kind="' + kind + '"><div class="rh"><div class="main"><b>' + esc(r.name) +
      (kind === "browse" && mine[r.id] ? '<span class="chip">' + esc(T("up.mine")) + "</span>" : "") + "</b>" +
      '<span class="sum">' + bestLine(r) + '</span><span class="date">' + day(r.updatedAt) + "</span></div>" +
      '<button type="button" class="btn small" data-act="exp" aria-expanded="false">' + esc(T("up.expand")) + "</button></div>" +
      '<div class="rd" hidden>' + optTable(r.opts) + '<div class="btns">' + acts + "</div></div></div>";
  }).join("");
}
function findRec(el) {
  var id = el.closest(".rec").dataset.id, kind = el.closest(".rec").dataset.kind;
  return (kind === "browse" ? shared || [] : records).find(function (r) { return r.id === id; });
}
async function onListClick(e) {
  var b = e.target.closest("[data-act]");
  if (!b || !b.closest(".rec")) return;
  var act = b.dataset.act, r = findRec(b);
  if (act === "exp") {
    var rd = b.closest(".rec").querySelector(".rd"), open = rd.hidden;
    rd.hidden = !open; b.setAttribute("aria-expanded", open); b.textContent = T(open ? "up.collapse" : "up.expand");
    return;
  }
  if (!r) return;
  if (act === "edit") {
    if (!confirmDiscard()) return;
    startDraft({ id: r.id, name: r.name, opts: r.opts.map(normOpt), createdAt: r.createdAt, pub: r.pub });
    while (draft.opts.length < 2) draft.opts.push(blankOpt(draft.opts[0]));
    renderCompare(); showTab("compare");
  } else if (act === "use") {
    if (!confirmDiscard()) return;
    startDraft({ name: r.name, opts: r.opts.map(normOpt), dirty: true });
    draft.opts.push(blankOpt(draft.opts[draft.opts.length - 1]));
    keepDraft(); renderCompare(); showTab("compare");
    say(T("up.used"), 3500);
  } else if (act === "del") {
    if (!confirm(T("up.confirmDel", { name: r.name }))) return;
    try {
      await store.remove(r);
      records = records.filter(function (x) { return x.id !== r.id; });
      if (draft.id === r.id) { draft.id = null; draft.pub = null; draft.createdAt = null; keepDraft(); renderCompare(); }
      renderRecords(); shared = null;
      say(T("up.deleted"));
    } catch (e2) { say(T("up.saveFail", { e: errText(e2) }), 5000); }
  }
}
["recList", "hist", "brList"].forEach(function (id) { $(id).addEventListener("click", onListClick); });

function match(list, q) {
  q = normName(q);
  return q ? list.filter(function (r) { return normName(r.name).indexOf(q) >= 0 || r.opts.some(function (o) { return normName(o.place).indexOf(q) >= 0 || normName(o.brand).indexOf(q) >= 0; }); }) : list;
}
function renderRecords() {
  var sw = $("shareSw");
  sw.checked = store.getShare(); sw.disabled = !store.canShare;
  var list = match(records, $("recQ").value);
  $("recList").innerHTML = !records.length ? '<div class="empty">' + esc(T("up.recEmpty")) + "</div>"
    : !list.length ? '<div class="empty">' + esc(T("up.recNone")) + "</div>"
    : '<p class="hint" style="margin:0">' + esc(T("up.count.n", { n: list.length })) + "</p>" + recItems(list, "rec");
}
$("recQ").addEventListener("input", renderRecords);
$("shareSw").addEventListener("change", async function () {
  var on = this.checked, sw = this; sw.disabled = true;
  try { await store.setShare(on); records = await store.list(); shared = null; say(T(on ? "up.shareOn" : "up.shareOff")); }
  catch (e) { sw.checked = !on; say(T("up.shareFail", { e: errText(e) }), 5000); }
  finally { sw.disabled = !store.canShare; renderRecords(); }
});

// ---------- 大家的價格 ----------
async function loadBrowse(force) {
  if (!store.canShare) { $("brList").innerHTML = '<div class="empty">' + esc(T("up.brLocal")) + "</div>"; return; }
  if (shared && !force) return renderBrowse();
  $("brList").innerHTML = '<div class="empty">' + esc(T("up.loading")) + "</div>";
  try { shared = await store.browse(); renderBrowse(); }
  catch (e) { $("brList").innerHTML = '<div class="empty">' + esc(T("up.brFail", { e: errText(e) })) + "</div>"; }
}
function renderBrowse() {
  var list = match(shared || [], $("brQ").value);
  $("brList").innerHTML = list.length ? recItems(list, "browse") : '<div class="empty">' + esc(T("up.brEmpty")) + "</div>";
}
$("brQ").addEventListener("input", function () { if (shared) renderBrowse(); });
$("brRefresh").addEventListener("click", function () { loadBrowse(true); });

// ---------- 分頁籤 ----------
function showTab(t) {
  tab = t;
  document.querySelectorAll("[data-tab]").forEach(function (b) {
    var on = b.dataset.tab === t;
    b.setAttribute("aria-selected", on);
    $("p-" + b.dataset.tab).hidden = !on;
  });
  if (location.hash.slice(1) !== t) history.replaceState(null, "", t === "compare" ? location.pathname : "#" + t);
  if (t === "records") renderRecords();
  if (t === "browse") loadBrowse(false);
}
document.querySelector(".tabs").addEventListener("click", function (e) { var b = e.target.closest("[data-tab]"); if (b) showTab(b.dataset.tab); });
document.querySelector(".tabs").addEventListener("keydown", function (e) {
  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
  var tabs = ["compare", "records", "browse"], i = tabs.indexOf(tab) + (e.key === "ArrowRight" ? 1 : -1);
  showTab(tabs[(i + 3) % 3]); $("t-" + tab).focus();
});

// ---------- 帳號 ----------
var G_ICON = '<svg class="g" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
function renderAcct() {
  var box = $("acct");
  if (store.mode === "local") { box.innerHTML = '<div class="banner">' + esc(T("up.local")) + "</div>"; return; }
  var u = store.me();
  if (u && u.google) {
    box.innerHTML = '<div class="card acct"><div class="row"><span class="small">' + esc(T("up.login.done", { g: u.google })) +
      '</span><button type="button" class="btn small" data-act="logout">' + esc(T("up.logout")) + "</button></div></div>";
    return;
  }
  box.innerHTML = '<div class="card acct"><h2>' + esc(T("up.login.ttl")) + "</h2><ul><li>" + esc(T("up.login.b1")) + "</li><li>" + esc(T("up.login.b2")) +
    "</li><li>" + esc(T("up.login.b3")) + '</li></ul><div class="row"><span class="small muted">' + esc(T("up.login.guest")) +
    '</span><button type="button" class="btn gbtn" data-act="google">' + G_ICON + esc(T("up.login.btn")) + "</button></div></div>";
}
$("acct").addEventListener("click", async function (e) {
  var b = e.target.closest("[data-act]");
  if (!b) return;
  b.disabled = true;
  try {
    if (b.dataset.act === "google") {
      var r = await store.linkGoogle();
      if (!r) return;
      say(r.switched ? T("up.login.switched", { n: r.moved }) : T("up.login.linked"), 4000);
    } else {
      await store.signOut();
      say(T("up.loggedOut"));
    }
    records = await store.list(); shared = null;
    renderAcct(); renderRecords(); if (!$("hist").hidden) renderHist();
  } catch (err) { say(T("up.login.fail", { e: errText(err) }), 5000); }
  finally { b.disabled = false; }
});

// ---------- 啟動:先用本機畫面,再連雲端;雲端規則還沒開通就留在本機模式 ----------
renderCompare();
renderAcct();
showTab(["records", "browse"].indexOf(location.hash.slice(1)) >= 0 ? location.hash.slice(1) : "compare");

(async function boot() {
  records = await store.list();
  try {
    var cfg = (await import("./split-config.js?v=20261216")).firebaseConfig;
    if (!cfg || !cfg.apiKey) throw new Error("no config");
    var cloud = await (await import("./up-store-cloud.js?v=20261224c")).createCloudStore(cfg);
    await Promise.race([
      cloud.start().then(function () { return cloud.probe(); }),
      new Promise(function (_, rej) { setTimeout(function () { rej(new Error("timeout")); }, 10000); })
    ]);
    var local = takeLocalRecords();
    if (local.length) { await cloud.importMany(local); clearLocalRecords(); }
    store = cloud;
    records = await store.list();
  } catch (e) {
    if (window.console) console.info("比價單價王:使用本機模式", errText(e));
  }
  renderAcct(); renderRecords();
  if (!$("hist").hidden) renderHist();
  if (tab === "browse") loadBrowse(true);
})();
