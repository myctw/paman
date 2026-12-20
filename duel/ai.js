// 動物射擊對決:電腦對手。只讀遊戲狀態、回傳跟玩家一樣的指令,不能作弊改狀態
import { W, H, RULES, DIRS, DIR_NAMES, FLOOR, CRATE, ROCK, idx, inside, pos, cell, moving, walkable, blast, bombAt, turretAt, ring, fogNextAt } from "./sim.js?v=20261220d";

// react:每隔幾個 tick 才重新判斷(越大越遲鈍);aim:看到能打時真的開槍的機率
// dodge:會不會把子彈算進危險;bomb/turret:有機會時用道具的機率;wander:亂走的機率
var LEVELS = {
  easy:   { react: 11,   aim: 0.21, dodge: 0.27, bomb: 0.21, turret: 0.15, wander: 0.39, range: 3 },
  normal: { react: 5,    aim: 0.42, dodge: 0.51, bomb: 0.45, turret: 0.36, wander: 0.1,  range: 4 },
  hard:   { react: 1.67, aim: 0.6,  dodge: 0.6,  bomb: 0.6,  turret: 0.54, wander: 0.06, range: 6 }
};
var STEP = 1 / RULES.walk; // 走一格要幾個 tick

export function createAI(level, n) {
  return { cfg: LEVELS[level] || LEVELS.normal, n: n, wait: 0, last: { dir: null }, goalDir: null, r: Math.random };
}

// 危險地圖:每一格記下「從現在起第幾個 tick 到第幾個 tick 會受傷」
function dangerMap(s, me, withBullets, extraBomb) {
  var map = [];
  for (var i = 0; i < W * H; i++) map.push([]);
  function mark(x, y, a, b) { if (inside(x, y)) map[idx(x, y)].push([a, b]); }
  s.flames.forEach(function (f) { mark(f.x, f.y, 0, f.t); });
  // 毒霧:已經出現就一直危險;快出現時(10 秒內)從出現那刻起算危險
  // 已經有毒霧的圈:現在就危險;下一圈快出現時:從出現那一刻起危險
  var nx = fogNextAt(s), fogIn = nx < 0 ? 1e9 : nx - s.tick, lim = s.fog + (fogIn < RULES.fogWarn ? 1 : 0);
  if (lim > 0) {
    for (var fy = 0; fy < H; fy++) for (var fx = 0; fx < W; fx++) { var rg = ring(fx, fy); if (rg < lim) mark(fx, fy, rg < s.fog ? 0 : Math.max(0, fogIn), 1e9); }
  }
  var bombs = s.bombs.slice();
  if (extraBomb) bombs.push(extraBomb);
  bombs.forEach(function (b) {
    blast(s, b.x, b.y).forEach(function (c) { mark(c.x, c.y, b.fuse - 1, b.fuse + RULES.flame + 1); });
  });
  if (withBullets) {
    s.bullets.forEach(function (b) {
      if (b.owner === me.n) return;
      var d = DIRS[b.dir];
      for (var k = 0; k < 14; k++) {
        var x = Math.round(b.x + d[0] * k), y = Math.round(b.y + d[1] * k);
        if (!inside(x, y) || s.tiles[idx(x, y)] !== FLOOR) break;
        var tArrive = k / RULES.bullet;
        mark(x, y, tArrive - 4, tArrive + 4);
      }
    });
    s.turrets.forEach(function (t) {
      if (t.owner === me.n) return;
      var d = DIRS[t.dir];
      for (var k = 1; k < 14; k++) {
        var x = t.x + d[0] * k, y = t.y + d[1] * k;
        if (!inside(x, y) || s.tiles[idx(x, y)] !== FLOOR) break;
        var tArrive = t.cd + k / RULES.bullet;
        mark(x, y, tArrive - 5, tArrive + 5);
      }
    });
  }
  return map;
}
function hitDuring(map, i, a, b) {
  var w = map[i];
  for (var k = 0; k < w.length; k++) if (w[k][0] <= b && w[k][1] >= a) return true;
  return false;
}

// 從自己這格往外找路;回傳每格的距離和第一步方向
// careful:一般移動時連「之後會著火」的格子也不走;逃命時只要路過那一刻安全就好
function explore(s, me, map, start, careful) {
  var dist = new Array(W * H).fill(-1), first = new Array(W * H).fill(null), q = [idx(start.x, start.y)];
  dist[q[0]] = 0;
  for (var n = 0; n < q.length; n++) {
    var i = q[n], x = i % W, y = (i / W) | 0;
    DIR_NAMES.forEach(function (d) {
      var nx = x + DIRS[d][0], ny = y + DIRS[d][1];
      if (!inside(nx, ny)) return;
      var j = idx(nx, ny);
      if (dist[j] >= 0 || !walkable(s, nx, ny, me)) return;
      var t = (dist[i] + 1) * STEP;
      if (map && hitDuring(map, j, t - STEP, careful ? t + 70 : t + 1)) return;
      dist[j] = dist[i] + 1; first[j] = first[i] || d; q.push(j);
    });
  }
  return { dist: dist, first: first };
}

// 找最近的安全格(到了之後一段時間內都不會受傷)
function escape(s, me, map, start) {
  var e = explore(s, me, map, start), best = -1;
  for (var i = 0; i < W * H; i++) {
    if (e.dist[i] < 0) continue;
    var t = e.dist[i] * STEP;
    if (hitDuring(map, i, t, t + 90)) continue;
    if (best < 0 || e.dist[i] < e.dist[best]) best = i;
  }
  return best < 0 ? null : { i: best, dir: e.first[best], dist: e.dist[best] };
}

// 從 (x,y) 往 dir 看過去,第一個擋住視線的東西
function look(s, x, y, dir, max, self) {
  var d = DIRS[dir];
  for (var k = 1; k <= max; k++) {
    var nx = x + d[0] * k, ny = y + d[1] * k;
    if (!inside(nx, ny)) return null;
    var t = s.tiles[idx(nx, ny)];
    if (t === ROCK) return null;
    if (t === CRATE) return { kind: "crate", k: k, x: nx, y: ny };
    if (bombAt(s, nx, ny) || turretAt(s, nx, ny)) return null;
    for (var n = 0; n < s.players.length; n++) {
      var o = s.players[n];
      if (o.alive && o.n !== self) { var c = cell(o); if (c.x === nx && c.y === ny) return { kind: "foe", k: k, x: nx, y: ny }; }
    }
  }
  return null;
}

export function think(ai, s) {
  var me = s.players[ai.n], foe = s.players[1 - ai.n], cfg = ai.cfg, r = ai.r;
  var out = { dir: null, shoot: false, bomb: false, turret: false };
  if (!me.alive || s.over) return out;
  // 走在兩格之間時指令沒有作用;只有在「這一刻抵達下一格」時重新判斷,
  // 不然會照著上一個方向繼續走,一路走進火裡
  var arriving = moving(me) && me.t + RULES.walk >= 1 - 1e-6;
  if (moving(me) && !arriving) return out;
  if (ai.wait > 0) { ai.wait--; return out; }
  var w = cfg.react - 1; ai.wait = Math.floor(w) + (r() < w % 1 ? 1 : 0);

  var here = arriving ? { x: me.tx, y: me.ty } : { x: me.x, y: me.y }, hi = idx(here.x, here.y);
  var map = dangerMap(s, me, r() < cfg.dodge, null);

  // 1. 站的地方危險就先逃
  if (hitDuring(map, hi, 0, STEP * 7)) {
    var run = escape(s, me, map, here);
    if (run && run.dir) { out.dir = run.dir; ai.last = out; return out; }
  }

  // 2. 看得到對手就開槍
  var seen = null;
  DIR_NAMES.forEach(function (d) {
    var hit = look(s, here.x, here.y, d, cfg.range, me.n);
    if (hit && hit.kind === "foe" && (!seen || hit.k < seen.k)) seen = { dir: d, k: hit.k };
  });
  if (seen) {
    if (me.face !== seen.dir) {                                          // 先轉向(會往前走一步,前面危險就不轉)
      var tx = here.x + DIRS[seen.dir][0], ty = here.y + DIRS[seen.dir][1];
      if (!walkable(s, tx, ty, me) || !hitDuring(map, idx(tx, ty), 0, 70)) out.dir = seen.dir;
    }
    else if (me.gunCd === 0 && r() < cfg.aim) out.shoot = true;
    // 對手在同一條線上、距離夠遠:放機關堵住
    if (me.hasTurret && me.face === seen.dir && seen.k >= 3 && r() < cfg.turret * 0.5) out.turret = true;
  }

  // 3. 炸彈:對手在火焰範圍內、或旁邊有木箱,而且放了還逃得掉
  if (me.hasBomb && !s.bombs.some(function (b) { return b.owner === me.n; }) && r() < cfg.bomb * 0.5) {
    var near = blast(s, here.x, here.y).some(function (c) {
      if (c.crate) return true;
      var fc = cell(foe);
      return foe.alive && fc.x === c.x && fc.y === c.y;
    });
    if (near) {
      var fake = { x: here.x, y: here.y, fuse: RULES.fuse, owner: me.n };
      var after = dangerMap(s, me, false, fake);
      var way = escape(s, me, after, here);
      if (way && way.dir && way.dist * STEP < RULES.fuse - 15) { out.bomb = true; out.dir = way.dir; ai.last = out; return out; }
    }
  }
  if (out.dir || out.shoot || out.turret) { ai.last = out; return out; }

  // 機關:前方是一條長走道、而且對手大致在那個方向,就架一座守著
  if (me.hasTurret && r() < cfg.turret * 0.25 && s.turrets.filter(function (t) { return t.owner === me.n; }).length < RULES.maxTurrets) {
    var d0 = DIRS[me.face], open = 0, fc0 = cell(foe);
    for (var k = 1; k <= 6; k++) { var ox = here.x + d0[0] * k, oy = here.y + d0[1] * k; if (!inside(ox, oy) || s.tiles[idx(ox, oy)] !== FLOOR) break; open++; }
    var toward = d0[0] * (fc0.x - here.x) + d0[1] * (fc0.y - here.y) > 0;
    if (open >= 4 && toward) { out.turret = true; ai.last = out; return out; }
  }

  // 4. 偶爾亂走(簡單難度比較常發生)
  if (r() < cfg.wander) {
    var opts = DIR_NAMES.filter(function (d) {
      var nx = here.x + DIRS[d][0], ny = here.y + DIRS[d][1];
      return walkable(s, nx, ny, me) && !hitDuring(map, idx(nx, ny), 0, 70);
    });
    if (opts.length) { out.dir = opts[Math.floor(r() * opts.length)]; ai.last = out; return out; }
  }

  // 5. 決定要去哪:撿道具 > 打木箱找道具 > 找對手
  var e = explore(s, me, map, here, true), best = null;
  function consider(i, score) {
    if (e.dist[i] < 0) return;
    var v = e.dist[i] - score;
    if (!best || v < best.v) best = { i: i, v: v };
  }
  s.pickups.forEach(function (p) {
    var need = p.kind === "bomb" ? !me.hasBomb : !me.hasTurret;
    consider(idx(p.x, p.y), need ? 12 : 4);
  });
  var fc = cell(foe), wantItems = !me.hasBomb || !me.hasTurret;
  for (var i = 0; i < W * H; i++) {
    if (e.dist[i] < 0) continue;
    var x = i % W, y = (i / W) | 0;
    DIR_NAMES.forEach(function (d) {
      var hit = look(s, x, y, d, 4, me.n);
      if (!hit) return;
      if (hit.kind === "crate") consider(i, wantItems ? 6 - hit.k : 1 - hit.k);
      if (hit.kind === "foe" && foe.alive) consider(i, 7 - hit.k * 0.5);
    });
  }
  if (!best && foe.alive) consider(idx(fc.x, fc.y), 0);

  if (best && e.dist[best.i] > 0) { out.dir = e.first[best.i]; ai.last = out; return out; }

  // 已經在目標格:面向木箱就開槍,不然轉向木箱
  var crateDir = null;
  DIR_NAMES.forEach(function (d) { var hit = look(s, here.x, here.y, d, 4, me.n); if (hit && hit.kind === "crate" && !crateDir) crateDir = d; });
  if (crateDir) {
    var cx = here.x + DIRS[crateDir][0], cy = here.y + DIRS[crateDir][1];
    if (me.face !== crateDir && (!walkable(s, cx, cy, me) || !hitDuring(map, idx(cx, cy), 0, 70))) out.dir = crateDir;
    else if (me.gunCd === 0) out.shoot = true;
  }
  ai.last = out;
  return out;
}
