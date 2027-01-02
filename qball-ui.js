// 職棒背號王的選單畫面:選隊、主畫面、隊伍管理、出戰、對戰、選秀會、排行榜、存檔。
(() => {
  const $ = id => document.getElementById(id), P = QC.P, R = Math.random, LS = "qballSave", H = 540;
  const SC = {}; let sv = null, W = 960, screen = "", tmr = 0, homeRaf = 0, A = null, cloudReady = false, netCancel = null, gen = 0;
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), kk = i => QC.TEAMS[i].k, col = i => QB.TEAM[kk(i)];
  function h(tag, at, ...kids) { const e = document.createElement(tag); Object.entries(at || {}).forEach(([k, v]) => { if (v == null || v === false) return; if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (k === "html") e.innerHTML = v; else if (k === "cls") e.className = v; else e.setAttribute(k, v === true ? "" : v); }); kids.flat().forEach(k => { if (k != null && k !== false) e.append(k); }); return e; }
  const B = (t, f, cls, at) => h("button", { type: "button", cls: "b " + (cls || ""), onclick: e => { QM.snd("tap"); f(e); }, ...at }, t), BK = (t, f, cls, at) => B(t, f, "bk " + (cls || ""), at);   // BK:返回、取消、關閉。紅色,一律排在那一組按鈕的最左邊(qball.css 的 .bk)
  let tt = 0; function toast(m) { const t = $("toast"); t.textContent = m; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 2400); }
  function canvas(w, hh, paint) { const k = document.createElement("canvas"), r = 2; k.width = w * r; k.height = hh * r; k.style.width = w + "px"; k.style.height = hh + "px"; const c = k.getContext("2d"); c.scale(r, r); paint(c); return k; }

  // ---------- 舞台:橫向,直拿手機時轉 90 度 ----------
  const turned = () => innerHeight > innerWidth && matchMedia("(pointer: coarse)").matches;   // 只有手機、平板直拿才把畫面轉成橫的
  // 圓角、瀏海、動態島會吃掉畫面兩端:背景照樣鋪滿,按鈕和文字往內移 IL、IR(舞台的單位)。
  // 直拿時舞台左邊是手機上緣、右邊是手機下緣。有些瀏覽器回報 0,所以長螢幕的手機貼著螢幕邊的那一端至少留 32px
  let IL = 0, IR = 0; const U = () => W - IL - IR;                    // U:頁面真正能放東西的寬度
  const probe = h("div", { style: "position:fixed;visibility:hidden;pointer-events:none;width:0;height:0;padding:var(--st,env(safe-area-inset-top)) var(--sr,env(safe-area-inset-right)) var(--sb,env(safe-area-inset-bottom)) var(--sl,env(safe-area-inset-left))" }); document.body.append(probe);
  function ends(rot) {
    const p = getComputedStyle(probe), v = k => parseFloat(p["padding" + k]) || 0, m = matchMedia("(pointer: coarse)").matches && Math.max(window.screen.width, window.screen.height) / Math.min(window.screen.width, window.screen.height) > 1.9 ? 32 : 0;
    return rot ? [Math.max(innerHeight >= window.screen.height - 1 ? m : 0, v("Top")), Math.max(m, v("Bottom"))] : [Math.max(m, v("Left")), Math.max(m, v("Right"))];
  }
  function fit() {
    const vw = innerWidth, vh = innerHeight, rot = turned(), a = rot ? vh : vw, b = rot ? vw : vh, [pl, pr] = ends(rot); let s = Math.min(b / H, (a - pl - pr) / 860); const w = Math.round(QC.clamp(a / s, 860, 1200)); s = Math.min(s, a / w);
    const st = $("stage"), x = (vw - (rot ? H : w) * s) / 2, y = (vh - (rot ? w : H) * s) / 2, bar = rot ? y : x, l = Math.max(0, Math.round((pl - bar) / s)), r = Math.max(0, Math.round((pr - bar) / s)); st.style.width = w + "px"; st.style.transform = rot ? `translate(${vw - x}px,${y}px) rotate(90deg) scale(${s})` : `translate(${x}px,${y}px) scale(${s})`;
    if (w !== W || l !== IL || r !== IR) { W = w; IL = l; IR = r; st.style.setProperty("--l", l + "px"); st.style.setProperty("--r", r + "px"); QM.inset = [l, r]; if (QM.live()) QM.resize(W); else if (screen) go(screen, true); }
  }

  // ---------- 存檔 ----------
  let dirty = 0; const push = () => { clearTimeout(dirty); dirty = setTimeout(cloudSave, 2500); };
  function save() { if (!sv || away) return; sv.rev++; try { localStorage.setItem(LS, JSON.stringify(sv)); } catch (_) {} push(); }
  function load() { try { const s = JSON.parse(localStorage.getItem(LS)); return okSave(s) ? QC.upgrade(s) : null; } catch (_) { return null; } }
  const okSave = s => !!(s && s.v === 3 && Array.isArray(s.cards) && s.cards.every(c => P(c)) && s.tk && s.rec && s.line);
  function tick() {                                                  // 換日、換季都在這裡處理
    if (!sv || QM.live() || !QT.ok) return; const n = QT.now(); let ch = QC.fixClock(sv, n); if (QC.daily(sv, n, R)) { ch = true; toast("09:00 重置了，抽卡次數補充完成"); } const r = QC.settle(sv, n, R); if (r) { ch = true; seasonBox(r); } if (ch || sv.season !== QC.seasonKey(n)) { save(); if (screen && !r) go(screen, true); } retain();
  }
  // 新玩家留存:sv.rt = { d 建立第一支球隊的那天, n 最後一次算到第幾天(-1 是第 0 天還沒算) },台灣時間 0:00 換日。
  // 等雲端存檔讀完才算,同一個帳號在兩台裝置上玩不會重複;刪除重玩的人接著算原來那天,不當成新玩家。上線前就有球隊的人沒有 rt,不算
  const RT = "qbRet", rtGet = () => { try { return JSON.parse(localStorage.getItem(RT)); } catch (_) { return null; } }, rtPut = v => { try { localStorage.setItem(RT, JSON.stringify(v)); } catch (_) {} };
  function rtNew() { const o = rtGet(); if (o && o.d) sv.rt = o; else if (o == null && !was.length) sv.rt = { d: USAGE.dayNo(QT.now()), n: -1 }; }
  function retain() {
    const U = window.USAGE; if (!sv || !U || !U.flush || !QT.ok || !cloudReady || clash || away || QM.live()) return; const r = sv.rt, d = U.dayNo(Date.now()); if (!r) { if (rtGet() == null) rtPut(0); return; }
    const n = d - r.d; if (d !== U.dayNo(QT.now()) || n <= r.n || n > U.RETN || (r.n < 0 && n > 0)) return; r.n = n; rtPut(r); save(); used("qball", U.RET + n); U.flush();
  }
  const left = t => { const s = Math.max(0, Math.floor((t - QT.now()) / 1000)); return s >= 86400 ? Math.floor(s / 86400) + " 天" : Math.floor(s / 3600) + ":" + String(Math.floor(s % 3600 / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); };

  // ---------- 帳號暫停 ----------
  // 存檔有不可能的資料(QC.audit),或管理員在 Firestore 的 qballBan/{帳號 ID} 設 on: true,就只剩暫停畫面:不能比賽、抽卡、上排行榜。
  // on: false 是查過沒問題,連自動檢查也略過。結果記在這台裝置,下次開遊戲還沒連上雲端就先照上次的。卡片和進度都不動
  const BAN = "qbBan"; let ban = (() => { try { return JSON.parse(localStorage.getItem(BAN)); } catch (_) { return null; } })();
  const locked = () => ban === true ? "M1" : ban !== false && sv && QT.ok ? (() => { try { return QC.audit(sv, QT.now()); } catch (_) { return ""; } })() : "";
  const relock = () => { if (QM.live() || !screen) return; if (locked() ? screen !== "lock" : screen === "lock") go(sv ? "home" : "pick"); };
  const pardon = () => { if (ban === false && sv && sv.fl) { delete sv.fl; delete sv.pt; save(); } };   // 管理員查過沒問題:清掉紀錄,重新累計
  // 遊玩時間和操作節奏:只看比賽裡按下去的時間,不記按了哪裡。比賽中發現也讓他打完,離開比賽才暫停
  const guard = (() => {
    let last = 0, sec = 0, endAt = 0, fake = 0, tap = QC.rhythm(...QC.TAPS), gap = QC.rhythm(...QC.GAPS); const flag = k => { if (sv && !sv.fl && ban !== false) sv.fl = k; };
    const hit = e => {
      if (!QM.live() || (e.type === "keydown" && e.repeat)) return; if (!e.isTrusted) { if (++fake >= 100) flag("E3"); return; }
      const t = e.timeStamp, d = t - last; if (last && d > 0) { sec += Math.min(d / 1000, QC.IDLE); if (tap(d)) flag("E2"); } last = t;
    };
    ["pointerdown", "keydown"].forEach(k => addEventListener(k, hit, { capture: true, passive: true }));
    const keep = () => { if (sv && QT.ok && sec >= 1) { if (QC.played(sv, sec, QT.now())) flag("E1"); sec = 0; save(); } };   // 對到伺服器時間才記
    document.addEventListener("visibilitychange", () => { if (document.hidden) keep(); }); setInterval(keep, 120000);
    return { start() { last = 0; if (endAt && gap(performance.now() - endAt)) flag("E2"); endAt = 0; }, stop() { endAt = performance.now(); keep(); } };
  })();
  async function banLoad() {
    const x = fbx(); if (!x) return false; let v; try { const d = await limit(x.F.getDoc(x.F.doc(x.db, "qballBan", x.uid)), 6000); v = d.exists() && typeof d.data().on === "boolean" ? d.data().on : null; } catch (_) { return false; }
    ban = v; try { if (v == null) localStorage.removeItem(BAN); else localStorage.setItem(BAN, JSON.stringify(v)); } catch (_) {} pardon(); relock(); return true;
  }

  // ---------- 雲端:存檔和排行榜(跟網站其他頁共用同一個帳號) ----------
  const fbx = () => { const r = A && A.raw(); return r && r.fb && r.user ? { ...r, F: r.fb.fs, db: r.fb.db, uid: r.user.uid } : null; };
  async function cloudInit(test) {
    if (window.PA_BACK) return;                                      // 正要轉回別的頁面,不要接手存檔                                   // test:檢查用的假帳號
    try { A = test || (await import("./account.js?v=20261230")).default; await A.start(); } catch (_) { return; }
    let last = ""; A.onChange(() => { const x = fbx(); if (x && x.uid !== last) { last = x.uid; banLoad(); cloudLoad().then(() => { retain(); return gifts(); }).then(collect); } nag(); });
  }
  // 主畫面的註冊提醒:還沒用 Google 登入才出現,按 ✕ 後三天內不再顯示,只在「帳號」按鈕留紅點
  const guest = () => { const r = A && A.raw(); return !!(r && r.fb && r.user && r.user.isAnonymous); };
  function nag() { const f = document.querySelector("#screen > .pick"); if (f) f.sync(); const e = document.querySelector(".nag"); if (!e) return; const g = guest(); e.hidden = !g; const b = document.querySelector(".foot .gear"); if (b) b.classList.toggle("dot", g); }
  const nagBox = (t, s) => { const e = h("div", { cls: "nag" }, h("button", { type: "button", cls: "nag-go", onclick: () => { QM.snd("tap"); signUp(); } }, glogo(), h("span", {}, h("strong", {}, t), s))); e.hidden = true; setTimeout(nag); return e; };
  const glogo = () => h("i", { cls: "glogo", html: '<svg width="24" height="24" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>' });
  // 註冊和登入是同一個 Google 視窗。成功回傳 true;有雲端存檔時 cloudLoad 會直接換成那一份
  // 手機和加到主畫面的 App:整頁跳去 Google 再跳回來(goGoogle → finishAuth)。開新視窗的話,手機常常收不到登入結果。
  // 電腦:開登入視窗;沒收到結果就告訴玩家,也可以改用整頁登入
  const AUTH = "qbAuth", HOME = "https://tools.myctw.cc/qball.html", CLIENT = "779822352322-1j50hgoi0e8svi16knb1hqt6p41av4tg.apps.googleusercontent.com", canGo = location.href.startsWith(HOME.replace("/qball.html", "/"));
  const phone = () => matchMedia("(pointer: coarse)").matches || matchMedia("(display-mode: standalone)").matches || !!navigator.standalone, inApp = /\bLine\/|FBAN|FBAV|FB_IAB|Instagram|Barcelona|MicroMessenger|; wv\)/i.test(navigator.userAgent);
  const rnd = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), b => b.toString(16).padStart(2, "0")).join("");
  // p:還沒開始遊戲的人已經選好的球隊和暱稱 { t, name },回來後直接開始
  function goGoogle(p) {
    const q = { state: rnd(), nonce: rnd(), at: Date.now(), ...p }; try { localStorage.setItem(AUTH, JSON.stringify(q)); if (!localStorage.getItem(AUTH)) throw 0; } catch (_) { return say("不能登入", "瀏覽器不讓遊戲存資料。如果開著無痕模式，請改用一般視窗。"); }
    location.assign("https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ client_id: CLIENT, redirect_uri: HOME, response_type: "id_token", scope: "openid email profile", prompt: "select_account", state: q.state, nonce: q.nonce }));
  }
  let ret = window.PA_BACK ? null : (() => {                                                 // 從 Google 回來:網址 # 後面帶著結果,先拿掉再處理
    const g = new URLSearchParams(location.hash.slice(1)), id = g.get("id_token"), err = g.get("error"); if (!g.get("state") || (!id && !err)) return null; try { history.replaceState(null, "", location.pathname + location.search); } catch (_) {}
    let q = null; try { q = JSON.parse(localStorage.getItem(AUTH)); localStorage.removeItem(AUTH); } catch (_) {} if (err) return { err }; try { const c = JSON.parse(atob(id.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); if (!q || q.state !== g.get("state") || q.nonce !== c.nonce || c.aud !== CLIENT || Date.now() - q.at > 9e5) throw 0; return { id, t: q.t, name: q.name }; } catch (_) { return { bad: 1 }; }
  })();
  async function finishAuth() {
    if (!ret) return; const q = ret; ret = null; if (q.err) return toast("登入已取消"); const no = () => say("登入沒有完成", "沒有收到 Google 的登入結果，請再試一次。", [BK("關閉", close), B([glogo(), h("span", {}, "再試一次")], () => goGoogle({ t: q.t, name: q.name }), "login")]); if (q.bad) return no();
    say("登入中…", "正在完成 Google 登入，請稍候。", []); try { for (let i = 0; i < 40 && !fbx(); i++) await new Promise(f => setTimeout(f, 250)); if (!fbx()) throw 0; if (!guest()) { close(); return toast("已經登入了"); } const r = await limit(A.linkGoogle(q.id), 20000); if (!r) throw 0; close(); await joined(r); } catch (_) { return no(); }
    if (!sv) { if (q.t != null && cloudReady) begin(q.t, q.name, true); else noSave(); }
  }
  const noSave = () => toast(cloudReady ? "登入成功，選一隊開始吧" : "登入了，但雲端存檔暫時讀不到，請晚點再試");
  async function joined(r) { toast(r.switched ? "登入完成" : "註冊完成"); if (sv) { sv.due = 1; save(); } await cloudLoad(); if (sv) { bgHome(); if (screen === "home" && !QM.live()) go("home", true); gifts(); } nag(); }
  // ---------- 一個帳號同時只能在一個地方玩 ----------
  // 每次打開遊戲有一個編號 ME(裝置.這次開啟),寫在雲端存檔的 dev。讀到雲端存檔後先寫一次,等於接手;之後別人接手了,
  // 這裡會收到通知(hear),或在存檔時發現(cloudPut 先讀再寫),就停在 SC.away,不能再比賽、抽卡、存檔。
  // mine:已經接手;base:接手前看到的雲端版本,寫的時候不一樣就重讀;sent:自己送出過的最大 rev
  const rid = () => R().toString(36).slice(2, 10), DEV = (() => { try { let d = localStorage.getItem("qbDev"); if (!/^[a-z0-9]{4,12}$/.test(d || "")) localStorage.setItem("qbDev", d = rid()); return d; } catch (_) { return rid(); } })(), ME = DEV + "." + rid(), MOVED = new Error("moved");
  let away = false, mine = false, base = "-", sent = -1, hear = null;
  const devOf = d => String((d && d.dev) || ""), dq = d => devOf(d).split(".")[0], docDev = s => { try { return devOf(JSON.parse(s.data().d)); } catch (_) { return ""; } }, keyOf = s => s.exists() ? docDev(s) + "|" + s.data().rev : "-", own = s => s.exists() && s.data().rev <= sent && docDev(s) === ME;
  const mute = () => { if (hear) hear(); hear = null; };
  function listen(x) { if (hear) return; hear = x.F.onSnapshot(x.F.doc(x.db, "qballSave", x.uid), s => { if (mine && !s.metadata.fromCache && !s.metadata.hasPendingWrites && s.exists() && !own(s)) kick(); }, () => { hear = null; }); }
  function kick() { if (away) return; away = true; mine = cloudReady = clash = false; mute(); clearTimeout(dirty); halt(); leaveNet(); close(); sv = null; go("away"); }
  SC.away = () => { const b = B("改在這裡玩", async () => { b.disabled = true; b.textContent = "連線中…"; away = false; sv = load(); await cloudLoad(); if (away) return; if (!cloudReady) { away = true; sv = null; go("away"); return toast("現在連不上，請稍後再試"); } if (screen === "away") go(sv ? "home" : "pick"); gifts().then(collect); }, "go");
    return h("div", { cls: "lk" }, h("div", { cls: "lkb" }, h("h1", {}, "已在別的地方登入"), h("p", {}, "這個帳號剛在另一台裝置或另一個分頁打開遊戲，這裡先停止了。同一時間只能在一個地方玩。"), h("p", {}, "打到一半的積分賽會留在這台裝置，回到這裡可以接著打。"), h("div", { cls: "row" }, b))); };
  let tries = 0; async function signUp(p) {
    if (inApp) { const u = HOME + (refBy() ? "?r=" + refBy() : ""), line = /\bLine\//i.test(navigator.userAgent); say("請用瀏覽器打開", ["這個 App 裡面的瀏覽器不能用 Google 登入，請改用 Safari 或 Chrome 打開遊戲。"], [BK("關閉", close), line ? B("用瀏覽器打開", () => { location.href = u + (u.includes("?") ? "&" : "?") + "openExternalBrowser=1"; }, "go") : B("複製網址", async () => { try { await navigator.clipboard.writeText(u); toast("已複製，貼到瀏覽器打開"); } catch (_) { toast("沒有複製成功，請手動輸入 tools.myctw.cc"); } }, "go")]); return false; }
    if (!guest()) { toast("現在連不上，可以先用訪客玩，之後再註冊"); return false; } if (canGo && phone()) { goGoogle(p); return false; }
    const n = ++tries; let r = null; try { r = await A.linkGoogle(); } catch (_) {} if (r) { close(); await joined(r); return true; }
    if (n === tries && guest()) say("登入沒有完成", "沒有收到 Google 的登入結果。如果不是你自己關掉視窗的，可以改用整頁登入。", [BK("關閉", close), canGo ? B([glogo(), h("span", {}, "改用整頁登入")], () => goGoogle(p), "login") : null]); return false;
  }
  async function cloudLoad() {
    const x = fbx(); if (!x || away) return; cloudReady = mine = false; mute();
    try { const s = await x.F.getDoc(x.F.doc(x.db, "qballSave", x.uid)); let d = null; if (s.exists()) { try { d = JSON.parse(s.data().d); if (okSave(d)) QC.upgrade(d); } catch (_) {} } base = keyOf(s); cloudReady = true;
      const old = [].concat(d && (d.v ? d.was : d.gone) || []);       // 這個帳號刪除過的存檔編號:別台裝置留著的舊存檔不能再傳回雲端
      if (!QM.live()) { was = old; if (sv && old.includes(sv.cid)) { drop(); if (!okSave(d)) { close(); go("pick"); toast("這支球隊已經在別的裝置刪除了"); return; } } else if (sv && old.length && !sv.was) sv.was = old; }
      if (okSave(d) && d.cid !== gone()) { if (!sv || (d.cid === sv.cid && (dq(d) && dq(d) !== DEV && dq(d) !== dq(sv) ? true : d.rev > sv.rev))) { halt(); use(d); } else if (d.cid !== sv.cid) { clash = true; delete sv.due; modal(h("div", { cls: "box" }, h("h2", {}, "找到另一份存檔"), h("p", {}, "這個帳號在雲端有存檔，要用哪一份？"), h("p", { cls: "note" }, "沒選的那一份會被蓋掉。"), h("div", { cls: "row" }, B(`這台裝置：${sv.name}，${sv.cards.length} 張卡`, () => { close(); clash = false; sv.rev = Math.max(sv.rev, d.rev); save(); cloudSave(); collect(); }), B(`雲端：${d.name}，${d.cards.length} 張卡`, () => { close(); clash = false; use(d); cloudSave(); collect(); }, "go")))); } }
      if (sv && !clash) await cloudSave();                            // 接手這個帳號
    } catch (_) { cloudReady = false; }
  }
  // ---------- 註冊禮、推薦禮 ----------
  // 新註冊的帳號(sv.due)送菁英池 REGTK 次,已經有雲端存檔的老帳號不算。從推薦連結(?r=帳號 ID)來的人註冊後,
  // 寫一筆 qballInvites/{自己的 ID},雙方各得 REFTK 次:自己馬上拿,推薦人下次打開遊戲(或打開推薦視窗)時領。
  // 寫不進去(沒網路、規則還沒發布)就把推薦人留在 sv.ref,下次開遊戲再試
  let was = []; const REF = "qbRef", REFURL = "https://tools.myctw.cc/qball.html"; let clash = false, giftQ = Promise.resolve(false);
  // 朋友傳來的挑戰(見 qball-share.js),讀完就從網址拿掉,重新整理不會再跳出來
  let dare = (() => { const u = new URL(location.href); if (!u.searchParams.has("dy")) return null; const d = QSH.read(u.searchParams); ["dy", "n"].forEach(k => u.searchParams.delete(k)); if (!u.searchParams.has("r")) u.searchParams.delete("openExternalBrowser"); try { history.replaceState(null, "", u.pathname + u.search + u.hash); } catch (_) {} return d; })();
  let imWant = (() => { const u = new URL(location.href), d = QSH.imRead(u.searchParams); if (!u.searchParams.has("im")) return null; u.searchParams.delete("im"); if (!u.searchParams.has("r") && !u.searchParams.has("dy")) u.searchParams.delete("openExternalBrowser"); try { history.replaceState(null, "", u.pathname + u.search + u.hash); } catch (_) {} return d; })();   // 朋友傳來的分身挑戰
  (() => { const u = new URL(location.href), r = u.searchParams.get("r"); if (r == null) return; if (/^[A-Za-z0-9]{20,64}$/.test(r)) try { localStorage.setItem(REF, r); } catch (_) {} u.searchParams.delete("r"); u.searchParams.delete("openExternalBrowser"); try { history.replaceState(null, "", u.pathname + u.search + u.hash); } catch (_) {} })();
  const refBy = () => { try { return localStorage.getItem(REF) || ""; } catch (_) { return ""; } }, giftText = () => `送菁英池 ${QC.REGTK} 抽` + (refBy() ? `，推薦再 +${QC.REFTK}` : "");
  const queue = f => giftQ = giftQ.then(f).catch(() => false), gifts = after => queue(() => giftRun(after)), collect = () => { queue(collectRun); queue(imgWkRun); return queue(dyRun); };
  const giftOk = () => !!(sv && !locked() && fbx() && cloudReady && !clash && !QM.live());
  async function giftRun(after) {                                    // 回傳有沒有跳出禮物視窗
    if (!giftOk() || !gUser()) return false; const x = fbx(), F = x.F, s = sv, l = [];
    if (s.due) { delete s.due; if (!s.reg) { s.reg = 1; s.tk.e += QC.REGTK; l.push([s.was ? "新球隊禮" : "Google 註冊禮", QC.REGTK]); const by = refBy(); if (by && by !== x.uid && !s.was) s.ref = by; } try { localStorage.removeItem(REF); } catch (_) {} save(); }
    if (s.ref) try {
      await limit((async () => { await x.user.getIdToken(true); const d = F.doc(x.db, "qballInvites", x.uid); if (!(await F.getDoc(d)).exists()) await F.setDoc(d, { from: s.ref, paid: false, at: F.serverTimestamp() }); })(), 5000);
      if (sv === s) { delete s.ref; s.tk.e += QC.REFTK; l.push(["朋友推薦禮", QC.REFTK]); save(); }
    } catch (_) {}
    return l.length > 0 && giftBox(l[0][1] !== QC.REGTK ? "推薦禮到了！" : s.was ? "重新開始！" : "註冊成功！", s.was ? "新球隊成立了，這些抽卡次數送給你：" : "謝謝你加入職棒背號王，這些抽卡次數送給你：", l, after);
  }
  async function collectRun() {                                      // 有朋友透過我的連結註冊:一筆一筆標成已領,標成功才加次數,兩台裝置同時開也不會重複
    if (!giftOk() || !gUser()) return false; const x = fbx(), F = x.F, s = sv; let n = 0;
    const q = await limit(F.getDocs(F.query(F.collection(x.db, "qballInvites"), F.where("from", "==", x.uid), F.where("paid", "==", false), F.limit(50))), 6000), l = []; q.forEach(d => l.push(d.ref));
    for (const d of l) { if (sv !== s) break; try { await limit(F.updateDoc(d, { paid: true }), 6000); s.tk.e += QC.REFTK; QC.ac(s, "ref"); n++; save(); } catch (_) {} }
    return n > 0 && giftBox("推薦成功！", `有 ${n} 位朋友透過你的連結註冊了，謝謝你！`, [["推薦獎勵", n * QC.REFTK]]);
  }
  function giftBox(t, p, l, after) {
    if (screen === "home" && !QM.live()) go("home", true); const n = l.reduce((a, q) => a + q[1], 0); if (QM.live() || !$("modal").hidden) { toast(`${l.map(q => q[0]).join("、")}：菁英池 +${n} 次`); return false; }
    QM.snd("good"); say(t, [p, h("div", { cls: "gbox" }, l.map(q => h("p", {}, h("span", {}, q[0]), h("b", {}, `菁英池 +${q[1]} 次`)))), h("p", { cls: "note" }, `現在有菁英池 ${sv.tk.e} 次，可以到選秀會使用。`)], [B("好", () => { close(); if (after) after(); }, "go"), B("去選秀會", () => { close(); go("draft"); })]); return true;
  }
  // 登出:回到選隊畫面重來。Google 帳號先把進度存上雲端;訪客的進度會刪掉,記下存檔編號,免得雲端那份又被讀回來
  const gone = () => { try { return localStorage.getItem(LS + "Gone"); } catch (_) { return null; } }, limit = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);
  function logout() {
    const g = A && A.state().user && A.state().user.google, leave = async () => {
      clearTimeout(dirty); mute(); if (g) try { await limit(A.signOut(), 8000); } catch (_) { return say("還沒登出", "現在連不上，請檢查網路後再試一次。進度還在。"); }
      try { if (!g && sv.cid) localStorage.setItem(LS + "Gone", sv.cid); localStorage.removeItem(LS); } catch (_) {} sv = null; location.reload();
    };
    if (!g) return say("登出並重新開始？", ["你還沒註冊，登出後這支球隊的球員卡和積分會刪除，沒辦法找回來。", h("p", { cls: "note" }, "想留著的話，先用 Google 註冊再登出。")], [BK("取消", close, "go"), B("刪除並登出", leave, "del")]);
    say("要登出嗎？", ["會先把進度存到雲端，再回到首頁。用同一個 Google 帳號登入就能接著玩。", h("p", { cls: "note" }, "這個網站的其他功能也會一起登出。")], [BK("取消", close), B("登出", async e => {
      const b = e.currentTarget || e.target; b.disabled = true; b.textContent = "儲存中…"; try { if (!cloudReady) throw 0; await limit(cloudPut(), 6000); } catch (q) { if (q === MOVED) kick(); if (away) return; return say("進度沒有存到雲端", "現在登出的話，這台裝置上還沒同步的進度會不見。建議先檢查網路再試一次。", [BK("先不登出", close, "go"), B("還是要登出", leave)]); } leave();
    }, "go")]);
  }
  // 刪除遊戲內容重玩:不登出。雲端存檔換成只剩編號的記號 { gone: [存檔編號] },這一季的排行榜紀錄一起刪;
  // 用 transaction,連不上就整個失敗,不會先排隊、之後才偷偷刪掉
  const drop = () => { clearTimeout(dirty); sv = null; try { localStorage.removeItem(LS); } catch (_) {} };
  function wipe() {
    say("刪除遊戲內容？", [`「${sv.name}」的 ${sv.cards.length} 張球員卡、積分、戰績、抽卡次數和本季排行榜紀錄都會刪除，然後重新選隊。`, `你會保持登入，新球隊開始時再送菁英池 ${QC.REGTK} 抽。`, h("p", { cls: "bad" }, "刪除後沒辦法復原。")], [BK("取消", close, "go"), B("繼續", () => say("真的要刪除嗎？", [`「${sv.name}」會永久刪除，找不回來。`], [BK("取消", close, "go"), B("永久刪除", wipeRun, "del")]))]);
  }
  async function wipeRun(e) {
    const b = e.currentTarget || e.target, x = fbx(), s = sv, no = () => say("沒有刪除成功", "現在連不上雲端，請檢查網路後再試一次。進度都還在。"); if (!x || !cloudReady || navigator.onLine === false || !s.cid) return no();
    b.parentNode.querySelectorAll("button").forEach(q => { q.disabled = true; }); b.textContent = "刪除中…"; clearTimeout(dirty); cloudReady = mine = false; base = "*"; mute(); const F = x.F; let late = false;
    const t = F.runTransaction(x.db, async q => { q.set(F.doc(x.db, "qballSave", x.uid), { d: JSON.stringify({ gone: [...(s.was || []), s.cid].slice(-20) }), rev: s.rev + 1, at: F.serverTimestamp() }); q.delete(F.doc(x.db, "qballSeasons", String(s.season), "players", x.uid)); });
    t.then(() => { if (late && sv === s) cloudSave(); }, () => {});   // 已經跟玩家說沒刪成,卻晚到才成功:把進度存回去
    try { await limit(t, 12000); if (s.dy) await limit(F.deleteDoc(F.doc(x.db, "qballDerby", String(s.dy.k), "players", x.uid)), 4000).catch(() => {}); for (const c of ["qballImg", "qballAch"]) await limit(F.deleteDoc(F.doc(x.db, c, x.uid)), 4000).catch(() => {}); } catch (_) { late = true; cloudReady = true; push(); return no(); }
    drop(); location.reload();
  }
  function use(d) { if (QM.live()) return; sv = d; pardon(); try { localStorage.setItem(LS, JSON.stringify(sv)); } catch (_) {} theme(); tick(); bgHome(); go("home"); }
  // 先讀再寫:雲端已經被別的地方接手就丟出 MOVED,不會蓋掉那邊的進度
  async function cloudPut() {
    const x = fbx(), F = x.F, s = sv, r = F.doc(x.db, "qballSave", x.uid);
    await F.runTransaction(x.db, async q => { const c = await q.get(r); if (away || sv !== s) throw new Error("stop"); if (!own(c) && (mine || (base !== "*" && keyOf(c) !== base))) throw MOVED; sent = Math.max(sent, s.rev); q.set(r, { d: JSON.stringify({ ...s, dev: ME }), rev: s.rev, at: F.serverTimestamp() }); });
    if (sv !== s || away) return; mine = true; if (s.dev !== ME) { s.dev = ME; try { localStorage.setItem(LS, JSON.stringify(s)); } catch (_) {} } listen(x);
  }
  const seasonRow = x => { const t = QC.teamStat(sv.rec), n = k => t[k] || 0; return { name: sv.name, team: sv.team, pts: sv.pts, w: sv.rec.w, l: sv.rec.l, d: sv.rec.d, avg: +n("avg").toFixed(3), err: +n("err").toFixed(3), era: +Math.min(999, n("era")).toFixed(2), hr: n("hr"), sb: n("sb"), line: JSON.stringify({ ...QC.side(sv), born: bornOf(x) }) }; };   // 積分賽排行榜上自己的那一筆
  async function cloudSave() {
    const x = fbx(); if (!x || !cloudReady || !sv || clash || away) return; const F = x.F, s = sv;
    try { await cloudPut(); } catch (e) { if (sv !== s || !cloudReady) return; if (e === MOVED) return mine ? kick() : cloudLoad(); clearTimeout(dirty); dirty = setTimeout(cloudSave, 20000); return; } if (!sv || !cloudReady) return;
    if (!locked() && !QC.lineError(sv) && QC.imgReady(sv.img)) imgPut(x);
    if (locked() || sv.rec.w + sv.rec.l + sv.rec.d === 0 || QC.lineError(sv)) return acPush(); acPush();
    try { await F.setDoc(F.doc(x.db, "qballSeasons", String(sv.season), "players", x.uid), { ...seasonRow(x), at: F.serverTimestamp() }); } catch (_) {}
  }
  // 加入時間:帳號建立的時間(毫秒)。別人的帳號資料讀不到,所以跟著隊伍資料一起放進排行榜的 line(cleanSide 會略過),不用改 Firestore 規則
  const bornOf = x => Date.parse(x && x.user.metadata && x.user.metadata.creationTime) || 0, bornSay = t => { const d = new Date(+t || 0); return d.getTime() > 1.5e12 && d.getTime() < Date.now() + 864e5 ? `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}` : "尚無資料"; };

  // ---------- 視窗 ----------
  let back = null; function modal(b) { const m = $("modal"); if (m.hidden) back = document.activeElement; m.replaceChildren(b); b.setAttribute("role", "dialog"); b.setAttribute("aria-modal", "true"); m.hidden = false; const f = b.querySelector(".go") || b.querySelector("button"); if (f) f.focus({ preventScroll: true }); return b; }
  function close() { $("modal").hidden = true; $("modal").replaceChildren(); if (back && back.isConnected) back.focus({ preventScroll: true }); }
  const say = (t, p, btns) => modal(h("div", { cls: "box", style: "width:470px" }, h("h2", {}, t), ...[].concat(p).map(x => typeof x === "string" ? h("p", {}, x) : x), h("div", { cls: "row" }, btns || B("好", close, "go"))));
  function theme() { const t = col(sv.team), r = document.documentElement.style; r.setProperty("--tm", t.main); r.setProperty("--tmd", t.dark); r.setProperty("--tmi", t.ink); document.documentElement.classList.toggle("redt", "RC".includes(t.ch)); }

  // ---------- 球員卡 ----------
  // 外框:N 灰、R 綠、SR 藍、SSR 紫(幻彩)。[主色, 亮色, 名字底色]
  const FR = [["#a3a4aa", "#d5d6da", "#55565e"], ["#6bab84", "#bfe0cb", "#3d5e4c"], ["#6695cc", "#bad5f0", "#3a5274"], ["#8f4be8", "#d9b8ff", "#5a2ca8"], ["#ff8a1f", "#ffd9a0", "#a83600"]];
  const tint = (a, b, t) => { const f = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), x = f(a), y = f(b); return "rgb(" + x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(",") + ")"; };
  const spark = (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * .26 : r; c.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } c.closePath(); c.fill(); };
  // 星星:金色加粗黑框。STX、STY 是第 n 顆星在卡片上的位置(卡片 150 × 210),合成動畫也用同一個位置
  const STR = 14, STX = n => 21 + (n - 1) * 25, STY = 133, star = (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, q = i % 2 ? r * .5 : r; c.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } c.closePath(); c.lineJoin = "round"; c.strokeStyle = QB.INK; c.lineWidth = r * .5; c.stroke(); c.fillStyle = "#ffcf24"; c.fill(); };
  function paintCard(c, cd, w) {                                     // 卡片 150 × 210,w 是實際寬度
    const p = P(cd), T = col(p.t), z = w / 150, F = (t, x, y, s, f, al) => { c.font = `900 ${s}px "Huninn","Microsoft JhengHei",sans-serif`; c.textAlign = al || "center"; c.textBaseline = "middle"; c.fillStyle = f; c.fillText(t, x, y); }; c.save(); c.scale(z, z);
    if (p.r > 3) urScene(c, z, UR.find(u => u.i === p.i), true); else {
    const g = c.createLinearGradient(0, 0, 150, 210); if (p.r === 3) [["#6a22cc", 0], ["#a45cf5", .2], ["#e6ccff", .34], ["#8b3fe6", .5], ["#b87aff", .66], ["#ecd9ff", .78], ["#7a2fd8", 1]].forEach(([k, o]) => g.addColorStop(o, k)); else { g.addColorStop(0, FR[p.r][1]); g.addColorStop(.5, FR[p.r][0]); g.addColorStop(1, FR[p.r][1]); }
    c.fillStyle = QB.INK; c.beginPath(); c.roundRect(0, 0, 150, 210, 13); c.fill(); c.fillStyle = g; c.beginPath(); c.roundRect(2.5, 2.5, 145, 205, 11); c.fill();
    c.save(); c.beginPath(); { const e = p.r === 3 ? 11 : 9; c.roundRect(e, e, 150 - e * 2, 146, 7); } c.clip(); const ur = p.r === 3; if (ur) { const b = c.createLinearGradient(0, 0, 150, 160); [["#c9a3ff", 0], ["#e2ccff", .45], ["#a873f2", 1]].forEach(([k, o]) => b.addColorStop(o, k)); c.fillStyle = b; } else c.fillStyle = tint(T.main, "#fbf8f2", .84); c.fillRect(0, 0, 150, 210); c.fillStyle = ur ? "rgba(255,255,255,.34)" : tint(T.main, "#fbf8f2", .7); for (let i = 0; i < 12; i += 1) { const a = i / 12 * 6.283; c.beginPath(); c.moveTo(75, 92); c.lineTo(75 + Math.cos(a) * 200, 92 + Math.sin(a) * 200); c.lineTo(75 + Math.cos(a + .26) * 200, 92 + Math.sin(a + .26) * 200); c.fill(); }
    if (ur) { c.fillStyle = "#fff"; [[24, 48, 9], [128, 62, 11], [18, 104, 6], [134, 108, 7], [108, 18, 5], [66, 18, 6]].forEach(q => spark(c, ...q)); }
    QB.draw(c, 75, 176, 1.55, { ...p.look, team: T.ch, num: p.num, hat: p.pos === "C" ? "catcher" : p.pos === "P" ? "cap" : ["pow", "con"].includes(p.arch) ? "helmet" : "cap", noShadow: true }); c.globalCompositeOperation = "saturation"; c.globalAlpha = ur ? .12 : .32; c.fillStyle = "#808080"; c.fillRect(0, 0, 150, 210); c.restore();
    }
    c.fillStyle = FR[p.r][2]; c.beginPath(); { const e = [35, 35, 47.5, 60, 50][p.r]; c.roundRect(4, 4, e, 31, 10); c.fill(); F(QC.RAR[p.r], 4 + e / 2, 20, 21, "#fff"); }
    if (cd.lk) { c.fillStyle = "#ffd84d"; c.strokeStyle = QB.INK; c.lineWidth = 3; c.beginPath(); c.roundRect(5, 40, 32, 34, 9); c.fill(); c.stroke(); c.lineWidth = 3.6; c.beginPath(); c.arc(21, 54, 5.6, Math.PI, 0); c.stroke(); c.fillStyle = QB.INK; c.beginPath(); c.roundRect(12.5, 54, 17, 13.5, 3); c.fill(); }   // 鎖定:稀有度下面一個鎖頭
    // 右上角:等級,滿級是金色;圖鑑的卡還沒有等級和星數,不畫
    if (cd.l != null) { const l = QC.lvOf(cd), e = l > 9 ? 58 : 47, m = !QC.need(cd); c.fillStyle = m ? "#ffd84d" : QB.INK; c.strokeStyle = QB.INK; c.lineWidth = 3; c.beginPath(); c.roundRect(145 - e, 5, e, 30, 10); c.fill(); c.stroke(); F("Lv" + l, 145 - e / 2, 21, 21, m ? QB.INK : "#fff"); for (let i = QC.starOf(cd); i > 0; i--) star(c, STX(i), STY, STR); }
    c.fillStyle = p.r > 3 ? "#7a2400" : FR[p.r][2]; c.beginPath(); { const e = p.r > 2 ? 11 : 9; c.roundRect(e, 149, 150 - e * 2, 52, [0, 0, 7, 7]); } c.fill(); if (w < 112) { F(p.tag, 13, 163, p.tag.length > 2 && p.nick ? 18 : 25, "#fff", "left"); F(String(QC.power(cd)), 138, 189, 25, "#ffe08a", "right"); F(p.pos === "P" ? "投手" : QC.POSN[p.pos].replace("外野", "外"), 13, 189, 20, "#ece8f0", "left"); c.restore(); return; }
    F(p.tag, 14, 165, 19, "#fff", "left"); F(String(QC.power(cd)), 137, 176, 30, "#ffe08a", "right");
    F(p.pos === "P" ? "投手" : p.poss.map(k => p.poss.length > 1 ? QC.POSN[k].replace("外野", "外") : QC.POSN[k]).slice(0, 2).join("・"), 14, 189, p.poss && p.poss.length > 1 ? 12.5 : 14, "#ece8f0", "left");
    c.restore();
  }
  const rcls = r => r > 3 ? " ssr urc" : r > 2 ? " ssr" : "";
  const condEl = cd => { const q = QC.condOf(cd); return h("i", { cls: "cond c" + q, "aria-label": "狀態" + QC.COND[q].n }, QC.COND[q].n); }, restTag = c => `休 ${QC.restLeft(c)} 場`, resting = c => `${P(c).name} 休假中，再打 ${QC.restLeft(c)} 場積分賽就回來`;
  function cardEl(cd, w, on, o = {}) { const p = P(cd), b = h(on ? "button" : "div", { cls: "pc" + rcls(p.r) + (o.cls ? " " + o.cls : ""), type: on ? "button" : null, onclick: on, "aria-label": `${QC.RAR[p.r]} ${p.name}${cd.lk ? "，已鎖定" : ""}`, "aria-pressed": o.sel == null ? null : String(!!o.sel) }, o.lazy ? null : canvas(w, w * 1.4, c => paintCard(c, cd, w))); if (o.lazy) { b.style.width = w + "px"; b.style.height = Math.round(w * 1.4) + "px"; b.show = v => { if (v) b.prepend(b.pic = canvas(w, w * 1.4, c => paintCard(c, cd, w))); else { b.pic.remove(); b.pic = null; } }; } if (o.tag) b.append(h("span", { cls: "tag" }, o.tag)); if (o.cond) b.append(condEl(cd)); if (o.en) b.append(enBar(cd)); if (o.at) b.append(h("span", { cls: "at" }, o.at)); if (o.sel) b.classList.add("sel"); return b; }
  function statRows(cd) { const o = QC.stats(cd), ks = [...(P(cd).pos === "P" ? QC.KEYS.pit : QC.KEYS.bat), "men"]; return ks.map(k => h("div", { cls: "stat" }, h("span", {}, QC.STATN[k]), h("i", { style: `--v:${Math.min(100, o[k])}%` }), h("b", {}, Math.round(o[k])))); }
  function recLine(p) { const q = sv.rec.p[p.i]; if (!q) return "這一季積分賽還沒有成績"; const r = QC.rates(q), n = k => q[k] || 0; return p.pos === "P" ? `防禦率 ${r.era.toFixed(2)}，三振 ${n("pso")}，保送 ${n("pbb")}` : `打擊率 ${QC.fmtAvg(r.avg)}，全壘打 ${n("hr")}，打點 ${n("rbi")}，盜壘 ${n("sb")}，失誤 ${n("e")}`; }
  const expBar = cd => h("div", { cls: "xp", "data-id": cd.id }, h("b", {}, "Lv" + QC.lvOf(cd)), h("i", { style: `--v:${QC.need(cd) ? (cd.x || 0) / QC.need(cd) * 100 : 100}%` }), h("span", {}, QC.need(cd) ? `${cd.x || 0} / ${QC.need(cd)}` : "滿級"));
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches, repaint = (e, cd) => { const k = e.querySelector("canvas"), w = parseFloat(k.style.width), c = k.getContext("2d"); c.clearRect(0, 0, w, w * 1.4); paintCard(c, cd, w); };
  const again = (e, k) => { e.classList.remove(k); void e.offsetWidth; e.classList.add(k); };   // 同一個動畫重播一次
  // 升級動畫:畫面已經是升完的樣子,把經驗條和卡片倒回升級前,再一級一級跑上來。連按升級的話,舊的那條已經不在畫面上,會自己停
  function lvRun(cd, l0, x0) {
    const bar = document.querySelector(`#modal .xp[data-id="${cd.id}"]`) || document.querySelector(`#screen .xp[data-id="${cd.id}"]`), l1 = QC.lvOf(cd); if (!bar || calm()) return QM.snd("good");
    const [lv, line, num] = bar.children, card = bar.closest(".box,.panel").querySelector(".pc"), up = h("span", { cls: "lvup", "aria-hidden": "true" }), D = Math.max(190, Math.min(650, 1500 / (l1 - l0))); let l = l0, t0 = 0;
    const show = (k, x) => { const n = QC.need({ ...cd, l: k }); line.style.setProperty("--v", (n ? x / n * 100 : 100) + "%"); num.textContent = n ? `${Math.round(x)} / ${n}` : "滿級"; }, set = k => { lv.textContent = "Lv" + k; repaint(card, { ...cd, l: k }); };
    card.append(up); set(l); show(l, x0);
    const run = t => {
      if (!bar.isConnected) return; if (!t0) t0 = t; const n = QC.need({ ...cd, l }), a = l === l0 ? x0 : 0, q = Math.min(1, (t - t0) / D), e = l1 - l0 > 1 ? q : 1 - (1 - q) ** 2; show(l, a + (n - a) * e);
      if (q >= 1) { l++; t0 = t; set(l); again(lv, "jump"); up.textContent = "Lv" + l; again(up, "on"); again(card, "hop"); QM.snd(l === l1 ? "good" : "card"); if (l === l1) { show(l, cd.x || 0); return; } }
      requestAnimationFrame(run);
    }; requestAnimationFrame(run);
  }
  // 合成動畫:兩張材料飛進主卡,一顆大星星由大到小落在卡片的星星位置,落下時卡片才多一顆星。old:升星前的主卡,used:用掉的材料
  function fuseRun(old, cd, used) {
    const W0 = 210, z = W0 / 150, n = QC.starOf(cd), card = cardEl(old, W0), X = STX(n) * z, Y = STY * z, S = 260, k = STR * z / 96;
    const fs = canvas(S, S, c => star(c, S / 2, S / 2, 96)); fs.className = "fstar";
    const at = (x, y, q, a) => `translate(${x - S / 2}px,${y - S / 2}px) scale(${q}) rotate(${a}deg)`, mats = used.map((c, i) => { const e = cardEl(c, 120); e.classList.add("fmat"); e.style.setProperty("--x", (i ? 260 : -170) + "px"); return e; });
    const txt = h("p", { cls: "ftxt" }, h("b", {}, `${P(cd).name} 升到 ${n} 星！`), h("span", {}, `能力 ${QC.power(old)} → ${QC.power(cd)}`)), box = h("div", { cls: "fbox" }, mats, card, fs), wrap = h("div", { cls: "reveal fuse" }, box, txt), end = () => { if (wrap.isConnected) close(); }, later = (ms, f) => setTimeout(() => { if (wrap.isConnected) f(); }, ms);
    wrap.append(B("跳過", end, "sm skip")); wrap.addEventListener("click", end); modal(wrap); QM.snd("card");
    fs.animate([{ transform: at(W0 / 2, W0 * .62, 1.7, -40), opacity: 0 }, { transform: at(W0 / 2, W0 * .62, 1.35, -14), opacity: 1, offset: .4, easing: "cubic-bezier(.6,0,.9,.5)" }, { transform: at(X, Y, k, 0), opacity: 1 }], { duration: 850, delay: 420, fill: "both" });
    later(1270, () => {
      fs.remove(); repaint(card, cd); card.classList.add("hit"); txt.classList.add("on"); QM.snd("rare"); box.append(h("i", { cls: "fring", style: `left:${X}px;top:${Y}px` }));
      for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + .3, d = 90 + i % 3 * 34, e = h("i", { cls: "fbit", style: `left:${X}px;top:${Y}px` }, "★"); box.append(e); e.animate([{ transform: "translate(-50%,-50%) scale(1.2)", opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px),calc(-50% + ${Math.sin(a) * d}px)) scale(.3) rotate(200deg)`, opacity: 0 }], { duration: 620 + i % 4 * 70, easing: "cubic-bezier(.1,.7,.4,1)", fill: "forwards" }); }
    }); later(2700, end);
  }
  // 用球隊經驗升級的兩個按鈕;done 是升完之後要做的事
  function lvBtns(cd, done) {
    const l = QC.lvOf(cd), one = QC.cost(cd, l + 1), all = QC.cost(cd, QC.MAXLV), up = to => () => { const x0 = cd.x || 0, n = QC.train(sv, cd.id, to); if (!n) return; save(); toast(`${P(cd).name} 升到 Lv${QC.lvOf(cd)}`); done(); lvRun(cd, l, x0); };
    let to = l; while (to < QC.MAXLV && QC.cost(cd, to + 1) <= sv.xp) to++;
    return l >= QC.MAXLV ? [] : [B(["升 1 級", h("small", {}, `（${one}）`)], up(l + 1), "go", { disabled: sv.xp < one }), l + 1 < QC.MAXLV ? B(sv.xp >= all || to <= l + 1 ? ["升到滿", h("small", {}, `（${all}）`)] : [`升到 Lv${to}`, h("small", {}, `（${QC.cost(cd, to)}）`)], up(to), "", { disabled: to <= l + 1 }) : null];
  }
  const HAND = { RR: "右投右打", RL: "右投左打", RS: "右投左右開弓", LL: "左投左打", LR: "左投右打", LS: "左投左右開弓" };   // 第一個字是投球手
  // 休假前再確認一次;l 是要休假的卡
  const enBar = c => { const e = enOf(c); return h("i", { role: "img", "aria-label": "體力 " + e, cls: "enb" + (e <= 30 ? " z" : e < 70 ? " y" : ""), style: `--v:${e}%` }); };   // 位置上、卡片下緣的體力條
  const gapSay = (c, g) => `${g.map(k => QC.POSN[k]).join("、")}至少要留 ${QC.RESTMIN} 位，${P(c).tag}不能休假`;
  function askRest(l, done) {
    const g = l.length === 1 ? QC.restGap(sv, l[0].id) : []; if (g.length) return toast(gapSay(l[0], g)); const on = l.filter(c => Object.values(sv.line).includes(c.id)).length, one = l.length === 1; say(one ? `讓 ${P(l[0]).name} 休假？` : `讓 ${l.length} 位球員休假？`, [...(one ? [] : [h("p", {}, h("b", {}, l.slice(0, 8).map(c => P(c).tag).join("、") + (l.length > 8 ? " 等人" : "")))]), `接下來 ${QC.RESTG} 場積分賽不能上場，打完就回來，狀態一定是「好」。`, ...(on ? [h("p", { cls: "bad" }, one ? "他在先發名單裡，休假後要補人。" : `其中 ${on} 位在先發名單裡，休假後要補人。`)] : [])],
      [BK("取消", close), B("確定休假", () => { const n = l.filter(c => QC.rest(sv, c.id)).length; save(); done(); toast(one ? P(l[0]).name + " 開始休假" : `${n} 位球員開始休假`); }, "go")]);
  }
  function askBack(l, done) {
    const one = l.length === 1; say(one ? `召回 ${P(l[0]).name}？` : `召回 ${l.length} 位球員？`, [...(one ? [] : [h("p", {}, h("b", {}, l.slice(0, 8).map(c => P(c).tag).join("、") + (l.length > 8 ? " 等人" : "")))]), "馬上結束休假，可以上場。", "提前回來，狀態不會變好。", "想讓他先發，要自己排回去。"],
      [BK("取消", close), B("確定召回", () => { l.forEach(c => QC.recall(sv, c.id)); save(); done(); toast(one ? P(l[0]).name + " 回來了" : `${l.length} 位球員回來了`); }, "go")]);
  }
  // 鎖定的卡不會被當成合成材料
  function lockCard(c, re) { const v = QC.lock(sv, c.id); save(); QM.snd("tap"); toast(v ? `${P(c).name} 鎖定了，不會被當成材料` : `${P(c).name} 解除鎖定`); re(); }
  const lockBtn = (c, re) => B(c.lk ? "解除鎖定" : "鎖定", () => lockCard(c, re), "sm", { "aria-pressed": String(!!c.lk) });
  // 手臂的 z 一律用 0 或 1(畫在頭的後面):2 會蓋住嘴巴
  // UR 預告:還抽不到,只在選秀會露出剪影。人物用同隊同背號球員的造型整個塗黑
  const UR = QC.URS.map(p => ({ i: p.i, t: p.t, num: p.num, n: p.nick, sub: `${QC.TEAMS[p.t].n} ${p.num} 號`, sk: QC.SKILL[p.sk].n, say: QC.SKILL[p.sk].t, ...{
    kam: { run: true, face: "focus", hd: "wind", at: [70, 142, .17, .98], P: { turn: .85, hip: [-2, -26], lean: 10, head: [0, -4, 0], feet: [[-42, -13], [35, -7]], knee: [4, -6], hands: [[-39, -39], [42, -38]], bend: [-6, 10], z: [0, 1] } },
    quiet: { talk: true, hd: "long", face: "joy", at: [52, 160, 0, 1.06], P: { turn: .85, lean: 5, feet: [[-12, 0], [12, 0]], hands: [[-33, -40], [39, -27]], bend: [-10, 9], z: [0, 1] } },   // 張著嘴一直講話,旁邊擠滿對話框
    fans: { fans: true, face: "smirk", hd: "helmet", at: [57, 141, 0, .95], P: { ...QB.POSE.swing, lean: -4, hands: [[46, -27], [52, -33]], z: [1, 1], bat: -78, fx: null } },   // 舉著球棒,下面滿滿都是揮手的球迷
    wall: { wall: true, face: "happy", hd: "curl", at: [54, 139, 0, .94], P: { turn: .6, hip: [2, -14], lean: 8, head: [0, 1, 0], feet: [[-26, 0], [30, 0]], knee: [3, -5], hands: [[-27, -24], [66, -36]], bend: [-8, 11], z: [0, 1], glove: 1, ballIn: 1 } },   // 踩著壘包伸長手套接球,背後一道鐵壁
    net: { net: true, face: "joy", hd: "cap", at: [57, 156, .08, .86], P: { turn: .6, hip: [0, -28], lean: 8, head: [-4, 2, -6], feet: [[-34, -18], [22, -6]], knee: [5, -7], hands: [[-44, -40], [62, -108]], bend: [-9, 10], z: [0, 1], glove: 1, ballIn: 1 } },   // 跳起來把手套伸到最高接球,背後張開一張網
    boom: { boom: true, face: "fire", hd: "helmet", at: [49, 142, -.04, .93], P: { ...QB.POSE.swing, lean: -12, feet: [[-26, 0], [26, -2]], hands: [[36, -24], [44, -26]], z: [1, 1], bat: -24, fx: null } }   // 揮完大棒,球拖著火飛出去
  }[p.sk] }));
  // 剪影的帽子和髮型,每個人輪廓都不同。原點在頭的中心,臉朝右;line:只畫裡面的分界線
  function urHead(g, u, line, real) {
    const P = u.P, a = (P.lean || 0) * Math.PI / 180, hip = P.hip || [0, -16], hd = P.head || [0, 0, 0], S = d => new Path2D(d);
    const cap = () => { if (line) return g.stroke(S("M-30 -9 Q0 -19 30 -11 M10 -13 Q32 -20 55 -8")); g.fill(S("M-33 -7 C-36 -34 -17 -46 2 -46 C22 -46 35 -31 34 -10 Q56 -14 60 -5 Q60 -1 54 -2 Q30 -8 12 -7 Z")); g.beginPath(); g.ellipse(1, -46, 4.5, 3, 0, 0, 7); g.fill(); };
    g.save(); g.translate(hip[0] + 45 * Math.sin(a) + hd[0], hip[1] - 45 * Math.cos(a) + hd[1]); g.rotate((hd[2] || 0) * Math.PI / 180); g.lineWidth = 2; g.lineCap = "round";
    if (u.hd === "wind") {                                                   // 沒戴帽子,頭髮往後飛
      if (line) g.stroke(S("M-14 -24 Q-24 -27 -34 -26 M-12 -14 Q-24 -15 -36 -12 M4 -30 Q-4 -37 -14 -37")); else { const q = S("M31 -8 C35 -26 26 -41 8 -43 Q2 -53 -14 -56 Q-9 -49 -11 -45 Q-26 -52 -44 -47 Q-33 -42 -31 -36 Q-46 -37 -58 -27 Q-44 -26 -38 -20 Q-50 -16 -56 -5 Q-43 -9 -35 -5 Q-41 2 -42 11 Q-33 6 -26 8 L-18 -10 Q8 -20 31 -8 Z"); g.fill(q); if (real) { g.lineJoin = "round"; g.lineWidth = 2.6; g.stroke(q); } }
    }
    if (u.hd === "long") { if (line) g.stroke(S("M-27 -2 Q-36 16 -33 36 M-20 4 Q-26 20 -22 36")); else g.fill(S("M-29 -12 C-45 2 -38 20 -50 40 Q-41 40 -37 36 Q-37 45 -42 52 Q-29 49 -25 40 Q-23 46 -25 52 Q-12 46 -9 32 L-10 0 Z")); cap(); }   // 帽子加長髮
    if (u.hd === "helmet") { if (line) g.stroke(S("M-12 -8 L-12 14 Q-3 22 6 14 L7 -9 M8 -10 Q32 -16 50 -7 M-26 -30 Q-14 -42 2 -43")); else g.fill(S("M-37 8 C-42 -32 -20 -49 2 -49 C24 -49 38 -32 37 -12 Q52 -13 55 -5 Q54 1 46 0 Q26 -6 8 -5 L7 15 Q-3 25 -13 16 L-28 14 Q-36 14 -37 8 Z")); }   // 打擊頭盔,有護耳
    if (u.hd === "curl") { if (line) g.stroke(S("M-28 2 q-6 -1 -7 5 M-30 14 q-6 0 -6 6 M-19 10 q-5 0 -6 6")); else { g.beginPath(); [[-34, -8, 9], [-41, 2, 9], [-42, 14, 9.5], [-35, 25, 9.5], [-23, 31, 8.5], [-26, 12, 14]].forEach(([x, y, q]) => { g.moveTo(x + q, y); g.arc(x, y, q, 0, 7); }); g.fill(); } cap(); }   // 帽子下面一大團捲髮
    if (u.hd === "cap") cap();
    g.restore();
  }
  // 天網:以手套為中心張開的網,直線往外、橫線一圈一圈往內垂
  function webDraw(c, x, y) {
    const n = 14, at = (i, r) => { const a = i / n * 6.283 + .1; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }; c.lineCap = c.lineJoin = "round";
    [["rgba(122,36,0,.55)", 4.2], ["#fff6d8", 1.9]].forEach(([k, w]) => { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); for (let i = 0; i < n; i++) { c.moveTo(x, y); c.lineTo(...at(i, 190)); } [16, 33, 52, 73, 96, 121, 148].forEach(r => { for (let i = 0; i < n; i++) { c.moveTo(...at(i, r)); c.quadraticCurveTo(...at(i + .5, r * .86), ...at(i + 1, r)); } }); c.stroke(); });
  }
  // 重砲:右上角一顆著火的球,火焰拖回左下角
  function fireBall(c, x, y) {
    c.save(); c.translate(x, y); c.rotate(-.72); [["#8a1f04", 25, 128], ["#e8351a", 20, 106], ["#ff9a1f", 15, 80], ["#ffe98a", 10, 52]].forEach(([k, r, l]) => { c.fillStyle = k; c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); c.quadraticCurveTo(-l * .35, r * 1.15, -l * .55, r * .5); c.quadraticCurveTo(-l * .6, r * .9, -l, r * .35); c.quadraticCurveTo(-l * .62, r * .12, -l * .78, -r * .3); c.quadraticCurveTo(-l * .5, -r * .5, -l * .55, -r * 1.05); c.quadraticCurveTo(-l * .25, -r * .95, 0, -r); c.fill(); }); c.restore(); QB.ball(c, x, y, 13);
  }
  const urOn = u => QC.urOpen(P({ p: u.i })), urDay = u => { const o = P({ p: u.i }).open; if (o == null) return ["敬請期待"]; const d = new Date(o + 288e5), h = d.getUTCHours(); return [`${d.getUTCMonth() + 1}/${d.getUTCDate()}`, `${h < 12 ? "早上" : "下午"} ${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, "0")}`, "登場"]; };   // 開放時間(台灣)
  // 橘色金屬邊框和卡片裡的場景。real:正式的卡(畫出本人),不然是預告用的黑色剪影。c 已經縮放成 150 × 210,z 是縮放倍數
  function urScene(c, z, u, real) {
    const F = (t, x, y, s, f, al) => { c.font = `900 ${s}px "Huninn","Microsoft JhengHei",sans-serif`; c.textAlign = al || "center"; c.textBaseline = "middle"; c.fillStyle = f; c.fillText(t, x, y); }, gr = (l, y1) => { const g = c.createLinearGradient(0, 0, y1 ? 0 : 150, 210); l.forEach(([k, o]) => g.addColorStop(o, k)); return g; };
    c.fillStyle = QB.INK; c.beginPath(); c.roundRect(0, 0, 150, 210, 13); c.fill(); c.fillStyle = gr([["#e85a00", 0], ["#ff9a2e", .2], ["#fff0c2", .34], ["#ff7a0a", .5], ["#ffb347", .66], ["#fff3d0", .78], ["#e85a00", 1]]); c.beginPath(); c.roundRect(2.5, 2.5, 145, 205, 11); c.fill();
    c.save(); c.beginPath(); c.roundRect(11, 11, 128, 146, 7); c.clip(); c.fillStyle = gr([["#ffcf5c", 0], ["#ff8a1f", .5], ["#c93a08", 1]], 1); c.fillRect(0, 0, 150, 210); c.fillStyle = "rgba(255,240,180,.42)"; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; c.beginPath(); c.moveTo(75, 92); c.lineTo(75 + Math.cos(a) * 200, 92 + Math.sin(a) * 200); c.lineTo(75 + Math.cos(a + .26) * 200, 92 + Math.sin(a + .26) * 200); c.fill(); }
    const p = P({ p: u.i }), k = Math.max(1, z) * 2, o = document.createElement("canvas"); o.width = 150 * k; o.height = 210 * k; const g = o.getContext("2d"); g.scale(k, k); const pose = () => { g.translate(u.at[0], u.at[1]); g.rotate(u.at[2]); g.scale(u.at[3], u.at[3]); }; pose(); const me = { team: QC.TEAMS[u.t].k, num: u.num, P: u.P, noShadow: true };
    if (real) { QB.draw(g, 0, 0, 1, { ...p.look, ...me, face: u.face, hat: { wind: "none", helmet: "helmet" }[u.hd] || "cap" }); if (u.hd === "wind") { g.fillStyle = "#33272d"; g.strokeStyle = QB.INK; urHead(g, u, false, true); g.strokeStyle = "#77606a"; urHead(g, u, true); } g.setTransform(1, 0, 0, 1, 0, 0); }
    else { QB.draw(g, 0, 0, 1, { ...me, skin: p.look.skin, face: "normal", hat: "none" }); g.fillStyle = "#0d0a10"; urHead(g, u); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = "#0d0a10"; g.fillRect(0, 0, o.width, o.height); g.globalCompositeOperation = "source-atop"; g.setTransform(k, 0, 0, k, 0, 0); pose(); g.strokeStyle = "#7a4a2a"; urHead(g, u, true); g.setTransform(1, 0, 0, 1, 0, 0); }
    if (u.talk && !real) { g.globalCompositeOperation = "destination-out"; g.setTransform(k, 0, 0, k, 0, 0); pose(); g.lineJoin = "round"; g.lineWidth = 2; g.beginPath(); g.moveTo(14, -48); g.lineTo(36, -58); g.lineTo(36, -41); g.closePath(); g.fill(); g.stroke(); }   // 張開的嘴巴
    if (u.run) [[46, 62, 34, 5], [66, 40, 28, 4], [84, 52, 38, 6], [103, 36, 26, 4], [120, 58, 44, 6], [137, 44, 30, 4]].forEach(([y, x, l, t]) => { c.fillStyle = "#fffdf0"; c.beginPath(); c.moveTo(x - l, y); c.lineTo(x, y - t / 2); c.lineTo(x, y + t / 2); c.fill(); }); if (u.run) [[-22, .16], [-11, .3]].forEach(([x, a]) => { c.globalAlpha = a; c.drawImage(o, x, 0, 150, 210); }); c.globalAlpha = 1; if (u.wall) { for (let r = 0; r < 5; r++) for (let i = -1; i < 5; i++) { const x = 11 + i * 34 + (r % 2 ? 17 : 0), y = 62 + r * 18; c.fillStyle = (i + r) % 2 ? "#7d8796" : "#959fae"; c.strokeStyle = "#3d4452"; c.lineWidth = 2; c.beginPath(); c.rect(x, y, 34, 18); c.fill(); c.stroke(); c.fillStyle = "#dfe5ee"; [[4, 4], [30, 4]].forEach(q => { c.beginPath(); c.arc(x + q[0], y + q[1], 1.5, 0, 7); c.fill(); }); } c.fillStyle = "#c9824d"; c.fillRect(0, 137, 150, 20); c.fillStyle = "#fff"; c.strokeStyle = QB.INK; c.lineWidth = 2; c.beginPath(); c.moveTo(19, 146); c.lineTo(24, 137); c.lineTo(52, 137); c.lineTo(47, 146); c.closePath(); c.fill(); c.stroke(); } if (u.net) webDraw(c, 119, 58); if (u.boom) fireBall(c, 116, 40); if (u.fans) [[30, -.34], [75, 0], [120, .34]].forEach(([x, a]) => { const b = c.createLinearGradient(0, 0, 0, 150); b.addColorStop(0, "rgba(255,255,235,.75)"); b.addColorStop(1, "rgba(255,255,235,0)"); c.fillStyle = b; c.beginPath(); c.moveTo(x - 5, 5); c.lineTo(x + 5, 5); c.lineTo(75 - a * 40 + 34, 150); c.lineTo(75 - a * 40 - 34, 150); c.fill(); }); c.shadowColor = "#fff2b0"; c.shadowBlur = 12 * z; c.drawImage(o, 0, 0, 150, 210); c.drawImage(o, 0, 0, 150, 210); c.shadowBlur = 0; c.fillStyle = "#fff"; (u.run ? [[126, 28, 8], [130, 122, 6], [66, 22, 5]] : u.wall ? [[122, 66, 8], [70, 22, 6]] : u.fans ? [[126, 30, 8], [24, 58, 7], [70, 20, 5]] : u.boom ? [[30, 50, 6], [128, 112, 7]] : u.net ? [[28, 64, 8], [124, 118, 6], [50, 24, 5]] : []).forEach(q => spark(c, ...q));
    if (u.fans) for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const x = 9 + i * 16.5 + (r ? 8 : 0), y = 134 + r * 11 + i * 7 % 5, up = (i + r) % 2; c.fillStyle = c.strokeStyle = r ? "#4a1605" : "#8a2c08"; c.lineWidth = 3.6; c.lineCap = "round"; c.beginPath(); c.moveTo(x - 5, y + 8); c.lineTo(x - 8, y - (up ? 11 : 6)); c.moveTo(x + 5, y + 8); c.lineTo(x + 8, y - (up ? 6 : 11)); c.stroke(); c.beginPath(); c.arc(x, y, 5.6, 0, 7); c.fill(); c.fillRect(x - 6.5, y + 4, 13, 20); if ((i + r) % 3 === 0) { c.strokeStyle = "#ffe27a"; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 8, y - (up ? 6 : 11)); c.lineTo(x + 11, y - (up ? 16 : 21)); c.stroke(); } }
    if (u.talk) [[97, 27, 39, 14, "我是I人"], [121, 58, 15, 13, "欸"], [118, 87, 19, 13, "哈哈"], [123, 113, 13, 11, "！"], [123, 137, 13, 11, "？"]].slice(real ? 1 : 0).forEach(([x, y, a, b, t]) => { c.fillStyle = "#fff"; c.strokeStyle = QB.INK; c.lineWidth = 2.4; c.lineJoin = "round"; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.stroke(); c.beginPath(); const e = Math.min(a, 19), v = x - a + e; c.moveTo(v - e * .75, y + b * .2); c.lineTo(v - e - 6 + (a - e) * .7, y + b * (a > e ? 1.5 : .9)); c.lineTo(v - e * .3 + (a - e) * .4, y + b * .85); c.closePath(); c.stroke(); c.fill(); c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); F(t, x, y + 1, t.length > 2 ? 17 : t.length > 1 ? 15 : 17, QB.INK); });
    c.restore();
  }
  function paintUR(c, w, u) {
    const z = w / 150, F = (t, x, y, s, f, al) => { c.font = `900 ${s}px "Huninn","Microsoft JhengHei",sans-serif`; c.textAlign = al || "center"; c.textBaseline = "middle"; c.fillStyle = f; c.fillText(t, x, y); }; c.save(); c.scale(z, z); urScene(c, z, u);
    c.fillStyle = "#b33a00"; c.beginPath(); c.roundRect(4, 4, 50, 31, 10); c.fill(); F("UR", 29, 20, 22, "#fff"); c.fillStyle = "#7a2400"; c.beginPath(); c.roundRect(11, 149, 128, 52, [0, 0, 7, 7]); c.fill(); F(u.n, 17, 165, 20, "#fff", "left"); F(u.sub, 17, 188, u.sk.length < 3 ? 16 : u.sub.length > 7 ? 12.5 : 14, "#ffdcb8", "left"); if (u.sk.length > 2) { F(u.sk.slice(0, 2), 134, 164, 20, "#ffd84d", "right"); F(u.sk.slice(2), 134, 187, 20, "#ffd84d", "right"); } else F(u.sk, 134, 166, 25, "#ffd84d", "right"); c.restore();
  }
  const urCard = (u, w) => h("div", { cls: "pc urx" }, canvas(w, w * 1.4, c => paintUR(c, w, u)));
  function urBox(u) { modal(h("div", { cls: "box urbig", "aria-label": urOn(u) ? "UR 特別版" : "UR 預告" }, urCard(u, 250), h("div", {}, h("h2", {}, urOn(u) ? "UR 特別版" : "UR " + urDay(u).join(" ")), h("p", {}, u.sub, " ", h("b", {}, u.n)), h("div", { cls: "ursk" }, h("small", {}, "技能"), h("b", {}, u.sk), demoBtn(u.i), u.say ? h("p", {}, u.say) : null), h("p", { cls: "note" }, urOn(u) ? "菁英池抽得到。" : "敬請期待，目前還抽不到。"), h("div", { cls: "row" }, BK("關閉", close, "go"))))); }
  // 技能動畫:天網、重砲。按返回時把原本那張卡放回來(不重畫,上面的按鈕才會照舊)。還沒開放的只露出剪影
  const demoBtn = i => { const p = P({ p: i }); return p.sk && QD.has(p.sk) ? B("看動畫", () => demoBox(p), "sm dmb", { "aria-label": `看${QC.SKILL[p.sk].n}的動畫` }) : null; };
  function demoBox(p) {
    if (!QD.plan(p)) return toast("動畫暫時不能播放"); const prev = $("modal").firstElementChild, cv = document.createElement("canvas"), say = h("p", { "aria-live": "polite" }), dots = h("div", { cls: "dmd", "aria-hidden": "true" }, QD.plan(p).map(() => h("i"))); cv.width = 1280; cv.height = 720; cv.setAttribute("role", "img"); cv.setAttribute("aria-label", `${p.nick}的技能「${QC.SKILL[p.sk].n}」動畫`);
    let stop = () => {}; const run = () => { stop(); again.textContent = "從頭看"; stop = QD.play(cv, p, !QC.urOpen(p), (i, s) => { say.textContent = s.say; [...dots.children].forEach((d, k) => { d.className = k <= i ? "on" : ""; }); }, () => { again.textContent = "再看一次"; }); }, again = B("從頭看", run);
    modal(h("div", { cls: "box dmbox", "aria-label": `${p.nick}的技能：${QC.SKILL[p.sk].n}` }, cv, dots, say, h("div", { cls: "row" }, BK("返回", () => { stop(); modal(prev); }, "go"), again))); run();
  }
  function cardBox(cd, own) {
    const p = P(cd), out = () => { close(); if (own) go(screen, true); };
    modal(h("div", { cls: "box", style: "width:640px;display:grid;grid-template-columns:200px 1fr;gap:22px" }, cardEl(cd, 200), h("div", {}, h("h2", {}, p.name), h("p", { cls: "note" }, `${QC.ARCH[p.arch].n}・${HAND[p.hand] || ""}${own ? "・狀態" + QC.COND[QC.condOf(cd)].n : QC.lvOf(cd) > 1 ? "・Lv" + QC.lvOf(cd) : ""}`), own ? expBar(cd) : null, own && enOf(cd) < 100 ? h("p", { cls: "enl" }, p.pos === "P" ? "先發體力 " : "體力 ", h("b", {}, enOf(cd)), QC.tierOf(cd) ? `，能力 -${QC.tierOf(cd) * 5}%` : "", QC.batEn(cd) <= 30 ? "，狀態一定是差" : "") : null, ...statRows(cd), p.sk ? h("p", { cls: "skl" }, demoBtn(p.i), h("b", {}, QC.SKILL[p.sk].n), QC.SKILL[p.sk].t) : null, P(cd).pos === "C" ? h("p", { cls: "note" }, "守備越好，越能阻殺盜壘、在本壘觸殺跑者。") : null, h("p", {}, p.pos === "P" ? "球種：" + p.types.map(k => QC.PIT[k].n).join("、") : "擅長位置：" + p.poss.map(k => QC.POSN[k]).join("、")), own ? h("p", { cls: "note" }, recLine(p)) : h("div", { cls: "row" }, QC.RAR.slice(0, p.top + 1).map((r, i) => B(r, () => cardBox({ p: p.who * 4 + i }), "sm" + (i === p.r ? " on" : ""), { "aria-pressed": String(i === p.r) }))),
      h("div", { cls: "row" }, BK("關閉", close, "go"), own && B(cd.lk ? "解除鎖定" : "鎖定", () => lockCard(cd, () => cardBox(cd, own))), own && !cd.r && B("休假", () => askRest([cd], out)), own && cd.r ? [B("召回", () => askBack([cd], out)), h("span", { cls: "note" }, `休假中，再打 ${QC.restLeft(cd)} 場積分賽就回來`)] : null))));
  }

  // ---------- 畫面切換 ----------
  // UR 開放的那一刻:正停在主畫面或選秀會、沒有開著視窗,就直接換成開放後的樣子
  { let z = 0; const fresh = () => { relock(); if (sv && ["home", "draft", "play"].includes(screen) && $("modal").hidden && !QM.live()) go(screen, true); };
    QT.floor = () => sv ? QC.dayStart(sv.day) : 0; QT.on(first => { tick(); if (first) fresh(); clearTimeout(z); const d = Math.min(...QC.URS.map(u => u.open - QT.now()).filter(x => x > 0)); if (d < 2e9) z = setTimeout(fresh, d + 300); }); }
  function go(k, keep) { if (away) k = "away"; else if (locked()) { if (screen !== "lock") { close(); leaveNet(); } k = "lock"; } cancelAnimationFrame(homeRaf); clearInterval(tmr); if (!keep) { st = {}; if (k === "team") use1(10); else if (k === "rank") use1(11); } screen = k; const s = $("screen"); s.className = k; s.replaceChildren(...[].concat(SC[k]())); }
  let st = {};
  // 帳號暫停畫面:說明原因、怎麼寫信回報。回報用網站的意見回饋頁(會寄信給管理員),帳號 ID 和代碼先幫玩家填好
  SC.lock = () => {
    const x = fbx(), id = x ? x.uid : "", code = locked(), g = gUser(), url = "feedback.html?from=qball#lock=" + encodeURIComponent(id + "." + code), re = B("重新檢查", async () => { re.disabled = true; re.textContent = "檢查中…"; const ok = await banLoad(); if (ok) await cloudLoad(); if (screen !== "lock") return toast("帳號已經恢復，可以繼續玩了"); toast(ok ? "還在暫停中，請等管理員回信" : "現在連不上，請稍後再試"); go("lock"); });
    if (!x) tmr = setInterval(() => { if (fbx() && $("modal").hidden) go("lock"); }, 1000);
    return h("div", { cls: "lk" }, h("div", { cls: "lkb" }, h("h1", {}, "帳號暫停使用"), h("p", {}, "這個帳號的遊戲資料或遊玩方式有異常，比賽和抽卡先暫停。球員卡和進度都還在，沒有刪除。"),
      h("div", { cls: "lks" }, h("strong", {}, "覺得弄錯了？寫信告訴我們"), h("ol", {}, h("li", {}, "按「寫信回報」，帳號 ID 和代碼會自動填好。"), h("li", {}, "寫下最近做了什麼，例如換手機、兩台裝置一起玩。"), h("li", {}, "留下 Email，查完會回信給你。"))),
      h("div", { cls: "ac" }, h("span", {}, "帳號 ID"), h("code", {}, id || "連上網路後才會顯示"), id && B("複製", async () => { try { await navigator.clipboard.writeText(id + " " + code); toast("已複製帳號 ID 和代碼"); } catch (_) { toast("沒有複製成功，請長按 ID 選取"); } }, "sm")),
      h("div", { cls: "ac" }, h("span", {}, "代碼"), h("strong", {}, code), h("span", { cls: "note" }, g ? "已登入：" + g.name : "訪客")),
      h("div", { cls: "row" }, sv ? B("登出", logout) : null, !g && A ? B([glogo(), h("span", {}, "登入")], () => signUp(), "login") : null, re, h("a", { cls: "b go", href: url, target: "_blank", rel: "noopener" }, "寫信回報"))));
  };
  const topbar = (t, ...x) => h("div", { cls: "top" }, BK("返回", () => { leaveNet(); go(screen === "co" ? "play" : "home"); }, "sm"), h("h1", {}, t), h("span", { cls: "sp" }), ...x);
  const tks = () => [h("span", { cls: "tk" }, "一般", h("b", {}, sv.tk.g)), h("span", { cls: "tk" }, "菁英", h("b", {}, sv.tk.e))];

  // 一隊裡能力第 n 高的打者(或投手),畫面上當代表
  const ace = (t, r, pit, n) => QC.PLAYERS.filter(p => p.t === t && p.r === r && (p.pos === "P") === !!pit).sort((a, b) => QC.power({ p: b.i }) - QC.power({ p: a.i }) || a.i - b.i)[n || 0];

  // 第一次分兩步:先選球隊,再到小視窗取暱稱、選登入方式
  const NICK = [["熱血", "爆氣", "閃電", "無敵", "飯糰", "珍奶", "鹹酥雞", "滷肉飯", "大頭", "全壘打"], ["教頭", "大王", "隊長", "老闆", "特攻隊", "戰隊"]], nick = () => NICK.map(l => l[Math.floor(R() * l.length)]).join(""), gUser = () => { const u = A && A.state().user; return u && u.google ? u : null; };
  SC.pick = () => {
    const teams = QC.TEAMS.map((t, i) => { const T = QB.TEAM[t.k]; return h("button", { type: "button", style: `--c:${T.main};--i:${T.ink}`, "aria-pressed": String(st.t === i), onclick: () => { st.t = i; QM.snd("tap"); teams.forEach((x, k) => x.setAttribute("aria-pressed", String(k === i))); el.sync(); } }, canvas(134, 236, c => { QB.logo(c, 67, 54, 4.2, t.k); const p = ace(i, 3); QB.draw(c, 67, 230, 1.32, { ...p.look, face: "smirk", team: t.k, num: p.num }); }), h("span", {}, t.n, h("small", {}, t.city))); });
    const sign = async () => { if (await signUp() && !sv) noSave(); },
      adv = B([glogo(), h("span", {}, "強烈建議用 Google 登入", h("small", {}, `註冊送菁英 ${QC.REGTK} 抽，老玩家也按這裡`))], sign, "adv"), who = h("span", { cls: "who" }), next = B("", () => nameBox(st.t), "next");
    const el = h("div", { cls: "pick" }, h("div", { cls: "hd" }, h("div", {}, h("div", { cls: "tt" }, h("h1", {}, "職棒背號王"), h("strong", {}, "長時間養成的棒球遊戲，沒有課金機制"), who, newsBtn(false)), h("p", {}, "選球隊", h("b", {}, "只影響一開始手上的球員"), "。之後抽卡", h("b", {}, "六隊球員都抽得到"), "，出賽也", h("b", {}, "可以混合不同隊"), "。"))), h("div", { cls: "teams" }, teams), h("div", { cls: "pf" }, adv, next));
    el.sync = () => { const g = gUser(), t = QC.TEAMS[st.t]; adv.hidden = !!g; who.hidden = !g; who.textContent = g ? "已登入：" + g.name : ""; next.disabled = !t; next.textContent = t ? `選${t.n}，下一步` : "先點一支球隊"; next.style.cssText = t ? `--c:${QB.TEAM[t.k].main};--i:${QB.TEAM[t.k].ink}` : ""; }; el.sync(); return el;
  };
  function begin(i, name, reg) { if (sv) return; use1(12); const n = QC.cleanName(name); close(); sv = QC.newSave(n || "新球隊", i, QT.now()); sv.cid = R().toString(36).slice(2, 10); sv.wd = 0; sv.vs = { w: 0, l: 0, d: 0 }; if (was.length) sv.was = was; if (reg) sv.due = 1; rtNew(); save(); retain(); theme(); go("home"); if (reg) gifts(help).then(ok => { if (!ok && $("modal").hidden && !QM.live()) help(); }); else help(); }
  function nameBox(i) {
    const t = QC.TEAMS[i], T = QB.TEAM[t.k], g = gUser(), nm = h("input", { maxlength: 8, value: st.name || (st.name = nick()), "aria-label": "暱稱", autocomplete: "off", enterkeyhint: "done", oninput: () => { st.name = nm.value; } });
    const start = reg => begin(i, st.name, reg);
    const way = (icon, a, b, f, cls) => B([icon, h("span", {}, a, h("small", {}, b))], f, "way " + cls), dice = canvas(30, 30, c => { c.beginPath(); c.roundRect(3, 3, 24, 24, 6); ink(c, "#fff", 2.5); c.fillStyle = QB.INK; [[9, 9], [21, 9], [15, 15], [9, 21], [21, 21]].forEach(q => { c.beginPath(); c.arc(q[0], q[1], 2.3, 0, 7); c.fill(); }); });
    const pic = canvas(200, 300, c => { QB.logo(c, 100, 62, 4.6, t.k); const p = ace(i, 3); QB.draw(c, 100, 286, 1.75, { ...p.look, face: "joy", team: t.k, num: p.num }); });
    modal(h("div", { cls: "box start", style: `--c:${T.main};--i:${T.ink}` }, h("div", { cls: "who-t" }, pic), h("form", { onsubmit: e => { e.preventDefault(); nm.blur(); } },
      h("div", { cls: "st-h" }, h("h2", {}, t.n), B("重選球隊", close, "sm")), h("label", {}, "你的暱稱", h("small", {}, "最多 8 個字")), h("div", { cls: "nm" }, nm, B(dice, () => { nm.value = st.name = nick(); }, "dice", { "aria-label": "隨機換一個暱稱" })),
      // 註冊:帳號裡已經有存檔的話,signUp 會載入那一份,不會開新的
      g ? way("", "開始遊戲", "已登入：" + g.name, () => start(true), "go") : [way(glogo(), "用 Google 註冊並開始", giftText() + "，換手機也能接著玩", async () => { if (await signUp({ t: i, name: st.name }) && !sv) start(true); }, "reg go"), way("", "先用訪客玩", "進度只存在這台裝置，之後可以再註冊", () => start(false), "")])));
  }

  // 主畫面
  // ---------- 主畫面按鈕的背景圖:畫完再降飽和度、蓋一層淡色 ----------
  const rays = (c, x, y, n, f) => { c.fillStyle = f; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + .1, s = 3.14 / n; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 400, y + Math.sin(a) * 400); c.lineTo(x + Math.cos(a + s) * 400, y + Math.sin(a + s) * 400); c.fill(); } };
  const ink = (c, f, w) => { if (f) { c.fillStyle = f; c.fill(); } c.strokeStyle = QB.INK; c.lineWidth = w || 2.5; c.lineJoin = c.lineCap = "round"; c.stroke(); };
  function scene(w, hh, paint, sat, veil) { const k = canvas(w, hh, c => { paint(c, w, hh); c.globalCompositeOperation = "saturation"; c.globalAlpha = sat; c.fillStyle = "#808080"; c.fillRect(0, 0, w, hh); c.globalCompositeOperation = "source-over"; c.globalAlpha = veil; c.fillStyle = "#fffaf0"; c.fillRect(0, 0, w, hh); }); k.className = "art"; k.setAttribute("aria-hidden", "true"); return k; }
  // 積分賽的對手:沒打完的那一場,不然就是下一場;隨機的聯盟(城市聯盟)回傳 null。圖上的對手也畫這一隊
  function foeNow() {
    const d = liveGet(), o = d && !d.m.over && d.m.sides[1 - d.i.me]; if (o) return { t: o.team, lg: d.i.lg, name: o.name, live: !sv.l0 };
    const lg = QC.leagueOf(sv.pts), k = JSON.stringify([sv.foe, sv.foel]), t = QC.nextFoe(sv, lg, R, null, true); if (t == null) return null; if (k !== JSON.stringify([sv.foe, sv.foel])) save(); return { t, lg, name: QC.CLUB[lg].n[t] };
  }
  const kitOf = (lg, t) => kk(t) + (QC.CLUB[lg] ? QC.CLUB[lg].k : ""), foeArt = () => { const f = foeNow(), t = f ? f.t : (sv.team + 3) % 6; return [t, f ? kitOf(f.lg, t) : kk(t)]; };
  const ART = {
    park(c, w, hh) {                                                 // 設定裡的球場:巨蛋屋頂
      c.fillStyle = "#6fc3e6"; c.fillRect(0, 0, w, hh); c.fillStyle = "#83bf50"; c.fillRect(0, 28, w, hh); c.fillStyle = "#e9ecef"; c.strokeStyle = QB.INK; c.lineWidth = 2.6; c.beginPath(); c.moveTo(5, 28); c.quadraticCurveTo(20, 0, 35, 28); c.closePath(); c.fill(); c.stroke(); c.lineWidth = 1.5; [[13, 15], [20, 20], [27, 25]].forEach(([a, b]) => { c.beginPath(); c.moveTo(a, 28); c.quadraticCurveTo(b, 14, 20, 14); c.stroke(); });
    },
    play(c, w, hh) {                                                 // 球場上投打對決
      const T = col(sv.team), l = QC.lineCards(sv).filter(Boolean), bat = l.find(x => P(x).pos !== "P"), [foe, fk] = foeArt(), pit = ace(foe, 3, true);
      c.fillStyle = T.light; c.fillRect(0, 0, w, hh); rays(c, w / 2, 74, 14, T.main); c.fillStyle = "#79c267"; c.beginPath(); c.ellipse(w / 2, hh + 46, w * .75, 104, 0, 0, 7); c.fill(); c.fillStyle = "#dc9c68"; c.beginPath(); c.ellipse(w / 2, hh + 34, w * .62, 66, 0, 0, 7); c.fill();
      QB.draw(c, 58, hh - 12, 1.2, { ...(bat ? P(bat) : QC.PLAYERS[0]).look, team: T.ch, num: (bat ? P(bat) : QC.PLAYERS[0]).num, pose: "ready", hat: "helmet", face: "fire", noShadow: true }); QB.draw(c, w - 56, hh - 12, 1.2, { ...pit.look, team: fk, num: pit.num, pose: "set", hat: "cap", face: "focus", noShadow: true });
      c.save(); c.translate(w - 128, 32); c.strokeStyle = "#fff"; c.lineWidth = 4; c.lineCap = "round"; [[14, -6, 30], [16, 1, 36], [13, 8, 27]].forEach(q => { c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[2], q[1] - 4); c.stroke(); }); c.beginPath(); c.arc(0, 0, 9, 0, 7); ink(c, "#fff"); c.restore();
    },
    duel(c, w, hh) {                                                 // 積分賽:自己的打者對上別隊投手,上面留給字
      const T = col(sv.team), b = QC.lineCards(sv).filter(Boolean).find(x => P(x).pos !== "P"), p = b ? P(b) : QC.PLAYERS[0], [foe, fk] = foeArt(), pit = ace(foe, 3, true), m = w / 2, q = Math.min(1, w / 236);
      c.fillStyle = T.light; c.fillRect(0, 0, w, hh); rays(c, m, 130, 14, T.main); c.fillStyle = "#79c267"; c.beginPath(); c.ellipse(m, hh + 50, w * .8, 118, 0, 0, 7); c.fill(); c.fillStyle = "#dc9c68"; c.beginPath(); c.ellipse(m, hh + 44, w * .64, 82, 0, 0, 7); c.fill();
      QB.draw(c, m + 58 * q, hh - 22, 1.2 * q, { ...pit.look, team: fk, num: pit.num, pose: "set", hat: "cap", face: "focus" }); QB.draw(c, m - 52 * q, hh - 12, 1.3 * q, { ...p.look, team: T.ch, num: p.num, pose: "ready", hat: "helmet", face: "fire" });
    },
    wkd(c, w, hh) {                                                  // 週末限定賽:依這週的規則換背景和主角
      c.scale(.6, .6); w /= .6; hh /= .6; const r = QC.wkend(QT.now()).r.k, T = col(sv.team), l = QC.lineCards(sv).filter(Boolean), fast = r === "fast", p = P(l.filter(x => (P(x).pos === "P") === fast)[fast ? 0 : 2] || { p: 0 }), [a, b] = { hr: ["#5b4b9a", "#6f5fb4"], fast: ["#e2603a", "#f0803f"], big: ["#3f9aa8", "#57b3c0"] }[r], m = w / 2;
      c.fillStyle = a; c.fillRect(0, 0, w, hh); rays(c, m, hh * .6, 14, b); c.fillStyle = "#79c267"; c.beginPath(); c.ellipse(m, hh + 52, w * .8, 90, 0, 0, 7); c.fill();
      for (let i = 0; i < 16; i++) { c.save(); c.translate((i * 97 + 20) % w, (i * 61 + 12) % (hh * .75)); c.rotate(i); c.fillStyle = ["#ffd84d", "#ff8f80", "#8fe0c0", "#fff"][i % 4]; c.fillRect(-4, -2, 9, 5); c.restore(); }
      if (fast) { const x = m + 74, y = hh - 70; c.fillStyle = "#ffd24a"; c.beginPath(); c.moveTo(x, y - 15); c.quadraticCurveTo(x - 40, y - 12, x - 62, y + 2); c.quadraticCurveTo(x - 36, y + 12, x, y + 15); c.fill(); QB.ball(c, x, y, 15); } else if (r === "hr") { [[62, 78, 13], [96, 112, 10]].forEach(([x, y, z]) => QB.ball(c, m + x, hh - y, z)); }
      QB.draw(c, m - 34, hh - 12, 1.05, { ...p.look, team: T.ch, num: p.num, pose: fast ? "throw" : r === "big" ? "ready" : "swing", hat: fast ? "cap" : "helmet", face: "fire", noShadow: true });
    },
    bat(c, w, hh) {                                                  // 打擊練習:揮棒把球打出去
      const T = col(sv.team), b = QC.lineCards(sv).filter(Boolean).filter(x => P(x).pos !== "P")[1], p = b ? P(b) : QC.PLAYERS[0], q = Math.min(1, w / 236, hh / 250); c.fillStyle = "#bfe3f5"; c.fillRect(0, 0, w, hh); c.fillStyle = "#79c267"; c.beginPath(); c.ellipse(w / 2, hh + 46 * q, w * .8, 110 * q, 0, 0, 7); c.fill(); c.save(); c.translate(w / 2, hh); c.scale(q, q); c.translate(-w / 2, -hh); const m = w / 2;
      
      c.strokeStyle = "#fff"; c.lineWidth = 5; c.lineCap = "round"; c.setLineDash([2, 11]); c.beginPath(); c.moveTo(m + 34, hh - 78); c.quadraticCurveTo(m + 62, hh - 128, m + 80, hh - 160); c.stroke(); c.setLineDash([]); QB.ball(c, m + 86, hh - 172, 14); QB.draw(c, m - 30, hh - 14, 1.5, { ...p.look, team: T.ch, num: p.num, pose: "swing", hat: "helmet", face: "joy", noShadow: true }); c.restore();
    },
    spar(c, w, hh) {                                                 // 指定對戰:跟別隊的球員面對面握手,縮小一點,上面留給三行字
      const l = QC.lineCards(sv).filter(Boolean).filter(x => P(x).pos !== "P"), a = l[2] ? P(l[2]) : QC.PLAYERS[0], foe = (sv.team + 2) % 6, z = ace(foe, 2), m = w / 2, q = Math.min(1, w / 236, hh / 340);
      c.fillStyle = "#dff0cf"; c.fillRect(0, 0, w, hh); rays(c, m, hh * .45, 12, "#c3e0ab"); c.fillStyle = "#dc9c68"; c.beginPath(); c.ellipse(m, hh + 46 * q, w * .8, 104 * q, 0, 0, 7); c.fill();
      const D = 39 * 1.36 * q, HAND = { turn: .85, hip: [0, -16], lean: 5, head: [0, 0, 2], feet: [[-10, 0], [9, 0]], hands: [[-19, -17], [39, -20]], bend: [3, 4], z: [0, 1] }, man = (x, l, t, n, flip) => QB.draw(c, x, hh - 14, 1.36 * q, { ...l, team: t, num: n, P: HAND, hat: "cap", face: "joy", flip, noShadow: true });
      man(m + D, z.look, kk(foe), z.num, true); man(m - D, a.look, col(sv.team).ch, a.num, false);
    },
    derby(c, w, hh) {                                                // 全壘打大賽:夜空下一顆顆球飛出牆外
      if (hh < 200) { c.scale(.6, .6); w /= .6; hh /= .6; }
      const T = col(sv.team), p = P(QC.lineCards(sv).filter(Boolean).filter(x => P(x).pos !== "P").sort((a, b) => QC.stats(b).pow - QC.stats(a).pow)[0] || { p: 0 }), q = Math.min(1, w / 236), m = w / 2;
      c.fillStyle = "#8f9fe0"; c.fillRect(0, 0, w, hh); rays(c, m, 130, 12, "#a5b3ea"); c.fillStyle = "#3f7d4a"; c.fillRect(0, hh - 104, w, 40); c.fillStyle = "#ffd84d"; c.fillRect(0, hh - 108, w, 6); c.fillStyle = "#79c267"; c.fillRect(0, hh - 66, w, 66);
      [[.9, .42, 8], [.7, .36, 11], [.93, .62, 14]].forEach(([x, y, r]) => { c.strokeStyle = "#fff"; c.lineWidth = 4; c.lineCap = "round"; c.setLineDash([2, 9]); c.beginPath(); c.moveTo(m + 14 * q, hh - 84 * q); c.quadraticCurveTo(m + 20 * q, hh * y + 40, w * x - 10, hh * y + 14); c.stroke(); c.setLineDash([]); QB.ball(c, w * x - 6, hh * y, r); });
      QB.draw(c, m - 26 * q, hh - 14, (hh < 220 ? 1.05 : 1.4) * q, { ...p.look, team: T.ch, num: p.num, pose: "swing", hat: "helmet", face: "fire", noShadow: true });
    },
    co(c, w, hh) {                                                   // 搭檔賽:自己的打者和另一隊的投手站在同一邊
      const l = QC.lineCards(sv).filter(Boolean).filter(x => P(x).pos !== "P"), a = l[3] ? P(l[3]) : QC.PLAYERS[0], k = (sv.team + 1) % 6, z = ace(k, 3), m = w / 2, q = Math.min(1, w / 236);
      c.fillStyle = "#ffd9c7"; c.fillRect(0, 0, w, hh); rays(c, m, 130, 12, "#ffc2a6"); c.fillStyle = "#79c267"; c.beginPath(); c.ellipse(m, hh + 46, w * .8, 110, 0, 0, 7); c.fill();
      QB.draw(c, m + 50 * q, hh - 14, 1.36 * q, { ...z.look, team: kk(k), num: z.num, pose: "stand", hat: "cap", face: "joy", flip: true, noShadow: true }); QB.draw(c, m - 50 * q, hh - 14, 1.36 * q, { ...a.look, team: col(sv.team).ch, num: a.num, pose: "stand", hat: "cap", face: "joy", noShadow: true });
    },
    quest(c, ok) {                                                   // 任務板:四格是今天的四個任務,完成的打勾。68 × 90,跟沙漏一樣大
      c.beginPath(); c.roundRect(6, 9, 56, 77, 8); ink(c, "#b98a5e", 3); c.beginPath(); c.roundRect(12, 17, 44, 63, 4); ink(c, "#fffaf0", 2.5); c.beginPath(); c.roundRect(22, 4, 24, 12, 5); ink(c, "#ffd84d", 3);
      ok.forEach((v, i) => { const y = 22.5 + i * 14; c.beginPath(); c.roundRect(17, y, 11, 11, 3); ink(c, v ? "#8fe3a0" : "#fff", 2); c.strokeStyle = v ? "#a99f91" : "#6f6272"; c.lineWidth = 3; c.lineCap = "round"; c.beginPath(); c.moveTo(35, y + 5.5); c.lineTo(50, y + 5.5); c.stroke(); if (v) { c.strokeStyle = QB.INK; c.lineWidth = 2.6; c.beginPath(); c.moveTo(19.5, y + 5.5); c.lineTo(22.5, y + 8.5); c.lineTo(28.5, y + 1); c.stroke(); } });
    },
    medal(c) {                                                       // 成就的獎牌,68 × 90,跟沙漏一樣大
      [[-1, "#e5533f"], [1, "#5b8fd9"]].forEach(([d, f]) => { c.beginPath(); c.moveTo(34 + d * 26, 5); c.lineTo(34 + d * 9, 5); c.lineTo(34 - d * 7, 40); c.lineTo(34 + d * 8, 46); c.closePath(); ink(c, f, 3); });
      c.beginPath(); c.arc(34, 60, 25, 0, 7); ink(c, "#f5b62f", 3); c.beginPath(); c.arc(34, 60, 17.5, 0, 7); ink(c, "#ffd84d", 2); c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? 5.4 : 12; c.lineTo(34 + Math.cos(a) * q, 60.5 + Math.sin(a) * q); } c.closePath(); ink(c, "#fff", 2);
    },
    draft(c, w, hh) {                                                // 三張攤開的球員卡
      c.fillStyle = "#ffdf7e"; c.fillRect(0, 0, w, hh); rays(c, w / 2, hh * .8, 12, "#f8c84a"); const pk = (r, t) => ace(t, r).i;
      [[-.3, -40, 6, 1, 4], [.3, 40, 6, 2, 3], [0, 0, 0, 3, sv.team]].forEach(([a, x, y, r, t]) => { c.save(); c.translate(w / 2 + x, hh * .74 + y); c.rotate(a); c.translate(-29, -23); paintCard(c, { p: pk(r, t), s: 0 }, 58); c.restore(); });
      c.fillStyle = "#fff"; [[16, 60, 8], [w - 18, 52, 9], [w - 12, 98, 6], [12, 104, 5]].forEach(q => spark(c, ...q));
    },
    team(c, w, hh) {                                                 // 更衣室掛著的球衣
      const T = col(sv.team); c.fillStyle = "#e8d5bb"; c.fillRect(0, 0, w, hh); c.fillStyle = "#d9c09f"; for (let x = 0; x < w; x += 26) c.fillRect(x, 0, 2.5, hh); c.fillStyle = "#a9794f"; c.fillRect(0, 60, w, 6);
      [[w * .2, 18, T.shade], [w * .8, 27, T.pants], [w * .5, 1, T.main]].forEach(([x, n, f], i) => { const y = 74; c.save(); c.translate(x, y); if (i === 2) c.scale(1.12, 1.12); c.beginPath(); c.moveTo(0, -4); c.lineTo(0, -11); ink(c, null); c.beginPath(); c.moveTo(-9, 0); c.quadraticCurveTo(0, 9, 9, 0); c.lineTo(19, 5); c.lineTo(28, 22); c.lineTo(18, 28); c.lineTo(17, 70); c.lineTo(-17, 70); c.lineTo(-18, 28); c.lineTo(-28, 22); c.lineTo(-19, 5); c.closePath(); ink(c, f); c.font = '900 20px "Huninn",sans-serif'; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = i === 2 ? T.ink : T.dark; c.fillText(n, 0, 34); c.restore(); });
    },
    vs(c, w, hh) {                                                   // 兩隊隔著閃電對看
      const a = col(3), b = col(1), p = [0, 1].map(i => ace(i ? 1 : 3, 2, false, 1)); c.fillStyle = a.light; c.fillRect(0, 0, w, hh); c.fillStyle = b.light; c.beginPath(); c.moveTo(w * .56, 0); c.lineTo(w, 0); c.lineTo(w, hh); c.lineTo(w * .44, hh); c.fill();
      QB.draw(c, w * .2, hh + 30, 1, { ...p[0].look, team: kk(3), num: p[0].num, pose: "stand", hat: "cap", face: "smirk", noShadow: true }); QB.draw(c, w * .8, hh + 30, 1, { ...p[1].look, team: kk(1), num: p[1].num, pose: "stand", hat: "cap", face: "angry", noShadow: true });
      c.beginPath(); [[.56, 58], [.44, 92], [.51, 92], [.46, 124], [.6, 83], [.525, 83], [.6, 58]].forEach(q => c.lineTo(w * q[0], q[1])); c.closePath(); ink(c, "#ffe04d");
    },
    rank(c, w, hh) {                                                 // 頒獎台和獎盃
      c.fillStyle = "#d5dcf2"; c.fillRect(0, 0, w, hh); rays(c, w / 2, 84, 12, "#c2cbea"); c.font = '900 18px "Huninn",sans-serif'; c.textAlign = "center"; c.textBaseline = "middle";
      [[-46, 25, "2", "#cfd3da"], [46, 18, "3", "#e0a67c"], [0, 36, "1", "#ffd35a"]].forEach(([x, t, n, f]) => { c.beginPath(); c.rect(w / 2 + x - 23, hh - t, 46, t + 8); ink(c, f); c.fillStyle = QB.INK; c.fillText(n, w / 2 + x, hh - t / 2 - (n === "1" ? 3 : 1)); });
      c.save(); c.translate(w / 2, hh - 38); c.beginPath(); c.arc(-13, -25, 7, 0, 7); c.moveTo(20, -25); c.arc(13, -25, 7, 0, 7); ink(c, null, 3); c.beginPath(); c.moveTo(-14, -36); c.lineTo(14, -36); c.quadraticCurveTo(14, -13, 3, -11); c.lineTo(3, -6); c.lineTo(10, -6); c.lineTo(10, 0); c.lineTo(-10, 0); c.lineTo(-10, -6); c.lineTo(-3, -6); c.lineTo(-3, -11); c.quadraticCurveTo(-14, -13, -14, -36); c.closePath(); ink(c, "#ffc93c"); c.fillStyle = "#fff"; spark(c, 0, -26, 6); c.restore();
      c.fillStyle = "#fff"; [[18, 72, 6], [w - 20, 66, 7]].forEach(q => spark(c, ...q));
    },
    help(c, w, hh) { c.fillStyle = "#d9ecd9"; c.fillRect(0, 0, w, hh); c.beginPath(); c.moveTo(w / 2, 9); c.quadraticCurveTo(w / 2 - 14, 2, w / 2 - 30, 7); c.lineTo(w / 2 - 30, 35); c.quadraticCurveTo(w / 2 - 14, 30, w / 2, 37); c.quadraticCurveTo(w / 2 + 14, 30, w / 2 + 30, 35); c.lineTo(w / 2 + 30, 7); c.quadraticCurveTo(w / 2 + 14, 2, w / 2, 9); c.lineTo(w / 2, 37); ink(c, "#8cc79a", 2); },
    mus(c, w, hh) { c.fillStyle = "#dfe6fb"; c.fillRect(0, 0, w, hh); const x = w / 2, y = hh / 2, on = QS.get("m"); c.beginPath(); c.moveTo(x - 6, y + 9); c.lineTo(x - 6, y - 11); c.lineTo(x + 10, y - 14); c.lineTo(x + 10, y + 6); ink(c, null, 3); c.lineWidth = 5; c.beginPath(); c.moveTo(x - 6, y - 9); c.lineTo(x + 10, y - 12); c.stroke(); [[-10, 10], [6, 7]].forEach(([a, b]) => { c.beginPath(); c.ellipse(x + a, y + b, 5.4, 4.2, -.35, 0, 7); ink(c, on ? "#5b8fd9" : "#cfc7bb", 2); }); },
    snd(c, w, hh) { c.fillStyle = "#fbe3c4"; c.fillRect(0, 0, w, hh); const x = w / 2 - 16, y = hh / 2; c.beginPath(); c.moveTo(x - 12, y - 6); c.lineTo(x - 4, y - 6); c.lineTo(x + 8, y - 16); c.lineTo(x + 8, y + 16); c.lineTo(x - 4, y + 6); c.lineTo(x - 12, y + 6); c.closePath(); ink(c, "#f0a850", 2); if (QS.get("s")) [9, 17, 25].forEach(r => { c.beginPath(); c.arc(x + 10, y, r, -.8, .8); ink(c, null, 2.5); }); },
    mute(c, w, hh) { const on = QS.muted(); c.fillStyle = on ? "#d9d4cf" : "#d9ecd9"; c.fillRect(0, 0, w, hh); const x = w / 2 - 4, y = hh / 2; c.beginPath(); c.moveTo(x - 11, y - 5); c.lineTo(x - 5, y - 5); c.lineTo(x + 5, y - 13); c.lineTo(x + 5, y + 13); c.lineTo(x - 5, y + 5); c.lineTo(x - 11, y + 5); c.closePath(); ink(c, on ? "#a8a29b" : "#7fc08d", 2.5); if (on) { c.strokeStyle = "#c9342b"; c.lineWidth = 4; c.lineCap = "round"; c.beginPath(); c.moveTo(8, 8); c.lineTo(32, 32); c.stroke(); } },
    cal(c) { c.lineWidth = 2.6; c.strokeStyle = QB.INK; c.lineJoin = "round"; c.beginPath(); c.roundRect(3, 6, 24, 21, 4); c.fillStyle = "#fff"; c.fill(); c.stroke(); c.beginPath(); c.roundRect(3, 6, 24, 7, [4, 4, 0, 0]); c.fillStyle = "#e0402f"; c.fill(); c.stroke(); c.lineCap = "round"; c.beginPath(); c.moveTo(9.5, 3); c.lineTo(9.5, 8); c.moveTo(20.5, 3); c.lineTo(20.5, 8); c.stroke(); c.strokeStyle = "#2f9e55"; c.lineWidth = 3.2; c.beginPath(); c.moveTo(10, 19.5); c.lineTo(13.8, 23); c.lineTo(20.5, 16.5); c.stroke(); },
    horn(c) {                                                        // 公告的大聲公,30x30
      c.beginPath(); c.moveTo(8, 18); c.lineTo(11, 27); c.lineTo(15, 27); c.lineTo(13.5, 18); c.closePath(); ink(c, "#fff", 2.2);
      c.beginPath(); c.moveTo(3, 10.5); c.lineTo(10, 10.5); c.lineTo(22, 4); c.lineTo(22, 24); c.lineTo(10, 18.5); c.lineTo(3, 18.5); c.closePath(); ink(c, "#e5533f", 2.2);
      c.beginPath(); c.moveTo(25.5, 10); c.quadraticCurveTo(28.5, 14.2, 25.5, 18.4); ink(c, null, 2.2);
    },
    gear(c, w, hh) { c.save(); c.translate(w / 2, hh / 2); c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; [[-.27, 12], [-.17, 17.5], [.17, 17.5], [.27, 12]].forEach(([d, r]) => c.lineTo(Math.cos(a + d) * r, Math.sin(a + d) * r)); } c.closePath(); ink(c, "#7fa9de", 2.5); c.beginPath(); c.arc(0, 0, 5.5, 0, 7); ink(c, "#fff", 2.5); c.restore(); },
    acct(c, w, hh) { c.fillStyle = "#d7e4f6"; c.fillRect(0, 0, w, hh); c.beginPath(); c.ellipse(w / 2, hh + 3, 24, 17, 0, 0, 7); ink(c, "#7fa9de", 2); c.beginPath(); c.arc(w / 2, hh / 2 - 5, 11, 0, 7); ink(c, "#ffd9b8", 2); },
    say(c, w, hh) { c.fillStyle = "#dff0dc"; c.fillRect(0, 0, w, hh); c.beginPath(); c.moveTo(w / 2 - 13, hh / 2 - 11); c.lineTo(w / 2 + 13, hh / 2 - 11); c.lineTo(w / 2 + 13, hh / 2 + 6); c.lineTo(w / 2 - 1, hh / 2 + 6); c.lineTo(w / 2 - 8, hh / 2 + 13); c.lineTo(w / 2 - 8, hh / 2 + 6); c.lineTo(w / 2 - 13, hh / 2 + 6); c.closePath(); ink(c, "#fff", 2.5); c.fillStyle = QB.INK; [-6, 0, 6].forEach(x => { c.beginPath(); c.arc(w / 2 + x, hh / 2 - 2.5, 1.8, 0, 7); c.fill(); }); },
    site(c, w, hh) { c.fillStyle = "#e9dcf3"; c.fillRect(0, 0, w, hh); c.beginPath(); [[0, 5], [-24, 23], [-16, 23], [-16, 38], [16, 38], [16, 23], [24, 23]].forEach(q => c.lineTo(w / 2 + q[0], q[1])); c.closePath(); ink(c, "#b79ad6", 2); }
  };
  const pic = k => k === "play" ? scene(322, 168, ART.play, .34, .16) : k === "help" ? scene(74, 40, ART[k], .3, .5) : scene(152, 122, ART[k], .4, .22);

  // ---------- 選秀會沙漏:下半部的沙 = 已經存了幾次,存滿就停 ----------
  function glass(c, t, n, max, sand, dark) {                         // 92 × 122
    c.clearRect(0, 0, 92, 122); const f = QC.clamp(n / max, 0, 1), cx = 46, half = y => { const d = Math.min(1, Math.abs(y - 61) / 44); return 3.5 + 27 * Math.pow(Math.sin(d * 1.5708), 1.25); };
    const path = (a, b) => { c.beginPath(); for (let y = a; y <= b; y += 1.5) c.lineTo(cx - half(y), y); c.lineTo(cx - half(b), b); c.lineTo(cx + half(b), b); for (let y = b; y >= a; y -= 1.5) c.lineTo(cx + half(y), y); c.closePath(); };
    path(15, 107); c.fillStyle = "rgba(255,255,255,.88)"; c.fill();
    const inv = (v, a, b) => { let s = 0, tot = 0; for (let y = a; y < b; y++) tot += half(y); for (let y = b - 1; y >= a; y--) { s += half(y); if (s >= tot * v) return y; } return a; };   // 體積換成高度
    if (f > 0) { const y = inv(f, 63, 107); c.save(); path(15, 107); c.clip(); c.fillStyle = sand; c.beginPath(); c.moveTo(0, 110); c.lineTo(0, y + 5); c.quadraticCurveTo(cx, y - (f < 1 ? 7 : 0), 92, y + 5); c.lineTo(92, 110); c.fill(); c.restore(); }
    if (f < 1) { const y = inv(1 - f, 15, 60); c.save(); path(15, 107); c.clip(); c.fillStyle = sand; c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(cx, y + 6, 92, y); c.lineTo(92, 61); c.lineTo(0, 61); c.fill(); for (let i = 0; i < 9; i++) { const k = (t / 900 + i / 9) % 1; c.beginPath(); c.arc(cx + Math.sin(i * 5) * 1.1, 59 + k * 44, 1.7, 0, 7); c.fill(); } c.restore(); }
    path(15, 107); c.strokeStyle = QB.INK; c.lineWidth = 3.5; c.lineJoin = "round"; c.stroke(); c.strokeStyle = "rgba(255,255,255,.9)"; c.lineWidth = 3.5; c.lineCap = "round"; c.beginPath(); c.moveTo(24, 24); c.quadraticCurveTo(24, 34, 30, 41); c.stroke();
    [5, 104].forEach(y => { c.beginPath(); c.roundRect(9, y, 74, 13, 6); ink(c, dark, 3.5); });
  }
  // 背景:每次打開遊戲或登入,先用自己球隊的主場城市;過 BG_MS 之後隨機換成一般背景,之後每隔一樣久再換一張
  const BG_MS = 180000; let bgNow = "", bgAt = 0; const bgSet = k => { bgNow = k; bgAt = Date.now() + BG_MS; }, bgHome = () => bgSet("t" + sv.team), bgRnd = () => { const l = QBG.LIST.map((_, i) => i).filter(i => i !== bgNow); bgSet(l[Math.floor(Math.random() * l.length)]); };
  const STAND = [[0, 500, 2.35], [-160, 468, 1.75], [160, 468, 1.75], [-282, 424, 1.35], [282, 424, 1.35]];   // 主畫面五個人站的位置:離中間多遠、腳的高度、大小
  // 主畫面的按鈕有沒有人按:編號接在 usage.js 的 qball 後面(14 出戰 … 25 換球員)。隊伍管理、排行榜在 go() 裡已經算了。再按一次收起選單不算
  const hit = (n, f) => e => { if (e.currentTarget.getAttribute("aria-expanded") !== "true") use1(n); f(e); };
  SC.home = () => {
    if (bgNow === "" || (bgNow[0] === "t" && bgNow !== "t" + sv.team)) bgHome();
    const cv = document.createElement("canvas"); cv.id = "homeCv"; const r = 2; cv.width = W * r; cv.height = H * r; cv.style.width = W + "px"; cv.style.height = H + "px"; const c = cv.getContext("2d"), mk = () => { const k = document.createElement("canvas"), b = k.getContext("2d"); k.width = cv.width; k.height = cv.height; b.scale(r, r); QBG.paint(b, bgNow, W, col(sv.team)); return k; }; if (Date.now() >= bgAt) bgRnd(); let bgc = mk(), old = null, t0 = 0;
    const best = QC.cast(sv).map(p => ({ p })), cx = IL + (U() - 346) / 2, wk = Math.min(1, (U() - 346) / 664), at = STAND.map(([x, y, z]) => [x * wk, y, z * Math.max(.8, wk)]), big = P(best[0] || { p: 0 });
    const hg = [["g", "一般", QC.DAILY.gMax, "#eec25a", "#b98a5e"], ["e", "菁英", QC.DAILY.eMax, "#a583dc", "#77609c"]].map(q => ({ q, k: canvas(92, 122, () => {}) })), pour = t => hg.forEach(({ q, k }) => glass(k.getContext("2d"), t, sv.tk[q[0]], q[2], q[3], q[4]));
    const paint = t => { homeRaf = requestAnimationFrame(paint); pour(t); if (Date.now() >= bgAt) { old = bgc; t0 = t; bgRnd(); bgc = mk(); } c.setTransform(1, 0, 0, 1, 0, 0); if (old) { const f = Math.min(1, (t - t0) / 900); c.drawImage(old, 0, 0); c.globalAlpha = f; c.drawImage(bgc, 0, 0); c.globalAlpha = 1; if (f === 1) old = null; } else c.drawImage(bgc, 0, 0); c.scale(r, r); const T = col(sv.team), spots = at.slice(0, best.length).map(q => [cx + q[0], q[1], q[2]]); QBS.world(c, bgNow, t, spots); best.map((cd, i) => [cd, i]).reverse().forEach(([cd, i]) => { const p = P(cd), [x, y, k] = spots[i]; QBS.skin(p.look.skin); QB.draw(c, x, y, k, { ...p.look, hat: "cap", ...QBS.act(bgNow, i, t, p.pos === "P", T, p.num, best.length), team: kk(sv.team), num: p.num }); }); }; homeRaf = requestAnimationFrame(paint);
    const lg = QC.LEAGUE[QC.leagueOf(sv.pts)], day = h("div", { cls: "day" }), tk = () => { day.textContent = `每日重置 ${left(QC.nextReset(QT.now()))} 後・賽季剩 ${left(QC.seasonEnd(sv.season))}`; }; tk(); tmr = setInterval(tk, 1000);
    const err = QC.lineError(sv);
    pour(0); const big2 = (k, t, s, f, cls) => B([pic(k), h("span", {}, t), h("small", {}, s), cls === "hasn" ? redDot("有卡片可以合成") : null], f, cls), sm = (k, t, f) => B([pic(k), h("span", {}, t)], f);
    return [cv, h("div", { cls: "hud" + (U() < 930 ? " tight" : ""), style: `--z:${Math.min(1, U() < 930 ? .9 : (U() - 602) / 364)}` }, questBtn(), achBtn(), h("button", { type: "button", cls: "sand", "aria-label": `選秀會累積次數：一般 ${sv.tk.g} 次，最多 ${QC.DAILY.gMax}；菁英 ${sv.tk.e} 次，最多 ${QC.DAILY.eMax}。點一下看多久存滿`, "aria-expanded": "false", onclick: hit(18, sandTip) }, hg.map(({ q, k }) => h("span", { cls: "hg" }, k, h("b", { cls: sv.tk[q[0]] >= q[2] ? "full" : "" }, h("em", {}, q[1] + " "), `${sv.tk[q[0]]}/${q[2]}`))))), h("div", { cls: "side" }, h("div", { cls: "bar" }, canvas(46, 46, k => { k.fillStyle = col(sv.team).main; k.beginPath(); k.arc(23, 23, 22, 0, 7); k.fill(); QB.logo(k, 23, 23, 1.6, kk(sv.team)); }), h("div", {}, h("strong", {}, sv.name), h("span", {}, `${lg.n}・${sv.pts} 分`))), h("div", { cls: "nw2" }, newsBtn(true), signBtn()), nagBox("註冊帳號，保存進度", giftText())), h("div", { cls: "low" }, day, h("button", { type: "button", cls: "swap", onclick: () => { use1(24); QM.snd("tap"); bgSet(bgNow[0] === "t" ? 0 : bgNow + 1 < QBG.LIST.length ? bgNow + 1 : "t" + sv.team); go("home", true); toast(bgNow[0] === "t" ? QC.TEAMS[sv.team].n + "主場" : QBG.LIST[bgNow].n); } }, "換背景"), h("button", { type: "button", cls: "swap", onclick: () => { use1(25); QM.snd("tap"); go("cast"); } }, "換球員")),
      h("div", { cls: "menu" }, big2("team", "隊伍管理", `球員卡 ${sv.cards.length} 張`, () => go("team"), canAuto() ? "hasn" : ""), big2("rank", "排行榜", "看頂尖玩家", () => go("rank")), big2("vs", "好友對戰", QC.palLeft(sv).g ? `跟朋友打送 ${QC.PALTK.g} 抽` : "跟朋友連線", hit(15, () => go("vs"))), big2("draft", "選秀會", "抽新球員", hit(16, () => go("draft"))), big2("play", "出戰", err ? "先補滿先發名單" : winTag("贏一場拿 ", QC.nextTk(sv, true)), hit(14, () => go("play")), "play"), h("div", { cls: "foot" }, sm("help", "玩法", hit(21, () => help())), B([canvas(30, 30, giftIcon), h("span", {}, "推薦")], hit(22, recMenu), "recb", { "aria-haspopup": "dialog", "aria-expanded": "false" }), B([canvas(30, 30, c => { c.scale(.75, .75); ART.gear(c, 40, 40); }), h("span", {}, "設定")], hit(23, gearMenu), "gear", { "aria-haspopup": "dialog", "aria-expanded": "false" })))];
  };
  // 七天簽到:今天還沒領的話,回到主畫面會自動跳一次
  let signAsk = -1;
  function signBtn() { const o = QC.signOf(sv, QT.now()); setTimeout(() => { const d = QC.dayKey(QT.now()); if (sv && screen === "home" && $("modal").hidden && !QM.live() && QC.suppOf(sv)) return suppBox(); if (sv && screen === "home" && $("modal").hidden && !QM.live() && QC.catOf(sv)) return catBox(); if (sv && screen === "home" && $("modal").hidden && !QM.live() && QC.urGiftOf(sv, QT.now())) return urGiftBox(); if (sv && screen === "home" && $("modal").hidden && !QM.live() && signAsk !== d && QC.signOf(sv, QT.now()).can) { signAsk = d; signBox(); } }, 700); return B([canvas(30, 30, c => ART.cal(c)), h("span", {}, "簽到")], hit(20, signBox), "news" + (o.can ? " dot" : ""), { "aria-label": o.can ? "簽到，今天還沒領" : "簽到" }); }
  // 體力制的補給:舊帳號回到主畫面自動跳出來,領兩位投手、一位捕手
  function suppBox() {
    const l = QC.suppOf(sv); if (!l) return; modal(h("div", { cls: "box urg sup", "aria-label": "球隊補給" }, h("h2", {}, "球隊補給送到了"), h("p", {}, "選手現在會累，送你 ", h("b", {}, "2 位投手"), "、", h("b", {}, "1 位捕手"), " 輪流上場。"), h("div", { cls: "ugs" }, l.map((p, i) => h("div", {}, cardEl({ p: p.i }, 118), h("span", {}, ["先發投手", "後援投手", "捕手"][i])))),
      h("div", { cls: "row" }, B("領取 3 位球員", () => { const n = QC.supply(sv); close(); if (!n) return; save(); QM.snd("good"); go("home", true); toast("補給領好了，在隊伍管理可以看到"); }, "go"))));
  }
  // 捕手改成專門位置的補償:既有帳號送菁英抽,捕手不到兩位的補滿
  function catBox() {
    const l = QC.catOf(sv); if (!l) return; modal(h("div", { cls: "box urg sup", "aria-label": "捕手改成專門的位置" }, h("h2", {}, "捕手改成專門的位置"), h("p", {}, "以前誰都能蹲捕，是我們設計錯誤，向你道歉。"), h("p", {}, "現在只有捕手能站，送你 ", h("b", {}, `菁英 ${QC.CGIFT} 抽`), "。"),
      l.length ? h("div", { cls: "ugs" }, l.map(p => h("div", {}, cardEl({ p: p.i }, 118), h("span", {}, "捕手")))) : null, l.length ? h("p", {}, `你的捕手不到兩位，再補你 ${l.length} 位。`) : null,
      h("div", { cls: "row" }, B(l.length ? "全部領取" : `領取 ${QC.CGIFT} 抽`, () => { const n = QC.catGift(sv); close(); if (!n) return; save(); QM.snd("good"); go("home", true); toast(`拿到菁英 ${QC.CGIFT} 抽` + (n.length ? `、${n.length} 位捕手` : "")); }, "go"))));
  }
  // 慶祝 UR 開放的禮物:回到主畫面自動跳出來,領完直接去選秀會
  function urGiftBox() {
    modal(h("div", { cls: "box urg", "aria-label": "慶祝傳奇卡正式啟用" }, h("h2", {}, "慶祝傳奇卡正式啟用"), h("div", { cls: "ugs" }, QC.urNow().map(u => cardEl({ p: u.i }, 118))), h("p", {}, "送你菁英池 ", h("b", {}, QC.URGIFT + " 抽"), "，把傳奇球員抽回家！"), h("div", { cls: "row" }, B(`領取 ${QC.URGIFT} 抽`, () => { const n = QC.urGift(sv, QT.now()); close(); if (!n) return; save(); QM.snd("good"); go("draft"); toast(`拿到菁英 ${n} 抽`); }, "go"))));
  }
  function signBox() {
    const o = QC.signOf(sv, QT.now()), cell = ([k, v], i) => h("div", { cls: "sg" + (k === "e" ? " e" : "") + (i < o.n ? " ok" : i === o.n && o.can ? " nx" : "") }, h("small", {}, `第 ${i + 1} 天`), h("b", {}, i < o.n ? "✓" : v + " 抽"), h("small", {}, i < o.n ? "已領取" : k === "e" ? "菁英" : "一般"));
    modal(h("div", { cls: "box sgb", "aria-label": "七天簽到" }, h("h2", {}, "七天簽到"), h("p", { cls: "note" }, "每天 09:00 換日。漏掉一天也不會歸零，下次接著領。"), h("div", { cls: "sgs" }, QC.SIGN.map(cell)), h("div", { cls: "row" }, o.can ? B("領取今天的 " + dyGift(...QC.SIGN[o.n]), () => { const g = QC.sign(sv, QT.now()); if (!g) return close(); save(); QM.snd("good"); close(); go("home", true); toast(`簽到成功，拿到${dyGift(...g)}`); }, "go") : [BK("關閉", close, "go"), h("span", { cls: "note" }, "今天已經領過了，明天再來")])));
  }
  // 公告:內容在 qball-news.js。看過的記在這台裝置;主畫面的按鈕有沒看過的公告時亮小紅點
  const NEWS = "qbNews", seen = () => { try { const v = JSON.parse(localStorage.getItem(NEWS)); return Array.isArray(v) ? v : []; } catch (_) { return []; } };
  const newsNow = () => QN.filter(q => !q.from || QT.now() >= q.from);     // from:時間到了才出現的公告
  function newsBtn(dot) {
    const e = B([canvas(30, 30, c => ART.horn(c)), h("span", {}, "公告")], dot ? hit(19, news) : news, "news");
    e.sync = () => { const s = seen(), on = dot && newsNow().some(q => !s.includes(q.id)); e.classList.toggle("dot", on); e.setAttribute("aria-label", on ? "公告，有還沒看過的公告" : "公告"); }; e.sync(); return e;
  }
  function news() {
    const s = seen();
    modal(h("div", { cls: "box nws", "aria-label": "公告" }, h("h2", {}, "公告"), h("div", { cls: "nl", tabindex: 0 }, newsNow().map(q => h("section", {}, h("h3", {}, !s.includes(q.id) && h("em", {}, "新"), h("span", {}, q.title), h("time", {}, q.date)), h("ul", {}, q.list.map(x => h("li", {}, x)))))), h("div", { cls: "row" }, B("知道了", close, "go"))));
    try { localStorage.setItem(NEWS, JSON.stringify(newsNow().map(q => q.id))); } catch (_) {}
    document.querySelectorAll(".news").forEach(e => e.sync && e.sync());
  }
  // 玩法:每項一句話,點開才有詳細說明,一次只開一項。數字都從 QC 拿,規則改了這裡會跟著變
  const HOW = () => { const B = QC.BATEN, E = QC.SPEN; return [
    ["比賽累積經驗升級", ["上場的球員都有經驗，最高 10 級。", "贏球和完成任務會拿到球隊經驗，可以分給任何球員。"]],
    ["三張同稀有度、同星數的卡可以升一星", ["最高五星，每顆星都會加能力。", "當材料的卡會消失，練過的經驗退回球隊經驗。", "不想被用掉的卡，記得先鎖定。"]],
    ["同隊球員越多，能力越高", [`每多一位同隊的隊友，能力 +${((QC.synergy(2) - 1) * 100).toFixed(1)}%。`, `11 人都同隊是 +${((QC.synergy(11) - 1) * 100).toFixed(0)}%。`]],
    ["投手和捕手是專門的位置", ["投手只能投球，捕手的位置只有捕手能站。", "捕手看重守備：守備好，盜壘抓得到，也少漏接。", "捕手累得比較快，記得多養一位。"]],
    ["打者上場會累，記得輪流", [`每場積分賽體力 -${B.on}，捕手 -${B.C}，指定打擊 -${B.DH}。`, `沒上場 +${B.off}，休假 +${B.rest}，每週四早上 9:00 全部回滿。`, "體力 69 以下，每 10 點打擊、跑速、守備少 5%，最多 20%。", "體力 30 以下，狀態一定是差。", "練習戰、週末賽、好友對戰不會累。"]],
    ["好友對戰和練習，可以排另一份陣容", ["「隊伍管理」上面切到「好友、練習」，排的陣容只用在好友對戰、練習戰和打擊練習，不影響積分賽。", "這份陣容不看體力，休假中的球員也能上場。", "還沒另外排過，就跟積分賽的陣容一樣。", "比賽中投手還是會越投越累。"]],
    ["先發投手投完要休息", [`休一場回到 ${E[2]}，兩場 ${E[1]}，三場全滿；沒休息只有 ${E[3]}。`, "養三位以上先發輪流最好，後援不受影響。", "先發沒恢復，開打前會建議換誰，按一下就換好。"]],
    ["投手在比賽中會越投越累", ["體力條剩一半，球速和控球開始掉；剩四分之一，球速大約少 10 公里，見底少 20 公里。", "體力低的投手大約第二局就累，高的能撐完三局。", "投球前隨時可以按「換投手」，從後援和板凳投手選一位，一場只能換一次。", "抗壓高的投手，壘上有人、三壞球或落後時更穩。"]],
    ["球速越快，打正飛得越遠", ["打得一樣正，球速每快 10 公里，大約遠 1.5%；慢的球近一點。", "快速球反應時間短，比較難打正。", "短打和全壘打大賽不受影響。"]],
    ["投球太快或太慢，可以自己調", ["跟電腦比賽或練習時按「暫停」，拖曳「投球速度」，從最慢到最快共五段。", "只改投手出手前等多久，球速和揮棒時機都不變。", "自己投球時，按「自動」才會照這個速度。", "好友對戰和搭檔積分賽不能調。"]],
    ["狀態不好，可以讓他休假", ["狀態有好、普、差，會影響全部能力，每天早上 9:00 更新。", `休假要休 ${QC.RESTG} 場積分賽，回來一定是「好」。`, `每個位置至少要留 ${QC.RESTMIN} 位球員，不夠就不能再休假；能守好幾個位置的人，每個位置都算。`, "急著用人可以「召回」，馬上能上場，但狀態不會變好。"]],
    ["用電腦玩，可以用鍵盤", ["按鍵都在鍵盤左邊，左手不用移動，右手用滑鼠或方向鍵瞄準。", "打擊：空白鍵巧打、F 強打、D 短打、S 盜壘、C 強迫取分。", "投球：空白鍵投球、1~6 選球種、F 自動、D 守備站位。", "戰術：Q、W、E 牽制一、二、三壘，A 外吊球，Z 故意四壞，X 換投手，R 挑戰判決。", "比賽中按 Esc 暫停，可以看全部按鍵。"]],
    ["指定對戰：挑戰玩家的戰隊", ["打積分賽、練習戰時，電腦會記下你的打擊、投球和戰術習慣。打滿 5 場，你的戰隊就成軍，別人可以來挑戰。", "「出戰 → 指定對戰」可以挑選對手，在排行榜點別人的名字也可以。「我的戰隊」可以看被挑戰的戰績、分享挑戰連結。", "指定對戰只算挑戰戰績，不影響積分和球員體力。", "每週一 09:00 結算：這週被挑戰 5 場以上的戰隊比勝率，第 1 名送菁英 5 抽，第 2～5 名送菁英 3 抽。", "為了公平：同一位挑戰者對同一支戰隊每天只算一場；要綁定 Google、這一季打滿 10 場積分賽，而且比賽要打完整場，才會算進排名。"]], ["強迫取分：三壘有人就能用", ["投球前按「強迫取分」，打者會擺短打，壘上的跑者全部一起跑。準心要對到球，沒碰到的話，三壘跑者幾乎會出局。", "投球時看到打者擺短打，可以把「守備站位」換成趨前防守。"]],
    ["守備站位：投球前可以換", ["按「守備站位」換下一種，電腦也會用。", "趨前防守：三壘有人、不到兩出局。傳本壘快，但滾地球容易穿過去。", "雙殺站位：一壘有人、不到兩出局。雙殺比較多，但兩側的洞變大。", "外野退後：擋強打者的長打，但前面容易掉安打，遇到力量小的打者會吃虧。"]],
    ["球種和位置，會影響打出去的球", ["伸卡球、指叉球和低球容易變滾地球，直球和高球容易變飛球。", "內角球比較難打得強勁。", "往下掉或往外跑的變化球，電腦比較容易追打，兩好球之後更明顯。", "同一種球，每球的球速會差 3 公里以內。"]],
    ["捕手和左投的優勢", ["守備好的捕手，邊邊角角的球比較常被判好球。不服可以用 ABS 挑戰。", "左投面對一壘，跑者比較難盜二壘，牽制也比較容易抓到人。"]],
    ["戶外球場有風和雨", ["比賽上方的箭頭是風向，往上是吹向外野，數字是每秒幾公尺。", "順風的高飛球飛得更遠，逆風比較近，側風會吹偏。", "下雨時守備失誤變多，投手控球也會差一點。", "大巨蛋、練習和連線比賽不受天氣影響。"]],
    ["故意四壞", ["故意四壞：按兩次，打者直接上一壘，不用投球。一壘空著、後面打者比較弱時好用。", "投球時遇到強打者或中心棒次（3～5 棒），打者資料下面會出現紅色提醒。"]],
    ["每天早上 9:00 換日", ["補充抽卡次數、更新每日任務和球員狀態。"]]]; };
  function help() {
    const l = HOW().map(([t, d]) => { const a = h("ul", { hidden: true }, d.map(x => h("li", {}, x))), b = h("button", { type: "button", "aria-expanded": "false", onclick: () => { QM.snd("tap"); const on = a.hidden; l.forEach(x => { x.a.hidden = true; x.b.setAttribute("aria-expanded", "false"); }); a.hidden = !on; b.setAttribute("aria-expanded", String(on)); if (on) { const e = b.parentNode, z = e.parentNode; z.scrollTop = Math.min(e.offsetTop, Math.max(z.scrollTop, e.offsetTop + e.offsetHeight - z.clientHeight)); } } }, h("span", {}, t), h("i", {})); return { a, b }; });
    modal(h("div", { cls: "box how", "aria-label": "怎麼玩" }, h("h2", {}, "怎麼玩"), h("div", { cls: "hl", tabindex: 0 }, l.map(x => h("section", {}, x.b, x.a))), h("div", { cls: "row" }, B("知道了", close, "go"))));
  }
  // 音樂、音效的大小:拉桿調整,點左邊的圖示直接開關
  function volRow(k) {
    const n = k === "m" ? "音樂" : "音效", cv = canvas(34, 34, () => {}), num = h("b", {}), bar = h("input", { type: "range", min: 0, max: 100, step: 5, "aria-label": n + "大小", oninput: () => { QS.set(k, bar.value); sync(); }, onchange: () => { if (k === "s") QM.snd("good"); } });
    const ic = h("button", { type: "button", onclick: () => { QS.toggle(k); sync(); QM.snd("tap"); } }, cv);
    function sync() { const v = QS.get(k), c = cv.getContext("2d"); bar.value = v; bar.style.setProperty("--v", v + "%"); bar.setAttribute("aria-valuetext", v ? v + "%" : "關"); num.textContent = v || "關"; ic.setAttribute("aria-label", v ? "關閉" + n : "打開" + n); c.save(); c.clearRect(0, 0, 40, 40); c.scale(.85, .85); c.beginPath(); c.arc(20, 20, 20, 0, 7); c.clip(); ART[k === "m" ? "mus" : "snd"](c, 40, 40); c.restore(); }
    sync(); const e = h("div", { cls: "vol" }, ic, h("span", {}, n), bar, num); e.lock = on => { bar.disabled = ic.disabled = on; e.classList.toggle("off", on); }; return e;
  }
  // 靜音開關放在兩條音量上面;打開後音量變灰、不能動,原本的大小會留著
  function volBox() {
    const rows = [volRow("m"), volRow("s")], cv = canvas(34, 34, () => {}), sw = h("button", { type: "button", role: "switch", cls: "mute", onclick: () => { QS.mute(!QS.muted()); sync(); QM.snd("good"); } }, cv, h("span", {}, "靜音"), h("i", {}));
    function sync() { const on = QS.muted(), c = cv.getContext("2d"); sw.setAttribute("aria-checked", String(on)); rows.forEach(e => e.lock(on)); c.save(); c.clearRect(0, 0, 40, 40); c.scale(.85, .85); c.beginPath(); c.arc(20, 20, 20, 0, 7); c.clip(); ART.mute(c, 40, 40); c.restore(); }
    sync(); return [sw, ...rows];
  }
  // 投球速度:暫停時才能調,五段拉桿。只改投手出手前等多久
  function paceRow() {
    const N = QM.PACES, l = N.map(t => h("span", {}, t)), bar = h("input", { type: "range", min: 0, max: N.length - 1, step: 1, "aria-label": "投球速度", oninput: () => { const v = QM.pace(); if (QM.pace(bar.value) !== v) QM.snd("tap"); sync(); } });
    function sync() { const v = QM.pace(); bar.value = v; bar.style.setProperty("--v", v / (N.length - 1) * 100 + "%"); bar.setAttribute("aria-valuetext", N[v]); l.forEach((e, i) => e.classList.toggle("on", i === v)); }
    sync(); return h("div", { cls: "vol pace" }, h("span", {}, "投球速度"), h("div", {}, bar, h("div", { cls: "pcl", "aria-hidden": "true" }, l)));
  }
  // 點沙漏:告訴玩家抽卡次數還要多久存滿,再點一次或點別的地方就收起來
  function sandTip() {
    const old = document.querySelector(".stip"), g = document.querySelector(".home .sand"); QM.snd("tap"); if (old) return old.shut(); if (!g) return;
    const row = (k, n) => { const e = h("p", {}); e.sync = () => { const t = QC.fullAt(sv, k, QT.now()); e.replaceChildren(h("b", {}, n), ...(t ? ["再等", h("strong", {}, hm(t)), "存滿 " + QC.DAILY[k + "Max"] + " 次"] : ["已經存滿，快去抽卡"])); }; return e; }, rs = [row("g", "一般"), row("e", "菁英")], nx = h("small", {});
    const sync = () => { rs.forEach(e => e.sync()); nx.textContent = `每天 09:00 補充：一般 +${QC.DAILY.g}、菁英 +${QC.DAILY.e}`; }, m = h("div", { cls: "stip", role: "status" }, rs, nx); sync();
    const id = setInterval(() => m.isConnected ? sync() : m.shut(), 1000), out = e => { if (!m.contains(e.target) && !g.contains(e.target)) m.shut(); }, esc = e => { if (e.key === "Escape") m.shut(); };
    m.shut = () => { clearInterval(id); m.remove(); g.setAttribute("aria-expanded", "false"); removeEventListener("pointerdown", out, true); removeEventListener("keydown", esc); }; addEventListener("pointerdown", out, true); addEventListener("keydown", esc); g.setAttribute("aria-expanded", "true"); $("screen").append(m);
  }
  const giftIcon = c => { c.beginPath(); c.roundRect(5, 14, 20, 12, 2); ink(c, "#e0503f", 2.2); c.beginPath(); c.roundRect(3, 9, 24, 6, 2); ink(c, "#f0705c", 2.2); c.beginPath(); c.rect(13, 9, 4, 17); c.fillStyle = "#ffd84d"; c.fill(); c.beginPath(); c.ellipse(10.5, 6, 4, 2.6, .5, 0, 7); ink(c, "#ffd84d", 2); c.beginPath(); c.ellipse(19.5, 6, 4, 2.6, -.5, 0, 7); ink(c, "#ffd84d", 2); };
  // 推薦要先用 Google 註冊;訪客點開只會看到註冊提示。
  // 推薦:往上展開自己的推薦連結,可以複製或叫出手機的分享。openExternalBrowser 讓 LINE 用外部瀏覽器打開,LINE 裡面不能登入 Google
  // 分享到 Threads:打開發文頁,文字和推薦連結先填好。Threads 不會回報有沒有發出去,所以分享本身不送獎,朋友註冊後照推薦的規則送
  const thText = () => `一起來玩職棒背號王！⚾\n\n🎁 透過這個連結註冊，就送菁英抽 ${QC.REGTK + QC.REFTK} 次！\n（Google 註冊禮 ${QC.REGTK} 次＋推薦禮 ${QC.REFTK} 次）\n\n免費、不用下載，打開就能玩 👇`;
  const thUrl = u => "https://www.threads.com/intent/post?text=" + encodeURIComponent(thText()) + "&url=" + encodeURIComponent(u);
  function recMenu() {
    const old = document.querySelector(".rec"), g = document.querySelector(".foot .recb"); if (old) return old.shut(); if (!g) return; collect();
    const url = () => { const x = gUser() && fbx(); return x ? REFURL + "?r=" + x.uid + "&openExternalBrowser=1" : ""; }, box = h("input", { type: "text", readonly: "", "aria-label": "推薦連結", onfocus: () => box.select() });
    const copy = async () => { try { await navigator.clipboard.writeText(url()); toast("已複製推薦連結"); } catch (_) { box.focus(); box.select(); let ok = false; try { ok = document.execCommand("copy"); } catch (_) {} toast(ok ? "已複製推薦連結" : "沒有複製成功，請長按連結選取"); } };
    const cp = B("複製", copy), sh = B("分享", async () => { if (!navigator.share) return copy(); try { await navigator.share({ title: "職棒背號王", text: `一起來玩職棒背號王！用這個連結進來，完成 Google 註冊，我們都會得到 ${QC.REFTK} 個菁英池抽獎。`, url: url() }); } catch (e) { if (e && e.name !== "AbortError") copy(); } }, "go");
    const th = B(["分享到 Threads", h("small", {}, "文字和你的連結都會先填好")], () => { use1(27); open(thUrl(url()), "_blank", "noopener"); }, "thr");
    const m = guest() ? h("div", { cls: "rec", role: "dialog", "aria-label": "推薦給朋友" }, h("strong", {}, "註冊後才能推薦朋友"), h("p", {}, "先用 Google 註冊，就會有自己的推薦連結。朋友用連結進來註冊，", h("b", {}, `你和朋友都會得到 ${QC.REFTK} 個菁英池抽獎`), "。"), h("div", { cls: "row" }, B([glogo(), h("span", {}, "用 Google 註冊", h("small", {}, giftText()))], () => { m.shut(); signUp(); }, "reg")))
      : h("div", { cls: "rec", role: "dialog", "aria-label": "推薦給朋友" }, h("strong", {}, "推薦給朋友"), h("p", {}, "朋友用這個連結進來，完成 Google 註冊，", h("b", {}, `你和朋友都會得到 ${QC.REFTK} 個菁英池抽獎`), "。"), box, h("div", { cls: "row" }, cp, sh), h("div", { cls: "row" }, th));
    const sync = () => { const u = url(); if (box.value !== u) box.value = u; box.placeholder = "連上網路後才會顯示"; cp.disabled = sh.disabled = th.disabled = !u; }, id = setInterval(() => m.isConnected ? sync() : m.shut(), 500); sync();
    const out = e => { if (!m.contains(e.target) && !g.contains(e.target)) m.shut(); }, esc = e => { if (e.key === "Escape") { m.shut(); g.focus(); } };
    m.shut = () => { clearInterval(id); m.remove(); g.setAttribute("aria-expanded", "false"); removeEventListener("pointerdown", out, true); removeEventListener("keydown", esc); }; addEventListener("pointerdown", out, true); addEventListener("keydown", esc); g.setAttribute("aria-expanded", "true"); $("screen").append(m); (m.querySelector(".reg") || sh).focus({ preventScroll: true });
  }
  // 主畫面右下角的齒輪:點了往上展開,點別的地方或按 Esc 就收起來
  function gearMenu() {
    const old = document.querySelector(".gm"), g = document.querySelector(".foot .gear"); if (old) return old.shut(); if (!g) return;
    const u = A && A.state().user, on = u && u.google;
    const it = (k, t, s, f, cls) => h(typeof f === "string" ? "a" : "button", { ...(typeof f === "string" ? { href: f } : { type: "button", onclick: f }), cls: cls || "" }, canvas(34, 34, c => { c.save(); c.scale(.85, .85); c.beginPath(); c.arc(20, 20, 20, 0, 7); c.clip(); ART[k](c, 40, 40); c.restore(); }), h("span", {}, t), s);
    const m = h("div", { cls: "gm", role: "dialog", "aria-label": "設定" },
      volBox(),
      it("acct", "帳號", h("small", {}, on ? u.name : "還沒註冊"), () => { QM.snd("tap"); m.shut(); acct(); }, guest() ? "dot" : ""),
      (() => { const n = h("small", {}, PARKN[parkGet().m]); return it("park", "球場", n, () => { QM.snd("tap"); const p = parkGet(); p.m = (p.m + 1) % 3; parkPut(p); n.textContent = PARKN[p.m]; }); })(),
      it("say", "建議", h("small", {}, "回報給作者"), () => { QM.snd("tap"); m.shut(); feedback(); }),
      it("site", "作者網站", "", "./"));
    const out = e => { if (!m.contains(e.target) && !g.contains(e.target)) m.shut(); }, esc = e => { if (e.key === "Escape") { m.shut(); g.focus(); } };
    m.shut = () => { m.remove(); g.setAttribute("aria-expanded", "false"); removeEventListener("pointerdown", out, true); removeEventListener("keydown", esc); }; addEventListener("pointerdown", out, true); addEventListener("keydown", esc);
    g.setAttribute("aria-expanded", "true"); $("screen").append(m); m.firstChild.focus({ preventScroll: true });
  }
  // 建議:和網站的「意見回饋」寄到同一個信箱,但留在遊戲裡填。沒送出就關掉的話,內容先留著
  const FB_KEY = "128e9bcf-e037-42e3-b6e0-843f672eef92"; let draft = { type: "鼓勵", text: "", email: null };
  const FBK = [["鼓勵", "鼓勵", "想對作者說什麼？"], ["功能建議", "建議", "想要什麼新功能？"], ["問題回報", "問題", "哪裡怪怪的？在什麼畫面發生的？"], ["其他", "其他", "想說什麼都可以"]];   // [寄出的類型, 按鈕, 內容格的提示]
  function feedback() {
    const r = A && A.raw(), u = r && r.user, mine = u && !u.isAnonymous ? u.email || ((u.providerData || []).find(p => p.email) || {}).email || "" : ""; if (draft.email == null && mine) draft.email = mine;
    const msg = h("p", { cls: "fb-msg", role: "status" }), n = h("small", {}), cnt = () => { n.textContent = ta.value.length + " / 2000"; };
    const ta = h("textarea", { maxlength: 2000, "aria-label": "內容", oninput: () => { draft.text = ta.value; cnt(); } }), em = h("input", { type: "email", autocomplete: "email", "aria-label": "Email", placeholder: "Email", oninput: () => { draft.email = em.value; } }); ta.value = draft.text; em.value = draft.email || ""; cnt();
    const kinds = FBK.map(([v, t]) => { const b = B(t, () => { draft.type = v; pick(); }, "kind"); b.v = v; return b; }), pick = () => { kinds.forEach(b => b.setAttribute("aria-pressed", String(b.v === draft.type))); ta.placeholder = FBK.find(k => k[0] === draft.type)[2]; }; pick();
    const nm = h("input", { type: "text", readonly: "", value: sv.name, "aria-label": "玩家名稱，不能修改", tabindex: -1, cls: "fb-n" });
    const send = B("送出", async () => {
      const text = ta.value.trim(), email = em.value.trim(), bad = t => { msg.textContent = t; }; const least = draft.type === "鼓勵" ? 2 : 5; if (text.length < least) return bad(`請至少寫 ${least} 個字`); if (email && !em.checkValidity()) return bad("Email 格式好像不對");
      send.disabled = true; send.textContent = "送出中…"; bad("");
      try {
        const body = { access_key: FB_KEY, subject: "[PAMAN 小工具] " + draft.type + " - 職棒背號王", from_name: "PAMAN 小工具 意見回饋", "類型": draft.type, "相關頁面": "職棒背號王", "玩家名稱": sv.name, "內容": text, "裝置": navigator.userAgent, "來源": "qball.html" }; if (email) { body.email = email; body.replyto = email; }
        const q = await fetch("https://api.web3forms.com/submit", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) }), j = await q.json().catch(() => ({})); if (!q.ok || j.success === false) throw 0;
        draft = { type: "鼓勵", text: "", email: draft.email }; if (box.isConnected) say("收到了，謝謝！", email ? "已經寄給作者，需要的話會回覆到你的 Email。" : "已經寄給作者了。"); else toast("已送出，謝謝！");
      } catch (_) { bad("沒有送出去，請檢查網路後再試一次。內容還在，不用重寫。"); send.disabled = false; send.textContent = "送出"; }
    }, "go");
    const box = modal(h("div", { cls: "box fb" }, h("div", { cls: "fb-h" }, h("h2", {}, "建議與回報"), ...kinds), ta, h("div", { cls: "fb-e" }, h("label", {}, h("span", {}, "名稱"), nm), h("label", { cls: "em" }, h("span", {}, "Email"), em), n), msg, h("div", { cls: "row" }, BK("關閉", close), send)));
  }
  function acct() {
    const s = A ? A.state() : { user: null }, g = s.user && s.user.google, x = fbx(), wait = h("span", { cls: "note" }), chg = B("改名", renameBox, "sm");
    const row = (k, v, ...e) => h("div", { cls: "ac" }, h("span", {}, k), v, ...e), sync = () => { const t = QC.renameAt(sv, QT.now()), w = t > QT.now(); chg.disabled = w; wait.textContent = w ? left(Math.min(t, QT.now() + 86399e3)) + " 後可再改" : ""; };
    const box = say("帳號", [row("玩家名稱", h("strong", {}, sv.name), wait, chg),
      row("帳號 ID", h("code", {}, x ? x.uid : "連上網路後才會顯示"), x && B("複製", async () => { try { await navigator.clipboard.writeText(x.uid); toast("已複製帳號 ID"); } catch (_) { toast("沒有複製成功，請長按 ID 選取"); } }, "sm")),
      row("登入", h("strong", {}, g ? "Google:" + s.user.name : "訪客")),
      h("p", { cls: "note" }, (g ? "" : "現在的進度只跟著這台裝置。用 Google 註冊後，換手機也能接著玩。") + (cloudReady ? "雲端存檔已連上。" : "雲端存檔目前連不上，進度先存在這台裝置。"))], [BK("關閉", close, "go"), !g && A && B([glogo(), h("span", {}, "用 Google 註冊或登入")], () => signUp(), "login"), g && B("刪除遊戲內容", wipe, "del"), B("登出", logout)]);
    box.style.width = "620px"; sync(); const id = setInterval(() => box.isConnected && sv ? sync() : clearInterval(id), 500);
  }
  function renameBox() {
    const nm = h("input", { maxlength: 8, value: sv.name, "aria-label": "新的玩家名稱", autocomplete: "off", enterkeyhint: "done", oninput: () => sync() }), msg = h("p", { cls: "fb-msg", role: "status" });
    const ok = B("確定改名", () => { if (!QC.rename(sv, nm.value, QT.now())) { msg.textContent = "現在還不能改，請稍後再試"; return; } save(); if (screen === "home" && !QM.live()) go("home", true); toast("改名完成：" + sv.name); acct(); }, "go"), sync = () => { const n = QC.cleanName(nm.value); ok.disabled = !n || n === sv.name; msg.textContent = n ? "" : "請輸入名稱"; };
    say("修改玩家名稱", [h("form", { onsubmit: e => { e.preventDefault(); nm.blur(); } }, h("div", { cls: "nm" }, nm)), h("p", {}, "最多 8 個字。改完要等 24 小時才能再改。"), h("p", { cls: "note" }, "積分、球員卡和排行榜都記在帳號 ID 上，改名不會影響。"), msg], [BK("取消", acct), ok]).style.width = "560px"; sync(); nm.focus({ preventScroll: true }); nm.select();
  }
  function seasonBox(r) { modal(h("div", { cls: "box", style: "width:600px" }, h("h2", {}, QC.seasonName(r.season) + " 賽季結算"), h("p", {}, `${QC.LEAGUE[r.league].n}，${r.pts} 分，${r.w} 勝 ${r.l} 敗 ${r.d} 和`), h("p", {}, `獎勵：一般池 ${r.g} 次` + (r.cards.length ? `，${r.cards.length} 張球員卡` : "")), h("div", { style: "display:flex;gap:12px;margin-top:10px" }, r.cards.map(c => cardEl(c, 110))), h("div", { cls: "row" }, B("開始新賽季", () => { close(); go("home"); }, "go")))); }

  // ---------- 隊伍管理 ----------
  const SPOT = { CF: [50, 11], LF: [15, 20], RF: [85, 20], SS: [34, 39], "2B": [66, 39], "3B": [13, 55], "1B": [87, 55], SP: [50, 57], C: [50, 87], DH: [13, 88], RP: [87, 88] };
  const SHORT = { ...QC.POSN, SP: "先發", RP: "後援", DH: "指定" };
  function sorted(l) { return l.sort((a, b) => P(b).r - P(a).r || QC.power(b) - QC.power(a) || a.p - b.p || QC.starOf(b) - QC.starOf(a) || QC.lvOf(b) - QC.lvOf(a)); }
  function pager(list, per, draw) { st.pg = Math.min(st.pg || 0, Math.max(0, Math.ceil(list.length / per) - 1)); const n = Math.ceil(list.length / per), re = d => { st.pg += d; go(screen, true); }; return { items: list.slice(st.pg * per, st.pg * per + per).map(draw), nav: n > 1 ? [B("‹", () => re(-1), "sm", { disabled: !st.pg, "aria-label": "上一頁" }), h("span", {}, `${st.pg + 1} / ${n}`), B("›", () => re(1), "sm", { disabled: st.pg >= n - 1, "aria-label": "下一頁" })] : [] }; }
  SC.team = () => {
    st.tab = st.tab || "edit"; const two = k => k === "edit" || k === "bat", tab = (k, t) => B(t, () => { st = { tab: k, fr: two(k) ? st.fr : 0 }; go("team", true); }, "sm" + (st.tab === k ? " on" : ""), { "aria-pressed": String(st.tab === k) });
    const which = (v, t) => B(t, () => { st = { tab: st.tab, fr: v }; go("team", true); }, "sm chip" + ((st.fr || 0) === v ? " on" : ""), { "aria-pressed": String((st.fr || 0) === v) });
    return [topbar("隊伍管理", two(st.tab) ? h("div", { cls: "which", role: "group", "aria-label": "要排哪一份陣容" }, which(0, "積分賽"), which(1, "好友、練習")) : h("span", { cls: "tk" }, "球隊經驗", h("b", {}, sv.xp)), tab("edit", "守備陣容"), tab("bat", "打擊順序"), tab("lv", "升級"), tab("mix", ["合成", canAuto() ? redDot("有卡片可以合成") : null]), tab("rest", "休假")), h("div", { cls: "body" }, { edit, bat: batting, lv: grow, mix, rest }[st.tab]())];
  };
  // ---------- 編隊:左邊場上陣容、右邊球員清單 ----------
  // 換人的方法:1. 把球員拖到位置上(場上兩個位置也能互拖) 2. 點位置再點球員(先後都可以),比較完按「換上」
  // 有兩份陣容:積分賽的(sv.line、sv.bat),和好友對戰、練習的(sv.frl)。st.fr 表示正在排後面這份,tm() 是正在排的那一份
  let palC = null; const tm = () => { if (!st.fr) return sv; if (!palC || palC.s !== sv || palC.n !== sv.rev) palC = { s: sv, n: sv.rev, t: QC.palTeam(sv) }; return palC.t; };
  const lineSave = (l, b) => { if (st.fr) sv.frl = { line: { ...l }, bat: b.slice() }; else { sv.line = l; sv.bat = b; } save(); }, palEdit = () => { leaveNet(); close(); go("team"); st.fr = 1; go("team", true); };
  const isPit = k => k === "SP" || k === "RP", slotOf = id => QC.SLOTS.find(k => tm().line[k] === id), cardOf = id => tm().cards.find(c => c.id === id), sign = d => (d > 0 ? "▲" : d < 0 ? "▼" : "") + (d ? Math.abs(d) : "±0"), tone = d => d > 0 ? "up" : d < 0 ? "dn" : "eq";
  const gain = (slot, id) => { const z = tm(), t = { cards: z.cards, line: { ...z.line }, bat: z.bat.slice() }; return QC.setSlot(t, slot, id) ? QC.lineScore(t) - QC.lineScore(z) : null; };   // 換上去之後,全隊戰力差多少
  function change(f, msg) { const t = tm(), old = JSON.stringify([t.line, t.bat]), v = QC.lineScore(t); if (f(t) === false) return false; st.undo = [...(st.undo || []).slice(-19), old]; lineSave(t.line, t.bat); const d = QC.lineScore(tm()) - v; QM.snd("card"); toast(msg + (d ? `，戰力 ${d > 0 ? "+" : "-"}${Math.abs(d)}` : "")); return true; }
  function undo() { const o = (st.undo || []).pop(); if (!o) return; const [l, b] = JSON.parse(o); Object.keys(l).forEach(k => { const c = cardOf(l[k]); if (!c || c.r) delete l[k]; }); lineSave(l, b); QM.snd("tap"); toast("已復原上一步"); }
  const stageXY = e => { const p = new DOMMatrix(getComputedStyle($("stage")).transform).inverse().transformPoint(new DOMPoint(e.clientX, e.clientY)); return [p.x, p.y]; }; QM.xy = stageXY;
  // 彈出視窗的上下滑動。直拿手機時舞台轉了 90 度,瀏覽器內建的捲動還是照手機原本的方向,所以自己換算成舞台的方向來捲
  (() => {
    const st = $("stage"); let q = null, coast = 0, blocked = false;
    const find = n => { for (; n && n !== st; n = n.parentElement) { if (n.classList.contains("bench")) return null; if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return n; } return null; };
    st.addEventListener("click", e => { if (blocked) { e.stopPropagation(); e.preventDefault(); blocked = false; } }, true);
    st.addEventListener("touchmove", e => { if (e.cancelable && !e.target.closest("input,textarea")) e.preventDefault(); }, { passive: false });
    st.addEventListener("pointerdown", e => { blocked = false; cancelAnimationFrame(coast); if (q || e.pointerType === "mouse" || e.target.closest('input[type="range"]')) return; const el = find(e.target); if (!el) return; const [x, y] = stageXY(e); q = { id: e.pointerId, el, x, y, top: el.scrollTop, ly: y, lt: e.timeStamp, v: 0 }; }, true);
    addEventListener("pointermove", e => {
      if (!q || e.pointerId !== q.id) return; const [a, b] = stageXY(e), dx = a - q.x, dy = b - q.y; if (!q.mode && Math.hypot(dx, dy) > 9) q.mode = Math.abs(dy) > Math.abs(dx) * .8 ? "scroll" : "none";
      if (q.mode === "scroll") { q.el.scrollTop = q.top - dy; q.v = q.v * .6 + (q.ly - b) / Math.max(1, e.timeStamp - q.lt) * .4; } q.ly = b; q.lt = e.timeStamp;
    });
    const end = e => { if (!q || e.pointerId !== q.id) return; const z = q; q = null; if (z.mode !== "scroll") return; blocked = true; setTimeout(() => { blocked = false; }, 60); if (e.timeStamp - z.lt > 80) return; let v = z.v * 16; const n = () => { if (Math.abs(v) < .4 || !z.el.isConnected) return; z.el.scrollTop += v; v *= .95; coast = requestAnimationFrame(n); }; n(); };
    addEventListener("pointerup", end); addEventListener("pointercancel", end);
  })();
  // 拖曳:root 裡有 data-d 的東西可以拖,放到有 data-d 的東西上。scr 是可以上下滑的清單:手指上下移是滑動,往旁邊移或按住不放才是拖
  function drags(root, scr, o) {
    let q = null, blocked = false, coast = 0;
    root.addEventListener("click", e => { if (blocked) { e.stopPropagation(); e.preventDefault(); blocked = false; } }, true);
    root.addEventListener("dragstart", e => e.preventDefault());
    root.addEventListener("pointerdown", e => {
      blocked = false; cancelAnimationFrame(coast); if (q || e.button) return; const el = e.target.closest("[data-d]"), inS = scr && scr.contains(e.target); if (!el && !inS) return; const touch = e.pointerType !== "mouse", [x, y] = stageXY(e); q = { id: e.pointerId, el, x, y, inS, touch, top: inS ? scr.scrollTop : 0, v: 0, ly: y, lt: e.timeStamp };
      const lift = () => { if (!q || !q.el || !o.can(q.el.dataset.d)) return false; q.mode = "drag"; clearTimeout(q.hold); const w = o.ghost(q.el.dataset.d); q.g = h("div", { cls: "ghost" }, w); $("stage").append(q.g); place(q.lx == null ? q.x : q.lx, q.ly); o.start(q.el.dataset.d); return true; };
      const place = (a, b) => { q.g.style.transform = `translate(${a}px,${b}px) translate(-50%,-62%)`; }, over = ev => { const z = document.elementFromPoint(ev.clientX, ev.clientY), t = z && z.closest("[data-d]"); return t && root.contains(t) ? t : null; };
      const move = ev => {
        if (ev.pointerId !== q.id) return; const [a, b] = stageXY(ev), dx = a - q.x, dy = b - q.y; q.lx = a;
        if (!q.mode && Math.hypot(dx, dy) > (touch ? 9 : 6)) { clearTimeout(q.hold); if (inS && touch && Math.abs(dy) > Math.abs(dx) * .8) q.mode = "scroll"; else { q.ly = b; if (!lift()) q.mode = inS && touch ? "scroll" : "none"; } }
        if (q.mode === "scroll") { scr.scrollTop = q.top - dy; const dt = Math.max(1, ev.timeStamp - q.lt); q.v = q.v * .6 + (q.ly - b) / dt * .4; q.lt = ev.timeStamp; }
        q.ly = b; if (q.mode === "drag") { place(a, b); const t = over(ev); if (t !== q.t) { if (q.t) q.t.classList.remove("over"); q.t = t && t !== q.el && o.ok(q.el.dataset.d, t.dataset.d) ? t : null; if (q.t) q.t.classList.add("over"); } }
      };
      const end = ev => {
        if (ev.pointerId !== q.id) return; removeEventListener("pointermove", move); removeEventListener("pointerup", end); removeEventListener("pointercancel", end); clearTimeout(q.hold); const z = q; q = null; blocked = !!z.mode; setTimeout(() => { blocked = false; }, 60); if (z.g) z.g.remove(); if (z.t) z.t.classList.remove("over");
        if (z.mode === "drag") { o.end(); if (z.t && ev.type === "pointerup") o.drop(z.el.dataset.d, z.t.dataset.d); }
        if (z.mode === "scroll" && ev.timeStamp - z.lt < 80) { let v = z.v * 16, n = () => { if (Math.abs(v) < .4 || !scr.isConnected) return; scr.scrollTop += v; v *= .95; coast = requestAnimationFrame(n); }; n(); }
      };
      if (touch && el) q.hold = setTimeout(() => { if (q && !q.mode) lift(); }, 280); addEventListener("pointermove", move); addEventListener("pointerup", end); addEventListener("pointercancel", end);
    });
  }
  // 位置上的小卡:底色是等級
  const slotArt = (cd, k) => canvas(78, 60, c => { const p = P(cd), f = FR[p.r]; c.beginPath(); c.roundRect(2, 2, 74, 62, [12, 12, 0, 0]); c.fillStyle = f[1]; c.fill(); c.strokeStyle = f[0]; c.lineWidth = 4; c.stroke(); c.save(); c.clip(); QB.face(c, 39, 37, .72, { ...p.look, team: kk(p.t), hat: k === "C" ? "catcher" : "cap" }); c.restore(); });
  const SN = { ...QC.STATN, con: "技巧", fld: "守備" };                 // 窄的地方用的短名字
  const chips = (cd, vs) => { const o = QC.stats(cd), z = vs && QC.stats(vs), ks = [...(P(cd).pos === "P" ? QC.KEYS.pit : QC.KEYS.bat), "men"]; return h("div", { cls: "chips" }, ks.map(k => { const d = z ? Math.round(o[k]) - Math.round(z[k]) : null; return h("div", {}, h("span", {}, SN[k]), h("b", {}, Math.round(o[k])), d == null ? null : h("i", { cls: tone(d) }, sign(d))); })); };
  const undoBtn = re => { const b = B("復原", () => { undo(); re(); }, "sm"); b.disabled = !(st.undo && st.undo.length); return b; };

  function edit() {
    const FW = 438, cols = Math.max(3, Math.floor((U() - 32 - FW - 14 + 8) / 112)), CW = 104, CH = 146, ROW = CH + 8, els = {}, slots = {}; let order = [], dragging = null;
    const dia = h("div", { cls: "dia" }, canvas(430, 446, c => { c.fillStyle = "#7cc254"; c.fillRect(0, 0, 430, 446); c.fillStyle = "#dd9b62"; c.beginPath(); c.moveTo(215, 440); c.lineTo(10, 235); c.quadraticCurveTo(215, 60, 420, 235); c.fill(); c.fillStyle = "#8ccd63"; c.beginPath(); c.moveTo(215, 376); c.lineTo(94, 255); c.lineTo(215, 150); c.lineTo(336, 255); c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 190); c.lineTo(215, 405); c.lineTo(430, 190); c.stroke(); }));
    const pow = h("div", { cls: "tpow" }), syn = h("div", { cls: "tsyn" }), head = h("div", { cls: "row lhead" }), list = h("div", { cls: "bench", tabindex: "-1" }), pan = h("div", { cls: "epan" }); dia.append(pow, syn);
    QC.SLOTS.forEach(k => { const b = slots[k] = h("button", { type: "button", "data-d": "s:" + k, style: `left:${SPOT[k][0]}%;top:${SPOT[k][1]}%`, onclick: () => { QM.snd("tap"); if (st.pick && cardOf(st.pick) && !QC.canPlay(P(cardOf(st.pick)), k)) st.pick = null; st.slot = st.slot === k && !st.pick ? null : k; sync(true); } }); dia.append(b); });
    const paint = () => { const a = list.scrollTop - 160, z = list.scrollTop + 480; order.forEach((c, i) => { const y = Math.floor(i / cols) * ROW, e = els[c.id]; if (y + CH > a && y < z && !e.done) { e.done = 1; e.prepend(canvas(CW, CH, x => paintCard(x, c, CW))); } }); }; list.addEventListener("scroll", () => { st.top = list.scrollTop; paint(); });
    const put = (slot, id) => { const c = cardOf(id), old = cardOf(tm().line[slot]), from = slotOf(id); if (!c) return; if (c.r) return toast(resting(c)); if (from === slot) return; if (slot === "C" && !QC.canPlay(P(c), slot)) return toast("捕手的位置只有捕手能站"); if (change(() => QC.setSlot(tm(), slot, id), from ? `${P(c).tag} 換到${SHORT[slot]}` : `${P(c).tag} 上場，守${SHORT[slot]}`.replace("守先發", "擔任先發").replace("守後援", "擔任後援").replace("守指定", "擔任指定打擊"))) { st.slot = st.pick = null; sync(true); const e = slots[slot]; e.classList.remove("pop"); void e.offsetWidth; e.classList.add("pop"); } };
    function sync(top) {
      const L = QC.lineCards(tm()), slot = st.slot, pk = st.pick && cardOf(st.pick), cnt = QC.TEAMS.map((_, i) => QC.mates(L, i)), best = cnt.indexOf(Math.max(...cnt)), act = dragging || (pk && !slot ? pk : null);
      pow.replaceChildren(h("span", {}, "戰力"), h("b", {}, QC.lineScore(tm()))); syn.replaceChildren(h("span", {}, `${QC.TEAMS[best].s} ${cnt[best]} 人`), h("b", {}, `+${((QC.synergy(cnt[best]) - 1) * 100).toFixed(1)}%`));
      QC.SLOTS.forEach((k, i) => { const cd = L[i], off = cd && !isPit(k) && QC.posFit(P(cd), k) < 1, b = slots[k], can = act && QC.canPlay(P(act), k); b.className = "slot" + (slot === k ? " on" : "") + (cd ? "" : " none") + (off ? " off" : "") + (act ? can ? isPit(k) || QC.posFit(P(act), k) === 1 ? " fit" : " meh" : " no" : ""); b.setAttribute("aria-pressed", String(slot === k)); b.setAttribute("aria-label", SHORT[k] + (cd ? " " + P(cd).tag + " 狀態" + QC.COND[QC.condOf(cd)].n + " 體力 " + enOf(cd) + " 能力 " + QC.powNow(cd) + (off ? " 不擅長" : "") : " 還沒有人")); const key = cd ? [cd.p, cd.l, cd.s, cd.c, enOf(cd)].join() : "-"; if (b.key !== key) { b.key = key; b.replaceChildren(...(cd ? [slotArt(cd, k), condEl(cd), k === "RP" || st.fr ? null : enBar(cd)].filter(Boolean) : [h("div", { cls: "plus" }, "+")]), h("b", {})); } b.lastChild.replaceChildren(SHORT[k] + " ", cd ? h("em", {}, off ? "不擅長" : QC.powNow(cd)) : h("em", {}, "空")); });
      // 清單
      const kind = st.kd || "all", by = st.by || "pw", l = tm().cards.filter(c => slot ? QC.canPlay(P(c), slot) : KIND[kind][1](P(c))), g = {}; if (slot) l.forEach(c => { g[c.id] = c.r || tm().line[slot] === c.id ? null : gain(slot, c.id); });
      order = slot ? l.sort((a, b) => (tm().line[slot] === b.id) - (tm().line[slot] === a.id) || (g[b.id] == null ? -1e9 : g[b.id]) - (g[a.id] == null ? -1e9 : g[a.id]) || a.id - b.id) : l.sort((a, b) => (a.r ? 1 : 0) - (b.r ? 1 : 0) || (by === "pw" ? QC.power(b) - QC.power(a) : P(b).r - P(a).r || QC.power(b) - QC.power(a)) || a.id - b.id);
      list.style.gridTemplateColumns = `repeat(${cols},${CW}px)`; list.replaceChildren(...order.map(c => {
        const e = els[c.id] || (els[c.id] = h("button", { type: "button", "data-d": "c:" + c.id, style: `width:${CW}px;height:${CH}px`, onclick: () => { QM.snd("tap"); if (c.r) toast(resting(c)); if (st.slot && tm().line[st.slot] === c.id) st.pick = null; else if (st.pick === c.id && st.slot) return put(st.slot, c.id); else st.pick = st.pick === c.id ? null : c.id; sync(); } })), at = slotOf(c.id), p = P(c);
        e.className = "pc" + rcls(p.r) + (c.r ? " dim" : "") + (st.pick === c.id ? " sel" : ""); e.setAttribute("aria-pressed", String(st.pick === c.id)); e.setAttribute("aria-label", `${QC.RAR[p.r]} ${p.name}${at ? "，現在是" + SHORT[at] : ""}`); [...e.querySelectorAll("span")].forEach(x => x.remove()); if (c.r || at) e.append(h("span", { cls: "tag" + (at ? " in" : "") }, c.r ? restTag(c) : SHORT[at].slice(0, 2))); { const b = e.querySelector(".enb"); if (b) b.remove(); if (!st.fr) e.append(enBar(c)); } if (g[c.id] != null) e.append(h("span", { cls: "gain " + tone(g[c.id]) }, sign(g[c.id]))); return e;
      })); if (!order.length) list.append(h("p", { style: "grid-column:1/-1" }, "沒有這種位置的球員。")); list.scrollTop = top && slot ? 0 : st.top || 0; paint();
      // 清單上方
      head.replaceChildren(...(slot ? [BK("取消", () => { st.slot = st.pick = null; sync(); }, "sm"), h("strong", {}, `換「${SHORT[slot]}」`), h("span", { cls: "note" }, "箭頭是換上後的戰力變化")] : [...Object.keys(KIND).map(k => B(KIND[k][0], () => { st.kd = k; st.top = 0; sync(); }, "sm chip" + (kind === k ? " on" : ""), { "aria-pressed": String(kind === k) })), h("span", { cls: "sp" }), B(by === "pw" ? "能力 ▾" : "稀有度 ▾", () => { st.by = by === "pw" ? "rank" : "pw"; st.top = 0; sync(); }, "sm chip", { "aria-label": "排序方式：" + (by === "pw" ? "能力" : "稀有度") })]));
      // 下方:能力比較
      const cur = slot && L[QC.SLOTS.indexOf(slot)], err = QC.lineError(tm()), info = c => B("詳細", () => cardBox(sv.cards.find(x => x.id === c.id), true), "sm");
      if (slot && pk) { const at = slotOf(pk.id), d = gain(slot, pk.id), bad = !isPit(slot) && QC.posFit(P(pk), slot) < 1; pan.replaceChildren(h("div", { cls: "row" }, h("div", { cls: "vs" }, h("strong", {}, (cur ? P(cur).tag + " → " : "") + P(pk).tag), d == null ? null : h("strong", { cls: "g " + tone(d) }, "戰力 " + sign(d))), h("span", { cls: "sp" }), info(pk), B(at ? `和${SHORT[at]}互換` : "換上", () => put(slot, pk.id), "go", { disabled: !!pk.r })), chips(pk, cur), ...(bad ? [h("p", { cls: "bad" }, "不擅長這個位置，守備只剩六成")] : [])); }
      else if (slot) pan.replaceChildren(h("div", { cls: "row" }, h("strong", {}, cur ? `現在是 ${P(cur).tag}` : "還沒有人"), h("span", { cls: "note" }, "點上面的球員來比較"), h("span", { cls: "sp" }), cur ? info(cur) : null), ...(cur ? [chips(cur)] : []));
      else if (pk) pan.replaceChildren(h("div", { cls: "row" }, BK("取消", () => { st.pick = null; sync(); }, "sm"), condEl(pk), h("strong", {}, P(pk).tag), h("span", { cls: "note" }, pk.r ? `休假中，再打 ${QC.restLeft(pk)} 場積分賽就回來` : "點左邊的位置上場"), h("span", { cls: "sp" }), info(pk)), chips(pk));
      else pan.replaceChildren(h("div", { cls: "row" }, h("span", { cls: err ? "bad" : "note" }, err || (st.fr ? "不看體力，休假中的球員也能上場" : "把球員拖到場上，或點位置換人")), h("span", { cls: "sp" }), undoBtn(() => sync()), B("一鍵編隊", auto, "go")));
    }
    // 一鍵編隊:每一種都先算好戰力給玩家看
    function auto() {
      const now = QC.lineScore(tm()), run = t => { const x = { cards: tm().cards, line: {}, bat: [] }; QC.autoLine(x, t); return { t, x, v: QC.lineScore(x) }; }, all = [undefined, 0, 1, 2, 3, 4, 5].map(run), top = all.reduce((a, b) => b.v > a.v ? b : a), use = (z, n) => { close(); change(() => { tm().line = z.x.line; tm().bat = z.x.bat; }, n); st.slot = st.pick = null; sync(); };
      modal(h("div", { cls: "box", style: "width:620px" }, h("h2", {}, "一鍵編隊"), h("p", { cls: "note" }, `會重排守備位置和棒次。現在的戰力是 ${now}。`), B([h("span", {}, "最強陣容"), h("b", {}, `戰力 ${top.v}`), h("i", { cls: tone(top.v - now) }, sign(top.v - now))], () => use(top, "已換成最強陣容"), "go best1"), h("p", { style: "margin:14px 0 8px" }, "或是以一支球隊為主，盡量讓同隊球員上場："), h("div", { cls: "auto6" }, QC.TEAMS.map((t, i) => { const T = QB.TEAM[t.k], z = all[i + 1], n = QC.mates(QC.lineCards(z.x), i); return B([canvas(34, 34, c => { c.fillStyle = T.main; c.strokeStyle = QB.INK; c.lineWidth = 2; c.beginPath(); c.arc(17, 17, 15.5, 0, 7); c.fill(); c.stroke(); QB.logo(c, 17, 17, 1.1, t.k); }), h("span", {}, t.n + " " + n + " 人"), h("small", {}, "戰力 " + z.v)], () => use(z, "已換成" + t.n + "為主的陣容"), "", { disabled: !n }); })), h("div", { cls: "row" }, BK("取消", close, "sm"), st.fr && sv.frl ? B("跟積分賽一樣", () => { close(); change(() => {}, "已換成積分賽的陣容"); delete sv.frl; save(); st.slot = st.pick = null; sync(); }, "sm") : null)));
    }
    const root = h("div", { cls: "two edit", style: `grid-template-columns:${FW}px minmax(0,1fr)` }, dia, h("div", { cls: "side" }, head, list, pan)), id = d => d[0] === "c" ? +d.slice(2) || d.slice(2) : tm().line[d.slice(2)], get = d => tm().cards.find(c => String(c.id) === String(id(d)));
    drags(root, list, {
      can: d => { const c = get(d); if (c && c.r) toast(resting(c)); return !!c && !c.r; }, ghost: d => { const c = get(d); return canvas(92, 129, x => paintCard(x, c, 92)); }, start: d => { dragging = get(d); QM.snd("tap"); mark(); }, end: () => { dragging = null; mark(); },
      ok: (a, b) => { const c = get(a); if (b[0] === "s") return QC.canPlay(P(c), b.slice(2)); return a[0] === "s" && !!get(b) && !get(b).r && QC.canPlay(P(get(b)), a.slice(2)); }, drop: (a, b) => b[0] === "s" ? put(b.slice(2), get(a).id) : put(a.slice(2), get(b).id)
    });
    function mark() { const n = pan.querySelector(".note"); if (n && dragging) n.textContent = P(dragging).pos === "P" ? "放到「先發」或「後援」" : P(dragging).pos === "C" ? "放到「捕手」或「指定」" : "白框是擅長的位置，虛線會讓守備變差"; if (!dragging) sync(); QC.SLOTS.forEach(k => { const b = slots[k], can = dragging && QC.canPlay(P(dragging), k); b.classList.remove("fit", "meh", "no"); if (dragging) b.classList.add(can ? isPit(k) || QC.posFit(P(dragging), k) === 1 ? "fit" : "meh" : "no"); }); }
    setTimeout(() => { if (list.isConnected) { list.scrollTop = st.top || 0; paint(); } }, 0); sync(); return root;
  }
  // 主畫面要讓哪五個球員站台:把右邊的球員拖到左邊的位置,位置之間也能互拖;也可以點球員再點位置
  const PLACE = ["中間", "左邊", "右邊", "最左", "最右"];
  SC.cast = () => {
    const FW = Math.round(QC.clamp(U() - 46 - 344, 430, 560)), FH = 446, k = FW / 700, cols = Math.max(3, Math.floor((U() - 32 - FW - 14 + 8) / 112)), CW = 104, CH = 146, ROW = CH + 8, who = p => P({ p }).who; let dragging = null; const seen = {}, els = {};
    sorted(sv.cards.slice()).forEach(c => { const w = who(c.p); if (!seen[w]) seen[w] = c; }); const all = Object.values(seen); let order = [];
    const dia = h("div", { cls: "dia castbox", style: `width:${FW}px;height:${FH}px` }, canvas(FW - 8, FH - 8, c => { const z = Math.max(FH / 540, FW / W); c.translate((FW - 8 - W * z) / 2, FH - 8 - 540 * z); c.scale(z, z); QBG.paint(c, bgNow === "" ? "t" + sv.team : bgNow, W, col(sv.team)); }));
    const spots = STAND.map(([x, y, z], i) => { const w = Math.max(78, 66 * z * k), hh = 126 * z * k + 26, b = h("button", { type: "button", cls: "spot", "data-d": "s:" + i, style: `left:${FW / 2 - 4 + x * k - w / 2}px;top:${FH - 8 - (540 - y) * k - hh + 24}px;width:${w}px;height:${hh}px;z-index:${5 - i}`, onclick: () => { QM.snd("tap"); if (st.pick != null) return put(i, st.pick); st.sp = st.sp === i ? null : i; sync(); } }); b.w = w; b.hh = hh; b.z = z * k; dia.append(b); return b; });
    const list = h("div", { cls: "bench", tabindex: "-1" }), head = h("div", { cls: "row lhead" }), note = h("span", { cls: "note" }), pan = h("div", { cls: "epan" }, h("div", { cls: "row" }, note, h("span", { cls: "sp" }), B("自動", () => { delete sv.show; save(); st.pick = st.sp = null; sync(); toast("換成先發裡最強的五位"); }, "sm"), B("完成", () => go("home"), "go")));
    const paint = () => { const a = list.scrollTop - 160, z = list.scrollTop + 480; order.forEach((c, i) => { const y = Math.floor(i / cols) * ROW, e = els[c.id]; if (y + CH > a && y < z && !e.done) { e.done = 1; e.prepend(canvas(CW, CH, x => paintCard(x, c, CW))); } }); }; list.addEventListener("scroll", () => { st.top = list.scrollTop; paint(); });
    const put = (i, p) => { if (QC.setCast(sv, i, p)) { save(); QM.snd("good"); spots[i].classList.remove("pop"); void spots[i].offsetWidth; spots[i].classList.add("pop"); } st.pick = st.sp = null; sync(); };
    function sync() {
      const l = QC.cast(sv), at = w => l.findIndex(p => who(p) === w), kind = st.kd || "all", hot = dragging != null || st.pick != null;
      spots.forEach((b, i) => { const p = l[i] == null ? null : P({ p: l[i] }); b.classList.toggle("on", st.sp === i); b.classList.toggle("fit", hot); b.setAttribute("aria-label", PLACE[i] + (p ? " " + p.tag : " 還沒有人")); b.setAttribute("aria-pressed", String(st.sp === i)); if (b.key !== l[i]) { b.key = l[i]; b.replaceChildren(canvas(b.w, b.hh, c => { if (p) QB.draw(c, b.w / 2, b.hh - 27, b.z, { ...p.look, hat: "cap", pose: i ? "stand" : "cheer", face: i ? "happy" : "joy", team: kk(sv.team), num: p.num }); }), h("b", {}, p ? p.tag : "空")); } });
      head.replaceChildren(...Object.keys(KIND).map(q => B(KIND[q][0], () => { st.kd = q; st.top = 0; sync(); }, "sm chip" + (kind === q ? " on" : ""), { "aria-pressed": String(kind === q) })));
      order = all.filter(c => KIND[kind][1](P(c))); list.style.gridTemplateColumns = `repeat(${cols},${CW}px)`; list.replaceChildren(...order.map(c => {
        const e = els[c.id] || (els[c.id] = h("button", { type: "button", "data-d": "c:" + c.p, style: `width:${CW}px;height:${CH}px`, onclick: () => { QM.snd("tap"); if (st.sp != null) return put(st.sp, c.p); st.pick = st.pick === c.p ? null : c.p; sync(); } })), i = at(who(c.p)), p = P(c);
        e.className = "pc" + rcls(p.r) + (st.pick === c.p ? " sel" : ""); e.setAttribute("aria-pressed", String(st.pick === c.p)); e.setAttribute("aria-label", `${QC.RAR[p.r]} ${p.name}${i < 0 ? "" : "，現在站" + PLACE[i]}`); [...e.querySelectorAll("span")].forEach(x => x.remove()); if (i >= 0) e.append(h("span", { cls: "tag in" }, PLACE[i])); return e;
      })); if (!order.length) list.append(h("p", { style: "grid-column:1/-1" }, "沒有這種位置的球員。")); list.scrollTop = st.top || 0; paint();
      note.textContent = st.pick != null ? `把 ${P({ p: st.pick }).tag} 放到哪裡？點左邊的位置` : st.sp != null ? `「${PLACE[st.sp]}」要換誰？點上面的球員` : "把球員拖到左邊的位置";
    }
    const get = d => d[0] === "c" ? +d.slice(2) : QC.cast(sv)[+d.slice(2)], mark = () => spots.forEach(b => b.classList.toggle("fit", dragging != null)), root = h("div", { cls: "two edit", style: `grid-template-columns:${FW}px minmax(0,1fr)` }, dia, h("div", { cls: "side" }, head, list, pan));
    drags(root, list, { can: d => get(d) != null, ghost: d => { const p = P({ p: get(d) }); return canvas(150, 190, c => QB.draw(c, 75, 180, 1.45, { ...p.look, hat: "cap", pose: "cheer", face: "joy", team: kk(sv.team), num: p.num, noShadow: true })); }, start: d => { dragging = get(d); st.pick = st.sp = null; QM.snd("tap"); mark(); }, end: () => { dragging = null; mark(); }, ok: (a, b) => b[0] === "s", drop: (a, b) => put(+b.slice(2), get(a)) });
    setTimeout(() => { if (list.isConnected) { list.scrollTop = st.top || 0; paint(); } }, 0); sync(); return [topbar("換球員", h("span", { cls: "tk" }, "選五位球員站上主畫面")), h("div", { cls: "body" }, root)];
  };
  // 棒次:九張卡由左到右,拖曳或點兩個人互換
  function batting() {
    const cw = Math.min(116, Math.floor((U() - 32 - 8 * 8) / 9)), L = QC.lineCards(tm()), re = () => go("team", true), swap = (a, b) => { const n = i => { const c = L[QC.SLOTS.indexOf(tm().bat[i])]; return c ? P(c).tag : "空"; }, m = `${n(a)} 和 ${n(b)} 互換棒次`; change(() => { [tm().bat[a], tm().bat[b]] = [tm().bat[b], tm().bat[a]]; }, m); st.ord = null; re(); };
    const root = h("div", { cls: "side bats", style: "height:100%" }, h("div", { cls: "row" }, h("span", {}, st.ord == null ? "拖曳球員來換棒次，或點兩個人互換" : `已選第 ${st.ord + 1} 棒，再點一個人就會互換`), h("span", { cls: "sp" }), undoBtn(re), B("自動排棒次", () => { change(() => QC.autoBat(tm()), "棒次排好了"); st.ord = null; re(); }, "sm go")),
      h("div", { cls: "nine", style: `grid-template-columns:repeat(9,${cw}px)` }, tm().bat.map((k, i) => { const c = L[QC.SLOTS.indexOf(k)], o = c && QC.stats(c); return h("button", { type: "button", "data-d": "b:" + i, cls: "bat" + (st.ord === i ? " on" : "") + (i > 1 && i < 5 ? " core" : ""), "aria-pressed": String(st.ord === i), "aria-label": `第 ${i + 1} 棒 ${c ? P(c).tag : "空"} ${SHORT[k]}`, onclick: () => { QM.snd("tap"); if (st.ord == null) st.ord = i; else if (st.ord === i) st.ord = null; else return swap(st.ord, i); re(); } }, h("strong", {}, i + 1, h("small", {}, " 棒")), c ? canvas(cw - 14, (cw - 14) * 1.4, x => paintCard(x, c, cw - 14)) : h("div", { cls: "plus", style: `height:${(cw - 14) * 1.4}px` }, "空"), h("span", { cls: "ps" }, SHORT[k]), o ? ["pow", "con", "spd"].map(z => h("span", { cls: "st" }, SN[z], h("b", {}, Math.round(o[z])))) : null); })),
      h("p", { cls: "note" }, "排法參考：1、2 棒放技巧好、跑得快的；3 到 5 棒放力量大的，把前面的人打回來。"));
    drags(root, null, { can: () => true, ghost: d => { const c = L[QC.SLOTS.indexOf(tm().bat[+d.slice(2)])]; return c ? canvas(92, 129, x => paintCard(x, c, 92)) : h("div", { cls: "plus" }, "空"); }, start: () => QM.snd("tap"), end() {}, ok: () => true, drop: (a, b) => swap(+a.slice(2), +b.slice(2)) }); return root;
  }
  // 升級、合成、休假:左邊是排序和說明,右邊是可以往下滑的卡片。卡片很多,只畫看得到的,滑遠了就把圖收掉
  const LEFTW = 270, ORDK = [["r", "稀有"], ["on", "先發"], ["pw", "能力"], ["lv", "等級"], ["s", "星數"]], ord = { k: "r", d: 1 }, ordM = { k: "on", d: 1 }, ORDR = [["r", "稀有"], ["c", "狀態"], ["on", "先發"], ["pw", "能力"], ["lv", "等級"]], ordR = { k: "r", d: 1 };   // 預設最稀有的在最前面。ordM:選材料時的排序,on 是「建議」,最捨得用掉的在前面
  function inOrd(l, o) {
    if (o === ordM && o.k === "on") return l; sorted(l); const f = { on: c => QC.inLine(sv, c.id) ? 1 : 0, r: c => P(c).r, pw: QC.power, lv: QC.lvOf, s: QC.starOf, c: c => (2 - QC.condOf(c)) * 1000 + 100 - enOf(c) }[o.k], v = new Map(l.map(c => [c.id, f(c)])); return l.sort((a, b) => (o === ordR ? (a.r ? 1 : 0) - (b.r ? 1 : 0) : (a.lk || 0) - (b.lk || 0)) || (v.get(b.id) - v.get(a.id)) * o.d);   // 升級和合成:鎖定的卡不管怎麼排都在最後面;休假:已經在休假的放最後面
  }
  function ordBar(o, ks, re, first) {
    return h("div", { cls: "ords", role: "group", "aria-label": "排序" }, ks.map(([k, t]) => { const on = o.k === k, two = k !== "on"; return B((k === "on" && first || t) + (on && two ? (o.d > 0 ? " ▼" : " ▲") : ""), () => { if (on && !two) return; o.d = on ? -o.d : 1; o.k = k; st.top = 0; st.frz = null; re(); }, "sm chip" + (on ? " on" : ""), { "aria-pressed": String(on), title: two ? "再點一次反過來排" : null }); }));
  }
  const cardCols = () => { const w = U() - 32 - LEFTW - 14, n = Math.max(5, Math.floor((w + 8) / 112)); return [n, Math.min(104, Math.floor((w - (n - 1) * 8) / n))]; };   // 一排至少五張,放不下就把卡片縮小一點
  function cardList(list, draw) {
    const [cols, cw] = cardCols(), ROW = Math.round(cw * 1.4) + 8, els = list.map(c => draw(c, cw)), box = h("div", { cls: "scl lvc", tabindex: "-1", style: `grid-template-columns:repeat(${cols},${cw}px)` }, els);
    const paint = y => els.forEach((e, i) => { const t = Math.floor(i / cols) * ROW, near = t + ROW > y - 300 && t < y + 760; if (near !== !!e.pic) e.show(near); });
    paint(st.top || 0); box.addEventListener("scroll", () => { st.top = box.scrollTop; paint(st.top); }); queueMicrotask(() => { if (box.isConnected && st.top) { box.scrollTop = st.top; st.top = box.scrollTop; paint(st.top); } }); return box;
  }
  const leftSide = (bar, side, box) => h("div", { cls: "two", style: `grid-template-columns:${LEFTW}px minmax(0,1fr)` }, h("div", { cls: "side" }, bar, h("div", { cls: "panel side lvp" }, side)), box);
  // 升級:選一位,用球隊經驗升級
  function grow() {
    const on = c => QC.inLine(sv, c.id) ? 0 : 1, list = inOrd(sv.cards.slice(), ord), a = cardOf(st.id), re = () => go("team", true);
    const box = cardList(list, (c, w) => cardEl(c, w, () => { QM.snd("tap"); st.id = c.id; re(); }, { lazy: true, sel: st.id === c.id, tag: on(c) ? "" : SHORT[slotOf(c.id)].slice(0, 2) })); let side;
    if (a) {
      const l = QC.lvOf(a), o = QC.stats(a), z = QC.stats({ ...a, l: l + 1 }), ks = [...(P(a).pos === "P" ? QC.KEYS.pit : QC.KEYS.bat), "men"];
      side = [h("div", { cls: "lvh" }, cardEl(a, 80), h("div", {}, h("strong", {}, P(a).name), h("p", { cls: "note" }, `能力 ${QC.power(a)}` + (l < QC.MAXLV ? ` → ${QC.power({ ...a, l: l + 1 })}` : "")), lockBtn(a, re))), expBar(a), h("div", { cls: "lvs" }, ks.map(k => h("div", {}, h("span", {}, QC.STATN[k]), h("b", {}, Math.round(o[k]), l < QC.MAXLV ? h("em", {}, ` +${Math.round(z[k] - o[k])}`) : null)))), l < QC.MAXLV ? null : h("p", { cls: "note" }, "已經滿級。之後上場拿到的經驗，會存成球隊經驗。"), h("div", { cls: "row", style: "margin-top:auto" }, lvBtns(a, re))];
    } else side = [h("p", {}, h("b", {}, "選一位球員來升級")), h("p", {}, `積分賽有上場就 +${QC.GAMEXP} 經驗，輸球也有。`), h("p", {}, "球隊經驗來自贏球、升聯盟和每日任務，想給誰都可以。"), h("p", { cls: "note" }, "N 練得最快，SSR 最慢。")];
    return leftSide(ordBar(ord, ORDK, re), side, box);
  }
  // N、R、SR、SSR 一鍵合成:先給玩家看主卡和會用掉的卡,確定了才合成。SR、SSR 難抽,多一段警告,小紅點也不催
  const redDot = t => h("i", { cls: "rdot", role: "img", "aria-label": t });
  const canAuto = () => [0, 1].some(r => QC.autoN(sv, r));
  function autoBox(re, r) {
    const p = QC.autoN(sv, r), RN = QC.RAR[r], hi = r > 1; if (!p) return; const a = p.a, up = { ...a, s: p.to }, back = p.used.reduce((n, c) => n + QC.spent(c), 0);
    const no = BK("取消", close); modal(h("div", { cls: "box aup", "aria-label": RN + " 卡一鍵合成" }, h("div", {}, cardEl(up, 170), h("p", {}, "能力 ", h("b", {}, `${QC.power(a)} → ${QC.power(up)}`))), h("div", {}, h("h2", {}, `合成 ${p.to} 星 ${P(a).name}`), h("p", {}, "會用掉這 ", h("b", {}, p.used.length), ` 張 ${RN} 卡：` + (back ? `（退回經驗 +${back}）` : "")), h("div", { cls: "aus" }, p.used.map(c => cardEl(c, 78))), hi ? h("p", { cls: "warn", role: "alert" }, h("b", {}, `合成後，這 ${p.used.length} 張 ${RN} 卡會永久消失，無法復原。`), h("br"), "想留下的卡，請先按取消，再到「鎖定卡片」鎖起來。") : null, h("div", { cls: "row" }, no, B(hi ? "確定消耗並合成" : "確定合成", () => {
      const old = { ...a }, used = p.used.slice(0, 2); if (!p.steps.every(q => QC.starUp(sv, ...q))) return; save(); close(); st.top = 0; re(); if (calm()) { QM.snd("good"); toast(`${P(a).name} 升到 ${QC.starOf(a)} 星`); } else fuseRun(old, a, used); }, "go"))))); if (hi) no.focus({ preventScroll: true });   // 不讓 Enter 直接用掉 SR、SSR
  }
  // 合成:先選主卡,清單就只剩能當材料的卡,再選兩張。被用掉的卡會消失,所以選了誰都標出來
  function mix() {
    const re = () => go("team", true), on = c => QC.inLine(sv, c.id) ? 0 : 1, k0 = cardOf(st.id), a = k0 && !st.lk && QC.starOf(k0) < QC.MAXSTAR ? k0 : null, need = QC.STARN - 1, can = a ? QC.mats(sv, a) : [], ms = st.ms = a ? (st.ms || []).filter(id => can.some(c => c.id === id)) : [];
    let list = a ? [a, ...inOrd(can.slice(), ordM)] : inOrd(sv.cards.filter(c => st.lk || QC.starOf(c) < QC.MAXSTAR), ord); if (st.lk) list = (st.frz = st.frz || list.map(c => c.id)).map(cardOf);   // 正在鎖定時先不移動,不然點一張整排就跳掉,很容易點錯;按完成再移到最後面
    const back = () => { st.id = null; st.ms = []; st.top = st.was; re(); };
    const box = cardList(list, (c, w) => cardEl(c, w, () => { if (st.lk) return lockCard(c, re); QM.snd("tap"); if (!a) { st.id = c.id; st.was = st.top; st.top = 0; } else if (c === a) return back(); else if (ms.includes(c.id)) ms.splice(ms.indexOf(c.id), 1); else if (ms.length < need) ms.push(c.id); else return toast(`材料只要 ${need} 張`); re(); }, { lazy: true, sel: c === a || ms.includes(c.id), cls: ms.includes(c.id) ? "mat" : "", tag: c === a ? "主卡" : ms.includes(c.id) ? "材料" : !a && !on(c) ? SHORT[slotOf(c.id)].slice(0, 2) : "" })); let side;
    const nl = a ? sv.cards.filter(c => c.lk && c !== a && P(c).r === P(a).r && QC.starOf(c) === QC.starOf(a) && !QC.inLine(sv, c.id)).length : 0, mode = v => () => { st = { tab: "mix", lk: v }; re(); };
    if (st.lk) side = [h("p", {}, h("b", {}, "點卡片就能鎖定")), h("p", {}, "鎖定的卡左上角有鎖頭，不會被選為合成材料。再點一次解除。"), h("p", {}, `已鎖定 ${sv.cards.filter(c => c.lk).length} 張。`), h("p", { cls: "note" }, "鎖定的卡還是可以上場、升級，也能當主卡升星。"), h("div", { cls: "row", style: "margin-top:auto" }, B("完成", mode(false), "go"))];
    else if (a) {
      const k = QC.starOf(a), up = { ...a, s: k + 1 }, o = QC.stats(a), z = QC.stats(up), ks = [...(P(a).pos === "P" ? QC.KEYS.pit : QC.KEYS.bat), "men"], refund = ms.reduce((n, id) => n + QC.spent(cardOf(id)), 0);
      side = [h("div", { cls: "lvh" }, cardEl(up, 80), h("div", {}, h("strong", {}, P(a).name), h("p", { cls: "note" }, `${k} 星 → ${k + 1} 星`), h("p", { cls: "note" }, `能力 ${QC.power(a)} → ${QC.power(up)}`))), h("div", { cls: "lvs" }, ks.map(q => h("div", {}, h("span", {}, QC.STATN[q]), h("b", {}, Math.round(o[q]), h("em", {}, ` +${Math.round(z[q] - o[q])}`))))),
        h("p", { cls: "note" }, `可用材料 ${can.length} 張${nl ? `（鎖定 ${nl}）` : ""}。`, h("br"), can.length < need ? `${k} 星的 ${QC.RAR[P(a).r]} 不夠，還差 ${need - can.length} 張。` : ms.length < need ? `再選 ${need - ms.length} 張材料。` : "材料會消失。" + (refund ? `退回經驗 +${refund}。` : "")),
        h("div", { cls: "row", style: "margin-top:auto" }, B("重選", back, "sm"), can.length >= need && ms.length < need ? B("自動選", () => { can.forEach(c => { if (ms.length < need && !ms.includes(c.id)) ms.push(c.id); }); ordM.k = "on"; ordM.d = 1; st.top = 0; re(); }, "sm") : null, B("合成", () => { const old = { ...a }, used = ms.map(cardOf), x = QC.starUp(sv, a.id, ms); if (x) { save(); st.ms = []; st.top = 0; re(); if (calm()) { QM.snd("good"); toast(`${P(x).name} 升到 ${QC.starOf(x)} 星`); } else fuseRun(old, x, used); } }, "go", { disabled: ms.length !== need }))];
    } else { side = [h("p", {}, h("b", {}, "一鍵合成，系統自動選卡")), h("div", { cls: "aubs" }, [0, 1, 2, 3].map(r => { const p = QC.autoN(sv, r); return B([h("span", { style: `--c:${FR[r][2]}` }, QC.RAR[r]), h("small", {}, p ? `合成 ${p.to} 星` : "還不夠")], () => autoBox(re, r), "gold aub", { disabled: !p, "aria-label": p ? `一鍵合成 ${p.to} 星 ${QC.RAR[r]} 卡` : `${QC.RAR[r]} 卡還不夠合成` }); })), h("p", {}, h("b", {}, "或自己選一張要升星的卡")), h("p", {}, "稀有度不變，每星全能力加："), h("div", { cls: "mixs" }, QC.RAR.map((n, i) => h("div", { style: `--c:${FR[i][2]}` }, h("span", {}, n), h("b", {}, "+" + QC.STARUP[i])))), h("div", { cls: "row", style: "margin-top:auto" }, B("鎖定卡片", mode(true)))]; }
    return leftSide(ordBar(a ? ordM : ord, a ? ORDK.filter(q => q[0] !== "r" && q[0] !== "s") : ORDK, re, a ? "建議" : ""), side, box);
  }
  // 休假:一進來先選好狀態「差」的,點卡片增減,左下角一次送去休假。st.ms 還沒有才預選,清除或送出後是空陣列,不會又被選回來
  // 每個位置至少留 RESTMIN 位:選了會不夠的人選不起來,預選也一樣(體力低的先)。st.bk 是召回模式選的人,點休假中的卡片或按「召回球員」進去
  function rest() {
    const re = () => go("team", true), bad = c => !c.r && QC.condOf(c) === 0, off = sv.cards.filter(c => c.r); if (st.bk && off.length) return recall(off, re);
    if (!st.ms) { st.ms = []; sv.cards.filter(bad).sort((a, b) => enOf(a) - enOf(b)).forEach(c => { if (!QC.restGap(sv, c.id, st.ms).length) st.ms.push(c.id); }); }
    const ms = st.ms = st.ms.filter(id => { const c = cardOf(id); return c && !c.r; }), man = QC.manOf(sv, ms), toBack = l => { st.bk = l; st.top = 0; re(); };
    const box = cardList(inOrd(sv.cards.slice(), ordR), (c, w) => cardEl(c, w, () => { QM.snd("tap"); if (c.r) return toBack([c.id]); const i = ms.indexOf(c.id), g = i < 0 ? QC.restGap(sv, c.id, ms) : []; if (g.length) return toast(gapSay(c, g)); if (i < 0) ms.push(c.id); else ms.splice(i, 1); re(); }, { lazy: true, sel: ms.includes(c.id), cond: true, en: true, cls: c.r ? "dim" : "", tag: c.r ? restTag(c) : slotOf(c.id) ? SHORT[slotOf(c.id)].slice(0, 2) : "" }));
    return leftSide(ordBar(ordR, ORDR, re), [h("p", {}, h("b", {}, "點選要休假的球員")), h("p", { cls: "mixr" }, `休 ${QC.RESTG} 場積分賽，`, h("br"), "回來時狀態一定是", h("b", {}, "「好」"), "，", h("br"), `打者每場體力 +${QC.BATEN.rest}。`), h("p", {}, `每個位置至少留 ${QC.RESTMIN} 位：`),
      h("div", { cls: "mans" }, QC.RESTPOS.map(k => h("div", { cls: man[k] <= QC.RESTMIN ? "min" : "", "aria-label": `${QC.POSN[k]}剩 ${man[k]} 位` }, h("span", {}, QC.POSN[k][0]), h("b", {}, man[k])))),
      h("div", { cls: "row", style: "margin-top:auto" }, off.length ? B("召回球員", () => toBack([])) : null, ms.length ? B("清除", () => { st.ms = []; re(); }) : null, B(ms.length ? `休假（${ms.length}）` : "休假", () => askRest(ms.map(cardOf), () => { st.ms = []; close(); re(); }), "go", { disabled: !ms.length }))], box);
  }
  // 召回:只列休假中的人,可以一次選很多位
  function recall(off, re) {
    const bk = st.bk = st.bk.filter(id => off.some(c => c.id === id)), out = () => { st.bk = null; st.top = 0; re(); };
    const box = cardList(inOrd(off, ordR), (c, w) => cardEl(c, w, () => { QM.snd("tap"); const i = bk.indexOf(c.id); if (i < 0) bk.push(c.id); else bk.splice(i, 1); re(); }, { lazy: true, sel: bk.includes(c.id), cond: true, en: true, tag: restTag(c) }));
    return leftSide(ordBar(ordR, ORDR, re), [h("p", {}, h("b", {}, "點選要召回的球員")), h("p", { cls: "mixr" }, "馬上結束休假，可以上場。", h("br"), "提前回來，狀態", h("b", {}, "不會變好"), "。"), h("p", {}, `${off.length} 位休假中，已選 `, h("b", {}, bk.length), " 位"),
      h("div", { cls: "row", style: "margin-top:auto" }, BK("返回", out), bk.length < off.length ? B("全選", () => { st.bk = off.map(c => c.id); re(); }) : null, B(bk.length ? `召回（${bk.length}）` : "召回", () => askBack(bk.map(cardOf), () => { close(); out(); }), "go", { disabled: !bk.length }))], box);
  }

  // ---------- 選秀會 ----------
  SC.draft = () => {
    const pool = (k, p, key) => { const x = QC.POOL[k], left = sv.tk[k], btns = [1, left > 1 ? Math.min(10, left) : 10], l = QC.PLAYERS.filter(q => q.r === p && q.start >= 0), who = l[(sv.day * 7 + p * 13) % l.length];   // 不到 10 次就一次抽完剩下的
      return h("div", { cls: "pool " + k }, h("div", { cls: "phd" }, h("h2", {}, x.n), B("看球員", () => { st = { pool: k, r: p, t: sv.team }; go("roster", true); }, "see", { "aria-label": `看${x.n}裡有哪些球員` })), h("div", { cls: "rate" + (k === "e" && QC.URSET.on ? " r4" : "") }, QC.rateOf(k).map((v, i) => v ? h("span", {}, QC.RAR[i] + " ", h("b", {}, +(v * 100).toFixed(1) + "%")) : null)),
        h("div", { cls: "pmid" }, canvas(122, 130, c => QB.draw(c, 62, 126, .92, { ...who.look, team: kk(who.t), pose: "cheer", face: "joy", noShadow: true })), h("div", { cls: "left" }, left ? ["剩 ", h("b", {}, left), " 次"] : [h("b", {}, "0"), " 次"]), h("p", { cls: "pkey" }, left ? key : "每天 09:00 補充")),
        h("div", { cls: "row pgo" }, btns.map(n => B(n === 1 ? "抽 1 次" : `抽 ${n} 次`, () => { const r = QC.draw(sv, k, n, R); if (!r) return toast(sv.cards.length + n > QC.MAXCARDS ? "卡片滿了，先合成一些" : "次數不夠，明天 09:00 補充"); save(); pull(r, () => go("draft", true)); }, n > 1 ? "gold" : "", { disabled: left < n })))); };
    const has = UR.filter(urOn), soon = UR.filter(u => !urOn(u)).slice(0, 2), uc = has.length > 4 ? 3 : 2, uw = has.length > 4 ? 84 : soon.length ? 94 : 124, see = u => () => { QM.snd("tap"); urBox(u); };   // 還沒開放的放下面,只露出剪影
    return [topbar("選秀會", B("說明", draftInfo, "dinfo")), h("div", { cls: "body two drf" }, pool("g", 1, "抽 10 次必有 R 卡"), pool("e", 3, ["再 ", h("b", {}, QC.PITY - sv.pity), " 次必出 SSR"]), h("div", { cls: "urt" }, h("h2", {}, QC.URSET.on ? `再 ${QC.urLeft(sv)} 次必出 UR` : "UR 12/27 早上 8:00 登場"), h("div", { cls: "urs", style: `grid-template-columns:repeat(${uc},${uw}px)` }, has.map(u => h("button", { type: "button", "aria-label": `UR：${u.sub} ${u.n}，技能${u.sk}`, onclick: see(u) }, cardEl({ p: u.i }, uw)))), soon.length ? h("div", { cls: "urn" }, h("span", {}, h("b", {}, urDay(soon[0])[0]), urDay(soon[0]).slice(1).map(t => h("small", {}, t))), soon.map(u => h("button", { type: "button", "aria-label": `UR 預告：${u.sub} ${u.n}，技能${u.sk}，${urDay(u).join(" ")}`, onclick: see(u) }, urCard(u, 74)))) : null))];
  };
  // 次數怎麼來、保底怎麼算:平常不用看,收在右上角的「說明」
  function draftInfo() {
    const D = QC.DAILY, t = (n, a, b) => h("tr", {}, h("th", {}, n), h("td", {}, a), h("td", {}, b));
    modal(h("div", { cls: "box drbox", "aria-label": "選秀會說明" }, h("h2", {}, "抽卡次數怎麼拿"), h("table", {}, t("", "一般池", "菁英池"), t("每天 09:00", `${D.g} 次`, `${D.e} 次`), t("最多累積到", `${D.gMax} 次`, `${D.eMax} 次`), t("積分賽", `贏 ${QC.PLAYTK.w} 次，輸 ${QC.PLAYTK.l} 次`, `升聯盟 ${QC.UPTK} 次`), t("任務", `每日任務每個 ${QC.DAYTK.one} 次`, "每日全部完成、每週任務"), t("其他", "七天簽到、週末限定賽", "簽到、週末賽、成就"), t("保底", "一次抽 10 次，至少一張 R", `最多 ${QC.PITY} 次，一定有 SSR` + (QC.URSET.on ? `；${QC.URSET.pity} 次一定有 UR` : ""))), h("div", { cls: "row" }, BK("關閉", close, "go"))));
  }
  // 卡池裡有哪些球員:點卡池就會展開
  // 位置篩選:只看主要位置(卡片上寫的那個)。能兼守內外野的人不會兩邊都出現,兼守的位置在卡片詳細裡看
  const KIND = { all: ["全部", () => true], P: ["投手", p => p.pos === "P"], C: ["捕手", p => p.pos === "C"], IF: ["內野", p => /B$|SS/.test(p.pos)], OF: ["外野", p => /F$/.test(p.pos)] };
  SC.roster = () => {
    const x = QC.POOL[st.pool], rt = QC.rateOf(st.pool), UX = st.r > 3, re = o => { Object.assign(st, { pg: 0 }, o); go("roster", true); }, on = (t, v, k, cls) => B(t, () => re({ [k]: v }), "sm" + (st[k] === v ? " on" : "") + (cls || ""), { "aria-pressed": String(st[k] === v) }); st.kd = st.kd || "all"; st.by = st.by || "pw";
    const have = new Set(sv.cards.map(c => c.p)), size = UX ? QC.urNow().length : QC.WHO.filter(w => w.t === st.t && w.top >= st.r).length, cols = Math.floor((U() - 24) / 112), pw = p => QC.power({ p: p.i });
    const list = (UX ? QC.urNow() : QC.PLAYERS.filter(p => p.r === st.r && p.t === st.t)).filter(p => KIND[st.kd][1](p)).sort(st.by === "pw" ? (a, b) => pw(b) - pw(a) || a.i - b.i : (a, b) => +a.num - +b.num || a.i - b.i), pg = pager(list, cols * 2, p => cardEl({ p: p.i }, 104, () => { QM.snd("tap"); cardBox({ p: p.i }); }, { tag: have.has(p.i) ? "已有" : "" }));
    return [h("div", { cls: "top" }, BK("返回", () => go("draft"), "sm"), h("h1", {}, x.n + "的球員"), h("span", { cls: "sp" }), rt.map((v, i) => v ? on(`${QC.RAR[i]} ${+(v * 100).toFixed(1)}%`, i, "r") : null)),
      h("div", { cls: "body side" }, h("div", { cls: "row tms" }, QC.TEAMS.map((t, i) => { const T = QB.TEAM[t.k], b = on([canvas(28, 28, c => { c.fillStyle = T.main; c.strokeStyle = QB.INK; c.lineWidth = 2; c.beginPath(); c.arc(14, 14, 12.5, 0, 7); c.fill(); c.stroke(); QB.logo(c, 14, 14, .9, t.k); }), t.s], i, "t"); b.style.cssText = `--c:${T.main};--i:${T.ink}`; return b; }), h("span", { cls: "sp" }), h("span", { cls: "note" }, `${size} 位，每位 ${(rt[st.r] / (UX ? 1 : 6) / size * 100).toFixed(3)}%`)),
        h("div", { cls: "row" }, Object.keys(KIND).map(k => on(KIND[k][0], k, "kd")), h("span", { cls: "sp" }), B(st.by === "pw" ? "排序：能力" : "排序：背號", () => re({ by: st.by === "pw" ? "num" : "pw" }), "sm"), pg.nav), h("div", { cls: "cards", style: `grid-template-columns:repeat(${cols},104px);justify-content:start` }, pg.items.length ? pg.items : h("p", { style: "grid-column:1/-1" }, "這一隊沒有這種位置的球員。")))];
  };
  function pull(cs, done) { use1(8);                                       // 先播抽卡動畫,再翻卡
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return reveal(cs, done); const l = QC.lineCards(sv).filter(Boolean), b = l.filter(x => P(x).pos !== "P").sort((x, y) => QC.power(y) - QC.power(x))[0] || cs[0], best = Math.max(...cs.map(c => P(c).r));
    const pits = QC.PLAYERS.filter(p => p.pos === "P" && p.r === 3 && p.t !== sv.team && p.look.like && !p.look.like.fz && ["side", "tail", "long"].includes(p.look.like.mane)), pt = pits[Math.floor(R() * pits.length)];   // 對面派出帥氣的王牌投手
    const a = QBA.play({ W, r: best, bat: { ...P(b).look, num: P(b).num }, team: kk(sv.team), pit: { ...pt.look, num: pt.num, left: pt.hand[0] === "L" }, pteam: kk(pt.t), snd: QM.snd, hush: QS.hush, done: () => { close(); reveal(cs, done, best > 2); } }); modal(h("div", { cls: "reveal show" }, a.el, B("跳過", a.skip, "sm skip")));
  }
  function reveal(cs, done, wow) {
    const w = cs.length > 5 ? 128 : cs.length > 2 ? 150 : 214, box = h("div", { cls: "cards", style: `grid-template-columns:repeat(${Math.min(5, cs.length)},${w}px)` }), end = B("繼續", () => { close(); done(); }, "gold"), top = Math.max(...cs.map(c => P(c).r)), ur = top > 2, wrap = h("div", { cls: "reveal" + (ur ? " best" : "") + (wow ? " wow" : "") }, box, h("div", { cls: "row" }, B("分享", () => sharePull(cs, () => { box.querySelectorAll(".flip").forEach(e => e.classList.remove("flip")); modal(wrap); end.focus({ preventScroll: true }); })), end)); modal(wrap); end.focus({ preventScroll: true });
    cs.forEach((c, i) => { const e = cardEl(c, w, null, { cls: "flip" }); e.style.animationDelay = i * 130 + "ms"; if (c.neu) e.append(h("span", { cls: "new" }, "新")); if (P(c).r > 2) e.style.overflow = "visible"; box.append(e); setTimeout(() => { if (e.isConnected) QM.snd(P(c).r > 1 ? "rare" : "card"); }, i * 130); delete c.neu; });
  }

  // ---------- 出戰 ----------
  const hm = t => { const m = Math.max(1, Math.ceil((t - QT.now()) / 6e4)); return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };   // 還有幾小時幾分
  // 任務:主畫面沙漏左邊的任務板,點開看每日和每週任務
  const questN = () => [sv.td.ok.filter(Boolean).length, sv.tw.ok.filter(Boolean).length];
  // 首頁上方的圖示(任務、成就)縮放到跟沙漏畫出來的範圍一樣大。b:原本畫到的範圍 [左, 上, 右, 下]
  const HGBOX = [5.4, 2.4, 62.6, 87.8], hudFit = (c, b) => { const [x, y, r, d] = HGBOX, w = (r - x) / (b[2] - b[0]), q = (d - y) / (b[3] - b[1]); c.translate(x - b[0] * w, y - b[1] * q); c.scale(w, q); };
  function questBtn() {
    const [d, w] = questN(), n = sv.td.ok.length, k = canvas(68, 90, c => { hudFit(c, [4.5, 2.5, 63.5, 87.5]); ART.quest(c, sv.td.ok); });
    return h("button", { type: "button", cls: "qbtn", "aria-haspopup": "dialog", "aria-label": `任務：每日完成 ${d} 個，共 ${n} 個；每週完成 ${w} 個，共 ${QC.WEEK.length} 個`, onclick: () => { use1(17); QM.snd("tap"); questBox(); } }, k, h("b", {}, "任務"));
  }
  function questBox() {
    // 每個任務只有名稱和進度;同一欄的獎勵都一樣,統一寫在最下面兩格
    const it = (q, v, ok) => h("div", { cls: "q" + (ok ? " ok" : "") }, h("span", {}, q.t), h("b", { "aria-label": ok ? "完成" : null }, ok ? "✓" : `${Math.min(q.n, v)} / ${q.n}`), h("i", { style: `--v:${ok ? 100 : Math.min(1, v / q.n) * 100}%` }));
    const gift = (t, k, n, ok, xp) => h("p", { cls: "gift " + k }, h("small", {}, ok ? "✓ 已拿到" : t), h("b", {}, `${k === "e" ? "菁英" : "一般"} ${n} 抽`), xp ? h("small", {}, `+${xp} 經驗`) : null), gifts2 = (...l) => h("div", { cls: "gifts" }, l);
    const dt = h("small", {}), wt = h("small", {}), tk = () => { dt.textContent = "剩 " + hm(QC.nextReset(QT.now())); const e = QC.weekEnd(sv.tw.k), x = e - QT.now(); wt.textContent = x >= 864e5 ? `剩 ${Math.floor(x / 864e5)} 天` : "剩 " + hm(e); }; tk();
    modal(h("div", { cls: "box qbox", "aria-label": "任務" }, h("div", { cls: "quest" },
      h("section", {}, h("h2", {}, "每日任務", dt), QC.quests(sv.td.d).map((q, i) => it(q, sv.td.v[q.k] || 0, sv.td.ok[i])), gifts2(gift("每個送", "g", QC.DAYTK.one, false, QC.QXP), gift(`滿 ${QC.QALL} 個加送`, "e", QC.DAYTK.all, sv.td.all))),
      h("section", {}, h("h2", {}, "每週任務", wt), QC.WEEK.map((q, i) => it(q, sv.tw.v[q.k] || 0, sv.tw.ok[i])), gifts2(gift("每個送", "e", QC.WEEKTK.one), gift("全部完成加送", "e", QC.WEEKTK.all, sv.tw.all)))), h("div", { cls: "row" }, BK("關閉", close, "go"))));
    const z = setInterval(() => dt.isConnected ? tk() : clearInterval(z), 5000);
  }
  // ---------- 成就:主畫面沙漏旁邊的獎牌。有還沒領的就亮紅點 ----------
  function achBtn() { const n = QC.achN(sv); return h("button", { type: "button", cls: "qbtn", "aria-label": n ? `成就，有 ${n} 個獎勵可以領` : "成就", onclick: hit(26, () => { QM.snd("tap"); go("ach"); }) }, canvas(68, 90, c => { hudFit(c, [6.5, 3.5, 61.5, 86.5]); ART.medal(c); }), h("b", {}, "成就"), n ? h("i", { cls: "rdot" }) : null); }
  const ACHG = [["b", "隊徽"], ["g", "積分賽"], ["p", "其他玩法"], ["c", "養成"]];
  SC.ach = () => {
    const all = QC.achs(sv), lg = QC.leagueOf(sv.pts), can = g => all.filter(q => q.can && (!g || q.g === g)).length; if (!st.tab) st.tab = (ACHG.find(([k]) => can(k)) || ACHG[0])[0];   // 先開有獎可以領的那一頁
    const re = () => go("ach", true), got = o => {
      if (!o || !(o.e || o.ur.length)) return toast("卡片滿了，先合成一些再來領 UR"); save(); QM.snd("good"); re(); const t = [o.e && `菁英 ${o.e} 抽`, o.ur.length && `${o.ur.length} 位 UR`].filter(Boolean).join("、"); toast("拿到" + (o.e ? "" : " ") + t); if (o.ur.length) reveal(o.ur, re, true);
    };
    const tab = ([k, t]) => B([t, can(k) ? redDot("有獎勵可以領") : null], () => { st = { tab: k }; re(); }, st.tab === k ? "on" : "", { "aria-pressed": String(st.tab === k) });
    const gift = q => [q.tk ? `菁英 ${q.tk} 抽` : null, q.ur ? h("em", {}, "UR 一位") : null];
    const end = q => h("div", { cls: "ae" }, q.done ? h("span", { cls: "ok" }, "✓ 全部領完") : gift(q).map(x => x && h("span", {}, x)), q.can ? B("領取", () => got(QC.claim(sv, q.id, R)), "go") : null), cls = q => "acr" + (q.can ? " can" : q.done ? " done" : "");
    const bar = q => h("i", { cls: "ab", style: `--v:${Math.min(1, q.v / q.n) * 100}%` });
    const logo = (g, t, on) => { const k = kitOf(+g, t); return h("div", { cls: on ? "" : "no" }, canvas(46, 46, c => { c.beginPath(); c.arc(23, 23, 20.5, 0, 7); c.fillStyle = on ? QB.TEAM[k].main : "#e4dccb"; c.fill(); c.lineWidth = 3; c.strokeStyle = on ? QB.INK : "#a99f91"; if (!on) c.setLineDash([5, 5]); c.stroke(); c.setLineDash([]); c.globalAlpha = on ? 1 : .25; QB.logo(c, 23, 23.5, 1.45, k); }), h("small", {}, QC.CLUB[g].n[t])); };
    const badge = q => {
      if (q.k === "all") return h("section", { cls: cls(q) }, h("div", { cls: "an" }, h("b", {}, "24 隊全收"), h("small", {}, `${q.v}/24 隊・${q.pt} 點`)), bar(q), end(q)); const i = +q.k;
      return h("section", { cls: cls(q) }, h("div", { cls: "an" }, h("b", {}, lgN(i)), i < lg && q.v < q.n && !palErr() ? B("打練習戰", () => solo(false, i), "sm") : h("small", {}, i > lg && q.v < q.n ? `再 ${QC.LEAGUE[i].at - sv.pts} 分解鎖` : `${q.v}/${q.n} 隊・${q.pt} 點`)), h("div", { cls: "al" }, QC.badges(sv, i).map((on, t) => logo(i, t, on))), end(q));
    };
    const line = q => h("section", { cls: cls(q) }, h("div", { cls: "am" }, h("p", {}, h("b", {}, q.t), h("span", {}, q.k === "lg" ? (q.v >= q.n ? "" : "下一階 ") + lgN(q.n) : `${q.v} / ${q.n} ${q.u}`)), bar(q), h("div", { cls: "pip", role: "img", "aria-label": `已領 ${q.i} 階，共 ${q.last ? "4 階，第 4 階送 UR" : "4 階"}` }, QC.ACHTK.map((_, j) => h("i", { cls: (j < q.i ? "on" : "") + (q.last && j === 3 ? " ur" : "") }, q.last && j === 3 ? "UR" : "")), h("span", {}, q.done ? "" : `+${q.pt} 點`))), end(q));
    return [topbar(`成就 ${QC.achPt(sv).pts} 點`, can() > 1 ? B("全部領取", () => got(QC.claimAll(sv, R)), "go") : null, ACHG.map(tab)), h("div", { cls: "body achs" + (st.tab === "b" ? " bd" : "") }, all.filter(q => q.g === st.tab).map(st.tab === "b" ? badge : line))];
  };
  // 現在打一場贏了至少拿幾抽,主畫面的「出戰」和積分賽按鈕都寫這個
  const winTag = (t, k) => h("span", { cls: "wtk" }, t, h("b", {}, `${k.g + k.e} 抽`));
  // 聯盟的六支對手:每個聯盟都能看,還沒升上去的也行。目前的聯盟會標出這一輪遇過誰
  const lgN = i => QC.LEAGUE[i].n.replace(/(.)棒球聯盟$/, "$1聯盟");
  function foeBox(i) {
    const lg = QC.leagueOf(sv.pts), C = QC.CLUB[i], now = i === lg, nx = now && C ? QC.nextFoe(sv, lg, R, null, true) : null, own = t => t === sv.team && (!C || C.own), live = foeNow(), lt = now && live && live.live && live.lg === i ? live.t : -1;
    const tag = t => own(t) ? ["own", C ? "同色不對戰" : "你的球隊"] : !now || !C ? null : t === lt ? ["nx", "還沒打完"] : t === nx && lt < 0 ? ["nx", "下一場"] : sv.foe.includes(t) ? ["", "還沒遇到"] : ["ok", "這一輪遇過"];
    const note = i > lg ? ["再 ", h("b", {}, QC.LEAGUE[i].at - sv.pts), ` 分升上${lgN(i)}，就會遇到他們`] : C ? [now ? (C.own ? "五" : "六") + "隊輪流對戰，全部遇過才會重複" : "你已經升上去了"] : ["業餘球隊隨機出場，隊名前面會加地名，例如「夜市雷鳴隊」"];
    const one = t => { const k = kitOf(i, t), T = QB.TEAM[k], p = ace(t, 3, false, i) || ace(t, 3), g = tag(t); return h("div", { cls: "foe " + (g ? g[0] : ""), style: `--c:${T.main}` }, canvas(112, 172, c => { c.fillStyle = T.light; c.fillRect(0, 0, 112, 172); rays(c, 56, 100, 12, T.main); c.beginPath(); c.arc(56, 31, 25, 0, 7); c.fillStyle = T.main; c.fill(); c.lineWidth = 3; c.strokeStyle = QB.INK; c.stroke(); QB.logo(c, 56, 32, 1.75, k); QB.draw(c, 56, 164, .98, { ...p.look, team: k, num: p.num, hat: "cap", face: "smirk", noShadow: true }); }), h("b", {}, C ? C.n[t] : QC.TEAMS[t].n), g ? h("small", {}, g[1]) : null); };
    const b = modal(h("div", { cls: "box fbx", "aria-label": lgN(i) + "的對手" }, h("div", { cls: "lad" }, QC.LEAGUE.map((l, j) => h("button", { type: "button", cls: j === i ? "now" : "", "aria-pressed": String(j === i), onclick: () => { QM.snd("tap"); foeBox(j); } }, h("b", {}, lgN(j))))), h("div", { cls: "fbn" }, h("p", {}, note)), h("div", { cls: "foes" }, [0, 1, 2, 3, 4, 5].map(one)), h("div", { cls: "row" }, BK("關閉", close, "go"))));
    return b;
  }
  // 上面:聯盟進度和任務;成績放在標題列。下面:指定對戰和練習疊在同一欄,練習沒有獎勵所以比較矮;有獎勵的三種一樣大,積分賽在最右邊,跟主畫面的「出戰」同一側
  SC.play = () => {
    const lg = QC.leagueOf(sv.pts), L = QC.LEAGUE[lg], t = QC.teamStat(sv.rec), n = k => t[k] || 0, err = QC.lineError(sv), g = sv.rec.w + sv.rec.l + sv.rec.d, nx = QC.LEAGUE[lg + 1], D = (a, b) => h("div", {}, h("dt", {}, a), h("dd", {}, b));
    const lad = h("div", { cls: "lad" }, QC.LEAGUE.map((l, i) => h("button", { type: "button", cls: i === lg ? "now" : i < lg ? "past" : "", "aria-haspopup": "dialog", "aria-label": `${lgN(i)}，${i === lg ? "目前 " + sv.pts : l.at} 分，看這個聯盟的對手`, onclick: () => { QM.snd("tap"); foeBox(i); } }, h("b", {}, lgN(i)), h("span", {}, i === lg ? sv.pts + " 分" : l.at), h("i", {}))));
    // 同一季每個聯盟只送一次:掉下來再升回去不送,所以只在還沒領過時顯示
    const up = !nx ? h("p", { cls: "goal" }, "你已經在最高的聯盟") : [h("p", { cls: "goal" }, "再 ", h("b", {}, nx.at - sv.pts), ` 分升到${nx.n}`), h("i", { cls: "upb", style: `--v:${Math.max(0, Math.min(1, (sv.pts - L.at) / (nx.at - L.at))) * 100}%` }), sv.up > lg ? null : h("p", { cls: "gift e wide" }, h("small", {}, "升級送"), h("b", {}, `菁英 ${QC.UPTK} 抽`))];
    const pw = Math.round((U() - 68) / 4) - 8, card = (k, f, dis, t, ...l) => B([scene(pw, { spar: 158, bat: 94, derby: 126, wkd: 126 }[k] || 272, ART[k], .1, .06), h("span", {}, t), ...l.filter(Boolean).map(x => h("small", x.className === "nxf" ? { cls: "nxs" } : {}, x))], f, "pick3" + (k === "duel" ? " start" : ""), { disabled: dis });   // 圖照按鈕的實際寬度畫,才不會裁到人
    const foe = foeNow(), wt = QC.nextTk(sv, true), pl = QC.palLeft(sv), dk = QC.derbyOf(sv, QT.now()).k, dt = h("span", { cls: "dyt" }), tk = () => { if (QT.now() >= QC.dyWeekEnd(dk)) return go("play", true); dt.textContent = "倒數 " + dyLeft(dk); if (QT.now() >= (wk.on ? wk.end : wk.at)) return go("play", true); wt2.textContent = wkT(wk); }, wk = QC.wkend(QT.now()), wt2 = h("span", { cls: "dyt" }); dt.textContent = "倒數 " + dyLeft(dk); wt2.textContent = wkT(wk); tmr = setInterval(tk, 1000);
    return [topbar("出戰", h("dl", { cls: "mini" }, D("戰績", g ? `${sv.rec.w}-${sv.rec.l}-${sv.rec.d}` : "–"), D("打擊率", n("ab") ? QC.fmtAvg(n("avg")) : "–"), D("防禦率", n("out") ? n("era").toFixed(2) : "–")), g || sv.hist.length ? B("球員成績", () => recBox(!g), "sm") : null, B("分享隊伍", () => shareTeam(), "sm"), h("span", { cls: "tk" }, "賽季剩 " + left(QC.seasonEnd(sv.season)))), h("div", { cls: "body side ply" }, lad,
      h("div", { cls: "info" }, h("div", { cls: "togo" }, up), questStrip()),
      h("div", { cls: "cards3" }, h("div", { cls: "two2 vs2" }, card("spar", () => foeList(), !!err, "指定對戰", "挑戰其他玩家的戰隊", h("span", { cls: "wtk" }, "週冠軍送菁英 ", h("b", {}, `${QC.IMGWK.top[0]} 抽`))), card("bat", () => askPrac(), !!palErr(), "練習")), h("div", { cls: "two2" }, card("derby", askDerby, !!err, "全壘打大賽", dt), card("wkd", askWk, !!err, "週末限定賽", wk.on ? h("span", { cls: "wtk" }, wk.r.n + "・", wt2) : wt2)), card("co", () => resume() || askTired(() => go("co")), !!err, "搭檔積分賽", "跟朋友輪流投打", ...(pl.g || pl.e ? [h("span", { cls: "wtk" }, pl.g ? "打完再送 " : "打贏送菁英 ", h("b", {}, `${pl.g || pl.e} 抽`)), pl.g && pl.e ? `打贏加菁英 ${pl.e} 抽` : "今天限一次"] : ["兩人都拿完整積分"])),
        err ? card("duel", () => go("team"), false, "補滿先發名單", err) : card("duel", () => solo(true), false, "積分賽", foe && h("span", { cls: "nxf" }, foe.live ? "還沒打完：" : "下一場：", h("b", {}, foe.name)), `贏 +${L.win}・輸 -${L.lose} 分`, winTag("贏了拿 ", wt), wt.e ? `其中菁英 ${wt.e} 抽` : `輸了也有 ${QC.nextTk(sv, false).g} 抽`)))];
  };
  // 歷季成績:每一季結算時存下來的,最多 12 季,新的在上面
  function histBox() {
    const pick = (x, f) => Number.isFinite(x) ? f(x) : "–"; if (!sv.hist.length) return [h("p", { style: "margin:18px 0" }, "還沒有歷季成績。每一季結束時，那一季的成績會留在這裡。")];
    return [h("table", {}, h("tr", {}, ["賽季", "聯盟", "積分", "戰績", "打擊率", "防禦率", "全壘打", "盜壘"].map(x => h("th", {}, x))), sv.hist.map(z => h("tr", {}, [QC.seasonName(z.season), (QC.LEAGUE[z.league] || QC.LEAGUE[0]).n, h("b", {}, z.pts), `${z.w}-${z.l}-${z.d}`, pick(z.avg, QC.fmtAvg), pick(z.era, x => x.toFixed(2)), pick(z.hr, String), pick(z.sb, String)].map(x => h("td", {}, x)))))];
  }
  function recBox(old) {
    const tab = (o, t) => B(t, () => recBox(o), "sm" + (o === !!old ? " on" : ""), { "aria-pressed": String(o === !!old) }), head = h("div", { cls: "row", style: "margin:0 0 12px;justify-content:flex-start" }, h("h2", { style: "margin:0 8px 0 0" }, "球員成績"), tab(false, "本季"), tab(true, "歷季成績")), foot = h("div", { cls: "row" }, BK("關閉", close, "go"), B("分享隊伍", () => shareTeam(() => recBox(old)))), g = sv.rec.w + sv.rec.l + sv.rec.d;
    if (old || !g) return modal(h("div", { cls: "box", style: "width:760px" }, head, old ? histBox() : h("p", { style: "margin:18px 0" }, "本季還沒打過積分賽。"), foot));
    const t = QC.teamStat(sv.rec), l = Object.entries(sv.rec.p).map(([p, q]) => ({ p: P({ p }), q, r: QC.rates(q) })), bt = l.filter(x => x.p.pos !== "P").sort((a, b) => b.r.avg - a.r.avg).slice(0, 9), pt = l.filter(x => x.p.pos === "P").slice(0, 3), n = (q, k) => q[k] || 0, td = a => h("tr", {}, a.map(x => h("td", {}, x))), th = a => h("tr", {}, a.map(x => h("th", {}, x)));
    modal(h("div", { cls: "box", style: "width:760px" }, head, h("dl", { cls: "nums team" }, [["全壘打", n(t, "hr")], ["上壘率", n(t, "ab") ? QC.fmtAvg(n(t, "obp")) : "–"], ["盜壘", `${n(t, "sb")}/${n(t, "sb") + n(t, "cs")}`], ["三振", n(t, "pso")], ["失誤率", n(t, "ch") ? (n(t, "err") * 100).toFixed(1) + "%" : "–"]].map(x => h("div", {}, h("dt", {}, "全隊" + x[0]), h("dd", {}, x[1])))), h("table", {}, th(["打者", "打擊率", "打數", "安打", "全壘打", "打點", "盜壘", "失誤率"]), bt.map(x => td([x.p.name, QC.fmtAvg(x.r.avg), n(x.q, "ab"), n(x.q, "h"), n(x.q, "hr"), n(x.q, "rbi"), n(x.q, "sb"), n(x.q, "ch") ? (x.r.err * 100).toFixed(1) + "%" : "–"]))), pt.length ? h("table", { style: "margin-top:10px" }, th(["投手", "防禦率", "局數", "三振", "保送", "被安打"]), pt.map(x => td([x.p.name, x.r.era.toFixed(2), Math.floor(n(x.q, "out") / 3) + "." + n(x.q, "out") % 3, n(x.q, "pso"), n(x.q, "pbb"), n(x.q, "ph")]))) : null, foot));
  }
  // 比賽球場:戶外有風、下雨會影響比賽(QC 的 m.wx),連線比賽只換畫面。0 每場輪流、1 台北大巨蛋、2 戶外;last 是上一場有沒有在巨蛋,n、r 是戶外的晚上和下雨。接著打的比賽(有 pk)全部沿用
  const PARK = "qbPark", PARKN = ["輪流", "大巨蛋", "戶外"], parkGet = () => { try { const p = JSON.parse(localStorage.getItem(PARK)); return { m: [0, 1, 2].includes(p.m) ? p.m : 0, last: p.last ? 1 : 0, n: p.n ? 1 : 0, r: p.r ? 1 : 0 }; } catch (_) { return { m: 0, last: 0 }; } }, parkPut = p => { try { localStorage.setItem(PARK, JSON.stringify(p)); } catch (_) {} };
  const parkNext = keep => { const p = parkGet(); p.last = p.m ? +(p.m === 1) : keep ? p.last : 1 - p.last; if (!keep) { p.n = +(Math.random() < .45); p.r = +(Math.random() < .28); } parkPut(p); return { dome: !!p.last, night: !!p.n, rain: !!p.r }; };
  const use1 = n => { if (window.used) used("qball", n); };   // 使用次數統計(usage.js),編號對應的名稱也在那裡
  let noStop = false;   // 連線中的比賽停不下來
  function enter(o) { if (locked()) return go("lock"); use1(o.img ? 13 : o.derby ? 4 : o.bp ? 3 : o.co ? 6 : o.net ? 7 : o.match && o.match.wk ? 5 : o.onSave ? 1 : 2); cancelAnimationFrame(homeRaf); clearInterval(tmr); $("screen").hidden = true; $("match").hidden = false; noStop = !!(o.net || o.co); $("pz").textContent = noStop ? "選單" : "暫停"; guard.start(); QM.start({ canvas: $("field"), box: $("mctl"), w: W, ...parkNext(!!o.pk), ...o }); }
  function leave(k) { shut(); tick(); go(k); }
  function shut() { QM.stop(); guard.stop(); QS.music("home"); $("match").hidden = true; $("screen").hidden = false; }
  function halt() { if (!QM.live()) return; if (ctx && ctx.net) { ctx.net.onclose = null; ctx.net.close(); } close(); shut(); }   // 換成別的存檔、被別的裝置接手:比賽直接停,不算成績
  // ---------- 積分賽打到一半離開:進度存在這台裝置(LIVE),下次打開遊戲問要不要接著打 ----------
  // 存檔裡只記 sv.live(1 是單人,搭檔賽是打的聯盟 + 2)和 sv.lid(這一場的編號),編號對得上才能接。i:{ me, lg, co, own }
  // sv.l0:這一場還沒投出第一球,[聯盟, 對手](搭檔賽的客人是 []);第一球出手就刪掉。還在的時候離開、關掉遊戲都當作沒打過(callOff)
  const LIVE = "qballLive"; const liveGet = () => { try { const d = JSON.parse(localStorage.getItem(LIVE)); return d && sv && sv.live && d.id === sv.lid && QC.loadMatch(d.m) && d.i && (d.i.me === 0 || d.i.me === 1) && QC.LEAGUE[d.i.lg] ? d : null; } catch (_) { return null; } };
  const liveSet = i => (m, pk) => { try { localStorage.setItem(LIVE, JSON.stringify({ id: sv.lid, i, m: QC.packMatch(m), pk })); } catch (_) {} };
  function liveEnd() { delete sv.live; delete sv.lid; delete sv.ld; delete sv.l0; try { localStorage.removeItem(LIVE); } catch (_) {} }
  function callOff() { const [lg, t] = sv.l0; if (t != null) QC.unFoe(sv, lg, t); liveEnd(); save(); }
  const liveNew = (v, foe) => { sv.live = v; sv.l0 = foe || []; sv.lid = R().toString(36).slice(2, 10); sv.ld = DEV; save(); }, rname = i => (i.co ? "搭檔積分賽・" : "積分賽・") + QC.LEAGUE[i.lg].n;
  function ranked(M, i, o) {                                          // 開打一場積分賽(新的、接著打的都走這裡)。o:搭檔賽的連線、打完之後的按鈕
    const { again, bye, pk, ...x } = o; enter({ match: M, me: i.me, lg: i.lg, pk, title: rname(i), onSave: liveSet(i), onFirst: () => { if (sv.l0) { delete sv.l0; save(); } }, rec: i.co ? null : imgOf(), ...x, onEnd: M => done(M, i, again, bye) });
  }
  function done(M, i, again, bye) { liveEnd(); use1(9); if (!i.co) imgOf().g++; const r = QC.addResult(sv, M, i.me, i.own, i.co ? i.lg : null); if (i.co) palGift(r, i.pal, r.w === "w"); save(); clearTimeout(dirty); cloudSave(); leave("play"); result(M, i.me, r, again, bye); }
  // 有還沒打完的積分賽就跳出來問,回傳 true;進度不在這台裝置上回傳 false
  function resume() {
    if (sv.l0) { callOff(); return false; }
    const d = liveGet(); if (!d && sv.live && sv.ld && sv.ld !== DEV) { say("別的裝置有一場還沒打完", ["要接著打，請回到那台裝置。", "在這裡開新的一場，那一場就算輸。"], [BK("先不打", close, "go"), B("那場算輸", () => { close(); forfeit(); if (screen === "home" || screen === "play") go(screen, true); })]); return true; }
    if (!d) return false; const m = d.m, i = d.i, a = m.sides[i.me], b = m.sides[1 - i.me], id = d.id, ok = f => () => { close(); if (sv.lid !== id || QM.live()) return toast("這場比賽已經結束了"); f(); };
    if (m.over) { done(m, i, i.co ? null : () => solo(true)); return true; }
    say("上一場還沒打完", [rname(i) + `，${m.inn} 局${m.half ? "下" : "上"}`, h("div", { cls: "rsm" }, h("span", {}, a.name), h("b", {}, a.score), h("i", {}, "："), h("b", {}, b.score), h("span", {}, b.name)), h("p", { cls: "note" }, i.co ? "隊友那邊會自己打完，剩下的由你一個人打。" : "從離開的那一球接著打。")], [B("放棄，算輸", ok(() => { forfeit(); if (screen === "home" || screen === "play") go(screen, true); })), B("接著打", ok(() => { ctx = { rank: true, lv: i.lv }; ranked(m, i, { pk: d.pk, again: i.co ? null : () => solo(true) }); }), "go")]); return true;
  }
  // 練習戰、週末賽的對手:先挑還沒拿到隊徽的(只有升得上的聯盟才收得到),不然隨機
  const anyFoe = lg => { const l = QC.CLUB[lg] && lg <= QC.leagueOf(sv.pts) ? QC.badges(sv, lg).map((b, t) => b ? -1 : t).filter(t => t >= 0) : []; return l.length ? l[Math.floor(R() * l.length)] : QC.nextFoe({ team: sv.team }, lg, R); };
  // 有人累了:建議換休息夠的人,按一下全部換好就開打
  const enOf = c => P(c).pos === "P" ? QC.spEn(c) : QC.batEn(c), isLow = c => enOf(c) < (P(c).pos === "P" ? 100 : 70);
  function askTired(next) {
    const l = QC.lineError(sv) ? [] : QC.nextLine(sv); if (!l.length) return next(); const it = (c, t) => h("div", { cls: "spr" }, cardEl(c, 104), h("small", {}, t), h("b", { cls: isLow(c) ? "dn" : "up" }, `體力 ${enOf(c)}`)), one = l.length === 1, sm = c => h("span", {}, P(c).tag, h("b", { cls: isLow(c) ? "dn" : "up" }, enOf(c)));
    say(one ? `${l[0].k === "SP" ? "先發投手" : SHORT[l[0].k]}累了` : `${l.length} 位球員累了`, [one ? h("div", { cls: "sprs" }, it(l[0].a, "原本的"), h("i", {}, "→"), it(l[0].b, "建議換上")) : h("div", { cls: "sprl" }, h("p", { cls: "note" }, "數字是體力，建議這樣換："), h("div", {}, l.map(x => h("div", {}, h("em", {}, SHORT[x.k]), sm(x.a), h("i", {}, "→"), sm(x.b))))), h("p", { cls: "note" }, "沒上場會慢慢恢復，每週四 09:00 全部回滿。")],
      [B("照原本的", () => { close(); next(); }), B(one ? "換人上場" : "全部換上", () => { close(); l.forEach(x => QC.setSlot(sv, x.k, x.b.id)); save(); next(); }, "go")]);
  }
  function solo(rank, lv, ok) {
    if (rank && resume()) return; if (rank && !ok) return askTired(() => solo(rank, lv, 1)); const lg = rank ? QC.leagueOf(sv.pts) : lv, t = rank ? QC.nextFoe(sv, lg, R) : anyFoe(lg); const my = QC.ready(rank ? QC.squad(sv, 1) : QC.squad(QC.palTeam(sv)), R), npc = QC.npcSide(lg, t, R), me = R() < .5 ? 0 : 1, m = me ? QC.newMatch(npc, my) : QC.newMatch(my, npc); ctx = { rank, lv };
    if (rank) { liveNew(1, [lg, t]); return ranked(m, { me, lg }, { again: () => solo(true) }); }
    enter({ match: m, me, lg, rec: imgOf(), title: "練習戰・" + QC.LEAGUE[lg].n, onEnd: (M, me) => { imgOf().g++; QC.ac(sv, "bp"); const b = lg < QC.leagueOf(sv.pts) ? QC.badge(sv, M, me) : null; save(); leave("play"); result(M, me, b ? { bd: b, qs: [], xp: 0 } : null, () => solo(false, lv)); } });
  }
  // 練習:打擊練習和練習戰放同一個視窗,上面切換,記得上次開的是哪一個。
  // 練習戰先選聯盟;打擊練習從先發名單選打者(預設第 4 棒),聯盟和球種進場後再換
  let pracBat = false;
  function askPrac(bat = pracBat) {
    pracBat = bat; const tab = (v, t) => B(t, () => askPrac(v), "sm" + (v === bat ? " on" : ""), { "aria-pressed": String(v === bat) }), box = (...l) => modal(h("div", { cls: "box", style: "width:620px" }, h("div", { cls: "row", style: "margin:0 0 10px;justify-content:flex-start" }, h("h2", { style: "margin:0 8px 0 0" }, "練習"), tab(false, "練習戰"), tab(true, "打擊練習")), ...l));
    if (!bat) return box(h("p", { cls: "note" }, "選對手的聯盟，不算積分。已經升過的聯盟，打贏可以補收隊徽。"), h("div", { cls: "lgs" }, QC.LEAGUE.map((l, i) => B(l.n, () => { close(); solo(false, i); }, i === QC.leagueOf(sv.pts) ? "go" : ""))), h("div", { cls: "row" }, BK("取消", close), B("調整陣容", palEdit)));
    const l = QC.side(QC.palTeam(sv)).bats; let k = 3; const go2 = B("開始練習", () => { close(); practice(k); }, "go"), bs = l.map((b, i) => cardEl(b, 92, () => { k = i; mark(); })), mark = () => bs.forEach((b, i) => { b.classList.toggle("sel", i === k); b.setAttribute("aria-pressed", String(i === k)); }); mark();
    box(h("p", { cls: "note" }, "選一位打者。電腦會一直投，隨時可以離開；沒有獎勵，也不算成績。"), h("div", { cls: "bpick" }, bs.map((b, i) => h("div", {}, b, h("b", {}, `${i + 1} 棒`)))), h("div", { cls: "row" }, BK("取消", close), go2));
  }
  // ---------- 全壘打大賽:十個出局數內比全壘打數。每週四 09:00 重新開始,每一級的獎每週各送一次,前三名下週打開遊戲時另外送 ----------
  const dyGift = (k, v) => `${k === "e" ? "菁英" : "一般"} ${v} 抽`;
  const dyLeft = k => leftDay(QC.dyWeekEnd(k)), wkT = w => w.on ? "剩 " + left(w.end) : "週六 09:00 開放", leftDay = e => { const x = Math.max(0, e - QT.now()), d = Math.floor(x / 864e5), z = n => String(Math.floor(n)).padStart(2, "0"); return (d ? d + " 天 " : "") + `${z(x % 864e5 / 36e5)}:${z(x % 36e5 / 6e4)}:${z(x % 6e4 / 1e3)}`; };
  function askDerby() {
    const d = QC.derbyOf(sv, QT.now()), l = QC.side(sv).bats, pw = l.map(b => QC.stats(b).pow); let k = pw.indexOf(Math.max(...pw)); const bs = l.map((b, i) => cardEl(b, 74, () => { k = i; mark(); })), mark = () => bs.forEach((b, i) => { b.classList.toggle("sel", i === k); b.setAttribute("aria-pressed", String(i === k)); }); mark();
    modal(h("div", { cls: "box dybox", style: "width:800px" }, h("h2", {}, "全壘打大賽"), h("p", { cls: "note" }, `本週最佳 ${d.hr} 支。${QC.DERBY.outs} 個出局前能打幾支？沒打出全壘打、好球沒揮都算出局。打越多，球越快。`),
      h("div", { cls: "dyp" }, QC.DERBY.prize.map(([n, t, v], i) => h("div", { cls: (t === "e" ? "e" : "") + (d.ok[i] ? " ok" : "") }, h("b", {}, n + " 支"), h("span", {}, d.ok[i] ? "✓ 已拿到" : dyGift(t, v))))), h("p", { cls: "note" }, `每一級每週送一次，每週四 09:00 重置。每週前三名再送菁英 ${QC.DERBY.top.join("、")} 抽。`),
      h("div", { cls: "bpick" }, bs.map((b, i) => h("div", {}, b, h("b", {}, `力量 ${Math.round(pw[i])}`)))), h("div", { cls: "row" }, BK("取消", close), B("排行榜", () => { close(); st = {}; go("rank"); dyTab(); }), d.hr ? B("挑戰朋友", () => shareDerby({ ...d, name: sv.name, team: sv.team, ...best1(d.p) }, askDerby)) : null, B("開始", () => { close(); derby(k); }, "go"))));
  }
  // ---------- 週末限定賽:對手是目前聯盟的球隊,特別規則兩隊都適用。不算積分和成績,前三場勝利有獎 ----------
  function askWk() {
    const w = QC.wkend(QT.now()), n = QC.wkOf(sv, QT.now()).w;
    modal(h("div", { cls: "box dybox", style: "width:600px" }, h("h2", {}, "週末限定賽"), h("p", { cls: "wkr" }, h("b", {}, w.r.n), h("span", {}, w.r.t + "，兩隊都一樣")), h("div", { cls: "dyp", style: "grid-template-columns:repeat(3,1fr)" }, QC.WKP.map(([k, v], i) => h("div", { cls: (k === "e" ? "e" : "") + (n > i ? " ok" : "") }, h("b", {}, `贏 ${i + 1} 場`), h("span", {}, n > i ? "✓ 已拿到" : dyGift(k, v))))), h("p", { cls: "note" }, "每週六 09:00 到週一 09:00 開放，規則每週不同。對手是你目前聯盟的球隊，不算積分，輸了也沒關係。"),
      h("div", { cls: "row" }, w.on ? BK("取消", close) : B("知道了", close, "go"), w.on ? B("開始", () => { close(); wkGo(); }, "go") : null)));
  }
  function wkGo() {
    const w = QC.wkend(QT.now()); if (!w.on) { go("play", true); return toast("週末限定賽結束了，下週六再來"); } QC.wkOf(sv, QT.now()); const lg = QC.leagueOf(sv.pts), my = QC.ready(QC.squad(sv), R), npc = QC.npcSide(lg, anyFoe(lg), R), me = R() < .5 ? 0 : 1, m = me ? QC.newMatch(npc, my) : QC.newMatch(my, npc); m.wk = w.r.k; ctx = {};
    enter({ match: m, me, lg, title: "週末限定賽・" + w.r.n, onEnd: (M, me) => { const win = M.sides[me].score > M.sides[1 - me].score, b = QC.badge(sv, M, me), qs = win ? QC.wkWin(sv) : []; save(); leave("play"); result(M, me, qs.length || b ? { bd: b, qs, xp: 0 } : null, wkGo); if (qs.length) QM.snd("good"); } });
  }
  const best1 = p => { const c = sv.cards.filter(c => c.p === p).sort((a, b) => QC.power(b) - QC.power(a))[0] || { p }; return { l: QC.lvOf(c), s: QC.starOf(c), c: c.c == null ? 1 : c.c }; };
  function derby(i) {
    let t; do t = Math.floor(R() * 6); while (t === sv.team); const m = QC.newMatch(QC.side(sv), QC.npcSide(2, t, R, 1)), cd = m.sides[0].bats[i]; m.sides[0].idx = i; ctx = { dy: 1 };
    enter({ match: m, me: 0, lg: 2, bp: 1, derby: 1, onEnd: o => {
      const z = QC.derbyEnd(sv, QT.now(), { ...o, p: cd.p }), d = sv.dy, nx = QC.DERBY.prize.find((q, i) => !d.ok[i]); save(); leave("play"); if (z.best) dyPush(); const sum = k => z.gets.reduce((a, q) => a + (q[1] === k ? q[2] : 0), 0);
      modal(h("div", { cls: "box", style: "width:640px;display:grid;grid-template-columns:170px 1fr;gap:22px" }, h("div", {}, cardEl(cd, 170)), h("div", {}, h("h2", {}, z.best ? "本週新紀錄！" : "全壘打大賽"), h("p", { cls: "dyr" }, h("b", {}, o.hr), " 支全壘打"), h("p", {}, o.far ? `最遠 ${o.far} 公尺` : "這次沒有打出去，再試一次！"),
        z.gets.length ? h("dl", { cls: "gains" }, [["一般抽卡", sum("g")], ["菁英抽卡", sum("e"), "e"]].filter(q => q[1]).map(([t, n, k]) => h("div", { cls: k || "" }, h("dt", {}, t), h("dd", {}, "+" + n)))) : null, h("p", { cls: "note" }, (z.best ? "" : `本週最佳 ${d.hr} 支。`) + (nx ? `打到 ${nx[0]} 支送${dyGift(nx[1], nx[2])}。` : "這週的獎都拿完了，再來比名次！")), h("div", { cls: "row" }, BK("回選單", close), B("再打一次", () => { close(); derby(i); }, o.hr ? "" : "go"), o.hr ? B("挑戰朋友", () => { const old = $("modal").firstChild; shareDerby({ ...o, p: cd.p, l: QC.lvOf(cd), s: QC.starOf(cd), c: cd.c, name: sv.name, team: sv.team }, () => modal(old)); }, "go") : null)))); if (z.gets.length) QM.snd("good");
    } });
  }
  // 排行榜用 s 排序:全壘打數 × 1000 + 最遠距離。送不上去(沒網路)就留著 up: 0,下次再送
  const dyRow = (s, d) => ({ name: s.name, team: s.team, hr: d.hr, far: d.far, s: d.hr * 1000 + d.far, p: d.p });
  async function dyPush() {
    const x = fbx(), d = sv && sv.dy; if (!x || !cloudReady || clash || !d || !d.hr || d.up) return; const F = x.F, s = sv, v = d.hr * 1000 + d.far;
    try { await limit(F.setDoc(F.doc(x.db, "qballDerby", String(d.k), "players", x.uid), { ...dyRow(s, d), at: F.serverTimestamp() }), 8000); if (sv === s && s.dy === d && d.hr * 1000 + d.far === v) { d.up = 1; save(); } } catch (_) {}
  }
  const dyTop = async (k, n) => { const x = fbx(), F = x.F, l = []; (await limit(F.getDocs(F.query(F.collection(x.db, "qballDerby", String(k), "players"), F.orderBy("s", "desc"), F.limit(n))), 8000)).forEach(d => l.push({ id: d.id, ...d.data() })); return l; };
  async function dyRun() {                                           // 打開遊戲時:補送成績,查上一週的名次、發前三名的獎
    if (!giftOk()) return false; const s = sv; QC.derbyOf(s, QT.now()); await dyPush(); if (s.dyp == null) return false; const k = s.dyp, l = await dyTop(k, 3); if (sv !== s || s.dyp !== k || QM.live()) return false;
    const i = l.findIndex(q => q.id === fbx().uid); delete s.dyp; if (i >= 0) s.tk.e += QC.DERBY.top[i]; save(); return i >= 0 && giftBox(`全壘打大賽第 ${i + 1} 名！`, `上週打出 ${l[i].hr} 支全壘打，恭喜！`, [["名次獎", QC.DERBY.top[i]]]);
  }
  function practice(i) {
    const lg = QC.leagueOf(sv.pts); let t; do t = Math.floor(R() * 6); while (t === sv.team); const m = QC.newMatch(QC.side(QC.palTeam(sv)), QC.npcSide(lg, t, R)); m.sides[0].idx = i; ctx = { bp: 1 }; enter({ match: m, me: 0, lg, bp: 1 });
  }
  let ctx = {};
  // 任務列,出戰頁和結算畫面都用:今天四個任務的進度,每日都完成了就換成每週的。r 是剛打完那場的結果(標出這場完成的),null 是練習戰,沒給是出戰頁
  function questStrip(r) {
    const all = QC.questNow(sv), day = all.filter(q => !q.wk), dn = day.filter(q => q.ok).length, wk = dn === day.length, l = wk ? all.filter(q => q.wk) : day, now = q => !!r && r.qs.some(x => x[0] === (q.wk ? "每週：" : "") + q.t), k = QC.QALL - dn, we = l.every(q => q.ok);
    const tip = r === null ? "打積分賽才會累計，練習戰不算" : wk ? (we ? "這週的獎勵都拿到了！" : `每個送菁英 ${QC.WEEKTK.one} 抽，全部完成再送 ${QC.WEEKTK.all} 抽`) : k > 0 ? `每個送一般 ${QC.DAYTK.one} 抽，再 ${k} 個加送菁英 ${QC.DAYTK.all} 抽` : `每個送一般 ${QC.DAYTK.one} 抽`;
    return h("section", { cls: "qstrip", "aria-label": wk ? "每週任務" : "每日任務" }, h("p", {}, h("b", {}, `${wk ? "每週" : "每日"}任務 ${l.filter(q => q.ok).length}/${l.length}`), h("span", {}, tip)), h("ul", {}, l.map(q => h("li", { cls: (q.ok ? "ok" : "") + (now(q) ? " fin" : q.one && r !== null ? " one" : ""), style: `--v:${q.ok ? 100 : q.v / q.n * 100}%` }, h("span", {}, q.t), h("b", {}, now(q) ? "完成！" : q.ok ? "✓" : q.one && r !== null ? (q.one === "w" ? "贏一場就完成" : "打一場就完成") : `${q.v}/${q.n}`)))));
  }
  const bdRow = b => { const k = kitOf(b.lg, b.t); return h("p", { cls: "bdr" }, canvas(38, 38, c => { c.beginPath(); c.arc(19, 19, 17, 0, 7); c.fillStyle = QB.TEAM[k].main; c.fill(); c.lineWidth = 3; c.strokeStyle = QB.INK; c.stroke(); QB.logo(c, 19, 19.5, 1.2, k); }), h("span", {}, "拿到", h("b", {}, QC.CLUB[b.lg].n[b.t]), "的隊徽"), h("small", {}, b.n === 6 ? lgN(b.lg) + "收滿，到成就領獎！" : `${lgN(b.lg)} ${b.n}/6`)); };
  function result(M, me, r, again, bye) {   // bye:搭檔賽按「回選單」時要離開連線
    const a = M.sides[me], b = M.sides[1 - me], box = Object.entries(M.box[me]).map(([p, q]) => ({ p: P({ p }), q })), sc = x => (x.q.h || 0) + (x.q.hr || 0) * 3 + (x.q.rbi || 0) * 2 + (x.q.sb || 0) + (x.q.pso || 0) * .8 + (x.q.out || 0) * .15 - (x.q.er || 0), best = box.sort((x, y) => sc(y) - sc(x))[0], w = a.score > b.score, row = s => h("tr", {}, h("td", {}, s.name), [0, 1, 2].map(i => h("td", {}, s.line[i] == null ? "–" : s.line[i])), h("td", {}, h("b", {}, s.score))), q = best.q;
    // 拿到的東西都用同一種格子,只寫總數;任務和升級只寫幾個,細節在出戰頁和隊伍頁看得到
    const tk = k => ((r && r.tk && r.tk[k]) || 0) + (r ? r.qs.reduce((t, x) => t + (x[1] === k ? x[2] : 0), 0) : 0), tiles = !r ? [] : [r.d != null && ["積分", r.d], tk("g") && ["一般抽卡", tk("g")], tk("e") && ["菁英抽卡", tk("e"), "e"], r.xp && ["球隊經驗", r.xp]].filter(Boolean);
    const extra = [r && r.net && ["兩人都登入 Google 才有好友獎勵", "含好友獎勵", "今天的好友獎勵已經拿過"][r.pal], r && r.lv && r.lv.length && `${r.lv.length} 位球員升級`, r && r.back && `${r.back} 位球員休假回來`].filter(Boolean).join("・");
    const bl = (best.p.pos === "P" ? [`${q.pso || 0} 三振`, `${q.er || 0} 失分`] : [`${q.ab || 0} 打數 ${q.h || 0} 安打`, q.hr && `${q.hr} 全壘打`]).filter(Boolean).join("・");
    const cd = [...a.all].find(c => c.p === best.p.i); modal(h("div", { cls: "box", style: "width:700px;display:grid;grid-template-columns:170px 1fr;gap:22px" }, h("div", {}, cardEl(cd, 170), h("p", { cls: "note", style: "text-align:center;margin-top:6px" }, "本場最佳球員", h("br"), h("b", {}, bl)), extra && r && r.bd ? h("p", { cls: "note", style: "text-align:center;margin-top:6px" }, extra) : null), h("div", {}, h("h2", {}, w ? "贏了！" : a.score < b.score ? "輸了" : "平手", r && r.up ? h("span", { cls: "upmsg" + (r.up < 0 ? " bad" : "") }, (r.up > 0 ? "升上" : "掉到") + QC.LEAGUE[QC.leagueOf(sv.pts)].n) : null), h("table", {}, h("tr", {}, ["", "1", "2", "3", "總分"].map(x => h("th", {}, x))), M.sides.map(row)), tiles.length ? h("dl", { cls: "gains" }, tiles.map(([t, n, k]) => h("div", { cls: k || "" }, h("dt", {}, t), h("dd", {}, (n < 0 ? "" : "+") + n)))) : null, r && r.bd ? bdRow(r.bd) : null, extra && !(r && r.bd) ? h("p", { cls: "note", style: "text-align:center" }, extra) : null, questStrip(r), h("div", { cls: "row" }, BK("回選單", () => { close(); if (bye) bye(); }), w && B("分享", () => { const old = $("modal").firstChild; shareBox({ ...inkOf(a.team), top: `${a.name} 贏球了！`, big: `${a.score}：${b.score}`, unit: "勝利", sub: bl, ask: "一起來打棒球！", cards: [cd] }, null, `我在職棒背號王以 ${a.score} 比 ${b.score} 贏球了！一起來玩！`, () => modal(old)); }), again && B("再打一場", () => { close(); again(); }, "go")))));
  }
  // 鍵盤對照表。Esc 暫停,再按一次繼續
  const KEYT = [["打擊", [["空白鍵", "巧打"], ["F", "強打"], ["D", "短打"], ["S", "盜壘"], ["C", "強迫取分"]]], ["投球", [["空白鍵", "投球"], ["1–6", "選球種"], ["F", "自動投球"], ["D", "守備站位"], ["A", "外吊球"], ["Q W E", "牽制一、二、三壘"], ["Z", "故意四壞"], ["X", "換投手，再按數字鍵選人"]]], ["都能用", [["方向鍵", "瞄準"], ["R", "ABS 挑戰"], ["Esc", "暫停、繼續"]]]];
  const keyBox = bp => h("div", { cls: "keys" }, (bp ? [["打擊", [...KEYT[0][1].slice(0, 3), ["1–7", "選球種"]]], ["都能用", [KEYT[2][1][0], KEYT[2][1][2]]]] : KEYT).map(([t, l]) => h("section", {}, h("strong", {}, t), h("dl", {}, l.map(([k, d]) => h("div", {}, h("dt", {}, k.split(" ").map(x => h("kbd", {}, x))), h("dd", {}, d)))))));
  // 右上角的「暫停」:離開也在裡面。好友對戰、搭檔賽停不下來,按鈕改叫「選單」,打開時比賽照樣進行
  let pzBox = null; const goOn = () => B(ctx.bp ? "繼續練習" : "繼續比賽", () => { close(); QM.hold(false); }, "go");
  $("pz").addEventListener("click", () => { const n = noStop; QM.hold(true); pzBox = say(n ? "選單" : "暫停中", [n ? "連線比賽不能暫停，比賽還在進行。" : null, QM.kb() && !ctx.dy && !n ? keyBox(ctx.bp) : null, h("div", { cls: "vols" }, n ? null : paceRow(), volBox())].filter(Boolean), [BK("離開", askQuit, "", { id: "quit" }), goOn()]); });
  // 離開前再問一次,說明會怎麼算;打擊練習沒有成績,直接離開
  function askQuit() {
    if (ctx.bp) return leave("play");
    if (ctx.dy) { pzBox = say(ctx.dare ? "離開挑戰？" : "離開大賽？", "現在離開，這次不算成績。", [BK("離開", () => { close(); if (ctx.dare) dareOut(); else leave("play"); }), goOn()]); return; }
    const net = ctx.net, free = ctx.rank && sv.l0;
    pzBox = say("離開比賽？", free ? "還沒投出第一球，離開不算輸，不扣體力積分。" + (ctx.co ? "這場會由隊友自己打。" : "") : ctx.co ? "中途離開算你輸，剩下的由隊友打完。" : ctx.rank ? "按離開會算輸。想先休息的話，直接關掉遊戲就好，下次進來可以接著打。" : net ? "離開後連線會中斷。" : "這場比賽不會留下紀錄。",
      [BK("離開", () => { close(); if (free && !sv.l0) return askQuit(); if (free) { callOff(); toast("還沒開打，這場不算"); } else if (ctx.rank) { forfeit(); } if (net) { net.onclose = null; net.close(); } leave(net && !ctx.co ? "vs" : "play"); }), goOn()]);
  }
  function forfeit() { const d = liveGet(); if (d) QC.tire(sv, d.m.sides[d.i.me], d.i.own); const lz = sv.live > 1 ? Math.min(4, sv.live - 2) : QC.leagueOf(sv.pts); liveEnd(); const l = QC.LEAGUE[lz].lose; sv.pts = Math.max(0, sv.pts - l); sv.rec.l++; QC.acRun(sv, false); save(); toast(`中途離開算輸，積分 -${l}`); }

  // ---------- 分享 ----------
  // 先把圖做好才打開按鈕:手機的分享一定要在點下去的當下叫出來,中間不能等。關掉後回到 after
  const inkOf = t => { const T = col(t); return { bg: T.dark, ray: T.main }; };
  function shareBox(o, d, text, after, x) {                          // x:{ url, t, p } 換成別的連結和說明(戰隊挑戰)
    const url = x ? x.url : QSH.link(d, gUser() && fbx() ? fbx().uid : ""), img = h("img", { cls: "shimg", alt: "分享圖", width: 330, height: 330 }), msg = h("p", { cls: "note", role: "status" }, "圖片製作中…"); let file = null, src = "";
    const end = () => { if (src) URL.revokeObjectURL(src); close(); if (after) after(); }, copy = async () => { try { await navigator.clipboard.writeText(text + "\n" + url); toast("已複製，貼給朋友就可以了"); } catch (_) { box2.hidden = false; box2.focus(); box2.select(); msg.textContent = "請長按下面的連結來複製。"; } };
    const box2 = h("input", { type: "text", readonly: "", "aria-label": "連結", hidden: "", onfocus: () => box2.select() }); box2.hidden = true; box2.value = url;
    const go1 = B("分享", async () => {
      if (!navigator.share) return copy(); const a = { title: "職棒背號王", text: text + "\n" + url };
      try { await navigator.share(file && navigator.canShare && navigator.canShare({ files: [file] }) ? { ...a, files: [file] } : { title: a.title, text, url }); } catch (e) { if (e && e.name !== "AbortError") copy(); }   // 有圖時連結寫在文字裡,有些 App 收到圖就不理網址欄
    }, "go", { disabled: true }), keepB = B("存圖片", () => { const a = h("a", { href: src, download: "職棒背號王.png" }); document.body.append(a); a.click(); a.remove(); }, "", { disabled: true });
    const root = modal(h("div", { cls: "box shbox" }, img, h("div", {}, h("h2", {}, x ? x.t : d ? "挑戰朋友" : "分享給朋友"), h("p", {}, x ? x.p : d ? "朋友點連結就能直接打，用同一位球員跟你比全壘打數。" : "圖片上有 QR 碼，朋友掃描就能玩。"), msg, box2, h("div", { cls: "row" }, BK("關閉", end), go1, B("複製連結", copy), keepB))));
    if (!navigator.share) { go1.hidden = true; }
    (async () => {
      try { await limit(document.fonts.load("900 40px Huninn", QSH.words(o) + o.cards.map(c => P(c).tag).join("")), 3000); } catch (_) {}
      let qr = null; try { qr = (await import("./duel/qr.js")).qrCanvas(url, 1); } catch (_) {}
      try { const k = document.createElement("canvas"); k.width = k.height = QSH.SIZE; (o.team ? QSH.paintTeam : o.grid ? QSH.paintPull : QSH.paint)(k.getContext("2d"), o, paintCard, qr); const b = await new Promise(f => k.toBlob(f, "image/png")); if (!root.isConnected) return; file = new File([b], "qball.png", { type: "image/png" }); src = URL.createObjectURL(b); img.src = src; msg.textContent = phone() ? "也可以長按圖片來儲存。" : ""; keepB.disabled = false; } catch (_) { msg.textContent = "圖片做不出來，還是可以分享連結。"; img.hidden = true; }
      go1.disabled = false;
    })();
  }
  // 推薦連結和朋友註冊能拿到的菁英抽。訪客沒有推薦碼,朋友只拿得到註冊禮
  const invite = () => { const x = gUser() && fbx(); return { url: QSH.link(null, x ? x.uid : ""), gift: QC.REGTK + (x ? QC.REFTK : 0) }; };
  // 抽卡結果:抽到 SSR、UR 或只抽一張時放大那張卡,其他把整次抽到的卡排在一起,稀有的在前面
  function sharePull(cs, after) {
    use1(29); const { gift, url } = invite(), l = cs.map(c => ({ ...c, lk: 0 })).sort((a, b) => P(b).r - P(a).r || QC.power(b) - QC.power(a)), top = P(l[0]).r, hi = l.filter(c => P(c).r === top), RN = QC.RAR[top], n = l.length, grid = n > 1 && top < 3, names = hi.slice(0, 3).map(c => P(c).name).join("、") + (hi.length > 3 ? ` 等 ${hi.length} 位` : "");
    const sum = QC.RAR.map((t, r) => [t, l.filter(c => P(c).r === r).length]).reverse().filter(q => q[1]).map(q => `${q[0]} ${q[1]} 張`).join("・");
    shareBox({ ...(top > 2 ? { bg: "#5a2bb0", ray: "#6f3dcc" } : { bg: FR[top][2], ray: tint(FR[top][2], FR[top][0], .35) }), top: grid ? `${sv.name} 抽了 ${n} 次` : `${sv.name} 抽到了！`, big: RN, unit: hi.length > 1 ? `一次 ${hi.length} 張` : P(hi[0]).name, sub: grid ? sum : `能力 ${Math.max(...hi.map(QC.power))}`, ask: `註冊就送菁英抽 ${gift} 次！`, cards: grid ? l : hi, grid, hot: hi.length < n ? hi.length : 0 }, null,
      `我在職棒背號王${n > 1 ? `抽了 ${n} 次，` : ""}抽到 ${RN} ${names}！\n🎁 透過這個連結註冊，就送菁英抽 ${gift} 次！`, after, { url, t: "分享抽卡結果", p: `朋友掃 QR 碼或點連結註冊，送菁英抽 ${gift} 次。` });
  }
  // 隊伍和戰績:先發 11 人加本季成績。z:{ r, all, old } 是排行榜上自己的那一筆,圖片照榜上的資料畫,上一季也一樣
  function shareTeam(after, z) {
    use1(28); if (z) return shareRow(after, z); const t = QC.teamStat(sv.rec), n = k => t[k] || 0, r = sv.rec, g = r.w + r.l + r.d, L = QC.lineCards(sv), at = k => { const c = L[QC.SLOTS.indexOf(k)]; return c ? { ...c, lk: 0 } : null; }, lg = QC.LEAGUE[QC.leagueOf(sv.pts)].n;
    const team = [...sv.bat.map((k, i) => ({ t: i + 1 + "棒", k: SHORT[k], c: at(k) })), ...["SP", "RP"].map(k => ({ t: "投手", k: SHORT[k], c: at(k) }))];
    teamBox(after, { name: sv.name, t: sv.team, team, lg, pts: sv.pts, when: "本季", rec: g ? [r.w, r.l, r.d] : null, avg: n("ab") ? QC.fmtAvg(n("avg")) : "–", era: n("out") ? n("era").toFixed(2) : "–", hr: n("hr") });
  }
  function shareRow(after, { r, all, old }) {
    const team = all.map((c, i) => ({ t: i < 9 ? i + 1 + "棒" : "投手", k: SHORT[c.pos], c })), pts = +r.pts || 0;
    teamBox(after, { name: QC.cleanName(r.name) || "我", t: QC.TEAMS[r.team] ? r.team : 0, team, lg: QC.LEAGUE[QC.leagueOf(pts)].n, pts, when: old ? "上季" : "本季", rec: [r.w | 0, r.l | 0, r.d | 0], avg: QC.fmtAvg(+r.avg || 0), era: (+r.era || 0).toFixed(2), hr: r.hr | 0 });
  }
  function teamBox(after, o) {
    const { gift, url } = invite(), { team, rec } = o, wl = rec && `${rec[0]} 勝 ${rec[1]} 敗` + (rec[2] ? ` ${rec[2]} 和` : ""), nums = [[o.lg, o.pts + " 分"], [o.when + "戰績", rec ? rec.join("-") : "–"], ["打擊率", o.avg], ["防禦率", o.era], ["全壘打", rec ? String(o.hr) : "–"]];
    shareBox({ ...inkOf(o.t), top: `${o.name} 的隊伍`, ask: `註冊就送菁英抽 ${gift} 次！`, cards: team.map(z => z.c).filter(Boolean), team, nums }, null, `這是我在職棒背號王的隊伍！${o.lg} ${o.pts} 分${rec ? `，${o.when} ${wl}` : ""}。\n🎁 透過這個連結註冊，就送菁英抽 ${gift} 次！`, after, { url, t: "分享我的隊伍", p: `朋友掃 QR 碼或點連結註冊，送菁英抽 ${gift} 次。` });
  }
  const shareDerby = (d, after) => shareBox({ ...inkOf(d.team), top: `${d.name} 的全壘打大賽`, big: String(d.hr), unit: "支全壘打", sub: `最遠 ${d.far} 公尺`, ask: "你能贏過我嗎？", cards: [{ p: d.p, l: d.l, s: d.s }] }, d, `我在職棒背號王的全壘打大賽打了 ${d.hr} 支，最遠 ${d.far} 公尺。用同一位球員，你能贏過我嗎？`, after);
  // 接受朋友的挑戰:還沒有球隊的人也能直接打。用對方的那張卡,不算每週成績、沒有獎
  // ---------- 玩家的戰隊(指定對戰,以前叫「分身」,程式裡叫 img):單人打電腦(積分賽、練習戰)時記下習慣(sv.img),打滿 QC.IMG.min 場就放上雲端(qballImg) ----------
  // 別人從排行榜或分享連結挑戰,電腦照著這些習慣打。結果寫在被挑戰者的 qballImg/{他}/vs/{挑戰者},只算挑戰戰績,不影響積分、體力
  const imgOf = () => sv.img || (sv.img = QC.newImg()); let imgK = "";
  async function imgPut(x) {
    const s = sv, line = JSON.stringify(QC.side(s)), k = [s.img.g, s.name, s.team, s.pts, line].join("|"); if (k === imgK) return;
    try { await x.F.setDoc(x.F.doc(x.db, "qballImg", x.uid), { name: s.name, team: s.team, pts: s.pts, line, img: QC.imgPack(s.img), g: s.img.g, at: x.F.serverTimestamp() }); imgK = k; } catch (_) {}
  }
  const jparse = t => { try { return JSON.parse(t); } catch (_) { return null; } };
  async function imgLoad(uid) {
    const x = fbx(); if (!x) throw 0; const d = await limit(x.F.getDoc(x.F.doc(x.db, "qballImg", uid)), 8000); return d.exists() ? imgRead(uid, d.data()) : null;
  }
  function imgRead(uid, r) {
    const side = QC.cleanSide(jparse(r.line)), img = QC.cleanImg(jparse(r.img));
    return side && QC.imgReady(img) ? { uid, name: QC.cleanName(r.name) || "玩家", pts: Math.max(0, +r.pts || 0), side, img } : null;
  }
  // 戰隊學到的習慣,寫成幾句話
  function imgSay(o) {
    const pc = v => Math.round(v * 100) + "%", n = o.dt[2], mu = n ? o.dt[0] / n : 0, sd = n > 1 ? Math.sqrt(Math.max(0, o.dt[1] / n - mu * mu)) : 0, ty = o.ti.reduce((a, b) => a + b, 0), at = o.loc.reduce((a, b) => a + b, 0), edge = at ? o.loc.reduce((a, v, i) => a + ([0, 4].includes(i % 5) || i < 5 || i > 19 ? v : 0), 0) / at : 0;
    return [`打擊：好球揮棒 ${pc(QC.imgRate(o, "zs", .7))}、壞球追打 ${pc(QC.imgRate(o, "os", .3))}、強打 ${pc(QC.imgRate(o, "big", .35))}` + (n ? `，揮棒時機平均${mu < 0 ? "早" : "晚"} ${(Math.abs(mu) / 1000).toFixed(2)} 秒、誤差 ${(sd / 1000).toFixed(2)} 秒` : ""),
      `投球：` + (ty ? `主力球占 ${pc(o.ti[0] / ty)}` : "還沒有投球紀錄") + (at ? `、投到好球帶外圍 ${pc(edge)}` : ""),
      `戰術：盜壘 ${pc(QC.imgRate(o, "st", .03))}、短打 ${pc(QC.imgRate(o, "bt", .05))}、牽制 ${pc(QC.imgRate(o, "pk", .02))}、趨前防守 ${pc(QC.imgRate(o, "di", .3))}（有機會的時候）`];
  }
  // 指定對戰:列出最近有上線的玩家,積分跟自己接近的排前面。清單留一分鐘,從對手資料按返回不用重讀
  let foesAt = 0, foesL = null, foesU = "";
  async function imgFoes() {
    const x = fbx(); if (!x) throw 0; if (foesL && foesU === x.uid && Date.now() - foesAt < 6e4) return foesL; const F = x.F, l = [];
    (await limit(F.getDocs(F.query(F.collection(x.db, "qballImg"), F.orderBy("at", "desc"), F.limit(40))), 8000)).forEach(d => { if (d.id === x.uid) return; const r = d.data(), g = imgRead(d.id, r); if (g) l.push({ uid: g.uid, name: g.name, pts: g.pts, team: QC.TEAMS[r.team] ? r.team : 0 }); });
    foesL = l; foesU = x.uid; foesAt = Date.now(); return l;
  }
  async function foeList() {
    const T = QC.IMGWK.top, list = h("div", { cls: "vsl", tabindex: 0 }, h("p", { cls: "note" }, "讀取對手中…")), row = (t, x) => h("p", {}, h("b", {}, t), h("span", {}, x));
    modal(h("div", { cls: "box vsbox" }, h("h2", {}, "指定對戰"), h("div", { cls: "vsi" }, row("目標", "打贏其他玩家領軍的戰隊。電腦會照那位玩家的打法出賽，不影響積分。"), row("獎勵", `你的戰隊也會被別人挑戰，每週一 09:00 比勝率：第 1 名送菁英 ${T[0]} 抽，第 2～${T.length} 名送菁英 ${T[1]} 抽。`)), list, h("div", { cls: "row" }, BK("關閉", close, "go"), B("我的戰隊", () => imgMine(foeList)))));
    try { const l = (await imgFoes()).slice().sort((a, b) => Math.abs(a.pts - sv.pts) - Math.abs(b.pts - sv.pts)); if (!list.isConnected) return;
      list.replaceChildren(l.length ? h("table", {}, h("tr", {}, ["玩家", "球隊", "聯盟", "積分", ""].map(t => h("th", {}, t))), l.map(g => h("tr", {}, h("td", {}, h("b", {}, g.name)), h("td", {}, QC.TEAMS[g.team].n), h("td", {}, lgN(QC.leagueOf(g.pts))), h("td", {}, g.pts), h("td", {}, B("挑戰", () => imgAsk(g.uid, foeList), "sm", { "aria-label": `挑戰 ${g.name} 的戰隊` }))))) : h("p", { cls: "note" }, "現在還沒有可以挑戰的戰隊，晚點再來看看。"));
    } catch (_) { if (list.isConnected) list.replaceChildren(h("p", { cls: "note" }, "對手名單連不上，請稍後再試。")); }
  }
  async function imgAsk(uid, back) {
    const x = fbx(); if (!sv) return toast("先建立球隊才能挑戰"); if (x && x.uid === uid) return imgMine(back); if (!x) return toast("連不上雲端，請稍後再試"); let g = null; toast("讀取戰隊中…");
    try { g = await imgLoad(uid); } catch (_) { return toast("連不上雲端，請稍後再試"); } if (QM.live()) return;
    if (!g) return say("戰隊還沒成軍", `這位玩家打電腦還不到 ${QC.IMG.min} 場，還不能挑戰。`, [back ? BK("返回", back, "go") : B("好", close, "go")]);
    const lg = QC.leagueOf(g.pts), wk = await imgWkCan(g).catch(() => ""); if (QM.live()) return; say(`挑戰 ${g.name} 的戰隊`, [`${QC.LEAGUE[lg].n}・${g.pts} 分・累積 ${g.img.g} 場`, "電腦會照這位玩家平常的打法出賽：", h("ul", { cls: "note" }, imgSay(g.img).map(t => h("li", {}, t))), h("p", { cls: "note" }, "只算挑戰戰績，不影響積分和球員體力。" + (wk === true ? "這場會算進戰隊的每週排名。" : wk || ""))], [BK(back ? "返回" : "先不要", back || close), B("開始挑戰", () => { close(); imgGo(g); }, "go")]);
  }
  function imgGo(g) {
    const my = QC.ready(QC.squad(sv), R), op = QC.ready({ ...JSON.parse(JSON.stringify(g.side)), name: (g.name + "戰隊").slice(0, 10) }, R), me = R() < .5 ? 0 : 1, lg = QC.leagueOf(g.pts), m = me ? QC.newMatch(op, my) : QC.newMatch(my, op); ctx = {};
    const wk = imgWkGo(g); enter({ match: m, me, lg, img: g.img, title: "指定對戰・" + g.name, onEnd: (M, me) => { const a = M.sides[me].score, b = M.sides[1 - me].score, k = a > b ? "w" : a < b ? "l" : "d"; imgVs(g, k); wk.then(o => o && imgWkEnd(g, o, k)); leave("play"); result(M, me, null, () => imgGo(g)); } });
  }
  async function imgVs(g, k) {                                       // 挑戰者自己記一份,也寫給被挑戰的人看
    const o = sv.imgRec = sv.imgRec || { w: 0, l: 0, d: 0 }; o[k]++; save(); const x = fbx(); if (!x) return; const F = x.F, r = F.doc(x.db, "qballImg", g.uid, "vs", x.uid);
    try { await limit(F.runTransaction(x.db, async q => { const c = await q.get(r), z = c.exists() ? c.data() : {}, n = v => Math.max(0, v | 0); q.set(r, { name: sv.name, w: n(z.w) + (k === "w"), l: n(z.l) + (k === "l"), d: n(z.d) + (k === "d"), at: F.serverTimestamp() }); }), 10000); } catch (_) {}
  }
  // ---------- 戰隊每週排名(防洗戰績的規則在 firestore.rules 的 qballImgWk,這裡先擋掉一定不會算的) ----------
  const wkP = (x, k, u, dy) => x.F.doc(x.db, "qballImgWk", String(k), "p", u + "_" + x.uid + "_" + dy), wkG = (x, k, u) => x.F.doc(x.db, "qballImgWk", String(k), "g", u);
  const imgWkWhy = () => !gUser() ? "綁定 Google 帳號後，挑戰才會算進戰隊的每週排名。" : sv.rec.w + sv.rec.l + sv.rec.d < QC.IMGWK.real ? `這一季打滿 ${QC.IMGWK.real} 場積分賽後，挑戰才會算進戰隊的每週排名。` : "";
  async function imgWkCan(g) {                                       // true:這場會算;字串:不算的原因
    const x = fbx(), why = imgWkWhy(); if (why) return why; const t = QT.now(), d = await limit(x.F.getDoc(wkP(x, QC.imgWeek(t), g.uid, QC.dayKey(t))), 6000).catch(() => null);
    return d && d.exists() ? "今天已經挑戰過這支戰隊，這場不算每週排名（每天只算一場，明天 09:00 後再來）。" : true;
  }
  async function imgWkGo(g) {                                        // 開打時佔今天的位子;失敗(今天打過了、資格不夠)就不算
    const x = fbx(); if (!x || imgWkWhy()) return null; const now = QT.now(), k = QC.imgWeek(now), dy = QC.dayKey(now);
    try { await limit(x.F.setDoc(wkP(x, k, g.uid, dy), { u: g.uid, c: x.uid, ss: QC.seasonKey(now), t0: x.F.serverTimestamp(), dy }), 8000); return { k, dy, t: now }; } catch (_) { return null; }
  }
  async function imgWkEnd(g, o, k) {
    const x = fbx(); if (!x) return; const F = x.F, gk = { w: "l", l: "w", d: "d" }[k], wait = o.t + QC.IMGWK.dur * 6e4 + 5000 - QT.now(); if (wait > 0) await new Promise(f => setTimeout(f, wait));
    try { await limit(F.runTransaction(x.db, async q => { const a = await q.get(wkG(x, o.k, g.uid)), z = a.exists() ? a.data() : {}, c = { w: z.w | 0, l: z.l | 0, d: z.d | 0 }; c[gk]++; const n = c.w + c.l + c.d;
      q.set(wkG(x, o.k, g.uid), { name: g.name, ...c, n, s: QC.imgScore(c.w, n), dy: o.dy, at: F.serverTimestamp() }); q.update(wkP(x, o.k, g.uid, o.dy), { k }); }), 10000); } catch (_) {}
  }
  const imgWkAll = async (k, n) => { const x = fbx(), F = x.F, l = []; (await limit(F.getDocs(F.query(F.collection(x.db, "qballImgWk", String(k), "g"), F.orderBy("s", "desc"), F.limit(n))), 8000)).forEach(d => l.push({ id: d.id, ...d.data() })); return l; };
  const imgWkTop = async k => (await imgWkAll(k, QC.IMGWK.top.length)).filter(r => r.s > 0);
  async function imgWkRun() {                                        // 打開遊戲時:看上一週戰隊的名次,前五名送菁英抽
    if (!giftOk()) return false; const s = sv, k = QC.imgWeek(QT.now()); if (s.imwk == null) { s.imwk = k; save(); return false; } if (s.imwk >= k) return false;
    const l = await imgWkTop(k - 1); if (sv !== s || s.imwk >= k || QM.live()) return false; const i = l.findIndex(q => q.id === fbx().uid); s.imwk = k; if (i >= 0) s.tk.e += QC.IMGWK.top[i]; save();
    return i >= 0 && giftBox(`戰隊每週排名第 ${i + 1} 名！`, `上週你的戰隊被挑戰 ${l[i].n} 場，贏了 ${l[i].w} 場（勝率 ${Math.round(l[i].w / l[i].n * 100)}%），恭喜！`, [["戰隊排名獎", QC.IMGWK.top[i]]]);
  }
  // 被挑戰的紀錄:挑戰者的勝負反過來就是戰隊的
  async function imgVsList() { const x = fbx(); if (!x) throw 0; const F = x.F, s = await limit(F.getDocs(F.query(F.collection(x.db, "qballImg", x.uid, "vs"), F.orderBy("at", "desc"), F.limit(50))), 8000), l = []; s.forEach(d => { const z = d.data(); l.push({ name: QC.cleanName(z.name) || "玩家", w: z.l | 0, l: z.w | 0, d: z.d | 0 }); }); return l; }
  async function imgNews() { if (!sv || !QC.imgReady(sv.img) || !fbx()) return; try { const l = await imgVsList(), n = l.reduce((a, z) => a + z.w + z.l + z.d, 0); if (n > (sv.imgSeen || 0)) toast(`你的戰隊被挑戰了 ${n - (sv.imgSeen || 0)} 場，到「指定對戰 → 我的戰隊」看結果`); } catch (_) {} }
  async function imgMine(back) {
    const o = imgOf(), ok = QC.imgReady(o), x = fbx(), list = h("div", {}, ok ? h("p", { cls: "note" }, "讀取挑戰紀錄中…") : null), share = () => shareBox({ ...inkOf(sv.team), top: `${sv.name} 的戰隊`, big: String(o.g), unit: "場的實戰", sub: "照我平常的打法", ask: "來挑戰我的戰隊！", cards: QC.side(sv).bats.slice(2, 5) }, null, `我在職棒背號王的戰隊，會照我平常的打法出賽。來挑戰看看！`, () => imgMine(back), { url: QSH.imLink(x.uid), t: "分享我的戰隊", p: "朋友點連結就能跟你的戰隊打一場。" });
    say("我的戰隊", [ok ? `已經累積 ${o.g} 場，其他玩家和拿到連結的朋友都能挑戰。` : `再打 ${QC.IMG.min - o.g} 場積分賽或練習戰就成軍，可以讓別人挑戰（目前 ${o.g}/${QC.IMG.min} 場）。`, "別人挑戰時，電腦會照你平常的打法出賽，打越多越像你。", h("ul", { cls: "note" }, imgSay(o).map(t => h("li", {}, t))), list], [BK(back ? "返回" : "關閉", back || close, "go"), ok && x ? B("分享挑戰連結", share) : null].filter(Boolean));
    if (!ok || !x) return; try { const l = await imgVsList(); if (!list.isConnected) return; const t = l.reduce((a, z) => ({ w: a.w + z.w, l: a.l + z.l, d: a.d + z.d }), { w: 0, l: 0, d: 0 }), n = t.w + t.l + t.d; sv.imgSeen = n; save();
      const wd = await limit(x.F.getDoc(wkG(x, QC.imgWeek(QT.now()), x.uid)), 6000).catch(() => null), w = wd && wd.exists() ? wd.data() : { w: 0, l: 0, d: 0, n: 0 }, need = QC.IMGWK.min - (w.n | 0); if (!list.isConnected) return;
      list.replaceChildren(h("p", {}, `這週排名：被挑戰 ${w.n | 0} 場，${w.w | 0} 勝 ${w.l | 0} 敗 ${w.d | 0} 和。` + (need > 0 ? `再被挑戰 ${need} 場就能排名次。` : `勝率 ${Math.round(w.w / w.n * 100)}%。`)), h("p", { cls: "note" }, `每週一 09:00 結算，戰隊勝率第 1 名送菁英 ${QC.IMGWK.top[0]} 抽，第 2～5 名送菁英 ${QC.IMGWK.top[1]} 抽。同一位挑戰者每天只算一場。`), n ? h("p", {}, `全部被挑戰 ${n} 場：${t.w} 勝 ${t.l} 敗 ${t.d} 和`) : h("p", { cls: "note" }, "還沒有人挑戰你的戰隊。"), n ? h("table", {}, h("tr", {}, ["挑戰者", "你勝", "你敗", "和"].map(z => h("th", {}, z))), l.slice(0, 8).map(z => h("tr", {}, [z.name, z.w, z.l, z.d].map(v => h("td", {}, v))))) : null); } catch (_) { if (list.isConnected) list.replaceChildren(h("p", { cls: "note" }, "挑戰紀錄連不上，等一下再看。")); }
  }
  // 戰隊挑戰的連結:等登入、球隊和其他視窗都好了才問
  function imWait(n = 0) { if (!imWant) return; if (sv && fbx() && !locked() && !away && $("modal").hidden && !QM.live()) { const u = imWant; imWant = null; imgAsk(u); } else if (n < 600) setTimeout(() => imWait(n + 1), 500); }
  function dareBox(d) {
    const cd = { p: d.p, l: d.l, s: d.s, c: d.c }; modal(h("div", { cls: "box", style: "width:640px;display:grid;grid-template-columns:170px 1fr;gap:22px" }, cardEl(cd, 170), h("div", {}, h("h2", {}, `${d.name} 向你挑戰！`), h("p", { cls: "dyr" }, h("b", {}, d.hr), " 支全壘打"), h("p", {}, `最遠 ${d.far} 公尺`), h("p", { cls: "note" }, `用同一位球員，${QC.DERBY.outs} 個出局前能打幾支？沒打出全壘打、好球沒揮都算出局。`), h("div", { cls: "row" }, BK("先不要", close), B("接受挑戰", () => { close(); dareGo(d); }, "go")))));
  }
  const dareOut = () => { leave(sv ? "play" : "pick"); if (!sv) cloudLoad(); };   // 打的時候才連上雲端的老玩家,打完再讀一次存檔
  function dareGo(d) {
    const t = (d.team + 1 + Math.floor(R() * 5)) % 6, my = QC.npcSide(2, d.team, R, 1), cd = { p: d.p, l: d.l, s: d.s, c: d.c }; my.name = sv ? sv.name : "你"; my.team = d.team; my.bats[0] = { pos: "DH", ...cd }; ctx = { dy: 1, dare: d };
    enter({ match: QC.newMatch(my, QC.npcSide(2, t, R, 1)), me: 0, lg: 2, bp: 1, derby: 1, goal: d.hr, onEnd: o => {
      const z = o.hr ? QSH.beat(o, d) : -1; dareOut(); const who = (n, x, w) => h("div", { cls: w ? "win" : "" }, h("span", {}, n), h("b", {}, x.hr), h("small", {}, x.far ? `最遠 ${x.far} 公尺` : "–")), me = { ...o, ...cd, name: sv ? sv.name : "朋友", team: d.team };
      const show = () => { modal(h("div", { cls: "box dabox" }, h("h2", {}, z > 0 ? `你贏過 ${d.name} 了！` : z ? `輸給 ${d.name} 了` : "平手！"), h("div", { cls: "davs" }, who("你", o, z > 0), h("i", {}, "："), who(d.name, d, z < 0)), h("p", { cls: "note" }, sv ? "挑戰賽用的是對方的球員，不算每週成績。" : `建立自己的球隊，每天都能免費抽球員，一起比每週排名。`),
        h("div", { cls: "row" }, BK(sv ? "回選單" : "先不要", close), B("再挑戰一次", () => { close(); dareGo(d); }, sv && z <= 0 ? "go" : ""), o.hr ? B(z > 0 ? "回敬對方" : "分享成績", () => shareDerby(me, show), sv && z > 0 ? "go" : "") : null, sv ? null : B("建立我的球隊", close, "go")))); }; show(); if (z > 0) QM.snd("good");
    } });
  }
  // 等其他視窗(接著打、賽季結算、登入)都關掉才跳出來
  function dareWait() { if (!dare) return; if (!locked() && !away && $("modal").hidden && !QM.live()) { const d = dare; dare = null; dareBox(d); } else setTimeout(dareWait, 500); }

  // ---------- 跟朋友一起打的獎勵 ----------
  // 兩個人都登入 Google 才有。開打前交換 g:有登入的人送出帳號編號的雜湊(看不出是誰),沒登入送空字串;兩邊一樣代表同一個帳號開兩台,不算
  const palKey = () => { const x = gUser() && fbx(); if (!x) return ""; let n = 2166136261; for (const c of "qball" + x.uid) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0; return n.toString(36); };
  const palOk = (mine, m) => mine && typeof m.g === "string" && m.g && m.g !== mine ? 1 : 0;
  function palGift(r, ok, npcWin) { r.pal = 0; r.net = 1; if (!ok) { const l = QC.palLeft(sv); r.pal = l.g || l.e ? 0 : 2; return; } const k = QC.addPal(sv, npcWin); r.pal = k.g || k.e ? 1 : 2; const t = r.tk || { g: 0, e: 0 }; r.tk = { g: t.g + k.g, e: t.e + k.e }; }
  const palBar = co => { const l = QC.palLeft(sv), t = [l.g && `打完送一般 ${l.g} 抽，輸了也有`, co && l.e && `打贏電腦${l.g ? "再" : ""}送菁英 ${l.e} 抽`].filter(Boolean).join("；"); return h("div", { cls: "palb" }, h("p", {}, h("b", {}, "好友獎勵"), t ? t + "。" : "今天已經拿過了，每天 09:00 重置。", h("small", {}, "每天一次，兩個人都要登入 Google" + (gUser() ? "，你已經登入了。" : "，你還沒登入。"))), gUser() ? null : B([glogo(), h("span", {}, "登入")], () => signUp(), "login")); };

  // ---------- 對戰(沿用 duel/net.js:兩台裝置直接連線,伺服器只幫忙交換一次連線資訊) ----------
  function leaveNet() { gen++; if (netCancel) { netCancel(); netCancel = null; } }
  const NERR = { gone: "找不到這個房間，可能已經關閉", full: "這個房間已經有人了", fail: "連不上對方，請再試一次", nofb: "連線服務沒有回應，請檢查網路再試一次", perm: "連線服務還沒開通", err: "發生錯誤，請再試一次" };
  SC.vs = () => lobby(false); SC.co = () => lobby(true); const inLob = () => (screen === "vs" || screen === "co") && !QM.live();
  function lobby(co) {
    st.code = st.code || ""; const err = co ? QC.lineError(sv) : palErr(), v = sv.vs || (sv.vs = { w: 0, l: 0, d: 0 }), key = n => B(n, () => { st.code = n === "←" ? st.code.slice(0, -1) : (st.code + n).slice(0, 3); go(screen, true); }, "", { "aria-label": n === "←" ? "刪除" : n });
    return [co ? topbar("搭檔積分賽", h("span", { cls: "tk" }, "五人＋五人，一起打電腦")) : topbar("好友對戰", h("span", { cls: "tk" }, `對戰紀錄 ${v.w} 勝 ${v.l} 敗 ${v.d} 和`), B("調整陣容", palEdit, "sm")), h("div", { cls: "body two", style: "grid-template-columns:1fr 1fr;height:auto" }, h("div", { cls: "panel side", style: "align-items:flex-start" }, h("h2", {}, "建立房間"), st.room ? [h("p", {}, "把這個編號告訴朋友："), h("div", { cls: "code" }, st.room), h("p", {}, st.msg), BK("關閉房間", () => { leaveNet(); st = {}; go(screen, true); })] : [co ? h("ul", { cls: "corule" }, ["請朋友也從「搭檔積分賽」進來，輸入三碼編號。", "兩邊先發隨機各抽五人，棒次照舊、不重複。", "每個人次換一個人打擊或投球。", "照積分高的那位的聯盟打，兩人都拿完整積分。"].map(x => h("li", {}, x))) : h("p", {}, "開一間房間，拿到三碼編號，請朋友輸入就能開打。房間會保留 5 分鐘。"), st.msg && st.who === "host" ? h("p", { cls: st.bad ? "bad" : "" }, st.msg) : null, B(st.busy && st.who === "host" ? "建立中…" : "建立房間", () => lineOk(co) && host(), "go", { disabled: st.busy })], err && h("p", { cls: "bad" }, err)),
      h("div", { cls: "panel", style: "display:grid;grid-template-columns:auto 1fr;gap:22px" }, h("div", { cls: "pad" }, ["1", "2", "3", "4", "5", "6", "7", "8", "9", "←", "0"].map(key)), h("div", { cls: "side", style: "align-items:flex-start" }, h("h2", {}, "輸入編號"), h("div", { cls: "code" }, st.code.padEnd(3, "–")), st.msg && st.who === "join" ? h("p", { cls: st.bad ? "bad" : "" }, st.msg) : h("p", {}, "輸入朋友給你的三碼編號。"), B("加入", () => lineOk(co) && join(), "go", { disabled: st.code.length !== 3 || st.busy }))), palBar(co))];
  }
  // 先發沒排好就不能連線:按下去要說原因,不能只是按鈕變灰
  const palErr = () => QC.lineError(QC.palTeam(sv)), lineOk = co => { const e = co ? QC.lineError(sv) : palErr(); if (e) say("還不能連線", [e + "。", "把先發名單補滿就能開打。"], [BK("先不要", close), B("去排名單", () => { close(); if (co) go("team"); else palEdit(); }, "go")]); return !e; };
  const netVia = () => { const x = fbx(); return x && { fs: x.F, db: x.db, uid: x.uid }; };   // 遊戲已經連上雲端就用同一條連線
  const vsSet = o => { Object.assign(st, o); if (inLob()) go(screen, true); };
  function netGo(kind, fn) { leaveNet(); const g = gen; vsSet({ who: kind, busy: true, bad: false, msg: kind === "host" ? "正在建立房間…" : "正在加入…" }); import("./duel/net.js?v=20270101").then(N => { if (g === gen) netCancel = fn(N, { open: c => { if (g === gen) hello(c); else c.close(); }, fail: k => { if (g === gen) { netCancel = null; vsSet({ busy: false, room: null, bad: true, msg: NERR[k] || NERR.err }); } } }); }).catch(() => { if (g === gen) vsSet({ busy: false, bad: true, msg: NERR.nofb }); }); }
  const host = () => netGo("host", (N, hh) => { const g = gen; return N.host({ ...hh, ready: c => { vsSet({ room: c, msg: "等朋友加入…" }); setTimeout(() => { if (g === gen && st.room === c && !QM.live()) { leaveNet(); vsSet({ room: null, busy: false, bad: true, msg: "5 分鐘沒有人加入，房間已關閉" }); } }, N.ROOM_MS); }, joined: () => vsSet({ msg: "朋友來了，連線中…" }) }, "qball", netVia()); });
  const join = () => netGo("join", (N, hh) => N.join(st.code, hh, "qball", netVia()));
  // 搭檔賽:房主組隊、挑對手,傳給隊友後兩邊一起開打。打完連線不斷,兩個人都按「再打一場」就用最新的積分和名單重組一次
  function coHello(conn, early, again) {
    netCancel = () => { conn.onclose = null; conn.close(); }; const mine = QC.squad(sv, 1), host = conn.role === "host", gk = palKey(), hi = { t: "hi", v: 11, side: mine, pts: sv.pts, g: gk }, pipe = { send: o => conn.send(o), close: () => conn.close(), onmessage: null }; let pal = null, next = null, on = false, both = 0; const buf = [];
    const bad = t => { netCancel = null; conn.close(); close(); vsSet({ room: null, busy: false, bad: true, msg: t }); };
    conn.onclose = () => { if (QM.live() && ctx.net === conn) return QM.lost(); if (on) return; netCancel = null; close(); vsSet({ room: null, busy: false, msg: "" }); say("連線中斷", "隊友離線了，這場還沒開始，不影響積分。"); };
    const open = d => {
      const team = QC.cleanCo(d.team), npc = QC.cleanCo(d.npc), lg = Math.max(0, Math.min(4, d.lg | 0)), me = d.me ? 1 : 0, seat = host ? 0 : 1; if (!team || !npc) return bad("資料對不起來，請兩邊都重新整理");
      on = true; netCancel = null; const M = me ? QC.newMatch(npc, team) : QC.newMatch(team, npc), all = [...team.bats, { ...team.sp, pos: "SP" }, { ...team.rp, pos: "RP" }], own = [...all, ...team.pen].filter(c => c.o === seat).map(c => c.p); close(); st = {}; liveNew(lg + 2, host ? [lg, npc.team] : null); ctx = { rank: true, net: conn, co: 1 };
      ranked(M, { me, lg, co: 1, own, pal: both }, { co: { net: pipe, seat, name: pal.name }, again: () => { const e = QC.lineError(sv); if (conn.closed || e) { conn.onclose = null; conn.close(); return toast(e || pal.name + " 已經離開了"); } st = {}; go("co"); vsSet({ who: "host", busy: true, msg: `等${pal.name}也按「再打一場」…` }); coHello(conn, next, true); }, bye: () => { conn.onclose = null; conn.close(); } });
      while (buf.length) pipe.onmessage(buf.shift());
      // 開場的名單:誰的第幾棒
      const box = h("div", { cls: "box", style: "width:820px" }, h("h2", {}, "這場的隊伍"), h("p", {}, "金框是你派的人。打擊和投球都是一個人次換一次人。"), h("div", { cls: "cards lvc tm coten", style: "grid-template-columns:repeat(6,104px);margin-top:12px;gap:10px" }, all.map((c, i) => { const e = cardEl(c, 104, null, { at: SHORT[c.pos].slice(0, 2), tag: i < 9 ? i + 1 + " 棒" : "" }); if (c.o === seat) e.classList.add("mine"); return e; }))); modal(box); setTimeout(() => { if (box.isConnected) close(); }, 4900);
    };
    const got = m => {
      if (m.t === "hi") { if (on) { next = m; return; } if (m.v === 12) return bad("朋友開的是「好友對戰」的房間，請約在同一種玩法"); const f = m.v === 11 && QC.cleanSide(m.side); if (!f) return bad("朋友的版本不同，請兩邊都重新整理"); pal = f; both = palOk(gk, m); if (!host) return;
        const a = QC.cleanSide(mine), lg = Math.max(QC.leagueOf(sv.pts), QC.leagueOf(+m.pts || 0)), t = QC.nextFoe(sv, lg, R, f.team), d = { t: "go", lg, me: R() < .5 ? 0 : 1, team: QC.ready(QC.coTeam(a, f, R), R), npc: QC.npcSide(lg, t, R) }; conn.send(d); open(JSON.parse(JSON.stringify(d))); }
      else if (m.t === "go") { if (!host && !on && pal) open(m); } else if (on) { if (pipe.onmessage) pipe.onmessage(m); else buf.push(m); }
    };
    conn.onmessage = got; conn.send(hi); if (early) got(early); else if (!again) vsSet({ msg: "交換隊伍資料…" });
  }
  function hello(conn) {
    if (screen === "co") return coHello(conn);
    netCancel = null; const mine = QC.ready(QC.squad(QC.palTeam(sv)), R), me = conn.role === "host" ? 1 : 0, gk = palKey(), hi = { t: "hi", v: 12, side: mine, g: gk }; let on = false; conn.onclose = () => { if (QM.live()) leave("vs"); vsSet({ room: null, busy: false }); say("連線中斷", "對手離線了，這場不算。"); };
    conn.onmessage = m => { if (m.t !== "hi" || on) return; const f = m.v === 12 && QC.cleanSide(m.side); if (!f) { conn.close(); return vsSet({ room: null, busy: false, bad: true, msg: m.v === 11 ? "朋友開的是「搭檔積分賽」的房間，請約在同一種玩法" : "對手的版本不同，請兩邊都重新整理" }); } on = true; const my = QC.cleanSide(mine), M = me ? QC.newMatch(f, my) : QC.newMatch(my, f); const both = palOk(gk, m); ctx = { net: conn }; conn.send(hi); close(); st = {}; enter({ match: M, me, net: conn, title: "好友對戰", onEnd: (M, me) => { conn.onclose = null; setTimeout(() => conn.close(), 800); const a = M.sides[me].score, b = M.sides[1 - me].score; sv.vs[a > b ? "w" : a < b ? "l" : "d"]++; const r = QC.addNet(sv); palGift(r, both, false); save(); leave("vs"); result(M, me, r); } }); };
    conn.send(hi); vsSet({ msg: "交換隊伍資料…" });
  }

  // ---------- 排行榜 ----------
  const rkTabs = on => [["", "積分賽"], ["dy", "全壘打"], ["vs", "指定對戰"], ["ac", "成就"]].map(([k, t]) => B(t, () => { if (k === on) return; st = k ? { [k]: 1 } : {}; go("rank", true); }, "sm" + (k === on ? " on" : ""), { "aria-pressed": String(k === on) }));
  // 榜單快取:每個榜(本季、上一季分開算)讀到的資料留 RKKEEP,這段時間切換分頁、重新整理網頁都不重讀。按「重整」馬上重讀,同一個榜隔 RKWAIT 才能再按,讀失敗不算
  // rkM[榜]:{ l 資料, at 讀到的時間, uid 當時的帳號, ask 上次按重整的時間 }。發獎(dyRun、imgWkRun)不能用快取,要直接讀
  const RKKEEP = 6e5, RKWAIT = 18e4, RKS = "qbRank1", rkBusy = {}, rkAge = t => { const d = Date.now() - t; return d >= 0 ? d : Infinity; };
  let rkM = (() => { try { const m = JSON.parse(sessionStorage.getItem(RKS)), o = {}; Object.keys(m || {}).forEach(k => { if (m[k] && Array.isArray(m[k].l)) o[k] = m[k]; }); return o; } catch (_) { return {}; } })();
  const rkUp = () => { const x = fbx(); return x && cloudReady && !clash && !away && sv && !locked() ? x : null; };
  async function rkFetch(key, o, force) {
    for (let i = 0; i < 20 && !fbx(); i++) await new Promise(r => setTimeout(r, 250)); const x = fbx(); if (!x) throw 0; if (o.push) o.push();   // 自己的成績在背景送,不等它
    const l = (await o.read(x)).map(({ at, ...r }) => r), now = Date.now(); Object.keys(rkM).forEach(k => { if (rkAge(rkM[k].at) > 36e5) delete rkM[k]; });
    rkM[key] = { ask: force ? now : (rkM[key] || {}).ask || 0, l, at: now, uid: x.uid }; try { sessionStorage.setItem(RKS, JSON.stringify(rkM)); } catch (_) {}
  }
  // o:read 讀資料、push 送自己的成績、by 排序的欄位、mine 自己最新的那一筆(null 是沒有上榜,undefined 是照雲端的)、draw 畫表格、fail 讀不到時的畫面。回傳「重整」按鈕
  function rkOpen(key, box, o) {
    let up = null, shown = false; const btn = B("重整", () => run(true), "sm rf"), wait = t => box.replaceChildren(h("p", {}, t)), draw = () => {
      const c = rkM[key], x = up = rkUp(), id = (fbx() || c).uid, me = x && o.mine ? o.mine(x) : undefined; st.uid = id; shown = true;
      o.draw(me === undefined ? c.l : [...c.l.filter(r => r.id !== id), ...(me ? [{ ...me, id }] : [])].sort((a, b) => b[o.by] - a[o.by] || (a.id < b.id ? 1 : -1)).slice(0, 50), id);
    }, sync = () => { const s = Math.ceil((RKWAIT - rkAge((rkM[key] || {}).ask || 0)) / 1000), t = rkBusy[key] ? "更新中…" : s > 0 ? `重整 ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "重整"; btn.disabled = t !== "重整"; if (btn.textContent !== t) btn.textContent = t; if (shown && !up && rkUp()) draw(); };
    async function run(force) {
      const c = rkM[key]; if (!force && c && rkAge(c.at) < RKKEEP) return draw(); if (!shown) wait("載入中…");
      const p = rkBusy[key] || (rkBusy[key] = rkFetch(key, o, force).finally(() => { delete rkBusy[key]; })); sync();
      try { await p; if (box.isConnected) draw(); } catch (e) { if (!box.isConnected) return; if (shown && !(e && e.code === "permission-denied")) toast("現在連不上，先顯示剛才的榜單"); else { shown = false; box.replaceChildren(...o.fail(e)); } } sync();
    }
    run(false); sync(); clearInterval(tmr); tmr = setInterval(sync, 1000); return btn;
  }
  SC.rank = () => {
    if (st.dy) return dyBoard(); if (st.vs) return vsBoard(); if (st.ac) return acBoard(); const old = st.old ? 1 : 0, k = sv.season - old, box = h("div", { cls: "panel", style: "overflow:auto;touch-action:pan-y" }), tab = (o, t) => B(t, () => { if (o === old) return; st = { old: o }; go("rank", true); }, "sm" + (o === old ? " on" : ""), { "aria-pressed": String(o === old) });
    const re = rkOpen("s" + k, box, { by: "pts", push: old ? null : cloudSave, mine: old ? null : x => QC.lineError(sv) ? undefined : sv.rec.w + sv.rec.l + sv.rec.d ? seasonRow(x) : null, draw: l => rankDraw(box, k, l),
      read: async x => { const F = x.F, l = []; (await limit(F.getDocs(F.query(F.collection(x.db, "qballSeasons", String(k), "players"), F.orderBy("pts", "desc"), F.limit(50))), 8000)).forEach(d => l.push({ id: d.id, ...d.data() })); return l; },
      fail: () => [h("h2", {}, "排行榜連不上"), h("p", {}, "請檢查網路後再重新整理。你的積分有存在這台裝置，不會不見。")] });
    return [topbar("排行榜", rkTabs(""), re), h("div", { cls: "body vsr" }, h("div", { cls: "vsh" }, tab(0, "本季"), tab(1, "上一季"), h("p", { cls: "note" }, QC.seasonName(k) + "賽季")), box)];
  };
  const dyTab = () => { st = { dy: 1 }; go("rank", true); };
  function dyBoard() {
    const k = QC.derbyOf(sv, QT.now()).k, box = h("div", { cls: "panel", style: "height:100%;overflow:auto;touch-action:pan-y" }), re = rkOpen("d" + k, box, { by: "s", push: dyPush, read: () => dyTop(k, 50),
      mine: () => { const d = sv.dy; return !d || d.k !== k ? undefined : d.hr ? dyRow(sv, d) : null; }, fail: () => [h("h2", {}, "排行榜連不上"), h("p", {}, "請稍後再重整。你的成績有存在這台裝置，之後會自動補上。")], draw: (l, me) => {
        if (!l.length) return box.replaceChildren(h("h2", {}, "這週還沒有人上榜"), h("p", {}, "打出一支全壘打，就會出現在這裡。"));
        box.replaceChildren(h("table", {}, h("tr", {}, ["名次", "玩家", "球隊", "全壘打", "最遠", "打者", "名次獎"].map(t => h("th", {}, t))), l.map((r, i) => h("tr", { cls: r.id === me ? "me" : "" }, h("td", {}, i + 1), h("td", {}, String(r.name).slice(0, 8)), h("td", {}, (QC.TEAMS[r.team] || QC.TEAMS[0]).n), h("td", {}, h("b", {}, r.hr | 0)), h("td", {}, (r.far | 0) + " 公尺"), h("td", {}, (QC.PLAYERS.find(p => p.i === r.p) || { name: "–" }).name), h("td", {}, QC.DERBY.top[i] ? `菁英 ${QC.DERBY.top[i]} 抽` : "")))));
      } });
    return [topbar("排行榜", h("span", { cls: "tk" }, "本週剩 " + left(QC.dyWeekEnd(k))), rkTabs("dy"), re), h("div", { cls: "body" }, box)];
  }
  // 指定對戰:戰隊這一週(或上一週)被挑戰的勝率,跟每週發獎用同一份資料、同一個順序。不到 QC.IMGWK.min 場的排在後面,沒有名次
  // 成就點數榜:每人一筆 qballAch/{自己},從開始玩累計到現在,換季不歸零。同分同名次
  // 存檔送上雲端時順便送,點數沒變就不送;送不出去(例如規則還沒發布)隔 10 分鐘再試,打開榜的時候一定會再試
  let acSent = "", acWait = 0; async function acPush(force) {
    const x = fbx(); if (!x || !cloudReady || clash || away || !sv || locked() || (!force && Date.now() < acWait)) return; const s = sv, { pts, n } = QC.achPt(s), k = [x.uid, s.cid, s.name, s.team, pts].join("|"); if (!pts || k === acSent) return;
    try { await limit(x.F.setDoc(x.F.doc(x.db, "qballAch", x.uid), { name: s.name, team: s.team, pts, n, at: x.F.serverTimestamp() }), 8000); acSent = k; } catch (_) { acWait = Date.now() + 6e5; }
  }
  function acBoard() {
    const my = QC.achPt(sv), box = h("div", { cls: "panel", style: "overflow:auto;touch-action:pan-y" }), re = rkOpen("a", box, { by: "pts", push: () => acPush(true), mine: () => { const { pts, n } = QC.achPt(sv); return pts ? { name: sv.name, team: sv.team, pts, n } : null; },
      read: async x => { const F = x.F, l = []; (await limit(F.getDocs(F.query(F.collection(x.db, "qballAch"), F.orderBy("pts", "desc"), F.limit(50))), 8000)).forEach(d => l.push({ id: d.id, ...d.data() })); return l; },
      fail: e => e && e.code === "permission-denied" ? [h("h2", {}, "成就榜還在準備中"), h("p", {}, "你的點數都有算，開放後會自動送上來。")] : [h("h2", {}, "排行榜連不上"), h("p", {}, "請檢查網路後再重整。你的點數有存在這台裝置，不會不見。")], draw: (l, me) => {
        if (!l.length) return box.replaceChildren(h("h2", {}, "還沒有人上榜"), h("p", {}, "達成第一個成就，就會出現在這裡。"));
        box.replaceChildren(h("table", {}, h("tr", {}, ["名次", "玩家", "球隊", "成就點數", "達成"].map(t => h("th", {}, t))), l.map(r => h("tr", { cls: r.id === me ? "me" : "" }, h("td", {}, l.findIndex(q => q.pts === r.pts) + 1), h("td", {}, QC.cleanName(r.name) || "玩家"), h("td", {}, (QC.TEAMS[r.team] || QC.TEAMS[0]).n), h("td", {}, h("b", {}, r.pts | 0), " 點"), h("td", {}, `${r.n | 0} / ${QC.ACHALL} 階`)))));
      } });
    return [topbar("排行榜", rkTabs("ac"), re), h("div", { cls: "body vsr" }, h("div", { cls: "vsh" }, B("看我的成就", () => go("ach"), "sm"), h("p", { cls: "note" }, "我有 ", h("b", {}, `${my.pts} 點`), `，全部 ${QC.ACHMAX} 點。達成就算，不用等領取，換季不歸零。`)), box)];
  }
  function vsBoard() {
    const old = st.old ? 1 : 0, now = QC.imgWeek(QT.now()), k = now - old, box = h("div", { cls: "panel", style: "overflow:auto;touch-action:pan-y" }), re = rkOpen("v" + k, box, { read: () => imgWkAll(k, 50), draw: l => vsDraw(box, l, old), fail: () => [h("h2", {}, "排行榜連不上"), h("p", {}, "請檢查網路後再重新整理。")] });
    const tab = (o, t) => B(t, () => { if (o === old) return; st = { vs: 1, old: o }; go("rank", true); }, "sm" + (o === old ? " on" : ""), { "aria-pressed": String(o === old) });
    return [topbar("排行榜", h("span", { cls: "tk" }, old ? "已結算" : "本週剩 " + left(QC.weekEnd(k))), rkTabs("vs"), re), h("div", { cls: "body vsr" }, h("div", { cls: "vsh" }, tab(0, "本週"), tab(1, "上週"), h("p", { cls: "note" }, `戰隊被挑戰時的勝率，滿 ${QC.IMGWK.min} 場才有名次。同一位挑戰者每天只算一場，每週一 09:00 結算。`)), box)];
  }
  function vsDraw(box, l, old) {
    const T = QC.IMGWK.top, min = QC.IMGWK.min;
    if (!l.length) return box.replaceChildren(h("h2", {}, old ? "上週沒有戰隊被挑戰" : "這週還沒有戰隊被挑戰"), h("p", {}, old ? "本週的戰績會在下週一 09:00 後移到這裡。" : "到「出戰 → 指定對戰」挑戰其他玩家，對方的戰隊就會出現在這裡。"));
    box.replaceChildren(h("table", {}, h("tr", {}, ["名次", "戰隊", "勝率", "戰績", "被挑戰", "名次獎", ""].map(t => h("th", {}, t))), l.map((r, i) => { const n = r.n | 0, on = r.s > 0, me = r.id === st.uid, nm = QC.cleanName(r.name) || "玩家";
      return h("tr", { cls: me ? "me" : "" }, h("td", {}, on ? i + 1 : "–"), h("td", {}, nm), h("td", {}, on ? h("b", {}, (r.w / n * 100).toFixed(1) + "%") : old ? "場數不足" : `還差 ${min - n} 場`), h("td", {}, `${r.w | 0}-${r.l | 0}-${r.d | 0}`), h("td", {}, n + " 場"), h("td", {}, on && T[i] ? `菁英 ${T[i]} 抽` : ""), h("td", {}, me ? B("我的戰隊", () => imgMine(), "sm") : B("挑戰", () => imgAsk(r.id), "sm", { "aria-label": `挑戰 ${nm} 的戰隊` }))); })));
  }
  function rankDraw(box, k, l) {
    if (!l.length) return box.replaceChildren(...k < sv.season ? [h("h2", {}, "上一季沒有排行榜紀錄"), h("p", {}, `本季（${QC.seasonName(sv.season)}）結束後，最終排名會留在這裡。`)] : [h("h2", {}, "這一季還沒有人上榜"), h("p", {}, "打一場積分賽，就會出現在這裡。")]); const f = (v, n) => Number(v || 0).toFixed(n);
    box.replaceChildren(h("table", {}, h("tr", {}, ["名次", "玩家", "球隊", "聯盟", "積分", "戰績", "打擊率", "失誤率", "防禦率", "全壘打"].map(t => h("th", {}, t))), l.map((r, i) => { const T = QC.TEAMS[r.team] || QC.TEAMS[0]; return h("tr", { cls: r.id === st.uid ? "me" : "" }, h("td", {}, i + 1), h("td", {}, h("button", { type: "button", cls: "lk", onclick: () => watch(r, k < sv.season) }, String(r.name).slice(0, 8))), h("td", {}, T.n), h("td", {}, QC.LEAGUE[QC.leagueOf(+r.pts || 0)].n), h("td", {}, h("b", {}, +r.pts || 0)), h("td", {}, `${r.w | 0}-${r.l | 0}-${r.d | 0}`), h("td", {}, QC.fmtAvg(+r.avg || 0)), h("td", {}, f(r.err * 100, 1) + "%"), h("td", {}, f(r.era, 2)), h("td", {}, r.hr | 0)); })));
  }
  function watch(r, old) {                                                // 看別人的隊伍
    const raw = jparse(r.line), d = QC.cleanSide(raw); if (!d) return toast("這位玩家的隊伍資料讀不到"); const born = (r.id === st.uid && bornOf(fbx())) || raw.born; const all = [...d.bats, { ...d.sp, pos: "SP" }, { ...d.rp, pos: "RP" }].map(c => ({ ...c, c: null })), cnt = QC.TEAMS.map((_, i) => QC.mates(all, i)), t = cnt.indexOf(Math.max(...cnt));
    modal(h("div", { cls: "box", style: "width:820px" }, h("div", { cls: "wh" }, h("h2", {}, String(r.name).slice(0, 8) + " 的隊伍"), h("span", { cls: "born" + (bornSay(born) === "尚無資料" ? " no" : "") }, "加入時間：", h("b", {}, bornSay(born)))), h("p", {}, `${+r.pts || 0} 分，${r.w | 0} 勝 ${r.l | 0} 敗，打擊率 ${QC.fmtAvg(+r.avg || 0)}，全壘打 ${r.hr | 0}，盜壘 ${r.sb | 0}。${QC.TEAMS[t].n} ${cnt[t]} 人，能力 +${((QC.synergy(cnt[t]) - 1) * 100).toFixed(1)}%`), h("div", { cls: "cards lvc tm", style: "grid-template-columns:repeat(6,104px);margin-top:12px;gap:10px" }, all.map((c, i) => cardEl(c, 104, () => { cardBox(c); $("modal").querySelector(".go").addEventListener("click", () => watch(r, old)); }, { at: SHORT[c.pos].slice(0, 2), tag: i < 9 ? i + 1 + " 棒" : "" }))), h("div", { cls: "row" }, BK("關閉", close, r.id === st.uid ? "go" : ""), r.id === st.uid ? [B("我的戰隊", () => imgMine(() => watch(r, old))), B("分享／下載戰隊", () => shareTeam(() => watch(r, old), { r, all, old }), "gold")] : B("指定對戰", () => imgAsk(r.id, () => watch(r, old)), "go"))));
  }

  // 系統還是直向時(多半開著直向鎖定),只有遊戲畫面自己轉橫,回主畫面之類的系統手勢還在短邊,網頁改不了。
  // 開啟遊戲時提示一次,按「知道了」或真的轉橫之後就不再出現
  const TURN = "qbTurn"; function turnTip() {
    try { if (localStorage.getItem(TURN)) return; } catch (_) { return; } if (!turned() || !$("modal").hidden || QM.live()) return;
    const ios = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent), done = () => { removeEventListener("resize", chk); try { localStorage.setItem(TURN, "1"); } catch (_) {} if (box.isConnected) close(); }, chk = () => { if (!box.isConnected) removeEventListener("resize", chk); else if (!turned()) done(); };
    const box = h("div", { cls: "box turn", "aria-label": "把手機轉橫" }, h("div", { html: '<svg viewBox="0 0 190 170" width="190" height="170" aria-hidden="true" fill="none" stroke="#2b2230" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><rect x="16" y="18" width="62" height="112" rx="13" fill="#eadfc6" stroke-dasharray="9 9" stroke-width="4"/><rect x="58" y="88" width="122" height="66" rx="14" fill="#fff"/><rect x="69" y="98" width="100" height="46" rx="6" fill="#7cc254" stroke-width="3"/><path d="M119 136l17-15-17-13-17 13z" fill="#dd9b62" stroke="#fff" stroke-width="3"/><path d="M96 24c30-2 52 14 56 44M138 56l14 14 12-16" stroke="#d8372f" stroke-width="6"/></svg>' }),
      h("div", {}, h("h2", {}, "把手機轉橫，操作更順"), h("ol", {}, (ios ? ["從螢幕右上角往下滑，打開控制中心", "關閉「直向鎖定」", "把手機轉橫"] : ["從螢幕上緣往下滑，打開快速設定", "開啟「自動旋轉」", "把手機轉橫"]).map(t => h("li", {}, t))), h("p", { cls: "note" }, "不轉也能玩，只是系統手勢還是照直拿的方向，例如往上滑回主畫面要從短邊滑。"), h("div", { cls: "row" }, B("知道了", done, "go"))));
    modal(box); addEventListener("resize", chk);
  }

  // ---------- 開始 ----------
  // 手機鍵盤彈出來也會觸發 resize:打字時先不要重排畫面,打完再排
  const typing = () => document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) && matchMedia("(pointer: coarse)").matches; addEventListener("resize", () => { if (!typing()) fit(); }); addEventListener("focusout", () => setTimeout(() => { if (!typing()) fit(); }, 250)); document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); }); setInterval(tick, 15000); addEventListener("online", () => { if (sv && cloudReady) push(); }); addEventListener("pagehide", leaveNet);
  addEventListener("keydown", e => { if (e.key !== "Escape" || !QM.live() || e.repeat) return; if (pzBox && pzBox.isConnected) pzBox.querySelector(".go").click(); else if ($("modal").hidden) $("pz").click(); });
  addEventListener("keydown", e => { if (e.key === "Escape" && !$("modal").hidden && !QM.live() && !$("modal").querySelector(".reveal")) close(); });
  fit(); QS.music("home"); sv = load(); if (sv) { theme(); if (sv.l0 && (!sv.ld || sv.ld === DEV)) callOff(); go("home"); const hold = liveGet(); if (sv.live && !hold && (!sv.ld || sv.ld === DEV)) forfeit(); tick(); if (hold && $("modal").hidden && !locked()) resume(); } else go("pick"); if (document.fonts && document.fonts.load) document.fonts.load('20px "Huninn"', "職棒背號王").then(() => { if (!QM.live() && $("modal").hidden) go(screen, true); }).catch(() => {}); cloudInit().then(finishAuth).then(() => setTimeout(imgNews, 4000), () => {}); if (!ret) { if (dare) dareWait(); else turnTip(); } else dareWait(); imWait();
  window.__qb = { begin, drop, retain, ready: () => cloudReady && QT.ok, rkClear: () => { rkM = {}; }, rkM: () => rkM, ranked, sv: () => sv, set: s => { sv = s; save(); theme(); }, go, solo, enter, hello, reveal, acct: cloudInit, finish: q => { ret = q; return finishAuth(); }, imgWk: { go: imgWkGo, end: imgWkEnd, run: imgWkRun, can: imgWkCan } };
})();
