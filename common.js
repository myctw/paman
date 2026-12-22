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

  if (window.I18N) I18N.ready(); // 翻譯完成,顯示頁面
})();
