// 檢查抽卡:node manager/check-gacha.mjs。機率、保底、等級一致、待簽期限、簽約限制
import * as C from "./club.js";
const cnt = [0, 0, 0, 0]; let bad = [], gap = 0, max = 0, tens = 0, ten0 = 0, tot = 0; const free = [0, 0]; const T = ["明星級", "主力級", "一軍級", "板凳級"], sal = [[], [], [], []], names = new Set();
for (let s = 1; s <= 12; s++) {
  const S = C.create({ seed: s }); if (typeof C.pull(S, 1) !== "string") bad.push("選秀時不該能抽"); C.draftRun(S, false); C.draftDone(S); names.clear(); for (const p of Object.values(S.P)) names.add(p.name); gap = 0;
  for (let k = 0; k < 60; k++) {
    const n = k % 3 ? 10 : 1, sure = C.gacha(S).n, o = C.pull(S, n); if (typeof o === "string") { bad.push(o); break; } if (n === 10) { tens++; if (!o.some(x => x[1] < 2)) ten0++; }
    o.forEach(([id, g]) => { const p = S.P[id]; cnt[g]++; tot++; gap++; if (!g) { max = Math.max(max, gap); gap = 0; } if (gap >= 50) bad.push("50 抽沒有 S"); if (C.tier(S, p) !== T[g]) bad.push(`顯示 ${C.tier(S, p)} 抽到 ${T[g]}`); const c = S.club[0]; c.ids.push(id); if (C.tier(S, p) !== T[g]) bad.push("簽約後等級變了"); c.ids.pop(); if (names.has(p.name)) bad.push("重名 " + p.name); sal[g].push(C.ask(S, p)); if (p.age < 18 || p.age > 31) bad.push("年齡 " + p.age); });
    for (const x of [...C.gacha(S).list]) C.swap(S, x[0]);
  }
  // 期限和簽約
  C.pull(S, 10); const L = C.gacha(S).list.map(x => x[0]), S2 = C.unpack(C.pack(S)); if (S2.gc.list.length !== 10) bad.push("存檔"); if (typeof C.pull(S, 10) === "string") bad.push("20 人內要能抽"); if (typeof C.pull(S, 1) !== "string") bad.push("超過 20 人"); C.arrange(S, 0);
  if (!C.take(S, L[0])) bad.push("40 人滿了還能簽"); const low = S.club[0].ids.slice().sort((a, b) => C.val(S.P[a]) - C.val(S.P[b])).slice(0, 3); low.forEach(i => C.release(S, i)); const m = C.take(S, L[9]); if (m && !/上限/.test(m)) bad.push(m); if (!m && !S.club[0].ids.includes(L[9])) bad.push("沒加入");
  for (let d = 0; d < 7; d++) { for (let i = 0; i < 3; i++) C.quick(S); C.endDay(S); } if (S.gc.list.length) bad.push("過期沒清"); if (S.gc.due <= 0) bad.push("沒有換回點數");
}
console.log("抽數", tot, "S A B C %", cnt.map(x => (x / tot * 100).toFixed(1)).join(" "), "最長沒 S", max, "十抽沒 A", ten0, "/", tens, "平均年薪", sal.map(a => Math.round(a.reduce((x, y) => x + y, 0) / a.length)).join(" ")); console.log(bad.length ? [...new Set(bad)].slice(0, 12) : "全部通過");
