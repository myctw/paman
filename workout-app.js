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
  const logIt = () => { if (D.run.n) { vy = vm = null; D.log.unshift(WK.record(D.run, D.set.unit)); D.log.length = Math.min(D.log.length, WK.LIM.log); } };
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
  function field(v, lim, label, set, dec) { const e = h("input", { type: "number", inputmode: dec ? "decimal" : "numeric", min: lim[0], max: lim[1], step: dec ? "any" : 1, value: v, "aria-label": label, onfocus: () => e.select(), onchange: () => { const n = WK.num(e.value, lim, v, dec); e.value = v = n; set(n); save(); count(); } }); return e; }
  function drawEdit() {
    const cap = WK.max(reg); if (D.cur >= cap) D.cur = 0; const p = plan(); $("tabs").replaceChildren(...D.plans.map((x, i) => h("button", { type: "button", class: i < cap ? null : "off", "aria-pressed": String(i === D.cur), "aria-label": i < cap ? null : x.n + "，註冊後才能使用", onclick: () => { if (i >= cap) return ask(); D.cur = i; redraw(); } }, x.n)), D.plans.length < WK.LIM.plans ? h("button", { type: "button", class: "new", onclick: () => { if (D.plans.length >= cap) return ask(); D.plans.push({ n: "課表 " + (D.plans.length + 1), ex: [WK.newEx()] }); D.cur = D.plans.length - 1; redraw(); $("pname").focus(); $("pname").select(); } }, "＋ 新課表") : "");
    $("pname").value = p.n; $("pdel").hidden = D.plans.length < 2;
    $("list").replaceChildren(...p.ex.map((e, x) => {
      const label = () => exName(e), rest = field(e.rest, WK.LIM.rest, "組間休息秒數", n => { e.rest = n; }), step = d => { e.rest = WK.num(e.rest + d, WK.LIM.rest, 90); rest.value = e.rest; save(); };
      return h("section", { class: "card ex", "aria-label": label() }, h("div", { class: "exh" }, h("input", { type: "text", class: "nm", list: "moves", maxlength: WK.LIM.name, placeholder: "動作名稱，例如：深蹲", "aria-label": "動作名稱", value: e.n, autocomplete: "off", oninput: ev => { e.n = WK.text(ev.target.value, ""); save(); } }), mini("up", "往上移", () => { p.ex.splice(x - 1, 0, ...p.ex.splice(x, 1)); redraw(); }, !x), mini("down", "往下移", () => { p.ex.splice(x + 1, 0, ...p.ex.splice(x, 1)); redraw(); }, x === p.ex.length - 1), mini("x", "刪除這個動作", () => { const o = p.ex.splice(x, 1); redraw(); undo(`刪除了${label()}`, () => { p.ex.splice(x, 0, ...o); redraw(); }); })),
        h("div", { class: "rest" }, h("span", {}, "組間休息"), btn("−", () => step(-15), "st", { "aria-label": "休息少 15 秒" }), rest, h("span", { class: "u" }, "秒"), btn("＋", () => step(15), "st", { "aria-label": "休息多 15 秒" })),
        h("ol", { class: "sets" }, e.sets.map((s, i) => h("li", {}, h("b", {}, `第 ${i + 1} 組`), reg && !s.sec && [field(s.kg, WK.LIM.kg, `第 ${i + 1} 組重量`, n => { s.kg = n; }, true), h("span", { class: "u" }, D.set.unit === "lb" ? "磅" : "公斤"), h("span", { class: "u" }, "×")], s.sec ? field(s.sec, WK.LIM.sec, `第 ${i + 1} 組秒數`, n => { s.sec = n; }) : field(s.reps, WK.LIM.reps, `第 ${i + 1} 組次數`, n => { s.reps = n; }), h("span", { class: "u" }, s.sec ? "秒" : "次"), mini("x", `刪除第 ${i + 1} 組`, () => { e.sets.splice(i, 1); redraw(); }, e.sets.length < 2)))),
        btn("＋ 加一組", () => { e.sets.push({ ...e.sets[e.sets.length - 1] }); redraw(); }, "add", { disabled: e.sets.length >= WK.LIM.sets }));
    })); $("addex").disabled = p.ex.length >= WK.LIM.ex; count(); drawLog(); drawPack(); $("unit").hidden = !reg; $("join").hidden = $("joinS").hidden = reg; $("me").hidden = !reg; $("who").textContent = who ? `已註冊：${who}` : "已註冊";
    $("snd").checked = $("snd2").checked = D.set.snd; $("voice").checked = D.set.voice; $("voice").disabled = !D.set.snd; $("lock").checked = D.set.lock; $("lockT").textContent = D.set.lock ? "鎖定螢幕也會倒數和提醒，但 Spotify 等音樂會被暫停。" : "關閉：跟 Spotify 等音樂一起播。訓練時螢幕會保持亮著，iPhone 請關掉靜音模式。"; document.querySelectorAll("[data-unit]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.unit === D.set.unit)));
  }
  function count() { const n = WK.steps(plan()).length; $("cnt").textContent = `${plan().ex.length} 個動作 ${n} 組`; $("start").disabled = !n; }
  function undo(msg, f) { window.toast(msg, 5000); const t = $("toast"); t.append(h("button", { type: "button", class: "undo", onclick: () => { f(); t.classList.remove("show"); } }, "復原")); }
  $("pname").addEventListener("change", e => { plan().n = WK.text(e.target.value, "課表"); redraw(); });
  $("pdel").addEventListener("click", () => { const i = D.cur, o = D.plans.splice(i, 1); D.cur = Math.max(0, i - 1); redraw(); undo(`刪除了${o[0].n}`, () => { D.plans.splice(i, 0, ...o); D.cur = i; redraw(); }); });
  $("addex").addEventListener("click", () => { const p = plan(), b = p.ex[p.ex.length - 1]; p.ex.push(WK.newEx("", b ? b.rest : 90)); redraw(); const l = document.querySelectorAll(".ex .nm"); l[l.length - 1].focus(); });
  const setSnd = v => { D.set.snd = v; if (!v) shut(); save(); $("voice").disabled = !v; $("snd").checked = $("snd2").checked = v; if (D.run && WK.ticking(D.run)) sync(); };   // 提示音已經排好了,開關後要重排
  ["snd", "snd2"].forEach(k => $(k).addEventListener("change", e => setSnd(e.target.checked)));
  $("voice").addEventListener("change", e => { D.set.voice = e.target.checked; if (!D.set.voice) shut(); save(); if (D.run && D.set.lock && WK.ticking(D.run)) sync(); }); $("tryV").addEventListener("click", () => { unlock(); say(["ten", "n:平板支撐"], 0, true); });
  $("lock").addEventListener("change", e => { D.set.lock = e.target.checked; redraw(); });
  document.querySelectorAll("[data-unit]").forEach(b => b.addEventListener("click", () => { D.set.unit = b.dataset.unit; redraw(); }));
  $("try").addEventListener("click", () => { unlock(); if (!ctx) return; WK.notes().filter(q => q[0] >= 0).forEach(q => tone(q[0], q)); });
  const begin = p => { D.run = WK.start(p, now()); save(); opening = D.set.lock; if (talks()) { if (!D.set.lock) unlock(); grab(WK.lines(p)).then(() => { if (D.set.lock && D.run && D.run.i === 0 && D.run.ph === "rest" && now() - D.run.at < 2500) { opening = true; sync(); } }); say(WK.tell(D.run)); } sync(); draw(); scrollTo(0, 0); $("runMain").focus({ preventScroll: true }); };
  $("start").addEventListener("click", () => begin(reg ? plan() : WK.lite(plan())));

  // ---------- 套餐和動作示範 ----------
  const move = e => MV.list.find(x => e.m ? x.id === e.m : x.zh === e.n || (x.aka || []).includes(e.n)); let show = null;
  function demo(e) { const x = move(e); if (show) show.stop(); show = MP.player(x, { flip: e.flip }); $("demoT").textContent = exName(e); $("demoE").textContent = x.en; $("demoP").replaceChildren(...show.el); $("demoL").replaceChildren(...x.tip.map(t => h("li", {}, t))); $("demoA").href = "fitness.html#" + x.id; $("demo").showModal(); $("demo").scrollTop = 0; }
  $("demo").addEventListener("close", () => { if (show) show.stop(); show = null; }); $("demoX").addEventListener("click", () => $("demo").close());
  // 動作清單收起來,點開才看;重畫時記得哪一份是打開的
  const openL = new Set(), row = e => { const b = h("button", { type: "button", onclick: () => demo(e) }, h("span", { class: "art" }), h("b", {}, e.n, e.note && h("small", {}, e.note)), e.sets && h("span", { class: "g" }, goal(e.sets[0])), h("span", { class: "s" }, "看示範")); b.firstChild.innerHTML = MP.thumb(move(e), e.flip); return h("li", {}, b); };
  const moves = (k, l, t) => { const d = h("details", { class: "mv", open: openL.has(k) }, h("summary", {}, t), l.length && l[0].t ? l.flatMap(g => [h("h3", {}, g.t), h("ol", {}, g.l.map(row))]) : h("ol", {}, l.map(row))); d.addEventListener("toggle", () => { if (d.open) openL.add(k); else openL.delete(k); }); return d; };
  function drawHiit() {
    const t = D.set.hiit, p = WK.hiit(t), n = t - 3, l = WK.MAIN.slice(0, n), set = v => { D.set.hiit = v; redraw(); };
    $("hiit").replaceChildren(h("section", { class: "card pack", "aria-label": "HIIT" }, h("div", { class: "pkh" }, h("div", {}, h("h2", {}, "HIIT 高強度間歇"), h("p", {}, "動作都排好了，選時間就能開始"))),
      h("div", { class: "pks" }, h("div", { class: "rest" }, h("span", {}, "總時間"), btn("−", () => set(t - 5), "st", { "aria-label": "少 5 分鐘", disabled: t <= 10 }), h("output", {}, t), h("span", { class: "u" }, "分鐘"), btn("＋", () => set(t + 5), "st", { "aria-label": "多 5 分鐘", disabled: t >= 30 }))),
      moves("hiit", [{ t: "暖身，每個 25 秒", l: WK.WARM }, { t: "主要動作，每個做 40 秒、休息 20 秒" + (n > l.length ? `，輪流做滿 ${n} 個` : ""), l }, { t: "收操，每個 20 秒", l: WK.COOL }], `看動作和示範（主要動作 ${n} 個）`),
      h("p", { class: "tipp" }, "一週做 2 到 3 次，中間至少隔一天。有心臟病、高血壓、懷孕，或很久沒運動，先問過醫師。頭暈或胸悶就馬上停止。"), btn("開始 HIIT", () => begin(p), "pri")));
  }
  function drawPack() {
    drawHiit();
    const step = (o, k, d, t) => { const set = v => { o[k] = WK.packSet({ ...o, [k]: v })[k]; redraw(); }; return h("div", { class: "rest" }, h("span", {}, t), btn("−", () => set(o[k] - d), "st", { "aria-label": t + `少 ${d} 秒` }), h("output", {}, o[k]), h("span", { class: "u" }, "秒"), btn("＋", () => set(o[k] + d), "st", { "aria-label": t + `多 ${d} 秒` })); };
    $("packs").replaceChildren(...WK.PACKS.map(p => { const o = D.set.pack[p.pk], full = WK.pack(p, o), n = Math.min(p.w, WK.week(D.log, p, now())); return h("section", { class: "card pack", "aria-label": p.n },
      h("div", { class: "pkh" }, h("div", {}, h("h2", {}, p.n), h("p", {}, `${p.ex.length} 個動作，約 ${WK.mins(full)} 分鐘，一週 ${p.w} 次`)), h("div", { class: "wk" }, h("b", {}, n < p.w ? `這週 ${n}/${p.w} 次` : "這週完成了"), h("span", { "aria-hidden": "true" }, Array.from({ length: p.w }, (_, i) => h("i", { class: i < n ? "ok" : "" }))))),
      moves(p.pk, p.ex, `看 ${p.ex.length} 個動作和示範`),
      h("div", { class: "pks" }, h("div", { class: "rest" }, h("span", {}, "做幾輪"), h("div", { class: "unit", role: "group", "aria-label": "做幾輪" }, [1, 2, 3].map(k => h("button", { type: "button", "aria-pressed": String(o.round === k), onclick: () => { o.round = k; redraw(); } }, k + " 輪")))), step(o, "rest", 5, "動作之間休息"), o.round > 1 && step(o, "gap", 15, "每輪之間休息")),
      h("p", { class: "tipp" }, (o.round > 1 ? "拉伸只在最後一輪做。" : "") + "建議隔一天做一次。這份是練核心，要瘦肚子還要搭配飲食和有氧運動。"), btn("開始特餐", () => begin(full), "pri")); }));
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
  const ready = import("./account.js?v=20261226").then(m => { A = m.default; A.onChange(s => { if (!s.user) return; const g = s.user.google, n = g ? s.user.name : ""; if (g !== reg || n !== who) setReg(g, n); }); return A.start(); }).catch(() => { A = null; });
  async function join(e) {
    const tell = (m, ms) => { $("askd").close(); window.toast(m, ms); };   // 視窗開著時提示會被蓋住,先關掉
    if (inApp) return tell("這個 App 裡的瀏覽器不能用 Google 登入，請改用 Safari 或 Chrome 打開。", 6000); const b = e.currentTarget; b.disabled = true;
    try { if (!A) await ready; if (!A) throw 0; if (await A.linkGoogle()) tell("註冊完成，可以記錄重量了", 4000); } catch (_) { tell("登入沒有完成。請確認有網路，或改用 Safari、Chrome 打開再試一次。", 6000); } b.disabled = false;
  }
  document.querySelectorAll(".join").forEach(b => b.addEventListener("click", join)); $("askx").addEventListener("click", () => $("askd").close());
  $("out").addEventListener("click", async e => { const b = e.currentTarget; b.disabled = true; try { if (!A) await ready; if (!A) throw 0; await A.signOut(); setReg(false); window.toast("已登出。重量和課表還留在這台裝置，再登入就能使用。", 5000); } catch (_) { window.toast("登出沒有完成，請確認有網路再試一次。", 5000); } b.disabled = false; });
  drawEdit(); tick(); draw();
})();
