// 健身計時器的畫面和聲音。計算在 workout-core.js
(() => {
  const $ = id => document.getElementById(id), KEY = "workout", now = () => Date.now();
  const h = (t, a = {}, ...k) => { const e = document.createElement(t); Object.entries(a).forEach(([n, v]) => { if (v == null || v === false) return; if (n.startsWith("on")) e.addEventListener(n.slice(2), v); else if (n === "value") e.value = v; else e.setAttribute(n, v === true ? "" : v); }); e.append(...k.flat().filter(x => x != null && x !== false)); return e; };
  const SVG = { up: "M6 15l6-6 6 6", down: "M6 9l6 6 6-6", x: "M6 6l12 12M18 6L6 18" }, icon = k => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS("http://www.w3.org/2000/svg", "path"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", SVG[k]); s.append(p); return s; };
  let D; try { D = WK.clean(JSON.parse(localStorage.getItem(KEY) || "null")); } catch (_) { D = WK.clean(null); } WK.stamp(D, now());
  // 註冊:用 Google 登入,全站同一個帳號(account.js)。上次的結果先記著,沒網路時照舊
  let reg = false, who = "", A = null; try { reg = localStorage.getItem("workoutReg") === "1"; } catch (_) {}
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (_) {} }, save = () => { WK.stamp(D, now()); store(); backup(); };
  // 刪掉的課表和紀錄要記下來,備份時才不會又從雲端跑回來;復原時記成負的
  const drop = id => { if (id) D.gone[id] = now(); }, undrop = id => { if (id) D.gone[id] = -now(); };
  const plan = () => D.plans[D.cur], weight = kg => kg ? `${kg} ${D.set.unit === "lb" ? "磅" : "公斤"}` : "徒手", goal = s => s.sec ? `${s.sec} 秒` : (reg ? weight(s.kg) + " × " : "") + `${s.reps} 次`, exName = e => e.n || "沒有名稱的動作";

  // ---------- 聲音 ----------
  // 鎖定畫面模式:整段休息做成一段音軌,交給 <audio> 播放,系統會把它當成音樂,鎖定時也不會停,鎖定畫面看得到倒數。
  // 預設不開:用 WebAudio 發聲,跟 Spotify 等音樂一起播,不會中斷。休息一開始就先把提示音排進去,但螢幕關掉後系統可能會停,所以同時請系統不要關螢幕
  const au = new Audio(); au.preload = "auto"; let url = "", mode = "", live = false, ctx = null, wake = null;
  const session = t => { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch (_) {} };
  function load(sec, beep, loop, m) { const old = url; url = URL.createObjectURL(new Blob([WK.wav(sec, beep)], { type: "audio/wav" })); mode = m; au.loop = loop; au.src = url; if (old) URL.revokeObjectURL(old); }
  async function play() { try { await au.play(); live = true; } catch (e) { if (e && e.name !== "AbortError") live = false; } drawNote(); }
  // 讓音軌跟現在的進度一致。只在使用者按按鈕、或前一段播完時呼叫
  function sync() {
    const r = D.run; if (!r || r.ph === "done" || !D.set.lock) { au.pause(); mode = ""; card(); screenOn(); hush(); if (r && r.ph !== "done") { unlock(); queue(); } return; }
    hush();
    session("playback");
    if (WK.ticking(r)) { load(WK.remain(r, now()) / 1000, D.set.snd, false, "rest"); if (r.left == null) play(); }
    else { load(30, null, true, "work"); play(); }
    card(); screenOn();
  }
  function unlock() { session("ambient"); try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); live = true; } catch (_) {} }
  let soon = [];                                                      // 排好但還沒響的提示音
  const hush = () => { soon.forEach(o => { try { o.stop(); } catch (_) {} }); soon = []; };
  function queue() { hush(); const r = D.run; if (!ctx || D.set.lock || !D.set.snd || !r || !WK.ticking(r) || r.left != null) return; const s = WK.remain(r, now()) / 1000; soon = WK.notes().filter(q => s + q[0] >= 0).map(q => tone(s + q[0], q)); }
  function tone(t, q) { const l = WK.chime(q, ctx.sampleRate), u = ctx.createBuffer(1, l.length, ctx.sampleRate), o = ctx.createBufferSource(); u.getChannelData(0).set(l); o.buffer = u; o.connect(ctx.destination); o.start(ctx.currentTime + t); return o; }
  async function screenOn() { const want = D.run && D.run.ph !== "done" && !D.set.lock && document.visibilityState === "visible"; try { if (want && !wake && navigator.wakeLock) { wake = await navigator.wakeLock.request("screen"); wake.addEventListener("release", () => { wake = null; }); } else if (!want && wake) { await wake.release(); wake = null; } } catch (_) { wake = null; } }
  // 語音:用裝置內建的台灣中文語音。說新的一句前先停掉舊的;wait 是等鐘聲響完再說
  const TTS = window.speechSynthesis; let voice = null, utter = null, sayT = 0, seen = null, seenK = "";
  function pickVoice() { const l = TTS ? TTS.getVoices().filter(v => /^(zh|cmn)([-_]Hant)?[-_]TW/i.test(v.lang)) : []; voice = l.find(v => /natural|online|enhanced|premium/i.test(v.name)) || l.find(v => v.localService) || l[0] || null; if ($("voiceT")) voiceNote(); }
  function voiceNote() { $("voiceT").textContent = !TTS ? "這個瀏覽器不支援語音，請改用 Safari 或 Chrome。" : TTS.getVoices().length && !voice ? "這台裝置沒有台灣中文語音，請先到系統設定下載，否則可能聽不到或口音不同。" : "說出剩下幾秒和下一個動作"; }
  function shut() { clearTimeout(sayT); if (TTS && (TTS.speaking || TTS.pending)) TTS.cancel(); }
  function say(t, wait = 0, force) { if (!TTS || !t || !(force || D.set.snd && D.set.voice)) return; shut(); const go = () => { utter = new SpeechSynthesisUtterance(t); utter.lang = "zh-TW"; if (voice) utter.voice = voice; utter.rate = 1.1; TTS.speak(utter); }; if (wait) sayT = setTimeout(go, wait); else go(); }
  const told = wait => say(WK.tell(D.run, !!record()), wait);
  // 倒數走到哪就說哪一句;換到新的一組時從頭算
  function speak(r, ms) { const k = r.at + "/" + r.i + r.ph; if (k !== seenK) { seenK = k; seen = Math.min(r.all, ms + 1500) + 1; } const t = WK.cue(r, seen, ms); seen = ms; say(t); }
  if (TTS) { pickVoice(); if (TTS.addEventListener) TTS.addEventListener("voiceschanged", pickVoice); else TTS.onvoiceschanged = pickVoice; addEventListener("pagehide", shut); }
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
  const unitT = () => D.set.unit === "lb" ? "磅" : "公斤", setT = s => s[2] ? `${s[2]} 秒` : (reg && s[0] ? `${s[0]} ${unitT()} × ` : "") + `${s[1]} 次`, valT = (k, v) => `${v} ${k === "sec" ? "秒" : k === "kg" ? unitT() : "次"}`;
  // 這次訓練到目前破了哪些紀錄。沒註冊時重量都是 0,只比次數。record 是剛做完那組有沒有破
  const prs = () => { const r = D.run; return r ? WK.prs(D.log, r, r.ph === "done" ? r.n : r.i, D.set.unit) : {}; };
  const record = () => { const r = D.run; if (!r || r.ph === "work") return null; const k = (r.ph === "done" ? r.n : r.i) - 1; return Object.values(prs()).find(q => q.k === k); };
  function over() { fixing = false; const r = D.run, late = now() - r.end > 3000; D.run = WK.over(r, now()); if (!late) told(D.set.snd ? 900 : 0); if (D.run.ph === "done") logIt(); }
  function act(k) {
    const r = D.run, t = now(); if (!r) return; const o = r.ph;
    if (k === "next") D.run = r.ph === "work" ? WK.done(r, t) : r.ph === "rest" ? WK.go(r, t) : r; else if (k === "pause") D.run = WK.pause(r, t); else if (k === "resume") D.run = WK.resume(r, t); else if (k === "back") D.run = WK.back(r, t); else if (typeof k === "number") D.run = WK.add(r, k, t);
    if (D.run === r) return; fixing = false; if (k === "next" && o === "work") told(0); else if (typeof k !== "number" && k !== "resume") shut(); if (D.run.ph === "done") logIt(); save();
    if (k === "pause" && D.set.lock) { au.pause(); card(); } else if (k === "resume" && D.set.lock && mode === "rest" && au.currentTime) { play(); card(); } else sync();
    draw(); if (D.run.ph !== o) $("runMain").focus({ preventScroll: true });
  }
  const logIt = () => { if (D.run.n) { if (window.used) used("workout", 4); vy = vm = null; D.log.unshift(WK.record(D.run, D.set.unit)); D.log.length = Math.min(D.log.length, WK.LIM.log); pushT = 2000; } };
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
    const ph = r.ph, m = $("runMain"); $("total").textContent = WK.span((r.fin || now()) - r.at); $("times").hidden = ph === "done"; $("run").dataset.ph = ph; drawNote();
    if (ph === "done") {
      const l = r.n, kg = reg ? Math.round(WK.total(r.plan, l)) : 0; $("ring").hidden = true; $("phase").textContent = l === WK.steps(r.plan).length ? "訓練完成" : "訓練結束";
      m.replaceChildren(h("h2", {}, r.plan.n), h("p", { class: "of" }, `${clk(r.at)} 到 ${clk(r.fin)}`), h("dl", { class: "sum" }, [["運動時間", WK.span(r.fin - r.at)], ["組數", l + " 組"], kg ? ["總重量", `${kg.toLocaleString("zh-TW")} ${D.set.unit === "lb" ? "磅" : "公斤"}`] : null].filter(Boolean).map(([a, b]) => h("div", {}, h("dt", {}, a), h("dd", {}, b))))); $("dots").replaceChildren(); $("nextup").textContent = "";
      const P = Object.entries(prs()); if (P.length) m.append(h("section", { class: "prs" }, h("h3", {}, "這次的新紀錄"), h("ul", {}, P.map(([n, q]) => h("li", {}, h("b", {}, n), h("span", {}, valT(q.kind, q.v)))))));
      // 這次做的跟課表不一樣:問要不要存回課表,不會自己改
      const src = D.plans.findIndex(p => p.id && p.id === r.plan.id), lp = src >= 0 && WK.learn(D.plans[src], r, reg);
      return $("ctl").replaceChildren(...(lp ? [btn(reg ? "課表改成這次的數字" : "課表改成這次的次數", () => { const was = D.plans[src]; D.plans[src] = lp; save(); draw(); drawEdit(); undo("課表更新了", () => { const j = D.plans.indexOf(lp); if (j >= 0) D.plans[j] = was; save(); draw(); drawEdit(); }); }, "own")] : []), btn("回到課表", () => { const k = r.plan.pk ? "plan" : "mine"; leave(); location.hash = k; }, "pri"));
    }
    const q = WK.at(r), rest = ph === "rest", hold = WK.timed(r), stop = r.left != null, l = WK.steps(r.plan), nx = l[r.i + 1], ne = nx && r.plan.ex[nx.x];
    $("run").dataset.ph = hold ? "hold" : ph; $("ring").hidden = !rest && !hold; $("phase").textContent = rest ? !r.i ? "準備開始" : stop ? "休息暫停中" : "組間休息" : stop ? "暫停中" : "做這組"; if (rest || hold) clock(WK.remain(r, now()));
    m.replaceChildren(...[h("p", { class: "lead" }, (q.e.ph ? q.e.ph + "，" : "") + (q.e.rd && r.plan.round > 1 ? `第 ${q.e.rd} 輪，` : "") + (rest && r.i ? q.e.ph ? "下一個動作" : "下一組" + (q.n > 1 && !r.plan.pk ? `，第 ${q.i + 1}/${q.n} 組` : "") : q.e.kn ? `動作 ${q.e.k}/${q.e.kn}` : `動作 ${q.x + 1}/${r.plan.ex.length}` + (q.n > 1 ? `，第 ${q.i + 1}/${q.n} 組` : "")), move(q.e) && btn("看示範", () => demo(q.e), "see")), h("h2", {}, exName(q.e)), ...(!rest && canFix(r, r.i) ? [fixRows(r.i), before(q)] : [h("p", { class: "goal" }, goal(q.s)), !rest && before(q)]), q.e.note && h("p", { class: "of" }, q.e.note)].filter(Boolean));
    // 休息時:剛做完的那組可以改成實際的數字,破紀錄也在這裡說
    if (rest && r.i && !r.plan.pk) {
      const j = WK.steps(r.plan)[r.i - 1], e = r.plan.ex[j.x], s = e.sets[j.i], pr = record(), can = canFix(r, r.i - 1);
      if (fixing && can) m.replaceChildren(h("p", { class: "lead" }, "剛做完的那組"), h("h2", {}, exName(e)), h("p", { class: "of" }, `第 ${j.i + 1} 組，實際做了多少`), fixRows(r.i - 1), btn("改好了", () => { fixing = false; draw(); }, "own"));
      else m.prepend(h("div", { class: "just" }, h("span", {}, pr ? h("b", {}, "新紀錄") : "剛做完 ", setT(s.sec ? [0, 0, s.did || s.sec] : [s.kg, s.reps])), can && btn("修改", () => { fixing = true; draw(); }, "see", { "aria-label": "修改剛做完的那組" })));
    }
    $("dots").hidden = rest || q.n < 2; $("dots").replaceChildren(...q.e.sets.map((_, i) => h("i", { class: i < q.i ? "ok" : i === q.i ? "on" : "" }))); $("run").classList.toggle("fixing", rest && fixing); $("nextup").textContent = rest ? "" : nx ? `休息 ${q.e.rest} 秒` + (nx.x !== q.x ? `，接著${exName(ne)}` : "") : "最後一組了";
    $("ctl").replaceChildren(...(rest ? [h("div", { class: "trio" }, btn("−15 秒", () => act(-15)), r.left != null ? btn("繼續", () => act("resume"), "pau") : btn("暫停", () => act("pause"), "pau"), btn("＋15 秒", () => act(15))), btn(r.i ? "跳過休息" : "直接開始", () => act("next"), "pri")] : hold ? [h("div", { class: "half" }, btn(nx ? "提早做完" : "提早完成", () => act("next")), btn(stop ? "繼續" : "暫停", () => act(stop ? "resume" : "pause"), "pri"))] : [btn(nx ? "完成這組" : "完成訓練", () => act("next"), "pri")]),
      h("div", { class: "duo" }, btn("回上一組", () => act("back"), "txt", { disabled: !r.i }), btn(ending ? "確定結束？" : "結束訓練", () => { if (!ending) { ending = true; draw(); clearTimeout(endT); endT = setTimeout(() => { ending = false; draw(); }, 3000); return; } clearTimeout(endT); ending = false; shut(); if (!r.i) D.run = null; else { D.run = WK.finish(r, now()); logIt(); } save(); sync(); draw(); drawEdit(); }, "txt" + (ending ? " warn" : ""))));
  }
  // 訓練中直接改重量和次數。只改這次訓練,課表不動
  let fixing = false; const canFix = (r, k) => { const q = WK.steps(r.plan)[k]; return !r.plan.pk && q && !r.plan.ex[q.x].sets[q.i].sec; };
  function fixRows(k) {
    const get = key => { const q = WK.steps(D.run.plan)[k]; return D.run.plan.ex[q.x].sets[q.i][key]; };
    const row = (t, key, u, d, dec) => {
      const set = v => { D.run = WK.fix(D.run, k, key, v); i.value = get(key); save(); if (D.set.lock) card(); }, step = q => () => set(Math.min(WK.LIM[key][1], Math.max(WK.LIM[key][0], WK.nudge(get(key), q))));
      const i = h("input", { type: "number", inputmode: dec ? "decimal" : "numeric", step: dec ? "any" : 1, "aria-label": t, value: get(key), onfocus: () => i.select(), onchange: () => set(i.value) });
      return h("div", { class: "line" }, h("span", {}, t), hold("−", `${t}減 ${d}`, step(-d)), h("div", {}, i, h("span", { class: "u" }, u)), hold("＋", `${t}加 ${d}`, step(d)));
    };
    return h("div", { class: "fix" }, reg && row("重量", "kg", unitT(), D.set.unit === "lb" ? 5 : 2.5, true), row("次數", "reps", "次", 1));
  }
  const before = q => { const r = D.run, l = r.plan.pk ? null : WK.last(D.log, q.e.n, q.i, D.set.unit); if (!l) return null; const d = new Date(l.at); return h("p", { class: "prev" }, `上次 ${setT(l.s)}`, h("small", {}, `${d.getMonth() + 1}/${d.getDate()}`)); };
  // 最近十個月的不寫年份
  const dayS = t => now() - t < 300 * 864e5 ? day(t).slice(5) : day(t);
  const p2 = n => String(n).padStart(2, "0"), clk = t => { const d = new Date(t); return p2(d.getHours()) + ":" + p2(d.getMinutes()); }, day = t => { const d = new Date(t); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}（${"日一二三四五六"[d.getDay()]}）`; };
  // 紀錄和統計:選年份,長條圖是每個月幾次,點月份看那個月的紀錄
  const long = ms => { const m = Math.round(ms / 6e4); return m < 60 ? `${m} 分` : `${Math.floor(m / 60)} 小時` + (m % 60 ? ` ${m % 60} 分` : ""); }; let vy = null, vm = null;
  function drawLog() {
    const Y = WK.years(D.log); $("log").hidden = !Y.length; $("nolog").hidden = !!Y.length; if (!Y.length) return; const y = Y.find(q => q.y === vy) || Y[0], M = WK.months(D.log, y.y), top = Math.max(...M.map(q => q.n)); vy = y.y; if (vm == null || !M[vm].n) vm = M.map(q => q.n > 0).lastIndexOf(true);
    $("logn").textContent = `總共運動 ${D.log.length} 次`;
    $("years").replaceChildren(...Y.map(q => h("button", { type: "button", "aria-pressed": String(q.y === vy), onclick: () => { vy = q.y; vm = null; drawLog(); } }, `${q.y} 年 ${q.n} 次`)));
    $("ysum").replaceChildren(...[["總時間", long(y.ms)], ["平均一次", long(y.ms / y.n)]].map(([a, b]) => h("div", {}, h("dt", {}, a), h("dd", {}, b))));
    $("chart").setAttribute("aria-label", `${vy} 年每月運動次數`); $("chart").replaceChildren(...M.map((q, i) => { const bar = h("i"); bar.style.height = q.n ? Math.max(5, q.n / top * 100) + "%" : "0"; return h("button", { type: "button", "aria-pressed": String(i === vm), "aria-label": `${i + 1} 月 ${q.n} 次`, title: q.n ? `${i + 1} 月：${q.n} 次，${long(q.ms)}` : null, disabled: !q.n, onclick: () => { vm = i; drawLog(); } }, h("span", { class: "col" }, q.n ? h("b", {}, q.n) : null, bar), h("small", {}, i + 1)); }));
    $("mttl").textContent = `${vm + 1} 月，${M[vm].n} 次，共 ${long(M[vm].ms)}`;
    $("logs").replaceChildren(...D.log.map((x, i) => [x, i]).filter(([x]) => { const d = new Date(x.at); return d.getFullYear() === vy && d.getMonth() === vm; }).map(([x, i]) => h("li", {}, h("div", {}, h("b", {}, x.n), h("small", {}, `${dayS(x.at)} ${clk(x.at)}，${x.sets} 組`), x.ex && h("details", {}, h("summary", {}, "看每組"), h("dl", {}, reg && x.kg ? h("div", {}, h("dt", {}, "總重量"), h("dd", {}, `${x.kg.toLocaleString("zh-TW")} ${x.unit === "lb" ? "磅" : "公斤"}`)) : null, x.ex.map(([n, l]) => h("div", {}, h("dt", {}, n), h("dd", {}, setsT(l, x.unit))))))), h("strong", {}, long(x.fin - x.at)), mini("x", "刪除這筆紀錄", () => { const j = D.log.indexOf(x); if (j < 0) return; D.log.splice(j, 1); drop("L" + x.at); redraw(); undo("刪除了一筆紀錄", () => { undrop("L" + x.at); if (!D.log.some(q => q.at === x.at)) D.log.push(x); D.log.sort((a, b) => b.at - a.at); redraw(); }); }))));
  }
  let ending = false, endT = 0;
  // 一行寫完每組:40×10、50×8 公斤
  const setsT = (l, unit) => l[0][2] ? l.map(s => s[2]).join("、") + " 秒" : reg && l.some(s => s[0]) ? l.map(s => `${s[0]}×${s[1]}`).join("、") + (unit === "lb" ? " 磅" : " 公斤") : l.map(s => s[1]).join("、") + " 次";

  // ---------- 動作進步 ----------
  let pick = ""; const md = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; }, NS = "http://www.w3.org/2000/svg", sv = (t, a, ...k) => { const e = document.createElementNS(NS, t); Object.entries(a).forEach(([n, v]) => e.setAttribute(n, v)); e.append(...k); return e; };
  function drawProg() {
    const L = WK.progress(D.log, D.set.unit, reg); $("prog").hidden = !D.log.length; if (!D.log.length) return; $("progB").hidden = !L.length; $("progN").hidden = !!L.length; if (!L.length) return;
    const x = L.find(q => q.n === pick) || L[0]; pick = x.n; $("progS").replaceChildren(...L.map(q => h("option", { value: q.n, selected: q.n === x.n }, q.n)));
    $("progK").replaceChildren(...[[x.kind === "kg" ? "最重" : x.kind === "sec" ? "最久" : "最多次數", valT(x.kind, x.best)], x.rm && ["估計極限", valT("kg", x.rm)], x.kind === "kg" && ["最多次數", `${x.reps} 次`]].filter(Boolean).map(([a, b]) => h("div", {}, h("dt", {}, a), h("dd", {}, b))));
    line(x.pts.slice(-20), x);
    $("progH").textContent = x.h.length > 5 ? `最近 5 次，共練過 ${x.h.length} 次` : `練過 ${x.h.length} 次`;
    $("progL").replaceChildren(...x.h.slice(0, 5).map(q => h("li", {}, h("span", {}, dayS(q.at).slice(0, -3)), h("b", {}, setsT(q.sets, D.set.unit)))));
  }
  // 折線圖:最近 20 次訓練,每次的最好成績。點圖上任何地方看最近的那一次
  function line(P, x) {
    const W = 560, H = 190, l = 46, r = 20, t = 30, b = 28, g = $("progG"), name = x.kind === "kg" ? "每次最重" : x.kind === "sec" ? "每次最久" : "每次最多次數"; $("progC").textContent = `${name}（${x.kind === "kg" ? unitT() : x.kind === "sec" ? "秒" : "次"}）` + (x.pts.length > P.length ? "，最近 20 次" : "");
    if (P.length < 2) { g.replaceChildren(); g.hidden = true; $("progC").textContent = "再練一次這個動作，就會出現進步曲線。"; return; } g.hidden = false;
    const V = P.map(p => p.v), lo0 = Math.min(...V), hi0 = Math.max(...V), raw = Math.max((hi0 - lo0) / 3, .5), m = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map(k => k * m).find(k => k >= raw && (x.kind === "kg" || k % 1 === 0)) || 1, lo = Math.max(0, Math.floor(lo0 / st) * st - (lo0 === hi0 ? st : 0)), hi = Math.max(lo + st, Math.ceil(hi0 / st) * st), a = P[0].at, z = P[P.length - 1].at;
    const X = p => l + (z > a ? (p.at - a) / (z - a) : 0) * (W - l - r), Y = v => H - b - (v - lo) / (hi - lo) * (H - t - b), s = sv("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${x.n}${name}：從 ${md(a)} 的 ${valT(x.kind, V[0])} 到 ${md(z)} 的 ${valT(x.kind, V[V.length - 1])}` });
    for (let v = lo; v <= hi + st / 9; v += st) s.append(sv("path", { class: "gl", d: `M${l} ${Y(v)}H${W - r}` }), sv("text", { x: l - 8, y: Y(v) + 5, "text-anchor": "end" }, String(Math.round(v * 10) / 10)));
    s.append(sv("text", { x: l, y: H - 5 }, md(a)), sv("text", { x: W - r, y: H - 5, "text-anchor": "end" }, md(z)), sv("path", { class: "ln", d: P.map((p, i) => (i ? "L" : "M") + X(p).toFixed(1) + " " + Y(p.v).toFixed(1)).join("") }), ...P.map(p => sv("circle", { class: "pt", cx: X(p).toFixed(1), cy: Y(p.v).toFixed(1), r: 4.5 })));
    const c = sv("path", { class: "cx" }), dot = sv("circle", { class: "pt big", r: 7 }), tip = h("output", { class: "tip" }); s.append(c, dot);
    const show = p => { c.setAttribute("d", `M${X(p)} ${t - 8}V${H - b}`); dot.setAttribute("cx", X(p)); dot.setAttribute("cy", Y(p.v)); tip.replaceChildren(h("b", {}, valT(x.kind, p.v)), ` ${dayS(p.at)}`); };
    const at = ev => { const q = s.getBoundingClientRect(), k = (ev.clientX - q.left) / q.width * W; show(P.reduce((m, p) => Math.abs(X(p) - k) < Math.abs(X(m) - k) ? p : m)); }; s.addEventListener("pointermove", at); s.addEventListener("pointerdown", at); show(P[P.length - 1]); g.replaceChildren(s, tip);
  }

  // ---------- 課表編輯 ----------
  const mini = (k, label, f, dis) => h("button", { type: "button", class: "ic", "aria-label": label, title: label, onclick: f, disabled: !!dis }, icon(k));
  const redraw = () => { save(); drawEdit(); };
  // 按住加減會連續跳;鍵盤按 Enter 走 click(detail 是 0)
  let holdT = 0; const letgo = () => { clearTimeout(holdT); holdT = 0; }; ["pointerup", "pointercancel", "blur"].forEach(k => addEventListener(k, letgo));
  function hold(t, label, f) { const b = btn(t, ev => { if (!ev.detail) f(); }, "st", { "aria-label": label, onpointerdown: ev => { if (ev.button) return; f(); letgo(); const go = () => { if (!b.isConnected) return; f(); holdT = setTimeout(go, 90); }; holdT = setTimeout(go, 450); }, oncontextmenu: ev => ev.preventDefault() }); return b; }
  // 一個動作一行,點開才調整。one 是只改第幾組,-1 是全部一起改
  let openE = null, one = -1, split = false;
  // 平常只能看,按「編輯」才能改,免得滑動時誤觸。edP 是正在編輯的那份,換到別份就自動結束
  let edP = null; const shutE = () => { edP = openE = null; one = -1; split = false; };
  const setEd = v => { shutE(); if (v) edP = plan(); redraw(); $("editB").focus({ preventScroll: true }); };
  // 只看的時候,每組不一樣就寫範圍:8–10 次。休息秒數編輯時和訓練中都看得到,這裡不寫
  const range = (e, k) => { const l = e.sets.map(s => s[k] || 0), a = Math.min(...l), b = Math.max(...l); return a === b ? a : `${a}–${b}`; }, short = e => `${e.sets.length} 組 × ` + (e.sets[0].sec ? `${range(e, "sec")} 秒` : `${range(e, "reps")} 次`) + (reg && !e.sets[0].sec && e.sets.some(s => s.kg) ? `，${range(e, "kg")} ${unitT()}` : "");
  const playB = e => { const b = h("button", { type: "button", class: "see1", "aria-label": `看${exName(e)}的示範`, title: "看示範", onclick: () => demo(e) }); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M10 8.3v7.4l6-3.7z"/></svg>'; return b; };
  const viewCard = e => h("li", { class: "card ex" }, h("div", { class: "exh" }, h("div", { class: "exv" }, h("b", {}, exName(e)), h("small", {}, short(e))), move(e) && playB(e)));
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
    const cap = WK.max(reg), see = reg ? WK.LIM.keep : cap; if (D.cur >= see) D.cur = 0; const p = plan(); $("tabs").replaceChildren(...D.plans.map((x, i) => h("button", { type: "button", class: i < see ? null : "off", "aria-pressed": String(i === D.cur), "aria-label": i < see ? null : x.n + "，註冊後才能使用", onclick: () => { if (i >= see) return ask(); D.cur = i; shutE(); redraw(); } }, x.n)).filter(() => D.plans.length > 1), D.plans.length < WK.LIM.plans ? h("button", { type: "button", class: "new", onclick: () => { if (D.plans.length >= cap) return ask(); D.plans.push({ n: "課表 " + (D.plans.length + 1), ex: [] }); D.cur = D.plans.length - 1; shutE(); edP = plan(); redraw(); library(); } }, "＋ 新課表") : "");
    if (edP !== p) shutE(); const ed = !!edP; $("pname").value = $("pshow").textContent = p.n; $("pname").hidden = $("edT").hidden = $("addex").hidden = $("doneB").hidden = !ed; $("pshow").hidden = $("start").hidden = ed; $("pdel").hidden = !ed || D.plans.length < 2; $("editB").textContent = ed ? "完成" : "編輯"; $("editB").setAttribute("aria-label", ed ? "完成編輯" : `編輯${p.n}`);
    $("list").classList.toggle("ed", ed); $("list").replaceChildren(...(p.ex.length ? p.ex.map(ed ? exCard : viewCard) : [h("p", { class: "none" }, ed ? "還沒有動作，按「加動作」來選。" : "還沒有動作，按「編輯」來加。")]));
    $("addex").disabled = p.ex.length >= WK.LIM.ex; count(); drawLog(); drawProg(); drawPack(); note(); $("unit").hidden = !reg; $("join").hidden = $("joinS").hidden = reg; $("me").hidden = !reg; $("who").textContent = who ? `已註冊：${who}` : "已註冊";
    $("snd").checked = $("snd2").checked = D.set.snd; $("voice").checked = D.set.voice; $("voice").disabled = !D.set.snd; $("lock").checked = D.set.lock; $("lockT").textContent = D.set.lock ? "鎖定時也會倒數，但會暫停其他音樂" : "打開後鎖定也會倒數，但會暫停其他音樂"; document.querySelectorAll("[data-unit]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.unit === D.set.unit)));
  }
  function count() { const n = WK.steps(plan()).length; $("cnt").textContent = `${plan().ex.length} 個動作 ${n} 組`; $("start").disabled = !n; }
  function undo(msg, f) { window.toast(msg, 5000); const t = $("toast"); t.append(h("button", { type: "button", class: "undo", onclick: () => { f(); t.classList.remove("show"); } }, "復原")); }
  $("pname").addEventListener("change", e => { plan().n = WK.text(e.target.value, "課表"); redraw(); });
  $("pdel").addEventListener("click", () => { const i = D.cur, o = D.plans.splice(i, 1); drop(o[0].id); D.cur = Math.max(0, i - 1); redraw(); undo(`刪除了${o[0].n}`, () => { undrop(o[0].id); D.plans.splice(i, 0, ...o); D.cur = i; redraw(); }); });
  $("progS").addEventListener("change", e => { pick = e.target.value; drawProg(); }); $("addex").addEventListener("click", () => library()); $("editB").addEventListener("click", () => setEd(!edP)); $("doneB").addEventListener("click", () => setEd(false));
  const setSnd = v => { D.set.snd = v; if (!v) shut(); save(); $("voice").disabled = !v; $("snd").checked = $("snd2").checked = v; if (D.run && WK.ticking(D.run)) sync(); };   // 提示音已經排好了,開關後要重排
  ["snd", "snd2"].forEach(k => $(k).addEventListener("change", e => setSnd(e.target.checked)));
  $("voice").addEventListener("change", e => { D.set.voice = e.target.checked; if (!D.set.voice) shut(); save(); }); $("tryV").addEventListener("click", () => say("還剩 10 秒，下一個動作是平板支撐", 0, true)); voiceNote();
  $("lock").addEventListener("change", e => { D.set.lock = e.target.checked; redraw(); });
  document.querySelectorAll("[data-unit]").forEach(b => b.addEventListener("click", () => { D.set.unit = b.dataset.unit; D.set.ut = now(); redraw(); }));
  $("try").addEventListener("click", () => { unlock(); if (!ctx) return; WK.notes().filter(q => q[0] >= 0).forEach(q => tone(q[0], q)); });
  const begin = p => { shutE(); D.run = WK.start(p, now()); save(); told(0); sync(); draw(); scrollTo(0, 0); $("runMain").focus({ preventScroll: true }); };
  $("start").addEventListener("click", () => begin(reg ? plan() : WK.lite(plan())));

  // ---------- 套餐和動作示範 ----------
  const move = e => { const n = String(e.n || "").replace(/（.*）$/, ""); return MV.list.find(x => e.m ? x.id === e.m : x.zh === n || (x.aka || []).includes(n)); }; let show = null;
  function demo(e) { const x = move(e); if (show) show.stop(); show = MP.player(x, { flip: e.flip || /右邊/.test(e.n) }); $("demoT").textContent = exName(e); $("demoE").textContent = x.en; const mc = x.g ? h("div", { class: "art" }) : null; if (mc) mc.innerHTML = MP.machine(x); $("demoP").replaceChildren(...show.el, ...(mc ? [h("h3", {}, "這台長這樣"), mc, h("p", {}, x.look), h("ol", {}, x.parts.map(t => h("li", {}, t)))] : [])); $("demoL").replaceChildren(...x.tip.map(t => h("li", {}, t))); $("demoA").href = "fitness.html#" + x.id; $("demo").showModal(); $("demo").scrollTop = 0; }
  $("demo").addEventListener("close", () => { if (show) show.stop(); show = null; }); $("demoX").addEventListener("click", () => $("demo").close());
  // 動作清單收起來,點開才看;重畫時記得哪一份是打開的
  const openL = new Set(), row = e => { const b = h("button", { type: "button", onclick: () => demo(e) }, h("span", { class: "art" }), h("b", {}, e.n, e.note && h("small", {}, e.note)), e.sets && h("span", { class: "g" }, goal(e.sets[0])), h("span", { class: "sr" }, "看示範")); b.firstChild.innerHTML = MP.thumb(move(e), e.flip); return h("li", {}, b); };
  const moves = (k, l, t, tip) => { const d = h("details", { class: "mv", open: openL.has(k) }, h("summary", {}, t), l.length && l[0].t ? l.flatMap(g => [h("h3", {}, g.t), h("ol", {}, g.l.map(row))]) : h("ol", {}, l.map(row)), tip && h("p", { class: "tipp" }, tip)); d.addEventListener("toggle", () => { if (d.open) openL.add(k); else openL.delete(k); }); return d; };
  function drawHiit() {
    const t = D.set.hiit, p = WK.hiit(t), n = t - 3, l = WK.MAIN.slice(0, n), set = v => { D.set.hiit = v; redraw(); };
    $("hiit").replaceChildren(h("section", { class: "card pack", "aria-label": "HIIT" }, h("div", { class: "pkh" }, h("div", {}, h("h2", {}, "HIIT 高強度間歇"), h("p", {}, `${n} 個主要動作，含暖身和收操`))),
      h("div", { class: "pks" }, h("div", { class: "rest" }, h("span", {}, "總時間"), btn("−", () => set(t - 5), "st", { "aria-label": "少 5 分鐘", disabled: t <= 10 }), h("output", {}, t), h("span", { class: "u" }, "分鐘"), btn("＋", () => set(t + 5), "st", { "aria-label": "多 5 分鐘", disabled: t >= 30 }))),
      moves("hiit", [{ t: "暖身，各 25 秒", l: WK.WARM }, { t: "主要動作，做 40 秒休 20 秒" + (n > l.length ? `，輪流做滿 ${n} 個` : ""), l }, { t: "收操，各 20 秒", l: WK.COOL }], "看動作", "一週做 2 到 3 次，中間至少隔一天。很久沒運動，先問過醫師。頭暈或胸悶就馬上停止。"),
      h("p", { class: "tipp" }, "有心臟病、高血壓或懷孕，先問過醫師。"), h("div", { class: "pkb" }, ownB(p, "hiit"), btn("開始 HIIT", () => begin(p), "pri"))));
  }
  // 一鍵加到我的課表;已經有同名的那份就改成打開。t [加入, 打開] 的字、l 給報讀的名稱、el 重畫後把焦點放回按鈕
  function adder(p, t, c, l, el) {
    const cap = WK.max(reg), i = D.plans.findIndex((q, j) => j < cap && q.n === p.n);
    return i >= 0 ? btn(t[1], () => { D.cur = i; openE = null; redraw(); location.hash = "mine"; }, c + " in", { "aria-label": l[1] }) : btn(t[0], () => {
      if (D.plans.length >= cap) return reg ? window.toast(`課表最多 ${cap} 份，請先刪除不用的課表。`, 4000) : ask();
      const was = D.cur; D.plans.push(p); D.cur = D.plans.length - 1; openE = null; redraw(); el().focus({ preventScroll: true });
      undo(`「${p.n}」已加到我的課表`, () => { const j = D.plans.indexOf(p); if (j < 0) return; D.plans.splice(j, 1); drop(p.id); D.cur = Math.min(was, D.plans.length - 1); redraw(); });
    }, c, { "aria-label": l[0] });
  }
  const ownB = (p, id) => { const o = WK.own(p); return adder(o, ["加入我的課表", "打開我的課表"], "own", [`把${o.n}加入我的課表`, `打開我的課表裡的${o.n}`], () => $(id).querySelector(".own")); };
  // 固定式器材:一鍵加到我的課表;已經加過的改成打開那一份
  const openG = new Set();
  function drawGym() {
    const cap = WK.max(reg), left = Math.max(0, cap - D.plans.length);
    $("gym").replaceChildren(h("section", { class: "card pack", "aria-label": "固定式器材" }, h("div", { class: "pkh" }, h("div", {}, h("h2", {}, "固定式器材"), h("p", {}, "插銷選重量，不用搬槓片"))), h("ul", { class: "gym" }, WK.GYM.map((g, k) => {
      const p = WK.gym(g), open = openG.has(k);
      return h("li", {}, h("div", {}, h("button", { type: "button", class: "gt", "aria-expanded": String(open), onclick: () => { if (open) openG.delete(k); else openG.add(k); drawGym(); $("gym").querySelectorAll(".gt")[k].focus({ preventScroll: true }); } }, h("b", {}, g.t), h("small", {}, `${p.ex.length} 個動作，約 ${WK.mins(p)} 分鐘`)),
        adder(p, ["加入", "打開"], "ga", [`把${g.t}加到我的課表`, `打開${g.n}`], () => $("gym").querySelectorAll(".ga")[k])),
        open && h("p", { class: "gd1" }, g.d), open && h("ol", {}, g.l.map(q => { const pic = h("button", { type: "button", class: "gp art", "aria-label": `看${q.e.n}的外觀和示範`, onclick: () => demo(q.e) }); pic.innerHTML = MP.thumb(move(q.e)); return h("li", {}, pic, h("b", {}, q.e.n, h("small", {}, q.m)), h("span", {}, `${q.e.sets.length} 組 × ${q.e.sets[0].reps} 次`, h("small", {}, `休息 ${q.e.rest} 秒`))); })));
    })), openG.size ? h("p", { class: "tipp" }, "重量選最後兩三次有點吃力的。同一個部位隔兩天再練。") : null, reg ? null : h("p", { class: "tipp" }, left ? `還能加 ${left} 份課表，註冊後最多 12 份。` : "3 份課表已滿，註冊後最多 12 份。")));
  }
  function drawPack() {
    drawGym();
    drawHiit();
    const step = (o, k, d, t) => { const set = v => { o[k] = WK.packSet({ ...o, [k]: v })[k]; redraw(); }; return h("div", { class: "rest" }, h("span", {}, t), btn("−", () => set(o[k] - d), "st", { "aria-label": t + `少 ${d} 秒` }), h("output", {}, o[k]), h("span", { class: "u" }, "秒"), btn("＋", () => set(o[k] + d), "st", { "aria-label": t + `多 ${d} 秒` })); };
    $("packs").replaceChildren(...WK.PACKS.map(p => { const o = D.set.pack[p.pk], full = WK.pack(p, o), n = Math.min(p.w, WK.week(D.log, p, now())); return h("section", { class: "card pack", "aria-label": p.n },
      h("div", { class: "pkh" }, h("div", {}, h("h2", {}, p.n), h("p", {}, `${p.ex.length} 個動作，約 ${WK.mins(full)} 分鐘`)), h("div", { class: "wk" }, h("b", {}, n < p.w ? `這週 ${n}/${p.w} 次` : "這週完成了"), h("span", { "aria-hidden": "true" }, Array.from({ length: p.w }, (_, i) => h("i", { class: i < n ? "ok" : "" }))))),
      moves(p.pk, p.ex, "看動作", (o.round > 1 ? "拉伸只在最後一輪做。" : "") + "建議隔一天做一次。這份是練核心，要瘦肚子還要搭配飲食和有氧運動。"),
      h("div", { class: "pks" }, h("div", { class: "rest" }, h("span", {}, "做幾輪"), h("div", { class: "unit", role: "group", "aria-label": "做幾輪" }, [1, 2, 3].map(k => h("button", { type: "button", "aria-pressed": String(o.round === k), onclick: () => { o.round = k; redraw(); } }, k + " 輪")))), step(o, "rest", 5, "動作間休息"), o.round > 1 && step(o, "gap", 15, "每輪間休息")),
      h("div", { class: "pkb" }, ownB(full, "packs"), btn("開始特餐", () => begin(full), "pri"))); }));
  }

  // ---------- 底部的分頁 ----------
  const leave = () => { D.run = null; save(); sync(); draw(); drawEdit(); };
  function tab() { const T = ["mine", "plan", "stats", "set"], t = T.includes(location.hash.slice(1)) ? location.hash.slice(1) : "mine"; T.forEach(k => { $("v-" + k).hidden = k !== t; }); document.querySelectorAll("#tabbar a").forEach(a => { if (a.hash === "#" + t) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); }); document.body.dataset.tab = t; scrollTo(0, 0); }
  addEventListener("hashchange", () => { if (edP) { shutE(); drawEdit(); } tab(); }); $("tabbar").addEventListener("click", e => { const a = e.target.closest("a"); if (a && a.hash && D.run && D.run.ph === "done") leave(); }); tab();
  $("wake").addEventListener("click", () => { sync(); draw(); });

  // ---------- 雲端備份 ----------
  // 用 Google 登入後,課表和紀錄存到 Firestore 的 workoutSave/{uid},紀錄照月份放在底下的 log。合併的規則在 workout-core.js
  // 等 6 秒再送:剛刪掉的還可以按復原。沒網路就下次打開再送
  let pushT = 6000, pushing = 0, busy = false, again = false, bk = "", bkAt = 0;
  const acct = () => { const r = A && A.raw && A.raw(); return r && r.fb && r.user && !r.user.isAnonymous ? { F: r.fb.fs, db: r.fb.db, uid: r.user.uid } : null; };
  function backup() { const ms = pushT; pushT = 6000; if (!acct() || bk === "off") return; clearTimeout(pushing); pushing = setTimeout(cloud, ms); }
  function note() { $("bkT").textContent = bk === "off" ? "備份還沒開通，資料先存在這台裝置。" : bk === "err" ? "這次沒有備份成功，資料還在這台裝置，有網路時會再試。" : bkAt ? `課表和紀錄已備份，${clk(bkAt)}` : "有網路時會自動備份課表和紀錄。"; }
  // 這台裝置換了別人的帳號:原本的資料收起來,等那個帳號回來再拿出來,不要混在一起
  function owner(uid) {
    const sw = D.uid !== uid; if (D.uid && D.uid !== uid) { const k = id => KEY + ":" + id, set = D.set; try { localStorage.setItem(k(D.uid), JSON.stringify(D)); D = WK.clean(JSON.parse(localStorage.getItem(k(uid)) || "null")); } catch (_) { return false; } D.set = { ...D.set, snd: set.snd, voice: set.voice, lock: set.lock }; shutE(); vy = vm = null; }
    if (sw) { D.uid = uid; WK.stamp(D, now()); store(); drawEdit(); draw(); } return true;
  }
  async function cloud() {
    const c = acct(); if (!c || (D.uid && D.uid !== c.uid && D.run && D.run.ph !== "done")) return; if (busy) { again = true; return; } clearTimeout(pushing); busy = true;
    try {
      if (!owner(c.uid)) throw 0; WK.stamp(D, now()); const { F, db, uid } = c, ref = k => k ? F.doc(db, "workoutSave", uid, "log", k) : F.doc(db, "workoutSave", uid);
      const M = await F.runTransaction(db, t => WK.sync(D, async k => { const s = await t.get(ref(k)); return s.exists() ? s.data() : null; }, (k, v) => t.set(ref(k), { ...v, at: F.serverTimestamp() })));
      const z = acct(); if (!z || z.uid !== uid) throw 0; bk = "ok"; bkAt = now();
      // 等雲端的時候可能又改了東西,跟現在的再合一次。沒有不同就不重畫,免得打斷正在按的人
      WK.stamp(D, now()); const was = JSON.stringify([D.plans, D.log, D.set.unit]), N = WK.merge(D, M); D.gone = N.gone; if (JSON.stringify([N.plans, N.log, N.set.unit]) !== was) { D = N; store(); drawEdit(); if (D.run && D.run.ph === "done") draw(); }
    } catch (e) { bk = e && e.code === "permission-denied" ? "off" : "err"; }
    busy = false; note(); if (again) { again = false; backup(); }
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && now() - bkAt > 3e5 && bk !== "off") cloud(); }); addEventListener("online", () => { if (bk === "err") cloud(); });

  // ---------- 註冊 ----------
  const ask = () => $("askd").showModal(), inApp = /\bLine\/|FBAN|FBAV|FB_IAB|Instagram|Barcelona|MicroMessenger|; wv\)/i.test(navigator.userAgent);
  let seenU = ""; const setReg = (v, n) => { who = n || ""; const ch = v !== reg; reg = v; try { if (v) localStorage.setItem("workoutReg", "1"); else localStorage.removeItem("workoutReg"); } catch (_) {} drawEdit(); if (ch) draw(); };
  const ready = import("./account.js?v=20261230").then(m => { A = m.default; A.onChange(s => { if (!s.user) return; const g = s.user.google, n = g ? s.user.name : ""; if (g !== reg || n !== who) setReg(g, n); if (g && acct() && acct().uid !== seenU) { seenU = acct().uid; cloud(); } else if (!g) seenU = ""; }); return A.start(); }).catch(() => { A = null; });
  async function join(e) {
    const tell = (m, ms) => { $("askd").close(); window.toast(m, ms); };   // 視窗開著時提示會被蓋住,先關掉
    if (inApp) return tell("這個 App 裡的瀏覽器不能用 Google 登入，請改用 Safari 或 Chrome 打開。", 6000); const b = e.currentTarget; b.disabled = true;
    try { if (!A) await ready; if (!A) throw 0; if (await A.linkGoogle()) tell("註冊完成，可以記錄重量了", 4000); } catch (_) { tell("登入沒有完成。請確認有網路，或改用 Safari、Chrome 打開再試一次。", 6000); } b.disabled = false;
  }
  document.querySelectorAll(".join").forEach(b => b.addEventListener("click", join)); $("askx").addEventListener("click", () => $("askd").close());
  $("out").addEventListener("click", async e => { const b = e.currentTarget; b.disabled = true; try { if (!A) await ready; if (!A) throw 0; await A.signOut(); setReg(false); window.toast("已登出。重量和課表還留在這台裝置，再登入就能使用。", 5000); } catch (_) { window.toast("登出沒有完成，請確認有網路再試一次。", 5000); } b.disabled = false; });
  drawEdit(); tick(); draw();
})();
