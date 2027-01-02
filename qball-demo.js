// 技能動畫:天哥「天網」、Moya「重砲」。同一球演兩次,先看沒有技能的球員,再看有技能的。
// 球的結果用比賽真正的公式算(QC.resolve),畫面用比賽的畫面畫(QM.view),改了技能數值這裡會自動跟著變。
// 比的是「同一張卡有沒有技能」,能力完全一樣,差別只來自技能。
const QD = (() => {
  const RATE = 1.3, FLY = 950, WIND = 850, SETUP = 350, LOOK = 1500;          // RATE:俯視角的播放速度(跟比賽一樣);後面四個是打擊畫面的毫秒數:準備、抬腿、球飛行、停下來看準心
  const has = k => k === "net" || k === "boom", cache = {};
  const mute = (u, f) => { const sk = u.sk; u.sk = ""; try { return f(); } finally { u.sk = sk; } };   // 暫時拿掉技能來算
  // 一場示範用的比賽。star:u 在場上;不然換成同隊、同位置的別人
  function match(u, pos, star) {
    const R = QC.seeded(7), bat = u.sk === "boom", mine = QC.npcSide(2, u.t, R), other = QC.npcSide(2, (u.t + 2) % 6, R), used = new Set(mine.bats.map(b => QC.P(b).who));
    mine.bats.forEach(b => { if (QC.P(b).who !== u.who && b.pos !== pos) return; if (star && b.pos === pos) return void Object.assign(b, { p: u.i, c: 1 }); const q = QC.PLAYERS.find(p => p.t === u.t && p.r === 2 && p.pos !== "P" && p.poss.includes(b.pos === "DH" ? "1B" : b.pos) && !used.has(p.who) && p.who !== u.who); if (q) { used.add(q.who); b.p = q.i; } b.c = 1; });
    const m = bat ? QC.newMatch(mine, other) : QC.newMatch(other, mine); if (bat) m.sides[0].idx = mine.bats.findIndex(b => b.pos === pos); else m.sides[0].idx = 0; return m;
  }
  // 從一排打法裡找第一個「有技能和沒技能結果不同」的球
  function find(u, m, hits, good) {
    for (const h of hits) for (let s = 1; s < 5; s++) { const a = mute(u, () => QC.resolve(m, { ...h, far: 1 }, QC.seeded(s), [])), b = QC.resolve(m, { ...h, far: QC.batStat(m).far || 1 }, QC.seeded(s), []); if (good(a, b)) return [a, b]; }
    return null;
  }
  const grid = (ev, la, dir) => { const o = []; for (const e of ev) for (const l of la) for (const d of dir) o.push({ q: .6, ev: e, la: l, dir: d }); return o; }, span = (a, b, s) => Array.from({ length: Math.floor((b - a) / s + 1.001) }, (_, i) => a + i * s);
  const same = (a, b) => a.land && b.land && Math.hypot(a.land.p[0] - b.land.p[0], a.land.p[1] - b.land.p[1]) < 1.5, pct = v => Math.round((v - 1) * 100);
  function build(u) {
    const pos = u.sk === "net" ? "CF" : u.pos, on = match(u, pos, true), no = match(u, pos, false), wide = (m, play, end, o) => ({ wide: 1, m, play, rate: RATE, ms: end / (o.rate || RATE) * 1000, ...o });
    if (u.sk === "net") {
      const c = on.sides[1].bats.find(b => b.pos === "CF"), f = QC.fielder(on, "CF"), g = mute(u, () => QC.fielder(on, "CF")), rng = pct(QC.runV(f) / QC.runV(g)), th = pct(QC.thr(f) / QC.thr(g));
      const a = find(u, on, grid(span(39, 33, -1), [36, 34, 38, 32, 40], [14, -14, 12, -12, 10, -10, 7, -7, 4, -4]), (x, y) => x.by === "CF" && y.by === "CF" && ["double", "single"].includes(x.kind) && y.kind === "fo" && same(x, y));
      // 一出局、三壘有人:高飛球接殺後跑者衝本壘,看回傳快慢
      on.o = no.o = 1; on.bases = [null, null, 2]; no.bases = [null, null, 2]; const home = (z, x) => z.moves.some(v => v.w === 2 && v.b === 4 && !!v.x === x) && z.thr.some(t => t.by === "CF") && z.thr.some(t => t.b === 4);
      const b = find(u, on, grid(span(36, 42, 1), span(39, 45, 3), [-6, 6, -3, 3, 0, -9, 9]), (x, y) => x.kind === "fo" && y.kind === "fo" && x.by === "CF" && y.by === "CF" && home(x, false) && home(y, true) && same(x, y));
      if (!c || !a || !b) return null; const last = z => Math.max(...z.thr.map(t => t.te), ...z.moves.filter(v => v.w === 2).map(v => v.t1)), at = z => Math.max(z.land ? z.land.t : 0, z.tf);
      const empty = m => ({ ...m, o: 0, bases: [null, null, null] });
      return [
        wide(empty(no), a[0], at(a[0]) + 1.3, { hit: 1, y: 262, res: ["安打", "#ff8a78", at(a[0]) + .25], say: "同一球，一般外野手差一步，球落地變安打。" }),
        wide(empty(on), a[1], at(a[1]) + 1.9, { on: 1, hit: 1, y: 262, res: ["接到了！", "#ffd84d", at(a[1]) + .25], say: `天哥守備範圍大 ${rng}%，趕到落點把球接住。` }),
        wide(no, b[0], last(b[0]) + 1.5, { rate: 1.8, hit: 1, res: ["得分", "#ff8a78", last(b[0]) + .1], say: "接殺後三壘跑者衝本壘，一般外野手傳得慢，對手得分。" }),
        wide(on, b[1], last(b[1]) + 2.4, { rate: 1.8, on: 1, hit: 1, res: ["本壘阻殺！", "#ffd84d", last(b[1]) + .1], say: `天哥回傳球速快 ${th}%，球先到本壘，跑者出局。` })
      ];
    }
    const st = QC.batStat(on), r0 = QC.cursorR(st.con, 1, 1), r1 = QC.cursorR(st.con, 1, 1, st.wide), a = find(u, on, grid(span(36, 46, .5), [30, 27, 33], [8, -8, 14, -14]), (x, y) => x.outs === 1 && x.kind === "fo" && x.dist > 88 && ["LF", "CF", "RF"].includes(x.by) && y.kind === "hr"); if (!a) return null;
    const d = r0 * 1.135, pt = { type: "FB", x: .1, y: .05, hb: 0, tired: 0, vel: 60, km: 143 }, dx = d * .99, dy = -d * .14, near = o => ({ near: 1, m: on, pt, cx: pt.x - dx, cy: pt.y - dy, r0, r1, ms: SETUP + WIND + FLY + LOOK, ...o }), end = z => z.land ? z.land.t : Math.min(z.T, z.ball[z.ball.length - 1][0]);   // 打得到的範圍比畫出來的圈大一點(QC.contact),1.135 倍剛好是一般打者碰不到、有重砲才碰得到,也在大圈裡面
    const P = no.sides[0].bats[no.sides[0].idx], far = pct(QC.batStat(on).far);
    return [
      near({ bc: P, res: ["揮空", "#ff8a78"], say: "球在強打準心的外面，一般打者揮空。" }),
      near({ on: 1, bc: QC.batter(on), res: ["打中了！", "#ffd84d"], say: `Moya 的強打準心大 ${pct(st.wide)}%，同一球在圈裡，打得到。` }),
      wide(no, a[0], end(a[0]) + 1.4, { hit: 1, y: 262, res: ["被接殺", "#ff8a78", end(a[0]) + .25], say: "同樣的力道，一般打者打到牆前被接殺。" }),
      wide(on, a[1], end(a[1]) + 1.5, { on: 1, hit: 1, y: 262, res: ["全壘打！", "#ffd84d", end(a[1]) - .3], say: `Moya 打出去的球飛遠 ${far}%，直接飛出全壘打牆。` })
    ];
  }
  const plan = u => cache[u.sk] || (cache[u.sk] = build(u));
  // 畫第 i 段的第 ms 毫秒
  function draw(cv, u, i, ms, veil) {
    const s = plan(u)[i], rate = s.rate, m = s.m, T0 = 1e6, star = m.half === 0 && u.sk === "boom" ? "打者" : "外野手", o = { match: m, veil: veil ? u.i : null, wide: !!s.wide, t: T0 + (s.wide ? ms * rate / RATE : ms) };   // drawWide 固定用 RATE 換算,要播快一點就把時間放大
    const q = { sd: m.half, bc: s.bc || QC.batter(m), pc: QC.pitcher(m), L: false, pL: QC.pitL(m), moves: [], lead: null, going: null, dg0: 0, lon: true, rep: 1, demo: 1 }; q.L = QC.batL(s.bc ? on(m, s.bc) : m);
    if (s.wide) o.cur = { ...q, st: "wide", fly: FLY, t0: T0, play: s.play, pre: { bases: m.bases.slice(), idx: m.sides[m.half].idx, o: m.o } };
    else { const e = ms - SETUP, f = e - WIND; o.cx = s.cx; o.cy = s.cy; o.cur = { ...q, fly: FLY, pt: s.pt, ...(e < 0 ? { st: "ready", t0: T0, pt: null } : f < 0 ? { st: "wind", t0: T0 + SETUP } : { st: "fly", t0: T0 + SETUP + WIND }), sw: f > FLY - 260 ? { big: 1, dt: 0, cx: s.cx, cy: s.cy, bx: s.pt.x, by: s.pt.y } : null }; if (f > FLY) o.t = T0 + SETUP + WIND + FLY - .01; }
    o.zoom = s.near ? 1 + .75 * Math.min(1, Math.max(0, ms - SETUP) / 700) : 1;
    o.aim = s.near ? { on: !!s.on, r0: s.r0, r1: s.r1 } : null; const at = s.wide ? s.res[2] / rate * 1000 : SETUP + WIND + FLY + 60; o.res = ms >= at ? [s.res[0], s.res[1], ms - at, s.y || 120] : null; o.chip = [s.on ? u.nick : "一般" + star, s.on ? "#ff8a1f" : "#6b6474"];
    if (s.near && !s.on) mute(u, () => QM.view(cv, o)); else QM.view(cv, o);
  }
  const on = (m, c) => ({ ...m, sides: m.sides.map((d, i) => i === m.half ? { ...d, bats: [c], idx: 0 } : d) });
  // 從頭播到尾,停在最後一格。see(i):換到第幾段;end:播完
  function play(cv, u, veil, see, end) {
    const l = plan(u); let i = -1, t0 = 0, raf = 0, last = 0; const next = t => { i++; t0 = t; if (i < l.length) { see(i, l[i]); if (l[i].hit) QM.snd("hit"); } }, hitAt = SETUP + WIND + FLY;
    const loop = t => { if (!cv.isConnected) return QM.view(null); raf = requestAnimationFrame(loop); if (t - last > 400 && last) t0 += t - last - 16; /* 切到別的分頁再回來,從停下的地方接著播 */ const was = last - t0; last = t; if (i < 0) next(t); let ms = t - t0; const s = l[i]; if (s.near && was < hitAt && ms >= hitAt) QM.snd(s.on ? "hit" : "mitt"); if (ms >= s.ms) { if (i === l.length - 1) { draw(cv, u, i, s.ms, veil); cancelAnimationFrame(raf); return end(); } next(t); ms = 0; } draw(cv, u, i, ms, veil); };
    raf = requestAnimationFrame(loop); return () => { cancelAnimationFrame(raf); QM.view(null); };
  }
  return { has, plan, SETUP, WIND, FLY, draw, play };
})();
