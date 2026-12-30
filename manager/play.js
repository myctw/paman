// 單人試玩版:流程和畫面
import { newGame, rng, clone, batter, bases, stealP, tired, cap, stuff } from "./sim.js";
import { act, choices, estimate, keyMoment, pullTo, pinchTo, offense, defense, penQ, batQ } from "./coach.js";
import { winP, lev } from "./win.js";
import { league } from "./make.js";
import { named, CLUBS, POSN } from "./names.js";
import { field } from "./field.js";
import * as snd from "./sound.js";

const $ = s => document.querySelector(s), app = $("#panel"), park = $("#park"), nap = ms => new Promise(r => setTimeout(r, ms)), pct = x => Math.round(x * 100) + "%", KEY = "mgr-try-1", NUM = "一二三四五六七八九十".split(""), LIMIT = 20;
const inn = n => (n > 10 ? "十" + NUM[n - 11] : NUM[n - 1]) + "局", r5 = x => Math.round(x / 5) * 5;
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, save = () => { try { localStorage.setItem(KEY, JSON.stringify(night)); } catch { /* 無痕模式存不了，照玩 */ } };
const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
let night, teams, F, speed = 1, skipTo = false, paused = false, quit = false, call = false, calls = 0, asking = false, stat = new Map();
const CALLS = 3, wait = async ms => { await nap(ms); while (paused) await nap(80); };

// ---------- 今晚的三場 ----------
function tonight(old) {
  night = old || { seed: Math.floor(Math.random() * 1e9), game: 0, res: [], load: {}, order: null, plan: { bunt: 1, steal: 1, hook: 1 } };
  teams = league(night.seed, 4); named(teams, rng(night.seed + 1)); teams.forEach((t, i) => Object.assign(t, { name: CLUBS[i].name, club: CLUBS[i] }));
  const me = teams[0]; if (night.order) { const by = new Map(me.lineup.map(b => [b.no, b])); const o = night.order.map(n => by.get(n)); if (o.every(Boolean)) me.lineup = o; }
  for (const p of me.pen) p.load = night.load[p.no] || 0;
}
const foe = () => teams[1 + night.game % 3], atHome = () => night.game !== 1, sp = t => t.rot[night.game % 5];
const rest = p => { const l = p.load || 0; return l >= 28 + (p.sta - 50) * .9 ? "今天不能投" : l > 9 ? "有點累" : "體力好"; };
const kit = (club, home) => home ? { top: club.home, pant: club.home, cap: club.cap, hi: "#ffffff" } : { top: "#8f9498", pant: "#a3a7a9", cap: club.cap, hi: "#c3c7c9" };

function pregame() {
  const me = teams[0], op = foe(), h = atHome(); $("#score").hidden = true; park.className = ""; F.rest();
  F.setKit({ def: kit(h ? me.club : op.club, true), off: kit(h ? op.club : me.club, false), bats: (h ? op : me).lineup[0].bats, no: (h ? op : me).lineup[0].no, thr: sp(h ? me : op).thr, on: [null, null, null] });
  $("#top").innerHTML = `<h1>${me.name}</h1><p>今晚第${NUM[night.game]}場，共三場${night.res.length ? "，目前 " + night.res.filter(x => x > 0).length + " 勝 " + night.res.filter(x => x < 0).length + " 敗" : ""}</p>`;
  const tend = op.lineup.reduce((a, b) => a + b.spd, 0) / 9, pw = op.lineup.reduce((a, b) => a + b.pow, 0) / 9; let sel = -1;
  const P = p => `<small>先發 ${p.name}</small><small>球速 ${r5(p.velo)} 控球 ${r5(p.ctl)}</small>`;
  app.innerHTML = `<div class="vs"><div><b>${me.name}</b>${P(sp(me))}</div><div class="n">${h ? "主場" : "客場"}</div><div><b>${op.name}</b>${P(sp(op))}</div></div>
  <p class="sub">球探：${op.name}${tend > 51 ? "腳程快，會盜壘" : "腳程普通"}，${pw > 52 ? "中心打線長打威脅大" : "長打不多，靠串連得分"}。</p>
  <div class="hd"><h2>打線</h2><span class="sub">點兩個人可以對調棒次</span></div><div id="ord"></div>
  <div class="hd"><h2>賽前方針</h2><span class="sub">沒停下來的時候照這個打</span></div>
  ${planRows()}
  <div class="hd"><h2>牛棚</h2><span class="sub">連投會累，今晚三場要一起分配</span></div>${me.pen.slice().sort((a, b) => penQ(b) - penQ(a)).map(p => `<div class="row"><span class="n no">${p.no}</span><span class="g">${p.name} <small>${p.thr === "R" ? "右投" : "左投"}，${rest(p)}</small></span><span class="n rate"><span>${r5(p.velo)}</span><span>${r5(p.ctl)}</span></span></div>`).join("")}
  <p class="sub">數字是球速和控球,20 到 80,50 是一軍平均。姓名和球隊都是虛構的。</p><div class="foot"><button class="big" type="button" id="go">開打</button></div>`;
  const ord = () => { $("#ord").innerHTML = `<div class="row"><span class="no"></span><small class="g"></small><small class="rate"><span style="width:auto">打擊 長打 選球</span></small></div>` + me.lineup.map((b, i) => `<button type="button" class="row${sel === i ? " on" : ""}" data-i="${i}"><span class="n no">${i + 1}</span><span class="g">${b.name} <small>${POSN[b.pos]}，${b.bats === "R" ? "右打" : b.bats === "L" ? "左打" : "左右開弓"}</small></span><span class="n rate"><span>${r5(b.con)}</span><span>${r5(b.pow)}</span><span>${r5(b.eye)}</span></span></button>`).join(""); };
  ord(); app.scrollTop = 0;
  $("#ord").onclick = e => { const b = e.target.closest("button"); if (!b) return; const i = +b.dataset.i; if (sel < 0) sel = i; else { [me.lineup[sel], me.lineup[i]] = [me.lineup[i], me.lineup[sel]]; sel = -1; night.order = me.lineup.map(x => x.no); save(); } ord(); $(`#ord [data-i="${i}"]`).focus({ preventScroll: true }); };
  planOn(app);
  $("#go").onclick = () => { snd.start(); snd.match(true); match(); };
}

// ---------- 比賽 ----------
const EV = { "1B": "安打", "2B": "二壘安打", "3B": "三壘安打", HR: "全壘打", BB: "四壞球保送", IBB: "故意保送", HBP: "觸身球", K: "三振", GO: "滾地球出局", FO: "高飛球出局", LO: "平飛球接殺", PO: "內野高飛出局", E: "靠守備失誤上壘", SH: "犧牲短打", SQX: "強迫取分失敗", CS: "盜壘失敗", WP: "暴投" };
const DIR = ["", "投手", "捕手", "一壘", "二壘", "三壘", "游擊", "左外野", "中外野", "右外野"];
const NAME = {
  hit: ["正常打擊", "不下戰術，讓打者自己挑球打"], bunt: ["短打", "輕輕點球，讓跑者前進一個壘包。打者通常會出局"], squeeze: ["強迫取分", "打者點球，三壘跑者同時衝本壘搶分。沒點到球，跑者會出局"], steal: ["盜壘", ""], hitrun: ["打帶跑", "投手一出手，跑者就先跑。比較不會雙殺，但打者揮空時跑者容易被抓"], pinch: ["代打", ""],
  pitch: ["不換投手，正常投", ""], in: ["內野往前站", "滾地球能傳本壘，擋住三壘跑者得分。缺點是球較容易穿過內野"], walk: ["故意保送", ""], change: ["換投手", ""] };
let g, R, meNo, wps, decs, log, kn, hold, ask4;
const sideName = i => g.t[i].name.slice(0, 2), OFF = () => g.half === meNo;
const bar = $("#bar"), over = $("#over"), sync = () => { bar.hidden = !g || g.over; bar.className = asking ? "ask" : ""; $("#b-call").textContent = call ? "等這球打完" : `下指令 剩${CALLS - calls}`; $("#b-call").disabled = asking || call || calls >= CALLS; $("#spd").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x.dataset.v === "k" ? skipTo : !skipTo && speed === +x.dataset.v)); };
function sideBar() { const s = $("#side"), o = OFF(); s.hidden = false; s.className = o ? "atk" : ""; s.innerHTML = o ? `<b>你在進攻</b><span>${batter(g).name} 打擊，目標是得分</span>` : `<b>你在防守</b><span>${g.t[1 - g.half].cur.p.name} 投球，別讓對手得分</span>`; }
function board() {
  const d = (i, x, y) => `<rect x="${x}" y="${y}" width="9" height="9" transform="rotate(45 ${x + 4.5} ${y + 4.5})" fill="${g.b[i] ? "#e8b23e" : "none"}" stroke="#fff" stroke-width="1.3"/>`, r = i => `<div class="r${i === meNo ? " me" : ""}"><i>${sideName(i)}${i === meNo ? "（你）" : ""}</i><span class="n">${g.t[i].run}</span></div>`;
  sideBar(); $("#score").hidden = false; $("#score").innerHTML = `<div>${r(0)}${r(1)}</div><div class="c">${inn(g.inn)}${g.half ? "下" : "上"}<svg width="44" height="24" viewBox="0 0 44 24" aria-label="${g.b.map((x, i) => x ? NUM[i] + "壘有人" : "").join("") || "壘上無人"}">${d(1, 17.5, 1)}${d(0, 27, 11)}${d(2, 8, 11)}</svg></div><div class="c">${["無", "一", "二"][g.out] || "三"}<br>出局</div>`;
}
function scene(extra) { const h = g.half, D = g.t[1 - h], T = teams[0].club, O = foe().club, k = i => kit(i === meNo ? T : O, i === 1), b = batter(g), p = D.cur.p; F.setKit({ def: k(1 - h), off: k(h), bats: b.bats === "S" ? (p.thr === "R" ? "L" : "R") : b.bats, no: b.no, thr: p.thr, on: g.b.map(x => x && x.b), ...extra }); }
const stam = c => Math.max(0, Math.min(1, 1 - c.n / Math.max(10, cap(c, false) && cap(c, c.st) * 1.15)));
function chart(w, h, marks) { const n = Math.max(60, wps.length - 1), x = i => i / n * w, y = v => h - v * h; return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="M0 ${h / 2}H${w}" stroke="#bccab9" vector-effect="non-scaling-stroke"/><path d="M${wps.map((v, i) => x(i).toFixed(1) + " " + y(v).toFixed(1)).join("L")}" fill="none" stroke="#14202b" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>${(marks || [wps.length - 1]).map(i => `<path d="M${x(i)} ${y(wps[i])}h.01" stroke="#a94425" stroke-width="8" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`).join("")}</svg>`; }
function auto() {
  const b = batter(g), c = g.t[1 - g.half].cur, s = stam(c), w = wps[wps.length - 1];
  app.innerHTML = `<div class="duel"><div><small>${OFF() ? "你的打者" : "對手打者"}，第${NUM[g.t[g.half].at]}棒</small><b>${b.name}</b><small>打擊 ${r5(b.con)} 長打 ${r5(b.pow)}</small></div><div><small>${OFF() ? "對手投手" : "你的投手"}，已投 ${c.n} 球</small><b>${c.p.name}</b><div class="bar${s < .3 ? " low" : ""}" role="img" aria-label="體力 ${pct(s)}"><i style="width:${s * 100}%"></i></div></div></div>
  <div class="wp"><div><small>你的獲勝機率</small><span class="n">${pct(w)}</span></div>${chart(300, 44)}</div>
  <ul class="log">${log.slice(-7).reverse().map(l => `<li class="${l[2] ? "hot" : ""}"><span class="n">${l[0]}</span><span class="tag${l[3] ? " atk" : ""}">${l[3] ? "攻" : "守"}</span><span>${l[1]}</span></li>`).join("")}</ul>`;
}
// ---------- 功能鍵 ----------
$("#spd").onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.v === "k") { skipTo = !skipTo; if (skipTo) F.stop?.(); } else { speed = +b.dataset.v; skipTo = false; } sync(); };
let from = null; const close = () => { over.hidden = true; paused = false; from?.focus?.(); };
function sheet(title, html, ok = "繼續比賽") { from = document.activeElement; paused = true; over.hidden = false; $("#ob").oninput = $("#ob").onchange = $("#ob").onclick = null; $("#ob").innerHTML = `<h2 id="ot">${title}</h2>${html}<button type="button" class="big" id="ok" style="margin-top:14px">${ok}</button>`; $("#ob").scrollTop = 0; $("#ok").onclick = close; $("#ok").focus({ preventScroll: true }); }
over.onclick = e => { if (e.target === over) close(); }; addEventListener("keydown", e => { if (e.key === "Escape" && !over.hidden) close(); });
$("#b-stop").onclick = () => { sheet("比賽暫停", `<p class="sub">${inn(g.inn)}${g.half ? "下" : "上"}，${sideName(0)} ${g.t[0].run} 比 ${g.t[1].run} ${sideName(1)}。你在${OFF() ? "進攻" : "防守"}。</p><button type="button" class="alt" id="again">放棄這場，回到賽前</button>`); let sure = false; $("#again").onclick = () => { if (!sure) { sure = true; $("#again").textContent = "再按一次就放棄，這場不算"; return; } quit = true; close(); F.stop?.(); ask4?.(0); }; };
$("#b-call").onclick = () => { if (asking || call || calls >= CALLS) return; call = true; skipTo = false; sync(); };
const planRows = () => { const seg = (k, n, w, d) => `<div class="hd"><div><b>${n}</b><div class="sub">${d}</div></div><div class="seg" role="group" aria-label="${n}">${w.map((x, i) => `<button type="button" data-k="${k}" data-v="${i}" aria-pressed="${night.plan[k] === i}">${x}</button>`).join("")}</div></div>`; return seg("bunt", "短打", ["少", "普通", "多"], "進攻時") + seg("steal", "盜壘", ["少", "普通", "多"], "進攻時") + seg("hook", "換掉先發", ["晚", "普通", "早"], "防守時"); };
const planOn = el => el.querySelectorAll(".seg button[data-k]").forEach(b => b.onclick = () => { night.plan[b.dataset.k] = +b.dataset.v; save(); b.parentNode.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); });
$("#b-plan").onclick = () => { sheet("比賽方針", `<p class="sub">沒停下來問你的時候，總教練照這個打。現在改，下一球開始生效。</p>${planRows()}`); planOn($("#ob")); };
$("#b-team").onclick = () => {
  const t = g.t[meNo], c = t.cur, today = b => { const x = stat.get(b.id); return x ? `${x[0]} 打數 ${x[1]} 安打` : "還沒打擊"; }, pr = (p, x) => `<div class="row"><span class="n no">${p.no}</span><span class="g">${p.name} <small>${x}</small></span></div>`;
  sheet("你的陣容", `<div class="hd"><h2>場上投手</h2></div>${pr(c.p, `已投 ${c.n} 球，失 ${c.r} 分`)}<div class="hd"><h2>打線</h2><span class="sub">深色是${OFF() ? "現在打擊" : "下一局先打"}</span></div>${t.order.map((b, i) => `<div class="row"${i === t.at ? ' style="background:var(--night);color:#fff;border-radius:7px"' : ""}><span class="n no">${i + 1}</span><span class="g">${b.name} <small${i === t.at ? ' style="color:#b8c6cf"' : ""}>${POSN[t.pos[i]]}，${today(b)}</small></span></div>`).join("")}<div class="hd"><h2>牛棚</h2></div>${t.pen.map(p => pr(p, `球威 ${r5(50 + stuff(p) * 10)} 控球 ${r5(p.ctl)}，${rest(p)}`)).join("")}<div class="hd"><h2>板凳</h2></div>${t.bench.map(b => pr(b, `${POSN[b.pos]}，打擊 ${r5(b.con)} 長打 ${r5(b.pow)}`)).join("") || '<p class="sub">板凳用完了</p>'}`);
};
$("#how").onclick = () => sheet("怎麼玩", `<dl><dt>你在進攻（紅色）</dt><dd>你的球員打擊。目標是讓跑者繞完四個壘包回到本壘得分。三人出局就換防守。</dd><dt>你在防守（深藍色）</dt><dd>你的投手投球。目標是抓到三個出局數，不讓對手得分。</dd><dt>關鍵時刻</dt><dd>比賽自動進行，遇到會影響勝負的一球才停下來問你。</dd><dt>下指令</dt><dd>不是關鍵時刻也想自己決定時按這個，下一球就會停。一場 ${CALLS} 次。</dd></dl><h2>進攻戰術</h2><dl>${["hit", "bunt", "squeeze", "hitrun"].map(k => `<dt>${NAME[k][0]}</dt><dd>${NAME[k][1]}。</dd>`).join("")}<dt>盜壘</dt><dd>跑者趁投手投球時衝向下一個壘包。失敗就出局。</dd><dt>代打</dt><dd>換板凳球員上來打。被換下的人不能再上場。</dd></dl><h2>防守戰術</h2><dl><dt>換投手</dt><dd>換上牛棚的投手。被換下的人不能再投，用過的人下一場會比較累。</dd><dt>${NAME.in[0]}</dt><dd>${NAME.in[1]}。</dd><dt>故意保送</dt><dd>直接讓強打者上一壘，改對付下一棒。</dd></dl><h2>數字怎麼看</h2><dl><dt>能力 20 到 80</dt><dd>50 是一軍平均，60 以上算強，40 以下算弱。</dd><dt>球威、控球</dt><dd>球威高，打者不容易打好。控球高，不容易保送。</dd><dt>雙殺</dt><dd>一球抓到兩個出局。進攻時要避免，防守時求之不得。</dd></dl><h2>聲音來源</h2><p class="sub">錄音來自 Freesound：CGEffex、designerschoice、AshFox、edbles、InspectorJ、SocializedArtist45、MAJ061785、kklab5050（CC BY 授權，經過剪輯混音），以及 martinimeniscus、keus92、Douglas711、fauxpress（CC0）。</p>`, g && !g.over ? "繼續比賽" : "知道了");

// 總教練會怎麼選(時間到就用這個)
function lean(cs, off) {
  if (off) { const h = pinchTo(g); if (h) return Math.max(0, cs.findIndex(c => c[0] === "pinch")); const k = offense(g, rng(g.t[g.half].at * 71 + g.inn * 13)); return Math.max(0, cs.findIndex(c => c[0] === k)); }
  const p = pullTo(g); if (p) { let i = cs.findIndex(c => c[1] === p); if (i < 0) { cs.push(["change", p]); i = cs.length - 1; } return i; } const d = defense(g); return Math.max(0, cs.findIndex(c => c[0] === (d || "pitch")));
}
function ask(cs, off, why, free) {
  const T = lean(cs, off), b = batter(g), D = g.t[1 - g.half], c = D.cur, est = cs.map((o, i) => estimate(g, meNo, o, 320, 7 + wps.length * 31)), l = lev(g), dpx = g.out < 2 && !!(g.b[0] || g.b[1]), on = g.b.map((x, i) => x ? NUM[i] : "").filter(Boolean).join("、");
  const nx = g.t[g.half].order[(g.t[g.half].at + 1) % 9], who = g.b.map((x, i) => x ? NUM[i] + "壘" : "").filter(Boolean).join("、");
  const say = (o, i) => {
    let [m, t] = NAME[o[0]]; if (o[0] === "steal") t = `跑者趁投球時衝向下一個壘包。成功率約 ${Math.round(stealP(g) * 20) * 5}%，失敗就出局`;
    if (o[0] === "pinch") { m = "代打 " + o[1].name; const q = batQ(o[1], c.p) - batQ(b, c.p); t = `換下${b.name}。打擊 ${r5(o[1].con)} 長打 ${r5(o[1].pow)}，${q > .3 ? "比他強" : q < -.3 ? "比他弱" : "跟他差不多"}`; }
    if (o[0] === "change") { m = "換投手 " + o[1].name; t = `${o[1].thr === "R" ? "右投" : "左投"}，球威 ${r5(50 + stuff(o[1]) * 10)} 控球 ${r5(o[1].ctl)}，${rest(o[1])}`; }
    if (o[0] === "pitch") t = `${c.p.name}，球威 ${r5(50 + stuff(c.p) * 10)} 控球 ${r5(c.p.ctl)}，已投 ${c.n} 球${tired(c, D.start) > .2 ? "，開始沒力了" : ""}`;
    if (o[0] === "walk") t = `讓${b.name}直接上一壘，改對付下一棒${nx.name}（打擊 ${r5(nx.con)} 長打 ${r5(nx.pow)}）`;
    return `<button type="button" class="opt${dpx ? "" : " o1"}" data-i="${i}"><span><b>${m}</b>${i === T ? "<em>總教練建議</em>" : ""}<small>${t}</small></span><span class="n">${pct(est[i].run)}</span>${dpx ? `<span class="n">${pct(est[i].dp)}</span>` : ""}</button>`;
  };
  const d = g.t[meNo].run - g.t[1 - meNo].run, sc = d > 0 ? `領先 ${d} 分` : d ? `落後 ${-d} 分` : "平手";
  asking = true; sync(); park.className = "low";
  app.innerHTML = `<h2>${why || (off ? (g.b[1] || g.b[2] ? "得分機會！要怎麼打？" : "輪到你進攻，要怎麼打？") : g.b[1] || g.b[2] ? "失分危機！要怎麼守？" : "守住這一球，要怎麼守？")}</h2><p class="sub">${sc}，${who ? who + "有跑者" : "壘上沒有跑者"}，${["還沒有人", "一人", "兩人"][g.out]}出局。${off ? "你的" : "對手"}打者${b.name}：打擊 ${r5(b.con)}、長打 ${r5(b.pow)}、跑壘 ${r5(b.spd)}。</p>${free ? "" : '<div class="clock"><div class="time"><i></i></div><button type="button" id="hold">停住時間</button></div>'}<div class="opt h${dpx ? "" : " o1"}"><span></span><span>${off ? "你得分<i>越高越好</i>" : "對手得分<i>越低越好</i>"}</span>${dpx ? `<span>雙殺<i>${off ? "越低越好" : "越高越好"}</i></span>` : ""}</div>${cs.map(say).join("")}<p class="sub" style="margin-top:8px">百分比是教練團估計的機率，算到這半局結束。${free ? "" : LIMIT + " 秒沒選，就照總教練的建議。"}</p>`; app.scrollTop = 0; board(); snd.play("key"); snd.theme(off ? "rally" : "tense"); requestAnimationFrame(() => { F.size(); F.close(); });
  return new Promise(ok => { let left = LIMIT, froze = free, last = performance.now(), done = false; const tm = app.querySelector(".time i"), end = i => { if (done) return; done = true; clearInterval(iv); app.onclick = null; asking = false; ask4 = null; app.querySelector(`[data-i="${i}"]`)?.classList.add("on"); ok({ i, est, coach: T, late: left <= 0 }); }, iv = setInterval(() => { const n = performance.now(); if (!document.hidden && !paused && !froze) left -= Math.min(.5, (n - last) / 1000); last = n; if (tm) tm.style.transform = `scaleX(${Math.max(0, left / LIMIT)})`; if (left <= 0) end(T); }, 100); app.onclick = e => { if (e.target.id === "hold") { froze = !froze; e.target.textContent = froze ? "繼續計時" : "停住時間"; return; } const x = e.target.closest("button.opt"); if (x) end(+x.dataset.i); }; ask4 = end; });
}
// 把模擬結果整理成球場動畫要的資料
function moves(before, L, me) {
  const sc = L.sc || [], after = g.over && !L.end ? before.b.map(() => null) : L.end ? [null, null, null] : g.b, ev = L.ev, o = [], find = id => after.findIndex(x => x && x.b.id === id), forced = { BB: 1, IBB: 1, HBP: 1 };
  for (let i = 2; i >= 0; i--) { const r = before.b[i]; if (!r) continue; const id = r.b.id, spd = (r.b.spd - 50) / 10; let to; if (sc.includes(id)) to = 4; else if ((to = find(id) + 1) > 0) { if (to === i + 1) continue; } else { if (L.end && !L.dp && !L.home && !L.cs && ev !== "SQX") { if (["GO", "SH", "1B", "2B", "3B"].includes(ev)) o.push({ from: i + 1, to: Math.min(4, i + 2), spd }); continue; } if (L.end && L.dp && i > 0 && before.b[0]) continue; if (forced[ev]) continue; to = Math.min(4, i + 2); o.push({ from: i + 1, to, spd, out: 1, steal: L.cs || ev === "SQX" }); continue; } o.push({ from: i + 1, to, spd, steal: L.sb && to === i + 2 && ["K", "FO", "LO", "PO"].includes(ev) }); }
  if (!["CS", "WP", "SQX"].includes(ev)) { const spd = (me.spd - 50) / 10; if (ev === "HR") o.push({ from: 0, to: 4, spd }); else { const at = find(me.id) + 1; if (at > 0) o.push({ from: 0, to: at, spd }); else if (["GO", "SH", "E"].includes(ev)) o.push({ from: 0, to: 1, spd, out: ev !== "E" }); else if (sc.includes(me.id)) o.push({ from: 0, to: 4, spd }); else if (["1B", "2B", "3B", "BB", "HBP"].includes(ev)) o.push({ from: 0, to: { "2B": 2, "3B": 3 }[ev] || 1, spd }); } }
  return o;
}
function tell(L, b) {
  const d = L.to ? DIR[L.to] : "", n = L.runs, w = L.dp && L.ev === "GO" ? d + "方向滾地球，雙殺" : L.dp && L.ev === "K" ? "三振，跑者也被抓到，雙殺" : L.dp ? EV[L.ev] + "，雙殺" : L.home ? "滾地球，本壘觸殺" : L.sf ? "高飛犧牲打" : (["1B", "2B", "3B", "GO", "FO"].includes(L.ev) && d ? d + "方向" : "") + EV[L.ev];
  return (L.sb ? "盜壘成功。" : L.cs && L.ev !== "K" && L.ev !== "CS" ? "盜壘失敗。" : "") + b.name + " " + w + (n ? `，得 ${n} 分` : "");
}
const BAD = { "1B": "被打安打", "2B": "被打二壘安打", "3B": "被打三壘安打", HR: "被打全壘打", BB: "投出保送", HBP: "投出觸身球", E: "我方失誤", K: "三振對手！", GO: "抓到出局！", FO: "接殺！", LO: "接殺！", PO: "接殺！", CS: "抓到盜壘！", WP: "我方暴投", SH: "對手短打成功", SQX: "擋下強迫取分！" }, OWN = { K: "被三振", GO: "打者出局", FO: "被接殺", LO: "被接殺", PO: "被接殺", E: "對手失誤！", CS: "盜壘失敗", SQX: "強迫取分失敗", WP: "對手暴投！" };
const BIG = (L, off) => L.runs && !off ? `失 ${L.runs} 分` : L.dp ? (off ? "被雙殺" : "雙殺！") : L.home ? (off ? "本壘前出局" : "本壘觸殺！") : (off && L.runs && !["1B", "2B", "3B", "HR"].includes(L.ev) && !L.sf && L.ev !== "SH") ? `得 ${L.runs} 分！` : (off ? OWN : BAD)[L.ev] || ( L.dp ? "雙殺！" : L.ev === "HR" ? (L.runs === 4 ? "滿貫全壘打！" : "全壘打！") : L.home ? "本壘觸殺！" : L.sf ? "高飛犧牲打" : L.ev === "SH" && L.runs ? "強迫取分成功！" : L.ev === "1B" && L.runs ? "適時安打！" : { "1B": "安打！", "2B": "二壘安打！", "3B": "三壘安打！", BB: "保送", IBB: "故意保送", HBP: "觸身球", K: "三振！", GO: "出局", FO: "接殺", LO: "接殺！", PO: "接殺", E: "失誤！", SH: "短打成功", SQX: "強迫取分失敗！", CS: "盜壘失敗！", WP: "暴投！" }[L.ev]);

async function match() {
  const me = teams[0], op = foe(), seed = Math.floor(Math.random() * 1e9), side = t => ({ name: t.name, lineup: t.lineup, bench: t.bench, sp: sp(t), pen: t.pen, plan: t === me ? night.plan : {} }); meNo = atHome() ? 1 : 0; for (const p of op.pen) p.load = 0;
  g = newGame(side(meNo ? op : me), side(meNo ? me : op), seed); R = rng(seed); g.t.forEach(t => t.cur.st = true); wps = [.5]; decs = []; log = []; kn = 0; hold = -1; skipTo = false; quit = call = asking = false; calls = 0; stat = new Map(); $("#top").innerHTML = ""; const mine = () => meNo ? winP(g) : 1 - winP(g); wps = [mine()]; let half = -1;
  F.rest();
  sync();
  while (!g.over) {
    if (quit) return leave();
    const h = g.half, off = h === meNo, now = g.inn * 2 + h; if (now !== half) { half = now; board(); scene(); if (!skipTo) { F.say(off ? "換你進攻" : "換你防守", off ? "#ffd766" : "#fff"); auto(); await wait(1000 / Math.min(speed, 1.6)); F.rest(); } }
    const tiredSp = !off && hold !== now && g.t[meNo].start && pullTo(g), key = keyMoment(g, kn), own = call && !key && !tiredSp, snap = key || tiredSp || own ? clone(g) : null; let pickd = null, d = null;
    scene(); board(); sync();
    if (snap) { if (own) calls++; else kn++; call = false; if (!off) hold = now; const cs = choices(g, meNo); d = await ask(cs, off, own ? (off ? "你喊了暫停，要怎麼打？" : "你喊了暫停，要怎麼守？") : tiredSp && !key ? "先發投手快沒力了，要換人嗎？" : "", own); if (quit) return leave(); sync(); pickd = cs[d.i]; park.className = ""; await wait(180); }
    else if (!off && hold === now && tired(g.t[meNo].cur, g.t[meNo].start) < .95) pickd = ["pitch"];
    const before = clone(g), pi = g.t[1 - h].cur, b0 = batter(g), pw = wps[wps.length - 1], L = act(g, R, off ? pickd : null, off ? null : pickd), b = L.b, W = mine(); g.t[1 - h].cur.st ??= g.t[1 - h].start;
    if (L.p !== pi.p) { log.push([before.inn + (h ? "下" : "上"), `${off ? "對手" : "你"}換投手：${L.p.name}`, false, off]); } if (b !== b0) log.push([before.inn + (h ? "下" : "上"), `${off ? "你" : "對手"}換代打：${b.name}`, false, off]);
    const quick = !snap, mv = moves(before, L, b), text = tell(L, b), hot = L.runs > 0, a = { ev: L.ev, ty: L.ty, to: L.to, dp: L.dp, home: L.home, sf: L.sf, runs: L.runs, moves: mv, text: BIG(L, off), good: (off ? 1 : -1) * (L.runs || ["1B", "2B", "3B", "HR", "BB", "IBB", "HBP", "E", "WP"].includes(L.ev) || L.sb ? 1 : ["SH"].includes(L.ev) ? 0 : -1), steal: L.sb || L.cs, bunt: L.off === "bunt" || L.off === "squeeze", rnd: rng(wps.length * 7919 + g.seed)(), force: L.ev === "GO" && !L.dp && mv.some(m => m.from === 1 && m.out) };
    if (!skipTo || snap) {
      { const g0 = g; g = before; const p1 = g.t[1 - h]; if (L.p !== pi.p) p1.cur = { ...g0.t[1 - h].used.at(-1) }; if (b !== b0) g.t[h].order[g.t[h].at] = b; scene({ in: L.def === "in" }); board(); if (quick) auto(); else auto(); g = g0; }
      F.size(); if (snap) { const opp = off ? { in: "內野趨前", walk: "故意保送" }[L.def] || (L.p !== pi.p ? "換投手" : "正常投") : { bunt: "短打", squeeze: "強迫取分", steal: "盜壘", hitrun: "打帶跑" }[L.off] || (b !== b0 ? "代打" : "正常打擊"); const mineT = pickd[0] === "change" || pickd[0] === "pinch" ? (pickd[0] === "change" ? "換投 " : "代打 ") + pickd[1].name : NAME[pickd[0]][0]; $("#top").innerHTML = `<p><b>你${off ? "進攻" : "防守"}：${mineT}</b></p><p>對手${off ? "防守" : "進攻"}：${opp}</p>`; await wait(still ? 300 : 900); }
      const out = ["GO", "FO", "LO", "PO", "K"].includes(L.ev) && !L.runs && !L.dp;
      if (!still || snap) await F.play(a, () => paused ? 0 : snap ? 1.3 : speed * (out ? 4.2 : 2.6), quick, () => { $("#top").innerHTML = ""; const vol = Math.min(1, 1.15 - speed * .15); if (!["K", "BB", "IBB", "CS", "WP", "SQX", "HBP"].includes(L.ev)) { if (a.bunt || L.ev === "SH") snd.tap(.5); else if (L.ev === "PO" || L.ty === 0 && L.ev !== "1B") snd.bat(.55 * vol); else snd.bat(L.ev === "HR" ? 1 : .8 * vol); } if (L.ty === 2 && (snap || L.ev === "HR")) snd.crowd("rise", L.ev === "HR" ? 1 : .7); }, () => { if (!snap && !hot && speed > 1) return; const big = snap || L.ev === "HR" || L.runs; if (a.good > 0) { if (off && L.runs) { snd.play("score"); snd.crowd("cheer"); } else snd.crowd(big && !off ? "cheer" : "clap", big ? .75 : .5); } else if (a.good < 0 && big) { snd.crowd("groan", L.runs ? 1 : .7); if (L.runs) snd.play("bad"); } }, k => snd[k](k === "mitt" ? .9 : .7));
      else await wait(260 / speed);
      F.draw(9); if (snap) snd.theme(null);
    }
    log.push([before.inn + (h ? "下" : "上"), text, hot, off]); wps.push(W); if (!["CS", "WP", "SQX"].includes(L.ev)) { const x = stat.get(b.id) || [0, 0]; if (!["BB", "IBB", "HBP", "SH"].includes(L.ev) && !L.sf) x[0]++; if (["1B", "2B", "3B", "HR"].includes(L.ev)) x[1]++; stat.set(b.id, x); } $("#top").innerHTML = "";
    if (d) decs.push({ snap, off, pick: pickd, i: d.i, coach: d.coach, late: d.late, est: d.est, before: pw, after: W, text, at: before.inn, half: h, w: wps.length - 1 });
    board(); if (!g.over && g.half === h) scene(); if (!skipTo || snap) { auto(); await wait(snap ? 900 : (hot ? 520 : 130) / speed); F.rest(); }
  }
  sync(); const d = g.t[meNo].run - g.t[1 - meNo].run; board(); F.say(d > 0 ? "勝利！" : d ? "敗戰" : "和局"); snd.theme(null); snd.play(d > 0 ? "win" : "bad"); snd.crowd(d > 0 ? "cheer" : "groan"); auto(); await wait(1500); $("#side").hidden = true; report(d);
}

const leave = () => { g = null; asking = false; ask4 = null; sync(); $("#side").hidden = true; snd.match(false); tonight(night); pregame(); };

// ---------- 賽後 ----------
async function report(d) {
  for (const p of teams[0].pen) p.load = (p.load || 0); g.t[meNo].used.forEach((c, i) => { if (i || !teams[0].rot.includes(c.p)) c.p.load += c.n; }); const last = night.game >= 2;
  night.res.push(d); night.game++; night.load = Object.fromEntries(teams[0].pen.map(p => [p.no, p.load * .55])); const nextLoad = night.load, over = night; save();
  const T = g.t, n = Math.max(9, g.inn), cell = (i, k) => T[i] && (g.line[i][k] ?? (k < g.inn ? (i && k === g.inn - 1 && !g.line[1].length ? "" : i && g.line[1][k] === undefined ? "X" : 0) : "")), name = o => o[0] === "change" ? "換投 " + o[1].name : o[0] === "pinch" ? "代打 " + o[1].name : NAME[o[0]][0];
  $("#score").hidden = true; $("#top").innerHTML = `<h1>${d > 0 ? "贏球" : d ? "輸球" : "平手"}，${T[meNo].run} 比 ${T[1 - meNo].run}</h1><p>對${T[1 - meNo].name}</p>`; park.className = "low"; F.rest(); requestAnimationFrame(F.size);
  app.innerHTML = `<div class="line"><table><thead><tr><th></th>${Array.from({ length: n }, (_, k) => `<th class="n">${k + 1}</th>`).join("")}<th>分</th><th>安</th></tr></thead><tbody>${[0, 1].map(i => `<tr><td>${sideName(i)}</td>${Array.from({ length: n }, (_, k) => `<td class="n">${cell(i, k)}</td>`).join("")}<td class="n t">${T[i].run}</td><td class="n">${T[i].hit}</td></tr>`).join("")}</tbody></table></div>
  <div class="wp">${chart(340, 60, decs.map(x => x.w))}</div><p class="sub">獲勝機率的變化，紅點是你做決定的地方。</p><div id="sum"><p class="load" style="margin:22px 0">正在分析你的決定…</p></div><div class="foot"><button class="big" type="button" id="nx">${last ? "看今晚總結" : "下一場"}</button></div>`; app.scrollTop = 0;
  let dead = false; $("#nx").onclick = () => { dead = true; g = null; sync(); snd.match(false); last ? summary() : (tonight(over), pregame()); };
  let dq = 0, luck = 0; const rows = [];
  for (const x of decs) { await wait(20); if (dead) return; const cs = choices(x.snap, meNo); if (!cs.some(c => c[0] === x.pick[0] && c[1] === x.pick[1])) cs.push(x.pick); const ev = cs.map(c => estimate(x.snap, meNo, c, 900, 4242 + x.w).win), mi = cs.findIndex(c => c[0] === x.pick[0] && c[1] === x.pick[1]), bi = ev.indexOf(Math.max(...ev)), avg = estimate(x.snap, meNo, null, 900, 4242 + x.w).win; x.loss = ev[bi] - ev[mi]; x.best = cs[bi]; x.val = ev[mi] - avg; x.luck = x.after - ev[mi]; dq += x.val; luck += x.luck; }
  if (dead) return; const sg = v => (v >= 0 ? "+" : "−") + Math.abs(v * 100).toFixed(1) + "%", top = decs.slice().sort((a, b) => Math.abs(b.after - b.before) - Math.abs(a.after - a.before))[0];
  for (const x of decs) { const [w, c] = x.loss < .006 ? ["好決定", "good"] : x.loss < .02 ? ["可以接受", ""] : ["有更好的選擇", "poor"]; rows.push(`<div class="dec"><b>${inn(x.at)}${x.half ? "下" : "上"} ${name(x.pick)}</b>${x === top ? ' <span class="sub">影響最大的一球</span>' : ""}<p>${x.text}${x.late ? "（時間到，總教練決定）" : ""}</p><div class="q"><span>決定：<span class="${c}">${w}</span></span><span>結果：<span class="${x.luck > .03 ? "good" : x.luck < -.03 ? "poor" : ""}">${x.luck > .03 ? "運氣好" : x.luck < -.03 ? "運氣差" : "普通"}</span></span></div>${x.loss >= .02 ? `<p>教練團重算後認為「${name(x.best)}」勝率多 ${(x.loss * 100).toFixed(1)}%。</p>` : ""}</div>`); }
  $("#sum").innerHTML = decs.length ? `<div class="two"><div><small>你的決定</small><span class="n">${sg(dq)}</span><small>跟全交給總教練比的勝率</small></div><div><small>運氣</small><span class="n">${sg(luck)}</span><small>選完之後，結果比預期好或壞</small></div></div><h2>每個關鍵時刻</h2>${rows.join("")}` : `<p class="sub" style="margin:14px 0">這場比分差距大，沒有出現關鍵時刻。</p>`;
  const u = g.t[meNo].used; $("#sum").insertAdjacentHTML("beforeend", `<div class="hd"><h2>投手</h2></div>${u.map(c => `<div class="row"><span class="n no">${c.p.no}</span><span class="g">${c.p.name} <small>${Math.floor(c.out / 3)}${c.out % 3 ? " " + c.out % 3 + "/3" : ""} 局，失 ${c.r} 分，${c.k} 三振</small></span><span class="n">${c.n} 球</span></div>`).join("")}`);
}
function summary() {
  const w = night.res.filter(x => x > 0).length, l = night.res.filter(x => x < 0).length; $("#score").hidden = true; park.className = ""; F.rest(); requestAnimationFrame(F.size); $("#top").innerHTML = `<h1>今晚 ${w} 勝 ${l} 敗${night.res.length - w - l ? " " + (night.res.length - w - l) + " 和" : ""}</h1>`;
  app.innerHTML = `${night.res.map((d, i) => `<div class="row"><span class="g">第${NUM[i]}場 對${CLUBS[1 + i].name}</span><b>${d > 0 ? "贏 " + d + " 分" : d ? "輸 " + -d + " 分" : "平手"}</b></div>`).join("")}<p class="sub" style="margin-top:14px">再打會換一批新的球員和對手。</p><div class="foot"><button class="big" type="button" id="nx">再打三場</button></div>`;
  $("#nx").onclick = () => { tonight(null); save(); pregame(); };
}

// ---------- 開始 ----------
const sndLab = () => { const o = snd.get().off || !snd.get("all"); $("#snd").textContent = o ? "靜音中" : "聲音"; $("#snd").setAttribute("aria-pressed", !o); };
$("#snd").onclick = () => {
  snd.start(); const row = ([k, n, d]) => `<div class="vol${/^(all|g\d)$/.test(k) ? " main" : ""}"><div><label for="v-${k}">${n}</label><small>${d}</small></div><input type="range" id="v-${k}" data-k="${k}" min="0" max="100" step="5"><output></output>${k === "all" ? "" : `<button type="button" data-t="${k}" aria-label="試聽${n}">試聽</button>`}</div>`;
  sheet("聲音設定", `<div class="seg" role="group" aria-label="快速設定">${Object.keys(snd.PRESETS).map(n => `<button type="button" data-p="${n}">${n}</button>`).join("")}<button type="button" data-p="" id="mute">靜音</button></div>${row(["all", "總音量", "全部一起調"])}${snd.GROUPS.map(([t, k, r]) => `<h2>${t}</h2>${row([k, t + "總音量", "這一類一起調"])}${r.map(x => row(x) + (x[0] === "mitt" ? `<div class="pick"><span>接球音色</span><div class="seg" role="group" aria-label="接球音色">${snd.CATCH.map(([c, n]) => `<button type="button" data-c="${c}">${n}</button>`).join("")}</div></div>` : "")).join("")}`).join("")}`, g && !g.over ? "繼續比賽" : "完成");
  const box = $("#ob"), show = () => { const v = snd.get(); box.querySelectorAll(".vol").forEach(e => { const i = e.querySelector("input"), x = v[i.dataset.k]; i.value = x; i.style.setProperty("--v", x + "%"); e.querySelector("output").textContent = x ? x : "關"; }); box.querySelectorAll("[data-p]").forEach(b => b.setAttribute("aria-pressed", b.id ? v.off : !v.off && Object.entries(snd.PRESETS[b.dataset.p]).every(([k, x]) => v[k] === x))); box.querySelectorAll("[data-c]").forEach(b => b.setAttribute("aria-pressed", v.style === b.dataset.c)); sndLab(); };
  box.oninput = e => { const k = e.target.dataset.k; if (k && e.target.type === "range") { snd.put(k, +e.target.value); show(); } };
  box.onchange = e => { const k = e.target.dataset.k; if (k && e.target.type === "range") snd.test(k); };
  box.onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.c) { snd.catchStyle(b.dataset.c); show(); snd.test("mitt"); } else if (b.dataset.t) snd.test(b.dataset.t); else if (b.id === "mute") { snd.mute(!snd.get().off); show(); } else if (b.dataset.p) { snd.preset(b.dataset.p); show(); } }; show();
};
sndLab();
const img = new Image(); img.onload = () => { F = field($("#cv"), img); const o = load(); tonight(o && o.seed && o.game < 3 ? o : null); F.size(); new ResizeObserver(() => F.size()).observe(park); pregame(); window.__try = { get g() { return g; }, pick: i => ask4?.(i), F }; }; img.onerror = () => { app.innerHTML = '<p class="load">球場圖片沒有載入成功，請重新整理。</p>'; }; img.src = "park.webp";
document.fonts?.load?.("600 20px Num").catch(() => {});
