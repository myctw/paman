// 分帳資料層:Firebase 版(Auth 匿名登入 + 可綁定 Google、Firestore 即時同步)
// 資料結構(每份文件都帶 deleteAt,讓 Firestore 的 TTL 到期自動刪除):
//   plans/{code}                    計畫:name, createdAt, deleteAt, public, owner(成員 id), memberCount
//   plans/{code}/members/{mid}      成員:name, joinedAt
//   plans/{code}/pins/{mid}         PIN 雜湊(任何人都讀不到,只給安全規則比對)
//   plans/{code}/uids/{uid}         這個登入身分是哪位成員:memberId, uid, hash
//   plans/{code}/items/{id}         分帳項目:title, amount(分), payer, split[], createdBy, createdAt, updatedAt
//   users/{uid}                     created(建立過、還沒刪除的計畫數), last(最後建立或刪除的 code)
//   users/{uid}/plans/{code}        「我的計畫」清單(mine = 自己建立的)
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInAnonymously, GoogleAuthProvider,
  linkWithPopup, signInWithPopup, signInWithCredential, signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, getDocsFromCache, getDocFromCache,
  doc, collection, getDoc, getDocs, writeBatch, updateDoc, deleteDoc,
  onSnapshot, serverTimestamp, increment, Timestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { PLAN_DAYS, KEEP_DAYS, newCode, newId, pinHash, StoreError, quotaFor } from "./split-store-util.js?v=20261214";
import { guard } from "./app-check.js?v=20261226";
var T = function (k, v) { return window.I18N ? I18N.t(k, v) : k; };

export async function createFirebaseStore(config) {
  var app = initializeApp(config);
  await guard(app);
  var auth = getAuth(app);
  // 資料存一份在本機(IndexedDB),第二次打開可以先顯示快取,再背景同步
  var db;
  try { db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
  catch (e) { db = initializeFirestore(app, {}); }
  var lastUid = null, deleteAtOf = {};
  try { lastUid = localStorage.getItem("split-uid"); } catch (e) {}
  var DAY = 864e5;

  function me() {
    var u = auth.currentUser;
    if (!u) return null;
    var g = u.providerData.find(function (p) { return p.providerId === "google.com"; });
    return { uid: u.uid, google: g ? (g.email || g.displayName || "Google") : null };
  }
  function ms(t) { return t && t.toMillis ? t.toMillis() : (t || Date.now()); }
  function planOut(code, d) {
    return { code: code, name: d.name, createdAt: ms(d.createdAt), public: !!d.public, owner: d.owner, memberCount: d.memberCount };
  }
  function wrap(e) {
    if (e instanceof StoreError) return e;
    if (e && e.code === "permission-denied") return new StoreError("denied", T("sp.e.denied"));
    if (e && e.code === "unavailable") return new StoreError("offline", T("sp.e.offline"));
    return new StoreError("unknown", (e && e.message) || String(e));
  }
  function planList(s) {
    var out = [];
    s.forEach(function (d) { out.push({ code: d.id, name: d.data().name, createdAt: ms(d.data().createdAt), mine: !!d.data().mine }); });
    return out.sort(function (a, b) { return b.createdAt - a.createdAt; });
  }
  async function myMember(code) {
    var s = await getDoc(doc(db, "plans", code, "uids", auth.currentUser.uid));
    return s.exists() ? s.data().memberId : null;
  }

  return {
    mode: "firebase",

    start: function () {
      return new Promise(function (resolve, reject) {
        var first = true;
        onAuthStateChanged(auth, function (u) {
          if (u) {
            try { localStorage.setItem("split-uid", u.uid); } catch (e) {}
            if (first) { first = false; resolve(me()); }
            return;
          }
          signInAnonymously(auth).catch(function (e) { if (first) { first = false; reject(wrap(e)); } });
        });
      });
    },
    me: me,

    // 綁定 Google:原本的匿名身分升級成 Google 帳號,資料都保留。
    // 若這個 Google 帳號之前已在別台裝置綁過,改成直接登入那個帳號(回到那邊的計畫)。
    linkGoogle: async function () {
      if (window.googleGo && window.googleGo()) return null;   // 手機:整頁跳去 Google(common.js)
      var provider = new GoogleAuthProvider();
      try {
        await linkWithPopup(auth.currentUser, provider);
        await auth.currentUser.getIdToken(true); // 讓安全規則看到已綁定 Google(建立上限提高)
        return { switched: false, me: me() };
      } catch (e) {
        if (e.code === "auth/credential-already-in-use" || e.code === "auth/email-already-in-use") {
          var cred = GoogleAuthProvider.credentialFromError(e);
          await signInWithCredential(auth, cred);
          return { switched: true, me: me() };
        }
        if (e.code === "auth/popup-closed-by-user" || e.code === "auth/cancelled-popup-request") return null;
        throw wrap(e);
      }
    },
    // 已綁定 Google 的人在新裝置直接登入
    signInGoogle: async function () {
      if (window.googleGo && window.googleGo()) return null;   // 手機:整頁跳去 Google(common.js)
      try { await signInWithPopup(auth, new GoogleAuthProvider()); return me(); }
      catch (e) { if (e.code === "auth/popup-closed-by-user") return null; throw wrap(e); }
    },
    signOut: async function () { await signOut(auth); },

    // 我的計畫(已被刪除的計畫在點進去時才從清單移除,避免每筆都多查一次)
    myPlans: async function () {
      return planList(await getDocs(collection(db, "users", auth.currentUser.uid, "plans")));
    },
    // 登入確認完成前,先用上次的身分讀本機快取;沒有快取就回 null
    myPlansCached: async function () {
      if (!lastUid) return null;
      try { return planList(await getDocsFromCache(collection(db, "users", lastUid, "plans"))); } catch (e) { return null; }
    },
    quotaCached: async function () {
      if (!lastUid) return null;
      try { var u = await getDocFromCache(doc(db, "users", lastUid)); return { used: u.exists() ? u.data().created || 0 : 0, limit: null }; }
      catch (e) { return null; }
    },
    quota: async function () {
      var u = await getDoc(doc(db, "users", auth.currentUser.uid));
      return { used: u.exists() ? u.data().created || 0 : 0, limit: quotaFor(me()) };
    },
    forgetPlan: function (code) { return deleteDoc(doc(db, "users", auth.currentUser.uid, "plans", code)); },

    createPlan: async function (o) {
      var uid = auth.currentUser.uid, mid = newId();
      var q = await this.quota();
      if (q.used >= q.limit) throw new StoreError("quota", T("sp.e.quota"));
      var created = Date.now();
      var deleteAt = Timestamp.fromMillis(created + (PLAN_DAYS + KEEP_DAYS) * DAY);
      for (var tries = 0; tries < 5; tries++) {
        var code = newCode(), hash = await pinHash(code, mid, o.pin);
        var b = writeBatch(db);
        b.set(doc(db, "plans", code), { name: o.name, createdAt: serverTimestamp(), deleteAt: deleteAt, public: !!o.public, owner: mid, memberCount: 1 });
        b.set(doc(db, "plans", code, "members", mid), { name: o.nick, joinedAt: serverTimestamp(), deleteAt: deleteAt });
        b.set(doc(db, "plans", code, "pins", mid), { hash: hash, deleteAt: deleteAt });
        b.set(doc(db, "plans", code, "uids", uid), { memberId: mid, uid: uid, hash: hash, deleteAt: deleteAt });
        b.set(doc(db, "users", uid, "plans", code), { name: o.name, createdAt: serverTimestamp(), deleteAt: deleteAt, mine: true });
        b.set(doc(db, "users", uid), { created: q.used + 1, last: code });
        try { await b.commit(); return code; }
        catch (e) { if (e.code !== "permission-denied") throw wrap(e); } // code 撞號會被規則擋下,換一組再試
      }
      throw new StoreError("unknown", T("sp.e.createFail"));
    },

    // 用 code 查計畫(加入前預覽)
    peek: async function (code) {
      try {
        var r = await Promise.all([
          getDoc(doc(db, "plans", code)),
          getDocs(collection(db, "plans", code, "members")),
          myMember(code)
        ]);
        if (!r[0].exists()) return null;
        var members = [];
        r[1].forEach(function (d) { members.push({ id: d.id, name: d.data().name, joinedAt: ms(d.data().joinedAt) }); });
        members.sort(function (a, b) { return a.joinedAt - b.joinedAt; });
        return { plan: planOut(code, r[0].data()), members: members, myMemberId: r[2] };
      } catch (e) {
        if (e && e.code === "permission-denied") return null; // 計畫不存在時讀成員會被擋
        throw wrap(e);
      }
    },

    join: async function (code, o) {
      var uid = auth.currentUser.uid, mid = newId();
      try {
        var p = await getDoc(doc(db, "plans", code));
        if (!p.exists()) throw new StoreError("notfound", T("sp.notFound"));
        var deleteAt = p.data().deleteAt, hash = await pinHash(code, mid, o.pin);
        var b = writeBatch(db);
        b.update(doc(db, "plans", code), { memberCount: increment(1) });
        b.set(doc(db, "plans", code, "members", mid), { name: o.nick, joinedAt: serverTimestamp(), deleteAt: deleteAt });
        b.set(doc(db, "plans", code, "pins", mid), { hash: hash, deleteAt: deleteAt });
        b.set(doc(db, "plans", code, "uids", uid), { memberId: mid, uid: uid, hash: hash, deleteAt: deleteAt });
        b.set(doc(db, "users", uid, "plans", code), { name: p.data().name, createdAt: p.data().createdAt, deleteAt: deleteAt, mine: false });
        await b.commit();
        return mid;
      } catch (e) { throw wrap(e); }
    },

    // 換裝置:選「我是之前的某某」並輸入 PIN,由安全規則比對雜湊
    reclaim: async function (code, mid, pin) {
      var uid = auth.currentUser.uid;
      try {
        var p = await getDoc(doc(db, "plans", code));
        if (!p.exists()) throw new StoreError("notfound", T("sp.notFound"));
        var deleteAt = p.data().deleteAt, hash = await pinHash(code, mid, pin);
        var b = writeBatch(db);
        b.set(doc(db, "plans", code, "uids", uid), { memberId: mid, uid: uid, hash: hash, deleteAt: deleteAt });
        b.set(doc(db, "users", uid, "plans", code), { name: p.data().name, createdAt: p.data().createdAt, deleteAt: deleteAt, mine: p.data().owner === mid });
        await b.commit();
        return mid;
      } catch (e) {
        if (e && e.code === "permission-denied") throw new StoreError("pin", T("sp.e.pin"));
        throw wrap(e);
      }
    },

    // 即時監看計畫;cb({plan, members, items, me, canRead, ready, error})
    // 計畫、成員、我的身分三個監聽同時開始;有本機快取時第一筆結果幾乎立即出現
    watch: function (code, cb) {
      var state = { plan: null, members: [], items: [], me: null, canRead: false, ready: false }, subs = [], dead = false;
      var gotPlan = false, gotMe = false, itemsSub = null;
      function emit() {
        if (dead || !gotPlan || !gotMe) return;
        state.ready = true;
        cb(Object.assign({}, state));
      }
      function startItems() {
        if (itemsSub || !state.plan) return;
        if (!state.me && !state.plan.public) { state.canRead = false; return; }
        itemsSub = onSnapshot(collection(db, "plans", code, "items"), function (s) {
          var arr = [];
          s.forEach(function (d) {
            var x = d.data();
            arr.push({ id: d.id, title: x.title, amount: x.amount, payer: x.payer, split: x.split, createdBy: x.createdBy, createdAt: ms(x.createdAt) });
          });
          state.items = arr.sort(function (a, b) { return a.createdAt - b.createdAt; });
          state.canRead = true;
          emit();
        }, function () { state.canRead = false; itemsSub = null; emit(); });
      }
      subs.push(onSnapshot(doc(db, "plans", code), function (s) {
        if (!s.exists()) {
          if (s.metadata.fromCache) return; // 快取裡沒有,等伺服器的結果
          state.plan = null; state.error = "notfound"; gotPlan = true; gotMe = true; return emit();
        }
        deleteAtOf[code] = s.data().deleteAt;
        state.plan = planOut(code, s.data()); gotPlan = true;
        if (!state.plan.public && !state.me && itemsSub) { itemsSub(); itemsSub = null; state.canRead = false; }
        startItems(); emit();
      }, function (e) { state.error = wrap(e).message; gotPlan = gotMe = true; emit(); }));
      subs.push(onSnapshot(collection(db, "plans", code, "members"), function (s) {
        var arr = [];
        s.forEach(function (d) { arr.push({ id: d.id, name: d.data().name, joinedAt: ms(d.data().joinedAt) }); });
        state.members = arr.sort(function (a, b) { return a.joinedAt - b.joinedAt; });
        emit();
      }, function () {}));
      subs.push(onSnapshot(doc(db, "plans", code, "uids", auth.currentUser.uid), function (s) {
        if (!s.exists() && s.metadata.fromCache) return;
        state.me = s.exists() ? s.data().memberId : null; gotMe = true;
        startItems(); emit();
      }, function () { gotMe = true; emit(); }));
      return function () { dead = true; subs.forEach(function (u) { u(); }); if (itemsSub) itemsSub(); };
    },

    addItem: async function (code, it, mid) {
      try {
        var del = deleteAtOf[code] || (await getDoc(doc(db, "plans", code))).data().deleteAt;
        var b = writeBatch(db);
        b.set(doc(db, "plans", code, "items", newId()), {
          title: it.title, amount: it.amount, payer: it.payer, split: it.split, createdBy: mid,
          createdAt: serverTimestamp(), updatedAt: serverTimestamp(), deleteAt: del
        });
        await b.commit();
      } catch (e) { throw wrap(e); }
    },
    updateItem: async function (code, id, it) {
      try { await updateDoc(doc(db, "plans", code, "items", id), { title: it.title, amount: it.amount, payer: it.payer, split: it.split, updatedAt: serverTimestamp() }); }
      catch (e) { throw wrap(e); }
    },
    deleteItem: async function (code, id) {
      try { await deleteDoc(doc(db, "plans", code, "items", id)); } catch (e) { throw wrap(e); }
    },
    // 建立者刪除整個計畫:先刪項目與其他成員,最後一批刪計畫本身並把建立數 -1
    deletePlan: async function (code) {
      var uid = auth.currentUser.uid;
      try {
        var p = await getDoc(doc(db, "plans", code));
        if (!p.exists()) return;
        var mid = await myMember(code);
        if (!mid || mid !== p.data().owner) throw new StoreError("denied", T("sp.e.ownerDelete"));
        var items = await getDocs(collection(db, "plans", code, "items"));
        for (var i = 0; i < items.docs.length; i += 400) {
          var bi = writeBatch(db);
          items.docs.slice(i, i + 400).forEach(function (d) { bi.delete(d.ref); });
          await bi.commit();
        }
        var uids = await getDocs(collection(db, "plans", code, "uids"));
        var mem = await getDocs(collection(db, "plans", code, "members"));
        var b1 = writeBatch(db), n = 0;
        uids.docs.forEach(function (d) { if (d.id !== uid) { b1.delete(d.ref); n++; } });
        mem.docs.forEach(function (d) { if (d.id !== mid) { b1.delete(d.ref); b1.delete(doc(db, "plans", code, "pins", d.id)); n++; } });
        if (n) await b1.commit();
        var u = await getDoc(doc(db, "users", uid));
        var used = u.exists() ? u.data().created || 0 : 0;
        var b2 = writeBatch(db);
        b2.delete(doc(db, "plans", code, "members", mid));
        b2.delete(doc(db, "plans", code, "pins", mid));
        b2.delete(doc(db, "plans", code, "uids", uid));
        b2.delete(doc(db, "plans", code));
        b2.delete(doc(db, "users", uid, "plans", code));
        if (used > 0) b2.set(doc(db, "users", uid), { created: used - 1, last: code });
        await b2.commit();
      } catch (e) { throw wrap(e); }
    },

    setPublic: async function (code, on) {
      try { await updateDoc(doc(db, "plans", code), { public: !!on }); } catch (e) { throw wrap(e); }
    }
  };
}
