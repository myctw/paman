// 使用次數統計:每一頁有多少人看、停留多久、用了哪些功能。只加總次數,不記是誰、不記內容、不記 IP。
// 存在 Firebase 的 Realtime Database(規則在 database.rules.json,只有站長的帳號讀得到),儀表板是 admin.html。
// 結構 use/d{第幾天,台灣時間}/{種類}/{名稱} = 次數
//   v 瀏覽次數、u 裝置數(all 是全站)、t 停留秒數、e 功能(頁面_編號)、h 幾點、x 其他(新裝置、來源、裝置種類)
// 要加功能:在 EV 最後面加一個名稱,再加進 CLICK 或在程式裡呼叫 window.used("頁面", 編號)。編號對應名稱,不能改順序
(function () {
  var DB = "https://pieshare-d36ef-default-rtdb.asia-southeast1.firebasedatabase.app", HOST = "tools.myctw.cc";
  var PAGES = { index: "匯率換算", units: "單位換算", unitprice: "比價單價王", split: "分帳達人", hsr: "高鐵轉乘王", hourglass: "沙漏倒數", workout: "健身計時器", fitness: "動作圖解", baseball: "小小棒球王", duel: "動物射擊對決", qball: "職棒背號王", guide: "職棒背號王玩法", ios: "iPhone 捷徑", android: "Android 安裝", feedback: "意見回饋" };
  var EV = {
    index: ["輸入金額換算", "分享"], units: ["輸入數字換算", "分享"],
    unitprice: ["儲存比較", "看我的紀錄", "看大家的價格", "看範例"],
    split: ["建立計畫", "加入計畫", "儲存項目", "分享計畫", "複製結算"],
    hsr: ["切到去搭高鐵", "切到下高鐵", "切到公車", "切到常用班次", "切到設定", "加入或移除常用"],
    hourglass: ["設定時間", "分享"],
    workout: ["開始自己的課表", "開始瘦肚子特餐", "開始 HIIT", "練完一次", "加入我的課表", "看運動紀錄"],
    fitness: ["看單一動作", "搜尋動作", "加到課表"],
    baseball: ["開始比賽", "隨機配對", "建立房間", "加入房間", "分享成績", "打完一場"], duel: ["開始遊戲", "隨機配對", "建立房間", "加入房間", "打完一場"],
    qball: ["積分賽", "練習戰", "打擊練習", "全壘打大賽", "週末限定賽", "搭檔積分賽", "和朋友對戰", "抽卡", "打完積分賽", "看球隊", "看排行榜", "建立新球隊", "指定對戰",
      "首頁・出戰", "首頁・好友對戰", "首頁・選秀會", "首頁・任務", "首頁・抽數沙漏", "首頁・公告", "首頁・簽到", "首頁・玩法", "首頁・推薦", "首頁・設定", "首頁・換背景", "首頁・換球員", "首頁・成就", "分享到 Threads", "分享隊伍戰績", "分享抽卡結果"],
    feedback: ["送出意見"]
  };
  // 職棒背號王的新玩家留存:qball_80 建立第一支球隊,qball_81 到 87 第 1 到 7 天回來玩(qball-ui.js 的 retain)。
  // 一樣只加總次數,存在「回來的那一天」,往前推幾天就是哪一天加入的。借用功能編號,現在的資料庫規則就認得,所以功能編號不能用到 80
  var RET = 80, RETN = 7;
  // 點到這些地方就算用了一次;打字換算的一次瀏覽只算一次
  var CLICK = {
    index: { "#share": 2 }, units: { "#share": 2 }, unitprice: { "#saveBtn": 1, "#t-records": 2, "#t-browse": 3, "#exampleBtn": 4 },
    split: { "[data-act=share]": 4, "[data-act=copy-settle]": 5 },
    hsr: { "[data-tab=go]": 1, "[data-tab=arr]": 2, "[data-tab=bus]": 3, "[data-tab=fav]": 4, "[data-tab=cfg]": 5, "[data-a=fav]": 6 }, feedback: { "#send": 1 },
    workout: { "#start": 1, "#packs .pkb .pri": 2, "#hiit .pkb .pri": 3, ".own:not(.in), .ga:not(.in)": 5 }, fitness: { "#one .wb.pri": 3 }, hourglass: { "[data-preset]": 1, "#share": 2 },
    baseball: { "#startBtn": 1, "#quickBtn": 2, "#hostBtn": 3, "#shareBtn": 5 }, duel: { "#startBtn": 1, "#quickBtn": 2, "#hostBtn": 3 }
  }, INPUT = { index: { "#amt": 1 }, units: { "input[inputmode=decimal]": 1 }, hourglass: { "#when": 1 }, fitness: { "#q": 2 } }, FORM = { split: { "#createForm": 1, "#joinForm": 2, "#jf": 2, "#itemForm": 3 }, baseball: { "#joinForm": 4 }, duel: { "#joinForm": 4 } };

  function dayNo(t) { return Math.floor((t + 288e5) / 864e5); }   // 台灣時間的第幾天,規則裡算法一樣
  window.USAGE = { DB: DB, PAGES: PAGES, EV: EV, RET: RET, RETN: RETN, dayNo: dayNo };
  var file = location.pathname.split("/").pop().replace(/\.html$/, "") || "index", page = file === "qball-guide" ? "guide" : file, bag = {}, once = {};
  window.used = function () {};
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  if (location.hostname !== HOST || !PAGES[page] || navigator.webdriver || get("noCount") === "1") return;   // 站長自己的裝置可以在儀表板關掉

  function add(k, n) { bag[k] = Math.min((bag[k] || 0) + n, k[0] === "t" ? 3600 : 50); }
  function send() {
    var o = {}, any = false; Object.keys(bag).forEach(function (k) { any = true; o[k] = { ".sv": { increment: bag[k] } }; }); bag = {}; if (!any) return;
    try { fetch(DB + "/use/d" + dayNo(Date.now()) + ".json?print=silent&x-http-method-override=PATCH", { method: "POST", body: JSON.stringify(o), keepalive: true, credentials: "omit" }).catch(function () {}); } catch (e) {}
  }
  function used(p, n) { if ((EV[p] && EV[p][n - 1]) || (p === "qball" && n >= RET && n <= RET + RETN)) add("e/" + p + "_" + (n < 10 ? "0" : "") + n, 1); }
  window.used = used; window.USAGE.flush = send;   // 有 flush 代表這台裝置有在統計

  // 這次瀏覽
  var now = Date.now(), d = dayNo(now), tw = new Date(now + 288e5), m = tw.getUTCFullYear() * 12 + tw.getUTCMonth(), seen = null;
  try { seen = JSON.parse(get("seenDay")); } catch (e) {} if (!seen || typeof seen !== "object") seen = null;
  add("v/" + page, 1); add("h/h" + String(tw.getUTCHours()).padStart(2, "0"), 1);
  var today = seen && seen.d === d && Array.isArray(seen.p) ? seen.p : [];
  if (today.indexOf(page) < 0) add("u/" + page, 1);
  if (!today.length) { add("u/all", 1); if (!seen) add("x/new", 1); if (!seen || seen.m !== m) add("x/month", 1); add(matchMedia("(pointer: coarse)").matches ? "x/phone" : "x/desk", 1); }
  if (today.indexOf(page) < 0) set("seenDay", JSON.stringify({ d: d, m: m, p: today.concat(page) }));
  var ref = ""; try { ref = document.referrer ? new URL(document.referrer).hostname : ""; } catch (e) {}
  if (ref !== HOST && ref !== "accounts.google.com") add("x/" + (/(^|\.)google\./.test(ref) ? "google" : /threads|facebook|instagram|(^|\.)fb\./.test(ref) ? "social" : /(^|\.)line\.me$|naver/.test(ref) ? "line" : /bing|yahoo|duckduckgo/.test(ref) ? "search" : /chatgpt|openai|claude|perplexity|gemini/.test(ref) ? "ai" : ref ? "other" : "direct"), 1);
  setTimeout(send, 2500);   // 等頁面忙完再送

  // 停留時間:只算畫面看得到的時候
  var from = document.visibilityState === "visible" ? Date.now() : 0;
  function pause() { if (from) { var s = Math.round((Date.now() - from) / 1000); if (s > 0) add("t/" + page, s); from = 0; } send(); }
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") from = from || Date.now(); else pause(); });
  addEventListener("pagehide", pause); addEventListener("pageshow", function () { from = from || Date.now(); });

  function watch(type, map, one) { if (map) document.addEventListener(type, function (e) { if (!e.target.closest) return; Object.keys(map).forEach(function (q) { if ((one && once[q]) || !e.target.closest(q)) return; once[q] = 1; used(page, map[q]); }); }, true); }
  watch("click", CLICK[page]); watch("input", INPUT[page], true); watch("submit", FORM[page]);
  function hash() { var h = location.hash; if (page === "fitness" && h.length > 1) used(page, 1); else if (page === "workout" && h === "#stats") used(page, 6); }
  hash(); addEventListener("hashchange", hash);
})();
