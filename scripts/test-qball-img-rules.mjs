// 分身每週排名的 Firestore 規則(防洗戰績),要用 Firebase 模擬器跑:
// 另外開一個資料夾 npm i firebase-tools @firebase/rules-unit-testing firebase,放一個 firebase.json {"emulators":{"firestore":{"port":8085,"host":"127.0.0.1"}}},
// 再跑 npx firebase emulators:exec --only firestore --project demo-q "node <這個檔> slow" 和 "... fast"(fast 把 4 分鐘改成 2 秒來測送結果)。在別的資料夾跑時用 RULES=firestore.rules 的路徑
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { doc, setDoc, getDoc, updateDoc, writeBatch, serverTimestamp } from "firebase/firestore";
import fs from "fs";
const fast = process.argv[2] === "fast", src = fs.readFileSync(process.env.RULES || new URL("../firestore.rules", import.meta.url), "utf8"), rules = fast ? src.replace("duration.value(4, 'm')", "duration.value(2, 's')") : src;
const env = await initializeTestEnvironment({ projectId: "demo-q", firestore: { rules, host: "127.0.0.1", port: 8085 } });
const HOUR = 36e5, DAY = 864e5, now = Date.now(), wk = String(Math.floor((Math.floor((now - HOUR) / DAY) + 3) / 7)), dd = new Date(now - HOUR), ss = dd.getUTCFullYear() * 4 + Math.floor(dd.getUTCMonth() / 3), DY = Math.floor((now - HOUR) / DAY);
const G = { firebase: { sign_in_provider: "google.com" } }, U = "ownerAAAAAAAAAAAAAAAAAAA", C = "challBBBBBBBBBBBBBBBBBBB", N = "newbieCCCCCCCCCCCCCCCCCC", A = "anonDDDDDDDDDDDDDDDDDDDD";
await env.withSecurityRulesDisabled(async c => { const d = c.firestore(); await setDoc(doc(d, "qballImg", U), { name: "阿明" }); for (const [u, n] of [[C, 12], [N, 3], [A, 12], [U, 12]]) await setDoc(doc(d, "qballSeasons", String(ss), "players", u), { w: n, l: 0, d: 0 }); });
const db = (u, t) => env.authenticatedContext(u, t).firestore(), pc = db(C, G), po = db(U, G), pn = db(N, G), pa = db(A, {}), P = (d, u, c, dy = DY) => doc(d, "qballImgWk", wk, "p", u + "_" + c + "_" + dy), Gd = (d, u) => doc(d, "qballImgWk", wk, "g", u);
const start = (d, u, c, dy = DY) => setDoc(P(d, u, c, dy), { u, c, ss, t0: serverTimestamp(), dy }), score = (w, n) => n >= 5 ? Math.floor(w * 1000 / n) * 1000 + Math.min(n, 999) : 0;
const end = (d, c, k, g) => { const b = writeBatch(d); b.set(Gd(d, U), { name: "阿明", ...g, n: g.w + g.l + g.d, s: score(g.w, g.w + g.l + g.d), dy: DY, at: serverTimestamp() }); b.update(P(d, U, c), { k }); return b.commit(); };
let bad = 0; const t = async (name, p, ok) => { try { await (ok ? assertSucceeds(p) : assertFails(p)); console.log("✓", name); } catch (e) { bad++; console.log("✗", name, e.message.slice(0, 200)); } };
if (!fast) {
  await t("自己挑戰自己不行", start(po, U, U), false);
  await t("沒綁 Google 不行", start(pa, U, A), false);
  await t("這季積分賽不到 10 場不行", start(pn, U, N), false);
  await t("幫別人佔位子不行", setDoc(P(pc, U, A), { u: U, c: A, ss, t0: serverTimestamp(), dy: DY }), false);
  await t("正常開打", start(pc, U, C), true);
  await t("同一天再開一次不行", start(pc, U, C), false);
  await t("日期寫昨天不行(一天只能一場)", start(pc, U, C, DY - 1), false);
  await t("日期寫明天不行", start(pc, U, C, DY + 1), false);
  await t("路徑和日期對不上不行", setDoc(P(pc, U, C, DY - 1), { u: U, c: C, ss, t0: serverTimestamp(), dy: DY }), false);
  await t("挑戰者看得到自己的", getDoc(P(pc, U, C)), true);
  await t("開打馬上送結果不行", end(pc, C, "l", { w: 1, l: 0, d: 0 }), false);
} else {
  await t("正常開打", start(pc, U, C), true);
  await t("被挑戰的人自己寫戰績不行", setDoc(Gd(po, U), { name: "阿明", w: 9, l: 0, d: 0, n: 9, s: score(9, 9), dy: DY, at: serverTimestamp() }), false);
  await new Promise(f => setTimeout(f, 2500));
  await t("只寫戰績不寫結果不行", setDoc(Gd(pc, U), { name: "阿明", w: 1, l: 0, d: 0, n: 1, s: 0, dy: DY, at: serverTimestamp() }), false);
  await t("一次加兩場不行", end(pc, C, "l", { w: 2, l: 0, d: 0 }), false);
  await t("勝負對不上不行(挑戰者輸,分身要多一勝)", end(pc, C, "l", { w: 0, l: 1, d: 0 }), false);
  await t("分數亂寫不行", (() => { const b = writeBatch(pc); b.set(Gd(pc, U), { name: "阿明", w: 1, l: 0, d: 0, n: 1, s: 999999, dy: DY, at: serverTimestamp() }); b.update(P(pc, U, C), { k: "l" }); return b.commit(); })(), false);
  await t("名字亂寫不行", (() => { const b = writeBatch(pc); b.set(Gd(pc, U), { name: "別人", w: 1, l: 0, d: 0, n: 1, s: 0, dy: DY, at: serverTimestamp() }); b.update(P(pc, U, C), { k: "l" }); return b.commit(); })(), false);
  await t("4 分鐘後正常送結果", end(pc, C, "l", { w: 1, l: 0, d: 0 }), true);
  await t("結果不能再改", end(pc, C, "w", { w: 1, l: 1, d: 0 }), false);
  await t("大家看得到每週戰績", getDoc(Gd(pn, U)), true);
  const xs = ["x1", "x2", "x3", "x4"].map(k => (k + "EEEEEEEEEEEEEEEEEEEEEE").slice(0, 24)); await env.withSecurityRulesDisabled(async c => { for (const u of xs) await setDoc(doc(c.firestore(), "qballSeasons", String(ss), "players", u), { w: 10, l: 0, d: 0 }); });
  for (const u of xs) await start(db(u, G), U, u); await new Promise(f => setTimeout(f, 2500)); let g = { w: 1, l: 0, d: 0 };
  for (const [i, u] of xs.entries()) { const k = ["w", "l", "d", "l"][i]; g = { ...g }; g[{ w: "l", l: "w", d: "d" }[k]]++; await t(`第 ${i + 2} 人 s=${score(g.w, g.w + g.l + g.d)}`, end(db(u, G), u, k, g), true); }
}
await env.cleanup(); console.log(bad ? bad + " 項失敗" : "全部通過"); process.exit(bad ? 1 : 0);
