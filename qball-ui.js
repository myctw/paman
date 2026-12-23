// 職棒背號王的選單畫面:選隊、主畫面、隊伍管理、出戰、對戰、選秀會、排行榜、存檔。
(() => {
  const $ = id => document.getElementById(id), P = QC.P, R = Math.random, LS = "qballSave", H = 540;
  let sv = null, W = 960, screen = "", tmr = 0, homeRaf = 0, A = null, cloudReady = false, netCancel = null, gen = 0;
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), kk = i => QC.TEAMS[i].k, col = i => QB.TEAM[kk(i)];
  function h(tag, at, ...kids) { const e = document.createElement(tag); Object.entries(at || {}).forEach(([k, v]) => { if (v == null || v === false) return; if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (k === "html") e.innerHTML = v; else if (k === "cls") e.className = v; else e.setAttribute(k, v === true ? "" : v); }); kids.flat().forEach(k => { if (k != null && k !== false) e.append(k); }); return e; }
  const B = (t, f, cls, at) => h("button", { type: "button", cls: "b " + (cls || ""), onclick: e => { QM.snd("tap"); f(e); }, ...at }, t);
  let tt = 0; function toast(m) { const t = $("toast"); t.textContent = m; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 2400); }
  function canvas(w, hh, paint) { const k = document.createElement("canvas"), r = 2; k.width = w * r; k.height = hh * r; k.style.width = w + "px"; k.style.height = hh + "px"; const c = k.getContext("2d"); c.scale(r, r); paint(c); return k; }

  // ---------- 舞台:橫向,直拿手機時轉 90 度 ----------
  const turned = () => innerHeight > innerWidth && matchMedia("(pointer: coarse)").matches;   // 只有手機、平板直拿才把畫面轉成橫的
  function fit() {
    const vw = innerWidth, vh = innerHeight, rot = turned(), a = rot ? vh : vw, b = rot ? vw : vh; let s = b / H; const w = Math.round(QC.clamp(a / s, 860, 1200)); s = Math.min(s, a / w);
    const st = $("stage"), x = (vw - (rot ? H : w) * s) / 2, y = (vh - (rot ? w : H) * s) / 2; st.style.width = w + "px"; st.style.transform = rot ? `translate(${vw - x}px,${y}px) rotate(90deg) scale(${s})` : `translate(${x}px,${y}px) scale(${s})`;
    if (w !== W) { W = w; if (QM.live()) QM.resize(W); else if (screen) go(screen, true); }
  }

  // ---------- 存檔 ----------
  let dirty = 0; const push = () => { clearTimeout(dirty); dirty = setTimeout(cloudSave, 2500); };
  function save() { sv.rev++; try { localStorage.setItem(LS, JSON.stringify(sv)); } catch (_) {} push(); }
  function load() { try { const s = JSON.parse(localStorage.getItem(LS)); return okSave(s) ? s : null; } catch (_) { return null; } }
  const okSave = s => !!(s && s.v === 3 && Array.isArray(s.cards) && s.cards.every(c => P(c)) && s.tk && s.rec && s.line);
  function tick() {                                                  // 換日、換季都在這裡處理
    if (!sv || QM.live()) return; const n = Date.now(); let ch = false; if (QC.daily(sv, n, R)) { ch = true; toast("09:00 重置了,抽卡次數補充完成"); } const r = QC.settle(sv, n, R); if (r) { ch = true; seasonBox(r); } if (ch || sv.season !== QC.seasonKey(n)) { save(); if (screen && !r) go(screen, true); }
  }
  const left = t => { const s = Math.max(0, Math.floor((t - Date.now()) / 1000)); return s >= 86400 ? Math.floor(s / 86400) + " 天" : Math.floor(s / 3600) + ":" + String(Math.floor(s % 3600 / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); };

  // ---------- 雲端:存檔和排行榜(跟網站其他頁共用同一個帳號) ----------
  const fbx = () => { const r = A && A.raw(); return r && r.fb && r.user ? { ...r, F: r.fb.fs, db: r.fb.db, uid: r.user.uid } : null; };
  async function cloudInit() {
    try { A = (await import("./account.js?v=20261220b")).default; await A.start(); } catch (_) { return; }
    let last = ""; A.onChange(() => { const x = fbx(); if (x && x.uid !== last) { last = x.uid; cloudLoad(); } nag(); });
  }
  // 主畫面的註冊提醒:還沒用 Google 登入才出現,按 ✕ 後三天內不再顯示,只在「帳號」按鈕留紅點
  const guest = () => { const r = A && A.raw(); return !!(r && r.fb && r.user && r.user.isAnonymous); };
  function nag() { const f = document.querySelector("#screen > .pick"); if (f) f.sync(); const e = document.querySelector(".nag"); if (!e) return; const g = guest(); e.hidden = !g || !!sv && sv.day < (sv.nag || 0); const b = document.querySelector(".foot .gear"); if (b) b.classList.toggle("dot", g); }
  const nagBox = (t, s, x) => { const e = h("div", { cls: "nag" }, h("button", { type: "button", cls: "nag-go", onclick: () => { QM.snd("tap"); signUp(); } }, glogo(), h("span", {}, h("strong", {}, t), s)), x && h("button", { type: "button", cls: "nag-x", "aria-label": "先不用", onclick: x }, "✕")); e.hidden = true; setTimeout(nag); return e; };
  const glogo = () => h("i", { cls: "glogo", html: '<svg width="24" height="24" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>' });
  // 註冊和登入是同一個 Google 視窗。成功回傳 true;有雲端存檔時 cloudLoad 會直接換成那一份
  let joining = false; async function signUp() {
    if (joining) return false; if (!guest()) { toast("現在連不上,可以先用訪客玩,之後再註冊"); return false; } joining = true; let ok = false;
    try { const r = await A.linkGoogle(); if (r) { ok = true; close(); toast(r.switched ? "登入完成" : "註冊完成"); await cloudLoad(); if (sv) { bgHome(); if (screen === "home" && !QM.live()) go("home", true); } } } catch (_) { toast("登入沒有成功,請再試一次"); } joining = false; nag(); return ok;
  }
  async function cloudLoad() {
    const x = fbx(); if (!x) return; cloudReady = false;
    try { const s = await x.F.getDoc(x.F.doc(x.db, "qballSave", x.uid)); let d = null; if (s.exists()) { try { d = JSON.parse(s.data().d); } catch (_) {} } cloudReady = true;
      if (okSave(d) && d.cid !== gone()) { if (!sv || (d.cid === sv.cid ? d.rev > sv.rev : false)) use(d); else if (d.cid !== sv.cid) modal(h("div", { cls: "box" }, h("h2", {}, "找到另一份存檔"), h("p", {}, "這個帳號在雲端有存檔,要用哪一份?"), h("p", { cls: "note" }, "沒選的那一份會被蓋掉。"), h("div", { cls: "row" }, B(`這台裝置:${sv.name},${sv.cards.length} 張卡`, () => { close(); sv.rev = Math.max(sv.rev, d.rev); save(); }), B(`雲端:${d.name},${d.cards.length} 張卡`, () => { close(); use(d); }, "go")))); else push(); } else if (sv) push();
    } catch (_) { cloudReady = false; }
  }
  // 登出:回到選隊畫面重來。Google 帳號先把進度存上雲端;訪客的進度會刪掉,記下存檔編號,免得雲端那份又被讀回來
  const gone = () => { try { return localStorage.getItem(LS + "Gone"); } catch (_) { return null; } }, limit = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);
  function logout() {
    const g = A && A.state().user && A.state().user.google, leave = async () => {
      clearTimeout(dirty); if (g) try { await limit(A.signOut(), 8000); } catch (_) { return say("還沒登出", "現在連不上,請檢查網路後再試一次。進度還在。"); }
      try { if (!g && sv.cid) localStorage.setItem(LS + "Gone", sv.cid); localStorage.removeItem(LS); } catch (_) {} sv = null; location.reload();
    };
    if (!g) return say("登出並重新開始?", ["你還沒註冊,登出後這支球隊的球員卡和積分會刪除,沒辦法找回來。", h("p", { cls: "note" }, "想留著的話,先用 Google 註冊再登出。")], [B("取消", close, "go"), B("刪除並登出", leave)]);
    say("要登出嗎?", ["會先把進度存到雲端,再回到首頁。用同一個 Google 帳號登入就能接著玩。", h("p", { cls: "note" }, "這個網站的其他功能也會一起登出。")], [B("取消", close), B("登出", async e => {
      const b = e.currentTarget || e.target; b.disabled = true; b.textContent = "儲存中…"; try { if (!cloudReady) throw 0; await limit(cloudPut(), 6000); } catch (_) { return say("進度沒有存到雲端", "現在登出的話,這台裝置上還沒同步的進度會不見。建議先檢查網路再試一次。", [B("先不登出", close, "go"), B("還是要登出", leave)]); } leave();
    }, "go")]);
  }
  function use(d) { if (QM.live()) return; sv = d; try { localStorage.setItem(LS, JSON.stringify(sv)); } catch (_) {} theme(); tick(); bgHome(); go("home"); }
  async function cloudPut() { const x = fbx(), F = x.F; await F.setDoc(F.doc(x.db, "qballSave", x.uid), { d: JSON.stringify(sv), rev: sv.rev, at: F.serverTimestamp() }); }
  async function cloudSave() {
    const x = fbx(); if (!x || !cloudReady || !sv) return; const F = x.F; try { await cloudPut(); } catch (_) {} if (!sv) return;
    if (sv.rec.w + sv.rec.l + sv.rec.d === 0 || QC.lineError(sv)) return; const t = QC.teamStat(sv.rec), n = k => t[k] || 0;
    try { await F.setDoc(F.doc(x.db, "qballSeasons", String(sv.season), "players", x.uid), { name: sv.name, team: sv.team, pts: sv.pts, w: sv.rec.w, l: sv.rec.l, d: sv.rec.d, avg: +n("avg").toFixed(3), err: +n("err").toFixed(3), era: +Math.min(999, n("era")).toFixed(2), hr: n("hr"), sb: n("sb"), line: JSON.stringify(QC.side(sv)), at: F.serverTimestamp() }); } catch (_) {}
  }

  // ---------- 視窗 ----------
  let back = null; function modal(b) { const m = $("modal"); if (m.hidden) back = document.activeElement; m.replaceChildren(b); b.setAttribute("role", "dialog"); b.setAttribute("aria-modal", "true"); m.hidden = false; const f = b.querySelector(".go") || b.querySelector("button"); if (f) f.focus({ preventScroll: true }); return b; }
  function close() { $("modal").hidden = true; $("modal").replaceChildren(); if (back && back.isConnected) back.focus({ preventScroll: true }); }
  const say = (t, p, btns) => modal(h("div", { cls: "box", style: "width:470px" }, h("h2", {}, t), ...[].concat(p).map(x => typeof x === "string" ? h("p", {}, x) : x), h("div", { cls: "row" }, btns || B("好", close, "go"))));
  function theme() { const t = col(sv.team), r = document.documentElement.style; r.setProperty("--tm", t.main); r.setProperty("--tmd", t.dark); r.setProperty("--tmi", t.ink); }

  // ---------- 球員卡 ----------
  // 外框:N 灰、R 綠、SR 藍、SSR 紫(幻彩)。[主色, 亮色, 名字底色]
  const FR = [["#a3a4aa", "#d5d6da", "#55565e"], ["#6bab84", "#bfe0cb", "#3d5e4c"], ["#6695cc", "#bad5f0", "#3a5274"], ["#8f4be8", "#d9b8ff", "#5a2ca8"]];
  const tint = (a, b, t) => { const f = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), x = f(a), y = f(b); return "rgb(" + x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(",") + ")"; };
  const spark = (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * .26 : r; c.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } c.closePath(); c.fill(); };
  function paintCard(c, cd, w) {                                     // 卡片 150 × 210,w 是實際寬度
    const p = P(cd), T = col(p.t), z = w / 150, F = (t, x, y, s, f, al) => { c.font = `900 ${s}px "Huninn","Microsoft JhengHei",sans-serif`; c.textAlign = al || "center"; c.textBaseline = "middle"; c.fillStyle = f; c.fillText(t, x, y); }; c.save(); c.scale(z, z);
    const g = c.createLinearGradient(0, 0, 150, 210); if (p.r === 3) [["#6a22cc", 0], ["#a45cf5", .2], ["#e6ccff", .34], ["#8b3fe6", .5], ["#b87aff", .66], ["#ecd9ff", .78], ["#7a2fd8", 1]].forEach(([k, o]) => g.addColorStop(o, k)); else { g.addColorStop(0, FR[p.r][1]); g.addColorStop(.5, FR[p.r][0]); g.addColorStop(1, FR[p.r][1]); }
    c.fillStyle = QB.INK; c.beginPath(); c.roundRect(0, 0, 150, 210, 13); c.fill(); c.fillStyle = g; c.beginPath(); c.roundRect(2.5, 2.5, 145, 205, 11); c.fill();
    c.save(); c.beginPath(); { const e = p.r === 3 ? 11 : 9; c.roundRect(e, e, 150 - e * 2, 146, 7); } c.clip(); const ur = p.r === 3; if (ur) { const b = c.createLinearGradient(0, 0, 150, 160); [["#c9a3ff", 0], ["#e2ccff", .45], ["#a873f2", 1]].forEach(([k, o]) => b.addColorStop(o, k)); c.fillStyle = b; } else c.fillStyle = tint(T.main, "#fbf8f2", .84); c.fillRect(0, 0, 150, 210); c.fillStyle = ur ? "rgba(255,255,255,.34)" : tint(T.main, "#fbf8f2", .7); for (let i = 0; i < 12; i += 1) { const a = i / 12 * 6.283; c.beginPath(); c.moveTo(75, 92); c.lineTo(75 + Math.cos(a) * 200, 92 + Math.sin(a) * 200); c.lineTo(75 + Math.cos(a + .26) * 200, 92 + Math.sin(a + .26) * 200); c.fill(); }
    if (ur) { c.fillStyle = "#fff"; [[24, 48, 9], [128, 62, 11], [18, 104, 6], [134, 108, 7], [108, 18, 5], [66, 18, 6]].forEach(q => spark(c, ...q)); }
    QB.draw(c, 75, 176, 1.55, { ...p.look, team: T.ch, num: p.num, hat: p.pos === "C" ? "catcher" : p.pos === "P" ? "cap" : ["pow", "con"].includes(p.arch) ? "helmet" : "cap", noShadow: true }); c.globalCompositeOperation = "saturation"; c.globalAlpha = ur ? .12 : .32; c.fillStyle = "#808080"; c.fillRect(0, 0, 150, 210); c.restore();
    c.fillStyle = FR[p.r][2]; c.beginPath(); c.roundRect(4, 4, p.r === 3 ? 48 : p.r === 2 ? 38 : 28, 25, 8); c.fill(); F(QC.RAR[p.r], 4 + (p.r === 3 ? 24 : p.r === 2 ? 19 : 14), 17, 17, "#fff");
    c.fillStyle = tint(T.main, "#8a8680", .22); c.strokeStyle = QB.INK; c.lineWidth = 2.5; c.beginPath(); c.arc(130, 20, 14.5, 0, 7); c.fill(); c.stroke(); QB.logo(c, 130, 20, 1.02, T.ch);
    c.fillStyle = FR[p.r][2]; c.beginPath(); { const e = p.r === 3 ? 11 : 9; c.roundRect(e, 149, 150 - e * 2, 52, [0, 0, 7, 7]); } c.fill(); if (w < 112) { F(p.tag, 13, 163, 25, "#fff", "left"); F(String(QC.power(cd)), 138, 189, 25, "#ffe08a", "right"); F(cd.s ? "★" + cd.s : "", 100, 189, 20, "#ffe08a", "right"); F(p.pos === "P" ? "投手" : QC.POSN[p.pos].replace("外野", "外"), 13, 189, 20, "#ece8f0", "left"); const q = cd.c == null ? 1 : cd.c; if (q !== 1) { c.fillStyle = q ? "#2f9e52" : "#c9342b"; c.beginPath(); c.roundRect(107, 118, 36, 29, 8); c.fill(); F(QC.COND[q].n, 125, 133, 20, "#fff"); } c.restore(); return; }
    F(p.tag, 14, 165, 19, "#fff", "left"); F(String(QC.power(cd)), 137, 165, 19, "#ffe08a", "right");
    F(p.pos === "P" ? "投手" : p.poss.map(k => p.poss.length > 1 ? QC.POSN[k].replace("外野", "外") : QC.POSN[k]).slice(0, 2).join("・"), 14, 189, p.poss && p.poss.length > 1 ? 12.5 : 14, "#ece8f0", "left"); for (let i = 0; i < QC.MAXSTAR; i++) if (i < (cd.s || 0)) F("★", 133 - i * 12, 189, 13, "#ffe08a");
    const k = cd.c == null ? 1 : cd.c; if (k !== 1) { c.fillStyle = k ? "#2f9e52" : "#c9342b"; c.beginPath(); c.roundRect(105, 126, 38, 22, 7); c.fill(); F("狀態" + QC.COND[k].n, 124, 137.5, 11.5, "#fff"); } c.restore();
  }
  function cardEl(cd, w, on, o = {}) { const p = P(cd), b = h(on ? "button" : "div", { cls: "pc" + (p.r === 3 ? " ssr" : "") + (o.cls ? " " + o.cls : ""), type: on ? "button" : null, onclick: on, "aria-label": `${QC.RAR[p.r]} ${p.name}`, "aria-pressed": o.sel == null ? null : String(!!o.sel) }, canvas(w, w * 1.4, c => paintCard(c, cd, w))); if (o.tag) b.append(h("span", { cls: "tag" }, o.tag)); if (o.sel) b.classList.add("sel"); return b; }
  function statRows(cd) { const o = QC.stats(cd), ks = [...(P(cd).pos === "P" ? QC.KEYS.pit : QC.KEYS.bat), "men"]; return ks.map(k => h("div", { cls: "stat" }, h("span", {}, QC.STATN[k]), h("i", { style: `--v:${Math.min(100, o[k])}%` }), h("b", {}, Math.round(o[k])))); }
  function recLine(p) { const q = sv.rec.p[p.i]; if (!q) return "這一季積分賽還沒有成績"; const r = QC.rates(q), n = k => q[k] || 0; return p.pos === "P" ? `防禦率 ${r.era.toFixed(2)},三振 ${n("pso")},保送 ${n("pbb")}` : `打擊率 ${QC.fmtAvg(r.avg)},全壘打 ${n("hr")},打點 ${n("rbi")},盜壘 ${n("sb")},失誤 ${n("e")}`; }
  const HAND = { RR: "右投右打", RL: "右投左打", RS: "右投左右開弓", LL: "左投左打", LR: "左投右打", LS: "左投左右開弓" };   // 第一個字是投球手
  function cardBox(cd, own) {
    const p = P(cd), out = () => { close(); if (own) go(screen, true); };
    modal(h("div", { cls: "box", style: "width:640px;display:grid;grid-template-columns:200px 1fr;gap:22px" }, cardEl(cd, 200), h("div", {}, h("h2", {}, p.name), h("p", { cls: "note" }, `${QC.ARCH[p.arch].n} · ${HAND[p.hand] || ""}${own ? " · 狀態" + QC.COND[cd.c == null ? 1 : cd.c].n : ""}`), ...statRows(cd), h("p", {}, p.pos === "P" ? "球種:" + p.types.map(k => QC.PIT[k].n).join("、") : "擅長位置:" + p.poss.map(k => QC.POSN[k]).join("、")), own ? h("p", { cls: "note" }, recLine(p)) : h("div", { cls: "row" }, QC.RAR.slice(0, p.top + 1).map((r, i) => B(r, () => cardBox({ p: p.i - p.r + i, s: 0, c: 1 }), "sm" + (i === p.r ? " on" : ""), { "aria-pressed": String(i === p.r) }))),
      h("div", { cls: "row" }, own && !cd.r && B("休假一天", () => { say("讓 " + p.name + " 休假?", ["今天不能出賽,明天 09:00 回來時狀態一定是「好」。", ...(QC.inLine(sv, cd.id) ? [h("p", { cls: "bad" }, "他在先發名單裡,休假後要補人。")] : [])], [B("取消", close), B("休假", () => { QC.rest(sv, cd.id); save(); out(); toast(p.name + " 休假中"); }, "go")]); }), own && cd.r ? h("span", { cls: "note" }, "休假中,明天 09:00 回來") : null, B("關閉", close, "go")))));
  }

  // ---------- 畫面切換 ----------
  const SC = {}; function go(k, keep) { cancelAnimationFrame(homeRaf); clearInterval(tmr); if (!keep) st = {}; screen = k; const s = $("screen"); s.className = k; s.replaceChildren(...[].concat(SC[k]())); }
  let st = {};
  const topbar = (t, ...x) => h("div", { cls: "top" }, B("返回", () => { leaveNet(); go("home"); }, "sm"), h("h1", {}, t), h("span", { cls: "sp" }), ...x);
  const tks = () => [h("span", { cls: "tk" }, "一般", h("b", {}, sv.tk.g)), h("span", { cls: "tk" }, "菁英", h("b", {}, sv.tk.e))];

  // 一隊裡能力第 n 高的打者(或投手),畫面上當代表
  const ace = (t, r, pit, n) => QC.PLAYERS.filter(p => p.t === t && p.r === r && (p.pos === "P") === !!pit).sort((a, b) => QC.power({ p: b.i }) - QC.power({ p: a.i }) || a.i - b.i)[n || 0];

  // 第一次分兩步:先選球隊,再到小視窗取暱稱、選登入方式
  const NICK = [["熱血", "爆氣", "閃電", "無敵", "飯糰", "珍奶", "鹹酥雞", "滷肉飯", "大頭", "全壘打"], ["教頭", "大王", "隊長", "老闆", "特攻隊", "戰隊"]], nick = () => NICK.map(l => l[Math.floor(R() * l.length)]).join(""), gUser = () => { const u = A && A.state().user; return u && u.google ? u : null; };
  SC.pick = () => {
    const teams = QC.TEAMS.map((t, i) => { const T = QB.TEAM[t.k]; return h("button", { type: "button", style: `--c:${T.main};--i:${T.ink}`, "aria-pressed": String(st.t === i), onclick: () => { st.t = i; QM.snd("tap"); teams.forEach((x, k) => x.setAttribute("aria-pressed", String(k === i))); el.sync(); } }, canvas(134, 236, c => { QB.logo(c, 67, 54, 4.2, t.k); const p = ace(i, 3); QB.draw(c, 67, 230, 1.32, { ...p.look, face: "smirk", team: t.k, num: p.num }); }), h("span", {}, t.n, h("small", {}, t.city))); });
    const login = B([glogo(), h("span", {}, "已有帳號?登入")], async () => { if (await signUp() && !sv) toast(cloudReady ? "這個帳號還沒有存檔,選一隊開始吧" : "登入了,但雲端存檔暫時讀不到,請晚點再試"); }, "login"), who = h("span", { cls: "who" }), next = B("", () => nameBox(st.t), "next");
    const el = h("div", { cls: "pick" }, h("div", { cls: "hd" }, h("div", {}, h("h1", {}, "職棒背號王"), h("p", {}, "選一支喜歡的球隊,", h("b", {}, "選哪一隊都不影響遊玩體驗"), "。球員可以跨隊組成,六隊的球員都抽得到,也能一起上場。")), login, who), h("div", { cls: "teams" }, teams), next);
    el.sync = () => { const g = gUser(), t = QC.TEAMS[st.t]; login.hidden = !!g; who.hidden = !g; who.textContent = g ? "已登入:" + g.name : ""; next.disabled = !t; next.textContent = t ? `選${t.n},下一步` : "先點一支球隊"; next.style.cssText = t ? `--c:${QB.TEAM[t.k].main};--i:${QB.TEAM[t.k].ink}` : ""; }; el.sync(); return el;
  };
  function nameBox(i) {
    const t = QC.TEAMS[i], T = QB.TEAM[t.k], g = gUser(), nm = h("input", { maxlength: 8, value: st.name || (st.name = nick()), "aria-label": "暱稱", autocomplete: "off", enterkeyhint: "done", oninput: () => { st.name = nm.value; } });
    const start = () => { if (sv) return; const n = (st.name || "").trim(); close(); sv = QC.newSave((n || "新球隊").slice(0, 8), i, Date.now()); sv.cid = R().toString(36).slice(2, 10); sv.wd = 0; sv.vs = { w: 0, l: 0, d: 0 }; save(); theme(); go("home"); help(); };
    const way = (icon, a, b, f, cls) => B([icon, h("span", {}, a, h("small", {}, b))], f, "way " + cls), dice = canvas(30, 30, c => { c.beginPath(); c.roundRect(3, 3, 24, 24, 6); ink(c, "#fff", 2.5); c.fillStyle = QB.INK; [[9, 9], [21, 9], [15, 15], [9, 21], [21, 21]].forEach(q => { c.beginPath(); c.arc(q[0], q[1], 2.3, 0, 7); c.fill(); }); });
    const pic = canvas(200, 300, c => { QB.logo(c, 100, 62, 4.6, t.k); const p = ace(i, 3); QB.draw(c, 100, 286, 1.75, { ...p.look, face: "joy", team: t.k, num: p.num }); });
    modal(h("div", { cls: "box start", style: `--c:${T.main};--i:${T.ink}` }, h("div", { cls: "who-t" }, pic), h("form", { onsubmit: e => { e.preventDefault(); nm.blur(); } },
      h("div", { cls: "st-h" }, h("h2", {}, t.n), B("重選球隊", close, "sm")), h("label", {}, "你的暱稱", h("small", {}, "最多 8 個字")), h("div", { cls: "nm" }, nm, B(dice, () => { nm.value = st.name = nick(); }, "dice", { "aria-label": "隨機換一個暱稱" })),
      // 註冊:帳號裡已經有存檔的話,signUp 會載入那一份,不會開新的
      g ? way("", "開始遊戲", "已登入:" + g.name, start, "go") : [way(glogo(), "用 Google 註冊並開始", "進度存雲端,換手機也能接著玩", async () => { if (await signUp() && !sv) start(); }, "reg go"), way("", "先用訪客玩", "進度只存在這台裝置,之後可以再註冊", start, "")])));
  }

  // 主畫面
  // ---------- 主畫面按鈕的背景圖:畫完再降飽和度、蓋一層淡色 ----------
  const rays = (c, x, y, n, f) => { c.fillStyle = f; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + .1, s = 3.14 / n; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 400, y + Math.sin(a) * 400); c.lineTo(x + Math.cos(a + s) * 400, y + Math.sin(a + s) * 400); c.fill(); } };
  const ink = (c, f, w) => { if (f) { c.fillStyle = f; c.fill(); } c.strokeStyle = QB.INK; c.lineWidth = w || 2.5; c.lineJoin = c.lineCap = "round"; c.stroke(); };
  function scene(w, hh, paint, sat, veil) { const k = canvas(w, hh, c => { paint(c, w, hh); c.globalCompositeOperation = "saturation"; c.globalAlpha = sat; c.fillStyle = "#808080"; c.fillRect(0, 0, w, hh); c.globalCompositeOperation = "source-over"; c.globalAlpha = veil; c.fillStyle = "#fffaf0"; c.fillRect(0, 0, w, hh); }); k.className = "art"; k.setAttribute("aria-hidden", "true"); return k; }
  const ART = {
    play(c, w, hh) {                                                 // 球場上投打對決
      const T = col(sv.team), l = QC.lineCards(sv).filter(Boolean), bat = l.find(x => P(x).pos !== "P"), foe = (sv.team + 3) % 6, pit = ace(foe, 3, true);
      c.fillStyle = T.light; c.fillRect(0, 0, w, hh); rays(c, w / 2, 74, 14, T.main); c.fillStyle = "#79c267"; c.beginPath(); c.ellipse(w / 2, hh + 46, w * .75, 104, 0, 0, 7); c.fill(); c.fillStyle = "#dc9c68"; c.beginPath(); c.ellipse(w / 2, hh + 34, w * .62, 66, 0, 0, 7); c.fill();
      QB.draw(c, 58, hh - 12, 1.2, { ...(bat ? P(bat) : QC.PLAYERS[0]).look, team: T.ch, num: (bat ? P(bat) : QC.PLAYERS[0]).num, pose: "ready", hat: "helmet", face: "fire", noShadow: true }); QB.draw(c, w - 56, hh - 12, 1.2, { ...pit.look, team: kk(foe), num: pit.num, pose: "set", hat: "cap", face: "focus", noShadow: true });
      c.save(); c.translate(w - 128, 32); c.strokeStyle = "#fff"; c.lineWidth = 4; c.lineCap = "round"; [[14, -6, 30], [16, 1, 36], [13, 8, 27]].forEach(q => { c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[2], q[1] - 4); c.stroke(); }); c.beginPath(); c.arc(0, 0, 9, 0, 7); ink(c, "#fff"); c.restore();
    },
    draft(c, w, hh) {                                                // 三張攤開的球員卡
      c.fillStyle = "#ffdf7e"; c.fillRect(0, 0, w, hh); rays(c, w / 2, hh * .8, 12, "#f8c84a"); const pk = (r, t) => ace(t, r).i;
      [[-.3, -40, 6, 1, 4], [.3, 40, 6, 2, 3], [0, 0, 0, 3, sv.team]].forEach(([a, x, y, r, t]) => { c.save(); c.translate(w / 2 + x, hh * .74 + y); c.rotate(a); c.translate(-29, -23); paintCard(c, { p: pk(r, t), s: 0, c: 1 }, 58); c.restore(); });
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
    snd(c, w, hh) { c.fillStyle = "#fbe3c4"; c.fillRect(0, 0, w, hh); const x = w / 2 - 16, y = hh / 2; c.beginPath(); c.moveTo(x - 12, y - 6); c.lineTo(x - 4, y - 6); c.lineTo(x + 8, y - 16); c.lineTo(x + 8, y + 16); c.lineTo(x - 4, y + 6); c.lineTo(x - 12, y + 6); c.closePath(); ink(c, "#f0a850", 2); if (!QM.muted()) [9, 17, 25].forEach(r => { c.beginPath(); c.arc(x + 10, y, r, -.8, .8); ink(c, null, 2.5); }); },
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
  SC.home = () => {
    if (bgNow === "" || (bgNow[0] === "t" && bgNow !== "t" + sv.team)) bgHome();
    const cv = document.createElement("canvas"); cv.id = "homeCv"; const r = 2; cv.width = W * r; cv.height = H * r; cv.style.width = W + "px"; cv.style.height = H + "px"; const c = cv.getContext("2d"), mk = () => { const k = document.createElement("canvas"), b = k.getContext("2d"); k.width = cv.width; k.height = cv.height; b.scale(r, r); QBG.paint(b, bgNow, W, col(sv.team)); return k; }; if (Date.now() >= bgAt) bgRnd(); let bgc = mk(), old = null, t0 = 0;
    const best = QC.lineCards(sv).filter(Boolean).sort((a, z) => QC.power(z) - QC.power(a)).slice(0, W < 1040 ? 3 : 5), cx = (W - 346) / 2, at = [[0, 500, 2.35, "cheer"], [-160, 468, 1.75], [160, 468, 1.75], [-282, 424, 1.35], [282, 424, 1.35]], big = P(best[0] || { p: 0 });
    const hg = [["g", "一般", QC.DAILY.gMax, "#eec25a", "#b98a5e"], ["e", "菁英", QC.DAILY.eMax, "#a583dc", "#77609c"]].map(q => ({ q, k: canvas(92, 122, () => {}) })), pour = t => hg.forEach(({ q, k }) => glass(k.getContext("2d"), t, sv.tk[q[0]], q[2], q[3], q[4]));
    const paint = t => { homeRaf = requestAnimationFrame(paint); pour(t); if (Date.now() >= bgAt) { old = bgc; t0 = t; bgRnd(); bgc = mk(); } c.setTransform(1, 0, 0, 1, 0, 0); if (old) { const f = Math.min(1, (t - t0) / 900); c.drawImage(old, 0, 0); c.globalAlpha = f; c.drawImage(bgc, 0, 0); c.globalAlpha = 1; if (f === 1) old = null; } else c.drawImage(bgc, 0, 0); c.scale(r, r); const T = col(sv.team), spots = at.slice(0, best.length).map(q => [cx + q[0], q[1], q[2]]); QBS.world(c, bgNow, t, spots); best.map((cd, i) => [cd, i]).reverse().forEach(([cd, i]) => { const p = P(cd), [x, y, k] = spots[i]; QBS.skin(p.look.skin); QB.draw(c, x, y, k, { ...p.look, hat: "cap", ...QBS.act(bgNow, i, t, p.pos === "P", T, p.num, best.length), team: kk(sv.team), num: p.num }); }); }; homeRaf = requestAnimationFrame(paint);
    const lg = QC.LEAGUE[QC.leagueOf(sv.pts)], day = h("div", { cls: "day" }), tk = () => { day.textContent = `每日重置 ${left(QC.nextReset(Date.now()))} 後 · 賽季剩 ${left(QC.seasonEnd(sv.season))}`; }; tk(); tmr = setInterval(tk, 1000);
    const err = QC.lineError(sv);
    pour(0); const big2 = (k, t, s, f, cls) => B([pic(k), h("span", {}, t), h("small", {}, s)], f, cls), sm = (k, t, f) => B([pic(k), h("span", {}, t)], f);
    return [cv, nagBox("註冊帳號,保存進度", "換手機也能接著玩", () => { sv.nag = sv.day + 3; save(); nag(); }), h("button", { type: "button", cls: "sand", "aria-label": `選秀會累積次數:一般 ${sv.tk.g} 次,最多 ${QC.DAILY.gMax};菁英 ${sv.tk.e} 次,最多 ${QC.DAILY.eMax}`, onclick: () => { QM.snd("tap"); go("draft"); } }, hg.map(({ q, k }) => h("span", { cls: "hg" }, k, h("b", { cls: sv.tk[q[0]] >= q[2] ? "full" : "" }, `${q[1]} ${sv.tk[q[0]]}/${q[2]}`)))), h("div", { cls: "bar" }, canvas(46, 46, k => { k.fillStyle = col(sv.team).main; k.beginPath(); k.arc(23, 23, 22, 0, 7); k.fill(); QB.logo(k, 23, 23, 1.6, kk(sv.team)); }), h("div", {}, h("strong", {}, sv.name), h("span", {}, `${lg.n} · ${sv.pts} 分`))), h("div", { cls: "low" }, day, h("button", { type: "button", cls: "swap", onclick: () => { QM.snd("tap"); bgSet(bgNow[0] === "t" ? 0 : bgNow + 1 < QBG.LIST.length ? bgNow + 1 : "t" + sv.team); go("home", true); toast(bgNow[0] === "t" ? QC.TEAMS[sv.team].n + "主場" : QBG.LIST[bgNow].n); } }, "換背景")),
      h("div", { cls: "menu" }, big2("play", "出戰", err ? "先補滿先發名單" : "跟電腦比賽", () => go("play"), "play"), big2("draft", "選秀會", "抽新球員", () => go("draft")), big2("team", "隊伍管理", `球員卡 ${sv.cards.length} 張`, () => go("team")), big2("vs", "對戰", "跟朋友連線", () => go("vs")), big2("rank", "排行榜", "看頂尖玩家", () => go("rank")), h("div", { cls: "foot" }, sm("help", "玩法", help), B([canvas(30, 30, c => { c.scale(.75, .75); ART.gear(c, 40, 40); }), h("span", {}, "設定")], gearMenu, "gear", { "aria-haspopup": "menu", "aria-expanded": "false" })))];
  };
  function help() { modal(h("div", { cls: "box", style: "width:720px" }, h("h2", {}, "怎麼玩"), h("p", {}, h("b", {}, "打擊:"), "拖曳移動準心,球到本壘時按「巧打」。「強打」準心比較小,但打得更遠。電腦用滑鼠瞄準,左鍵巧打、右鍵強打。"), h("p", {}, h("b", {}, "投球:"), "選球種,點一下選落點,再按「投球」。投手累了就按「換投手」。壘上有人時可以「牽制」,每位打者最多兩次;看到跑者離開壘包很遠,就是可能要盜壘,這時候最容易抓到。"), h("p", {}, h("b", {}, "養成:"), "每天 09:00 重置,補充抽卡次數,也會重擲球員狀態。讓球員休假一天,隔天狀態一定是「好」。"), h("p", {}, h("b", {}, "變強:"), "同隊同背號的卡可以升星,五張同等級的卡,其中一位會升成高一級。每位球員都有 N、R 卡,今年表現前 30% 的才有 SR,前 15% 的才有 SSR。先發裡同隊每多一人,那一隊的球員能力加 1.2%。"), h("p", {}, h("b", {}, "積分賽:"), "打三局,差 10 分就提前結束。三個月結算一次,聯盟越高,對手越強。"), h("div", { cls: "row" }, B("知道了", close, "go")))); }
  // 主畫面右下角的齒輪:點了往上展開,點別的地方或按 Esc 就收起來
  function gearMenu() {
    const old = document.querySelector(".gm"), g = document.querySelector(".foot .gear"); if (old) return old.shut(); if (!g) return;
    const u = A && A.state().user, on = u && u.google, snd = h("small", {}), lab = () => { snd.textContent = QM.muted() ? "關" : "開"; }; lab();
    const it = (k, t, s, f, cls) => h(typeof f === "string" ? "a" : "button", { ...(typeof f === "string" ? { href: f } : { type: "button", onclick: f }), role: "menuitem", cls: cls || "" }, canvas(34, 34, c => { c.save(); c.scale(.85, .85); c.beginPath(); c.arc(20, 20, 20, 0, 7); c.clip(); ART[k](c, 40, 40); c.restore(); }), h("span", {}, t), s);
    const m = h("div", { cls: "gm", role: "menu", "aria-label": "設定" },
      it("acct", "帳號", h("small", {}, on ? u.name : "還沒註冊"), () => { QM.snd("tap"); m.shut(); acct(); }, guest() ? "dot" : ""),
      it("snd", "音效", snd, () => { QM.setMute(!QM.muted()); QM.snd("tap"); lab(); const k = m.children[1].querySelector("canvas").getContext("2d"); k.save(); k.scale(.85, .85); k.beginPath(); k.arc(20, 20, 20, 0, 7); k.clip(); ART.snd(k, 40, 40); k.restore(); }),
      it("say", "建議", h("small", {}, "回報給作者"), () => { QM.snd("tap"); m.shut(); feedback(); }),
      it("site", "作者網站", "", "./"));
    const out = e => { if (!m.contains(e.target) && !g.contains(e.target)) m.shut(); }, esc = e => { if (e.key === "Escape") { m.shut(); g.focus(); } };
    m.shut = () => { m.remove(); g.setAttribute("aria-expanded", "false"); removeEventListener("pointerdown", out, true); removeEventListener("keydown", esc); }; addEventListener("pointerdown", out, true); addEventListener("keydown", esc);
    g.setAttribute("aria-expanded", "true"); $("screen").append(m); m.firstChild.focus({ preventScroll: true });
  }
  // 建議:和網站的「意見回饋」寄到同一個信箱,但留在遊戲裡填。沒送出就關掉的話,內容先留著
  const FB_KEY = "128e9bcf-e037-42e3-b6e0-843f672eef92"; let draft = { type: "功能建議", text: "", email: null };
  function feedback() {
    const r = A && A.raw(), u = r && r.user, mine = u && !u.isAnonymous ? u.email || ((u.providerData || []).find(p => p.email) || {}).email || "" : ""; if (draft.email == null && mine) draft.email = mine;
    const msg = h("p", { cls: "fb-msg", role: "status" }), n = h("small", {}), cnt = () => { n.textContent = ta.value.length + " / 2000"; };
    const ta = h("textarea", { maxlength: 2000, "aria-label": "內容", placeholder: "想要什麼新功能,或是哪裡怪怪的?", oninput: () => { draft.text = ta.value; cnt(); } }), em = h("input", { type: "email", autocomplete: "email", "aria-label": "Email(選填)", placeholder: "Email(選填,想收到回覆再填)", oninput: () => { draft.email = em.value; } }); ta.value = draft.text; em.value = draft.email || ""; cnt();
    const kinds = [["功能建議", "建議"], ["問題回報", "問題"], ["其他", "其他"]].map(([v, t]) => B(t, () => { draft.type = v; kinds.forEach(b => b.setAttribute("aria-pressed", String(b.v === v))); }, "kind")); kinds.forEach((b, i) => { b.v = ["功能建議", "問題回報", "其他"][i]; b.setAttribute("aria-pressed", String(b.v === draft.type)); });
    const send = B("送出", async () => {
      const text = ta.value.trim(), email = em.value.trim(), bad = t => { msg.textContent = t; }; if (text.length < 5) return bad("請至少寫 5 個字"); if (email && !em.checkValidity()) return bad("Email 格式好像不對");
      send.disabled = true; send.textContent = "送出中…"; bad("");
      try {
        const body = { access_key: FB_KEY, subject: "[PAMAN 小工具] " + draft.type + " - 職棒背號王", from_name: "PAMAN 小工具 意見回饋", "類型": draft.type, "相關頁面": "職棒背號王", "內容": text, "裝置": navigator.userAgent, "來源": "qball.html" }; if (email) { body.email = email; body.replyto = email; }
        const q = await fetch("https://api.web3forms.com/submit", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) }), j = await q.json().catch(() => ({})); if (!q.ok || j.success === false) throw 0;
        draft = { type: "功能建議", text: "", email: draft.email }; if (box.isConnected) say("收到了,謝謝!", email ? "已經寄給作者,需要的話會回覆到你的 Email。" : "已經寄給作者了。"); else toast("建議已送出,謝謝!");
      } catch (_) { bad("沒有送出去,請檢查網路後再試一次。內容還在,不用重寫。"); send.disabled = false; send.textContent = "送出"; }
    }, "go");
    const box = modal(h("div", { cls: "box fb" }, h("div", { cls: "fb-h" }, h("h2", {}, "建議與回報"), ...kinds), ta, h("div", { cls: "fb-e" }, em, n), msg, h("div", { cls: "row" }, B("關閉", close), send)));
  }
  function acct() {
    const s = A ? A.state() : { user: null }, g = s.user && s.user.google;
    say("帳號", [g ? `已用 Google 登入:${s.user.name}` : "現在的進度只跟著這台裝置。用 Google 註冊後,換手機也能接著玩。", h("p", { cls: "note" }, cloudReady ? "雲端存檔已連上。" : "雲端存檔目前連不上,進度先存在這台裝置。")], [!g && A && B([glogo(), h("span", {}, "用 Google 註冊或登入")], signUp, "login"), B("登出", logout), B("關閉", close, "go")]).style.width = "560px";
  }
  function seasonBox(r) { modal(h("div", { cls: "box", style: "width:600px" }, h("h2", {}, QC.seasonName(r.season) + " 賽季結算"), h("p", {}, `${QC.LEAGUE[r.league].n},${r.pts} 分,${r.w} 勝 ${r.l} 敗 ${r.d} 和`), h("p", {}, `獎勵:一般池 ${r.g} 次` + (r.cards.length ? `,${r.cards.length} 張球員卡` : "")), h("div", { style: "display:flex;gap:12px;margin-top:10px" }, r.cards.map(c => cardEl(c, 110))), h("div", { cls: "row" }, B("開始新賽季", () => { close(); go("home"); }, "go")))); }

  // ---------- 隊伍管理 ----------
  const SPOT = { CF: [50, 9], LF: [17, 19], RF: [83, 19], SS: [34, 37], "2B": [66, 37], "3B": [13, 53], "1B": [87, 53], SP: [50, 55], C: [50, 87], DH: [13, 88], RP: [87, 88] };
  const SHORT = { ...QC.POSN, SP: "先發", RP: "後援", DH: "指定" };
  function sorted(l) { return l.sort((a, b) => P(b).r - P(a).r || QC.power(b) - QC.power(a) || a.p - b.p || b.s - a.s); }
  function pager(list, per, draw) { st.pg = Math.min(st.pg || 0, Math.max(0, Math.ceil(list.length / per) - 1)); const n = Math.ceil(list.length / per), re = d => { st.pg += d; go(screen, true); }; return { items: list.slice(st.pg * per, st.pg * per + per).map(draw), nav: n > 1 ? [B("‹", () => re(-1), "sm", { disabled: !st.pg, "aria-label": "上一頁" }), h("span", {}, `${st.pg + 1} / ${n}`), B("›", () => re(1), "sm", { disabled: st.pg >= n - 1, "aria-label": "下一頁" })] : [] }; }
  SC.team = () => {
    st.tab = st.tab || "edit"; const tab = (k, t) => B(t, () => { st = { tab: k }; go("team", true); }, "sm" + (st.tab === k ? " on" : ""), { "aria-pressed": String(st.tab === k) });
    return [topbar("隊伍管理", tab("edit", "編輯隊伍"), tab("mix", "合成"), tab("rest", "休假")), h("div", { cls: "body" }, { edit, mix, rest }[st.tab]())];
  };
  function edit() {
    const L = QC.lineCards(sv), slot = st.slot, cnt = QC.TEAMS.map((_, i) => QC.mates(L, i)), top = cnt.indexOf(Math.max(...cnt));
    const dia = h("div", { cls: "dia" }, canvas(430, 446, c => { c.fillStyle = "#7cc254"; c.fillRect(0, 0, 430, 446); c.fillStyle = "#dd9b62"; c.beginPath(); c.moveTo(215, 440); c.lineTo(10, 235); c.quadraticCurveTo(215, 60, 420, 235); c.fill(); c.fillStyle = "#8ccd63"; c.beginPath(); c.moveTo(215, 376); c.lineTo(94, 255); c.lineTo(215, 150); c.lineTo(336, 255); c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 190); c.lineTo(215, 405); c.lineTo(430, 190); c.stroke(); }));
    QC.SLOTS.forEach((k, i) => { const cd = L[i], a = SPOT[k], p = cd && P(cd), off = cd && k !== "SP" && k !== "RP" && QC.posFit(p, k) < 1; dia.append(h("button", { type: "button", cls: "slot" + (slot === k ? " on" : "") + (cd ? "" : " none"), style: `left:${a[0]}%;top:${a[1]}%`, "aria-pressed": String(slot === k), onclick: () => { QM.snd("tap"); st.slot = slot === k ? null : k; st.pg = 0; go("team", true); } }, canvas(66, 58, c => { if (cd) QB.face(c, 33, 34, .74, { ...p.look, team: kk(p.t), hat: k === "C" ? "catcher" : "cap" }); }), h("b", {}, (SHORT[k]) + (cd ? (off ? " 不擅長" : " " + QC.power(cd)) : " 空")))); });
    const list = sorted(sv.cards.filter(c => !slot || QC.canPlay(P(c), slot))); if (slot && slot !== "SP" && slot !== "RP" && slot !== "DH") list.sort((a, b) => QC.posFit(P(b), slot) - QC.posFit(P(a), slot));
    const cols = Math.floor((W - 476) / 110), pg = pager(list, cols * 2, c => cardEl(c, 104, () => { if (!slot) return cardBox(c, true); if (c.r) return toast(P(c).name + " 休假中,明天才能出賽"); if (QC.setSlot(sv, slot, c.id)) { QM.snd("card"); save(); go("team", true); } }, { cls: c.r ? "dim" : "", tag: c.r ? "休假" : QC.inLine(sv, c.id) ? SHORT[QC.SLOTS.find(k => sv.line[k] === c.id)] : "", sel: slot && sv.line[slot] === c.id }));
    const err = QC.lineError(sv);
    return h("div", { cls: "two", style: "grid-template-columns:438px 1fr" }, dia, h("div", { cls: "side" }, h("div", { cls: "row" }, h("span", {}, slot ? `選一張卡放到「${SHORT[slot]}」` : "點位置換人,點卡片看能力,點下方兩個棒次互換"), h("span", { cls: "sp" }), pg.nav), h("div", { cls: "cards", style: `grid-template-columns:repeat(${cols},104px)` }, pg.items), h("div", {}, h("div", { cls: "order", title: "棒次,點兩個人互換" }, sv.bat.map((k, i) => { const c = L[QC.SLOTS.indexOf(k)]; return h("button", { type: "button", cls: st.ord === i ? "on" : "", "aria-label": `第 ${i + 1} 棒`, onclick: () => { QM.snd("tap"); if (st.ord == null) st.ord = i; else { const a = st.ord; [sv.bat[a], sv.bat[i]] = [sv.bat[i], sv.bat[a]]; st.ord = null; save(); } go("team", true); } }, h("div", {}, i + 1), c ? P(c).tag : "空"); }))),
      h("div", { cls: "row" }, h("span", { cls: err ? "bad" : "" }, err || `${QC.TEAMS[top].n} ${cnt[top]} 人,能力 +${((QC.synergy(cnt[top]) - 1) * 100).toFixed(1)}%`), h("span", { cls: "sp" }), B("自動:同隊", () => { QC.autoLine(sv, top); save(); go("team", true); }, "sm"), B("自動:最強", () => { QC.autoLine(sv); save(); go("team", true); }, "sm go"))));
  }
  const mats = (a, c) => c !== a && P(c).who === P(a).who && P(c).r <= P(a).r && !QC.inLine(sv, c.id);   // 可以拿來升星的材料
  function mix() {
    st.mode = st.mode || "star"; st.sel = st.sel || []; const m = (k, t) => B(t, () => { st = { tab: "mix", mode: k }; go("team", true); }, "sm" + (st.mode === k ? " on" : "")), cols = Math.floor((W - 330) / 110); let list, info, act;
    if (st.mode === "star") {
      const n = {}; sv.cards.forEach(c => { (n[P(c).who] = n[P(c).who] || []).push(c); }); const all = sv.cards.filter(c => c.s < QC.MAXSTAR && n[P(c).who].some(x => mats(c, x))), seen = {}, v = c => P(c).r * 20 + (QC.inLine(sv, c.id) ? 10 : 0) + c.s; all.forEach(c => { const o = seen[P(c).who]; if (!o || v(c) > v(o)) seen[P(c).who] = c; }); list = sorted(Object.values(seen));
      const a = sv.cards.find(c => c.id === st.sel[0]), mat = a && sv.cards.filter(c => mats(a, c)).sort((x, y) => P(x).r - P(y).r || x.s - y.s)[0]; info = a ? [cardEl(a, 130), h("p", {}, `${a.s} 星 → ${Math.min(QC.MAXSTAR, a.s + 1 + (mat ? mat.s : 0))} 星`), h("p", { cls: "note" }, mat ? `每一星全部能力 +3。會用掉另一張 ${QC.RAR[P(mat).r]} ${P(a).name}。` : "沒有可以用的材料了。")] : [h("p", {}, "同隊同背號有兩張以上,可以合成升星,最多五星。材料等級低也可以,會先用等級最低的。"), !list.length && h("p", { cls: "note" }, "現在沒有重複的球員卡。")];
      act = B("升星", () => { const r = QC.starUp(sv, a.id, mat.id); if (r) { save(); QM.snd("good"); toast(`${P(r).name} 升到 ${r.s} 星`); st.sel = []; go("team", true); } }, "go", { disabled: !mat });
    } else {
      const r0 = st.sel.length ? P(sv.cards.find(c => c.id === st.sel[0])).r : -1; list = sorted(sv.cards.filter(c => P(c).r < 3 && !QC.inLine(sv, c.id) && (r0 < 0 || P(c).r === r0))).reverse(); info = [h("p", {}, "選五張同等級的卡,其中隨機一位會升成高一級。標「可升」的才有更高級的卡;五張都沒有的話,會換到別人的。"), h("p", {}, h("b", {}, `已選 ${st.sel.length} / 5`), r0 >= 0 ? `,${QC.RAR[r0]} → ${QC.RAR[r0 + 1]}` : ""), h("p", { cls: "note" }, "先發名單裡的卡不會出現。")];
      act = [B("清除", () => { st.sel = []; go("team", true); }, "sm", { disabled: !st.sel.length }), B("合成", () => { const k = QC.rankUp(sv, st.sel, R); if (k) { save(); st.sel = []; reveal([k], () => go("team", true)); } }, "go", { disabled: st.sel.length !== 5 })];
    }
    const pg = pager(list, cols * 2, c => cardEl(c, 104, () => { QM.snd("tap"); const i = st.sel.indexOf(c.id); if (i >= 0) st.sel.splice(i, 1); else if (st.mode === "star") st.sel = [c.id]; else if (st.sel.length < 5) st.sel.push(c.id); go("team", true); }, { sel: st.sel.includes(c.id), tag: st.mode === "rank" && P(c).r && P(c).top > P(c).r ? "可升" : "" }));
    return h("div", { cls: "two", style: "grid-template-columns:1fr 280px" }, h("div", { cls: "side" }, h("div", { cls: "row" }, m("star", "升星"), m("rank", "升階"), h("span", { cls: "sp" }), pg.nav), h("div", { cls: "cards", style: `grid-template-columns:repeat(${cols},104px)` }, pg.items)), h("div", { cls: "panel side" }, info, h("div", { cls: "row", style: "margin-top:auto" }, act)));
  }
  function rest() {
    const cols = Math.floor((W - 24) / 110), list = sorted(sv.cards.slice()).sort((a, b) => (b.r ? 1 : 0) - (a.r ? 1 : 0) || a.c - b.c), pg = pager(list, cols * 2, c => cardEl(c, 104, () => cardBox(c, true), { cls: c.r ? "dim" : "", tag: c.r ? "休假" : "" }));
    return h("div", { cls: "side", style: "height:100%" }, h("div", { cls: "row" }, h("span", {}, "狀態差的球員能力少 10%。休假後當天不能出賽,明天 09:00 回來時狀態一定是「好」。"), h("span", { cls: "sp" }), pg.nav), h("div", { cls: "cards", style: `grid-template-columns:repeat(${cols},104px)` }, pg.items));
  }

  // ---------- 選秀會 ----------
  SC.draft = () => {
    const pool = (k, bg, fg, p, note, btns) => { const x = QC.POOL[k]; return h("div", { cls: "pool", style: `background:${bg};color:${fg}` }, canvas(236, 262, c => { const l = QC.PLAYERS.filter(q => q.r === p && q.start >= 0); QB.draw(c, 124, 262, 1.75, { ...l[(sv.day * 7 + p * 13) % l.length].look, team: kk(l[(sv.day * 7 + p * 13) % l.length].t), pose: "cheer", face: "joy", noShadow: true }); }), h("h2", {}, x.n), h("button", { type: "button", cls: "see", "aria-label": `看${x.n}裡有哪些球員`, onclick: () => { QM.snd("tap"); st = { pool: k, r: p, t: sv.team }; go("roster", true); } }, h("span", {}, `看池內 ${QC.WHO.length} 位球員 ›`)), h("div", { cls: "rate" }, x.rate.map((v, i) => v ? h("span", {}, QC.RAR[i] + " ", h("b", {}, +(v * 100).toFixed(1) + "%")) : null)), h("div", { cls: "left" }, "剩 ", h("b", {}, sv.tk[k]), " 次"), h("p", { style: "font-size:16px;max-width:290px" }, note), h("div", { cls: "row" }, btns.map(n => B(n === 1 ? "抽 1 次" : `抽 ${n} 次`, () => { const r = QC.draw(sv, k, n, R); if (!r) return toast(sv.cards.length + n > QC.MAXCARDS ? "卡片滿了,先合成一些" : "次數不夠,明天 09:00 補充"); save(); pull(r, () => go("draft", true)); }, n > 1 ? "gold" : "", { disabled: sv.tk[k] < n })))); };
    return [topbar("選秀會", ...tks()), h("div", { cls: "body two", style: "grid-template-columns:1fr 1fr;height:auto" }, pool("g", "#bfe3f5", "#2b2230", 1, `每天給 ${QC.DAILY.g} 次,最多存 ${QC.DAILY.gMax} 次。積分賽贏球每天最多再拿 5 次。抽 10 次至少有一張 R。`, [1, 10]), pool("e", "#3a2c52", "#fff", 3, `每天給 ${QC.DAILY.e} 次,最多存 ${QC.DAILY.eMax} 次。連續 ${QC.PITY - 1} 次沒有 SSR,第 ${QC.PITY} 次一定是 SSR。再 ${QC.PITY - sv.pity} 次就保底。`, [1, 2]))];
  };
  // 卡池裡有哪些球員:點卡池就會展開
  const KIND = { all: ["全部", () => true], P: ["投手", p => p.pos === "P"], C: ["捕手", p => p.poss && p.poss.includes("C")], IF: ["內野", p => p.poss && p.poss.some(k => /B$|SS/.test(k))], OF: ["外野", p => p.poss && p.poss.some(k => /F$/.test(k))] };
  SC.roster = () => {
    const x = QC.POOL[st.pool], re = o => { Object.assign(st, { pg: 0 }, o); go("roster", true); }, on = (t, v, k, cls) => B(t, () => re({ [k]: v }), "sm" + (st[k] === v ? " on" : "") + (cls || ""), { "aria-pressed": String(st[k] === v) }); st.kd = st.kd || "all"; st.by = st.by || "pw";
    const have = new Set(sv.cards.map(c => c.p)), size = QC.WHO.filter(w => w.t === st.t && w.top >= st.r).length, cols = Math.floor((W - 24) / 112), pw = p => QC.power({ p: p.i });
    const list = QC.PLAYERS.filter(p => p.r === st.r && p.t === st.t && KIND[st.kd][1](p)).sort(st.by === "pw" ? (a, b) => pw(b) - pw(a) || a.i - b.i : (a, b) => +a.num - +b.num || a.i - b.i), pg = pager(list, cols * 2, p => cardEl({ p: p.i, s: 0, c: 1 }, 104, () => { QM.snd("tap"); cardBox({ p: p.i, s: 0, c: 1 }); }, { tag: have.has(p.i) ? "已有" : "" }));
    return [h("div", { cls: "top" }, B("返回", () => go("draft"), "sm"), h("h1", {}, x.n + "的球員"), h("span", { cls: "sp" }), x.rate.map((v, i) => v ? on(`${QC.RAR[i]} ${+(v * 100).toFixed(1)}%`, i, "r") : null)),
      h("div", { cls: "body side" }, h("div", { cls: "row tms" }, QC.TEAMS.map((t, i) => { const T = QB.TEAM[t.k], b = on([canvas(28, 28, c => { c.fillStyle = T.main; c.strokeStyle = QB.INK; c.lineWidth = 2; c.beginPath(); c.arc(14, 14, 12.5, 0, 7); c.fill(); c.stroke(); QB.logo(c, 14, 14, .9, t.k); }), t.s], i, "t"); b.style.cssText = `--c:${T.main};--i:${T.ink}`; return b; }), h("span", { cls: "sp" }), h("span", { cls: "note" }, `${size} 位,每位 ${(x.rate[st.r] / 6 / size * 100).toFixed(3)}%`)),
        h("div", { cls: "row" }, Object.keys(KIND).map(k => on(KIND[k][0], k, "kd")), h("span", { cls: "sp" }), B(st.by === "pw" ? "排序:能力" : "排序:背號", () => re({ by: st.by === "pw" ? "num" : "pw" }), "sm"), pg.nav), h("div", { cls: "cards", style: `grid-template-columns:repeat(${cols},104px);justify-content:start` }, pg.items.length ? pg.items : h("p", { style: "grid-column:1/-1" }, "這一隊沒有這種位置的球員。")))];
  };
  function pull(cs, done) {                                          // 先播抽卡動畫,再翻卡
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return reveal(cs, done); const l = QC.lineCards(sv).filter(Boolean), b = l.filter(x => P(x).pos !== "P").sort((x, y) => QC.power(y) - QC.power(x))[0] || cs[0], best = Math.max(...cs.map(c => P(c).r));
    const a = QBA.play({ W, r: best, bat: { ...P(b).look, num: P(b).num }, team: kk(sv.team), snd: QM.snd, done: () => { close(); reveal(cs, done, best === 3); } }); modal(h("div", { cls: "reveal show" }, a.el, B("跳過", a.skip, "sm skip")));
  }
  function reveal(cs, done, wow) {
    const w = cs.length > 5 ? 128 : cs.length > 2 ? 150 : 214, box = h("div", { cls: "cards", style: `grid-template-columns:repeat(${Math.min(5, cs.length)},${w}px)` }), end = B("繼續", () => { close(); done(); }, "gold"), wrap = h("div", { cls: "reveal" + (cs.some(c => P(c).r === 3) ? " best" : "") + (wow ? " wow" : "") }, box, end); modal(wrap);
    cs.forEach((c, i) => { const e = cardEl(c, w, null, { cls: "flip" }); e.style.animationDelay = i * 130 + "ms"; if (c.neu) e.append(h("span", { cls: "new" }, "新")); if (P(c).r === 3) e.style.overflow = "visible"; box.append(e); setTimeout(() => { if (e.isConnected) QM.snd(P(c).r > 1 ? "rare" : "card"); }, i * 130); delete c.neu; });
  }

  // ---------- 出戰 ----------
  SC.play = () => {
    const lg = QC.leagueOf(sv.pts), t = QC.teamStat(sv.rec), n = k => t[k] || 0, err = QC.lineError(sv), g = sv.rec.w + sv.rec.l + sv.rec.d, nx = QC.LEAGUE[lg + 1], D = (a, b) => h("div", {}, h("dt", {}, a), h("dd", {}, b));
    return [topbar("出戰", h("span", { cls: "tk" }, QC.seasonName(sv.season) + "賽季,剩 " + left(QC.seasonEnd(sv.season)))), h("div", { cls: "body side" }, h("div", { cls: "lad" }, QC.LEAGUE.map((l, i) => h("div", { cls: i === lg ? "now" : i < lg ? "past" : "" }, h("b", {}, l.n), i === lg ? sv.pts + " 分" : l.at + " 分"))),
      h("div", { style: "display:grid;grid-template-columns:1.5fr 1fr;gap:14px;flex:1" }, h("div", { cls: "panel side" }, h("h2", {}, "積分賽"), h("p", {}, `打三局,對手是${QC.LEAGUE[lg].n}的電腦球隊。贏 +${QC.LEAGUE[lg].win} 分起,輸 -${QC.LEAGUE[lg].lose} 分。` + (nx ? `再 ${nx.at - sv.pts} 分升到${nx.n}。` : "你已經在最高的聯盟。")), h("dl", { cls: "nums" }, D("戰績", g ? `${sv.rec.w}-${sv.rec.l}-${sv.rec.d}` : "–"), D("打擊率", n("ab") ? QC.fmtAvg(n("avg")) : "–"), D("失誤率", n("ch") ? (n("err") * 100).toFixed(1) + "%" : "–"), D("防禦率", n("out") ? n("era").toFixed(2) : "–"), D("全壘打", n("hr")), D("上壘率", n("ab") ? QC.fmtAvg(n("obp")) : "–"), D("盜壘", `${n("sb")}/${n("sb") + n("cs")}`), D("三振", n("pso"))), h("div", { cls: "row", style: "margin-top:auto" }, err && h("span", { cls: "bad" }, err), h("span", { cls: "sp" }), g ? B("球員成績", recBox) : null, B("開始積分賽", () => solo(true), "go", { disabled: !!err }))),
        h("div", { cls: "panel side" }, h("h2", {}, "隨機賽"), h("p", {}, "不計積分,拿來練習。選一個對手的程度。"), h("div", { style: "display:grid;gap:7px" }, QC.LEAGUE.map((l, i) => B(l.n, () => solo(false, i), "sm", { disabled: !!err }))))))];
  };
  function recBox() {
    const l = Object.entries(sv.rec.p).map(([p, q]) => ({ p: P({ p }), q, r: QC.rates(q) })), bt = l.filter(x => x.p.pos !== "P").sort((a, b) => b.r.avg - a.r.avg).slice(0, 9), pt = l.filter(x => x.p.pos === "P").slice(0, 3), n = (q, k) => q[k] || 0, td = a => h("tr", {}, a.map(x => h("td", {}, x))), th = a => h("tr", {}, a.map(x => h("th", {}, x)));
    modal(h("div", { cls: "box", style: "width:760px" }, h("h2", {}, "本季球員成績"), h("table", {}, th(["打者", "打擊率", "打數", "安打", "全壘打", "打點", "盜壘", "失誤率"]), bt.map(x => td([x.p.name, QC.fmtAvg(x.r.avg), n(x.q, "ab"), n(x.q, "h"), n(x.q, "hr"), n(x.q, "rbi"), n(x.q, "sb"), n(x.q, "ch") ? (x.r.err * 100).toFixed(1) + "%" : "–"]))), pt.length ? h("table", { style: "margin-top:10px" }, th(["投手", "防禦率", "局數", "三振", "保送", "被安打"]), pt.map(x => td([x.p.name, x.r.era.toFixed(2), Math.floor(n(x.q, "out") / 3) + "." + n(x.q, "out") % 3, n(x.q, "pso"), n(x.q, "pbb"), n(x.q, "ph")]))) : null, h("div", { cls: "row" }, B("關閉", close, "go"))));
  }
  function enter(o) { cancelAnimationFrame(homeRaf); clearInterval(tmr); $("screen").hidden = true; $("match").hidden = false; QM.start({ canvas: $("field"), box: $("mctl"), w: W, ...o }); }
  function leave(k) { QM.stop(); $("match").hidden = true; $("screen").hidden = false; tick(); go(k); }
  function solo(rank, lv) {
    const lg = rank ? QC.leagueOf(sv.pts) : lv; let t; do t = Math.floor(R() * 6); while (t === sv.team); const my = QC.side(sv), npc = QC.npcSide(lg, t, R), me = R() < .5 ? 0 : 1, m = me ? QC.newMatch(npc, my) : QC.newMatch(my, npc); if (rank) { sv.live = 1; save(); }
    ctx = { rank, lv }; enter({ match: m, me, lg, title: (rank ? "積分賽 · " : "隨機賽 · ") + QC.LEAGUE[lg].n, onEnd: (M, me) => { let r = null, tk = 0; if (rank) { delete sv.live; r = QC.addResult(sv, M, me); if (r.w === "w" && (sv.wd || 0) < 5) { sv.wd = (sv.wd || 0) + 1; sv.tk.g++; tk = 1; } save(); } leave("play"); result(M, me, r, tk, () => solo(rank, lv)); } });
  }
  let ctx = {};
  function result(M, me, r, tk, again) {
    const a = M.sides[me], b = M.sides[1 - me], box = Object.entries(M.box[me]).map(([p, q]) => ({ p: P({ p }), q })), sc = x => (x.q.h || 0) + (x.q.hr || 0) * 3 + (x.q.rbi || 0) * 2 + (x.q.sb || 0) + (x.q.pso || 0) * .8 + (x.q.out || 0) * .15 - (x.q.er || 0), best = box.sort((x, y) => sc(y) - sc(x))[0], w = a.score > b.score, row = s => h("tr", {}, h("td", {}, s.name), [0, 1, 2].map(i => h("td", {}, s.line[i] == null ? "–" : s.line[i])), h("td", {}, h("b", {}, s.score))), q = best.q;
    const cd = [...a.all].find(c => c.p === best.p.i); modal(h("div", { cls: "box", style: "width:700px;display:grid;grid-template-columns:170px 1fr;gap:22px" }, h("div", {}, cardEl(cd, 170), h("p", { cls: "note", style: "text-align:center;margin-top:6px" }, "本場最佳球員")), h("div", {}, h("h2", {}, w ? "贏了!" : a.score < b.score ? "輸了" : "平手"), h("table", {}, h("tr", {}, ["", "1", "2", "3", "總分"].map(x => h("th", {}, x))), M.sides.map(row)), h("p", { style: "margin-top:10px" }, best.p.name + ":" + (best.p.pos === "P" ? `三振 ${q.pso || 0},失分 ${q.er || 0}` : `${q.ab || 0} 打數 ${q.h || 0} 安打` + (q.hr ? `,全壘打 ${q.hr}` : "") + (q.rbi ? `,打點 ${q.rbi}` : ""))), r && h("p", {}, h("b", {}, `積分 ${r.d >= 0 ? "+" : ""}${r.d}`), `,現在 ${sv.pts} 分`), r && r.up ? h("p", { cls: r.up < 0 ? "bad" : "" }, (r.up > 0 ? "升上" : "掉到") + QC.LEAGUE[QC.leagueOf(sv.pts)].n) : null, tk ? h("p", {}, "一般池 +1 次") : null, h("div", { cls: "row" }, B("回選單", close), again && B("再打一場", () => { close(); again(); }, "go")))));
  }
  $("quit").addEventListener("click", () => { QM.hold(true); const net = ctx.net; say("離開比賽?", ctx.rank ? "積分賽中途離開算輸。" : net ? "離開後連線會中斷。" : "這場比賽不會留下紀錄。", [B("繼續比賽", () => { close(); QM.hold(false); }, "go"), B("離開", () => { close(); if (ctx.rank) { forfeit(); } if (net) { net.onclose = null; net.close(); } leave(net ? "vs" : "play"); })]); });
  function forfeit() { delete sv.live; const l = QC.LEAGUE[QC.leagueOf(sv.pts)].lose; sv.pts = Math.max(0, sv.pts - l); sv.rec.l++; save(); toast(`中途離開算輸,積分 -${l}`); }

  // ---------- 對戰(沿用 duel/net.js:兩台裝置直接連線,伺服器只幫忙交換一次連線資訊) ----------
  function leaveNet() { gen++; if (netCancel) { netCancel(); netCancel = null; } }
  const NERR = { gone: "找不到這個房間,可能已經關閉", full: "這個房間已經有人了", fail: "連不上對方,請再試一次", nofb: "連線服務載入失敗,請檢查網路", perm: "連線服務還沒開通", err: "發生錯誤,請再試一次" };
  SC.vs = () => {
    st.code = st.code || ""; const err = QC.lineError(sv), v = sv.vs || (sv.vs = { w: 0, l: 0, d: 0 }), key = n => B(n, () => { st.code = n === "←" ? st.code.slice(0, -1) : (st.code + n).slice(0, 3); go("vs", true); }, "", { "aria-label": n === "←" ? "刪除" : n });
    return [topbar("對戰", h("span", { cls: "tk" }, `對戰紀錄 ${v.w} 勝 ${v.l} 敗 ${v.d} 和`)), h("div", { cls: "body two", style: "grid-template-columns:1fr 1fr;height:auto" }, h("div", { cls: "panel side", style: "align-items:flex-start" }, h("h2", {}, "建立房間"), st.room ? [h("p", {}, "把這個編號告訴朋友:"), h("div", { cls: "code" }, st.room), h("p", {}, st.msg), B("關閉房間", () => { leaveNet(); st = {}; go("vs", true); })] : [h("p", {}, "開一間房間,拿到三碼編號,請朋友輸入就能開打。房間會保留 5 分鐘。"), st.msg && st.who === "host" ? h("p", { cls: st.bad ? "bad" : "" }, st.msg) : null, B("建立房間", host, "go", { disabled: !!err || st.busy })], err && h("p", { cls: "bad" }, err)),
      h("div", { cls: "panel", style: "display:grid;grid-template-columns:auto 1fr;gap:22px" }, h("div", { cls: "pad" }, ["1", "2", "3", "4", "5", "6", "7", "8", "9", "←", "0"].map(key)), h("div", { cls: "side", style: "align-items:flex-start" }, h("h2", {}, "輸入編號"), h("div", { cls: "code" }, st.code.padEnd(3, "–")), st.msg && st.who === "join" ? h("p", { cls: st.bad ? "bad" : "" }, st.msg) : h("p", {}, "輸入朋友給你的三碼編號。"), B("加入", join, "go", { disabled: st.code.length !== 3 || !!err || st.busy }))))];
  };
  const vsSet = o => { Object.assign(st, o); if (screen === "vs" && !QM.live()) go("vs", true); };
  function netGo(kind, fn) { leaveNet(); const g = gen; vsSet({ who: kind, busy: true, bad: false, msg: kind === "host" ? "正在建立房間…" : "正在加入…" }); import("./duel/net.js?v=20261221c").then(N => { if (g === gen) netCancel = fn(N, { open: c => { if (g === gen) hello(c); else c.close(); }, fail: k => { if (g === gen) { netCancel = null; vsSet({ busy: false, room: null, bad: true, msg: NERR[k] || NERR.err }); } } }); }).catch(() => { if (g === gen) vsSet({ busy: false, bad: true, msg: NERR.nofb }); }); }
  const host = () => netGo("host", (N, hh) => { const g = gen; return N.host({ ...hh, ready: c => { vsSet({ room: c, msg: "等朋友加入…" }); setTimeout(() => { if (g === gen && st.room === c && !QM.live()) { leaveNet(); vsSet({ room: null, busy: false, bad: true, msg: "5 分鐘沒有人加入,房間已關閉" }); } }, N.ROOM_MS); }, joined: () => vsSet({ msg: "朋友來了,連線中…" }) }, "qball"); });
  const join = () => netGo("join", (N, hh) => N.join(st.code, hh, "qball"));
  function hello(conn) {
    netCancel = null; const mine = QC.side(sv), me = conn.role === "host" ? 1 : 0; let on = false; conn.onclose = () => { if (QM.live()) leave("vs"); vsSet({ room: null, busy: false }); say("連線中斷", "對手離線了,這場不算。"); };
    conn.onmessage = m => { if (m.t !== "hi" || on) return; const f = QC.cleanSide(m.side); if (!f) { conn.close(); return vsSet({ room: null, busy: false, bad: true, msg: "對手的版本不同,請兩邊都重新整理" }); } on = true; const my = QC.cleanSide(mine), M = me ? QC.newMatch(f, my) : QC.newMatch(my, f); ctx = { net: conn }; conn.send({ t: "hi", side: mine }); close(); st = {}; enter({ match: M, me, net: conn, title: "對戰", onEnd: (M, me) => { conn.onclose = null; setTimeout(() => conn.close(), 800); const a = M.sides[me].score, b = M.sides[1 - me].score; sv.vs[a > b ? "w" : a < b ? "l" : "d"]++; save(); leave("vs"); result(M, me); } }); };
    conn.send({ t: "hi", side: mine }); vsSet({ msg: "交換隊伍資料…" });
  }

  // ---------- 排行榜 ----------
  SC.rank = () => {
    const box = h("div", { cls: "panel", style: "height:100%;overflow:auto;touch-action:pan-y" }, h("p", {}, "載入中…")), re = () => rankLoad(box); if (st.rows) rankDraw(box); else re();
    return [topbar("排行榜", h("span", { cls: "tk" }, QC.seasonName(sv.season) + "賽季"), B("重新整理", () => { st.rows = null; box.replaceChildren(h("p", {}, "載入中…")); re(); }, "sm")), h("div", { cls: "body" }, box)];
  };
  async function rankLoad(box) {
    for (let i = 0; i < 20 && !fbx(); i++) await new Promise(r => setTimeout(r, 250)); const x = fbx(); try { if (!x) throw 0; await cloudSave(); const F = x.F, s = await F.getDocs(F.query(F.collection(x.db, "qballSeasons", String(sv.season), "players"), F.orderBy("pts", "desc"), F.limit(50))), l = []; s.forEach(d => l.push({ id: d.id, ...d.data() })); st.rows = l; st.uid = x.uid; if (box.isConnected) rankDraw(box); } catch (_) { if (box.isConnected) box.replaceChildren(h("h2", {}, "排行榜連不上"), h("p", {}, "請檢查網路後再重新整理。你的積分有存在這台裝置,不會不見。")); }
  }
  function rankDraw(box) {
    if (!st.rows.length) return box.replaceChildren(h("h2", {}, "這一季還沒有人上榜"), h("p", {}, "打一場積分賽,就會出現在這裡。")); const f = (v, n) => Number(v || 0).toFixed(n);
    box.replaceChildren(h("table", {}, h("tr", {}, ["名次", "玩家", "球隊", "聯盟", "積分", "戰績", "打擊率", "失誤率", "防禦率", "全壘打"].map(t => h("th", {}, t))), st.rows.map((r, i) => { const T = QC.TEAMS[r.team] || QC.TEAMS[0]; return h("tr", { cls: r.id === st.uid ? "me" : "" }, h("td", {}, i + 1), h("td", {}, h("button", { type: "button", cls: "lk", onclick: () => watch(r) }, String(r.name).slice(0, 8))), h("td", {}, T.n), h("td", {}, QC.LEAGUE[QC.leagueOf(+r.pts || 0)].n), h("td", {}, h("b", {}, +r.pts || 0)), h("td", {}, `${r.w | 0}-${r.l | 0}-${r.d | 0}`), h("td", {}, QC.fmtAvg(+r.avg || 0)), h("td", {}, f(r.err * 100, 1) + "%"), h("td", {}, f(r.era, 2)), h("td", {}, r.hr | 0)); })));
  }
  function watch(r) {                                                // 看別人的隊伍
    let d = null; try { d = QC.cleanSide(JSON.parse(r.line)); } catch (_) {} if (!d) return toast("這位玩家的隊伍資料讀不到"); const all = [...d.bats, { ...d.sp, pos: "SP" }, { ...d.rp, pos: "RP" }], cnt = QC.TEAMS.map((_, i) => QC.mates(all, i)), t = cnt.indexOf(Math.max(...cnt));
    modal(h("div", { cls: "box", style: "width:820px" }, h("h2", {}, String(r.name).slice(0, 8) + " 的隊伍"), h("p", {}, `${+r.pts || 0} 分,${r.w | 0} 勝 ${r.l | 0} 敗,打擊率 ${QC.fmtAvg(+r.avg || 0)},全壘打 ${r.hr | 0},盜壘 ${r.sb | 0}。${QC.TEAMS[t].n} ${cnt[t]} 人,能力 +${((QC.synergy(cnt[t]) - 1) * 100).toFixed(1)}%`), h("div", { cls: "cards", style: "grid-template-columns:repeat(6,104px);margin-top:12px;gap:10px" }, all.map((c, i) => cardEl(c, 104, () => { cardBox(c); $("modal").querySelector(".go").addEventListener("click", () => watch(r)); }, { tag: i < 9 ? `${i + 1} 棒 ${SHORT[c.pos]}` : SHORT[c.pos] }))), h("div", { cls: "row" }, B("關閉", close, "go"))));
  }

  // ---------- 開始 ----------
  // 手機鍵盤彈出來也會觸發 resize:打字時先不要重排畫面,打完再排
  const typing = () => document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) && matchMedia("(pointer: coarse)").matches; addEventListener("resize", () => { if (!typing()) fit(); }); addEventListener("focusout", () => setTimeout(() => { if (!typing()) fit(); }, 250)); document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); }); setInterval(tick, 15000); addEventListener("pagehide", leaveNet);
  addEventListener("keydown", e => { if (e.key === "Escape" && !$("modal").hidden && !QM.live() && !$("modal").querySelector(".reveal")) close(); });
  const vp = turned() ? innerHeight / innerWidth : innerWidth / innerHeight; W = Math.round(QC.clamp(H * vp, 860, 1200)); fit(); sv = load(); if (sv) { theme(); go("home"); if (sv.live) forfeit(); tick(); } else go("pick"); if (document.fonts && document.fonts.load) document.fonts.load('20px "Huninn"', "職棒背號王").then(() => { if (!QM.live() && $("modal").hidden) go(screen, true); }).catch(() => {}); cloudInit();
  window.__qb = { sv: () => sv, set: s => { sv = s; save(); theme(); }, go, solo, enter, hello, reveal };
})();
