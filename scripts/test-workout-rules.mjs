// 健身計時器備份的 Firestore 規則。跑法跟 test-qball-img-rules.mjs 一樣,要用 Firebase 模擬器
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { doc, setDoc, getDoc, deleteDoc, serverTimestamp } from "firebase/firestore";
import fs from "fs";
const env = await initializeTestEnvironment({ projectId: "demo-w", firestore: { rules: fs.readFileSync(process.env.RULES || new URL("../firestore.rules", import.meta.url), "utf8"), host: "127.0.0.1", port: 8085 } });
let bad = 0; const t = async (n, p, ok) => { try { await (ok ? assertSucceeds(p) : assertFails(p)); console.log("✓", n); } catch (e) { bad++; console.log("✗", n, e.message.slice(0, 200)); } };
const G = { firebase: { sign_in_provider: "google.com", identities: { "google.com": ["1"] } } }, N = { firebase: { sign_in_provider: "anonymous", identities: {} } }, db = (u, k = G) => env.authenticatedContext(u, k).firestore();
const main = (u, id, o, k) => setDoc(doc(db(u, k), "workoutSave", id), { d: "{}", m: { "2027-01": "x" }, at: serverTimestamp(), ...o }), log = (u, id, mon, o, k) => setDoc(doc(db(u, k), "workoutSave", id, "log", mon), { d: "[]", at: serverTimestamp(), ...o });
await t("寫自己的", main("A", "A"), true); await t("再寫一次", main("A", "A", { d: "{1}" }), true); await t("寫別人的不行", main("B", "A"), false); await t("沒登入 Google 不行", main("C", "C", {}, N), false); await t("多欄位不行", main("A", "A", { x: 1 }), false); await t("太大不行", main("A", "A", { d: "x".repeat(400000) }), false); await t("時間要用伺服器的", main("A", "A", { at: new Date(0) }), false);
await t("寫一個月", log("A", "A", "2027-01"), true); await t("月份格式不對不行", log("A", "A", "abc"), false); await t("寫別人的月份不行", log("B", "A", "2027-01"), false); await t("訪客不能寫月份", log("C", "C", "2027-01", {}, N), false); await t("月份太大不行", log("A", "A", "2027-01", { d: "x".repeat(300000) }), false);
await t("讀自己的", getDoc(doc(db("A"), "workoutSave", "A")), true); await t("讀別人的不行", getDoc(doc(db("B"), "workoutSave", "A")), false); await t("讀自己的月份", getDoc(doc(db("A"), "workoutSave", "A", "log", "2027-01")), true); await t("讀別人的月份不行", getDoc(doc(db("B"), "workoutSave", "A", "log", "2027-01")), false); await t("別人不能刪", deleteDoc(doc(db("B"), "workoutSave", "A")), false);
await env.cleanup(); console.log(bad ? bad + " 項失敗" : "全部通過"); process.exit(bad ? 1 : 0);
