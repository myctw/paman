// Firebase App Check:向 Firebase 證明「這個連線是從我們的網頁來的」,擋掉直接用程式大量讀寫的人。
// 所有用到 Firebase 的頁面都要在 initializeApp 之後、getAuth 和 getFirestore 之前 await guard(app)。
// KEY 是 reCAPTCHA Enterprise 的網站金鑰(公開的,不是密碼)。留空就完全不啟用。
// 後台按「強制執行」之前,沒通過驗證的連線一樣能用,只會記在統計裡。
const KEY = "6LcRhlAuAAAAAOLVB-0VepsZZxARhR5_EDd56HgJ", HOST = "tools.myctw.cc", V = "https://www.gstatic.com/firebasejs/13.4.0/";
const WAIT = 5000, REST = 10 * 60 * 1000;   // 最多等 5 秒;失敗後 10 分鐘內不再試

export async function guard(app) {
  if (!KEY || location.hostname !== HOST) return false;
  try {
    const m = await import(V + "firebase-app-check.js"), p = new m.ReCaptchaEnterpriseProvider(KEY), get = p.getToken.bind(p); let until = 0, fail; const gone = new Promise((_, no) => { fail = no; }); gone.catch(() => {});
    // reCAPTCHA 被擋掉時(擋廣告的工具),官方的程式會一直等下去,登入和存檔就會卡住,所以載入失敗就馬上放棄,沒有回應就等到時限
    addEventListener("error", e => { if (e.target && /recaptcha\/enterprise\.js/.test(e.target.src || "")) fail(new Error("app-check: blocked")); }, true);
    p.getToken = async () => {
      if (Date.now() < until) throw new Error("app-check: resting"); let t;
      try { return await Promise.race([get(), gone, new Promise((_, no) => { t = setTimeout(() => no(new Error("app-check: timeout")), WAIT); })]); }
      catch (e) { until = Date.now() + REST; throw e; } finally { clearTimeout(t); }
    };
    m.initializeAppCheck(app, { provider: p, isTokenAutoRefreshEnabled: false });   // 要用的時候才換新,省驗證次數
    return true;
  } catch (_) { return false; }
}
