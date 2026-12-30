// 一場比賽的流程和畫面。app.js 把要打的比賽交給 playGame()
import { newGame, rng, clone, batter, bases, stealP, tired, cap, stuff, clash, runTo, runFor } from "./sim.js";
import { auto as pa, act, choices, estimate, keyMoment, pullTo, pinchTo, offense, defense, penQ, batQ, weights, lead, peek, habit } from "./coach.js";
import { winP, lev } from "./win.js";
import { box, tally } from "./club.js";
import { POSN } from "./names.js";
import { field } from "./field.js";
import { ic, shirt, minis } from "./art.js";
import * as snd from "./sound.js";

const $ = s => document.querySelector(s), app = $("#panel"), park = $("#park"), nap = ms => new Promise(r => setTimeout(r, ms)), pct = x => Math.round(x * 100) + "%", NUM = "一二三四五六七八九十".split(""), LIMIT = 20;
const inn = n => (n > 10 ? "十" + NUM[n - 11] : NUM[n - 1]) + "局", r5 = x => Math.round(x / 5) * 5;
const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
let V, bx, F, speed = 1, skipTo = false, paused = false, quit = false, call = false, calls = 0, asking = false, stat = new Map();
const CALLS = 3, wait = async ms => { await nap(ms); while (paused) await nap(80); };

const chUp = (p, k) => p.ch ? k === "con" ? p.ch : k === "pow" ? Math.round(p.ch / 2) : 0 : 0, sv = (p, k) => V?.see ? V.see(p, k) + chUp(p, k) : r5(p[k]);   // 畫面上的能力是球探看到的數字
export const rest = p => { const l = p.load || 0; return l >= 28 + (p.sta - 50) * .9 ? "今天不能投" : l > 9 ? "有點累" : "體力好"; };
const kit = (club, home) => home ? { top: club.home, pant: club.pant || club.home, cap: club.cap, hi: "#ffffff" } : { top: "#8f9498", pant: "#a3a7a9", cap: club.cap, hi: "#c3c7c9" };

// ---------- 比賽 ----------
const EV = { "1B": "安打", "2B": "二壘安打", "3B": "三壘安打", HR: "全壘打", BB: "四壞球保送", IBB: "故意保送", HBP: "觸身球", K: "三振", GO: "滾地球出局", FO: "高飛球出局", LO: "平飛球接殺", PO: "內野高飛出局", E: "靠守備失誤上壘", SH: "犧牲短打", SQX: "強迫取分失敗", CS: "盜壘失敗", WP: "暴投" };
const DIR = ["", "投手", "捕手", "一壘", "二壘", "三壘", "游擊", "左外野", "中外野", "右外野"];
const NAME = {
  hit: ["正常打擊", "讓打者自己挑球打"], bunt: ["短打", "跑者前進一壘，打者通常出局"], squeeze: ["強迫取分", "點球搶一分，沒點到跑者就出局"], swing: ["全力揮擊", "長打多，三振也多"], take: ["等好球", "保送多，怕投手搶好球"], push: ["推打", "少三振，專打往前站的內野"], run: ["代跑", ""], steal: ["盜壘", ""], hitrun: ["打帶跑", "跑者先跑，少雙殺。揮空就容易被抓"], pinch: ["代打", ""],
  pitch: ["正常投", "跟平常一樣"], hard: ["搶好球", "少保送，怕全力揮擊"], edge: ["閃邊角", "不容易被打好，保送多"], dp: ["雙殺守備", "雙殺多，但空隙大"], deep: ["外野深守", "防長打，短安打多"], out: ["防盜壘", "專抓跑者，容易保送"], in: ["內野往前站", "擋得分、防短打，球較容易穿過"], walk: ["故意保送", ""], change: ["換投手", ""] };
// 對手動向:站位看得到,想法用猜的
const HINT = { hit: "看不出特別動作", swing: "打者握緊球棒，想大棒一揮", take: "打者很有耐心，在等球", push: "打者握短了球棒", steal: "跑者離壘包很遠", hitrun: "跑者重心往前，好像要跑", bunt: "打者站得很前面，像要短打", squeeze: "三壘跑者蠢蠢欲動", pitch: "看不出特別動作", hard: "捕手蹲在正中間", edge: "捕手一直往外角移", in: "內野往前站了", dp: "二壘手和游擊手靠近壘包", deep: "外野退得很深", out: "捕手一直盯著跑者", walk: "捕手站起來，準備保送" };
const ICO = { hit: "bat", swing: "swing", take: "eye", push: "push", bunt: "bunt", squeeze: "home", steal: "dash", hitrun: "key", pinch: "swap", run: "dash", pitch: "ball", hard: "aim", edge: "edge", in: "in4", dp: "dp", deep: "deep", out: "shield", walk: "walk", change: "swap" };
let g, R, meNo, wps, decs, log, kn, hold, ask4;
const sideName = i => g.t[i].name.slice(0, 2), OFF = () => g.half === meNo;
const bar = $("#bar"), over = $("#over"), sync = () => { bar.hidden = !g || g.over; bar.className = asking ? "ask" : ""; $("#b-call").textContent = call ? "等這球打完" : `下指令 剩${CALLS - calls}`; $("#b-call").disabled = asking || call || calls >= CALLS; $("#spd").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x.dataset.v === "k" ? skipTo : !skipTo && speed === +x.dataset.v)); };
function sideBar() { const s = $("#side"), o = OFF(); s.hidden = false; s.className = o ? "atk" : ""; s.innerHTML = o ? `<b>你在進攻</b><span>${batter(g).name} 打擊，目標是得分</span>` : `<b>你在防守</b><span>${g.t[1 - g.half].cur.p.name} 投球，別讓對手得分</span>`; }
function board() {
  const d = (i, x, y) => `<rect x="${x}" y="${y}" width="9" height="9" transform="rotate(45 ${x + 4.5} ${y + 4.5})" fill="${g.b[i] ? "#e8b23e" : "none"}" stroke="#fff" stroke-width="1.3"/>`, r = i => `<div class="r${i === meNo ? " me" : ""}"><i>${sideName(i)}${i === meNo ? "（你）" : ""}</i><span class="n">${g.t[i].run}</span></div>`;
  sideBar(); $("#score").hidden = false; $("#score").innerHTML = `<div>${r(0)}${r(1)}</div><div class="c">${inn(g.inn)}${g.half ? "下" : "上"}<svg width="44" height="24" viewBox="0 0 44 24" aria-label="${g.b.map((x, i) => x ? NUM[i] + "壘有人" : "").join("") || "壘上無人"}">${d(1, 17.5, 1)}${d(0, 27, 11)}${d(2, 8, 11)}</svg></div><div class="c">${["無", "一", "二"][g.out] || "三"}<br>出局</div>`;
}
function scene(extra) { const h = g.half, D = g.t[1 - h], T = V.club, O = V.foe, k = i => kit(i === meNo ? T : O, i === 1), b = batter(g), p = D.cur.p; F.setKit({ def: k(1 - h), off: k(h), bats: b.bats === "S" ? (p.thr === "R" ? "L" : "R") : b.bats, no: b.no, thr: p.thr, on: g.b.map(x => x && x.b), ...extra }); }
const stam = c => Math.max(0, Math.min(1, 1 - c.n / Math.max(10, cap(c, false) && cap(c, c.st) * 1.15)));
function chart(w, h, marks) { const n = Math.max(V?.all ? 8 : 60, wps.length - 1), x = i => i / n * w, y = v => h - v * h; return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="M0 ${h / 2}H${w}" stroke="#bccab9" vector-effect="non-scaling-stroke"/><path d="M${wps.map((v, i) => x(i).toFixed(1) + " " + y(v).toFixed(1)).join("L")}" fill="none" stroke="#14202b" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>${(marks || [wps.length - 1]).map(i => `<path d="M${x(i)} ${y(wps[i])}h.01" stroke="#a94425" stroke-width="8" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`).join("")}</svg>`; }
function auto() {
  const b = batter(g), c = g.t[1 - g.half].cur, s = stam(c), w = wps[wps.length - 1];
  app.innerHTML = `<div class="duel"><div><small>${OFF() ? "你的打者" : "對手打者"}，第${NUM[g.t[g.half].at]}棒</small><b>${b.name}</b><small>打擊 ${sv(b, "con")} 長打 ${sv(b, "pow")}</small></div><div><small>${OFF() ? "對手投手" : "你的投手"}，已投 ${c.n} 球</small><b>${c.p.name}</b><div class="bar${s < .3 ? " low" : ""}" role="img" aria-label="體力 ${pct(s)}"><i style="width:${s * 100}%"></i></div></div></div>
  <div class="wp"><div><small>你的獲勝機率</small><span class="n">${pct(w)}</span></div>${chart(300, 44)}</div>
  <ul class="log">${log.slice(-7).reverse().map(l => `<li class="${l[2] ? "hot" : ""}"><span class="n">${l[0]}</span><span class="tag${l[3] ? " atk" : ""}">${l[3] ? "攻" : "守"}</span><span>${l[1]}</span></li>`).join("")}</ul>`;
}
// ---------- 功能鍵 ----------
$("#spd").onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.v === "k") { skipTo = !skipTo; if (skipTo) F.stop?.(); } else { speed = +b.dataset.v; skipTo = false; } sync(); };
let from = null; const close = () => { over.hidden = true; paused = false; from?.focus?.(); };
function sheet(title, html, ok = "繼續比賽") { from = document.activeElement; paused = true; over.hidden = false; $("#ob").oninput = $("#ob").onchange = $("#ob").onclick = null; $("#ob").innerHTML = `<h2 id="ot">${title}</h2>${html}<button type="button" class="big" id="ok" style="margin-top:14px">${ok}</button>`; $("#ob").scrollTop = 0; $("#ok").onclick = close; $("#ok").focus({ preventScroll: true }); }
over.onclick = e => { if (e.target === over) close(); }; addEventListener("keydown", e => { if (e.key === "Escape" && !over.hidden) close(); });
$("#b-stop").onclick = () => { sheet("比賽暫停", `<p class="sub">${inn(g.inn)}${g.half ? "下" : "上"}，${sideName(0)} ${g.t[0].run} 比 ${g.t[1].run} ${sideName(1)}。你在${OFF() ? "進攻" : "防守"}。</p><button type="button" class="alt" id="again">剩下的交給總教練打完</button>`); let sure = false; $("#again").onclick = () => { if (!sure) { sure = true; $("#again").textContent = "再按一次確定交給總教練，結果會算"; return; } quit = true; close(); F.stop?.(); ask4?.(0); }; };
$("#b-call").onclick = () => { if (asking || call || calls >= CALLS) return; call = true; skipTo = false; sync(); };
const planRows = () => { const seg = (k, n, w, d) => `<div class="hd"><div><b>${n}</b><div class="sub">${d}</div></div><div class="seg" role="group" aria-label="${n}">${w.map((x, i) => `<button type="button" data-k="${k}" data-v="${i}" aria-pressed="${(V.plan[k] ?? 1) === i}">${x}</button>`).join("")}</div></div>`; return seg("bat", "打擊", ["耐心", "普通", "積極"], "進攻時") + seg("zone", "投球", ["閃邊角", "普通", "搶好球"], "防守時") + seg("bunt", "短打", ["少", "普通", "多"], "進攻時") + seg("steal", "盜壘", ["少", "普通", "多"], "進攻時") + seg("hook", "換掉先發", ["晚", "普通", "早"], "防守時"); };
const planOn = el => el.querySelectorAll(".seg button[data-k]").forEach(b => b.onclick = () => { V.plan[b.dataset.k] = +b.dataset.v; V.save?.(); b.parentNode.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); });
$("#b-plan").onclick = () => { sheet("比賽方針", `<p class="sub">沒停下來問你的時候，總教練照這個打。現在改，下一球開始生效。</p>${planRows()}`); planOn($("#ob")); };
$("#b-team").onclick = () => {
  const t = g.t[meNo], c = t.cur, today = b => { const x = stat.get(b.id); return x ? `${x[0]} 打數 ${x[1]} 安打` : "還沒打擊"; }, pr = (p, x) => `<div class="row"><span class="n no">${p.no}</span><span class="g">${p.name} <small>${x}</small></span></div>`;
  sheet("你的陣容", `<div class="hd"><h2>場上投手</h2></div>${pr(c.p, `已投 ${c.n} 球，失 ${c.r} 分`)}<div class="hd"><h2>打線</h2><span class="sub">深色是${OFF() ? "現在打擊" : "下一局先打"}</span></div>${t.order.map((b, i) => `<div class="row"${i === t.at ? ' style="background:var(--night);color:#fff;border-radius:7px"' : ""}><span class="n no">${i + 1}</span><span class="g">${b.name} <small${i === t.at ? ' style="color:#b8c6cf"' : ""}>${POSN[t.pos[i]]}，${today(b)}</small></span></div>`).join("")}<div class="hd"><h2>牛棚</h2></div>${t.pen.map(p => pr(p, `球威 ${r5(50 + stuff(p) * 10)} 控球 ${sv(p, "ctl")}，${rest(p)}`)).join("")}<div class="hd"><h2>板凳</h2></div>${t.bench.map(b => pr(b, `${POSN[b.pos]}，打擊 ${sv(b, "con")} 長打 ${sv(b, "pow")}`)).join("") || '<p class="sub">板凳用完了</p>'}`);
};
$("#how").onclick = () => sheet("怎麼玩", `<dl><dt>你在進攻（紅色）</dt><dd>你的球員打擊。目標是讓跑者繞完四個壘包回到本壘得分。三人出局就換防守。</dd><dt>你在防守（深藍色）</dt><dd>你的投手投球。目標是抓到三個出局數，不讓對手得分。</dd><dt>關鍵時刻</dt><dd>比賽自動進行，遇到會影響勝負的一球才停下來問你。</dd><dt>下指令</dt><dd>不是關鍵時刻也想自己決定時按這個，下一球就會停。一場 ${CALLS} 次。</dd></dl><h2>打法和投法互相剋制</h2><div class="rps">${["swing", "hard", "take", "edge"].map(k => `<span>${ic(ICO[k], 26)}<b>${NAME[k][0]}</b></span>`).join("<i>剋</i>")}</div><p class="sub">閃邊角又剋全力揮擊，繞一圈。推打剋往前站的內野，防盜壘剋盜壘和打帶跑。先看對手動向再決定，站位看得到一定準，其他是猜的。每一隊都有自己的習慣。</p><h2>進攻戰術</h2><dl>${["hit", "swing", "take", "push", "bunt", "squeeze", "hitrun"].map(k => `<dt>${NAME[k][0]}</dt><dd>${NAME[k][1]}。</dd>`).join("")}<dt>盜壘</dt><dd>跑者趁投手投球時衝向下一個壘包。失敗就出局。</dd><dt>代打</dt><dd>換板凳球員上來打。被換下的人不能再上場。</dd><dt>代跑</dt><dd>六局後，換腳程快的人站上壘包，換完還能再選打法。</dd></dl><h2>防守戰術</h2><dl>${["hard", "edge", "dp", "deep", "out"].map(k => `<dt>${NAME[k][0]}</dt><dd>${NAME[k][1]}。</dd>`).join("")}<dt>換投手</dt><dd>換上牛棚的投手。被換下的人不能再投，用過的人下一場會比較累。</dd><dt>${NAME.in[0]}</dt><dd>${NAME.in[1]}。</dd><dt>故意保送</dt><dd>直接讓強打者上一壘，改對付下一棒。</dd></dl><h2>數字怎麼看</h2><dl><dt>能力 20 到 80</dt><dd>50 是一軍平均，60 以上算強，40 以下算弱。</dd><dt>球威、控球</dt><dd>球威高，打者不容易打好。控球高，不容易保送。</dd><dt>雙殺</dt><dd>一球抓到兩個出局。進攻時要避免，防守時求之不得。</dd></dl><h2>聲音來源</h2><p class="sub">錄音來自 Freesound：CGEffex、designerschoice、AshFox、edbles、InspectorJ、SocializedArtist45、MAJ061785、kklab5050（CC BY 授權，經過剪輯混音），以及 martinimeniscus、keus92、Douglas711、fauxpress（CC0）。</p>`, g && !g.over ? "繼續比賽" : "知道了");

// 總教練會怎麼選(時間到就用這個)
function lean(cs, off) {
  if (off) { const h = pinchTo(g); if (h) return Math.max(0, cs.findIndex(c => c[0] === "pinch")); const k = offense(g, rng(g.t[g.half].at * 71 + g.inn * 13)); return Math.max(0, cs.findIndex(c => c[0] === (k === "hit" ? lead(weights(g, true)) : k))); }
  const p = pullTo(g); if (p) { let i = cs.findIndex(c => c[1] === p); if (i < 0) { cs.push(["change", p]); i = cs.length - 1; } return i; } const d = defense(g); return Math.max(0, cs.findIndex(c => c[0] === (d || lead(weights(g, false)))));
}
function ask(cs, off, why, free, see) {
  const T = lean(cs, off), b = batter(g), D = g.t[1 - g.half], c = D.cur, est = cs.map(o => estimate(g, meNo, o, 90 + (V.data || 0) * 120, 7 + wps.length * 31)), nx = g.t[g.half].order[(g.t[g.half].at + 1) % 9], q = b => `打擊 ${sv(b, "con")} 長打 ${sv(b, "pow")}`, hab = habit(g.t[1 - meNo].name)[off ? 1 : 0];
  const card = (o, i) => {
    let [k, x] = o, [m, t] = NAME[k]; const f = k === "pinch" || k === "change" || k === "run" ? 0 : clash(g, off ? k : see.k, off ? see.k : k) * (off ? 1 : -1);
    if (k === "steal") t = `成功率約 ${Math.round(stealP(g) * 20) * 5}%`; if (k === "in") { m = "往前站"; t = g.b[2] ? "擋得分，球較容易穿過" : "防短打，球較容易穿過"; } if (k === "walk") t = `改對付${nx.name}，${q(nx)}`;
    if (k === "pinch") { m = "代打 " + x.name; t = (x.tn ? `${x.tn}，` : "") + q(x); } if (k === "run") { m = "代跑 " + x.name; t = `跑壘 ${sv(x, "spd")}，換完再選打法`; }
    if (k === "change") { m = "換 " + x.name; t = `${x.tn ? `${x.tn}，` : ""}球威 ${r5(50 + stuff(x) * 10)} 控球 ${sv(x, "ctl")}，${rest(x)}`; }
    const v = est[i].run; return `<button type="button" class="opt" data-i="${i}">${i === T ? "<em>建議</em>" : ""}<span class="oh">${ic(ICO[k], 25)}<b>${m}</b></span><small>${t}</small><span class="ov"><span class="n">${pct(v)}</span><i class="ob${off ? " g" : ""}"><u style="width:${v * 100}%"></u></i>${f ? `<s class="${f > 0 ? "up" : ""}">${f > 0 ? "剋對手" : "被剋"}</s>` : ""}</span></button>`;
  };
  const d = g.t[meNo].run - g.t[1 - meNo].run, sc = d > 0 ? `領先 ${d} 分` : d ? `落後 ${-d} 分` : "平手", tr = tired(c, D.start), way = k => (off ? ["hit", "swing", "take", "push"] : ["pitch", "hard", "edge"]).includes(k), man = k => ["pinch", "run", "change"].includes(k), of = k => way(k) ? 0 : man(k) ? 2 : 1, tabs = [off ? "打法" : "投法", off ? "跑壘" : "站位", "換人"].map((n, i) => [n, cs.map((o, j) => of(o[0]) === i ? card(o, j) : "").filter(Boolean)]);
  let at = of(cs[T][0]); const ops = () => { const L = tabs[at][1]; $("#ops").className = "ops" + (L.length === 3 ? " o3" : ""); $("#ops").innerHTML = L.join(""); app.querySelectorAll(".otab button").forEach((x, i) => x.setAttribute("aria-pressed", i === at)); }, show = i => { at = i; ops(); };
  asking = true; sync(); park.className = "low";
  app.innerHTML = `<h2>${why || (off ? (g.b[1] || g.b[2] ? "得分機會！要怎麼打？" : "輪到你進攻，要怎麼打？") : g.b[1] || g.b[2] ? "失分危機！要怎麼守？" : "守住這一球，要怎麼守？")}</h2><div class="bt">${shirt(b.no, (off ? V.club : V.foe).cap, "#eceae2", 44)}<div><b>${b.name}${b.tn ? `<em class="tn">${b.tn}</em>` : ""}${b.ch ? `<em class="tn">應援 +${b.ch}</em>` : ""}</b><small>${off ? "你的" : "對手"}打者，${sc}</small><small>${off ? "對" : "你的"}投手 ${c.p.name}，${tr > .5 ? "沒力了" : tr > .2 ? "開始累了" : "體力夠"}</small></div><div class="btk">${minis([sv(b, "con"), sv(b, "pow"), sv(b, "spd")])}<small>打擊 長打 跑壘</small></div></div>${free ? "" : '<div class="clock"><div class="time"><i></i></div><button type="button" id="hold">停住時間</button></div>'}
  <div class="peek${see.sure ? " sure" : ""}">${ic("eye", 26)}<div><b>${HINT[see.k]}</b><small>${see.sure ? "看得很清楚" : `猜的，約 ${Math.round(see.acc * 20) * 5}% 準`}。這隊愛用${NAME[hab][0]}</small></div></div>
  ${V.cheer && off && !cheered ? `<button type="button" id="chb">${ic("fire", 24)}<b>全場應援</b><small>打鼓讓打者變強</small></button>` : ""}<div class="seg wide otab" role="group" aria-label="戰術種類">${tabs.map(([n, L], i) => `<button type="button" data-g="${i}"${L.length ? "" : " disabled"}>${n}${L.some(x => x.includes('class="up"')) ? "<i></i>" : ""}</button>`).join("")}</div><div id="ops"></div><p class="ol">數字是這半局${off ? "你得分的機率，越高越好" : "對手得分的機率，越低越好"}。沒算進對手動向</p>`; ops(); app.scrollTop = 0; board(); snd.play("key"); snd.theme(off ? b.ch ? "fever" : "rally" : "tense"); requestAnimationFrame(() => { F.size(); F.close(); });
  return new Promise(ok => { let left = LIMIT, froze = free, last = performance.now(), done = false; const tm = app.querySelector(".time i"), end = i => { if (done) return; done = true; clearInterval(iv); app.onclick = null; asking = false; ask4 = null; app.querySelector(`[data-i="${i}"]`)?.classList.add("on"); ok({ i, est, see, coach: cs[T], late: left <= 0 }); }, iv = setInterval(() => { const n = performance.now(); if (!document.hidden && !paused && !froze) left -= Math.min(.5, (n - last) / 1000); last = n; if (tm) tm.style.transform = `scaleX(${Math.max(0, left / LIMIT)})`; if (left <= 0) end(T); }, 100); app.onclick = e => { if (e.target.closest("#chb")) { done = true; clearInterval(iv); app.onclick = null; asking = false; ask4 = null; return ok({ cheer: 1 }); } const tb = e.target.closest("[data-g]"); if (tb) return show(+tb.dataset.g); if (e.target.id === "hold") { froze = !froze; e.target.textContent = froze ? "繼續計時" : "停住時間"; return; } const x = e.target.closest("button.opt"); if (x) end(+x.dataset.i); }; ask4 = end; });
}
// ---------- 全場應援:跟著節奏打鼓,這半局的打者變強 ----------
let cheered = false;
const both = (t, f) => { t.order = t.order.map(f); t.bench = t.bench.map(f); }, boost = n => both(g.t[meNo], b => ({ ...b, con: b.con + n, pow: b.pow + n / 2, ch: n })), calm = () => { for (const t of g.t) both(t, b => b.ch ? { ...b, con: b.con - b.ch, pow: b.pow - b.ch / 2, ch: 0 } : b); };
export const stage = c => `<div class="chs1" style="--c:${c}"><i></i></div>`;
function rally() {
  cheered = true; snd.theme(null); const N = 8, gap = 520, el = document.createElement("div"), b = batter(g), hits = Array(N).fill(0); el.id = "chr"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "全場應援");
  el.innerHTML = `${stage(V.club.cap)}<p class="cht"><b>${b.name}</b><span><i>安打！</i><i>安打！</i><i>全壘打！</i></span></p><div class="trk"><i class="ln"></i>${hits.map(() => "<u></u>").join("")}</div><p class="chm">光點碰到圓圈時打鼓</p><button type="button" id="drum">咚</button>`; $("#app").append(el);
  const U = [...el.querySelectorAll(".trk u")], trk = el.querySelector(".trk"), msg = el.querySelector(".chm"), t0 = snd.chant(1 + b.id % 3, gap * 3) ?? performance.now() + gap * 3 + 80, dr = el.querySelector("#drum"); dr.focus({ preventScroll: true });
  return new Promise(ok => {
    let raf = 0, dead = false; const at = i => t0 + i * gap, finish = () => { dead = true; cancelAnimationFrame(raf); const sc = hits.reduce((a, x) => a + Math.max(0, x), 0) / (N * 2), n = Math.max(1, Math.round(V.cheer.n * (.4 + .6 * sc))); boost(n); msg.innerHTML = `<b>${sc > .85 ? "全場沸騰！" : sc > .5 ? "氣氛很熱！" : "大家都在喊！"}</b>這半局打擊 +${n}、長打 +${Math.round(n / 2)}`; el.classList.add("end"); snd.crowd("cheer", .5 + sc * .3); setTimeout(() => { el.remove(); ok(); }, 1500); };
    const W = [...el.querySelectorAll(".cht i")], loop = () => { if (dead) return; const now = performance.now(), w = trk.clientWidth, bt = (now - t0) / gap; W.forEach((x, i) => { x.className = bt >= [1, 3, 5][i] && bt < [2, 4, 7][i] ? "on" : ""; }); U.forEach((u, i) => { const d = at(i) - now; u.style.transform = `translate(${w * .2 + d * w * .00062 - 15}px,-50%)`; if (!hits[i] && d < -190) { hits[i] = -1; u.className = "no"; } }); if (now > at(N - 1) + 260) return finish(); raf = requestAnimationFrame(loop); }; loop();
    const beat = e => { e?.preventDefault(); if (dead) return; const now = performance.now(); let j = -1; hits.forEach((h, i) => { if (!h && (j < 0 || Math.abs(at(i) - now) < Math.abs(at(j) - now))) j = i; }); snd.drum(1); dr.classList.remove("hit"); void dr.offsetWidth; dr.classList.add("hit"); if (j < 0) return; const d = Math.abs(at(j) - now); if (d > 190) return; hits[j] = d < 95 ? 2 : 1; U[j].className = d < 95 ? "ok" : "mid"; msg.textContent = d < 95 ? "完美！" : "不錯"; if (d < 95) snd.crowd("clap", .5); };
    dr.onpointerdown = beat; dr.onkeydown = e => { if ((e.key === " " || e.key === "Enter") && !e.repeat) beat(e); };
  });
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
  meNo = V.me; g = V.g || newGame(V.away, V.home, V.seed); R = rng(V.seed); bx = box(); g.t.forEach(t => t.cur.st = t.start); decs = []; log = []; kn = 0; hold = -1; skipTo = paused = quit = call = asking = cheered = false; calls = 0; stat = new Map(); $("#top").innerHTML = ""; const mine = () => meNo ? winP(g) : 1 - winP(g); wps = [mine()]; let half = -1;
  F.rest();
  sync();
  const rush = () => { while (!g.over) { tally(bx, g, pa(g, R)); wps.push(mine()); } };
  while (!g.over) {
    if (quit) { rush(); break; }
    const h = g.half, off = h === meNo, now = g.inn * 2 + h; if (now !== half) { half = now; calm(); board(); scene(); if (!skipTo) { F.say(off ? "換你進攻" : "換你防守", off ? "#ffd766" : "#fff"); auto(); await wait(1000 / Math.min(speed, 1.6)); F.rest(); } }
    const tiredSp = !off && hold !== now && g.t[meNo].start && pullTo(g), key = keyMoment(g, kn) || V.all && kn < 10, own = call && !key && !tiredSp, snap = key || tiredSp || own ? clone(g) : null; let pickd = null, d = null, opp = null;
    scene(); board(); sync();
    if (snap) { if (own) calls++; else kn++; call = false; if (!off) hold = now; let cs = choices(g, meNo); const why = own ? (off ? "你喊了暫停，要怎麼打？" : "你喊了暫停，要怎麼守？") : tiredSp && !key ? "先發投手快沒力了，要換人嗎？" : ""; const see = peek(g, rng(g.seed + wps.length * 6151 + kn), !off, V.data || 0); opp = see.real; if (off && see.sure) scene({ [see.real]: 1 });
      for (;;) { d = await ask(cs, off, why, own, see); if (quit) break; if (d.cheer) await rally(); else if (cs[d.i][0] === "run") { const o = runTo(g); if (!o) break; log.push([g.inn + (h ? "下" : "上"), `你換代跑：${o[1].name}`, false, off]); runFor(g, o); board(); scene(off && see.sure ? { [see.real]: 1 } : {}); } else break; if (quit) break; Object.assign(snap, clone(g)); cs = choices(g, meNo); }
      if (quit) { rush(); break; } sync(); pickd = cs[d.i]; park.className = ""; await wait(180); }
    else if (!off && hold === now && tired(g.t[meNo].cur, g.t[meNo].start) < .95) pickd = ["keep"];
    const before = clone(g), pi = g.t[1 - h].cur, b0 = batter(g), pw = wps[wps.length - 1], L = act(g, R, off ? pickd : null, off ? null : pickd, opp), b = L.b, W = mine(); tally(bx, g, L); g.t[1 - h].cur.st ??= g.t[1 - h].start;
    if (L.p !== pi.p) { log.push([before.inn + (h ? "下" : "上"), `${off ? "對手" : "你"}換投手：${L.p.name}`, false, off]); } if (b !== b0) log.push([before.inn + (h ? "下" : "上"), `${off ? "你" : "對手"}換代打：${b.name}`, false, off]);
    const quick = !snap, mv = moves(before, L, b), text = tell(L, b), hot = L.runs > 0, a = { ev: L.ev, ty: L.ty, to: L.to, dp: L.dp, home: L.home, sf: L.sf, runs: L.runs, moves: mv, text: BIG(L, off), good: (off ? 1 : -1) * (L.runs || ["1B", "2B", "3B", "HR", "BB", "IBB", "HBP", "E", "WP"].includes(L.ev) || L.sb ? 1 : ["SH"].includes(L.ev) ? 0 : -1), steal: L.sb || L.cs, bunt: L.off === "bunt" || L.off === "squeeze", rnd: rng(wps.length * 7919 + g.seed)(), force: L.ev === "GO" && !L.dp && mv.some(m => m.from === 1 && m.out) };
    if (!skipTo || snap) {
      { const g0 = g; g = before; const p1 = g.t[1 - h]; if (L.p !== pi.p) p1.cur = { ...g0.t[1 - h].used.at(-1) }; if (b !== b0) g.t[h].order[g.t[h].at] = b; scene({ [L.def]: 1 }); board(); if (quick) auto(); else auto(); g = g0; }
      F.size(); if (snap) { const ot = L.p !== pi.p && off ? "換投手" : b !== b0 && !off ? "代打" : NAME[(off ? L.def : L.off) || "pitch"][0], cl = clash(g, L.off, L.def) * (off ? 1 : -1); const mineT = pickd[0] === "change" || pickd[0] === "pinch" ? (pickd[0] === "change" ? "換投 " : "代打 ") + pickd[1].name : NAME[pickd[0]][0]; $("#top").innerHTML = `<p><b>你${off ? "進攻" : "防守"}：${mineT}</b></p><p>對手${off ? "防守" : "進攻"}：${ot}</p>${cl ? `<p class="cl${cl > 0 ? " up" : ""}">${cl > 0 ? "猜中了！" : "被對手看穿"}</p>` : ""}`; await wait(cl ? 1300 : 900); }
      const out = ["GO", "FO", "LO", "PO", "K"].includes(L.ev) && !L.runs && !L.dp;
      if (!still || snap) await F.play(a, () => paused ? 0 : snap ? 1.3 : speed * (out ? 4.2 : 2.6), quick, () => { $("#top").innerHTML = ""; const vol = Math.min(1, 1.15 - speed * .15); if (!["K", "BB", "IBB", "CS", "WP", "SQX", "HBP"].includes(L.ev)) { if (a.bunt || L.ev === "SH") snd.tap(.5); else if (L.ev === "PO" || L.ty === 0 && L.ev !== "1B") snd.bat(.55 * vol); else snd.bat(L.ev === "HR" ? 1 : .8 * vol); } if (L.ty === 2 && (snap || L.ev === "HR")) snd.crowd("rise", L.ev === "HR" ? 1 : .7); }, () => { if (!snap && !hot && speed > 1) return; const big = snap || L.ev === "HR" || L.runs; if (a.good > 0) { if (off && L.runs) { snd.play("score"); snd.crowd("cheer"); } else snd.crowd(big && !off ? "cheer" : "clap", big ? .75 : .5); } else if (a.good < 0 && big) { snd.crowd("groan", L.runs ? 1 : .7); if (L.runs) snd.play("bad"); } }, k => snd[k](k === "mitt" ? .9 : .7));
      else await wait(260 / speed);
      F.draw(9); if (snap) snd.theme(null);
    }
    log.push([before.inn + (h ? "下" : "上"), text, hot, off]); wps.push(W); if (!["CS", "WP", "SQX"].includes(L.ev)) { const x = stat.get(b.id) || [0, 0]; if (!["BB", "IBB", "HBP", "SH"].includes(L.ev) && !L.sf) x[0]++; if (["1B", "2B", "3B", "HR"].includes(L.ev)) x[1]++; stat.set(b.id, x); } $("#top").innerHTML = "";
    if (d) decs.push({ snap, off, pick: pickd, i: d.i, coach: d.coach, see: d.see, late: d.late, est: d.est, before: pw, after: W, text, at: before.inn, half: h, w: wps.length - 1 });
    board(); if (!g.over && g.half === h) scene(); if (!skipTo || snap) { auto(); await wait(snap ? 900 : (hot ? 520 : 130) / speed); F.rest(); }
  }
  sync(); const d = g.t[meNo].run - g.t[1 - meNo].run; board(); F.say(d > 0 ? "勝利！" : d ? "敗戰" : "和局"); snd.theme(null); snd.play(d > 0 ? "win" : "bad"); snd.crowd(d > 0 ? "cheer" : "groan"); auto(); await wait(1500); $("#side").hidden = true; report(d);
}

// ---------- 賽後 ----------
async function report(d) {
  const extra = V.end(g, bx, d, decs.length) || "";
  const T = g.t, n = Math.max(9, g.inn), cell = (i, k) => T[i] && (g.line[i][k] ?? (k < g.inn ? (i && k === g.inn - 1 && !g.line[1].length ? "" : i && g.line[1][k] === undefined ? "X" : 0) : "")), name = o => o[0] === "change" ? "換投 " + o[1].name : o[0] === "pinch" ? "代打 " + o[1].name : NAME[o[0]][0];
  $("#score").hidden = true; $("#top").innerHTML = `<h1>${d > 0 ? "贏球" : d ? "輸球" : "平手"}，${T[meNo].run} 比 ${T[1 - meNo].run}</h1><p>對${T[1 - meNo].name}</p>`; park.className = "low"; F.rest(); requestAnimationFrame(F.size);
  app.innerHTML = `${extra}<div class="line"><table><thead><tr><th></th>${Array.from({ length: n }, (_, k) => `<th class="n">${k + 1}</th>`).join("")}<th>分</th><th>安</th></tr></thead><tbody>${[0, 1].map(i => `<tr><td>${sideName(i)}</td>${Array.from({ length: n }, (_, k) => `<td class="n">${cell(i, k)}</td>`).join("")}<td class="n t">${T[i].run}</td><td class="n">${T[i].hit}</td></tr>`).join("")}</tbody></table></div>
  <div class="wp">${chart(340, 60, decs.map(x => x.w))}</div><p class="sub">獲勝機率的變化，紅點是你做決定的地方。</p><div id="sum"><p class="load" style="margin:22px 0">正在分析你的決定…</p></div><div class="foot"><button class="big" type="button" id="nx">${V.nextLabel?.() || "繼續"}</button></div>`; app.scrollTop = 0;
  let dead = false; $("#nx").onclick = () => { dead = true; g = null; sync(); snd.match(false); V.next(); };
  let dq = 0, luck = 0; const rows = [];
  for (const x of decs) { await wait(20); if (dead) return; const cs = choices(x.snap, meNo); if (!cs.some(c => c[0] === x.pick[0] && c[1] === x.pick[1])) cs.push(x.pick); if (!cs.some(c => c[0] === x.coach[0] && c[1] === x.coach[1])) cs.push(x.coach); const ev = cs.map(c => estimate(x.snap, meNo, c, 700, 4242 + x.w, x.see).win), mi = cs.findIndex(c => c[0] === x.pick[0] && c[1] === x.pick[1]), bi = ev.indexOf(Math.max(...ev)), avg = ev[cs.findIndex(c => c[0] === x.coach[0] && c[1] === x.coach[1])]; x.loss = ev[bi] - ev[mi]; x.best = cs[bi]; x.val = ev[mi] - avg; x.luck = x.after - ev[mi]; dq += x.val; luck += x.luck; }
  if (dead) return; const sg = v => (v >= 0 ? "+" : "−") + Math.abs(v * 100).toFixed(1) + "%", top = decs.slice().sort((a, b) => Math.abs(b.after - b.before) - Math.abs(a.after - a.before))[0];
  for (const x of decs) { const [w, c] = x.loss < .006 ? ["好決定", "good"] : x.loss < .02 ? ["可以接受", ""] : ["有更好的選擇", "poor"]; rows.push(`<div class="dec"><b>${inn(x.at)}${x.half ? "下" : "上"} ${name(x.pick)}</b>${x === top ? ' <span class="sub">影響最大的一球</span>' : ""}<p>${x.text}${x.late ? "（時間到，總教練決定）" : ""}</p><div class="q"><span class="${c}">${ic(c === "good" ? "ok" : c ? "no" : "wave", 17)}${w}</span><span class="${x.luck > .03 ? "good" : x.luck < -.03 ? "poor" : ""}">${ic(x.luck > .03 ? "up" : x.luck < -.03 ? "down" : "wave", 17)}${x.luck > .03 ? "運氣好" : x.luck < -.03 ? "運氣差" : "運氣普通"}</span></div>${x.loss >= .02 ? `<p>更好的是「${name(x.best)}」，勝率 +${(x.loss * 100).toFixed(1)}%</p>` : ""}</div>`); }
  $("#sum").innerHTML = decs.length ? `<div class="two"><div><small>你的決定</small><span class="n">${sg(dq)}</span><small>跟全交給總教練比的勝率</small></div><div><small>運氣</small><span class="n">${sg(luck)}</span><small>選完之後，結果比預期好或壞</small></div></div><h2>每個關鍵時刻</h2>${rows.join("")}` : `<p class="sub" style="margin:14px 0">這場比分差距大，沒有出現關鍵時刻。</p>`;
  const u = g.t[meNo].used; $("#sum").insertAdjacentHTML("beforeend", `<div class="hd"><h2>投手</h2></div>${u.map(c => `<div class="row"><span class="n no">${c.p.no}</span><span class="g">${c.p.name} <small>${Math.floor(c.out / 3)}${c.out % 3 ? " " + c.out % 3 + "/3" : ""} 局，失 ${c.r} 分，${c.k} 三振</small></span><span class="n">${c.n} 球</span></div>`).join("")}`);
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
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
export async function boot() { F = field($("#cv"), ...await Promise.all(["park.webp", "img/men.webp", "img/men-mask.webp"].map(load))); new ResizeObserver(() => { if (park.offsetHeight) F.size(); }).observe(park); window.__try = { get g() { return g; }, pick: i => ask4?.(i), F }; }
// o = { away, home, me:主隊 1 客隊 0, club, foe:兩隊的顏色, seed, plan, data, see, save, end(g,x,d), next(), all, g }
export function playGame(o) { V = o; snd.start(); snd.match(true); F.size(); match(); }
export { sheet, close, planRows, planOn, snd };
export const setPlan = o => { V = { ...(V || {}), ...o }; };
