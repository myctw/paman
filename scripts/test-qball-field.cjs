// 職棒背號王守備跑位檢查:隨機打出幾萬顆球,確認每一次傳球到的時候,接球的人已經站在那裡。
// 執行:node scripts/test-qball-field.cjs
const fs = require("fs"), path = require("path"), rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), QC = new Function(rd("qball-players.js") + rd("qball-core.js") + ";return QC;")();
const R = QC.seeded(+process.env.SEED || 11), N = +process.env.N || 40000, T0 = Date.UTC(2026, 11, 23, 5), seen = {}, cnt = {}, info = {}; let bad = 0, n = 0, throws = 0;
const lerp = (k, t) => { if (t <= k[0][0]) return k[0].slice(1); for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const a = k[i - 1], b = k[i], u = (t - a[0]) / (b[0] - a[0] || 1); return a.slice(1).map((v, j) => v + (b[j + 1] - v) * u); } return k[k.length - 1].slice(1); }, D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const sides = []; for (let lg = 0; lg < 5; lg++) for (let t = 0; t < 6; t++) sides.push(QC.npcSide(lg, t, R));
for (let i = 0; i < N; i++) {
  const m = QC.newMatch(sides[i % 30], sides[(i * 7 + 3) % 30]); m.half = i % 2; m.o = Math.floor(R() * 3); m.sides[m.half].idx = Math.floor(R() * 9); const w = m.sides[m.half].idx; for (let b = 0; b < 3; b++) if (R() < .4) m.bases[b] = (w + 8 - b) % 9;
  const h = { q: R(), ev: 16 + R() * 34, la: -12 + R() * 78, dir: (R() * 2 - 1) * (R() < .15 ? 70 : 45) }, st = JSON.stringify([m.bases, m.o]), go = R() < .1 && QC.canSteal(m) >= 0 ? [QC.canSteal(m)] : null, p = QC.resolve(m, h, R, go); if (p.kind === "foul") continue; n++; cnt[p.kind] = (cnt[p.kind] || 0) + 1; if (p.tag) { const s = p.tag + " 壘觸殺"; info[s] = (info[s] || 0) + 1; } if (p.dbl) info.平飛雙殺 = (info.平飛雙殺 || 0) + 1; if (p.sf) info.犧牲打 = (info.犧牲打 || 0) + 1; if (p.step) { const s = p.step.by + " 自踩 " + p.step.b; info[s] = (info[s] || 0) + 1; } if (p.thr.some(q => q.b === 4) && !p.tag && p.moves.some(q => q.x && q.b === 4)) info.本壘封殺 = (info.本壘封殺 || 0) + 1;
  const fail = (s, x) => { bad++; if ((seen[s] = (seen[s] || 0) + 1) <= (process.env.DBG ? 8 : 2)) console.log("✗ " + s, p.kind, p.by, x || "", "壘上/出局", st, "方向", h.dir.toFixed(0), "球速", h.ev.toFixed(0), "仰角", h.la.toFixed(0)); };
  const ks = Object.keys(QC.FP), ball = t => lerp(p.ball, t);
  if (![p.T, p.tf, ...p.ball.flat(), ...Object.values(p.f).flat(2)].every(Number.isFinite)) fail("有不是數字的座標"); if (p.T > 14) fail("動畫太長", p.T.toFixed(1)); p.ball.forEach((q, j) => { if (j && q[0] < p.ball[j - 1][0] - 1e-6) fail("球的時間倒退", JSON.stringify([p.ball[j - 1], q])); });
  ks.forEach(k => { const l = p.f[k]; if (!l) return fail("有人沒有事做", k); l.forEach((q, j) => { if (!j) return; const dt = q[0] - l[j - 1][0], d = D(q.slice(1), l[j - 1].slice(1)); if (dt < -1e-6) fail("守備員時間倒退", k + JSON.stringify(l)); else if (d > .4 && d / Math.max(dt, 1e-6) > 8.8) fail("守備員跑太快", k + " " + (d / dt).toFixed(1)); }); });
  if (p.kind === "hr") continue;
  if (D(lerp(p.f[p.by], p.tf), ball(p.tf)) > 1) fail("接球的人不在球那裡", p.by + D(lerp(p.f[p.by], p.tf), ball(p.tf)).toFixed(1));
  p.thr.forEach((q, j) => { throws++; if (q.te < q.t0) fail("傳球時間"); if (D(lerp(p.f[q.rc], q.te), ball(q.te)) > 1) fail("傳球到的時候沒有人接", q.rc + " 差 " + D(lerp(p.f[q.rc], q.te), ball(q.te)).toFixed(1)); if (D(lerp(p.f[q.by], q.t0), ball(q.t0)) > 1) fail("傳球的人不在球那裡", q.by); if (q.by === q.rc) fail("傳給自己"); });
  if (D(ball(p.T), lerp(p.f[ks.reduce((a, k) => D(lerp(p.f[k], p.T), ball(p.T)) < D(lerp(p.f[a], p.T), ball(p.T)) ? k : a)], p.T)) > 1.2) fail("最後球沒有人拿著");
  // 出局:球要比跑者早到;安全:球要比跑者晚到
  const got = b => [...p.thr.filter(q => q.b === b).map(q => q.te), ...(p.step && p.step.b === b ? [p.step.te] : [])]; p.moves.forEach(q => { const t = got(q.b), wild = p.kind === "error"; if (q.x && !(t.length && Math.min(...t) < q.t1)) fail("跑者出局但球沒有先到", q.b + "壘 " + t + " 跑者 " + q.t1.toFixed(2)); if (!q.x && !wild && t.some(z => z < q.t1)) fail("球先到卻安全", q.b + "壘 " + t + " 跑者 " + q.t1.toFixed(2)); });
  // 站位:不能兩個人疊在一起,四個壘包都要有人補(或接球的人就在附近)
  for (const t of [p.tf, p.T, ...p.thr.map(q => q.te)]) for (let a = 0; a < 9; a++) for (let b = a + 1; b < 9; b++) if (D(lerp(p.f[ks[a]], t), lerp(p.f[ks[b]], t)) < 1.3) fail("兩個守備員疊在一起", ks[a] + "+" + ks[b] + " " + t.toFixed(1) + (process.env.DBG ? JSON.stringify([p.tf, p.T, p.thr, p.f[ks[a]], p.f[ks[b]], p.f[p.by]]) : ""));
  if (p.T - .5 > 2.4) [1, 2, 3, 4].forEach(b => { if (!ks.some(k => D(lerp(p.f[k], p.T), QC.BP[b]) < 5)) { const s = b + " 壘最後沒有人補"; info[s] = (info[s] || 0) + 1; if (p.moves.some(q => q.b === b) && p.kind !== "error") fail("有跑者的壘包沒有人補", b + "壘" + (process.env.DBG ? JSON.stringify([p.T, p.thr, p.f, p.moves]) : "")); } });
}
console.log(`${n} 顆球、${throws} 次傳球`, JSON.stringify(cnt), JSON.stringify(info), JSON.stringify(seen)); console.log(bad ? "✗ 共 " + bad + " 個問題" : "✓ 守備跑位檢查全部通過"); process.exitCode = bad ? 1 : 0;
