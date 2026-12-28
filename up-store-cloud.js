// 比價單價王資料層:雲端版(Firebase 匿名登入,可綁定 Google;Firestore 存紀錄與分享)
// 資料結構:
//   users/{uid}/up/{id}       我的比較紀錄:name, opts[], pub(分享出去的 id 或 null), createdAt, updatedAt
//   users/{uid}/upPub/{pid}   「這份分享是我的」標記,只有自己讀得到;用來證明可以修改、刪除那份分享
//   upPrefs/{uid}             設定:share(是否分享)
//   upShared/{pid}            大家的價格:name, key, opts[], updatedAt —— 不含任何帳號資訊
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInAnonymously, GoogleAuthProvider,
  linkWithPopup, signInWithPopup, signInWithCredential, signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, collection, getDoc, getDocs, writeBatch, query, orderBy, limit, serverTimestamp, Timestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { normName, normOpt } from "./up-calc.js?v=20261216";
import { guard } from "./app-check.js?v=20261226";

function newId() {
  var a = new Uint8Array(10), s = "";
  crypto.getRandomValues(a);
  a.forEach(function (n) { s += n.toString(16).padStart(2, "0"); });
  return s;
}
function ms(t) { return t && t.toMillis ? t.toMillis() : (t || Date.now()); }
function cleanOpts(opts) {
  return opts.map(function (o) {
    o = normOpt(o);
    return { price: o.price.slice(0, 12), n: o.n.slice(0, 8), bu: o.bu, qty: o.qty.slice(0, 12), su: o.su, brand: o.brand.slice(0, 30), place: o.place.slice(0, 40) };
  });
}

export async function createCloudStore(config) {
  var app = initializeApp(config);
  await guard(app);
  var auth = getAuth(app);
  var db;
  try { db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
  catch (e) { db = initializeFirestore(app, {}); }
  var share = true;

  function uid() { return auth.currentUser.uid; }
  function me() {
    var u = auth.currentUser;
    if (!u) return null;
    var g = u.providerData.find(function (p) { return p.providerId === "google.com"; });
    return { uid: u.uid, google: g ? (g.email || g.displayName || "Google") : null };
  }
  function recOut(d) {
    var x = d.data();
    return { id: d.id, name: x.name, opts: x.opts || [], pub: x.pub || null, createdAt: ms(x.createdAt), updatedAt: ms(x.updatedAt) };
  }

  // 把一筆紀錄寫進批次:同時依目前的分享設定,新增、更新或撤下公開的那份
  function putRecord(b, r) {
    var id = r.id || newId(), pub = r.pub || null, opts = cleanOpts(r.opts);
    if (share) {
      if (!pub) { pub = newId(); b.set(doc(db, "users", uid(), "upPub", pub), { rid: id }); }
      b.set(doc(db, "upShared", pub), { name: r.name, key: normName(r.name), opts: opts, updatedAt: serverTimestamp() });
    } else if (pub) {
      b.delete(doc(db, "upShared", pub));
      b.delete(doc(db, "users", uid(), "upPub", pub));
      pub = null;
    }
    b.set(doc(db, "users", uid(), "up", id), {
      name: r.name, opts: opts, pub: pub,
      createdAt: r.createdAt ? Timestamp.fromMillis(r.createdAt) : serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    return id;
  }

  var store = {
    mode: "cloud",
    canShare: true,
    me: me,

    start: function () {
      return new Promise(function (resolve, reject) {
        var first = true;
        onAuthStateChanged(auth, function (u) {
          if (u) { if (first) { first = false; resolve(me()); } return; }
          signInAnonymously(auth).catch(function (e) { if (first) { first = false; reject(e); } });
        });
      });
    },
    // 確認安全規則已開通:讀不到自己的紀錄就代表還沒開通
    probe: async function () {
      await getDocs(query(collection(db, "users", uid(), "up"), limit(1)));
      var p = await getDoc(doc(db, "upPrefs", uid()));
      share = p.exists() ? p.data().share !== false : true;
    },

    list: async function () {
      var s = await getDocs(collection(db, "users", uid(), "up")), out = [];
      s.forEach(function (d) { out.push(recOut(d)); });
      return out.sort(function (a, b) { return b.updatedAt - a.updatedAt; });
    },
    save: async function (r) {
      var b = writeBatch(db), id = putRecord(b, r);
      await b.commit();
      return id;
    },
    remove: async function (r) {
      var b = writeBatch(db);
      if (r.pub) { b.delete(doc(db, "upShared", r.pub)); b.delete(doc(db, "users", uid(), "upPub", r.pub)); }
      b.delete(doc(db, "users", uid(), "up", r.id));
      await b.commit();
    },
    // 一次匯入多筆(本機紀錄搬上雲端、換帳號時搬家)
    importMany: async function (recs) {
      for (var i = 0; i < recs.length; i += 120) {
        var b = writeBatch(db);
        recs.slice(i, i + 120).forEach(function (r) { putRecord(b, Object.assign({}, r, { pub: null })); });
        await b.commit();
      }
    },

    getShare: function () { return share; },
    // 切換分享:所有紀錄一起公開或撤下
    setShare: async function (on) {
      share = !!on;
      var recs = await this.list();
      var b = writeBatch(db), n = 0;
      b.set(doc(db, "upPrefs", uid()), { share: share });
      for (var i = 0; i < recs.length; i++) {
        putRecord(b, recs[i]); n++;
        if (n >= 120) { await b.commit(); b = writeBatch(db); n = 0; }
      }
      await b.commit();
    },

    // 大家的價格:最近分享的 300 筆,搜尋在畫面上做(可以搜商品名稱中間的字)
    browse: async function () {
      var s = await getDocs(query(collection(db, "upShared"), orderBy("updatedAt", "desc"), limit(300))), out = [];
      s.forEach(function (d) { var x = d.data(); out.push({ id: d.id, name: x.name, opts: x.opts || [], updatedAt: ms(x.updatedAt) }); });
      return out;
    },

    // 綁定 Google:匿名身分升級成 Google 帳號,紀錄都保留。
    // 這個 Google 帳號之前在別台裝置用過的話,改成登入那個帳號,並把這台的紀錄搬過去。
    linkGoogle: async function () {
      if (window.googleGo && window.googleGo()) return null;   // 手機:整頁跳去 Google(common.js)
      var provider = new GoogleAuthProvider();
      try {
        await linkWithPopup(auth.currentUser, provider);
        return { switched: false, me: me() };
      } catch (e) {
        if (e.code === "auth/credential-already-in-use" || e.code === "auth/email-already-in-use") {
          var cred = GoogleAuthProvider.credentialFromError(e);
          var recs = await this.list();
          // 先撤下這個匿名身分分享的價格,換帳號後就沒辦法再改它們了
          var b = writeBatch(db);
          recs.forEach(function (r) { if (r.pub) { b.delete(doc(db, "upShared", r.pub)); b.delete(doc(db, "users", uid(), "upPub", r.pub)); } });
          await b.commit();
          await signInWithCredential(auth, cred);
          await this.probe();
          if (recs.length) await this.importMany(recs);
          return { switched: true, moved: recs.length, me: me() };
        }
        if (e.code === "auth/popup-closed-by-user" || e.code === "auth/cancelled-popup-request") return null;
        throw e;
      }
    },
    signOut: async function () {
      await signOut(auth);
      await new Promise(function (res) { var off = onAuthStateChanged(auth, function (u) { if (u) { off(); res(); } }); });
      await this.probe();
    }
  };
  return store;
}
