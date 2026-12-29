// 健身計時器的畫面和聲音。計算在 workout-core.js
(() => {
  const $ = id => document.getElementById(id), KEY = "workout", now = () => Date.now();
  const h = (t, a = {}, ...k) => { const e = document.createElement(t); Object.entries(a).forEach(([n, v]) => { if (v == null || v === false) return; if (n.startsWith("on")) e.addEventListener(n.slice(2), v); else if (n === "value") e.value = v; else e.setAttribute(n, v === true ? "" : v); }); e.append(...k.flat().filter(x => x != null && x !== false)); return e; };
  const SVG = { up: "M6 15l6-6 6 6", down: "M6 9l6 6 6-6", x: "M6 6l12 12M18 6L6 18" }, icon = k => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS("http://www.w3.org/2000/svg", "path"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", SVG[k]); s.append(p); return s; };
  let D; try { D = WK.clean(JSON.parse(localStorage.getItem(KEY) || "null")); } catch (_) { D = WK.clean(null); }
  // 註冊:用 Google 登入,全站同一個帳號(account.js)。上次的結果先記著,沒網路時照舊
  let reg = false, who = "", A = null; try { reg = localStorage.getItem("workoutReg") === "1"; } catch (_) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (_) {} };
  const plan = () => D.plans[D.cur], weight = kg => kg ? `${kg} ${D.set.unit === "lb" ? "磅" : "公斤"}` : "徒手", goal = s => s.sec ? `${s.sec} 秒` : (reg ? weight(s.kg) + " × " : "") + `${s.reps} 次`, exName = e => e.n || "沒有名稱的動作";

  // ---------- 聲音 ----------
  // 鎖定畫面模式:整段休息做成一段音軌,交給 <audio> 播放,系統會把它當成音樂,鎖定時也不會停,鎖定畫面看得到倒數。
  // 預設不開:用 WebAudio 發聲,跟 Spotify 等音樂一起播,不會中斷。休息一開始就先把提示音排進去,但螢幕關掉後系統可能會停,所以同時請系統不要關螢幕
  const au = new Audio(); au.preload = "auto"; let url = "", mode = "", live = false, ctx = null, wake = null;
  const session = t => { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch (_) {} };
  function load(sec, beep, loop, m, talk) { const old = url; url = URL.createObjectURL(new Blob([WK.wav(sec, beep, talk)], { type: "audio/wav" })); mode = m; au.loop = loop; au.src = url; if (old) URL.revokeObjectURL(old); }
  async function play() { try { await au.play(); live = true; } catch (e) { if (e && e.name !== "AbortError") live = false; } drawNote(); }
  // 讓音軌跟現在的進度一致。只在使用者按按鈕、或前一段播完時呼叫
  function sync() {
    const r = D.run, o = opening; opening = false;
    if (r && r.ph === "done" && D.set.lock && o && talk(r, 0, true).length) { hush(); load(4.5, null, false, "end", talk(r, 0, true)); play(); return card(); }   // 全部做完:最後說一句再停
    if (!r || r.ph === "done" || !D.set.lock) { au.pause(); mode = ""; card(); screenOn(); hush(); if (r && r.ph !== "done") { unlock(); queue(); } return; }
    hush();
    session("playback");
    if (WK.ticking(r)) { const s = WK.remain(r, now()) / 1000; load(s, D.set.snd, false, "rest", talk(r, s, o)); if (r.left == null) play(); }
    else { load(30, null, true, "work"); play(); }
    card(); screenOn();
  }
  function unlock() { session("ambient"); try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); live = true; } catch (_) {} }
  let soon = [];                                                      // 排好但還沒響的提示音
  const hush = () => { soon.forEach(o => { try { o.stop(); } catch (_) {} }); soon = []; };
  function queue() { hush(); const r = D.run; if (!ctx || D.set.lock || !D.set.snd || !r || !WK.ticking(r) || r.left != null) return; const s = WK.remain(r, now()) / 1000; soon = WK.notes().filter(q => s + q[0] >= 0).map(q => tone(s + q[0], q)); }
  function tone(t, q) { const l = WK.chime(q, ctx.sampleRate), u = ctx.createBuffer(1, l.length, ctx.sampleRate), o = ctx.createBufferSource(); u.getChannelData(0).set(l); o.buffer = u; o.connect(ctx.destination); o.start(ctx.currentTime + t); return o; }
  async function screenOn() { const want = D.run && D.run.ph !== "done" && !D.set.lock && document.visibilityState === "visible"; try { if (want && !wake && navigator.wakeLock) { wake = await navigator.wakeLock.request("screen"); wake.addEventListener("release", () => { wake = null; }); } else if (!want && wake) { await wake.release(); wake = null; } } catch (_) { wake = null; } }
  // 語音:預先錄好的檔案(voice/),跟鐘聲走同一條路,所以可以跟音樂一起播;鎖定畫面模式時混進音軌裡
  const bank = {}, GAP = .12; let said = [], sayN = 0, seen = null, seenK = "", opening = false;
  const talks = () => D.set.snd && D.set.voice, clip = k => WV[k] ? k : /^n:/.test(k) ? "next" : /^r/.test(k) ? "rest" : "", clips = l => l.map(clip).filter(Boolean);
  // 先下載、解開;失敗就當沒有,下次再試。舊的瀏覽器解開後取樣率可能不同,混進音軌前要換算
  const open = b => new Promise((ok, no) => { let c; try { c = new OfflineAudioContext(1, 1, WK.VRATE); } catch (_) { c = ctx; } c.decodeAudioData(b, ok, no); });
  const fit = q => { const a = q.getChannelData(0), k = q.sampleRate / WK.VRATE; return k === 1 ? a : Float32Array.from({ length: Math.floor(a.length / k) }, (_, i) => a[Math.floor(i * k)]); };
  function grab(l) { return Promise.all(clips(l).map(k => bank[k] || (bank[k] = fetch(`voice/${WV[k]}.mp3?v=1`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(open).then(q => (bank[k].pcm = fit(q), q)).catch(() => { delete bank[k]; return null; })))); }
  function shut() { sayN++; said.forEach(o => { try { o.stop(); } catch (_) {} }); said = []; }
  // 說幾句話,一句接一句。鎖定畫面模式的語音在音軌裡,這裡不說;force 是試聽
  function say(l, wait = 0, force) {
    if (!l.length || !force && (!talks() || D.set.lock)) return; shut(); const n = sayN, t0 = now();
    grab(l).then(q => { if (n !== sayN || !ctx || now() - t0 > 2500) return; let t = ctx.currentTime + Math.max(0, wait - (now() - t0) / 1000); q.filter(Boolean).forEach(b => { const o = ctx.createBufferSource(); o.buffer = b; o.connect(ctx.destination); o.start(t); t += b.duration + GAP; said.push(o); }); });
  }
  // 倒數走到哪就說哪一句;換到新的一組時從頭算
  function speak(r, ms) { const k = r.at + "/" + r.i + r.ph; if (k !== seenK) { seenK = k; seen = Math.min(r.all, ms + 1500) + 1; } const t = WK.cue(r, seen, ms); seen = ms; say(t); }
  // 音軌裡要放的語音:o 是剛換到這個階段,要先說開頭那句
  function talk(r, sec, o) {
    if (!talks()) return []; const out = [], put = (t, l) => clips(l).forEach(k => { const q = bank[k] && bank[k].pcm; if (!q) return; out.push({ at: t, pcm: q }); t += q.length / WK.VRATE + GAP; });
    if (o) put(.05, WK.tell(r)); if (WK.ticking(r)) WK.cues(r).forEach(([k, l]) => { const t = sec - k / 1000; if (t >= 0) put(t, l); }); return out;
  }
  // 鎖定畫面上的文字、進度條和按鈕
  const MS = navigator.mediaSession;
  function card() {
    if (!MS || !window.MediaMetadata) return; const r = D.run; if (!r || r.ph === "done" || !D.set.lock) { MS.metadata = null; MS.playbackState = "none"; return; }
    const q = WK.at(r), rest = r.ph === "rest", run = WK.ticking(r); MS.metadata = new MediaMetadata({ title: `${rest ? "休息，下一組：" : ""}${exName(q.e)}`, artist: `${q.e.kn ? `動作 ${q.e.k}/${q.e.kn}` : `第 ${q.i + 1}/${q.n} 組`}・${goal(q.s)}`, album: "健身計時器", artwork: [192, 512].map(n => ({ src: new URL(`icons/workout-${n}.png`, location.href).href, sizes: `${n}x${n}`, type: "image/png" })) });
    MS.playbackState = run && r.left != null ? "paused" : "playing"; try { if (run) { const d = au.duration || WK.remain(r, now()) / 1000 + WK.TAIL; MS.setPositionState({ duration: d, position: Math.min(d, au.currentTime || 0), playbackRate: 1 }); } else MS.setPositionState(); } catch (_) {}
  }
  if (MS) [["play", () => { D.run && D.run.left != null ? act("resume") : play(); }], ["pause", () => { if (D.run && WK.ticking(D.run)) act("pause"); else { au.pause(); MS.playbackState = "paused"; } }], ["nexttrack", () => act("next")], ["previoustrack", () => act("back")], ["seekbackward", null], ["seekforward", null], ["seekto", null]].forEach(([k, f]) => { try { MS.setActionHandler(k, f); } catch (_) {} });
  au.addEventListener("loadedmetadata", card);
  au.addEventListener("ended", () => { if (mode !== "rest" || !D.run) return; if (WK.ticking(D.run) && WK.remain(D.run, now()) <= 50) over(); save(); sync(); draw(); });
  au.addEventListener("timeupdate", tick);

  // ---------- 進度 ----------
  function over() { const r = D.run, late = now() - r.end > 3000; D.run = WK.over(r, now()); opening = !late && D.set.lock; if (!late) say(WK.tell(D.run), .9); if (D.run.ph === "done") logIt(); }
  function act(k) {
    const r = D.run, t = now(); if (!r) return; const o = r.ph;
    if (k === "next") D.run = r.ph === "work" ? WK.done(r, t) : r.ph === "rest" ? WK.go(r, t) : r; else if (k === "pause") D.run = WK.pause(r, t); else if (k === "resume") D.run = WK.resume(r, t); else if (k === "back") D.run = WK.back(r, t); else if (typeof k === "number") D.run = WK.add(r, k, t);
    if (D.run === r) return; const fin = k === "next" && o === "work"; opening = fin && D.set.lock; if (fin) { if (!D.set.lock) unlock(); say(WK.tell(D.run)); } else if (typeof k !== "number" && k !== "resume") shut(); if (D.run.ph === "done") logIt(); save();
    if (k === "pause" && D.set.lock) { au.pause(); card(); } else if (k === "resume" && D.set.lock && mode === "rest" && au.currentTime) { play(); card(); } else sync();
    draw(); if (D.run.ph !== o) $("runMain").focus({ preventScroll: true });
  }
  const logIt = () => { if (D.run.n) { if (window.used) used("workout", 4); vy = vm = null; D.log.unshift(WK.record(D.run, D.set.unit)); D.log.length = Math.min(D.log.length, WK.LIM.log); } };
  function tick() {
    const r = D.run; if (!r || r.ph === "done") return; $("total").textContent = WK.span(now() - r.at); if (!WK.ticking(r) || r.left != null) return; const ms = WK.remain(r, now());
    if (ms <= 0) { over(); save(); soon = []; if (now() - r.end < 3000) { if (D.set.snd && navigator.vibrate && document.visibilityState === "visible") navigator.vibrate([200, 100, 200, 100, 400]); } if (mode !== "rest" || au.paused || !live) { if (D.set.lock && live) sync(); } if (!D.set.lock) queue(); if (D.run.ph === "done") drawEdit(); card(); screenOn(); return draw(); }   // 音軌還在響最後三聲,等 ended 再換
    speak(r, ms); clock(ms);
  }
  setInterval(tick, 200); document.addEventListener("visibilitychange", () => { if (document.visibilityState !== "visible") return; tick(); screenOn(); if (ctx && ctx.state !== "running" && D.run && D.run.ph !== "done" && !D.set.lock) ctx.resume().then(queue, () => {}); if (D.run && D.run.ph !== "done" && D.set.lock && live && au.paused && D.run.left == null) sync(); draw(); });

  // ---------- 訓練中的畫面 ----------
  const RING = 2 * Math.PI * 92;
  function clock(ms) { const r = D.run; $("big").textContent = WK.mmss(ms); $("bar").style.strokeDashoffset = RING * (1 - Math.min(1, ms / Math.max(1, r.all))); }
  const btn = (t, f, c = "", a = {}) => h("button", { type: "button", class: "wb " + c, onclick: f, ...a }, t);
  function drawNote() { const r = D.run, n = $("wake"); n.hidden = !(r && r.ph !== "done" && !live && r.left == null); }
  function draw() {
    const r = D.run; $("edit").hidden = !!r; $("run").hidden = !r; $("startbar").hidden = !!r; document.body.classList.toggle("training", !!r && r.ph !== "done"); if (!r) { ending = false; return; }
    const ph = r.ph, m = $("runMain"); $("since").textContent = clk(r.at); $("total").textContent = WK.span((r.fin || now()) - r.at); $("times").hidden = ph === "done"; $("run").dataset.ph = ph; drawNote();
    if (ph === "done") {
      const l = r.n, kg = reg ? Math.round(WK.total(r.plan, l)) : 0; $("ring").hidden = true; $("phase").textContent = l === WK.steps(r.plan).length ? "訓練完成" : "訓練結束";
      m.replaceChildren(h("h2", {}, r.plan.n), h("dl", { class: "sum" }, [["總運動時間", WK.span(r.fin - r.at)], ["開始", clk(r.at)], ["結束", clk(r.fin)], ["組數", l + " 組"], kg ? ["總重量", `${kg.toLocaleString("zh-TW")} ${D.set.unit === "lb" ? "磅" : "公斤"}`] : null].filter(Boolean).map(([a, b]) => h("div", {}, h("dt", {}, a), h("dd", {}, b))))); $("dots").replaceChildren(); $("nextup").textContent = "";
      return $("ctl").replaceChildren(btn("回到課表", () => { const k = r.plan.pk ? "plan" : "mine"; leave(); location.hash = k; }, "pri"));
    }
    const q = WK.at(r), rest = ph === "rest", hold = WK.timed(r), stop = r.left != null, l = WK.steps(r.plan), nx = l[r.i + 1], ne = nx && r.plan.ex[nx.x];
    $("run").dataset.ph = hold ? "hold" : ph; $("ring").hidden = !rest && !hold; $("phase").textContent = rest ? !r.i ? "準備開始" : stop ? "休息暫停中" : "組間休息" : stop ? "暫停中" : "做這組"; if (rest || hold) clock(WK.remain(r, now()));
    m.replaceChildren(...[h("p", { class: "lead" }, (q.e.ph ? q.e.ph + "，" : "") + (q.e.rd && r.plan.round > 1 ? `第 ${q.e.rd} 輪，` : "") + (rest && r.i ? q.e.ph ? "下一個動作" : "下一組" : q.e.kn ? `動作 ${q.e.k}/${q.e.kn}` : `動作 ${q.x + 1}/${r.plan.ex.length}`), move(q.e) && btn("看示範", () => demo(q.e), "see")), h("h2", {}, exName(q.e)), h("p", { class: "goal" }, goal(q.s)), q.e.note && h("p", { class: "of" }, q.e.note), q.n > 1 && h("p", { class: "of" }, `第 ${q.i + 1} 組，共 ${q.n} 組`)].filter(Boolean));
    $("dots").hidden = q.n < 2; $("dots").replaceChildren(...q.e.sets.map((_, i) => h("i", { class: i < q.i ? "ok" : i === q.i ? "on" : "" }))); $("nextup").textContent = rest ? "" : nx ? `做完休息 ${q.e.rest} 秒` + (nx.x !== q.x ? `，接著${exName(ne)}` : "") : "最後一組了";
    $("ctl").replaceChildren(...(rest ? [h("div", { class: "trio" }, btn("−15 秒", () => act(-15)), r.left != null ? btn("繼續", () => act("resume"), "pau") : btn("暫停", () => act("pause"), "pau"), btn("＋15 秒", () => act(15))), btn(r.i ? "跳過休息" : "直接開始", () => act("next"), "pri")] : hold ? [h("div", { class: "half" }, btn(nx ? "提早做完" : "提早完成", () => act("next")), btn(stop ? "繼續" : "暫停", () => act(stop ? "resume" : "pause"), "pri"))] : [btn(nx ? "完成這組" : "完成訓練", () => act("next"), "pri")]),
      h("div", { class: "duo" }, btn("回上一組", () => act("back"), "txt", { disabled: !r.i }), btn(ending ? "確定結束？" : "結束訓練", () => { if (!ending) { ending = true; draw(); clearTimeout(endT); endT = setTimeout(() => { ending = false; draw(); }, 3000); return; } clearTimeout(endT); ending = false; shut(); if (!r.i) D.run = null; else { D.run = WK.finish(r, now()); logIt(); } save(); sync(); draw(); drawEdit(); }, "txt" + (ending ? " warn" : ""))));
  }
  const p2 = n => String(n).padStart(2, "0"), clk = t => { const d = new Date(t); return p2(d.getHours()) + ":" + p2(d.getMinutes()); }, day = t => { const d = new Date(t); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}（${"日一二三四五六"[d.getDay()]}）`; };
  // 紀錄和統計:選年份,長條圖是每個月幾次,點月份看那個月的紀錄
  const long = ms => { const m = Math.round(ms / 6e4); return m < 60 ? `${m} 分` : `${Math.floor(m / 60)} 小時` + (m % 60 ? ` ${m % 60} 分` : ""); }; let vy = null, vm = null;
  function drawLog() {
    const Y = WK.years(D.log); $("log").hidden = !Y.length; $("nolog").hidden = !!Y.length; if (!Y.length) return; const y = Y.find(q => q.y === vy) || Y[0], M = WK.months(D.log, y.y), top = Math.max(...M.map(q => q.n)); vy = y.y; if (vm == null || !M[vm].n) vm = M.map(q => q.n > 0).lastIndexOf(true);
    $("logn").textContent = `總共運動 ${D.log.length} 次`;
    $("years").replaceChildren(...Y.map(q => h("button", { type: "button", "aria-pressed": String(q.y === vy), onclick: () => { vy = q.y; vm = null; drawLog(); } }, `${q.y} 年 ${q.n} 次`)));
    $("ysum").replaceChildren(...[["全年總時間", long(y.ms)], ["平均一次", long(y.ms / y.n)]].map(([a, b]) => h("div", {}, h("dt", {}, a), h("dd", {}, b))));
    $("chart").setAttribute("aria-label", `${vy} 年每月運動次數`); $("chart").replaceChildren(...M.map((q, i) => { const bar = h("i"); bar.style.height = q.n ? Math.max(5, q.n / top * 100) + "%" : "0"; return h("button", { type: "button", "aria-pressed": String(i === vm), "aria-label": `${i + 1} 月 ${q.n} 次`, title: q.n ? `${i + 1} 月：${q.n} 次，${long(q.ms)}` : null, disabled: !q.n, onclick: () => { vm = i; drawLog(); } }, h("span", { class: "col" }, q.n ? h("b", {}, q.n) : null, bar), h("small", {}, i + 1)); }));
    $("mttl").textContent = `${vm + 1} 月，${M[vm].n} 次，共 ${long(M[vm].ms)}`;
    $("logs").replaceChildren(...D.log.map((x, i) => [x, i]).filter(([x]) => { const d = new Date(x.at); return d.getFullYear() === vy && d.getMonth() === vm; }).map(([x, i]) => h("li", {}, h("div", {}, h("b", {}, x.n), h("small", {}, `${day(x.at)} ${clk(x.at)} 開始`), h("small", {}, `${x.sets} 組` + (reg && x.kg ? `，總重量 ${x.kg.toLocaleString("zh-TW")} ${x.unit === "lb" ? "磅" : "公斤"}` : ""))), h("strong", {}, WK.span(x.fin - x.at)), mini("x", "刪除這筆紀錄", () => { D.log.splice(i, 1); redraw(); undo("刪除了一筆紀錄", () => { D.log.splice(i, 0, x); redraw(); }); }))));
  }
  let ending = false, endT = 0;

  // ---------- 課表編輯 ----------
  const mini = (k, label, f, dis) => h("button", { type: "button", class: "ic", "aria-label": label, title: label, onclick: f, disabled: !!dis }, icon(k));
  const redraw = () => { save(); drawEdit(); };
  // 按住加減會連續跳;鍵盤按 Enter 走 click(detail 是 0)
  let holdT = 0; const letgo = () => { clearTimeout(holdT); holdT = 0; }; ["pointerup", "pointercancel", "blur"].forEach(k => addEventListener(k, letgo));
  function hold(t, label, f) { const b = btn(t, ev => { if (!ev.detail) f(); }, "st", { "aria-label": label, onpointerdown: ev => { if (ev.button) return; f(); letgo(); const go = () => { if (!b.isConnected) return; f(); holdT = setTimeout(go, 90); }; holdT = setTimeout(go, 450); }, oncontextmenu: ev => ev.preventDefault() }); return b; }
  // 一個動作一行,點開才調整。one 是只改第幾組,-1 是全部一起改
  let openE = null, one = -1, split = false;
  function exCard(e, x) {
    const p = plan(), open = openE === e, name = exName(e), sec = !!e.sets[0].sec, unit = D.set.unit === "lb" ? "磅" : "公斤", brief = () => WK.brief(e, reg ? unit : ""), small = h("small", {}, brief()), li = h("li", { class: "card ex" + (open ? " on" : "") });
    li.append(h("div", { class: "exh" }, grip(e, x, li), h("button", { type: "button", class: "exb", "aria-expanded": String(open), onclick: () => { openE = open ? null : e; one = -1; split = false; drawEdit(); document.querySelectorAll(".ex .exb")[x].focus({ preventScroll: true }); } }, h("b", {}, name), small), mini("x", `刪除${name}`, () => { p.ex.splice(x, 1); redraw(); undo(`刪除了${name}`, () => { p.ex.splice(x, 0, e); redraw(); }); })));
    if (!open) return li;
    const outs = [], chips = h("div", { class: "per" }), fill = () => { outs.forEach(f => f()); small.textContent = brief(); per(); save(); count(); };
    const cells = () => one < 0 ? e.sets : [e.sets[one]];
    // get 回傳現在的數字,每組不同時回傳 null
    const line = (t, u, lim, d, get, put, dec) => {
      const i = h("input", { type: "number", inputmode: dec ? "decimal" : "numeric", min: lim[0], max: lim[1], step: dec ? "any" : 1, "aria-label": t, placeholder: "不同", onfocus: () => i.select(), onchange: () => { if (i.value !== "") put(() => WK.num(i.value, lim, lim[0], dec)); fill(); } }), go = q => () => { put(v => WK.num(WK.nudge(v, q), lim, v, dec)); fill(); };
      const show = () => { const v = get(); i.value = v == null ? "" : v; }; outs.push(show); show(); return h("div", { class: "line" }, h("span", {}, t), hold("−", `${t}減 ${d}`, go(-d)), h("div", {}, i, h("span", { class: "u" }, u)), hold("＋", `${t}加 ${d}`, go(d)));
    };
    const all = k => [() => { const l = cells(); return l.every(s => s[k] === l[0][k]) ? l[0][k] : null; }, f => cells().forEach(s => { s[k] = f(s[k]); })];
    function per() {
      const diff = ["reps", "kg", "sec"].some(k => (k !== "kg" || reg) && e.sets.some(s => s[k] !== e.sets[0][k])); if (one >= e.sets.length) one = -1;
      if (!split && !diff) return chips.replaceChildren(...(e.sets.length > 1 ? [btn("每組設不一樣", () => { split = true; per(); }, "txt")] : [])); split = true;
      const chip = (i, ...k) => h("button", { type: "button", "aria-pressed": String(one === i), onclick: () => { one = i; fill(); chips.children[i + 1].focus({ preventScroll: true }); } }, ...k);
      chips.replaceChildren(chip(-1, "全部"), ...e.sets.map((s, i) => chip(i, h("small", {}, `第 ${i + 1} 組`), sec ? s.sec + " 秒" : (reg && s.kg ? `${s.kg}×` : "") + s.reps + (reg && s.kg ? "" : " 次"))));
    }
    li.append(h("div", { class: "lines" }, line("組數", "組", [1, WK.LIM.sets], 1, () => e.sets.length, f => { const n = f(e.sets.length); while (e.sets.length < n) e.sets.push({ ...e.sets[e.sets.length - 1] }); e.sets.length = n; }),
      sec ? line("時間", "秒", WK.LIM.sec, 5, ...all("sec")) : line("次數", "次", WK.LIM.reps, 1, ...all("reps")), reg && !sec && line("重量", unit, WK.LIM.kg, D.set.unit === "lb" ? 5 : 2.5, ...all("kg"), true), line("休息", "秒", WK.LIM.rest, 15, () => e.rest, f => { e.rest = f(e.rest); }), chips,
      h("div", { class: "more" }, move(e) && btn("看示範", () => demo(e), "txt"), btn("換動作", () => library(e), "txt")))); per(); return li;
  }
  // 拖曳左邊的點排序:被拖的留在手上,旁邊的讓位;靠近螢幕上下緣會自動捲動。鍵盤用上下鍵
  function grip(e, x, li) {
    const p = plan(), g = h("button", { type: "button", class: "grip", "aria-label": `拖曳排序${exName(e)}，或按上下鍵`, onkeydown: ev => { const d = ev.key === "ArrowUp" ? -1 : ev.key === "ArrowDown" ? 1 : 0; if (!d) return; ev.preventDefault(); if (!p.ex[x + d]) return; p.ex.splice(x + d, 0, ...p.ex.splice(x, 1)); redraw(); document.querySelectorAll(".grip")[x + d].focus(); },
      onpointerdown: ev => {
        if (ev.button) return; ev.preventDefault(); const ul = li.parentNode; let cy = ev.clientY, y = cy + scrollY, raf = 0; li.classList.add("drag"); g.setPointerCapture(ev.pointerId);
        const put = () => {
          const at = () => { li.style.transform = `translateY(${cy + scrollY - y}px)`; }; at(); const r = li.getBoundingClientRect(), a = li.previousElementSibling, b = li.nextElementSibling, q = b && b.getBoundingClientRect(), w = a && a.getBoundingClientRect();
          if (b && r.bottom > q.top + q.height / 2) { y += q.height + 8; ul.insertBefore(b, li); } else if (a && r.top < w.top + w.height / 2) { y -= w.height + 8; ul.insertBefore(a, li.nextSibling); } at();
        };
        const roll = () => { const d = cy < 90 ? -8 : cy > innerHeight - 190 ? 8 : 0; if (d) { scrollBy(0, d); put(); } raf = requestAnimationFrame(roll); }, mv = z => { cy = z.clientY; put(); };
        const end = () => { cancelAnimationFrame(raf); g.removeEventListener("pointermove", mv); ["pointerup", "pointercancel"].forEach(k => g.removeEventListener(k, end)); const to = [...ul.children].indexOf(li); if (to >= 0 && to !== x) p.ex.splice(to, 0, ...p.ex.splice(x, 1)); redraw(); };
        g.addEventListener("pointermove", mv); ["pointerup", "pointercancel"].forEach(k => g.addEventListener(k, end)); raf = requestAnimationFrame(roll);
      } }); g.innerHTML = '<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="6" cy="4" r="1.7"/><circle cx="12" cy="4" r="1.7"/><circle cx="6" cy="9" r="1.7"/><circle cx="12" cy="9" r="1.7"/><circle cx="6" cy="14" r="1.7"/><circle cx="12" cy="14" r="1.7"/></svg>'; return g;
  }
  // 動作庫:勾好幾個一次加入;從「換動作」打開時點一個就換掉
  let lib = null, cat = 0, way = 0;
  function library(e) { lib = { e: e && e.n !== undefined ? e : null, on: [] }; $("libT").textContent = lib.e ? "換成哪個動作" : "勾選動作"; $("libF").hidden = !!lib.e; $("libQ").value = ""; drawLib(); $("lib").showModal(); $("libL").scrollTop = 0; $("libT").focus(); }
  function drawLib() {
    const q = WK.text($("libQ").value, ""), all = [...new Set(WK.LIB.flatMap(g => g.l))], aka = n => { const m = move({ n }); return m ? (m.aka || []).concat(m.en).join(" ").toLowerCase() : ""; }, l = q ? all.filter(n => n.includes(q) || aka(n).includes(q.toLowerCase())) : WK.LIB[cat].l, room = WK.LIM.ex - plan().ex.length;
    $("libC").replaceChildren(...WK.LIB.map((g, i) => h("button", { type: "button", "aria-pressed": String(!q && i === cat), onclick: () => { cat = i; $("libQ").value = ""; drawLib(); $("libL").scrollTop = 0; $("libC").children[i].focus({ preventScroll: true }); } }, g.t)));
    const own = lib.on.filter(n => !all.includes(n)), row = n => { const i = lib.on.indexOf(n), has = plan().ex.some(z => z.n === n); return h("button", { type: "button", "aria-pressed": lib.e ? null : String(i >= 0), onclick: () => {
      if (lib.e) { const w = WK.swap(lib.e, n), k = plan().ex.indexOf(lib.e); if (k >= 0) { plan().ex[k] = openE = w; one = -1; redraw(); } return $("lib").close(); }
      if (i >= 0) lib.on.splice(i, 1); else if (lib.on.length < room) lib.on.push(n); if (!all.includes(n)) $("libQ").value = ""; const t = $("libL").scrollTop, k = [...$("libL").children].findIndex(z => z.contains(document.activeElement)); drawLib(); $("libL").scrollTop = t; if (k >= 0 && $("libL").children[k]) $("libL").children[k].focus({ preventScroll: true }); } }, h("span", {}, n), has && h("small", {}, "課表裡有了"), !lib.e && h("i", { "aria-hidden": "true" }, i >= 0 ? i + 1 : "")); };
    $("libL").replaceChildren(...(q ? [] : own.map(row)), ...l.map(row), ...(q && !all.includes(q) && !own.includes(q) ? [(b => { b.firstChild.textContent = `新增自己的動作「${q}」`; return b; })(row(q))] : []));
    $("libW").replaceChildren(...WK.WAYS.map((w, i) => h("button", { type: "button", "aria-pressed": String(i === way), onclick: () => { way = i; drawLib(); $("libW").children[i].focus(); } }, h("b", {}, w[0]), h("small", {}, `${w[1]} 組 ${w[2]} 次`), h("small", {}, `休息 ${w[3]} 秒`))));
    $("libOk").disabled = !lib.on.length; $("libOk").textContent = lib.on.length ? `加入 ${lib.on.length} 個動作` : "先勾選動作";
  }
  $("libQ").addEventListener("input", drawLib); $("libX").addEventListener("click", () => $("lib").close()); $("lib").addEventListener("click", ev => { if (ev.target === $("lib")) $("lib").close(); });
  $("libOk").addEventListener("click", () => { const l = lib.on.map(n => WK.pick(n, WK.WAYS[way])); plan().ex.push(...l); openE = l.length === 1 ? l[0] : null; one = -1; split = false; redraw(); $("lib").close(); const c = $("list").children; c[c.length - l.length].scrollIntoView({ block: "center" }); });
  function drawEdit() {
    const cap = WK.max(reg); if (D.cur >= cap) D.cur = 0; const p = plan(); $("tabs").replaceChildren(...D.plans.map((x, i) => h("button", { type: "button", class: i < cap ? null : "off", "aria-pressed": String(i === D.cur), "aria-label": i < cap ? null : x.n + "，註冊後才能使用", onclick: () => { if (i >= cap) return ask(); D.cur = i; redraw(); } }, x.n)), D.plans.length < WK.LIM.plans ? h("button", { type: "button", class: "new", onclick: () => { if (D.plans.length >= cap) return ask(); D.plans.push({ n: "課表 " + (D.plans.length + 1), ex: [] }); D.cur = D.plans.length - 1; redraw(); library(); } }, "＋ 新課表") : "");
    $("pname").value = p.n; $("pdel").hidden = D.plans.length < 2;
    $("list").replaceChildren(...(p.ex.length ? p.ex.map(exCard) : [h("p", { class: "none" }, "還沒有動作，按「加動作」從清單裡勾選。")]));
    $("addex").disabled = p.ex.length >= WK.LIM.ex; count(); drawLog(); drawPack(); $("unit").hidden = !reg; $("join").hidden = $("joinS").hidden = reg; $("me").hidden = !reg; $("who").textContent = who ? `已註冊：${who}` : "已註冊";
    $("snd").checked = $("snd2").checked = D.set.snd; $("voice").checked = D.set.voice; $("voice").disabled = !D.set.snd; $("lock").checked = D.set.lock; $("lockT").textContent = D.set.lock ? "鎖定螢幕也會倒數和提醒，但 Spotify 等音樂會被暫停。" : "關閉：跟 Spotify 等音樂一起播。訓練時螢幕會保持亮著，iPhone 請關掉靜音模式。"; document.querySelectorAll("[data-unit]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.unit === D.set.unit)));
  }
  function count() { const n = WK.steps(plan()).length; $("cnt").textContent = `${plan().ex.length} 個動作 ${n} 組`; $("start").disabled = !n; }
  function undo(msg, f) { window.toast(msg, 5000); const t = $("toast"); t.append(h("button", { type: "button", class: "undo", onclick: () => { f(); t.classList.remove("show"); } }, "復原")); }
  $("pname").addEventListener("change", e => { plan().n = WK.text(e.target.value, "課表"); redraw(); });
  $("pdel").addEventListener("click", () => { const i = D.cur, o = D.plans.splice(i, 1); D.cur = Math.max(0, i - 1); redraw(); undo(`刪除了${o[0].n}`, () => { D.plans.splice(i, 0, ...o); D.cur = i; redraw(); }); });
  $("addex").addEventListener("click", () => library());
  const setSnd = v => { D.set.snd = v; if (!v) shut(); save(); $("voice").disabled = !v; $("snd").checked = $("snd2").checked = v; if (D.run && WK.ticking(D.run)) sync(); };   // 提示音已經排好了,開關後要重排
  ["snd", "snd2"].forEach(k => $(k).addEventListener("change", e => setSnd(e.target.checked)));
  $("voice").addEventListener("change", e => { D.set.voice = e.target.checked; if (!D.set.voice) shut(); save(); if (D.run && D.set.lock && WK.ticking(D.run)) sync(); }); $("tryV").addEventListener("click", () => { unlock(); say(["ten", "n:平板支撐"], 0, true); });
  $("lock").addEventListener("change", e => { D.set.lock = e.target.checked; redraw(); });
  document.querySelectorAll("[data-unit]").forEach(b => b.addEventListener("click", () => { D.set.unit = b.dataset.unit; redraw(); }));
  $("try").addEventListener("click", () => { unlock(); if (!ctx) return; WK.notes().filter(q => q[0] >= 0).forEach(q => tone(q[0], q)); });
  const begin = p => { D.run = WK.start(p, now()); save(); opening = D.set.lock; if (talks()) { if (!D.set.lock) unlock(); grab(WK.lines(p)).then(() => { if (D.set.lock && D.run && D.run.i === 0 && D.run.ph === "rest" && now() - D.run.at < 2500) { opening = true; sync(); } }); say(WK.tell(D.run)); } sync(); draw(); scrollTo(0, 0); $("runMain").focus({ preventScroll: true }); };
  $("start").addEventListener("click", () => begin(reg ? plan() : WK.lite(plan())));

  // ---------- 套餐和動作示範 ----------
  const move = e => { const n = String(e.n || "").replace(/（.*）$/, ""); return MV.list.find(x => e.m ? x.id === e.m : x.zh === n || (x.aka || []).includes(n)); }; let show = null;
  function demo(e) { const x = move(e); if (show) show.stop(); show = MP.player(x, { flip: e.flip || /右邊/.test(e.n) }); $("demoT").textContent = exName(e); $("demoE").textContent = x.en; const mc = x.g ? h("div", { class: "art" }) : null; if (mc) mc.innerHTML = MP.machine(x); $("demoP").replaceChildren(...show.el, ...(mc ? [h("h3", {}, "這台長這樣"), mc, h("p", {}, x.look), h("ol", {}, x.parts.map(t => h("li", {}, t)))] : [])); $("demoL").replaceChildren(...x.tip.map(t => h("li", {}, t))); $("demoA").href = "fitness.html#" + x.id; $("demo").showModal(); $("demo").scrollTop = 0; }
  $("demo").addEventListener("close", () => { if (show) show.stop(); show = null; }); $("demoX").addEventListener("click", () => $("demo").close());
  // 動作清單收起來,點開才看;重畫時記得哪一份是打開的
  const openL = new Set(), row = e => { const b = h("button", { type: "button", onclick: () => demo(e) }, h("span", { class: "art" }), h("b", {}, e.n, e.note && h("small", {}, e.note)), e.sets && h("span", { class: "g" }, goal(e.sets[0])), h("span", { class: "s" }, "看示範")); b.firstChild.innerHTML = MP.thumb(move(e), e.flip); return h("li", {}, b); };
  const moves = (k, l, t) => { const d = h("details", { class: "mv", open: openL.has(k) }, h("summary", {}, t), l.length && l[0].t ? l.flatMap(g => [h("h3", {}, g.t), h("ol", {}, g.l.map(row))]) : h("ol", {}, l.map(row))); d.addEventListener("toggle", () => { if (d.open) openL.add(k); else openL.delete(k); }); return d; };
  function drawHiit() {
    const t = D.set.hiit, p = WK.hiit(t), n = t - 3, l = WK.MAIN.slice(0, n), set = v => { D.set.hiit = v; redraw(); };
    $("hiit").replaceChildren(h("section", { class: "card pack", "aria-label": "HIIT" }, h("div", { class: "pkh" }, h("div", {}, h("h2", {}, "HIIT 高強度間歇"), h("p", {}, "動作都排好了，選時間就能開始"))),
      h("div", { class: "pks" }, h("div", { class: "rest" }, h("span", {}, "總時間"), btn("−", () => set(t - 5), "st", { "aria-label": "少 5 分鐘", disabled: t <= 10 }), h("output", {}, t), h("span", { class: "u" }, "分鐘"), btn("＋", () => set(t + 5), "st", { "aria-label": "多 5 分鐘", disabled: t >= 30 }))),
      moves("hiit", [{ t: "暖身，每個 25 秒", l: WK.WARM }, { t: "主要動作，每個做 40 秒、休息 20 秒" + (n > l.length ? `，輪流做滿 ${n} 個` : ""), l }, { t: "收操，每個 20 秒", l: WK.COOL }], `看動作和示範（主要動作 ${n} 個）`),
      h("p", { class: "tipp" }, "一週做 2 到 3 次，中間至少隔一天。有心臟病、高血壓、懷孕，或很久沒運動，先問過醫師。頭暈或胸悶就馬上停止。"), h("div", { class: "pkb" }, ownB(p, "hiit"), btn("開始 HIIT", () => begin(p), "pri"))));
  }
  // 一鍵加到我的課表;已經有同名的那份就改成打開。t [加入, 打開] 的字、l 給報讀的名稱、el 重畫後把焦點放回按鈕
  function adder(p, t, c, l, el) {
    const cap = WK.max(reg), i = D.plans.findIndex((q, j) => j < cap && q.n === p.n);
    return i >= 0 ? btn(t[1], () => { D.cur = i; openE = null; redraw(); location.hash = "mine"; }, c + " in", { "aria-label": l[1] }) : btn(t[0], () => {
      if (D.plans.length >= cap) return reg ? window.toast(`課表最多 ${cap} 份，請先刪除不用的課表。`, 4000) : ask();
      const was = D.cur; D.plans.push(p); D.cur = D.plans.length - 1; openE = null; redraw(); el().focus({ preventScroll: true });
      undo(`「${p.n}」已加到我的課表`, () => { const j = D.plans.indexOf(p); if (j < 0) return; D.plans.splice(j, 1); D.cur = Math.min(was, D.plans.length - 1); redraw(); });
    }, c, { "aria-label": l[0] });
  }
  const ownB = (p, id) => { const o = WK.own(p); return adder(o, ["加入我的課表", "打開我的課表"], "own", [`把${o.n}加入我的課表`, `打開我的課表裡的${o.n}`], () => $(id).querySelector(".own")); };
  // 固定式器材:一鍵加到我的課表;已經加過的改成打開那一份
  const openG = new Set();
  function drawGym() {
    const cap = WK.max(reg), left = Math.max(0, cap - D.plans.length);
    $("gym").replaceChildren(h("section", { class: "card pack", "aria-label": "固定式器材" }, h("div", { class: "pkh" }, h("div", {}, h("h2", {}, "固定式器材"), h("p", {}, "全部是插銷選重量的器材，不用自己搬槓片。點開部位，再點圖看器材長怎樣"))), h("ul", { class: "gym" }, WK.GYM.map((g, k) => {
      const p = WK.gym(g), open = openG.has(k);
      return h("li", {}, h("div", {}, h("button", { type: "button", class: "gt", "aria-expanded": String(open), onclick: () => { if (open) openG.delete(k); else openG.add(k); drawGym(); $("gym").querySelectorAll(".gt")[k].focus({ preventScroll: true }); } }, h("b", {}, g.t), h("small", {}, g.d), h("small", {}, `${p.ex.length} 個動作，約 ${WK.mins(p)} 分鐘`)),
        adder(p, ["＋ 加入", "打開"], "ga", [`把${g.t}加到我的課表`, `打開${g.n}`], () => $("gym").querySelectorAll(".ga")[k])),
        open && h("ol", {}, g.l.map(q => { const pic = h("button", { type: "button", class: "gp art", "aria-label": `看${q.e.n}的外觀和示範`, onclick: () => demo(q.e) }); pic.innerHTML = MP.thumb(move(q.e)); return h("li", {}, pic, h("b", {}, q.e.n, h("small", {}, q.m)), h("span", {}, `${q.e.sets.length} 組 × ${q.e.sets[0].reps} 次`, h("small", {}, `休息 ${q.e.rest} 秒`))); })));
    })), h("p", { class: "tipp" }, (reg ? "" : left ? `沒註冊最多 3 份課表，還能加 ${left} 份。` : "沒註冊最多 3 份課表，已經滿了。") + "重量選最後兩三次有點吃力、姿勢還能維持的。同一個部位隔兩天再練。加入後可以自己改。")));
  }
  function drawPack() {
    drawGym();
    drawHiit();
    const step = (o, k, d, t) => { const set = v => { o[k] = WK.packSet({ ...o, [k]: v })[k]; redraw(); }; return h("div", { class: "rest" }, h("span", {}, t), btn("−", () => set(o[k] - d), "st", { "aria-label": t + `少 ${d} 秒` }), h("output", {}, o[k]), h("span", { class: "u" }, "秒"), btn("＋", () => set(o[k] + d), "st", { "aria-label": t + `多 ${d} 秒` })); };
    $("packs").replaceChildren(...WK.PACKS.map(p => { const o = D.set.pack[p.pk], full = WK.pack(p, o), n = Math.min(p.w, WK.week(D.log, p, now())); return h("section", { class: "card pack", "aria-label": p.n },
      h("div", { class: "pkh" }, h("div", {}, h("h2", {}, p.n), h("p", {}, `${p.ex.length} 個動作，約 ${WK.mins(full)} 分鐘，一週 ${p.w} 次`)), h("div", { class: "wk" }, h("b", {}, n < p.w ? `這週 ${n}/${p.w} 次` : "這週完成了"), h("span", { "aria-hidden": "true" }, Array.from({ length: p.w }, (_, i) => h("i", { class: i < n ? "ok" : "" }))))),
      moves(p.pk, p.ex, `看 ${p.ex.length} 個動作和示範`),
      h("div", { class: "pks" }, h("div", { class: "rest" }, h("span", {}, "做幾輪"), h("div", { class: "unit", role: "group", "aria-label": "做幾輪" }, [1, 2, 3].map(k => h("button", { type: "button", "aria-pressed": String(o.round === k), onclick: () => { o.round = k; redraw(); } }, k + " 輪")))), step(o, "rest", 5, "動作之間休息"), o.round > 1 && step(o, "gap", 15, "每輪之間休息")),
      h("p", { class: "tipp" }, (o.round > 1 ? "拉伸只在最後一輪做。" : "") + "建議隔一天做一次。這份是練核心，要瘦肚子還要搭配飲食和有氧運動。"), h("div", { class: "pkb" }, ownB(full, "packs"), btn("開始特餐", () => begin(full), "pri"))); }));
  }

  // ---------- 底部的分頁 ----------
  const leave = () => { D.run = null; save(); sync(); draw(); drawEdit(); };
  function tab() { const T = ["mine", "plan", "stats", "set"], t = T.includes(location.hash.slice(1)) ? location.hash.slice(1) : "mine"; T.forEach(k => { $("v-" + k).hidden = k !== t; }); document.querySelectorAll("#tabbar a").forEach(a => { if (a.hash === "#" + t) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); }); document.body.dataset.tab = t; scrollTo(0, 0); }
  if (D.run && D.run.ph !== "done" && talks()) grab(WK.lines(D.run.plan));
  addEventListener("hashchange", tab); $("tabbar").addEventListener("click", e => { const a = e.target.closest("a"); if (a && a.hash && D.run && D.run.ph === "done") leave(); }); tab();
  $("wake").addEventListener("click", () => { sync(); draw(); });

  // ---------- 註冊 ----------
  const ask = () => $("askd").showModal(), inApp = /\bLine\/|FBAN|FBAV|FB_IAB|Instagram|Barcelona|MicroMessenger|; wv\)/i.test(navigator.userAgent);
  const setReg = (v, n) => { who = n || ""; const ch = v !== reg; reg = v; try { if (v) localStorage.setItem("workoutReg", "1"); else localStorage.removeItem("workoutReg"); } catch (_) {} drawEdit(); if (ch) draw(); };
  const ready = import("./account.js?v=20261230").then(m => { A = m.default; A.onChange(s => { if (!s.user) return; const g = s.user.google, n = g ? s.user.name : ""; if (g !== reg || n !== who) setReg(g, n); }); return A.start(); }).catch(() => { A = null; });
  async function join(e) {
    const tell = (m, ms) => { $("askd").close(); window.toast(m, ms); };   // 視窗開著時提示會被蓋住,先關掉
    if (inApp) return tell("這個 App 裡的瀏覽器不能用 Google 登入，請改用 Safari 或 Chrome 打開。", 6000); const b = e.currentTarget; b.disabled = true;
    try { if (!A) await ready; if (!A) throw 0; if (await A.linkGoogle()) tell("註冊完成，可以記錄重量了", 4000); } catch (_) { tell("登入沒有完成。請確認有網路，或改用 Safari、Chrome 打開再試一次。", 6000); } b.disabled = false;
  }
  document.querySelectorAll(".join").forEach(b => b.addEventListener("click", join)); $("askx").addEventListener("click", () => $("askd").close());
  $("out").addEventListener("click", async e => { const b = e.currentTarget; b.disabled = true; try { if (!A) await ready; if (!A) throw 0; await A.signOut(); setReg(false); window.toast("已登出。重量和課表還留在這台裝置，再登入就能使用。", 5000); } catch (_) { window.toast("登出沒有完成，請確認有網路再試一次。", 5000); } b.disabled = false; });
  drawEdit(); tick(); draw();
})();
