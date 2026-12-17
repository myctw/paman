// 連線對戰:兩台裝置用 WebRTC 直接連線(資料不經過伺服器)。
// 建立連線時要交換一次「連線資訊」(SDP),這一步透過 Firestore 的 duelRooms/{房間代碼} 文件:
//   房主寫入 offer → 對手讀到後寫入 answer → 連上後房主刪掉這份文件
// 網址加上 &sig=local 時改用同一個瀏覽器的 BroadcastChannel 交換(只在本機測試兩個分頁時用)
import { firebaseConfig } from "../split-config.js?v=20261216";

var ICE = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
var ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
var ROOM_TTL = 60 * 60 * 1000;      // 房間建立 1 小時後就不能再加入
var CONNECT_MS = 20000;             // 交換完資訊後 20 秒內要連上
var LOST_MS = 8000;                 // 連上後 8 秒沒收到任何訊息就算斷線

export function validCode(c) { return typeof c === "string" && new RegExp("^[" + ABC + "]{6}$").test(c); }
function newCode() {
  var a = new Uint8Array(6), s = "";
  crypto.getRandomValues(a);
  a.forEach(function (n) { s += ABC[n % ABC.length]; });
  return s;
}
function err(key) { var e = new Error(key); e.key = key; return e; }

// ---------- 交換連線資訊的地方 ----------
var fbP = null;
function firestoreSignal() {
  if (!fbP) fbP = (async function () {
    var V = "https://www.gstatic.com/firebasejs/13.4.0/";
    var [appM, authM, fsM] = await Promise.all([import(V + "firebase-app.js"), import(V + "firebase-auth.js"), import(V + "firebase-firestore.js")]);
    var app = appM.initializeApp(firebaseConfig, "duel");
    var auth = authM.getAuth(app);
    await authM.signInAnonymously(auth);
    var db = fsM.getFirestore(app);
    function ref(code) { return fsM.doc(db, "duelRooms", code); }
    return {
      publish: function (code, offer) {
        return fsM.setDoc(ref(code), { host: auth.currentUser.uid, offer: offer, answer: null, guest: null, createdAt: fsM.serverTimestamp() });
      },
      onAnswer: function (code, cb) {
        return fsM.onSnapshot(ref(code), function (snap) { var d = snap.data(); if (d && d.answer) cb(d.answer); }, function () {});
      },
      getOffer: async function (code) {
        var snap = await fsM.getDoc(ref(code)), d = snap.data();
        if (!d) throw err("gone");
        if (d.answer) throw err("full");
        if (d.createdAt && Date.now() - d.createdAt.toMillis() > ROOM_TTL) throw err("gone");
        return d.offer;
      },
      answer: function (code, sdp) {
        return fsM.updateDoc(ref(code), { answer: sdp, guest: auth.currentUser.uid }).catch(function (e) {
          throw err(e && e.code === "permission-denied" ? "full" : "err");
        });
      },
      remove: function (code) { return fsM.deleteDoc(ref(code)).catch(function () {}); }
    };
  })().catch(function (e) { fbP = null; throw e.key ? e : err("nofb"); });
  return fbP;
}

function localSignal() {
  var bc = new BroadcastChannel("duel-sig"), rooms = {};
  bc.onmessage = function (e) {
    var m = e.data;
    if (m.want && rooms[m.want]) bc.postMessage({ offerFor: m.want, offer: rooms[m.want].offer });
    if (m.answerFor && rooms[m.answerFor]) rooms[m.answerFor].cb(m.answer);
  };
  return Promise.resolve({
    publish: function (code, offer) { rooms[code] = { offer: offer, cb: function () {} }; return Promise.resolve(); },
    onAnswer: function (code, cb) { rooms[code].cb = cb; return function () {}; },
    getOffer: function (code) {
      return new Promise(function (res, rej) {
        var t = setTimeout(function () { rej(err("gone")); }, 1500);
        bc.addEventListener("message", function (e) { if (e.data.offerFor === code) { clearTimeout(t); res(e.data.offer); } });
        bc.postMessage({ want: code });
      });
    },
    answer: function (code, sdp) { bc.postMessage({ answerFor: code, answer: sdp }); return Promise.resolve(); },
    remove: function (code) { delete rooms[code]; return Promise.resolve(); }
  });
}

function signal() {
  return new URLSearchParams(location.search).get("sig") === "local" ? localSignal() : firestoreSignal();
}

// ---------- WebRTC ----------
// 不一筆一筆送候選位址:等收集完(最多 3 秒)再把完整的連線資訊一次寫出去
function gathered(pc) {
  return new Promise(function (res) {
    if (pc.iceGatheringState === "complete") return res();
    var t = setTimeout(res, 3000);
    pc.addEventListener("icegatheringstatechange", function () {
      if (pc.iceGatheringState === "complete") { clearTimeout(t); res(); }
    });
  });
}

// 包成簡單的連線物件:send(物件)、onmessage、onclose、close()
function wrap(pc, ch) {
  var last = Date.now(), timer;
  var c = {
    closed: false, onmessage: null, onclose: null,
    send: function (o) { if (ch.readyState === "open") ch.send(JSON.stringify(o)); },
    close: function () {
      if (c.closed) return;
      c.closed = true; clearInterval(timer);
      try { ch.send(JSON.stringify({ t: "bye" })); } catch (e) {}
      setTimeout(function () { try { ch.close(); pc.close(); } catch (e) {} }, 100);
    }
  };
  function lost() {
    if (c.closed) return;
    c.closed = true; clearInterval(timer);
    try { pc.close(); } catch (e) {}
    if (c.onclose) c.onclose();
  }
  ch.onmessage = function (e) {
    last = Date.now();
    var m; try { m = JSON.parse(e.data); } catch (x) { return; }
    if (m.t === "ping") return;
    if (m.t === "bye") return lost();
    if (c.onmessage) c.onmessage(m);
  };
  ch.onclose = lost;
  pc.addEventListener("connectionstatechange", function () { if (pc.connectionState === "failed") lost(); });
  timer = setInterval(function () {
    if (Date.now() - last > LOST_MS) return lost();
    c.send({ t: "ping" });
  }, 1000);
  return c;
}

function opened(pc, ch, h, cleanup) {
  var done = false;
  var t = setTimeout(function () { if (!done) { done = true; cleanup(); h.fail("fail"); } }, CONNECT_MS);
  function go() {
    if (done) return;
    done = true; clearTimeout(t);
    h.open(wrap(pc, ch));
  }
  if (ch.readyState === "open") go(); else ch.onopen = go;
  return function () { done = true; clearTimeout(t); };
}

// 建立房間。h:{ ready(code), joined(), open(conn), fail(key) };回傳的函式可取消
export function host(h) {
  var dead = false, pc = null, stop = function () {}, code = null, sig = null, unsub = null;
  function cleanup() {
    if (unsub) unsub();
    if (pc && !pc.__used) try { pc.close(); } catch (e) {}
    if (sig && code) sig.remove(code);
  }
  (async function () {
    sig = await signal();
    pc = new RTCPeerConnection({ iceServers: ICE });
    var ch = pc.createDataChannel("duel", { ordered: true });
    await pc.setLocalDescription(await pc.createOffer());
    await gathered(pc);
    if (dead) return;
    for (var tries = 0; ; tries++) {
      code = newCode();
      try { await sig.publish(code, pc.localDescription.sdp); break; }
      catch (e) { if (tries >= 2) throw err(e && e.code === "permission-denied" ? "perm" : "err"); }
    }
    if (dead) return cleanup();
    h.ready(code);
    var got = false;
    unsub = sig.onAnswer(code, async function (answer) {
      if (got || dead) return;
      got = true;
      if (unsub) { unsub(); unsub = null; }
      h.joined();
      try { await pc.setRemoteDescription({ type: "answer", sdp: answer }); }
      catch (e) { cleanup(); return h.fail("fail"); }
      stop = opened(pc, ch, {
        open: function (c) { pc.__used = true; sig.remove(code); if (!dead) h.open(c); else c.close(); },
        fail: h.fail
      }, cleanup);
    });
  })().catch(function (e) { if (!dead) { cleanup(); h.fail(e.key || "err"); } });
  return function cancel() { dead = true; stop(); cleanup(); };
}

// 加入房間。h:{ open(conn), fail(key) }
export function join(code, h) {
  var dead = false, pc = null, stop = function () {};
  function cleanup() { if (pc && !pc.__used) try { pc.close(); } catch (e) {} }
  (async function () {
    var sig = await signal();
    var offer = await sig.getOffer(code);
    if (dead) return;
    pc = new RTCPeerConnection({ iceServers: ICE });
    var chP = new Promise(function (res) { pc.ondatachannel = function (e) { res(e.channel); }; });
    await pc.setRemoteDescription({ type: "offer", sdp: offer });
    await pc.setLocalDescription(await pc.createAnswer());
    await gathered(pc);
    if (dead) return cleanup();
    await sig.answer(code, pc.localDescription.sdp);
    var to = setTimeout(function () { if (!dead) { dead = true; cleanup(); h.fail("fail"); } }, CONNECT_MS);
    var ch = await chP;
    clearTimeout(to);
    if (dead) return;
    stop = opened(pc, ch, {
      open: function (c) { pc.__used = true; if (!dead) h.open(c); else c.close(); },
      fail: h.fail
    }, cleanup);
  })().catch(function (e) { if (!dead) { cleanup(); h.fail(e.key || "err"); } });
  return function cancel() { dead = true; stop(); cleanup(); };
}
