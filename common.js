(function(){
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
    try { await navigator.clipboard.writeText(url); toast("已複製分享連結,貼給朋友就能看到相同設定"); }
    catch (e) {
      toast("無法自動複製,請手動複製下方連結", 8000);
      var t = document.getElementById("toast"), box = document.createElement("input");
      box.readOnly = true; box.value = url; box.setAttribute("aria-label", "分享連結");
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
    tog.innerHTML = '<svg class="bars" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg><svg class="x" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>目錄';
    nav.insertBefore(tog, nav.firstChild);
    nav.appendChild(menu);
    function setOpen(on){ nav.classList.toggle("open", on); tog.setAttribute("aria-expanded", on); }
    tog.addEventListener("click", function(){ setOpen(!nav.classList.contains("open")); });
    menu.addEventListener("click", function(e){ if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("click", function(e){ if (nav.classList.contains("open") && !nav.contains(e.target)) setOpen(false); });
    document.addEventListener("keydown", function(e){ if (e.key === "Escape" && nav.classList.contains("open")) { setOpen(false); tog.focus(); } });
  }

  // 右下角懸浮按鈕:回到頁面最上方
  var top = document.createElement("button");
  top.type = "button"; top.className = "totop"; top.setAttribute("aria-label", "回到頂端");
  top.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg><span>頂端</span>';
  top.addEventListener("click", function(){
    var reduce = matchMedia("(prefers-reduced-motion:reduce)").matches;
    window.scrollTo({top: 0, behavior: reduce ? "auto" : "smooth"});
  });
  document.body.appendChild(top);
})();
