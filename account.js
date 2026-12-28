// 全站共用帳號與遊戲戰績
// - 帳號:Firebase 匿名登入(沒登入 Google 也會有一個「快取帳號」,存在這台裝置的瀏覽器),可以綁定 Google。
//   分帳達人、比價單價王用的是同一個 Firebase 專案和同一個帳號,在任何一頁登入 Google,整個網站都是登入狀態。
// - 戰績:Firestore 的 stats/{uid},每個欄位是一個計數,例如 bb3w = 棒球三局贏的場數。
//   這台裝置另外存一份快取(localStorage),沒網路或雲端還沒開通時照樣能記錄,之後再補送上去。
// - 這個檔案沒有靜態 import,Firebase 和設定都在需要時才載入,不會拖慢頁面。
const V = "https://www.gstatic.com/firebasejs/13.4.0/";
const LS = "paStats", LP = "paStatsPending";

// 所有戰績欄位:棒球 3/6/9 局的勝(w)、敗(l)、和(d);射擊對決對電腦(Ai)、連線(On)
const KEYS = [];
["3", "6", "9"].forEach(n => ["w", "l", "d"].forEach(r => KEYS.push("bb" + n + r)));
["Ai", "On"].forEach(m => ["w", "l", "d"].forEach(r => KEYS.push("du" + m + r)));

function load(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (_) { return {}; } }
function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }

let local = load(LS);          // 顯示用的戰績(雲端 + 還沒送上去的)
let pending = load(LP);        // 還沒送到雲端的增加量
let fb = null, user = null, cloud = false, unsub = null, starting = null, flushing = false;
const listeners = [];

function state() {
  return {
    stats: local, cloud,
    user: user ? { google: !user.isAnonymous, name: user.displayName || ((user.providerData || [])[0] || {}).displayName || (user.email || "").split("@")[0] || "" } : null
  };
}
function emit() { const s = state(); listeners.forEach(f => { try { f(s); } catch (_) {} }); }

async function flush() {
  if (!fb || !user || flushing) return;
  const d = {}; KEYS.forEach(k => { if (pending[k] > 0) d[k] = pending[k]; });
  if (!Object.keys(d).length) return;
  flushing = true;
  const upd = { updatedAt: fb.fs.serverTimestamp() };
  Object.keys(d).forEach(k => { upd[k] = fb.fs.increment(d[k]); });
  try {
    await fb.fs.setDoc(fb.fs.doc(fb.db, "stats", user.uid), upd, { merge: true });
    Object.keys(d).forEach(k => { pending[k] -= d[k]; if (pending[k] <= 0) delete pending[k]; });
    save(LP, pending);
  } catch (_) { cloud = false; emit(); }
  flushing = false;
}

function watch() {
  if (unsub) unsub();
  const uid = user.uid;
  unsub = fb.fs.onSnapshot(fb.fs.doc(fb.db, "stats", uid), snap => {
    if (!user || user.uid !== uid) return;
    const c = snap.exists() ? snap.data() : {};
    const next = {};
    KEYS.forEach(k => { const v = (c[k] || 0) + (pending[k] || 0); if (v) next[k] = v; });
    local = next; save(LS, local); cloud = true; emit();
    flush();
  }, () => { cloud = false; emit(); });   // 讀不到(例如安全規則還沒更新):先用這台裝置的快取
}

function start() {
  if (starting) return starting;
  starting = (async () => {
    try {
      const [{ firebaseConfig }, { guard }, appM, authM, fsM] = await Promise.all([
        import("./split-config.js?v=20261214"), import("./app-check.js?v=20261226"), import(V + "firebase-app.js"), import(V + "firebase-auth.js"), import(V + "firebase-firestore.js")]);
      if (!firebaseConfig || !firebaseConfig.apiKey) return;
      const app = appM.getApps().find(a => a.name === "[DEFAULT]") || appM.initializeApp(firebaseConfig);
      await guard(app);
      fb = { auth: authM.getAuth(app), am: authM, fs: fsM, db: fsM.getFirestore(app) };
      authM.onAuthStateChanged(fb.auth, u => {
        if (!u) { authM.signInAnonymously(fb.auth).catch(() => { cloud = false; emit(); }); return; }
        const changed = !user || user.uid !== u.uid;
        user = u; emit();
        if (changed) watch();
      });
    } catch (_) { cloud = false; emit(); }
  })();
  return starting;
}

// ---------- 戰績卡片(遊戲主選單用) ----------
// rows:[{ label: "三局", game: "bb3" }, ...]。T:翻譯函式(網站的 I18N.t)
const CSS = `.acct{margin:16px auto 0;max-width:360px;width:100%;text-align:left;border-radius:16px;padding:12px 14px;background:rgba(127,127,127,.14);font-size:14px;line-height:1.5}
.acct .at{font-weight:800;font-size:15px;margin-bottom:6px;display:flex;align-items:center;justify-content:space-between;gap:8px}
.acct .at .sh{border:0;border-radius:999px;padding:6px 12px;font:700 13px system-ui,sans-serif;background:#ffd23f;color:#1f2937;cursor:pointer}
.acct table{width:100%;border-collapse:collapse}
.acct td{padding:3px 0}.acct td:nth-child(2){text-align:right;font-variant-numeric:tabular-nums}.acct td:nth-child(3){text-align:right;opacity:.75;width:6.5em;font-size:12px}
.acct .au{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px;padding-top:10px;border-top:1px solid rgba(127,127,127,.3)}
.acct .au span{flex:1;min-width:10em;font-weight:700}
.acct .au button{border:0;border-radius:999px;padding:7px 12px;font:700 13px system-ui,sans-serif;background:#fff;color:#1f2937;box-shadow:0 1px 3px rgba(0,0,0,.25);cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.acct .au button.out{background:transparent;color:inherit;box-shadow:inset 0 0 0 1.5px currentColor}
.acct .ah{margin-top:6px;font-size:12px;opacity:.75}`;
const GLOGO = '<svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
function esc(t) { return String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function mount(el, rows, T, toast, opts) {
  opts = opts || {};
  if (!document.getElementById("acctCss")) { const st = document.createElement("style"); st.id = "acctCss"; st.textContent = CSS; document.head.appendChild(st); }
  el.classList.add("acct");
  const draw = s => {
    const st = s.stats;
    const body = rows.map(r => {
      const w = st[r.game + "w"] || 0, l = st[r.game + "l"] || 0, d = st[r.game + "d"] || 0, n = w + l + d;
      return `<tr><td>${esc(r.label)}</td><td>${n ? esc(T("acct.wld", { w, l, d })) : esc(T("acct.none"))}</td><td>${n ? esc(T("acct.rate", { p: Math.round(w / n * 100) })) : ""}</td></tr>`;
    }).join("");
    const g = s.user && s.user.google;
    el.innerHTML = `<div class="at"><span>${esc(T("acct.stats"))}</span>${opts.onShare ? `<button type="button" class="sh" data-a="share">↗ ${esc(opts.shareLabel || "Share")}</button>` : ""}</div><table>${body}</table>
      <div class="au"><span>👤 ${esc(g ? T("acct.signedAs", { name: s.user.name || "Google" }) : T("acct.guest"))}</span>
      ${g ? `<button type="button" class="out" data-a="out">${esc(T("acct.signOut"))}</button>` : `<button type="button" data-a="in">${GLOGO}${esc(T("acct.google"))}</button>`}</div>
      <div class="ah">${esc(g ? "" : T("acct.hint"))}${s.user && !s.cloud ? (g ? "" : " ") + esc(T("acct.local")) : ""}</div>`;
  };
  el.addEventListener("click", async e => {
    const b = e.target.closest("button[data-a]"); if (!b) return;
    b.disabled = true;
    try {
      if (b.dataset.a === "share") await opts.onShare(local);
      else if (b.dataset.a === "in") { const r = await API.linkGoogle(); if (r && r.switched && toast) toast(T("acct.switched")); }
      else await API.signOut();
    } catch (_) { if (toast) toast(T("acct.fail")); }
    b.disabled = false;
  });
  API.onChange(draw);
  start();
}

const API = {
  start,
  mount,
  state,
  raw() { return { fb, user }; },   // 給其他功能(例如高鐵轉乘王的常用班次)用同一個登入狀態存取 Firestore
  onChange(fn) { listeners.push(fn); fn(state()); },
  // 記一場結果:game "bb" + 局數,或 "duAi"/"duOn";result "w" | "l" | "d"
  record(game, result) {
    const k = game + result;
    if (KEYS.indexOf(k) < 0) return;
    local[k] = (local[k] || 0) + 1; pending[k] = (pending[k] || 0) + 1;
    save(LS, local); save(LP, pending); emit();
    flush();
  },
  // 用 Google 登入:把現在的快取帳號升級成 Google 帳號,戰績保留。
  // 這個 Google 帳號以前在別台裝置用過的話,改成登入那個帳號,並把這台的戰績加過去。
  // idToken:職棒背號王(和手機上的其他頁)整頁跳去 Google 登入後帶回來的憑證;沒給就開登入視窗
  async linkGoogle(idToken) {
    if (!idToken && window.googleGo && window.googleGo()) return null;   // 手機:整頁跳去 Google(common.js),回來後由 login.js 接手
    await start();
    if (!fb || !user) throw new Error("offline");
    const am = fb.am, provider = new am.GoogleAuthProvider(), given = idToken ? am.GoogleAuthProvider.credential(idToken) : null;
    try {
      if (given) await am.linkWithCredential(user, given); else await am.linkWithPopup(user, provider);
      user = fb.auth.currentUser; emit();
      return { switched: false };
    } catch (e) {
      if (e.code === "auth/credential-already-in-use" || e.code === "auth/email-already-in-use") {
        const cred = am.GoogleAuthProvider.credentialFromError(e) || given;
        const carry = {}; KEYS.forEach(k => { if (local[k]) carry[k] = local[k]; });   // 這台的全部戰績搬過去
        pending = carry; save(LP, pending);
        await am.signInWithCredential(fb.auth, cred);
        return { switched: true };
      }
      if (e.code === "auth/popup-closed-by-user" || e.code === "auth/cancelled-popup-request") return null;
      throw e;
    }
  },
  // 登出 Google:這台裝置換成一個新的快取帳號,戰績從零開始(Google 帳號裡的戰績還在,再登入就回來)
  async signOut() {
    await start();
    if (!fb) return;
    await flush();
    pending = {}; local = {}; save(LP, pending); save(LS, local);
    await fb.am.signOut(fb.auth);
  }
};
export default API;
