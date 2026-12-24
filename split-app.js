// 分帳頁面:入口(建立/加入/我的計畫)與計畫頁(項目/結算/成員)
import { firebaseConfig } from "./split-config.js?v=20261214";
import { balances, settle, toCents, fmt } from "./split-calc.js?v=20261214";
import { PLAN_DAYS, KEEP_DAYS, MAX_MEMBERS, QUOTA_GOOGLE, normCode, validCode, quotaFor } from "./split-store-util.js?v=20261214";

var app = document.getElementById("app");
var T = function (k, v) { return window.I18N ? I18N.t(k, v) : k; };
var store, user, stopWatch = null, view = null, tab = "items", tickTimer = null;
var MODE = firebaseConfig.apiKey ? "firebase" : "demo";

// ?debug:在畫面右上角顯示各階段花了幾毫秒
var DEBUG = /[?&]debug\b/.test(location.search), dbgBox = null, dbgSeen = {};
function mark(name) {
  if (!DEBUG || dbgSeen[name]) return;
  dbgSeen[name] = Math.round(performance.now());
  if (!dbgBox) {
    dbgBox = document.createElement("pre");
    dbgBox.style.cssText = "position:fixed;top:70px;right:8px;z-index:30;margin:0;padding:8px 10px;border-radius:10px;background:rgba(0,0,0,.78);color:#fff;font:12px/1.5 ui-monospace,monospace;pointer-events:none";
    document.body.appendChild(dbgBox);
  }
  dbgBox.textContent = Object.keys(dbgSeen).map(function (k) { return String(dbgSeen[k]).padStart(5) + " ms  " + k; }).join("\n");
}
mark("程式開始");

// 先載入資料層,再確認登入;畫面不等這兩步就先畫出來
var storeP = (MODE === "firebase"
  ? import("./split-store-firebase.js?v=20261224c").then(function (m) { return m.createFirebaseStore(firebaseConfig); })
  : import("./split-store-demo.js?v=20261214").then(function (m) { return m.createDemoStore(); })
).then(function (s) { store = s; mark("Firebase 程式就緒"); return s; });
var ready = storeP.then(function (s) { return s.start(); }).then(function (u) { user = u; mark("登入確認完成"); fillAccount(); return u; });
var DAY = 864e5;

// 雲端來的字一律要過 esc 才能放進 HTML,ID 也一樣:文件 ID 是寫入的人自己取的
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function say(msg, ms) { if (window.toast) window.toast(msg, ms); }
function planUrl(code) { var u = new URL(location.pathname, location.origin); u.searchParams.set("code", code); return u.toString(); }
function codeFromUrl() { return normCode(new URLSearchParams(location.search).get("code")); }
function go(code) {
  var u = new URL(location.href);
  u.search = ""; if (code) u.searchParams.set("code", code);
  var demo = new URLSearchParams(location.search).get("demoUser");
  if (demo) u.searchParams.set("demoUser", demo);
  history.pushState(null, "", u); route();
}
addEventListener("popstate", route);

function left(plan) { return plan.createdAt + PLAN_DAYS * DAY - Date.now(); }
function leftText(ms) {
  if (ms <= 0) return T("sp.ended");
  var h = Math.floor(ms / 36e5), d = Math.floor(h / 24);
  if (d) return T("sp.leftDH", {d: d, h: h % 24});
  if (h) return T("sp.leftH", {h: h});
  return T("sp.leftM", {m: Math.max(1, Math.ceil(ms / 6e4))});
}
function statusChip(plan) { var l = left(plan); return '<span class="chip' + (l <= 0 ? " end" : "") + '">' + leftText(l) + "</span>"; }
function pinOk(p) { return /^\d{4}$/.test(p); }
var quota = null;
function quotaFullHtml() {
  var q = quota || { used: 0, limit: quotaFor(user) };
  return '<div class="banner" id="quotaFull"><b>' + T("sp.quotaFull", {used: q.used, limit: q.limit}) + "</b><br>" +
    T("sp.quotaDelete") +
    (MODE !== "demo" && !(user && user.google) ? "<br>" + T("sp.quotaGoogle", {n: QUOTA_GOOGLE}) : "") + "</div>";
}

async function share(code, name) {
  var url = planUrl(code);
  if (navigator.share && matchMedia("(pointer:coarse)").matches) {
    try { await navigator.share({ title: T("sp.shareTitle", {name: name}), text: T("sp.shareText", {code: code}), url: url }); return; }
    catch (e) { if (e.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(url); say(T("sp.copiedInvite")); }
  catch (e) { prompt(T("sp.copyInvite"), url); }
}

// ---------- 帳號(匿名 / Google)----------
function accountHtml() {
  if (MODE === "demo") return "";
  if (user && user.google) return '<p class="small muted">' + T("sp.googleLinked", {g: esc(user.google)}) + "</p>";
  return '<div class="banner">' + T("sp.guest") +
    '<div class="btns" style="margin-top:8px"><button type="button" class="btn small" data-act="google">' + T("sp.googleBtn") + '</button></div>' +
    '<p class="hint">' + T("sp.googleHint") + '</p></div>';
}
function fillAccount() { var a = document.getElementById("acct"); if (a) a.innerHTML = accountHtml(); }
async function doGoogle() {
  try {
    await ready;
    var r = await store.linkGoogle();
    if (!r) return;
    user = r.me;
    say(r.switched ? T("sp.googleSignedIn") : T("sp.googleLinkedToast"));
    route();
  } catch (e) { say(e.message, 4000); }
}

// ---------- 入口 ----------
async function renderHome() {
  view = "home";
  var demo = MODE === "demo" ? '<div class="banner">' + T("sp.demo") + '</div>' : "";
  app.innerHTML = demo +
    '<section class="card panel"><h2>' + T("sp.start") + '</h2>' +
    '<div class="btns full"><button type="button" class="btn primary" data-act="show-create">' + T("sp.create") + '</button>' +
    '<button type="button" class="btn" data-act="show-join">' + T("sp.joinByCode") + '</button></div>' +
    '<p class="hint" id="quotaLine"></p><div id="quotaBox"></div>' +
    '<form id="createForm" class="hidden" style="margin-top:18px">' +
      '<p class="err hidden"></p>' +
      '<label class="f"><span class="lbl">' + T("sp.planName") + '</span><input name="name" maxlength="40" required placeholder="' + T("sp.planNamePh") + '"></label>' +
      '<label class="f"><span class="lbl">' + T("sp.nick") + '</span><input name="nick" maxlength="20" required placeholder="' + T("sp.nickPh") + '"></label>' +
      '<label class="f"><span class="lbl">' + T("sp.pin") + '</span><input name="pin" inputmode="numeric" pattern="\\d{4}" maxlength="4" required placeholder="' + T("sp.pinPh") + '" autocomplete="off"></label>' +
      '<label class="switch"><input type="checkbox" name="public"><span>' + T("sp.public") + '<br><span class="small muted">' + T("sp.publicSub") + '</span></span></label>' +
      '<p class="hint" style="margin:-4px 0 14px">' + T("sp.rules", {days: PLAN_DAYS, keep: KEEP_DAYS, max: MAX_MEMBERS}) + '</p>' +
      '<button class="btn primary" style="width:100%">' + T("sp.createBtn") + '</button></form>' +
    '<form id="joinForm" class="hidden" style="margin-top:18px">' +
      '<p class="err hidden"></p>' +
      '<label class="f"><span class="lbl">' + T("sp.code") + '</span><input name="code" class="code" maxlength="6" required placeholder="ABC123" autocomplete="off" autocapitalize="characters"></label>' +
      '<button class="btn primary" style="width:100%">' + T("sp.next") + '</button></form>' +
    '</section>' +
    '<section class="card panel"><h2>' + T("sp.mine") + '</h2><div class="list" id="mine"><div class="empty">' + T("sp.loading") + '</div></div></section>' +
    '<div id="acct">' + (user ? accountHtml() : "") + "</div>";
  mark("畫面顯示");

  var cf = document.getElementById("createForm"), jf = document.getElementById("joinForm");
  cf.addEventListener("submit", async function (e) {
    e.preventDefault();
    var d = new FormData(cf), err = cf.querySelector(".err");
    var o = { name: d.get("name").trim(), nick: d.get("nick").trim(), pin: d.get("pin"), public: !!d.get("public") };
    if (!o.name || !o.nick) return showErr(err, T("sp.needNameNick"));
    if (!pinOk(o.pin)) return showErr(err, T("sp.pin4"));
    busy(cf, true);
    try { await ready; var code = await store.createPlan(o); go(code); say(T("sp.created")); }
    catch (x) {
      busy(cf, false);
      if (x.kind === "quota") { cf.classList.add("hidden"); document.getElementById("quotaBox").innerHTML = quotaFullHtml(); return; }
      showErr(err, x.message);
    }
  });
  jf.addEventListener("submit", function (e) {
    e.preventDefault();
    var c = normCode(new FormData(jf).get("code"));
    if (!validCode(c)) return showErr(jf.querySelector(".err"), T("sp.code6"));
    go(c);
  });

  loadMine();
}
async function loadMine() {
  var shown = false;
  try {
    // 1) 本機快取:登入確認前就先顯示上次的清單
    await storeP;
    var c = await store.myPlansCached();
    if (c && c.length && view === "home") { drawMine(c); shown = true; mark("我的計畫(快取)"); }
    // 2) 伺服器最新資料
    await ready;
    var r = await Promise.all([store.myPlans(), store.quota()]);
    quota = r[1];
    if (view !== "home") return;
    document.getElementById("quotaLine").textContent = T("sp.quotaLine", {used: quota.used, limit: quota.limit}) +
      (MODE !== "demo" && !(user && user.google) ? T("sp.quotaLineGoogle", {n: QUOTA_GOOGLE}) : "");
    drawMine(r[0]); mark("我的計畫(伺服器)");
  } catch (x) {
    var b = document.getElementById("mine");
    if (b && !shown) b.innerHTML = '<div class="empty">' + esc(x.message) + "</div>";
    else if (shown) say(x.message, 4000);
  }
}
function drawMine(mine) {
    var box = document.getElementById("mine");
    if (!box) return;
    box.innerHTML = mine.length ? mine.map(function (p) {
      return '<a class="li" href="?code=' + esc(p.code) + '" data-code="' + esc(p.code) + '"><div class="main"><b>' + esc(p.name) + " " + statusChip(p) + '</b><span class="small muted">' + T("sp.code") + " " + esc(p.code) + (p.mine ? " · " + T("sp.owner") : "") + "</span></div>" +
        (p.mine ? '<button type="button" class="btn small danger" data-act="del-plan" data-del="' + esc(p.code) + '" data-name="' + esc(p.name) + '">' + T("sp.delete") + '</button>' : "") + "</a>";
    }).join("") : '<div class="empty">' + T("sp.noPlans") + '</div>';
}
function showErr(el, msg) { el.textContent = msg; el.classList.remove("hidden"); }
function busy(form, on) { form.querySelectorAll("button,input").forEach(function (b) { b.disabled = on; }); }

// ---------- 加入 / 認回身分 ----------
function joinHtml(info) {
  var p = info.plan, full = p.memberCount >= MAX_MEMBERS, ended = left(p) <= 0;
  var names = info.members.map(function (m) { return '<option value="' + esc(m.id) + '">' + esc(m.name) + "</option>"; }).join("");
  var newPart = full || ended
    ? '<p class="muted">' + (ended ? T("sp.endedNoJoin") : T("sp.full", {max: MAX_MEMBERS})) + "</p>"
    : '<label class="f"><span class="lbl">' + T("sp.nick") + '</span><input name="nick" maxlength="20" placeholder="' + T("sp.nickPh") + '"></label>' +
      '<label class="f"><span class="lbl">' + T("sp.setPin") + '</span><input name="pin" inputmode="numeric" maxlength="4" placeholder="' + T("sp.pinPh") + '" autocomplete="off"></label>' +
      '<button class="btn primary" style="width:100%" data-mode="new">' + T("sp.join") + '</button>';
  return '<section class="card panel" id="joinCard"><h2>' + T("sp.joinTitle", {name: esc(p.name)}) + '</h2>' +
    '<p class="small muted">' + T("sp.people", {n: p.memberCount, max: MAX_MEMBERS}) + " · " + leftText(left(p)) + "</p>" +
    '<div class="seg"><button type="button" class="btn small" aria-pressed="true" data-seg="new">' + T("sp.segNew") + '</button>' +
    '<button type="button" class="btn small" aria-pressed="false" data-seg="old">' + T("sp.segOld") + '</button></div>' +
    '<form id="jf"><p class="err hidden"></p>' +
      '<div data-part="new">' + newPart + "</div>" +
      '<div data-part="old" class="hidden">' +
        '<label class="f"><span class="lbl">' + T("sp.iAm") + '</span><select name="mid">' + names + "</select></label>" +
        '<label class="f"><span class="lbl">' + T("sp.oldPin") + '</span><input name="opin" inputmode="numeric" maxlength="4" autocomplete="off"></label>' +
        '<button class="btn primary" style="width:100%" data-mode="old">' + T("sp.reclaim") + '</button>' +
        '<p class="hint">' + T("sp.reclaimHint") + '</p></div>' +
    "</form></section>";
}
function bindJoin(code) {
  var card = document.getElementById("joinCard");
  if (!card) return;
  var form = card.querySelector("form"), err = form.querySelector(".err"), mode = "new";
  card.querySelectorAll("[data-seg]").forEach(function (b) {
    b.addEventListener("click", function () {
      mode = b.dataset.seg;
      card.querySelectorAll("[data-seg]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
      form.querySelectorAll("[data-part]").forEach(function (x) { x.classList.toggle("hidden", x.dataset.part !== mode); });
      err.classList.add("hidden");
    });
  });
  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    var d = new FormData(form);
    try {
      await ready;
      if (mode === "new") {
        var nick = (d.get("nick") || "").trim(), pin = d.get("pin") || "";
        if (!nick) return showErr(err, T("sp.needNick"));
        if (!pinOk(pin)) return showErr(err, T("sp.pin4"));
        busy(form, true); await store.join(code, { nick: nick, pin: pin }); say(T("sp.joined"));
      } else {
        if (!pinOk(d.get("opin") || "")) return showErr(err, T("sp.pin4"));
        busy(form, true); await store.reclaim(code, d.get("mid"), d.get("opin")); say(T("sp.reclaimed"));
      }
      route();
    } catch (x) { busy(form, false); showErr(err, x.message); }
  });
}

// ---------- 計畫頁 ----------
var cur = null; // 最新的計畫狀態
async function renderPlan(code) {
  view = "plan:" + code;
  app.innerHTML = '<div class="card panel muted">' + T("sp.loading") + '</div>';
  mark("畫面顯示");
  try { await ready; } catch (x) { return; }
  if (view !== "plan:" + code) return;
  stopWatch = store.watch(code, function (st) {
    if (view !== "plan:" + code || !st.ready) return;
    var first = !cur;
    cur = st;
    // 正在填加入表單時先不重畫,免得打到一半被清掉
    var ae = document.activeElement;
    if (!first && ae && ae.closest && ae.closest("#joinCard")) return;
    drawPlan(code, st);
    mark(st.items.length || !st.canRead ? "計畫資料顯示" : "計畫顯示");
  });
  clearInterval(tickTimer);
  tickTimer = setInterval(function () { if (cur && view === "plan:" + code) drawPlan(code, cur); }, 60000);
}

function nameOf(st, id) { var m = st.members.find(function (x) { return x.id === id; }); return m ? m.name : T("sp.left"); }

function drawPlan(code, st) {
  if (!st.plan && st.error === "notfound") {
    store.forgetPlan(code).catch(function () {}); // 從「我的計畫」移除已不存在的計畫
    app.innerHTML = '<div class="card panel"><h2>' + T("sp.notFound") + '</h2><p class="muted">' + T("sp.notFoundCode", {code: esc(code)}) + '</p><a class="btn" href="split.html">' + T("sp.back") + '</a></div>';
    return;
  }
  // 不是成員、也不公開:只顯示加入畫面
  if (st.plan && !st.me && !st.plan.public) {
    app.innerHTML = joinHtml({ plan: st.plan, members: st.members }) + '<p><a class="btn small" href="split.html">' + T("sp.back") + '</a></p>';
    bindJoin(code);
    return;
  }
  if (!st.plan) {
    app.innerHTML = '<div class="card panel"><h2>' + T("sp.notFound") + '</h2><p class="muted">' + esc(st.error && st.error !== "notfound" ? st.error : T("sp.maybeDeleted")) + '</p><a class="btn" href="split.html">' + T("sp.back") + '</a></div>';
    return;
  }
  var p = st.plan, open = left(p) > 0, isOwner = st.me && st.me === p.owner;
  var keepScroll = scrollY;
  var head = '<section class="card panel"><div class="planhead"><h2>' + esc(p.name) + "</h2>" + statusChip(p) + (p.public ? '<span class="chip">' + T("sp.publicChip") + '</span>' : "") + "</div>" +
    '<div class="codebox"><span class="small muted">' + T("sp.code") + '</span><span class="code">' + esc(p.code) + "</span>" +
    '<button type="button" class="share" data-act="share"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>' + T("share.btn") + '</button></div>' +
    (!open ? '<p class="small muted" style="margin:10px 0 0">' + T("sp.endedNote", {n: PLAN_DAYS + KEEP_DAYS}) + "</p>" : "") +
    "</section>";
  var joinBox = !st.me ? '<div class="banner">' + T("sp.viewingPublic") + '</div>' + joinHtml({ plan: p, members: st.members }) : "";
  var tabs = '<div class="tabs" role="tablist">' +
    [["items", T("sp.tabItems")], ["settle", T("sp.tabSettle")], ["members", T("sp.tabMembers")]].map(function (t) {
      return '<button type="button" role="tab" data-tab="' + t[0] + '" aria-selected="' + (tab === t[0]) + '">' + t[1] + "</button>";
    }).join("") + "</div>";
  var body = "";
  if (!st.canRead) body = '<div class="card panel muted">' + T("sp.notPublic") + '</div>';
  else if (tab === "items") body = itemsHtml(st, open);
  else if (tab === "settle") body = settleHtml(st);
  else body = membersHtml(st, open, isOwner);

  app.innerHTML = head + joinBox + tabs + body + '<p><a class="btn small" href="split.html">' + T("sp.back") + '</a></p>';
  bindJoin(code);
  scrollTo(0, keepScroll);
}

function itemsHtml(st, open) {
  var add = st.me && open ? '<button type="button" class="btn primary" style="width:100%;margin-bottom:14px" data-act="add">+ ' + T("sp.addItem") + '</button>' : "";
  var total = st.items.reduce(function (s, it) { return s + it.amount; }, 0);
  var rows = st.items.slice().reverse().map(function (it) {
    var canEdit = open && st.me && (it.createdBy === st.me || st.plan.owner === st.me);
    var whoSplit = it.split.length === st.members.length ? T("sp.everyone", {n: it.split.length}) : it.split.map(function (id) { return nameOf(st, id); }).join(T("sp.sep"));
    return '<div class="li"><div class="main"><b>' + esc(it.title) + '</b><span class="small muted">' + T("sp.itemLine", {payer: esc(nameOf(st, it.payer)), who: esc(whoSplit)}) + "</span></div>" +
      '<span class="amt">' + fmt(it.amount) + "</span>" +
      (canEdit ? '<span class="acts"><button type="button" class="btn small" data-act="edit" data-id="' + esc(it.id) + '">' + T("sp.edit") + '</button></span>' : "") + "</div>";
  }).join("");
  return '<section class="card panel">' + add +
    (st.items.length ? '<p class="small muted" style="margin:0 0 10px">' + T("sp.total", {n: st.items.length, total: fmt(total)}) + "</p>" : "") +
    '<div class="list">' + (rows || '<div class="empty">' + (st.me && left(st.plan) > 0 ? T("sp.noItemsAdd") : T("sp.noItems")) + "</div>") + "</div></section>";
}

function settleHtml(st) {
  if (!st.items.length) return '<section class="card panel"><div class="empty">' + T("sp.nothingToSettle") + '</div></section>';
  var b = balances(st.members, st.items), t = settle(st.members, st.items);
  var nets = st.members.map(function (m) {
    var x = b[m.id], cls = x.net > 0 ? "pos" : x.net < 0 ? "neg" : "";
    var label = x.net > 0 ? T("sp.getBack") : x.net < 0 ? T("sp.toPay") : T("sp.even");
    return '<div class="li"><div class="main"><b>' + esc(m.name) + (m.id === st.me ? ' <span class="chip">' + T("sp.you") + '</span>' : "") + '</b><span class="small muted">' + T("sp.paidOwed", {paid: fmt(x.paid), owed: fmt(x.owed)}) + "</span></div>" +
      '<span class="small muted">' + label + '</span><span class="amt ' + cls + '">' + fmt(Math.abs(x.net)) + "</span></div>";
  }).join("");
  var xfers = t.length ? t.map(function (x) {
    return '<div class="xfer"><b>' + esc(nameOf(st, x.from)) + '</b><span class="arrow">' + T("sp.paysTo") + '</span><b>' + esc(nameOf(st, x.to)) + '</b><span class="amt">' + fmt(x.amount) + "</span></div>";
  }).join("") : '<div class="empty">' + T("sp.allEven") + '</div>';
  return '<section class="card panel"><h2>' + T("sp.whoPays") + '</h2><div class="list">' + xfers + "</div>" +
    (t.length ? '<div class="btns" style="margin-top:12px"><button type="button" class="btn small" data-act="copy-settle">' + T("sp.copySettle") + '</button></div>' : "") +
    '</section><section class="card panel"><h2>' + T("sp.balances") + '</h2><div class="net">' + nets + "</div>" +
    '<p class="hint">' + T("sp.roundingNote") + '</p></section>';
}
function settleText(st) {
  var t = settle(st.members, st.items), total = st.items.reduce(function (s, it) { return s + it.amount; }, 0);
  return T("sp.settleHead", {name: st.plan.name}) + "\n" + T("sp.total", {n: st.items.length, total: fmt(total)}) + "\n" +
    t.map(function (x) { return nameOf(st, x.from) + " → " + nameOf(st, x.to) + ":" + fmt(x.amount); }).join("\n") +
    "\n" + T("sp.details") + planUrl(st.plan.code);
}

function membersHtml(st, open, isOwner) {
  var rows = st.members.map(function (m) {
    return '<div class="li"><div class="main"><b>' + esc(m.name) + "</b></div>" +
      (m.id === st.plan.owner ? '<span class="chip">' + T("sp.owner") + '</span>' : "") + (m.id === st.me ? '<span class="chip">' + T("sp.you") + '</span>' : "") + "</div>";
  }).join("");
  var pub = isOwner && open
    ? '<label class="switch" style="margin:14px 0 0"><input type="checkbox" data-act="public"' + (st.plan.public ? " checked" : "") + '><span>' + T("sp.public") + '<br><span class="small muted">' + T("sp.publicSub") + '</span></span></label>'
    : '<p class="small muted" style="margin:14px 0 0">' + T("sp.publicState", {s: st.plan.public ? T("sp.on") : T("sp.off")}) + (isOwner ? "" : T("sp.ownerOnly")) + "</p>";
  var del = isOwner ? '<div class="btns" style="margin-top:16px"><button type="button" class="btn small danger" data-act="del-plan" data-del="' + esc(st.plan.code) + '" data-name="' + esc(st.plan.name) + '">' + T("sp.deletePlan") + '</button></div>' : "";
  return '<section class="card panel"><h2>' + T("sp.membersH", {n: st.members.length, max: MAX_MEMBERS}) + '</h2><div class="list">' + rows + "</div>" + pub + del + "</section>" +
    (st.me ? accountHtml() : "");
}

// ---------- 新增 / 編輯項目 ----------
var dlg = document.getElementById("itemDlg"), form = document.getElementById("itemForm"), editing = null;
function openItem(it) {
  var st = cur; if (!st || !st.me) return;
  editing = it || null;
  document.getElementById("itemTitle").textContent = it ? T("sp.editItem") : T("sp.addItem");
  document.getElementById("itemErr").classList.add("hidden");
  form.title.value = it ? it.title : "";
  form.amount.value = it ? fmt(it.amount).replace(/,/g, "") : "";
  form.payer.innerHTML = st.members.map(function (m) { return '<option value="' + esc(m.id) + '">' + esc(m.name) + (m.id === st.me ? T("sp.youParen") : "") + "</option>"; }).join("");
  form.payer.value = it ? it.payer : st.me;
  var on = it ? it.split : st.members.map(function (m) { return m.id; });
  document.getElementById("splitWho").innerHTML = st.members.map(function (m) {
    return '<label><input type="checkbox" name="split" value="' + esc(m.id) + '"' + (on.indexOf(m.id) >= 0 ? " checked" : "") + ">" + esc(m.name) + "</label>";
  }).join("");
  var old = form.querySelector("[data-act=del]"); if (old) old.remove();
  if (it) {
    var del = document.createElement("button");
    del.type = "button"; del.className = "btn danger"; del.dataset.act = "del"; del.textContent = T("sp.delete");
    form.querySelector(".btns").prepend(del);
  }
  dlg.showModal();
  if (!it) form.title.focus();
}
document.getElementById("itemCancel").addEventListener("click", function () { dlg.close(); });
document.getElementById("splitAll").addEventListener("click", function () {
  var boxes = form.querySelectorAll("[name=split]"), all = Array.prototype.every.call(boxes, function (b) { return b.checked; });
  boxes.forEach(function (b) { b.checked = !all; });
});
form.addEventListener("click", async function (e) {
  if (!e.target.closest("[data-act=del]") || !editing) return;
  if (!confirm(T("sp.confirmDelItem", {name: editing.title}))) return;
  try { await store.deleteItem(cur.plan.code, editing.id); dlg.close(); say(T("sp.deleted")); }
  catch (x) { showErr(document.getElementById("itemErr"), x.message); }
});
form.addEventListener("submit", async function (e) {
  e.preventDefault();
  var err = document.getElementById("itemErr");
  var title = form.title.value.trim(), amount = toCents(form.amount.value);
  var split = Array.prototype.map.call(form.querySelectorAll("[name=split]:checked"), function (b) { return b.value; });
  if (!title) return showErr(err, T("sp.needTitle"));
  if (!(amount > 0)) return showErr(err, T("sp.badAmount"));
  if (!split.length) return showErr(err, T("sp.needSplit"));
  var it = { title: title, amount: amount, payer: form.payer.value, split: split };
  var btn = document.getElementById("itemSave"); btn.disabled = true;
  try {
    if (editing) await store.updateItem(cur.plan.code, editing.id, it);
    else await store.addItem(cur.plan.code, it, cur.me);
    dlg.close(); say(editing ? T("sp.updated") : T("sp.added"));
  } catch (x) { showErr(err, x.message); }
  btn.disabled = false;
});

// ---------- 事件 ----------
app.addEventListener("click", async function (e) {
  var a = e.target.closest("[data-act],[data-tab],a[data-code]");
  if (!a) return;
  if (a.dataset.code) { e.preventDefault(); return go(a.dataset.code); }
  if (a.dataset.tab) { tab = a.dataset.tab; return drawPlan(cur.plan.code, cur); }
  var act = a.dataset.act;
  if (act === "del-plan") {
    e.preventDefault();
    if (!confirm(T("sp.confirmDelPlan", {name: a.dataset.name}))) return;
    a.disabled = true;
    try {
      await ready;
      await store.deletePlan(a.dataset.del); say(T("sp.planDeleted"));
      if (view === "home") { document.getElementById("quotaBox").innerHTML = ""; loadMine(); } else go(null);
    } catch (x) { a.disabled = false; say(x.message, 4000); }
    return;
  }
  if (act === "show-create" && quota && quota.used >= quota.limit) {
    document.getElementById("createForm").classList.add("hidden");
    document.getElementById("joinForm").classList.add("hidden");
    document.getElementById("quotaBox").innerHTML = quotaFullHtml();
    document.getElementById("mine").scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  if (act === "show-create" || act === "show-join") {
    document.getElementById("quotaBox").innerHTML = "";
    document.getElementById("createForm").classList.toggle("hidden", act !== "show-create");
    document.getElementById("joinForm").classList.toggle("hidden", act !== "show-join");
    var f = document.getElementById(act === "show-create" ? "createForm" : "joinForm");
    f.querySelector("input").focus();
  }
  if (act === "google") doGoogle();
  if (act === "share") share(cur.plan.code, cur.plan.name);
  if (act === "add") openItem(null);
  if (act === "edit") openItem(cur.items.find(function (x) { return x.id === a.dataset.id; }));
  if (act === "copy-settle") {
    try { await navigator.clipboard.writeText(settleText(cur)); say(T("sp.copiedSettle")); }
    catch (x) { prompt(T("sp.copySettle"), settleText(cur)); }
  }
});
app.addEventListener("change", async function (e) {
  if (e.target.dataset.act !== "public") return;
  try { await store.setPublic(cur.plan.code, e.target.checked); say(e.target.checked ? T("sp.publicOn") : T("sp.publicOff")); }
  catch (x) { e.target.checked = !e.target.checked; say(x.message, 4000); }
});

function route() {
  if (stopWatch) { stopWatch(); stopWatch = null; }
  clearInterval(tickTimer); cur = null; tab = "items";
  var code = codeFromUrl();
  if (code && validCode(code)) renderPlan(code); else renderHome();
}

route();
ready.catch(function (x) {
  app.innerHTML = '<div class="card panel"><p class="err">' + T("sp.cantStart", {e: esc(x.message)}) + "</p></div>";
});
