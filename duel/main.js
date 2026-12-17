// 動物射擊對決:畫面、操作、遊戲流程(選單 → 倒數 5 秒 → 對戰 → 結果)
import { buildSprites, charCanvas, iconCanvas, TEAM, TILE, ANIMALS } from "./sprites.js";
import { W, H, TPS, RULES, newGame, step, pos, moving, ring } from "./sim.js";
import { createAI, think } from "./ai.js";

var T = window.I18N ? I18N.t : function (k) { return k; };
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
$("startBtn").addEventListener("click", start);
$("againBtn").addEventListener("click", start);
$("menuBtn").addEventListener("click", toMenu);
$("quitBtn").addEventListener("click", toMenu);
$("resumeBtn").addEventListener("click", resume);
$("pauseBtn").addEventListener("click", pause);

function show(id) {
  $("menu").hidden = id !== "menu"; $("game").hidden = id !== "game";
  document.body.classList.toggle("playing", id === "game");
}

function start() {
  var you = Math.random() < 0.5 ? 0 : 1;       // 隨機分配角色;兔子固定左上、熊貓固定右下
  var s = newGame((Math.random() * 4294967296) | 0, ANIMALS);
  game = {
    s: s, you: you, ai: createAI(level, 1 - you), phase: "count", countLeft: COUNT * 1000,
    acc: 0, last: performance.now(), prev: null, fx: [], endAt: 0, banner: null
  };
  resetInput();
  buildHud();
  show("game");
  overlay("count");
  resize();
  $("game").scrollIntoView({ block: "start", behavior: "smooth" });
  cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
}

function toMenu() {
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
  if (e.code === "KeyP" || e.code === "Escape") { if (game.phase === "paused") resume(); else pause(); }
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
function padDir(d) { touchDir = d; pad.dataset.dir = d || ""; }
function padFrom(e) {
  var r = pad.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  if (Math.max(Math.abs(dx), Math.abs(dy)) < r.width * 0.12) return null;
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
    info.innerHTML = '<div class="who"><b>' + T(n === game.you ? "duel.you" : "duel.cpu") + "</b> " + T("duel.a." + p.animal) + '</div><div class="hearts"></div><div class="items"></div>';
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

// 毒霧倒數:開打後顯示離毒霧出現還有多久
function updateClock() {
  var s = game.s, el = $("clock"), left = Math.ceil((RULES.fogAt - s.tick) / TPS), txt;
  if (s.fog > 0) txt = T("duel.fogOn");
  else txt = T("duel.fogIn", { t: Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0") });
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
  if (kind === "count") {
    var me = game.s.players[game.you];
    $("ovWho").innerHTML = T("duel.youAre", { a: '<b style="color:' + TEAM[me.animal] + '">' + T("duel.a." + me.animal) + "</b>" });
    $("ovNum").textContent = COUNT;
  }
  if (kind === "end") {
    var w = data, txt = w === -1 ? "duel.draw" : w === game.you ? "duel.win" : "duel.lose";
    $("ovResult").textContent = T(txt);
    $("ovResult").dataset.r = w === -1 ? "draw" : w === game.you ? "win" : "lose";
    $("ovLevel").textContent = T("duel.lvTag", { lv: T("duel.lv." + level) });
    setTimeout(function () { $("againBtn").focus(); }, 50);
  }
}
var sayTimer = 0;
function say(msg) {
  var b = $("banner"); b.textContent = msg; b.classList.add("show");
  clearTimeout(sayTimer); sayTimer = setTimeout(function () { b.classList.remove("show"); }, 1800);
}

function pause() {
  if (!game || (game.phase !== "play" && game.phase !== "count")) return;
  game.paused = game.phase; game.phase = "paused";
  resetInput(); overlay("pause");
}
function resume() {
  if (!game || game.phase !== "paused") return;
  game.phase = game.paused; game.last = performance.now(); game.acc = 0;
  overlay(game.phase === "count" ? "count" : null);
}
document.addEventListener("visibilitychange", function () { if (document.hidden) pause(); });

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
    else { game.phase = "play"; game.acc = 0; overlay(null); say(T("duel.go")); }
  } else if (game.phase === "play") {
    game.acc += dt;
    while (game.acc >= MS && game.phase === "play") { game.acc -= MS; tick(); }
  } else if (game.phase === "over" && now >= game.endAt && !game.shown) {
    game.shown = true; overlay("end", game.s.winner);
  }
  render(game.phase === "play" ? game.acc / MS : 1, now);
}
function bump(el) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }

function tick() {
  var s = game.s, inputs = [];
  game.prev = snapshot(s);
  inputs[game.you] = { dir: curDir(), shoot: shootHeld || !!press.shoot, bomb: !!press.bomb, turret: !!press.turret };
  inputs[1 - game.you] = think(game.ai, s);
  press = {};
  var me = s.players[game.you];
  if (!moving(me) || me.t + RULES.walk >= 1 - 1e-6) tap = null;   // 這個 tick 角色能接受方向,點一下的方向就算用掉了
  step(s, inputs);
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
  var fogLeft = RULES.fogAt - s.tick, warn = s.fog === 0 && fogLeft <= 5 * TPS && fogLeft > 0;
  if (s.fog > 0 || warn) {
    for (var fy = 0; fy < H; fy++) for (var fx = 0; fx < W; fx++) {
      if (ring(fx, fy) >= Math.max(s.fog, 1)) continue;
      var tx = fx * TILE, ty = fy * TILE;
      if (warn) { if (((now / 250) | 0) & 1) box(tx, ty, TILE, TILE, "rgba(150,70,200,.28)"); continue; }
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


