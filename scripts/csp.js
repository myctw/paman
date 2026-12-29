// 每一頁的內容安全政策(CSP):只有列在這裡的來源可以載入,被塞進網頁的程式不會執行。
// 改過任何 .html 裡面的 <script> 就要重跑:npm run csp(npm run seo 最後也會跑)。沒重跑的話,改過的那一段程式會被瀏覽器擋掉。
// 檢查:node scripts/test-csp.cjs
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";

const ROOT = new URL("../", import.meta.url), MARK = "<!-- csp(由 scripts/csp.js 產生) -->";
const FIREBASE = /src="common\.js|account\.js|split-app\.js|up-app\.js|hsr-app\.js|duel\/main\.js|qball-ui\.js|workout-app\.js|split-config\.js/;   // 這一頁會用到登入、雲端(有選單的頁面都有登入按鈕)
const USAGE = "https://pieshare-d36ef-default-rtdb.asia-southeast1.firebasedatabase.app";   // 使用次數統計(usage.js)
const WEB3 = "https://api.web3forms.com";                              // 意見回饋寄信

export function policy(html) {
  const s = html.replace(/\r\n/g, "\n"), fb = FIREBASE.test(s);        // 瀏覽器算指紋前會先把換行統一成 \n
  const hash = [...s.matchAll(/<script(?![^>]*\ssrc=)(?![^>]*ld\+json)[^>]*>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`);
  const p = {
    "default-src": ["'self'"],
    "script-src": ["'self'", ...new Set(hash), "https://static.cloudflareinsights.com",
      ...(fb ? ["https://www.gstatic.com/firebasejs/", "https://www.gstatic.com/recaptcha/", "https://www.google.com/recaptcha/", "https://apis.google.com"] : [])],
    "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
    "font-src": ["'self'", "data:", "https://fonts.gstatic.com"],
    "img-src": ["'self'", "data:", "blob:", ...(fb ? ["https://www.google.com", "https://www.gstatic.com"] : [])],
    ...(/workout-app\.js/.test(s) ? { "media-src": ["'self'", "blob:"] } : {}),   // 健身計時器的提示音音軌是在瀏覽器裡產生的
    "connect-src": ["'self'", "https://cloudflareinsights.com", "https://ipapi.co", "https://get.geojs.io",
      ...(fb ? ["https://*.googleapis.com", "https://www.google.com/recaptcha/"] : []), ...(/src="(common|usage)\.js/.test(s) ? [USAGE] : []), ...(/web3forms|qball-ui\.js/.test(s) ? [WEB3] : [])],
    "frame-src": fb ? ["https://pieshare-d36ef.firebaseapp.com", "https://www.google.com/recaptcha/", "https://recaptcha.google.com/recaptcha/"] : ["'none'"],
    "object-src": ["'none'"], "base-uri": ["'self'"], "form-action": ["'self'"]
  };
  return Object.entries(p).map(([k, v]) => k + " " + v.join(" ")).join("; ");
}
export const pages = () => readdirSync(ROOT).filter(f => f.endsWith(".html"));
export const tag = html => `${MARK}<meta http-equiv="Content-Security-Policy" content="${policy(html)}">`;

export function run() {
  let n = 0; for (const f of pages()) {
    const u = new URL(f, ROOT), raw = readFileSync(u, "utf8"), nl = raw.includes("\r\n") ? "\r\n" : "\n", clean = raw.replace(new RegExp(MARK.replace(/[()]/g, "\\$&") + "<meta[^>]*>\\r?\\n"), "");
    const at = '<meta charset="utf-8">' + nl; if (clean.split(at).length !== 2) throw new Error(f + " 找不到 charset");   // 要放在所有程式和樣式前面才有效
    const out = clean.replace(at, () => at + tag(clean) + nl); if (out !== raw) { writeFileSync(u, out); n++; }
  }
  console.log(`CSP:更新 ${n} 頁`);
}
if (process.argv[1] && import.meta.url.endsWith("/" + process.argv[1].split("/").pop())) run();
