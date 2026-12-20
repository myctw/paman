// 動物射擊對決:遊戲規則。純資料,不碰畫面也不碰輸入。
// 下一刻 = step(狀態, [玩家0指令, 玩家1指令]);電腦對手、之後的連線對戰都共用這一份
export var W = 13, H = 11, TPS = 20;
export var FLOOR = 0, ROCK = 1, CRATE = 2;
export var DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export var DIR_NAMES = ["up", "down", "left", "right"];

export var RULES = {
  walk: 0.3125,     // 每 tick 走 0.3125 格 = 每秒 6.25 格
  bullet: 0.375,    // 子彈每 tick 0.375 格 = 每秒 7.5 格,看得到就躲得掉
  gunCd: 10,        // 手槍 0.5 秒一發
  fuse: 50,         // 炸彈 2.5 秒爆炸
  flame: 10,        // 火焰停留 0.5 秒
  range: 2,         // 火焰往四個方向延伸 2 格
  turretCd: 40,     // 機關每 2 秒發射
  turretFirst: 16,  // 放下後第一發的等待時間
  turretHp: 2,
  turretLife: 100,  // 機關放下後 5 秒就會消失
  maxTurrets: 2,    // 每人同時最多 2 座,放第 3 座時最舊的會消失
  hp: 3,
  inv: 30,          // 受傷後 1.5 秒無敵
  crateHp: 2,       // 木箱挨兩發子彈才會破
  fogAt: 40 * 20,   // 開打 40 秒後,最外圈出現毒霧
  fogStep: 10 * 20, // 之後每 10 秒再往內擴大一圈
  fogMax: 5,        // 最多 5 圈(棋盤 13×11,留下正中間一排)
  fogWarn: 10 * 20, // 毒霧出現前 10 秒先提醒
  fogHurt: 3 * 20   // 在毒霧裡待超過 3 秒扣 1 顆心(繼續待著每 3 秒再扣)
};
var SPAWN = [[0, 0], [W - 1, H - 1]];

// 可重現的亂數(之後連線對戰兩邊要算出同一張地圖)
export function rand(s) {
  var t = s.seed = (s.seed + 0x6D2B79F5) | 0;
  t = Math.imul(t ^ t >>> 15, 1 | t);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}

export function idx(x, y) { return y * W + x; }
export function inside(x, y) { return x >= 0 && y >= 0 && x < W && y < H; }

function connected(tiles) {
  var open = 0, seen = new Uint8Array(W * H), q = [0];
  tiles.forEach(function (t) { if (t !== ROCK) open++; });
  seen[0] = 1;
  for (var n = 0; n < q.length; n++) {
    var i = q[n], x = i % W, y = (i / W) | 0;
    DIR_NAMES.forEach(function (d) {
      var nx = x + DIRS[d][0], ny = y + DIRS[d][1];
      if (!inside(nx, ny)) return;
      var j = idx(nx, ny);
      if (!seen[j] && tiles[j] !== ROCK) { seen[j] = 1; q.push(j); }
    });
  }
  return q.length === open;
}

// 地圖:石頭(打不壞)和木箱(可破壞)隨機擺放,點對稱(轉 180 度一樣),兩邊公平
function genMap(s) {
  for (var tries = 0; tries < 80; tries++) {
    var tiles = new Array(W * H).fill(FLOOR), half = [];
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var i = idx(x, y), j = idx(W - 1 - x, H - 1 - y);
      if (j < i) continue;
      var r = rand(s), t = r < 0.11 ? ROCK : r < 0.58 ? CRATE : FLOOR;
      var d = Math.min(x + y, (W - 1 - x) + (H - 1 - y));
      if (d <= 1) t = FLOOR;                 // 出生點和旁邊兩格留空
      else if (d === 2 && t === ROCK) t = CRATE;
      tiles[i] = t; tiles[j] = t;
      if (t === CRATE && j !== i) half.push(i);
    }
    if (!connected(tiles) || half.length < 8) continue;
    // 木箱裡藏道具:每半邊 2 個炸彈、2 個機關,另一半鏡射同樣位置
    for (var k = half.length - 1; k > 0; k--) { var m = Math.floor(rand(s) * (k + 1)), tmp = half[k]; half[k] = half[m]; half[m] = tmp; }
    var items = {};
    ["bomb", "turret", "bomb", "turret"].forEach(function (kind, n) {
      var i = half[n], x = i % W, y = (i / W) | 0;
      items[i] = kind; items[idx(W - 1 - x, H - 1 - y)] = kind;
    });
    return { tiles: tiles, items: items };
  }
  throw new Error("map");
}

// animals:[出生在左上的角色, 出生在右下的角色]
export function newGame(seed, animals) {
  var s = {
    seed: seed | 0 || 1, tick: 0, over: false, winner: null, nextId: 1,
    bullets: [], bombs: [], flames: [], turrets: [], pickups: [], events: [], crateHits: {}, fog: 0
  };
  var m = genMap(s);
  s.tiles = m.tiles; s.items = m.items;
  s.players = [0, 1].map(function (n) {
    var sp = SPAWN[n];
    return {
      n: n, animal: animals[n], x: sp[0], y: sp[1], tx: sp[0], ty: sp[1], t: 0,
      face: n === 0 ? "down" : "up", hp: RULES.hp, inv: 0, gunCd: 0,
      hasBomb: false, hasTurret: false, alive: true, fogT: 0
    };
  });
  return s;
}

// 毒霧:由外往內算第幾圈(最外圈是 0),圈數小於 s.fog 的格子都在毒霧裡
export function ring(x, y) { return Math.min(x, y, W - 1 - x, H - 1 - y); }
export function inFog(s, x, y) { return ring(x, y) < s.fog; }
// 下一圈毒霧在第幾個 tick 出現;已經到最大圈數就回傳 -1
export function fogNextAt(s) { return s.fog >= RULES.fogMax ? -1 : RULES.fogAt + s.fog * RULES.fogStep; }

export function pos(p) { return { x: p.x + (p.tx - p.x) * p.t, y: p.y + (p.ty - p.y) * p.t }; }
// 角色目前算在哪一格(走到一半以上就算下一格)
export function cell(p) { return p.t >= 0.5 ? { x: p.tx, y: p.ty } : { x: p.x, y: p.y }; }
export function moving(p) { return p.tx !== p.x || p.ty !== p.y; }

export function bombAt(s, x, y) { for (var i = 0; i < s.bombs.length; i++) if (s.bombs[i].x === x && s.bombs[i].y === y) return s.bombs[i]; return null; }
export function turretAt(s, x, y) { for (var i = 0; i < s.turrets.length; i++) if (s.turrets[i].x === x && s.turrets[i].y === y) return s.turrets[i]; return null; }
function pickupAt(s, x, y) { for (var i = 0; i < s.pickups.length; i++) if (s.pickups[i].x === x && s.pickups[i].y === y) return i; return -1; }

export function walkable(s, x, y, self) {
  if (!inside(x, y) || s.tiles[idx(x, y)] !== FLOOR) return false;
  if (bombAt(s, x, y) || turretAt(s, x, y)) return false;
  for (var i = 0; i < s.players.length; i++) {
    var o = s.players[i];
    if (o === self || !o.alive) continue;
    if ((o.x === x && o.y === y) || (o.tx === x && o.ty === y)) return false;
  }
  return true;
}

function ev(s, type, data) { data = data || {}; data.type = type; s.events.push(data); }

function move(s, p, dir) {
  var carry = 0;
  // 走到一半按相反方向:立刻掉頭走回去,不用等走完這一格
  if (dir && moving(p) && p.tx - p.x === -DIRS[dir][0] && p.ty - p.y === -DIRS[dir][1]) {
    var ox = p.x, oy = p.y;
    p.x = p.tx; p.y = p.ty; p.tx = ox; p.ty = oy; p.t = 1 - p.t; p.face = dir;
  }
  if (moving(p)) {
    p.t += RULES.walk;
    if (p.t < 1 - 1e-6) return;
    carry = Math.max(0, p.t - 1);                       // 多走的那一點接到下一格,速度才平順
    p.x = p.tx; p.y = p.ty; p.t = 0;
  }
  if (!dir) return;
  p.face = dir;
  var nx = p.x + DIRS[dir][0], ny = p.y + DIRS[dir][1];
  if (walkable(s, nx, ny, p)) { p.tx = nx; p.ty = ny; p.t = carry; }
}

function fire(s, owner, x, y, dir, from) {
  var d = DIRS[dir];
  s.bullets.push({ id: s.nextId++, owner: owner, x: x + d[0] * 0.55, y: y + d[1] * 0.55, dir: dir, from: from || 0 });
}

function hurt(s, p) {
  if (!p.alive || p.inv > 0) return;
  p.hp--; p.inv = RULES.inv;
  ev(s, "hit", { n: p.n });
  if (p.hp <= 0) { p.alive = false; ev(s, "dead", { n: p.n }); }
}

function breakCrate(s, x, y) {
  var i = idx(x, y);
  s.tiles[i] = FLOOR; delete s.crateHits[i];
  ev(s, "crate", { x: x, y: y });
  if (s.items[i]) { s.pickups.push({ x: x, y: y, kind: s.items[i] }); delete s.items[i]; }
}

function addFlame(s, x, y, owner) {
  for (var i = 0; i < s.flames.length; i++) if (s.flames[i].x === x && s.flames[i].y === y) { s.flames[i].t = RULES.flame; return; }
  s.flames.push({ x: x, y: y, t: RULES.flame, owner: owner });
}

// 炸彈爆炸的十字範圍(被石頭擋住;碰到木箱會燒掉木箱並停下)
export function blast(s, x, y) {
  var out = [{ x: x, y: y }];
  DIR_NAMES.forEach(function (d) {
    for (var r = 1; r <= RULES.range; r++) {
      var nx = x + DIRS[d][0] * r, ny = y + DIRS[d][1] * r;
      if (!inside(nx, ny)) break;
      var t = s.tiles[idx(nx, ny)];
      if (t === ROCK) break;
      out.push({ x: nx, y: ny, crate: t === CRATE });
      if (t === CRATE) break;
    }
  });
  return out;
}

function explode(s, b) {
  var q = [b];
  while (q.length) {
    var cur = q.shift(), k = s.bombs.indexOf(cur);
    if (k < 0) continue;
    s.bombs.splice(k, 1);
    ev(s, "boom", { x: cur.x, y: cur.y });
    blast(s, cur.x, cur.y).forEach(function (c) {
      if (c.crate) breakCrate(s, c.x, c.y);
      addFlame(s, c.x, c.y, cur.owner);
      var nb = bombAt(s, c.x, c.y);
      if (nb) q.push(nb);                                  // 連鎖引爆
      var tu = turretAt(s, c.x, c.y);
      if (tu) { s.turrets.splice(s.turrets.indexOf(tu), 1); ev(s, "turretDown", { x: tu.x, y: tu.y }); }
    });
  }
}

function placeBomb(s, p) {
  if (s.bombs.some(function (b) { return b.owner === p.n; })) return; // 同時只能有一顆
  var c = cell(p);
  if (bombAt(s, c.x, c.y) || turretAt(s, c.x, c.y)) return;
  s.bombs.push({ id: s.nextId++, owner: p.n, x: c.x, y: c.y, fuse: RULES.fuse });
  ev(s, "place", { n: p.n, kind: "bomb" });
}

function placeTurret(s, p) {
  if (moving(p)) return;
  var d = DIRS[p.face], x = p.x + d[0], y = p.y + d[1];
  if (!walkable(s, x, y, p) || pickupAt(s, x, y) >= 0) { ev(s, "blocked", { n: p.n }); return; }
  var mine = s.turrets.filter(function (t) { return t.owner === p.n; });
  if (mine.length >= RULES.maxTurrets) s.turrets.splice(s.turrets.indexOf(mine[0]), 1);
  s.turrets.push({ id: s.nextId++, owner: p.n, x: x, y: y, dir: p.face, cd: RULES.turretFirst, hp: RULES.turretHp, life: RULES.turretLife });
  ev(s, "place", { n: p.n, kind: "turret" });
}

function moveBullets(s) {
  s.bullets = s.bullets.filter(function (b) {
    var d = DIRS[b.dir];
    b.x += d[0] * RULES.bullet; b.y += d[1] * RULES.bullet;
    var cx = Math.round(b.x), cy = Math.round(b.y);
    if (!inside(cx, cy)) return false;
    var i = idx(cx, cy), t = s.tiles[i];
    if (t === ROCK) { ev(s, "spark", { x: b.x, y: b.y }); return false; }
    if (t === CRATE) {
      s.crateHits[i] = (s.crateHits[i] || 0) + 1;
      if (s.crateHits[i] >= RULES.crateHp) breakCrate(s, cx, cy); else ev(s, "spark", { x: b.x, y: b.y });
      return false;
    }
    var bo = bombAt(s, cx, cy);
    if (bo) { bo.fuse = Math.min(bo.fuse, 1); return false; }         // 打到炸彈會讓它馬上爆
    var tu = turretAt(s, cx, cy);
    if (tu && tu.id !== b.from) {
      if (--tu.hp <= 0) { s.turrets.splice(s.turrets.indexOf(tu), 1); ev(s, "turretDown", { x: tu.x, y: tu.y }); }
      else ev(s, "spark", { x: b.x, y: b.y });
      return false;
    }
    for (var n = 0; n < s.players.length; n++) {
      var p = s.players[n];
      if (!p.alive || p.n === b.owner) continue;
      var pp = pos(p);
      if (Math.abs(pp.x - b.x) < 0.55 && Math.abs(pp.y - b.y) < 0.55) { hurt(s, p); return false; }
    }
    return true;
  });
}

// inputs[n] = { dir: "up"|"down"|"left"|"right"|null, shoot, bomb, turret }
export function step(s, inputs) {
  s.events = [];
  if (s.over) return s;
  s.tick++;
  s.players.forEach(function (p, n) {
    if (!p.alive) return;
    var inp = inputs[n] || {};
    if (p.gunCd > 0) p.gunCd--;
    if (p.inv > 0) p.inv--;
    move(s, p, inp.dir);
    if (inp.shoot && p.gunCd === 0) {
      var pp = pos(p);
      fire(s, p.n, pp.x, pp.y, p.face, 0);
      p.gunCd = RULES.gunCd;
      ev(s, "shoot", { n: p.n });
    }
    if (inp.bomb && p.hasBomb) placeBomb(s, p);
    if (inp.turret && p.hasTurret) placeTurret(s, p);
  });

  s.turrets.slice().forEach(function (t) {
    if (--t.life <= 0) { s.turrets.splice(s.turrets.indexOf(t), 1); ev(s, "turretDown", { x: t.x, y: t.y }); return; }
    if (--t.cd > 0) return;
    t.cd = RULES.turretCd;
    fire(s, t.owner, t.x, t.y, t.dir, t.id);
    ev(s, "turretShot", { x: t.x, y: t.y });
  });
  moveBullets(s);

  s.bombs.slice().forEach(function (b) { if (--b.fuse <= 0) explode(s, b); });
  s.flames = s.flames.filter(function (f) { return --f.t > 0; });
  if (s.tick === RULES.fogAt - RULES.fogWarn) ev(s, "fogWarn");
  var nextFog = fogNextAt(s);
  if (s.fog > 0 && nextFog > 0 && s.tick === nextFog - 3 * 20) ev(s, "fogWarn2");      // 擴大前 3 秒提醒
  if (s.tick === nextFog) { s.fog++; ev(s, s.fog === 1 ? "fog" : "fogMore"); }
  s.players.forEach(function (p) {
    if (!p.alive) return;
    var c = cell(p);
    if (inFog(s, c.x, c.y)) {
      if (++p.fogT > RULES.fogHurt) { p.fogT = 0; p.inv = 0; hurt(s, p); }
    } else p.fogT = 0;
    if (s.flames.some(function (f) { return f.x === c.x && f.y === c.y; })) hurt(s, p);
    var k = pickupAt(s, c.x, c.y);
    if (k >= 0) {
      var it = s.pickups.splice(k, 1)[0];
      if (it.kind === "bomb") p.hasBomb = true; else p.hasTurret = true;
      ev(s, "pickup", { n: p.n, kind: it.kind });
    }
  });

  var alive = s.players.filter(function (p) { return p.alive; });
  if (alive.length <= 1) { s.over = true; s.winner = alive.length ? alive[0].n : -1; ev(s, "over", { winner: s.winner }); }
  return s;
}
