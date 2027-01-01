// 遊戲各檔案互相 import 時都帶同一個 ?v= 版本號:改了任何一個檔案就把全部(含 duel.html)一起換新版本,避免瀏覽器混用新舊檔案
// 動物射擊對決:畫面、操作、遊戲流程(選單 → 倒數 5 秒 → 對戰 → 結果)
import { buildSprites, charCanvas, iconCanvas, TEAM, TILE, ANIMALS } from "./sprites.js?v=20261221";
import { W, H, TPS, RULES, newGame, step, pos, moving, ring, fogNextAt } from "./sim.js?v=20261221";
import { createAI, think } from "./ai.js?v=20261221";
import { qrCanvas } from "./qr.js?v=20261221";
import { host, join, quick, validCode, ROOM_MS } from "./net.js?v=20270101";

var T = window.I18N ? I18N.t : function (k) { return k; };
// 帳號與戰績(全站共用的帳號;沒登入也會有這台裝置的快取帳號)
var PA = null;
import("../account.js?v=20261230").then(function (m) {
  PA = m.default;
  PA.mount($("acctBox"), [{ label: T("duel.statAi"), game: "duAi" }, { label: T("duel.statOn"), game: "duOn" }], T, window.toast);
}).catch(function () {});
function $(id) { return document.getElementById(id); }
var SP = buildSprites();
var LW = W * TILE, LH = H * TILE;          // 畫面的邏輯像素:208 × 176
var MS = 1000 / TPS;
var COUNT = 5;

var cv = $("cv"), ctx = cv.getContext("2d"), S = 1;
var game = null, raf = 0;

// ---------- 選單 ----------
var LEVELS = ["easy", "normal", "hard"];
var level = "normal";
try { if (LEVELS.indexOf(localStorage.getItem("duel-level")) >= 0) level = localStorage.getItem("duel-level"); } catch (e) {}

$("mRabbit").replaceWith(Object.assign(charCanvas("rabbit", 6), { id: "mRabbit", className: "hero" }));
$("mPanda").replaceWith(Object.assign(charCanvas("panda", 6), { id: "mPanda", className: "hero" }));

function syncLevel() {
  document.querySelectorAll("[data-lv]").forEach(function (b) {
    var on = b.dataset.lv === level;
    b.setAttribute("aria-checked", on); b.tabIndex = on ? 0 : -1;
  });
}
syncLevel();
$("lvl").addEventListener("click", function (e) {
  var b = e.target.closest("[data-lv]"); if (!b) return;
  level = b.dataset.lv; syncLevel();
  try { localStorage.setItem("duel-level", level); } catch (err) {}
});
$("lvl").addEventListener("keydown", function (e) {
  var k = LEVELS.indexOf(level), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!d) return;
  e.preventDefault();
  level = LEVELS[(k + d + 3) % 3]; syncLevel();
  document.querySelector('[data-lv="' + level + '"]').focus();
  try { localStorage.setItem("duel-level", level); } catch (err) {}
});
$("startBtn").addEventListener("click", function () { begin((Math.random() * 4294967296) | 0, Math.random() < 0.5 ? 0 : 1, null); });
$("againBtn").addEventListener("click", again);
$("menuBtn").addEventListener("click", toMenu);
$("quitBtn").addEventListener("click", toMenu);
$("resumeBtn").addEventListener("click", resume);
$("pauseBtn").addEventListener("click", pause);

function show(id) {
  ["menu", "room", "game"].forEach(function (k) { $(k).hidden = k !== id; });
  document.body.classList.toggle("playing", id === "game");
}

// 開一局。you:玩家是幾號(0 = 兔子左上、1 = 熊貓右下,隨機分配);net:連線對戰時的連線狀態
function begin(seed, you, net) {
  var s = newGame(seed, ANIMALS);
  game = {
    s: s, you: you, ai: net ? null : createAI(level, 1 - you), net: net, phase: "count", countLeft: COUNT * 1000,
    acc: 0, last: performance.now(), prev: null, fx: [], endAt: 0, banner: null,
    rIn: { dir: null, tap: null, shoot: false, pShoot: false, pBomb: false, pTurret: false }, recvAt: 0
  };
  if (net) { stopAgain(net); net.again = { me: false, foe: false }; }
  resetInput();
  buildHud();
  show("game");
  overlay("count");
  resize();
  $("game").scrollIntoView({ block: "start", behavior: "smooth" });
  cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
}

function again() {
  if (!game || !game.net) return begin((Math.random() * 4294967296) | 0, Math.random() < 0.5 ? 0 : 1, null);
  if (game.phase === "left") return;
  var n = game.net;
  n.again.me = true;
  n.conn.send({ t: "again" });
  againUi();
  maybeRematch();
  // 每秒再確認一次:重送「我要再來一局」,房主也每秒檢查雙方是不是都同意了
  if (!n.againTimer) n.againTimer = setInterval(function () {
    if (!game || game.net !== n || game.phase === "left" || n.conn.closed) return stopAgain(n);
    if (n.again.me) n.conn.send({ t: "again" });
    maybeRematch();
  }, 1000);
}
function stopAgain(n) { if (n && n.againTimer) { clearInterval(n.againTimer); n.againTimer = 0; } }
// 再來一局的提示:誰先提出、現在輪到誰按,畫面上說清楚(房主按了才會開始下一場)
function againUi() {
  var n = game && game.net;
  if (!n || game.phase === "left") return;
  var host = n.role === "host";
  $("againBtn").hidden = false;
  $("againBtn").disabled = n.again.me;
  $("againBtn").textContent = T(n.again.foe && !n.again.me ? (host ? "duel.net.startNext" : "duel.net.agree") : "duel.net.again");
  $("ovLevel").textContent = n.again.me ? T(host ? "duel.net.waitAgainHost" : "duel.net.waitAgainGuest")
    : n.again.foe ? T(host ? "duel.net.foeAgainHost" : "duel.net.foeAgainGuest") : T("duel.net.tag");
  $("ovLevel").classList.toggle("ask", !!(n.again.foe && !n.again.me));
}
// 房主:兩邊都按了「再來一局」就開新的一局
function maybeRematch() {
  var n = game && game.net;
  if (n && n.role === "host" && n.again.me && n.again.foe) hostStart(n);
}

function toMenu() {
  if (game && game.net) { stopAgain(game.net); game.net.conn.close(); }
  game = null; cancelAnimationFrame(raf);
  overlay(null); show("menu");
  $("startBtn").focus();
}

// ---------- 輸入 ----------
var KEY_DIR = { ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right" };
// tap:很快點一下方向(按下和放開落在同一個 tick 之間)也要算數,留到角色能動時才用掉
var held = [], touchDir = null, tap = null, shootHeld = false, press = {};
function resetInput() { held = []; touchDir = null; tap = null; shootHeld = false; press = {}; padDir(null); }
function curDir() { return touchDir || held[held.length - 1] || tap || null; }

addEventListener("keydown", function (e) {
  if (!game || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest && e.target.closest("input,textarea,select")) return;
  var d = KEY_DIR[e.code], used = true;
  if (e.code === "KeyP" || e.code === "Escape") { if (game.phase === "paused" || game.netMenu) resume(); else pause(); }
  else if (d) { if (held.indexOf(d) < 0) held.push(d); tap = d; }
  else if (e.code === "Space" || e.code === "KeyJ") { shootHeld = true; press.shoot = true; }
  else if (e.code === "KeyK" || e.code === "KeyB") act("bomb");
  else if (e.code === "KeyL" || e.code === "KeyT") act("turret");
  else used = false;
  if (used && (game.phase === "play" || game.phase === "count")) e.preventDefault();
});
addEventListener("keyup", function (e) {
  var d = KEY_DIR[e.code];
  if (d) held = held.filter(function (x) { return x !== d; });
  if (e.code === "Space" || e.code === "KeyJ") shootHeld = false;
});
addEventListener("blur", function () { held = []; shootHeld = false; });

function act(kind) {
  if (!game || game.phase !== "play") return;
  var me = game.s.players[game.you];
  if (kind === "bomb" ? !me.hasBomb : !me.hasTurret) { say(T(kind === "bomb" ? "duel.lockBomb" : "duel.lockTurret")); return; }
  press[kind] = true;
}

// 左手十字鍵:按住後手指滑動也能換方向
var pad = $("dpad");
var knob = pad.querySelector(".c");
function padDir(d) { touchDir = d; pad.dataset.dir = d || ""; if (!d) knob.style.transform = ""; }
function padFrom(e) {
  var r = pad.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  // 中間的圓鈕跟著手指,最多移到圓的邊緣
  var dist = Math.hypot(dx, dy), max = r.width * 0.3, k = dist > max ? max / dist : 1;
  knob.style.transform = "translate(" + (dx * k).toFixed(1) + "px," + (dy * k).toFixed(1) + "px)";
  if (dist < r.width * 0.12) return null;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
}
pad.addEventListener("pointerdown", function (e) { e.preventDefault(); pad.setPointerCapture(e.pointerId); padDir(padFrom(e)); if (touchDir) tap = touchDir; });
pad.addEventListener("pointermove", function (e) { if (pad.hasPointerCapture(e.pointerId)) padDir(padFrom(e)); });
["pointerup", "pointercancel", "lostpointercapture"].forEach(function (t) { pad.addEventListener(t, function () { padDir(null); }); });

function holdBtn(el, down, up) {
  el.addEventListener("pointerdown", function (e) { e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add("on"); down(); });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (t) { el.addEventListener(t, function () { el.classList.remove("on"); if (up) up(); }); });
  el.addEventListener("contextmenu", function (e) { e.preventDefault(); });
}
holdBtn($("bShoot"), function () { shootHeld = true; press.shoot = true; }, function () { shootHeld = false; });
holdBtn($("bBomb"), function () { act("bomb"); });
holdBtn($("bTurret"), function () { act("turret"); });
$("bBomb").querySelector(".ico").appendChild(iconCanvas("bomb", 2));
$("bTurret").querySelector(".ico").appendChild(iconCanvas("turret", 2));

// ---------- 血條 ----------
function buildHud() {
  [0, 1].forEach(function (n) {
    var p = game.s.players[n], box = $("hud" + n);
    box.style.setProperty("--team", TEAM[p.animal]);
    box.classList.toggle("you", n === game.you);
    box.innerHTML = "";
    box.appendChild(charCanvas(p.animal, 2));
    var info = document.createElement("div");
    info.className = "info";
    info.innerHTML = '<div class="who"><b>' + T(n === game.you ? "duel.you" : game.net ? "duel.foe" : "duel.cpu") + "</b> " + T("duel.a." + p.animal) + '</div><div class="hearts"></div><div class="items"></div>';
    box.appendChild(info);
    var items = info.querySelector(".items");
    ["bomb", "turret"].forEach(function (k) {
      var c = iconCanvas(k, 1); c.dataset.k = k; c.title = T("duel.item." + k); items.appendChild(c);
    });
  });
  updateHud();
}
function updateHud() {
  if (!game) return;
  game.s.players.forEach(function (p, n) {
    var box = $("hud" + n), hearts = box.querySelector(".hearts");
    var want = [];
    for (var i = 0; i < 3; i++) want.push(i < p.hp);
    if (hearts.dataset.v !== want.join()) {
      hearts.dataset.v = want.join(); hearts.innerHTML = "";
      want.forEach(function (on) { var c = document.createElement("canvas"); c.width = 7; c.height = 6; c.getContext("2d").drawImage(on ? SP.heart : SP.heartEmpty, 0, 0); hearts.appendChild(c); });
      hearts.setAttribute("aria-label", T("duel.hp", { n: p.hp }));
    }
    box.querySelectorAll(".items canvas").forEach(function (c) { c.classList.toggle("got", c.dataset.k === "bomb" ? p.hasBomb : p.hasTurret); });
  });
  updateClock();
  var me = game.s.players[game.you];
  $("bBomb").classList.toggle("locked", !me.hasBomb);
  $("bTurret").classList.toggle("locked", !me.hasTurret);
}

// 毒霧倒數:還沒出現時顯示離毒霧出現還有多久;出現後顯示離下一次往內擴大還有多久
function updateClock() {
  var s = game.s, el = $("clock"), nx = fogNextAt(s), left = Math.ceil((nx - s.tick) / TPS), txt;
  var mmss = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
  if (nx < 0) txt = T("duel.fogOn");
  else if (s.fog > 0) txt = T("duel.fogNext", { t: mmss });
  else txt = T("duel.fogIn", { t: mmss });
  if (el.textContent !== txt) el.textContent = txt;
  el.classList.toggle("warn", s.fog > 0 || left <= RULES.fogWarn / TPS);
}

// ---------- 疊在畫面上的文字(倒數、暫停、結果) ----------
function overlay(kind, data) {
  var ov = $("ov");
  ov.hidden = !kind; ov.dataset.kind = kind || "";
  $("ovCount").hidden = kind !== "count";
  $("ovPause").hidden = kind !== "pause";
  $("ovEnd").hidden = kind !== "end";
  if (kind !== "pause" && game) game.netMenu = false;
  if (kind === "pause") {
    $("ovPauseTtl").textContent = T(game.net ? "duel.net.leaveQ" : "duel.paused");
    $("resumeBtn").textContent = T(game.net ? "duel.net.stay" : "duel.resume");
    setTimeout(function () { $("resumeBtn").focus(); }, 50);
  }
  if (kind === "count") {
    var me = game.s.players[game.you];
    $("ovWho").innerHTML = T("duel.youAre", { a: '<b style="color:' + TEAM[me.animal] + '">' + T("duel.a." + me.animal) + "</b>" });
    $("ovNum").textContent = COUNT;
  }
  if (kind === "end") {
    var w = data, left = w === "left", txt = left ? "duel.net.left" : w === -1 ? "duel.draw" : w === game.you ? "duel.win" : "duel.lose";
    if (!left && window.used) used("duel", 5);
    if (!left && PA) PA.record(game.net ? "duOn" : "duAi", w === -1 ? "d" : w === game.you ? "w" : "l");
    $("ovResult").textContent = T(txt);
    $("ovResult").dataset.r = left ? "left" : w === -1 ? "draw" : w === game.you ? "win" : "lose";
    $("ovLevel").textContent = left ? "" : game.net ? "" : T("duel.lvTag", { lv: T("duel.lv." + level) });
    $("ovLevel").classList.remove("ask");
    $("againBtn").hidden = left;
    $("againBtn").disabled = false;
    $("againBtn").textContent = T(game.net ? "duel.net.again" : "duel.again");
    if (game.net) againUi();
    setTimeout(function () { (left ? $("menuBtn") : $("againBtn")).focus(); }, 50);
  }
}
var sayTimer = 0;
function say(msg) {
  var b = $("banner"); b.textContent = msg; b.classList.add("show");
  clearTimeout(sayTimer); sayTimer = setTimeout(function () { b.classList.remove("show"); }, 1800);
}

function pause() {
  if (!game || (game.phase !== "play" && game.phase !== "count")) return;
  if (game.net) {                     // 連線對戰不能暫停:只打開「要離開嗎」,遊戲照常進行
    game.netMenu = true; overlay("pause"); return;
  }
  game.paused = game.phase; game.phase = "paused";
  resetInput(); overlay("pause");
}
function resume() {
  if (game && game.netMenu) { game.netMenu = false; overlay(game.phase === "count" ? "count" : null); return; }
  if (!game || game.phase !== "paused") return;
  game.phase = game.paused; game.last = performance.now(); game.acc = 0;
  overlay(game.phase === "count" ? "count" : null);
}
document.addEventListener("visibilitychange", function () { if (document.hidden && game && !game.net) pause(); });

// ---------- 主迴圈 ----------
function snapshot(s) {
  var b = {};
  s.bullets.forEach(function (x) { b[x.id] = { x: x.x, y: x.y }; });
  return { p: s.players.map(pos), b: b };
}

function frame(now) {
  raf = requestAnimationFrame(frame);
  if (!game) return;
  var dt = Math.min(now - game.last, 250);
  game.last = now;
  if (game.phase === "count") {
    game.countLeft -= dt;
    var n = Math.ceil(game.countLeft / 1000);
    if (n > 0) { if ($("ovNum").textContent !== String(n)) { $("ovNum").textContent = n; bump($("ovNum")); } }
    else go();
  } else if (game.phase === "play") {
    game.acc += dt;
    while (game.acc >= MS && game.phase === "play") { game.acc -= MS; if (guest()) sendInput(); else tick(); }
  } else if (game.phase === "over" && now >= game.endAt && !game.shown) {
    game.shown = true; overlay("end", game.s.winner);
  }
  var alpha = game.phase !== "play" ? 1 : guest() ? Math.min(1, (now - game.recvAt) / MS) : game.acc / MS;
  render(alpha, now);
}
function go() { game.phase = "play"; game.acc = 0; game.recvAt = performance.now(); overlay(null); say(T("duel.go")); }
function guest() { return game.net && game.net.role === "guest"; }
function bump(el) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }

// 角色這個 tick 能不能接受新方向(點一下的方向在這時才算用掉)
function ready(p) { return !moving(p) || p.t + RULES.walk >= 1 - 1e-6; }

function tick() {
  var s = game.s, inputs = [];
  game.prev = snapshot(s);
  inputs[game.you] = { dir: curDir(), shoot: shootHeld || !!press.shoot, bomb: !!press.bomb, turret: !!press.turret };
  if (game.net) {                                   // 連線對戰:對手的指令從網路來
    var r = game.rIn;
    inputs[1 - game.you] = { dir: r.dir || r.tap, shoot: r.shoot || r.pShoot, bomb: r.pBomb, turret: r.pTurret };
    r.pShoot = r.pBomb = r.pTurret = false;
    if (ready(s.players[1 - game.you])) r.tap = null;
  } else inputs[1 - game.you] = think(game.ai, s);
  press = {};
  if (ready(s.players[game.you])) tap = null;
  step(s, inputs);
  if (game.net) {                                   // 房主算完這一刻,把整個狀態傳給對手(木箱裡的道具位置不傳)
    var o = Object.assign({}, s); delete o.items;
    game.net.conn.send({ t: "s", s: o });
  }
  afterStep(s);
}

function afterStep(s) {
  var hud = false, now = performance.now();
  s.events.forEach(function (e) {
    if (e.type === "crate") game.fx.push({ k: "puff", x: e.x, y: e.y, t0: now, d: 350 });
    if (e.type === "spark") game.fx.push({ k: "spark", x: e.x, y: e.y, t0: now, d: 160 });
    if (e.type === "turretDown") game.fx.push({ k: "puff", x: e.x, y: e.y, t0: now, d: 350 });
    if (e.type === "hit" || e.type === "pickup" || e.type === "dead") hud = true;
    if (e.type === "pickup" && e.n === game.you) say(T(e.kind === "bomb" ? "duel.gotBomb" : "duel.gotTurret"));
    if (e.type === "blocked" && e.n === game.you) say(T("duel.blocked"));
    if (e.type === "dead") game.fx.push({ k: "dead", n: e.n, t0: now, d: 900 });
    if (e.type === "fogWarn") say(T("duel.fogWarn"));
    if (e.type === "fog") { say(T("duel.fogNow")); updateClock(); }
    if (e.type === "fogWarn2") say(T("duel.fogWarn2"));
    if (e.type === "fogMore") { say(T("duel.fogMore")); updateClock(); }
  });
  if (hud) updateHud(); else if (s.tick % TPS === 0) updateClock();
  if (s.over) { game.phase = "over"; game.endAt = now + 1100; resetInput(); }
}

// ---------- 繪圖 ----------
function R(v) { return Math.round(v * S); }
function blit(img, x, y, w, h) { w = w || img.width; h = h || img.height; ctx.drawImage(img, R(x), R(y), R(x + w) - R(x), R(y + h) - R(y)); }
function box(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(R(x), R(y), R(x + w) - R(x), R(y + h) - R(y)); }

function render(alpha, now) {
  var s = game.s, prev = game.prev;
  ctx.imageSmoothingEnabled = false;
  for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
    var t = s.tiles[y * W + x], px = x * TILE, py = y * TILE;
    blit(SP.floor[(x + y) & 1], px, py);
    if (t === 1) blit(SP.rock, px, py);
    else if (t === 2) blit(s.crateHits[y * W + x] ? SP.crate2 : SP.crate, px, py);
  }
  s.pickups.forEach(function (p) {
    var bob = Math.round(Math.sin(now / 180) * 1.5);
    box(p.x * TILE + 2, p.y * TILE + 2 + bob, 12, 12, "rgba(255,255,255,.75)");
    blit(p.kind === "bomb" ? SP.bomb[0] : SP.turretIcon, p.x * TILE + 3, p.y * TILE + 3 + bob, 10, 10);
  });
  s.flames.forEach(function (f) { blit(SP.flame[(s.tick + f.x + f.y) & 1], f.x * TILE, f.y * TILE); });
  s.bombs.forEach(function (b) {
    var lit = ((s.tick / (b.fuse < 16 ? 2 : 6)) | 0) & 1;
    var grow = b.fuse < 16 && lit ? 1 : 0;
    blit(SP.bomb[lit], b.x * TILE - grow, b.y * TILE - grow, TILE + grow * 2, TILE + grow * 2);
  });
  s.turrets.forEach(function (t) {
    var who = s.players[t.owner].animal;
    if (t.life < 20 && (t.life >> 1) & 1) return;   // 快消失時閃爍
    blit(SP.turret[who][t.dir], t.x * TILE, t.y * TILE);
    if (t.hp < 2) box(t.x * TILE + 7, t.y * TILE + 7, 2, 2, "#2f3136");
  });

  // 毒霧:紫色霧氣加上慢慢飄動的點;出現前 5 秒外圈閃爍提醒
  // 下一圈出現前 5 秒,那一圈閃爍提醒
  var fogNx = fogNextAt(s), fogLeft = fogNx - s.tick, warn = fogNx >= 0 && fogLeft <= 5 * TPS && fogLeft > 0;
  if (s.fog > 0 || warn) {
    for (var fy = 0; fy < H; fy++) for (var fx = 0; fx < W; fx++) {
      var rg = ring(fx, fy);
      if (rg > s.fog || (rg === s.fog && !warn)) continue;
      var tx = fx * TILE, ty = fy * TILE;
      if (rg === s.fog) { if (((now / 250) | 0) & 1) box(tx, ty, TILE, TILE, "rgba(150,70,200,.28)"); continue; }
      box(tx, ty, TILE, TILE, "rgba(120,60,170,.42)");
      var ph = now / 900 + fx * 1.7 + fy * 2.3;
      box(tx + 3 + Math.round(Math.sin(ph) * 2), ty + 4 + Math.round(Math.cos(ph * 0.8) * 2), 3, 3, "rgba(205,170,255,.55)");
      box(tx + 10 + Math.round(Math.cos(ph) * 2), ty + 10 + Math.round(Math.sin(ph * 1.2) * 2), 2, 2, "rgba(205,170,255,.45)");
    }
  }

  // 角色
  s.players.forEach(function (p, n) {
    var cur = pos(p), pp = prev ? prev.p[n] : cur;
    var x = Math.round((pp.x + (cur.x - pp.x) * alpha) * TILE), y = Math.round((pp.y + (cur.y - pp.y) * alpha) * TILE);
    var team = TEAM[p.animal];
    if (!p.alive) {
      var d = game.fx.filter(function (f) { return f.k === "dead" && f.n === n; })[0];
      var k = d ? Math.min(1, (now - d.t0) / d.d) : 1;
      ctx.globalAlpha = 1 - k * 0.8;
      blit(SP[p.animal], x, y + Math.round(k * 3));
      ctx.globalAlpha = 1;
      return;
    }
    box(x + 2, y + 13, 12, 3, team);
    if (p.fogT > 0) {                                  // 在毒霧裡:頭上顯示還剩多久會扣血
      var k = p.fogT / RULES.fogHurt, my = y < 4 ? y + 17 : y - 4;   // 在最上排就畫到腳下
      box(x + 1, my, 14, 3, "#2a1838");
      box(x + 2, my + 1, Math.max(1, Math.round(12 * k)), 1, k > 0.66 ? "#ff5a6e" : "#c58bff");
    }
    if (p.inv > 0 && ((p.inv >> 1) & 1)) return;     // 受傷無敵時閃爍
    var bob = moving(p) && ((s.tick >> 1) & 1) ? -1 : 0;
    blit(SP[p.animal], x, y + bob);
    // 手槍:畫在面向的那一側
    var g = { right: [13, 10, 3, 2], left: [0, 10, 3, 2], down: [11, 13, 2, 3], up: [11, 3, 2, 3] }[p.face];
    box(x + g[0], y + g[1] + bob, g[2], g[3], "#3a3d44");
    if (n === game.you) game.youAt = { x: x, y: y, team: team, bob: bob, p: p };
    if (n === game.you) {                              // 「你」的標記
      var big = game.phase === "count", hop = Math.round(Math.sin(now / 160) * (big ? 2 : 1));
      var ty = y - (big ? 9 : 6) + hop;
      if (ty >= 0) {                                   // 往下指的箭頭
        box(x + 5, ty, 6, 2, "#fff"); box(x + 6, ty + 2, 4, 1, "#fff"); box(x + 7, ty + 3, 2, 1, "#fff");
        box(x + 6, ty, 4, 1, team);
      } else {                                         // 在最上排:改畫在腳下、往上指
        ty = y + 17 + (big ? 3 : 1) - hop;
        box(x + 7, ty, 2, 1, "#fff"); box(x + 6, ty + 1, 4, 1, "#fff"); box(x + 5, ty + 2, 6, 2, "#fff");
        box(x + 6, ty + 3, 4, 1, team);
      }
    }
  });

  // 子彈
  s.bullets.forEach(function (b) {
    var pb = prev && prev.b[b.id] ? prev.b[b.id] : b;
    var bx = (pb.x + (b.x - pb.x) * alpha) * TILE + 8, by = (pb.y + (b.y - pb.y) * alpha) * TILE + 8;
    bx = Math.round(bx); by = Math.round(by);
    box(bx - 3, by - 3, 6, 6, "#26282e");
    box(bx - 2, by - 2, 4, 4, TEAM[s.players[b.owner].animal]);
    box(bx - 1, by - 1, 2, 2, "#fff");
  });

  // 小特效
  game.fx = game.fx.filter(function (f) {
    var k = (now - f.t0) / f.d;
    if (k >= 1) return f.k === "dead";
    if (f.k === "puff") {
      var r = 2 + k * 7, cx = f.x * TILE + 8, cy = f.y * TILE + 8, c = "rgba(154,101,51," + (1 - k) + ")";
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d) { box(cx + d[0] * r - 1.5, cy + d[1] * r - 1.5, 3, 3, c); });
    }
    if (f.k === "spark") { box(f.x * TILE + 7, f.y * TILE + 7, 2, 2, "rgba(255,240,140," + (1 - k) + ")"); }
    return true;
  });

  // 倒數時把地圖壓暗一點,角色標記更明顯
  if (game.phase === "count" || game.phase === "paused") box(0, 0, LW, LH, "rgba(20,16,30," + (game.phase === "count" ? ".5" : ".28") + ")");
  // 倒數時:把「你」的角色重畫在暗幕上面,外面加一圈閃動的光圈和大大的「你」
  if (game.phase === "count" && game.youAt) {
    var ya = game.youAt, pulse = (Math.sin(now / 140) + 1) / 2, g2 = Math.round(2 + pulse * 3);
    ctx.fillStyle = "rgba(255,255,255," + (0.18 + pulse * 0.2) + ")";
    ctx.fillRect(R(ya.x - g2), R(ya.y - g2), R(16 + g2 * 2) - R(0), R(16 + g2 * 2));
    [[-g2, -g2, 16 + g2 * 2, 1], [-g2, 15 + g2, 16 + g2 * 2, 1], [-g2, -g2, 1, 16 + g2 * 2], [15 + g2, -g2, 1, 16 + g2 * 2]].forEach(function (b) { box(ya.x + b[0], ya.y + b[1], b[2], b[3], "#fff"); });
    blit(SP[ya.p.animal], ya.x, ya.y + ya.bob);
    var gg = { right: [13, 10, 3, 2], left: [0, 10, 3, 2], down: [11, 13, 2, 3], up: [11, 3, 2, 3] }[ya.p.face];
    box(ya.x + gg[0], ya.y + gg[1] + ya.bob, gg[2], gg[3], "#3a3d44");
    var label = T("duel.you"), fs = Math.round(S * 7), up = ya.y > 22;
    ctx.font = "800 " + fs + "px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    var lx = (ya.x + 8) * S, ly = (up ? ya.y - 12 : ya.y + 28) * S + Math.round(Math.sin(now / 160) * S * 1.5);
    ctx.lineWidth = Math.max(2, S * 1.6); ctx.strokeStyle = ya.team; ctx.lineJoin = "round"; ctx.strokeText(label, lx, ly);
    ctx.fillStyle = "#fff"; ctx.fillText(label, lx, ly);
  }
}

// ---------- 版面:畫面寬度跟著螢幕,手機上留空間給按鍵 ----------
function resize() {
  var wrap = $("stage"), avail = wrap.parentElement.clientWidth;
  var padH = getComputedStyle($("pad")).display === "none" ? 0 : $("pad").offsetHeight + 12;
  var maxH = innerHeight - padH - $("hud").offsetHeight - 40;
  var w = Math.max(200, Math.min(avail, 720, maxH * LW / LH));
  wrap.style.width = Math.round(w) + "px";
  var dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(w * dpr); cv.height = Math.round(w * dpr * LH / LW);
  S = cv.width / LW;
  if (game) render(1, performance.now());
}
addEventListener("resize", function () { if (game) resize(); });

// ---------- 連線對戰 ----------
// 房主(建立房間的人)負責跑遊戲規則,每一刻把狀態傳給對手;對手只送出自己的操作,收到狀態就畫出來
var cancelRoom = null, DIRSET = { up: 1, down: 1, left: 1, right: 1 };

function wire(net) {
  net.conn.onmessage = function (m) { onNet(net, m); };
  net.conn.onclose = function () { onLost(net); };
}

function hostStart(net) {
  var seed = (Math.random() * 4294967296) | 0, hostSlot = Math.random() < 0.5 ? 0 : 1;
  net.conn.send({ t: "start", seed: seed, you: 1 - hostSlot });
  begin(seed, hostSlot, net);
}

function sendInput() {
  game.net.conn.send({
    t: "in", d: touchDir || held[held.length - 1] || null, tap: tap,
    s: shootHeld || !!press.shoot, b: !!press.bomb, u: !!press.turret
  });
  press = {}; tap = null;
}

function onNet(net, m) {
  if (m.t === "start" && net.role === "guest" && (m.you === 0 || m.you === 1)) return begin(m.seed | 0, m.you, net);
  if (!game || game.net !== net) return;
  if (m.t === "in" && net.role === "host") {
    var r = game.rIn;
    r.dir = DIRSET[m.d] ? m.d : null;
    r.shoot = !!m.s;
    if (m.s) r.pShoot = true;
    if (m.b) r.pBomb = true;
    if (m.u) r.pTurret = true;
    if (DIRSET[m.tap]) r.tap = m.tap;
  } else if (m.t === "s" && net.role === "guest" && m.s && m.s.players) {
    if (game.phase === "count") go();
    if (game.phase !== "play") return;
    game.prev = snapshot(game.s);
    game.s = m.s; game.s.items = {};
    game.recvAt = performance.now();
    afterStep(game.s);
  } else if (m.t === "again") {
    var was = net.again.foe;
    net.again.foe = true;
    if (game.shown && !was) { againUi(); if (!net.again.me && window.toast) toast(T(net.role === "host" ? "duel.net.foeAgainHost" : "duel.net.foeAgainGuest"), 4000); }
    maybeRematch();
  }
}

function onLost(net) {
  stopAgain(net);
  if (game && game.net === net) {
    game.phase = "left"; game.shown = true;
    resetInput(); overlay("end", "left");
  } else if (!$("room").hidden) roomStatus(T("duel.net.e.lost"), false, true);
}

function roomStatus(msg, busy, bad) {
  $("roomMsg").textContent = msg;
  $("roomSpin").hidden = !busy;
  $("roomStatus").classList.toggle("bad", !!bad);
}
function roomUrl(code) {
  var u = new URL(location.href), sig = u.searchParams.get("sig");
  u.search = ""; u.hash = "";
  u.searchParams.set("room", code);
  if (sig) u.searchParams.set("sig", sig);
  return u.toString();
}
function dropRoomParam() {
  var u = new URL(location.href);
  if (!u.searchParams.has("room")) return;
  u.searchParams.delete("room");
  history.replaceState(null, "", u.toString());
}
function closeRoom() { if (cancelRoom) { cancelRoom(); cancelRoom = null; } stopDeadline(); }

// 房間(和隨機配對)5 分鐘內沒開始就自動關閉:刪掉伺服器上的房間,回到遊戲主頁
var roomKind = "", roomEnd = 0, roomTimer = 0;
function startDeadline() { roomEnd = Date.now() + ROOM_MS; resumeDeadline(); }
function resumeDeadline() { clearInterval(roomTimer); roomTimer = setInterval(tickDeadline, 1000); tickDeadline(); }
function pauseDeadline() { clearInterval(roomTimer); roomTimer = 0; $("roomTimer").hidden = true; }
function stopDeadline() { pauseDeadline(); roomEnd = 0; }
function tickDeadline() {
  var left = Math.max(0, Math.ceil((roomEnd - Date.now()) / 1000));
  $("roomTimer").hidden = false;
  $("roomTimer").textContent = T(roomKind === "quick" ? "duel.net.quickLeft" : "duel.net.closeIn", { t: Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0") });
  if (left > 0) return;
  var msg = T(roomKind === "quick" ? "duel.net.noMatch" : "duel.net.expired");
  closeRoom(); dropRoomParam();
  show("menu");
  $("netNote").textContent = msg; $("netNote").hidden = false;
  if (window.toast) toast(msg, 5000);
}
function roomScreen(kind, title) {
  closeRoom();
  roomKind = kind;
  $("netNote").hidden = true;
  show("room");
  $("roomTtl").textContent = title;
  $("roomHost").hidden = true; $("roomRetry").hidden = true;
}
function netStart(conn) {
  cancelRoom = null; stopDeadline(); dropRoomParam();
  var net = { conn: conn, role: conn.role }; wire(net);
  if (conn.role === "host") hostStart(net); else roomStatus(T("duel.net.waitStart"), true);
}
function netFail(key) {
  cancelRoom = null; stopDeadline(); dropRoomParam();
  $("roomHost").hidden = true; $("roomRetry").hidden = roomKind === "join";
  roomStatus(T("duel.net.e." + key), false, true);
}

function startHost() {
  roomScreen("host", T("duel.net.hostTtl"));
  roomStatus(T("duel.net.making"), true);
  cancelRoom = host({
    ready: function (code) {
      var url = roomUrl(code);
      $("roomCode").textContent = code;
      $("roomUrl").value = url;
      var q = qrCanvas(url, 6); q.setAttribute("role", "img"); q.setAttribute("aria-label", T("duel.net.qr"));
      $("qr").replaceChildren(q);
      $("roomHost").hidden = false;
      roomStatus(T("duel.net.waiting"), true);
      startDeadline();
    },
    joined: function () { pauseDeadline(); roomStatus(T("duel.net.connecting"), true); },
    open: netStart, fail: netFail
  });
}

function startQuick() {
  roomScreen("quick", T("duel.net.quickTtl"));
  roomStatus(T("duel.net.searching"), true);
  startDeadline();
  cancelRoom = quick({
    searching: function () { if (!roomTimer && roomEnd) resumeDeadline(); roomStatus(T("duel.net.searching"), true); },
    waiting: function () { roomStatus(T("duel.net.waitRandom"), true); },
    joined: function () { pauseDeadline(); roomStatus(T("duel.net.connecting"), true); },
    open: netStart, fail: netFail
  });
}

function startJoin(code) {
  roomScreen("join", T("duel.net.joinTtl", { c: code }));
  roomStatus(T("duel.net.joining"), true);
  cancelRoom = join(code, { open: netStart, fail: netFail });
}

$("hostBtn").addEventListener("click", startHost);
$("quickBtn").addEventListener("click", startQuick);
$("roomRetry").addEventListener("click", function () { if (roomKind === "quick") startQuick(); else startHost(); });
$("roomCancel").addEventListener("click", function () { closeRoom(); dropRoomParam(); show("menu"); $("hostBtn").focus(); });
$("joinForm").addEventListener("submit", function (e) {
  e.preventDefault();
  var c = $("joinCode").value.trim();
  if (!validCode(c)) { $("joinCode").setCustomValidity(T("duel.net.badCode")); $("joinCode").reportValidity(); return; }
  startJoin(c);
});
$("joinCode").addEventListener("input", function () { this.setCustomValidity(""); this.value = this.value.replace(/[^0-9]/g, ""); });
$("copyBtn").addEventListener("click", async function () {
  var url = $("roomUrl").value;
  try { await navigator.clipboard.writeText(url); if (window.toast) toast(T("duel.net.copied")); }
  catch (e) { $("roomUrl").select(); }
});
if (navigator.share) {
  $("shareBtn").hidden = false;
  $("shareBtn").addEventListener("click", function () {
    navigator.share({ title: T("duel.title"), text: T("duel.net.invite"), url: $("roomUrl").value }).catch(function () {});
  });
}
addEventListener("pagehide", function () { closeRoom(); if (game && game.net) game.net.conn.close(); });

// 打開別人分享的房間網址:直接加入
(function () {
  var c = new URLSearchParams(location.search).get("room");
  if (c) { if (validCode(c)) startJoin(c); else dropRoomParam(); }
})();
