// 職棒背號王的時間:看網站伺服器的時間,不看玩家裝置的時鐘(調手機時間不能提早換日、補抽卡、開 UR)。
// 對過時之後用「經過多久」往下算,中途改時鐘也沒用。還沒對到時 QT.ok 是 false,時間停在上次對過的時候,換日和補抽都先等。
const QT = (() => {
  const KEY = "qbTime", perf = () => performance.now(); let base = 0, p0 = 0, d0 = 0, ok = false, busy = null, miss = 0, timer = 0; const subs = [];
  const old = () => { try { return +localStorage.getItem(KEY) || 0; } catch (_) { return 0; } }, get = (u, o) => { const a = new AbortController(), t = setTimeout(() => a.abort(), 6000); return fetch(u, { cache: "no-store", signal: a.signal, ...o }).finally(() => clearTimeout(t)); };
  const head = r => Date.parse(r.headers.get("date") || "") || 0;
  // 兩個來源:Cloudflare 的時間頁(ts=秒),不行就看網站回應標頭裡的時間
  const SRC = [async () => { const r = await get("/cdn-cgi/trace"), m = r.ok && /(?:^|\n)ts=(\d{10})/.exec(await r.text()); return m ? m[1] * 1000 : head(r); }, async () => head(await get("rates.json?t=" + Date.now() + Math.random().toString(36).slice(2), { method: "HEAD" }))];
  // 用收到回應的時間當「現在」:只會比真的慢一點點,不會提早
  function sync() {
    return busy || (busy = (async () => {
      let t = 0; for (const f of SRC) { try { t = await f(); } catch (_) { t = 0; } if (t > 1.7e12) break; t = 0; }
      busy = null; clearTimeout(timer); if (!t) { timer = setTimeout(sync, [3, 8, 20][miss++] * 1000 || 60000); return false; }
      const first = !ok, was = ok ? base + perf() - p0 : 0; if (was > t && was - t < 5000) t = was;     // 誤差幾秒之內不倒退,剛好換日的時候才不會來回跳
      base = t; p0 = perf(); d0 = Date.now(); ok = true; miss = 0; timer = setTimeout(sync, 6e5); try { localStorage.setItem(KEY, String(t)); } catch (_) {} subs.forEach(f => f(first)); return true;
    })());
  }
  // floor:沒對到時的時候,至少是存檔最後一次換日的時間,才不會倒退到上一週
  const api = { floor: () => 0, now: () => ok ? base + perf() - p0 : Math.max(old(), api.floor()) || Date.now(), get ok() { return ok; }, sync, on: f => { subs.push(f); if (ok) setTimeout(() => f(true), 0); } };
  if (typeof document !== "undefined") { document.addEventListener("visibilitychange", () => { if (!document.hidden) sync(); }); addEventListener("online", sync); }
  // 手機睡過頭(經過的時間會停住)或時鐘被改過:兩邊對不上就重新對時
  setInterval(() => { if (ok && Math.abs(Date.now() - d0 - (perf() - p0)) > 3000) { d0 = Date.now() - (perf() - p0); sync(); } }, 5000); sync(); return api;
})();
