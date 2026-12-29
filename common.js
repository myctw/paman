(function(){
  var T = window.I18N ? I18N.t : function(k){ return k; };
  if (window.I18N) I18N.apply(document); // 先翻好選單、頁尾等固定文字

  function setTheme(t){
    document.documentElement.dataset.theme = t;
    document.querySelectorAll(".theme button").forEach(function(b){ b.setAttribute("aria-pressed", b.dataset.theme === t); });
    try { localStorage.setItem("theme", t); } catch (e) {}
  }
  document.querySelectorAll(".theme button").forEach(function(b){ b.addEventListener("click", function(){ setTheme(b.dataset.theme); }); });
  setTheme(document.documentElement.dataset.theme);

  // 讀取分享連結帶來的設定,讀完把網址上的參數拿掉,之後重新整理才會用使用者自己改過的設定
  window.readShared = function(){
    var p = new URLSearchParams(location.search);
    if (location.search) history.replaceState(null, "", location.pathname + location.hash);
    return p;
  };

  function toast(msg, ms){
    var t = document.getElementById("toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status");
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function(){ t.classList.remove("show"); }, ms || 2200);
  }
  window.toast = toast;

  // 頁面要提供 window.shareState(),回傳要放進網址的設定
  var btn = document.getElementById("share");
  if (btn) btn.addEventListener("click", async function(){
    var u = new URL(location.pathname, location.origin);
    var p = window.shareState ? window.shareState() : {};
    Object.keys(p).forEach(function(k){ if (p[k] !== "" && p[k] != null) u.searchParams.set(k, p[k]); });
    var url = u.toString();
    if (navigator.share && matchMedia("(pointer:coarse)").matches) {
      try { await navigator.share({title: document.title, url: url}); return; }
      catch (e) { if (e.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(url); toast(T("share.copied")); }
    catch (e) {
      toast(T("share.manual"), 8000);
      var t = document.getElementById("toast"), box = document.createElement("input");
      box.readOnly = true; box.value = url; box.setAttribute("aria-label", T("share.aria"));
      t.appendChild(box); box.focus(); box.select();
    }
  });

  // 整頁登入 Google:手機和主畫面 App 開新視窗登入,常常收不到結果(看起來登入了,回來卻還是沒登入),所以整頁跳去 Google 再跳回來。
  // Google 只准跳回登記過的網址 qball.html,由它開頭的一小段程式(PA_BACK)轉回原本的頁面;跟職棒背號王自己的登入分開,用 state 認。
  // 回傳 true 表示已經處理(正在跳走,或這個瀏覽器不能登入),false 就照舊開視窗。force:電腦也用整頁
  var SITE = "https://tools.myctw.cc", CLIENT = "779822352322-1j50hgoi0e8svi16knb1hqt6p41av4tg.apps.googleusercontent.com", AUTH = "paAuth";
  window.googleGo = function(force){
    if (/\bLine\/|FBAN|FBAV|FB_IAB|Instagram|Barcelona|MicroMessenger|; wv\)/i.test(navigator.userAgent)) { toast(T("login.inapp"), 6000); return true; }
    if (location.origin !== SITE || !(force || matchMedia("(pointer: coarse)").matches || matchMedia("(display-mode: standalone)").matches || navigator.standalone)) return false;
    var rnd = function(){ return Array.from(crypto.getRandomValues(new Uint8Array(18)), function(b){ return b.toString(16).padStart(2, "0"); }).join(""); }, q = { state: rnd(), nonce: rnd(), at: Date.now(), back: location.pathname, hash: location.hash };
    try { localStorage.setItem(AUTH, JSON.stringify(q)); if (!localStorage.getItem(AUTH)) return false; } catch (e) { return false; }
    location.assign("https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ client_id: CLIENT, redirect_uri: SITE + "/qball.html", response_type: "id_token", scope: "openid email profile", prompt: "select_account", state: q.state, nonce: q.nonce }));
    return true;
  };
  // 從 Google 回來:先把結果從網址拿掉、核對過,再交給 login.js 完成登入
  (function(){
    var g = new URLSearchParams(location.hash.slice(1)), id = g.get("id_token"), q = null; if (!g.get("state") || !(id || g.get("error"))) return;
    try { q = JSON.parse(localStorage.getItem(AUTH)); localStorage.removeItem(AUTH); } catch (e) {}
    history.replaceState(null, "", location.pathname + location.search + (q && /^#[\w-]+$/.test(q.hash) ? q.hash : "")); if (!id) return;
    try { var c = JSON.parse(atob(id.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); if (q.state !== g.get("state") || q.nonce !== c.nonce || c.aud !== CLIENT || Date.now() - q.at > 9e5) id = ""; } catch (e) { id = ""; }
    import("./login.js?v=3").then(function(m){ m.finish(id); }, function(){ toast(T("login.off"), 5000); });
  })();
  try { if (sessionStorage.getItem("paHi")) { sessionStorage.removeItem("paHi"); toast(T("login.hi"), 4000); } } catch (e) {}

  // 每頁選單上的帳號按鈕:全站共用同一個 Google 登入,在哪一頁登入都算。
  // 狀態直接讀 Firebase 存在這個瀏覽器的登入資料,不用載入 Firebase,也不連網路;登入和登出的視窗在 login.js
  function whoami(cb){
    function pick(l){ var u = l.filter(function(v){ return v && v.uid && !v.isAnonymous && v.providerData && v.providerData.length; })[0]; cb(u ? { uid: u.uid, name: u.displayName || u.providerData[0].displayName || (u.email || u.providerData[0].email || "").split("@")[0] } : null); }
    var r; try { r = indexedDB.open("firebaseLocalStorageDb"); } catch (e) { return cb(null); }
    r.onupgradeneeded = function(){ r.transaction.abort(); };   // 還沒有這個資料庫:不要建立,留給 Firebase
    r.onerror = function(e){ e.preventDefault(); cb(null); };
    r.onsuccess = function(){
      var d = r.result; if (!d.objectStoreNames.contains("firebaseLocalStorage")) { d.close(); return cb(null); }
      var q = d.transaction("firebaseLocalStorage").objectStore("firebaseLocalStorage").getAll();
      q.onsuccess = function(){ d.close(); pick(q.result.filter(function(o){ return /^firebase:authUser:/.test(o.fbase_key); }).map(function(o){ return o.value; })); };
      q.onerror = function(){ d.close(); cb(null); };
    };
  }
  function accountButton(nav){
    var b = document.createElement("button"), who = null, key = "";
    b.type = "button"; b.className = "navacct"; b.setAttribute("aria-haspopup", "dialog");
    function draw(){
      var a = document.createElement("span"), t = document.createElement("span"); a.className = "av"; t.className = "nm";
      if (who) { a.textContent = Array.from(who.name || "G")[0].toUpperCase(); t.textContent = who.name || "Google"; }
      else { a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c1-4 4-6 8-6s7 2 8 6"/></svg>'; t.textContent = T("login.btn"); }
      b.classList.toggle("on", !!who); b.setAttribute("aria-label", who ? T("login.on") + ", " + t.textContent : T("login.title")); b.replaceChildren(a, t);
    }
    function check(){ if (document.visibilityState === "visible") whoami(function(w){ var k = w ? w.uid + w.name : ""; if (k !== key) { key = k; who = w; draw(); } }); }
    draw(); check(); setInterval(check, 3000); addEventListener("focus", check); document.addEventListener("visibilitychange", check);   // 在別的分頁或這一頁的其他按鈕登入,也會跟著變
    b.addEventListener("click", function(){
      import("./login.js?v=3").then(function(m){ m.open({ who: who, reload: /^(split|unitprice)(\.html)?$/.test(location.pathname.split("/").pop()), done: check }); }, function(){ toast(T("login.off"), 5000); });
    });
    nav.appendChild(b);
  }

  // 窄螢幕的「目錄」按鈕:把選單項目包進 .navmenu,按鈕切換展開
  var nav = document.querySelector(".sidenav");
  if (nav) {
    var menu = document.createElement("div");
    menu.className = "navmenu"; menu.id = "navmenu";
    Array.prototype.slice.call(nav.children).forEach(function(el){ if (!el.classList.contains("brand")) menu.appendChild(el); });
    var tog = document.createElement("button");
    tog.type = "button"; tog.className = "navtoggle";
    tog.setAttribute("aria-controls", "navmenu"); tog.setAttribute("aria-expanded", "false");
    tog.innerHTML = '<svg class="bars" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg><svg class="x" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>' + T("nav.toggle");
    nav.insertBefore(tog, nav.firstChild);
    // 每頁都有的「意見回饋」按鈕;網址帶上 from,回饋頁會自動選好相關頁面。新頁面不用另外設定
    var here = location.pathname.split("/").pop() || "index.html";
    if (here.indexOf(".") < 0) here += ".html";
    if (here !== "feedback.html") {
      var fbUrl = "feedback.html?from=" + encodeURIComponent(here), game = here === "duel.html" || here === "baseball.html";
      var fbk = document.createElement("a");
      fbk.className = "navfb";
      fbk.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM8 9h8M8 12.5h5"/></svg>';
      fbk.appendChild(document.createTextNode(T("nav.fbBtn")));
      nav.appendChild(fbk);
      [fbk].concat(Array.prototype.slice.call(menu.querySelectorAll('a[href="feedback.html"]'))).forEach(function(a){
        a.href = fbUrl;
        if (game) { a.target = "_blank"; a.rel = "noopener"; } // 遊戲頁另開分頁,才不會中斷進行中的比賽
        if (a !== fbk) { a.classList.add("fbdup"); var hr = a.previousElementSibling; if (hr && hr.tagName === "HR") hr.classList.add("fbdup"); }
      });
    }
    accountButton(nav);
    if (window.I18N) menu.appendChild(I18N.switcher()); // 語言切換放在選單最下面
    // 選單分類:記住使用者展開或收合的狀態(各頁共用);目前這頁所在的分類一定展開
    menu.querySelectorAll("details.navgroup").forEach(function(d){
      var key = "navgroup-" + d.dataset.group, v = null;
      try { v = localStorage.getItem(key); } catch(e){}
      if (d.querySelector("[aria-current=page]")) d.open = true;
      else if (v === "1" || v === "0") d.open = v === "1";
      d.querySelector("summary").addEventListener("click", function(){
        setTimeout(function(){ try { localStorage.setItem(key, d.open ? "1" : "0"); } catch(e){} }, 0);
      });
    });
    nav.appendChild(menu);
    function setOpen(on){ nav.classList.toggle("open", on); tog.setAttribute("aria-expanded", on); }
    tog.addEventListener("click", function(){ setOpen(!nav.classList.contains("open")); });
    menu.addEventListener("click", function(e){ if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("click", function(e){ if (nav.classList.contains("open") && !nav.contains(e.target)) setOpen(false); });
    document.addEventListener("keydown", function(e){ if (e.key === "Escape" && nav.classList.contains("open")) { setOpen(false); tog.focus(); } });
  }

  // 右下角懸浮按鈕:點一下回到頁面最上方;按住拖曳可以移到別的位置(會記住,各頁共用)
  var top = document.createElement("button");
  top.type = "button"; top.className = "totop"; top.setAttribute("aria-label", T("totop.aria"));
  top.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg><span>' + T("totop.label") + '</span>';
  document.body.appendChild(top);

  var POS_KEY = "totopPos", MARGIN = 8, dragged = false;
  // 位置用「佔畫面寬高的比例」存,旋轉手機或改視窗大小也不會跑出畫面外
  function place(fx, fy){
    var w = top.offsetWidth, h = top.offsetHeight;
    var maxX = innerWidth - w - MARGIN, maxY = innerHeight - h - MARGIN;
    var x = Math.min(Math.max(MARGIN, fx * innerWidth), maxX);
    var y = Math.min(Math.max(MARGIN, fy * innerHeight), maxY);
    top.style.left = x + "px"; top.style.top = y + "px";
    top.style.right = "auto"; top.style.bottom = "auto";
  }
  var saved = null;
  try { saved = JSON.parse(localStorage.getItem(POS_KEY)); } catch (e) {}
  if (saved && typeof saved.x === "number" && typeof saved.y === "number") place(saved.x, saved.y);
  addEventListener("resize", function(){ if (saved) place(saved.x, saved.y); });

  var start = null;
  top.addEventListener("pointerdown", function(e){
    if (e.button !== 0) return;
    var r = top.getBoundingClientRect();
    start = { px: e.clientX, py: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, id: e.pointerId };
    dragged = false;
    try { top.setPointerCapture(e.pointerId); } catch (x) {} // 手指或滑鼠移出按鈕也能繼續拖
  });
  top.addEventListener("pointermove", function(e){
    if (!start || e.pointerId !== start.id) return;
    if (!dragged && Math.hypot(e.clientX - start.px, e.clientY - start.py) < 6) return; // 小於 6px 當作點擊
    if (!dragged) { dragged = true; top.classList.add("dragging"); }
    place((e.clientX - start.dx) / innerWidth, (e.clientY - start.dy) / innerHeight);
    e.preventDefault();
  });
  function end(e){
    if (!start || e.pointerId !== start.id) return;
    start = null;
    if (!dragged) return;
    top.classList.remove("dragging");
    var r = top.getBoundingClientRect();
    saved = { x: r.left / innerWidth, y: r.top / innerHeight };
    try { localStorage.setItem(POS_KEY, JSON.stringify(saved)); } catch (x) {}
  }
  top.addEventListener("pointerup", end);
  top.addEventListener("pointercancel", end);
  top.addEventListener("click", function(e){
    if (dragged) { dragged = false; e.preventDefault(); return; } // 拖曳放開不算點擊
    var reduce = matchMedia("(prefers-reduced-motion:reduce)").matches;
    window.scrollTo({top: 0, behavior: reduce ? "auto" : "smooth"});
  });

  // 健身計時器還在訓練時,其他頁面提供「回到訓練」。
  // 在 iPhone 鎖定畫面點正在倒數的計時器,系統可能打開別的分頁,或讓主畫面的 App 從它自己的首頁重新開始:剛啟動的 App 直接轉回去,其他情況顯示按鈕
  (function(){
    var page = location.pathname.split("/").pop().replace(/\.html$/, ""), box = null; if (page === "workout") return;
    function training(){ try { var r = JSON.parse(localStorage.getItem("workout")).run, t = Date.now(); return !!r && r.ph !== "done" && t - Math.max(r.at || 0, r.end || 0) < 20 * 6e4; } catch (e) { return false; } }
    var app = navigator.standalone === true || matchMedia("(display-mode:standalone)").matches, first = false;
    try { first = !sessionStorage.getItem("opened"); sessionStorage.setItem("opened", "1"); } catch (e) {}
    if (app && first && !document.referrer && training()) return location.replace("workout.html");
    function show(){
      var on = document.visibilityState === "visible" && training();
      if (on && !box) { box = document.createElement("a"); box.className = "goback"; box.href = "workout.html"; box.textContent = T("nav.training"); document.body.appendChild(box); }
      if (box) box.hidden = !on;
    }
    show(); document.addEventListener("visibilitychange", show); addEventListener("pageshow", show); addEventListener("focus", show);
  })();

  // 使用次數統計(只加總次數,不記是誰),站長在 admin.html 看
  (function(){ var s = document.createElement("script"); s.src = "usage.js?v=1"; s.async = true; document.head.appendChild(s); })();

  if (window.I18N) I18N.ready(); // 翻譯完成,顯示頁面
})();
