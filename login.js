// 選單上的帳號按鈕點下去後的視窗:登入、登出 Google。按下按鈕才載入,平常不拖慢頁面。
// 帳號是全站共用的(account.js),在任何一頁登入或登出,其他頁面也會跟著變。
import A from "./account.js?v=20261230";   // 版本要跟各頁面用的一樣,不一樣會變成兩份各自登入
const T = (k, v) => window.I18N ? I18N.t(k, v) : k;
const G = '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
const IN_APP = /\bLine\/|FBAN|FBAV|FB_IAB|Instagram|Barcelona|MicroMessenger|; wv\)/i.test(navigator.userAgent);
const el = (t, a, ...c) => { const e = document.createElement(t); Object.assign(e, a); e.append(...c); return e; };

// 比價單價王的紀錄:這台裝置還沒登入時存的,換到以前用過的 Google 帳號時一起搬過去(跟在那一頁登入一樣)
async function prices() { const { fb, user } = A.raw(); if (!fb || !user || !user.isAnonymous) return []; const l = []; (await fb.fs.getDocs(fb.fs.collection(fb.db, "users", user.uid, "up"))).forEach(d => l.push(d.data())); return l; }
async function movePrices(l) {
  const { fb } = A.raw(), F = fb.fs, uid = fb.auth.currentUser.uid; for (let i = 0; i < l.length; i += 200) { const b = F.writeBatch(fb.db); l.slice(i, i + 200).forEach(r => b.set(F.doc(F.collection(fb.db, "users", uid, "up")), { name: r.name, opts: r.opts || [], pub: null, createdAt: r.createdAt || F.serverTimestamp(), updatedAt: F.serverTimestamp() })); await b.commit(); }
}
// Firebase 載入後還要等帳號準備好(第一次來會先建立訪客帳號),太早按會失敗
async function ready() { const t = Date.now(); A.start(); while (Date.now() - t < 15e3) { const r = A.raw(); if (r.fb && r.user) return true; await new Promise(ok => setTimeout(ok, 100)); } return false; }
const slow = (p, ms, v) => Promise.race([p, new Promise(ok => setTimeout(ok, ms, v))]);

let box = null, recs = [], full = false;
// 整頁登入回來(common.js 核對過才會有 id):完成登入,再重新整理,每一頁的內容才會都是新帳號的
export async function finish(id) {
  if (box) box.remove(); box = el("dialog", { className: "lg" }, el("h2", { textContent: T("login.title") }), el("p", { textContent: T("login.wait") })); box.setAttribute("aria-label", T("login.title")); box.oncancel = e => e.preventDefault(); document.body.append(box); box.showModal();
  let r = null, why = "acct.fail";
  try {
    if (id && !await ready()) why = "login.off";
    else if (id) { const u = A.state().user; if (u && u.google) r = {}; else { const l = await slow(prices().catch(() => []), 5000, []); r = await slow(A.linkGoogle(id), 20000, null); if (r && r.switched && l.length) await slow(movePrices(l).catch(() => {}), 8000); } }
  } catch (_) {}
  if (r) { try { sessionStorage.setItem("paHi", "1"); } catch (_) {} return location.reload(); }
  open({ who: null, done() {}, say: T(why) });
}
// reload:這一頁自己管理登入(分帳、比價),換帳號後重新整理,內容才會是新帳號的;done:更新選單上的按鈕
export function open({ who, reload, done, say }) {
  if (box) box.remove(); const msg = el("p", { className: "lgm" }), go = el("button", { type: "button", className: "lgb", disabled: true }), x = el("button", { type: "button", className: "lgx", textContent: T("login.close") });
  const note = t => { msg.textContent = t; msg.setAttribute("role", "status"); }, end = m => { done(); box.close(); if (reload) return location.reload(); window.toast(m, 4000); };
  box = el("dialog", { className: "lg" }, el("h2", { textContent: T(who ? "login.on" : "login.title") }), el("p", { textContent: who ? T("acct.signedAs", { name: who.name || "Google" }) : T("login.desc") }), msg, go, x); box.setAttribute("aria-label", T("login.title"));
  if (who) go.textContent = T("acct.signOut"); else { go.innerHTML = G; go.append(T("acct.google")); }
  x.onclick = () => box.close(); box.onclick = e => { if (e.target === box) box.close(); }; document.body.append(box); box.showModal();
  if (!who && IN_APP) return note(T("login.inapp"));
  if (who) note(T("login.outNote")); else if (say) note(say);
  ready().then(on => { if (!on) return note(T("login.off")); go.disabled = false; if (!who) prices().then(l => { recs = l; }, () => {}); });
  go.onclick = async () => {
    go.disabled = true;
    try {
      if (who) { await A.signOut(); return end(T("login.bye")); }
      if (full && window.googleGo && window.googleGo(true)) return void (go.disabled = false);
      const r = await A.linkGoogle(); if (!r) { go.disabled = false; full = true; note(T("login.retry")); return; }   // 自己關掉登入視窗,或視窗的結果沒傳回來:下次改用整頁
      if (r.switched && recs.length) await slow(movePrices(recs).catch(() => {}), 8000); end(T("login.hi"));
    } catch (_) { full = !who; note(T("acct.fail")); go.disabled = false; }
  };
}
