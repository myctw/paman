// 分帳資料層:示範模式(還沒設定 Firebase 時使用)
// 資料只存在這個瀏覽器的 localStorage,規則跟 Firebase 版一樣(8 人上限、4 天後唯讀、PIN 認回)。
// 測試多人:網址加 ?demoUser=名字,這個分頁就會變成另一位使用者(存在 sessionStorage)。
import { PLAN_DAYS, MAX_MEMBERS, QUOTA_GUEST, newCode, newId, pinHash, StoreError } from "./split-store-util.js?v=20261214";
var T = function (k, v) { return window.I18N ? I18N.t(k, v) : k; };

var KEY = "split-demo-db", DAY = 864e5;

function load() { try { return JSON.parse(localStorage.getItem(KEY)) || { plans: {}, users: {} }; } catch (e) { return { plans: {}, users: {} }; } }
function save(db) { localStorage.setItem(KEY, JSON.stringify(db)); bus.dispatchEvent(new Event("change")); }
var bus = new EventTarget();
addEventListener("storage", function (e) { if (e.key === KEY) bus.dispatchEvent(new Event("change")); });

function uid() {
  var q = new URLSearchParams(location.search).get("demoUser");
  try {
    if (q) sessionStorage.setItem("split-demo-uid", "demo-" + q);
    var s = sessionStorage.getItem("split-demo-uid");
    if (s) return s;
    var l = localStorage.getItem("split-demo-uid");
    if (!l) { l = "demo-" + newId(); localStorage.setItem("split-demo-uid", l); }
    return l;
  } catch (e) { return "demo-x"; }
}

export function createDemoStore() {
  var U = uid();
  function open(p) { return Date.now() < p.createdAt + PLAN_DAYS * DAY; }
  function plan(db, code) { var p = db.plans[code]; if (!p) throw new StoreError("notfound", T("sp.notFound")); return p; }
  function memberOf(p) { return p.uids[U] || null; }
  function members(p) {
    return Object.keys(p.members).map(function (id) { return { id: id, name: p.members[id].name, joinedAt: p.members[id].joinedAt }; })
      .sort(function (a, b) { return a.joinedAt - b.joinedAt; });
  }
  function planOut(code, p) { return { code: code, name: p.name, createdAt: p.createdAt, public: p.public, owner: p.owner, memberCount: Object.keys(p.members).length }; }
  function userRec(db) { return (db.users[U] = db.users[U] || { plans: {}, created: 0 }); }
  function remember(db, code, p) { userRec(db).plans[code] = { name: p.name, createdAt: p.createdAt, mine: memberOf(p) === p.owner }; }
  function canEdit(p, it) { var m = memberOf(p); return m && (it.createdBy === m || p.owner === m); }
  var tick = Promise.resolve();
  function later(fn) { return tick.then(fn); }

  return {
    mode: "demo",
    start: function () { return Promise.resolve(this.me()); },
    me: function () { return { uid: U, google: null }; },
    linkGoogle: function () { return Promise.reject(new StoreError("demo", T("sp.e.demoGoogle"))); },
    signInGoogle: function () { return this.linkGoogle(); },
    signOut: function () { return Promise.resolve(); },

    myPlans: function () {
      return later(function () {
        var db = load(), mine = (db.users[U] || { plans: {} }).plans;
        return Object.keys(mine).filter(function (c) { return db.plans[c]; })
          .map(function (c) { return { code: c, name: mine[c].name, createdAt: mine[c].createdAt, mine: !!mine[c].mine }; })
          .sort(function (a, b) { return b.createdAt - a.createdAt; });
      });
    },
    forgetPlan: function (code) { return later(function () { var db = load(); if (db.users[U]) delete db.users[U].plans[code]; save(db); }); },

    myPlansCached: function () { return Promise.resolve(null); },
    quotaCached: function () { return Promise.resolve(null); },
    quota: function () { return later(function () { return { used: userRec(load()).created || 0, limit: QUOTA_GUEST }; }); },
    deletePlan: function (code) {
      return later(function () {
        var db = load(), p = db.plans[code];
        if (!p) return;
        if (memberOf(p) !== p.owner) throw new StoreError("denied", T("sp.e.ownerDelete"));
        delete db.plans[code];
        var u = userRec(db); delete u.plans[code]; u.created = Math.max(0, (u.created || 0) - 1);
        save(db);
      });
    },

    createPlan: async function (o) {
      var db = load(), code;
      var u0 = userRec(db);
      if ((u0.created || 0) >= QUOTA_GUEST) throw new StoreError("quota", T("sp.e.quota")); do { code = newCode(); } while (db.plans[code]);
      var mid = newId(), now = Date.now();
      var p = db.plans[code] = { name: o.name, createdAt: now, public: !!o.public, owner: mid, members: {}, pins: {}, uids: {}, items: {} };
      p.members[mid] = { name: o.nick, joinedAt: now };
      p.pins[mid] = await pinHash(code, mid, o.pin);
      p.uids[U] = mid;
      u0.created = (u0.created || 0) + 1;
      remember(db, code, p); save(db);
      return code;
    },
    peek: function (code) {
      return later(function () {
        var p = load().plans[code];
        return p ? { plan: planOut(code, p), members: members(p), myMemberId: memberOf(p) } : null;
      });
    },
    join: async function (code, o) {
      var db = load(), p = plan(db, code);
      if (memberOf(p)) return memberOf(p);
      if (!open(p)) throw new StoreError("denied", T("sp.endedNoJoin"));
      if (Object.keys(p.members).length >= MAX_MEMBERS) throw new StoreError("denied", T("sp.full", {max: MAX_MEMBERS}));
      var mid = newId();
      p.members[mid] = { name: o.nick, joinedAt: Date.now() };
      p.pins[mid] = await pinHash(code, mid, o.pin);
      p.uids[U] = mid;
      remember(db, code, p); save(db);
      return mid;
    },
    reclaim: async function (code, mid, pin) {
      var db = load(), p = plan(db, code);
      if (!p.pins[mid] || p.pins[mid] !== await pinHash(code, mid, pin)) throw new StoreError("pin", T("sp.e.pin"));
      p.uids[U] = mid; remember(db, code, p); save(db);
      return mid;
    },

    watch: function (code, cb) {
      function emit() {
        var p = load().plans[code];
        if (!p) return cb({ plan: null, members: [], items: [], me: null, canRead: false, ready: true, error: "notfound" });
        var me = memberOf(p), canRead = !!me || p.public;
        var items = canRead ? Object.keys(p.items).map(function (id) { return Object.assign({ id: id }, p.items[id]); })
          .sort(function (a, b) { return a.createdAt - b.createdAt; }) : [];
        cb({ plan: planOut(code, p), members: members(p), items: items, me: me, canRead: canRead, ready: true });
      }
      bus.addEventListener("change", emit);
      later(emit);
      return function () { bus.removeEventListener("change", emit); };
    },

    addItem: function (code, it, mid) {
      return later(function () {
        var db = load(), p = plan(db, code);
        if (memberOf(p) !== mid || !open(p)) throw new StoreError("denied", T("sp.e.endedOrNotMember"));
        p.items[newId()] = { title: it.title, amount: it.amount, payer: it.payer, split: it.split, createdBy: mid, createdAt: Date.now() };
        save(db);
      });
    },
    updateItem: function (code, id, it) {
      return later(function () {
        var db = load(), p = plan(db, code), x = p.items[id];
        if (!x || !canEdit(p, x) || !open(p)) throw new StoreError("denied", T("sp.e.noEdit"));
        Object.assign(x, { title: it.title, amount: it.amount, payer: it.payer, split: it.split });
        save(db);
      });
    },
    deleteItem: function (code, id) {
      return later(function () {
        var db = load(), p = plan(db, code), x = p.items[id];
        if (!x || !canEdit(p, x) || !open(p)) throw new StoreError("denied", T("sp.e.noDelete"));
        delete p.items[id]; save(db);
      });
    },
    setPublic: function (code, on) {
      return later(function () {
        var db = load(), p = plan(db, code);
        if (memberOf(p) !== p.owner || !open(p)) throw new StoreError("denied", T("sp.e.ownerOnly"));
        p.public = !!on; save(db);
      });
    }
  };
}
