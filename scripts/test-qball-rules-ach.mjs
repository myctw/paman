// 成就點數榜的 Firestore 規則。跑法跟 test-qball-img-rules.mjs 一樣,要用 Firebase 模擬器
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { doc, setDoc, getDoc, deleteDoc, serverTimestamp } from "firebase/firestore";
import fs from "fs";
const env = await initializeTestEnvironment({ projectId: "demo-q", firestore: { rules: fs.readFileSync(process.env.RULES || new URL("../firestore.rules", import.meta.url), "utf8"), host: "127.0.0.1", port: 8085 } });
let bad = 0; const t = async (n, p, ok) => { try { await (ok ? assertSucceeds(p) : assertFails(p)); console.log("✓", n); } catch (e) { bad++; console.log("✗", n, e.message.slice(0, 200)); } };
await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), "qballBan", "BAN"), { on: true }));
const db = u => env.authenticatedContext(u).firestore(), put = (u, id, o) => setDoc(doc(db(u), "qballAch", id), { name: "我隊", team: 0, pts: 120, n: 12, at: serverTimestamp(), ...o });
await t("寫自己的", put("A", "A"), true); await t("更新自己的", put("A", "A", { pts: 125, n: 13 }), true); await t("寫別人的不行", put("A", "B"), false); await t("被暫停的不行", put("BAN", "BAN"), false);
await t("不是 5 的倍數不行", put("A", "A", { pts: 123 }), false); await t("超過上限不行", put("A", "A", { pts: 5005, n: 200 }), false); await t("點數和階數對不上不行", put("A", "A", { pts: 1000, n: 2 }), false); await t("多欄位不行", put("A", "A", { x: 1 }), false);
await t("別人看得到", getDoc(doc(db("B"), "qballAch", "A")), true); await t("沒登入看不到", getDoc(doc(env.unauthenticatedContext().firestore(), "qballAch", "A")), false); await t("別人不能刪", deleteDoc(doc(db("B"), "qballAch", "A")), false); await t("自己可以刪", deleteDoc(doc(db("A"), "qballAch", "A")), true);
await env.cleanup(); console.log(bad ? bad + " 項失敗" : "全部通過"); process.exit(bad ? 1 : 0);
