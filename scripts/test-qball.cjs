// Q 版棒球規則檢查:node scripts/test-qball.cjs
const fs = require("fs"), path = require("path"), rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), QC = new Function(rd("qball-players.js") + rd("qball-core.js") + ";return QC;")();
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("✗ " + m); } }, R = QC.seeded(7), T0 = Date.UTC(2026, 11, 23, 5);
// 時間
const tp = (y, mo, d, h, mi) => Date.UTC(y, mo - 1, d, h - 8, mi || 0);
ok(QC.dayKey(tp(2026, 12, 23, 8, 59)) + 1 === QC.dayKey(tp(2026, 12, 23, 9)), "09:00 換日"); ok(QC.nextReset(tp(2026, 12, 23, 8, 59)) === tp(2026, 12, 23, 9), "下次重置時間");
ok(QC.seasonKey(tp(2027, 1, 1, 8, 59)) + 1 === QC.seasonKey(tp(2027, 1, 1, 9)), "三個月換季"); ok(QC.seasonEnd(QC.seasonKey(T0)) === tp(2027, 1, 1, 9), "季末時間");
// 球員
{ const n = r => QC.WHO.filter(w => w.top >= r).length / QC.WHO.length; ok(n(1) === 1 && Math.abs(n(2) - .3) < .01 && Math.abs(n(3) - .15) < .01, "SR 前 30%、SSR 前 15% " + [n(2), n(3)]); for (let t = 0; t < 6; t++) ok(QC.PLAYERS.filter(p => p.t === t && p.r === 3).length >= 6, "每隊都要有 SSR"); }
ok(QC.PLAYERS.length === QC.WHO.reduce((a, w) => a + w.top + 1, 0) && new Set(QC.PLAYERS.map(p => p.i)).size === QC.PLAYERS.length, "每個等級一張卡,編號不重複"); ok(new Set(QC.WHO.map(w => w.t + "#" + w.num)).size === QC.WHO.length && QC.WHO.every(w => /^\d{1,2}$/.test(w.num)), "背號 0~99 不重複");
QC.TEAMS.forEach((t, i) => { const l = QC.WHO.filter(w => w.t === i); ok(l.length >= 50 && l.filter(w => w.pos === "P").length >= 20 && QC.POS.slice(0, 8).every(k => l.filter(w => w.poss && w.poss.includes(k)).length >= 2), t.n + " 每個位置都要有人"); });
QC.PLAYERS.forEach(p => { const v = (p.pos === "P" ? QC.KEYS.pit : QC.KEYS.bat).concat("men").map(k => p[k]); ok(v.every(x => Number.isInteger(x) && x >= 15 && x <= 99), p.name + " 能力 " + v); ok(p.pos === "P" ? p.types.length >= 2 && new Set(p.types).size === p.types.length && p.types.every(k => QC.PIT[k]) : p.poss.length >= 1 && new Set(p.poss).size === p.poss.length && p.poss.every(k => QC.POS.includes(k)), p.name + " 球種或位置"); });
QC.WHO.forEach(w => { const l = QC.PLAYERS.filter(p => p.who === w.who).map(p => QC.power({ p: p.i })); ok(l.length === w.top + 1 && l.every((v, r) => !r || v > l[r - 1]), w.name + " 等級越高越強 " + l); });
{ const m = r => { const l = QC.PLAYERS.filter(p => p.r === r); return l.reduce((a, p) => a + QC.power({ p: p.i }), 0) / l.length; }; ok([42, 54, 67, 80].every((b, r) => Math.abs(m(r) - b) < 1.5), "各等級的平均能力 " + [0, 1, 2, 3].map(r => m(r).toFixed(1))); }
// 新玩家
{ const w = [0, 1, 2, 3, 4, 5].map(t => QC.lineCards(QC.newSave("a", t, T0)).filter(Boolean).reduce((a, c) => a + QC.power(c), 0)); ok(Math.max(...w) - Math.min(...w) <= 6, "六隊開局強度要一樣 " + w); }
for (let t = 0; t < 6; t++) { const s = QC.newSave("a", t, T0); ok(!QC.lineError(s), "開局名單 " + t + QC.lineError(s)); ok(s.cards.every(c => QC.P(c).t === t), "開局都是自己隊"); ok(new Set(s.bat).size === 9, "棒次"); ok(QC.lineCards(s).slice(0, 8).every((c, i) => QC.posFit(QC.P(c), QC.POS[i]) === 1), "開局守備位置"); ok(QC.cleanSide(JSON.parse(JSON.stringify(QC.side(s)))), "連線名單檢查"); }
// 重置、休假
{ const s = QC.newSave("a", 0, T0); s.tk.e = 0; const id = s.line.C; ok(QC.rest(s, id) && QC.lineError(s), "休假後名單有缺"); ok(!QC.setSlot(s, "C", id), "休假不能上場"); ok(!QC.daily(s, T0, R), "同一天不重置"); QC.daily(s, T0 + 864e5, R); ok(s.tk.e === 2 && s.cards.find(c => c.id === id).c === 2 && QC.setSlot(s, "C", id), "隔天可以出賽且狀態好"); QC.daily(s, T0 + 9 * 864e5, R); ok(s.tk.e === 4 && s.tk.g === 20, "最多累積 4 次"); ok(!QC.daily(s, T0, R), "時間倒退不會重複領"); }
// 抽卡機率
{ const s = QC.newSave("a", 0, T0), n = { g: [0, 0, 0, 0], e: [0, 0, 0, 0] }, tm = [0, 0, 0, 0, 0, 0]; let gap = 0, mx = 0;
  for (let i = 0; i < 12000; i++) for (const k of ["g", "e"]) { s.cards.length = 0; s.tk[k] = 1; const c = QC.draw(s, k, 1, R)[0], r = QC.P(c).r; n[k][r]++; tm[QC.P(c).t]++; if (k === "e") { gap = r === 3 ? 0 : gap + 1; mx = Math.max(mx, gap); } }
  console.log("一般池", n.g.map(x => (x / 120).toFixed(1) + "%").join(" "), "| 菁英池", n.e.map(x => (x / 120).toFixed(1) + "%").join(" "), "| 最久", mx, "抽沒有 SSR"); ok(n.g[3] === 0 && n.e[0] === 0 && mx < QC.PITY, "卡池範圍和保底"); ok(tm.every(x => Math.abs(x / 4000 - 1) < .1), "六隊平均");
  s.tk.g = 0; ok(!QC.draw(s, "g", 1, R), "沒有次數不能抽"); }
// 合成
{ const s = QC.newSave("a", 0, T0); const a = s.cards.find(c => QC.P(c).top > QC.P(c).r); s.cards.push({ id: 900, p: a.p, s: 0, c: 1, r: 0 }); ok(QC.starUp(s, a.id, 900) && a.s === 1, "升星"); s.cards.push({ id: 901, p: a.p + 1, s: 0, c: 1, r: 0 }); ok(!QC.starUp(s, a.id, 901), "等級高的卡不能當材料"); ok(QC.starUp(s, 901, 901) === null && !QC.setSlot(s, "none", 0), "不能吃自己"); s.cards.push({ id: 902, p: a.p, s: 0, c: 1, r: 0 }); ok(QC.starUp(s, 901, 902), "等級低的同一人可以當材料"); ok(!QC.starUp(s, a.id, s.cards.find(c => c.p !== a.p).id), "不同人不能升星"); const x = []; for (let i = 0; i < 5; i++) { s.cards.push({ id: 910 + i, p: QC.PLAYERS.filter(p => p.r === 0)[i * 7].i, s: 0, c: 1, r: 0 }); x.push(910 + i); } const n = s.cards.length, k = QC.rankUp(s, x, R); ok(k && QC.P(k).r === 1 && s.cards.length === n - 4 && [0, 7, 14, 21, 28].some(i => QC.PLAYERS.filter(p => p.r === 0)[i].who === QC.P(k).who), "升階"); ok(!QC.rankUp(s, Object.values(s.line).slice(0, 5), R), "先發名單的卡不能當材料"); }
// 同一位球員不同等級也不能同時上場
{ const s = QC.newSave("a", 0, T0), c = s.cards.find(x => x.id === s.line.LF); s.cards.push({ id: 950, p: c.p % 4 ? c.p - 1 : c.p + 1, s: 0, c: 1, r: 0 }); QC.setSlot(s, "DH", 950); ok(!s.line.LF && s.line.DH === 950, "同一人只能上一張"); QC.autoLine(s); ok(!QC.lineError(s) && new Set(QC.lineCards(s).map(c => QC.P(c).who)).size === 11, "自動編隊不重複"); }
// 電腦隊伍:六隊難度一樣
for (let lg = 0; lg < 5; lg++) { const v = QC.TEAMS.map((_, t) => { let a = 0; for (let i = 0; i < 60; i++) { const d = QC.npcSide(lg, t, R), l = [...d.bats, d.sp, d.rp]; ok(new Set(l.map(c => QC.P(c).who)).size === 11 && QC.cleanSide(JSON.parse(JSON.stringify(d))), "電腦名單"); a += l.reduce((x, c) => x + QC.power(c), 0) / 11 / 60; } return a; }); ok(v.every(x => Math.abs(x - QC.LEAGUE[lg].lv) < 1.5), "電腦隊伍強度 " + lg + " " + v.map(x => x.toFixed(1))); }
// 同隊加成
const b0 = QC.PLAYERS.find(p => p.pos !== "P").i; ok(QC.eff({ p: b0, s: 0, c: 1 }, 11).pow > QC.eff({ p: b0, s: 0, c: 1 }, 1).pow * 1.1, "同隊越多越強");
// 換季
{ const s = QC.newSave("a", 0, T0); s.pts = 720; s.rec.w = 5; const r = QC.settle(s, tp(2027, 1, 2, 10), R); ok(r && r.league === 2 && r.cards.length === 1 && s.pts === 300 && s.rec.w === 0 && s.hist.length === 1, "季末結算"); ok(!QC.settle(s, tp(2027, 1, 2, 10), R), "只結算一次"); }

// ---------- 模擬比賽 ----------
// 玩家用「準心誤差、時間誤差」模擬;電腦照真的 AI
function game(my, lg, sk, tot) {
  const me = R() < .5 ? 0 : 1, npc = QC.npcSide(lg, Math.floor(R() * 6), R), m = me ? QC.newMatch(npc, my) : QC.newMatch(my, npc); let n = 0;
  while (!m.over && n++ < 900) {
    const mine = m.half === me, pt = mine ? QC.npcPitch(m, lg, R) : (() => { const ty = QC.P(QC.pitcher(m)).types; const w = m.s === 2 && R() < .4 ? 1.25 : .7; return QC.makePitch(m, ty[Math.floor(R() * ty.length)], (R() < .5 ? -1 : 1) * R() * w, (R() < .5 ? -1 : 1) * R() * w, R); })(); QC.usePitch(m);
    if (QC.def(m).en < 25) QC.subPitcher(m, 1 - m.half);
    let sw; if (mine) { const z = QC.inZone(pt.x, pt.y), spd = 1 / QC.LEAGUE[lg].fly; sw = R() < (z ? .78 : .28) ? { cx: pt.x + QC.gauss(R) * sk.aim * spd, cy: pt.y + QC.gauss(R) * sk.aim * spd, bx: pt.x, by: pt.y, dt: QC.gauss(R) * sk.tim * spd, big: R() < .3 } : null; } else sw = QC.npcSwing(m, pt, lg, R);
    const i = QC.canSteal(m), go = i >= 0 && QC.stealP(m, i) > .72 && R() < .12; let ev;
    if (!sw) ev = { k: QC.inZone(pt.x, pt.y) ? "strike" : "ball" }; else { const h = QC.contact(sw, QC.batStat(m), R); if (!h) ev = { k: "strike" }; else { const p = QC.resolve(m, h, R, go ? [i] : null); ev = p.kind === "foul" ? { k: "foul" } : { k: "play", play: p }; } }
    if (go && ev.k !== "play" && ev.k !== "foul") ev.steal = { i, ok: R() < QC.stealP(m, i, pt.type) };
    const T = mine ? tot.me : tot.npc, sb = m.sides[m.half].score, bz = m.bases.filter(x => x != null).length, o0 = m.o, half = m.half, r = QC.apply(m, ev);
    T[r.kind] = (T[r.kind] || 0) + 1; T.pit = (T.pit || 0) + 1; if (r.steal) T[r.steal.ok ? "sb" : "cs"] = (T[r.steal.ok ? "sb" : "cs"] || 0) + 1;
    // 人數守恆:壘上 + 得分 + 出局 = 原本 + 打者
    if (!r.change && !m.over) { const a = m.bases.filter(x => x != null).length; ok(a + (m.sides[half].score - sb) + (m.o - o0) === bz + (r.done ? 1 : 0), "跑者人數不對 " + r.kind + JSON.stringify(ev.play && ev.play.moves)); ok(new Set(m.bases.filter(x => x != null)).size === a, "同一人在兩個壘包"); }
    if (ev.play) { ok(ev.play.T > 0 && ev.play.T < 14 && ev.play.ball.every((q, j, l) => q.every(Number.isFinite) && (!j || q[0] >= l[j - 1][0] - .02)), "動畫時間 " + r.kind + JSON.stringify(ev.play.ball)); ev.play.moves.forEach(q => ok(q.t1 > q.t0 && Number.isFinite(q.t1), "跑壘時間 " + JSON.stringify(q))); }
  }
  ok(m.over, "比賽沒有結束"); return { m, me, a: m.sides[me].score, b: m.sides[1 - me].score };
}
const mk = lv => { const s = QC.newSave("a", 0, T0), d = QC.side(s); [...d.bats, d.sp, d.rp].forEach(c => { c.lv = lv; }); return d; };
const show = (T, n) => { const z = k => T[k] || 0, h = z("single") + z("double") + z("triple") + z("hr"), ab = h + z("go") + z("fo") + z("lo") + z("pop") + z("dp") + z("fc") + z("k") + z("error") + z("foulout"); return `打擊率${(h / ab).toFixed(3)} 全壘打${(z("hr") / n).toFixed(2)} 二壘${(z("double") / n).toFixed(2)} 三壘${(z("triple") / n).toFixed(2)} 三振${(z("k") / n).toFixed(1)} 保送${(z("walk") / n).toFixed(1)} 界外${(z("foul") / n).toFixed(1)} 失誤${(z("error") / n).toFixed(2)} 雙殺${(z("dp") / n).toFixed(2)} 盜${z("sb")}/${z("sb") + z("cs")} 球數${(z("pit") / n).toFixed(0)}`; };
const N = +process.env.N || 250; for (const [nm, sk] of [["完美", { aim: .001, tim: .001 }], ["新手", { aim: .5, tim: 78 }], ["熟手", { aim: .36, tim: 52 }]]) for (let lg = 0; lg < 5; lg++) for (const lv of lg ? [47, 47 + lg * 10] : [47]) { if (lg === 0 && lv !== 47) continue; if (lg && lv === 47 && nm === "熟手") continue; const tot = { me: {}, npc: {} }; let w = 0, l = 0, a = 0, b = 0; for (let i = 0; i < N; i++) { const g = game(mk(lv), lg, sk, tot); a += g.a; b += g.b; g.a > g.b ? w++ : g.a < g.b ? l++ : 0; } console.log(`${nm} 隊伍${lv} ${QC.LEAGUE[lg].n}:勝${(w / N * 100).toFixed(0)}% 敗${(l / N * 100).toFixed(0)}% 平均 ${(a / N).toFixed(1)}:${(b / N).toFixed(1)}\n   我 ${show(tot.me, N)}\n   敵 ${show(tot.npc, N)}`); if (nm === "新手" && lv === 47 && lg) break; }
console.log(bad ? bad + " 項有問題" : "✓ 規則檢查全部通過"); process.exitCode = bad ? 1 : 0;
