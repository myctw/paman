// 連線對戰:兩台裝置用 WebRTC 直接連線(對戰資料不經過伺服器)。
// 建立連線時要交換一次「連線資訊」(SDP),這一步透過 Firestore 的 duelRooms/{房間代碼} 文件:
//   房主寫入 offer → 對手讀到後寫入 answer → 連上後房主刪掉這份文件
// 房間 5 分鐘後到期(expireAt):到期就不能加入,房主畫面會自動關閉並刪除;
// 萬一房主直接關掉網頁沒刪到,Firestore 的 TTL 會依 expireAt 自動清掉,其他玩家配對時看到過期房間也會順手刪除。
// 隨機配對:公開房間(pub = true)才查得到;先找別人正在等的房間加入,找不到就自己開一間公開房間等人。
// game:哪一款遊戲("duel"、"baseball"),隨機配對只會配到同一款遊戲的玩家,也不能用代碼加入別款遊戲的房間
// 網址加上 &sig=local 時改用同一個瀏覽器的 BroadcastChannel 交換(只在本機測試兩個分頁時用)
import { firebaseConfig } from "../split-config.js?v=20261216";
import { guard } from "../app-check.js?v=20261226";

var ICE = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
export var ROOM_MS = 5 * 60 * 1000; // 房間 5 分鐘沒開始就關閉
var CONNECT_MS = 20000;             // 交換完資訊後 20 秒內要連上
var QUICK_CONNECT_MS = 12000;       // 隨機配對時等對方連上的時間短一點,連不上就換下一間
var BEAT_MS = 20000;                // 公開房間每 20 秒回報「我還在」
var ALIVE_MS = 50000;               // 超過 50 秒沒回報的公開房間視為已離開
var SCAN_MS = 4000;                 // 隨機配對每 4 秒重新找一次
var WAIT_MS = 15000;                // 連上伺服器、讀寫房間最多等這麼久。沒網路或連線卡住時 Firebase 會一直等下去,不會自己報錯
var LOST_MS = 8000;                 // 連上後 8 秒沒收到任何訊息就算斷線

// 房間代碼是 3 碼數字(000~999)
export function validCode(c) { return typeof c === "string" && /^[0-9]{3}$/.test(c); }
function newCode() { return String(Math.floor(Math.random() * 1000)).padStart(3, "0"); }
function err(key) { var e = new Error(key); e.key = key; return e; }
function ms(t) { return t && t.toMillis ? t.toMillis() : 0; }

// ---------- 交換連線資訊的地方 ----------
var fbP = null;
function firestoreSignal() {
  if (!fbP) fbP = timed((async function () {
    var V = "https://www.gstatic.com/firebasejs/13.4.0/";
    var [appM, authM, fsM] = await Promise.all([import(V + "firebase-app.js"), import(V + "firebase-auth.js"), import(V + "firebase-firestore.js")]);
    var app = appM.initializeApp(firebaseConfig, "duel");
    await guard(app);
    var auth = authM.getAuth(app);
    await authM.signInAnonymously(auth);
    return roomStore(fsM, fsM.getFirestore(app), function () { return auth.currentUser.uid; });
  })()).catch(function (e) { fbP = null; throw e.key ? e : err("nofb"); });
  return fbP;
}
// 讀寫房間文件。fsM:Firestore 模組,uid():目前登入的帳號
function roomStore(fsM, db, uid) {
  var rooms = fsM.collection(db, "duelRooms");
  function ref(code) { return fsM.doc(db, "duelRooms", code); }
  return {
    publish: function (code, offer, pub, game) {
      return fsM.setDoc(ref(code), {
        host: uid(), offer: offer, answer: null, guest: null, pub: !!pub, game: game,
        createdAt: fsM.serverTimestamp(), alive: fsM.serverTimestamp(),
        expireAt: fsM.Timestamp.fromMillis(Date.now() + ROOM_MS)
      });
    },
    beat: function (code) { return fsM.updateDoc(ref(code), { alive: fsM.serverTimestamp() }); },
    onAnswer: function (code, cb) {
      return fsM.onSnapshot(ref(code), function (snap) { var d = snap.data(); if (d && d.answer) cb(d.answer); }, function () {});
    },
    getOffer: async function (code, game) {
      var snap = await fsM.getDoc(ref(code)), d = snap.data();
      if (!d || (d.game || "duel") !== game) throw err("gone");
      if (d.answer) throw err("full");
      if (d.expireAt && ms(d.expireAt) < Date.now()) throw err("gone");
      return d.offer;
    },
    // 正在等人的公開房間(最舊的在前面);過期的順手刪掉
    listOpen: async function (game) {
      var q = fsM.query(rooms, fsM.where("pub", "==", true), fsM.where("game", "==", game), fsM.where("answer", "==", null), fsM.limit(20));
      var snap = await fsM.getDocs(q), now = Date.now(), out = [];
      snap.forEach(function (s) {
        var d = s.data(), exp = ms(d.expireAt);
        if (exp && exp < now) { fsM.deleteDoc(s.ref).catch(function () {}); return; }
        if (now - ms(d.alive) > ALIVE_MS) return;
        out.push({ code: s.id, offer: d.offer, createdAt: ms(d.createdAt) });
      });
      return out;
    },
    answer: function (code, sdp) {
      return fsM.updateDoc(ref(code), { answer: sdp, guest: uid() }).catch(function (e) {
        throw err(e && e.code === "permission-denied" ? "full" : "err");
      });
    },
    remove: function (code) { return fsM.deleteDoc(ref(code)).catch(function () {}); }
  };
}

function localSignal() {
  var bc = new BroadcastChannel("duel-sig"), rooms = {};
  bc.onmessage = function (e) {
    var m = e.data, r;
    if (m.want && (r = rooms[m.want]) && !r.answered && r.game === m.game) bc.postMessage({ offerFor: m.want, offer: r.offer });
    if (m.answerFor && (r = rooms[m.answerFor]) && !r.answered) { r.answered = true; r.cb(m.answer); }
    if (m.list) {
      var open = Object.keys(rooms).filter(function (c) { return rooms[c].pub && !rooms[c].answered && rooms[c].game === m.game; })
        .map(function (c) { return { code: c, offer: rooms[c].offer, createdAt: rooms[c].createdAt }; });
      bc.postMessage({ listReply: m.list, rooms: open });
    }
  };
  function ask(msg, match, wait) {
    return new Promise(function (res) {
      var got = [], h = function (e) { if (match(e.data)) got.push(e.data); };
      bc.addEventListener("message", h);
      bc.postMessage(msg);
      setTimeout(function () { bc.removeEventListener("message", h); res(got); }, wait);
    });
  }
  return Promise.resolve({
    publish: function (code, offer, pub, game) { rooms[code] = { offer: offer, pub: !!pub, game: game, createdAt: Date.now(), cb: function () {} }; return Promise.resolve(); },
    beat: function () { return Promise.resolve(); },
    onAnswer: function (code, cb) { if (rooms[code]) rooms[code].cb = cb; return function () { if (rooms[code]) rooms[code].cb = function () {}; }; },
    getOffer: function (code, game) {
      return ask({ want: code, game: game }, function (d) { return d.offerFor === code; }, 600).then(function (r) {
        if (!r.length) throw err("gone");
        return r[0].offer;
      });
    },
    listOpen: function (game) {
      var id = Math.random();
      return ask({ list: id, game: game }, function (d) { return d.listReply === id; }, 400).then(function (r) {
        return [].concat.apply([], r.map(function (x) { return x.rooms; }));
      });
    },
    answer: function (code, sdp) { bc.postMessage({ answerFor: code, answer: sdp }); return Promise.resolve(); },
    remove: function (code) { delete rooms[code]; return Promise.resolve(); }
  });
}

// via:頁面已經登入好的 Firestore { fs, db, uid },有的話直接用,不必再開第二條連線
function signal(via) {
  if (new URLSearchParams(location.search).get("sig") === "local") return localSignal();
  return via ? Promise.resolve(roomStore(via.fs, via.db, function () { return via.uid; })) : firestoreSignal();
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
function sleep(t) { return new Promise(function (r) { setTimeout(r, t); }); }
// 伺服器太久沒回應就放棄,讓畫面顯示連不上、可以再試
function timed(p) { return Promise.race([p, sleep(WAIT_MS).then(function () { throw err("nofb"); })]); }
function within(p, t) { return Promise.race([p, sleep(t).then(function () { throw err("fail"); })]); }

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

function opened(pc, ch, t) {
  if (ch.readyState === "open") return Promise.resolve(wrap(pc, ch));
  return within(new Promise(function (res) { ch.onopen = function () { res(wrap(pc, ch)); }; }), t);
}

// 開一間房間並寫到伺服器。回傳 { code, createdAt, wait(joined) → Promise<連線>, close() }
async function openRoom(sig, pub, game) {
  var pc = new RTCPeerConnection({ iceServers: ICE });
  var ch = pc.createDataChannel("duel", { ordered: true });
  await pc.setLocalDescription(await pc.createOffer());
  await gathered(pc);
  var code;
  for (var tries = 0; ; tries++) {
    code = newCode();
    try { await timed(sig.publish(code, pc.localDescription.sdp, pub, game)); break; }
    catch (e) {
      // 代碼被用過:過期沒刪掉的房間先清掉(規則只准刪過期的),下一輪換新代碼
      // 沒回應的話不再試;已經送出的房間可能晚點才寫進去,所以一樣要刪
      sig.remove(code);
      if (e && e.key) { pc.close(); throw e; }
      if (tries >= 7) { pc.close(); throw err(e && e.code === "permission-denied" ? "perm" : "err"); }
    }
  }
  var unsub = null, beat = null, closed = false, used = false;
  if (pub) beat = setInterval(function () { sig.beat(code).catch(function () {}); }, BEAT_MS);
  var room = {
    code: code, createdAt: Date.now(), answered: false,
    wait: function (joined) {
      return new Promise(function (res, rej) {
        unsub = sig.onAnswer(code, async function (answer) {
          if (room.answered || closed) return;
          room.answered = true;
          if (unsub) { unsub(); unsub = null; }
          clearInterval(beat);
          if (joined) joined();
          try {
            await pc.setRemoteDescription({ type: "answer", sdp: answer });
            var c = await opened(pc, ch, CONNECT_MS);
            used = true; sig.remove(code);
            c.role = "host"; res(c);
          } catch (e) { rej(err("fail")); }
        });
      });
    },
    close: function () {
      if (closed) return;
      closed = true;
      if (unsub) unsub();
      clearInterval(beat);
      if (!used) { try { pc.close(); } catch (e) {} sig.remove(code); }
    }
  };
  return room;
}

// 回覆別人的房間並等待連上
async function answerRoom(sig, code, offer, t) {
  var pc = new RTCPeerConnection({ iceServers: ICE });
  try {
    var chP = new Promise(function (res) { pc.ondatachannel = function (e) { res(e.channel); }; });
    await pc.setRemoteDescription({ type: "offer", sdp: offer });
    await pc.setLocalDescription(await pc.createAnswer());
    await gathered(pc);
    await timed(sig.answer(code, pc.localDescription.sdp));
    var ch = await within(chP, t);
    var c = await opened(pc, ch, t);
    c.role = "guest";
    return c;
  } catch (e) { try { pc.close(); } catch (x) {} throw e; }
}

// 建立房間(用連結或 QR Code 邀請)。h:{ ready(code), joined(), open(conn), fail(key) };回傳的函式可取消
export function host(h, game, via) {
  game = game || "duel";
  var dead = false, room = null;
  (async function () {
    var sig = await signal(via);
    room = await openRoom(sig, false, game);
    if (dead) return room.close();
    h.ready(room.code);
    var c = await room.wait(h.joined);
    if (dead) return c.close();
    h.open(c);
  })().catch(function (e) { if (room) room.close(); if (!dead) h.fail(e.key || "err"); });
  return function cancel() { dead = true; if (room) room.close(); };
}

// 用代碼加入房間。h:{ open(conn), fail(key) }
export function join(code, h, game, via) {
  game = game || "duel";
  var dead = false;
  (async function () {
    var sig = await signal(via);
    var offer = await timed(sig.getOffer(code, game));
    if (dead) return;
    var c = await answerRoom(sig, code, offer, CONNECT_MS);
    if (dead) return c.close();
    h.open(c);
  })().catch(function (e) { if (!dead) h.fail(e.key || "err"); });
  return function cancel() { dead = true; };
}

// 隨機配對。h:{ searching(), waiting(), joined(), open(conn), fail(key) }
// 兩個人同時各開一間公開房間時,比較晚開的那一位會去加入比較早的那間,不會互等
export function quick(h, game) {
  game = game || "duel";
  var dead = false, done = false, mine = null, tried = {};
  function finish(c) { if (dead || done) return c.close(); done = true; h.open(c); }
  (async function () {
    var sig = await signal();
    h.searching();
    while (!dead && !done) {
      var list = [];
      try { list = await sig.listOpen(game); } catch (e) {}
      if (dead || done) return;
      if (mine) list.forEach(function (r) { if (r.code === mine.code && r.createdAt) mine.createdAt = r.createdAt; });
      var cands = list.filter(function (r) {
        return !tried[r.code] && (!mine || (r.code !== mine.code && r.createdAt < mine.createdAt));
      }).sort(function (a, b) { return a.createdAt - b.createdAt; });
      for (var i = 0; i < cands.length && !(mine && mine.answered); i++) {
        var r = cands[i];
        tried[r.code] = 1;
        if (mine) { mine.close(); mine = null; h.searching(); }
        try { return finish(await answerRoom(sig, r.code, r.offer, QUICK_CONNECT_MS)); }
        catch (e) { if (dead) return; }
      }
      if (!mine) {
        var room = mine = await openRoom(sig, true, game);
        if (dead || done) return room.close();
        h.waiting();
        room.wait(h.joined).then(finish, function () {
          room.close();
          if (mine === room) mine = null;
          if (!dead && !done) h.searching();
        });
      }
      await sleep(SCAN_MS);
    }
  })().catch(function (e) { if (mine) mine.close(); if (!dead && !done) h.fail(e.key || "err"); });
  return function cancel() { dead = true; if (mine && !done) mine.close(); };
}
