// Q 版棒球的規則核心:球員、抽卡、合成、隊伍、賽季、比賽判定。
// 這裡不碰畫面也不碰網路,所有亂數都從外面傳進來,可以用 node scripts/test-qball.cjs 檢查。
const QC = (() => {
  const HOUR = 36e5, DAY = 864e5, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot;
  const seeded = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = r => { let u = 0; for (let i = 0; i < 6; i++) u += r(); return (u - 3) * 1.414; };

  // ---------- 時間:每天 09:00(臺灣時間)換日;一季三個月 ----------
  const dayKey = t => Math.floor((t - HOUR) / DAY);                 // 臺灣 09:00 = UTC 01:00
  const nextReset = t => (dayKey(t) + 1) * DAY + HOUR;
  const weekOf = d => Math.floor((d + 3) / 7), weekEnd = k => ((k + 1) * 7 - 3) * DAY + HOUR;   // 每週一 09:00 換週;d 是 dayKey
  const dyWeek = t => Math.floor(dayKey(t) / 7), dyWeekEnd = k => (k + 1) * 7 * DAY + HOUR;   // 全壘打大賽:每週四 09:00 換週。firestore.rules 的 qballDerby 也照這個算
  const seasonKey = t => { const d = new Date(t - HOUR); return d.getUTCFullYear() * 4 + Math.floor(d.getUTCMonth() / 3); };
  const seasonEnd = k => Date.UTC(Math.floor((k + 1) / 4), (k + 1) % 4 * 3, 1) + HOUR;
  const seasonName = k => Math.floor(k / 4) + " 年 " + (k % 4 * 3 + 1) + "~" + (k % 4 * 3 + 3) + " 月";

  // ---------- 球隊與球員 ----------
  const TEAMS = [{ k: "Y", n: "工匠隊", s: "工匠", city: "台中", c: "黃" }, { k: "R", n: "丸子隊", s: "丸子", city: "台北", c: "紅" }, { k: "C", n: "雷鳴隊", s: "雷鳴", city: "桃園", c: "深紅" }, { k: "B", n: "鐵盾隊", s: "鐵盾", city: "新北", c: "藍" }, { k: "G", n: "翠蛙隊", s: "翠蛙", city: "高雄", c: "綠" }, { k: "O", n: "橘虎隊", s: "橘虎", city: "台南", c: "橘" }];
  const KEYS = { bat: ["pow", "con", "spd", "fld"], pit: ["vel", "ctl", "sta"] };
  const RAR = ["N", "R", "SR", "SSR", "UR"], BASE = [42, 54, 61, 71, 77];     // SR、SSR 只有表現好的球員才有,他們本來就比較強,所以平均起來是 67、80
  const POS = ["C", "1B", "2B", "3B", "SS", "LF", "CF", "RF", "DH"], POSN = { P: "投手", C: "捕手", "1B": "一壘", "2B": "二壘", "3B": "三壘", SS: "游擊", LF: "左外野", CF: "中外野", RF: "右外野", DH: "指定打擊" };
  // 球種。mul:飛行時間倍率(直球 = 1,球速就是反過來)。bx、by:從出手到本壘被旋轉和重力帶走的量(好球帶半寬 = 1,往右、往下為正,比真實略誇張)。
  // late:彎的時機,2 = 整路平均彎(拋物線),越大越晚才彎。col:球路線的顏色
  // bx、by:整段飛行的橫移和下墜(好球帶半寬 21.9、半高 25.6 公分的倍數)。曲球照真實幅度:116 公里時重力加旋轉約掉 171 公分、橫移 24 公分
  const PIT = {
    FB: { n: "直球", mul: 1, bx: -.3, by: .7, late: 2, spin: 0, col: "#ff6b5e" }, SL: { n: "滑球", mul: 1.12, bx: 3.6, by: 1.7, late: 2.6, spin: 1.5, col: "#ffd84d" }, CB: { n: "曲球", mul: 1.25, bx: 1.1, by: 6.7, late: 2, spin: -1.2, col: "#6db8ff" },
    CH: { n: "變速球", mul: 1.18, bx: -3, by: 4.2, late: 2.3, spin: .5, col: "#7fe08d" }, FK: { n: "指叉球", mul: 1.11, bx: 0, by: 4, late: 4.5, spin: .12, col: "#5fe0d8" }, SK: { n: "伸卡球", mul: 1.03, bx: -4.8, by: 1.6, late: 2.4, spin: .9, col: "#ffa552" }
  };
  const ARCH = { pow: { n: "長打型" }, con: { n: "巧打型" }, spd: { n: "快腿型" }, fld: { n: "守備型" }, all: { n: "全能型" }, fast: { n: "速球型" }, ctl: { n: "控球型" }, sta: { n: "耐投型" }, brk: { n: "變化型" } };
  // 球員只用背號,資料在 qball-players.js(能力 = 等級基準 + 這位球員的長短處)。每位球員都有 N、R 卡;表現前 30% 的才有 SR,前 15% 的才有 SSR(top = 最高到哪一級)。
  // 編號 i =(隊伍 × 200 + 背號)× 4 + 等級,00、01 這種兩碼的算 100、101,和 0、1 號是不同人;換年度名單時,留在隊上的人編號不變。who = 同一位球員
  const PLAYERS = [], BY = {}, WHO = [], LIKE = {}; Object.keys(QLK).forEach(t => { LIKE[t] = {}; QLK[t].trim().split("\n").forEach(l => { const a = l.trim().split(/\s+/); LIKE[t][a[0]] = a.slice(1); }); });
  QPL.forEach((txt, t) => txt.trim().split("\n").forEach(l => {
    const [num, ps, dv, x, hand, top, start] = l.split(" "), poss = ps.split("."), pos = poss[0], pit = pos === "P", d = dv.split(",").map(Number), who = t * 200 + (/^0\d/.test(num) ? 100 + +num : +num), R = seeded(5000 + who * 31), ks = pit ? ["vel", "ctl", "sta", "men"] : ["pow", "con", "spd", "fld", "men"];
    const all = pit ? x.split(".") : null, A = pit ? (all.length > 4 && Math.max(d[0], d[1], d[2]) < 9 ? "brk" : ["fast", "ctl", "sta"][d.indexOf(Math.max(d[0], d[1], d[2]))]) : Math.max(...d.slice(0, 4)) - Math.min(...d.slice(0, 4)) < 8 ? "all" : ["pow", "con", "spd", "fld"][d.indexOf(Math.max(...d.slice(0, 4)))];
    const look = { skin: [0, 0, 0, 1, 1, 2][Math.floor(R() * 6)], hair: [0, 0, 0, 1, 1, 2, 3][Math.floor(R() * 7)], brow: A === "pow" || A === "fast" ? 4.6 + R() * 2 : A === "spd" ? 2.6 : 3 + R() * 1.6, build: A === "pow" ? 1.2 : A === "spd" ? .9 : 1, mark: ["", "", "freckle", "tape", "beard", "glasses", "black", "", "stache", ""][Math.floor(R() * 10)] }, own0 = A === "pow" ? "angry" : ["smirk", "focus", "happy", "focus"][Math.floor(R() * 4)];
    const mine = LIKE[t] && LIKE[t][num]; if (mine) { const like = { fz: [] }; look.mark = ""; look.like = like; look.build = 1; look.hair = 0; mine.forEach(k => {      // 有寫特徵的球員照特徵畫
      const v = k.slice(1), n = parseFloat(v), a = k[0]; if (/^[a-z]-?\d/.test(k)) { if (a === "s") look.skin = n; else if (a === "h") look.hair = n; else if (a === "b") { look.brow = n; like.tilt = +v.split("/")[1] || 0; } else if (a === "o") like.mole = v.split(",").map(Number); else if (a === "u") look.build = n / 100; else if (a === "f" || a === "g") like[a] = n; else like[a] = n / 100; }
      else if (/^(tooth|soft|flat|smirk|small|lips|down|kiss)$/.test(k)) like.m = k; else if (/^(tail|long|curl|spike|side|dread)$/.test(k)) like.mane = k; else if (/^(stub|tash|mus|tuft|goat|ring|strap|fade|full|big)$/.test(k)) like.fz.push(k); else if (k === "freckle") look.mark = k; else like[k] = 1; });
      if (!like.fz.length) delete like.fz; }
    const own = mine ? { tooth: "glad", soft: "glad", kiss: "glad", smirk: "smirk" }[look.like.m] || "calm" : own0;
    const w = { who, t, num, tag: num + " 號", name: TEAMS[t].s + " " + num + " 號", pos, poss: pit ? undefined : poss, arch: A, hand, top: +top, start: start == null ? -1 : +start }; WHO.push(w);
    RAR.forEach((_, r) => { if (r > w.top) return; const p = { ...w, i: who * 4 + r, r, look: { ...look, face: ["normal", own, own, mine ? "star" : "fire"][r] } }; ks.forEach((k, n) => { p[k] = clamp(BASE[r] + d[n], 15, 99); }); if (pit) p.types = all.slice(0, r + 2); PLAYERS.push(p); BY[p.i] = p; });
  }));
  // ---------- UR:有技能的特別版。能力 = 同一位球員的 SSR 全部再加 6;編號 5000 + who,跟原本的卡分開;同一位球員只能上場一張。
  // UR 不放進 PLAYERS(圖鑑、電腦隊、季末獎勵都抽不到),只有 URSET.on 打開之後菁英池才會出現。數值用電腦自動對打調過,前四個技能大約多 1~2.5% 勝率;天網約 3~4%、重砲約 2%(數值是指定的)
  const SKILL = {
    kam: { n: "神威", t: "守備範圍、跑速能力提高 15%。" }, quiet: { n: "安靜", t: "比賽開始時，隨機讓兩位球員變成最佳狀態。" },
    fans: { n: "百萬球迷", t: "每局第一個打席，對方投手控球下降 10%，我方打者打擊技巧提高 25%。" }, wall: { n: "一壘鐵壁", t: "守一壘時，守備提高 15%，打擊技巧提高 10%。" },
    net: { n: "天網", t: "守外野時，守備範圍提高 10%，回傳球速提高 40%，更容易阻殺跑者。" },
    boom: { n: "重砲", t: "強打的準心範圍大 15%，打出去的球飛遠 15%。" }
  };
  // open:開放抽 UR 的時間(台灣 2026/12/27 早上 8:00),時間到了 on 自動變成 true,沒到之前機率、保底都照舊。on 可以直接指定 true/false(測試用),設成 null 就回到看時間
  let urOn = null; const URSET = { open: Date.UTC(2026, 11, 27, 0), at: t => t >= URSET.open, get on() { return urOn == null ? URSET.at(typeof QT === "undefined" ? Date.now() : QT.now()) : urOn; }, set on(v) { urOn = v; }, rate: [0, .69, .25, .05, .01], pity: 100 };
  const UR2 = Date.UTC(2027, 0, 9, 1);   // 天哥、Moya:台灣 2027/1/9 早上 9:00
  const URS = [[2, "98", "阿晨", "kam"], [5, "24", "阿憲", "quiet"], [0, "9", "一棒晨", "fans"], [3, "46", "阿國", "wall"], [1, "2", "天哥", "net", UR2], [4, "94", "Moya", "boom", UR2]].map(([t, num, nick, sk, open = URSET.open]) => {
    const b = PLAYERS.find(p => p.t === t && p.num === num && p.r === 3), p = { ...b, i: 5000 + b.who, r: 4, nick, sk, open, tag: nick, name: TEAMS[t].s + " " + nick, look: sk === "wall" ? { ...b.look, like: { ...b.look.like, mane: "curl" } } : b.look };
    [...KEYS.bat, "men"].forEach(k => { p[k] = clamp(p[k] + BASE[4] - BASE[3], 15, 99); }); return BY[p.i] = p;
  });
  // 每張 UR 自己的開放時間:open 是時間(毫秒),null = 日期還沒定,只有預告。還沒開放的抽不到、獎勵拿不到、連線也不收。原本四張跟著 URSET(測試用 URSET.on 切換)
  const urOpen = (p, t) => p.open === URSET.open ? (t == null ? URSET.on : URSET.at(t)) : p.open != null && (t == null ? (typeof QT === "undefined" ? Date.now() : QT.now()) : t) >= p.open, urNow = () => URS.filter(p => urOpen(p));
  const pick = (l, rnd) => l[Math.floor(rnd() * l.length)];
  // 某等級隨機一位:先抽隊伍再抽人,六隊機率才會一樣
  const anyone = (r, rnd) => { const t = Math.floor(rnd() * 6); return pick(PLAYERS.filter(p => p.r === r && p.t === t), rnd); };
  const P = c => BY[c.p];

  // ---------- 能力 ----------
  const COND = [{ n: "差", m: .9 }, { n: "普", m: 1 }, { n: "好", m: 1.08 }];
  const STATN = { pow: "力量", con: "打擊技巧", spd: "跑速", fld: "守備技巧", vel: "球速", ctl: "準確度", sta: "體力", men: "抗壓" };
  // 等級:每張卡最高 10 級。GROW 每升一級全部能力加多少、NEED 升級要的經驗(乘上現在的等級),都照 N、R、SR、SSR、UR 排
  // 低等的卡升得快、每級加得多:N 練滿跟剛抽到的 SR 差不多強
  const MAXLV = 10, GROW = [2.8, 2, 1.5, 1.3, 1.3], NEED = [10, 25, 80, 160, 240], GAMEXP = 20;
  const MAXSTAR = 5, STARUP = [1, 2, 3, 4, 5], TOP = 125;              // 升星:每張卡一開始是一星,之後每顆星全部能力 + 多少(N、R、SR、SSR、UR),跟等級分開算;TOP 單項能力上限
  const lvOf = c => clamp(c.l || 1, 1, MAXLV), need = c => lvOf(c) >= MAXLV ? 0 : NEED[P(c).r] * lvOf(c), spent = c => NEED[P(c).r] * lvOf(c) * (lvOf(c) - 1) / 2 + (c.x || 0);
  // 給卡片經驗,回傳升了幾級;滿級之後多的經驗存成球隊經驗
  function gain(s, c, n) { let up = 0; c.x = (c.x || 0) + n; while (need(c) && c.x >= need(c)) { c.x -= need(c); c.l = lvOf(c) + 1; up++; } if (!need(c)) { s.xp += c.x; c.x = 0; } return up; }
  // 用球隊經驗升級:to 級為止,不夠就升到能升的地方。回傳升了幾級
  const cost = (c, to) => { const r = NEED[P(c).r], l = lvOf(c); return to <= l ? 0 : r * (to * (to - 1) - l * (l - 1)) / 2 - (c.x || 0); };
  function train(s, id, to) { const c = s.cards.find(k => k.id === id); if (!c) return 0; let n = 0; while (lvOf(c) < Math.min(to, MAXLV) && s.xp >= cost(c, lvOf(c) + 1)) { s.xp -= cost(c, lvOf(c) + 1); c.x = 0; c.l = lvOf(c) + 1; n++; } return n; }
  // 卡片本身的能力(含等級和星數);npc 的卡用 lv 直接指定整體水準
  function stats(c) {
    const p = P(c), add = c.lv != null ? c.lv - BASE[p.r] : Math.round((lvOf(c) - 1) * GROW[p.r]) + ((c.s || 1) - 1) * STARUP[p.r], o = { men: clamp(p.men + add, 10, TOP) };
    (p.pos === "P" ? KEYS.pit : KEYS.bat).forEach(k => { o[k] = clamp(p[k] + add, 10, TOP); });
    return o;
  }
  const synergy = n => 1 + Math.max(0, n - 1) * .012;               // 同隊每多一人 +1.2%,11 人全同隊 +12%
  // 比賽中的能力:狀態 × 同隊加成 × 抗壓(落後、兩好球、三壞球時才有影響)
  // 打者體力:c.e(沒有這個欄位就是全滿)。積分賽上場扣 BATEN.on(捕手、指定打擊不一樣),沒上場補 off,休假補 rest;每週四 09:00 全滿
  // 69 以下每 10 點力量、技巧、跑速、守備扣 5%,最多扣 20%(40 以下);30 以下狀態一定是「差」。比賽用的資料帶的是 t(扣幾級)
  const BATEN = { on: 9, C: 12, DH: 5, off: 25, rest: 35 }, batEn = c => c.e == null ? 100 : c.e, tierOf = c => c.t != null ? c.t : clamp(Math.ceil((69.5 - batEn(c)) / 10), 0, 4), condOf = c => batEn(c) <= 30 ? 0 : c.c == null ? 1 : c.c, weak = c => 1 - .05 * tierOf(c);
  function eff(c, mates, press) {
    const o = stats(c), m = COND[c.c == null ? 1 : c.c].m * synergy(mates || 1) * (press ? 1 + clamp((o.men - 55) / 45, -1, 1) * .1 * press : 1) * weak(c);
    Object.keys(o).forEach(k => { if (k !== "men") o[k] *= m; });
    return o;
  }
  const powNow = c => Math.round(power(c) * weak(c));                // 扣掉疲勞後的能力
  const power = c => { const o = stats(c); return Math.round(P(c).pos === "P" ? (o.vel + o.ctl) * .4 + o.sta * .2 : P(c).pos === "C" ? (o.pow + o.con) * .28 + o.spd * .06 + o.fld * .38 : (o.pow + o.con) * .35 + o.spd * .12 + o.fld * .18); };   // 捕手看重守備,跑速比較不重要

  // ---------- 存檔 ----------
  const uid = s => ++s.nid;
  const addCard = (s, p, c) => { const k = { id: uid(s), p, l: 1, x: 0, s: 1, c: c == null ? 1 : c, r: 0 }; s.cards.push(k); return k; };
  const DAILY = { g: 10, gMax: 20, e: 2, eMax: 4 };
  const fullAt = (s, k, now) => { const n = Math.ceil((DAILY[k + "Max"] - s.tk[k]) / DAILY[k]); return n > 0 ? nextReset(now) + (n - 1) * DAY : 0; };   // 抽卡次數什麼時候存滿,已經滿了是 0
  // ---------- 七天簽到:每天領一次,09:00 換日。漏掉的天數不會歸零,下次從下一格接著領;領完七格重新開始。s.si:{ n 這一輪領了幾格, d 上次領的那天 } ----------
  const SIGN = [["g", 2], ["g", 3], ["e", 1], ["g", 4], ["e", 1], ["g", 5], ["e", 5]];
  function signOf(s, now) { const o = s.si || { n: 0, d: -1 }, can = dayKey(now) > o.d; return { can, n: can && o.n >= SIGN.length ? 0 : o.n }; }   // n:已經領了幾格;can:今天還沒領
  function sign(s, now) { const o = signOf(s, now); if (!o.can) return null; ac(s, "sign"); const [k, v] = SIGN[o.n]; s.tk[k] += v; s.si = { n: o.n + 1, d: dayKey(now) }; return [k, v]; }
  // ---------- 隊徽收集:打贏正式球隊就拿到它的隊徽,s.bd[聯盟] = 每一隊贏過幾次。集滿一個聯盟、全部集滿各送一次,在成就頁領 ----------
  const BADGE = { 1: 3, 2: 5, 3: 7, 4: 10, all: 20 };
  const badges = (s, lg) => CLUB[lg].n.map((_, t) => !!(CLUB[lg].own && t === s.team || s.bd && s.bd[lg] && s.bd[lg][t]));   // 職棒聯盟跟自己同色的那隊不會遇到,直接算有
  const badgeN = s => Object.keys(CLUB).reduce((a, g) => a + badges(s, g).filter(Boolean).length, 0);
  // 打完一場後記隊徽;回傳 null(沒有新的)或 { lg, t, n 這個聯盟有幾個 }
  function badge(s, m, me) {
    const z = m.sides[1 - me], lg = z.npc, C = CLUB[lg]; if (!C || m.sides[me].score <= z.score) return null; const had = badges(s, lg)[z.team], b = s.bd = s.bd || {}, l = b[lg] = b[lg] || [0, 0, 0, 0, 0, 0]; l[z.team]++; if (had) return null;
    return { lg: +lg, t: z.team, n: badges(s, lg).filter(Boolean).length };
  }
  // ---------- 週末限定賽:週六 09:00 到週一 09:00,規則每週輪流換,兩隊都適用(m.wk)。不算積分;每個週末贏的前三場各送一次 ----------
  const WKR = [{ k: "hr", n: "全壘打夜", t: "打出去的球飛得更遠" }, { k: "fast", n: "火球日", t: "所有的球都快 25 公里" }, { k: "big", n: "大棒日", t: "打擊準心變大，更容易打中" }], WKP = [["g", 5], ["e", 2], ["e", 3]];
  function wkend(now) { const d = dayKey(now), k = weekOf(d); return { k, on: (d + 3) % 7 >= 5, at: (k * 7 + 2) * DAY + HOUR, end: weekEnd(k), r: WKR[k % WKR.length] }; }
  function wkOf(s, now) { const k = weekOf(dayKey(now)); if (!s.wk || s.wk.k !== k) s.wk = { k, w: 0 }; return s.wk; }
  function wkWin(s) { ac(s, "wk"); const i = s.wk.w++, p = WKP[i]; if (!p) return []; s.tk[p[0]] += p[1]; return [["週末賽贏 " + (i + 1) + " 場", p[0], p[1]]]; }
  function newSave(name, team, now) {
    const s = { v: 3, rev: 1, name, team, nid: 0, cards: [], line: {}, bat: POS.slice(), day: dayKey(now), tk: { g: DAILY.g, e: DAILY.e }, pity: 0, pulls: 0, pts: 0, season: seasonKey(now), rec: newRec(), hist: [], tut: 0, xp: 0, up: 0, td: newDay(dayKey(now)), tw: newWeek(weekOf(dayKey(now))) };
    PLAYERS.filter(p => p.t === team && p.start === p.r).forEach(p => { const c = addCard(s, p.i); if (p.pos === "P" || p.pos === "C") c.lk = 1; });   // 每隊 10 位打者(兩位捕手)、5 位投手(三位先發輪流、兩位後援),強度六隊一樣。投手、捕手先鎖定,才不會一開始就被合成掉
    s.p5 = s.c2 = 1; autoLine(s); acOf(s); return s;
  }
  // 舊存檔:補上等級和經驗,以前的星數從 0 開始,現在從 1 開始
  // 玩家名稱:只拿來顯示,紀錄都掛在帳號的固定 ID 上。24 小時可以改一次,上次改名的時間 nmAt 跟著存檔走
  const RENAME = 864e5, cleanName = t => { let o = ""; for (const x of String(t == null ? "" : t).replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/gu, "").replace(/\s+/g, " ").trim()) { if (o.length + x.length > 8) break; o += x; } return o.trim(); };
  const renameAt = (s, now) => s.nmAt ? Math.min(s.nmAt, now) + RENAME : 0;      // 什麼時候可以再改;手機時間調回來也不會被鎖超過一天
  function rename(s, t, now) { const n = cleanName(t); if (!n || n === s.name || renameAt(s, now) > now) return false; s.name = n; s.nmAt = now; return true; }
  // 體力制以前就有的帳號:送兩位投手、一位捕手,補成跟現在開局一樣(先挑自己沒有的,都有就送開局名單裡 N 卡那幾位),只送一次。suppOf 只看會送誰
  function suppOf(s) {
    if (s.p5) return null; const have = new Set(s.cards.map(c => P(c).who)), get = (pos, n) => { const l = PLAYERS.filter(p => p.t === s.team && p.start === p.r && p.pos === pos).sort((a, b) => a.r - b.r); return [...l.filter(p => !have.has(p.who)), ...l.filter(p => have.has(p.who))].slice(0, n); };
    return [...get("P", 2).sort((a, b) => b.sta - a.sta), ...get("C", 1)];
  }
  function supply(s) { const l = suppOf(s); if (!l) return null; s.p5 = 1; l.forEach(p => { addCard(s, p.i).lk = 1; }); if (!s.line.C) fillC(s); return l; }
  // 捕手改成專門位置(以前誰都能蹲,是設計錯誤):以前就有的帳號送菁英池 CGIFT 抽,捕手不到兩位的補滿兩位(不同人),只送一次。新帳號開局就有兩位,不送。
  // 體力補給(suppOf)還沒領的先領,那裡也會送捕手。回傳要補哪幾位,不用送就是 null
  const CGIFT = 10;
  function catOf(s) {
    if (s.c2 || !s.p5) return null; const have = new Set(s.cards.filter(c => P(c).pos === "C").map(c => P(c).who));
    return PLAYERS.filter(p => p.t === s.team && p.start === p.r && p.pos === "C" && !have.has(p.who)).sort((a, b) => a.r - b.r).slice(0, Math.max(0, 2 - have.size));
  }
  function catGift(s) { const l = catOf(s); if (!l) return null; s.c2 = 1; s.tk.e += CGIFT; l.forEach(p => { addCard(s, p.i).lk = 1; }); if (!s.line.C) fillC(s); return l; }
  function upgrade(s) { s.cards.forEach(c => { if (!c.l) c.s = Math.min(MAXSTAR, (c.s || 0) + 1); c.l = lvOf(c); c.x = c.x || 0; c.s = c.s || 1; }); s.xp = s.xp || 0; if (s.up == null) s.up = leagueOf(s.pts); if (!s.td) s.td = newDay(s.day); if (!s.tw) s.tw = newWeek(weekOf(s.day)); if (!Array.isArray(s.tw.ok)) { const o = s.tw.ok ? 1 : 0; s.tw.ok = [o, o, o]; s.tw.all = o; } s.img = s.img ? cleanImg(s.img) : newImg(); fixC(s); acOf(s); return s; }   // 舊版每週任務只記「全部完成」,已經領過的不再送

  // ---------- 每日任務、每週任務 ----------
  // 每日四個:贏一場、兩個輪流換的(這三個只算積分賽)、跟朋友連線打完一場。每週三個
  // 每日每完成一個給球隊經驗 QXP、送一般池 DAYTK.one 抽,完成三個再送菁英池 DAYTK.all 抽;每週每完成一個送菁英池 WEEKTK.one 抽,三個都完成再送菁英池 WEEKTK.all 抽
  const QXP = 80, QUEST = [["w", 1, "贏 1 場"], ["g", 3, "打完 3 場"], ["h", 10, "打出 10 支安打"], ["hr", 2, "打出 2 支全壘打"], ["r", 10, "得到 10 分"], ["pso", 8, "投出 8 次三振"], ["sb", 1, "盜壘成功 1 次"], ["w", 3, "贏 3 場"]].map(([k, n, t]) => ({ k, n, t }));
  const QNET = { k: "net", n: 1, t: "連線對戰 1 場" }, DAYTK = { one: 1, all: 1 }, WEEKTK = { one: 2, all: 5 }, QALL = 3, WEEK = [["g", 12, "打完 12 場"], ["w", 6, "贏 6 場"], ["q", 10, "每日任務 10 個"]].map(([k, n, t]) => ({ k, n, t }));
  const newDay = d => ({ d, v: {}, ok: [0, 0, 0, 0], all: 0 }), newWeek = k => ({ k, v: {}, ok: [0, 0, 0], all: 0 });
  // 打完一場後累計任務。o 是這場的數字;回傳這場拿到的抽卡次數 [[說明, 池, 次數, 是不是加碼], ...]
  function tally(s, o) {
    acOf(s);
    const v = s.td.v, w = s.tw.v, out = [], give = (t, k, n, more) => { s.tk[k] += n; out.push([t, k, n, !!more]); }, full = x => !x.all && x.ok.filter(Boolean).length >= QALL && (x.all = 1); Object.entries(o).forEach(([k, n]) => { v[k] = (v[k] || 0) + n; if (k === "g" || k === "w") w[k] = (w[k] || 0) + n; });
    quests(s.td.d).forEach((q, i) => { if (!s.td.ok[i] && (v[q.k] || 0) >= q.n) { s.td.ok[i] = 1; w.q = (w.q || 0) + 1; ac(s, "day"); s.xp += QXP; give(q.t, "g", DAYTK.one); } }); if (full(s.td)) give(`每日完成 ${QALL} 個`, "e", DAYTK.all, 1);
    WEEK.forEach((q, i) => { if (!s.tw.ok[i] && (w[q.k] || 0) >= q.n) { s.tw.ok[i] = 1; give("每週：" + q.t, "e", WEEKTK.one); } }); if (full(s.tw)) ac(s, "week"), give("每週全部完成", "e", WEEKTK.all, 1); return out;
  }
  // 跟朋友一起打完一場(對戰、搭檔積分賽都算,輸贏都有)送一般池 PALTK.g 抽;搭檔打贏電腦再送菁英池 PALTK.e 抽。要兩個人都登入 Google,由畫面那邊判斷。
  // 兩種各自一天一次(09:00 重置),記在每日任務 td.pg、td.pe,換日會一起清掉
  const PALTK = { g: 2, e: 1 };
  const palLeft = s => ({ g: s.td.pg ? 0 : PALTK.g, e: s.td.pe ? 0 : PALTK.e });
  function addPal(s, npcWin) { const l = palLeft(s), k = { g: l.g, e: npcWin ? l.e : 0 }; s.td.pg = 1; if (npcWin) s.td.pe = 1; s.tk.g += k.g; s.tk.e += k.e; return k; }
  function addNet(s) { const x0 = s.xp, qs = tally(s, { net: 1 }); return { qs, xp: s.xp - x0 }; }   // 連線對戰打完一場
  function quests(d) { const n = QUEST.length - 1, a = d % n, b = (a + 1 + Math.floor(d / n) % (n - 1)) % n; return [QUEST[0], QUEST[1 + a], QUEST[1 + b], QNET]; }
  const newRec = () => ({ w: 0, l: 0, d: 0, rs: 0, ra: 0, p: {} });  // 積分賽統計;p[球員] = 個人成績
  // 休假:RESTG 場積分賽不能上場,打完就回來,狀態一定是「好」;一直沒打的話,換日也會回來。c.rg 是還剩幾場(舊存檔沒有這個欄位,當作剩 1 場)
  const RESTG = 2, restLeft = c => c.r ? c.rg || 1 : 0, home = c => { if (!c.r) return false; c.r = 0; delete c.rg; c.c = 2; return true; };
  // 存檔的日期跑到未來(以前裝置時鐘調快過):拉回今天,已經拿到的不收回也不重送,明天起照常換日。now 要是伺服器時間,差一分鐘以內不算
  function fixClock(s, now) {
    now += 6e4; const d = dayKey(now), w = weekOf(d), y = dyWeek(now), k = seasonKey(now); let ch = false; const cap = (o, q, v) => { if (o && o[q] > v) { o[q] = v; ch = true; } };
    cap(s, "day", d); cap(s.td, "d", d); cap(s.tw, "k", w); cap(s.si, "d", d); cap(s.wk, "k", w); cap(s.dy, "k", y); if (s.dyp != null) cap(s, "dyp", y - 1); cap(s, "season", k); return ch;
  }
  const dayStart = d => d * DAY + HOUR;
  function daily(s, now, rnd) {                                      // 換日:補抽卡次數、重擲狀態、休假的人回來。回傳是否換日
    const d = dayKey(now), n = d - s.day; if (n <= 0) return false;
    if (dyWeek(dayStart(d)) !== dyWeek(dayStart(s.day))) fresh(s);   // 跨過週四 09:00:全部選手體力恢復
    s.day = d; s.tk.e = Math.max(s.tk.e, Math.min(DAILY.eMax, s.tk.e + DAILY.e * n)); s.tk.g = Math.max(s.tk.g, Math.min(DAILY.gMax, s.tk.g + DAILY.g * n));
    s.wd = 0; s.td = newDay(d); if (s.tw.k !== weekOf(d)) s.tw = newWeek(weekOf(d)); s.cards.forEach(c => { if (!home(c)) { const u = rnd(); c.c = u < .2 ? 0 : u < .75 ? 1 : 2; } });
    return true;
  }

  // ---------- 選秀會 ----------
  const POOL = { g: { n: "一般池", rate: [.7, .25, .05, 0] }, e: { n: "菁英池", rate: [0, .72, .25, .03] } }, PITY = 30, MAXCARDS = 1000;
  const rateOf = k => k === "e" && URSET.on ? URSET.rate : POOL[k].rate, urLeft = s => URSET.pity - (s.upn || 0);   // s.upn:連續幾抽沒有 UR,跟 SSR 的保底分開算
  // 慶祝 UR 開放:開放後七天內進遊戲,每個人送一次菁英池 10 抽。s.urg 記領過了
  const URGIFT = 10, urGiftOf = (s, now) => !s.urg && URSET.at(now) && now < URSET.open + 7 * 864e5, urGift = (s, now) => { if (!urGiftOf(s, now)) return 0; s.urg = 1; s.tk.e += URGIFT; return URGIFT; };
  function draw(s, pool, n, rnd) {
    if (s.tk[pool] < n || s.cards.length + n > MAXCARDS) return null;
    const out = [];
    for (let i = 0; i < n; i++) {
      const rt = rateOf(pool); let u = rnd(), r = 0; while (r < rt.length - 1 && u >= rt[r]) u -= rt[r++];
      if (pool === "g" && r > 2) r = 2;
      if (pool === "e") { s.pity++; if (r < 3 && s.pity >= PITY) r = 3; if (URSET.on) { s.upn = (s.upn || 0) + 1; if (s.upn >= URSET.pity) r = 4; if (r === 4) s.upn = 0; } if (r === 3) s.pity = 0; }
      if (pool === "g" && n >= 10 && i === n - 1 && !out.some(c => P(c).r > 0)) r = Math.max(r, 1);         // 十連保底一張 R
      const p = r === 4 ? pick(urNow(), rnd) : anyone(r, rnd), neu = !s.cards.some(c => c.p === p.i), c = addCard(s, p.i, 1); c.neu = neu; out.push(c);
    }
    s.tk[pool] -= n; s.pulls += n; return out;
  }

  // ---------- 成就:各個功能的累計紀錄,換季不歸零。達成後要自己到成就頁領 ----------
  // s.ac = { v 累計的數字, ok[種類] 領到第幾階 }。v 裡的 w、h、hr、pso、sb 只有以前各季的,這一季的從 s.rec 加上去(換季前 acEnd 併進來);
  // lg、col、star、lv 是最高紀錄,用掉卡片、換季降級都不會變少;好友對戰、指定對戰、抽卡直接用存檔原本就有的紀錄。隊徽領過沒有記在 s.bd.ok(以前收滿自動送,送過的一樣記在那裡)
  // 每項:[代號, 分頁, 名稱, 單位, 四階的目標, 四階的點數, 第四階送不送 UR]
  // 每項四階:前三階送菁英池 ACHTK 抽,第四階送 ACHTK[3] 抽,有寫 ur 的改送隨機一位 UR
  const ACHTK = [1, 2, 3, 5], ACH = [
    ["w", "g", "積分賽勝場", "場", [10, 50, 200, 500], [5, 15, 40, 100], 1], ["lg", "g", "升上聯盟", "", [1, 2, 3, 4], [5, 10, 20, 40]], ["run", "g", "積分賽連勝", "場", [3, 5, 10, 15], [5, 10, 30, 60]], ["zero", "g", "完封勝", "場", [1, 10, 50, 150], [5, 10, 25, 50]],
    ["h", "g", "安打", "支", [100, 500, 2000, 5000], [5, 10, 25, 50]], ["hr", "g", "全壘打", "支", [20, 100, 400, 1000], [5, 15, 40, 100], 1], ["pso", "g", "三振對手", "次", [50, 300, 1000, 2000], [5, 15, 40, 100], 1], ["sb", "g", "盜壘成功", "次", [10, 50, 200, 500], [5, 10, 25, 50]],
    ["vs", "p", "好友對戰", "場", [1, 10, 50, 200], [5, 10, 30, 80], 1], ["co", "p", "搭檔積分賽", "場", [1, 10, 50, 100], [5, 10, 25, 50]], ["wk", "p", "週末限定賽勝場", "場", [1, 10, 30, 100], [5, 10, 25, 60]], ["img", "p", "指定對戰勝場", "場", [1, 10, 50, 200], [5, 10, 25, 50]],
    ["dyb", "p", "全壘打大賽單次", "支", [5, 10, 15, 20], [5, 10, 25, 50]], ["dyh", "p", "全壘打大賽累計", "支", [30, 200, 800, 2000], [5, 10, 25, 50]], ["bp", "p", "練習戰", "場", [1, 10, 30, 100], [5, 5, 10, 20]], ["ref", "p", "推薦朋友", "位", [1, 3, 10, 20], [5, 10, 25, 50]],
    ["pull", "c", "選秀會抽卡", "次", [50, 300, 1000, 3000], [5, 10, 25, 60], 1], ["col", "c", "收集不同球員", "位", [50, 150, 300, 400], [5, 15, 40, 100], 1], ["fuse", "c", "合成", "次", [5, 30, 100, 300], [5, 10, 20, 40]], ["star", "c", "最高星數", "星", [2, 3, 4, 5], [5, 10, 30, 80]],
    ["lv", "c", "滿級球員", "位", [1, 3, 9, 20], [5, 10, 25, 50]], ["sign", "c", "簽到", "天", [7, 30, 60, 100], [5, 15, 30, 60], 1], ["day", "c", "完成每日任務", "個", [10, 50, 150, 400], [5, 10, 25, 50]], ["week", "c", "每週任務全完成", "週", [1, 4, 12, 30], [5, 15, 30, 60]]].map(([k, g, t, u, n, pt, ur]) => ({ k, g, t, u, n, pt, ur: !!ur }));
  const BADGEPT = { 1: 10, 2: 15, 3: 20, 4: 30, all: 100 }, ACHMAX = [...Object.values(BADGEPT), ...ACH.flatMap(q => q.pt)].reduce((a, b) => a + b), ACHALL = Object.keys(BADGEPT).length + ACH.reduce((a, q) => a + q.n.length, 0);   // 成就點數:都是 5 的倍數,越難越多;全部幾點、幾階
  const acRec = ["w", "h", "hr", "pso", "sb"], recSum = (s, k) => k === "w" ? s.rec.w : Object.values(s.rec.p).reduce((a, q) => a + (q[k] || 0), 0), sum3 = o => o ? (o.w || 0) + (o.l || 0) + (o.d || 0) : 0;
  // 舊存檔第一次用到時補算:歷季成績有記的(勝場、全壘打、盜壘),還有這一輪簽到、這週的週末賽、大賽、任務。要在數字變動之前叫
  function acOf(s) {
    if (!s.ac) { const f = k => (s.hist || []).reduce((a, z) => a + (z[k] || 0), 0), w = s.tw || {}, y = s.dy || {}; s.ac = { v: { w: f("w"), h: 0, hr: f("hr"), pso: 0, sb: f("sb"), lg: 0, run: 0, r0: 0, zero: 0, co: 0, wk: s.wk ? s.wk.w : 0, dyb: y.hr || 0, dyh: y.hr || 0, bp: 0, ref: 0, col: 0, fuse: 0, star: 0, lv: 0, sign: s.si ? s.si.n : 0, day: w.v && w.v.q || 0, week: w.all ? 1 : 0 }, ok: {} }; }
    return s.ac;
  }
  const ac = (s, k, n = 1) => { const v = acOf(s).v; v[k] = (v[k] || 0) + n; }, acTop = (s, k, n) => { const v = acOf(s).v; v[k] = Math.max(v[k] || 0, n); };
  const acRun = (s, win) => { const v = acOf(s).v; v.r0 = win ? (v.r0 || 0) + 1 : 0; acTop(s, "run", v.r0); };   // 連勝:輸球、和局、中途離開都會中斷
  function acSync(s) { const C = s.cards; acTop(s, "lg", Math.max(leagueOf(s.pts), s.up || 0, ...(s.hist || []).map(z => z.league || 0))); acTop(s, "col", new Set(C.map(c => c.p)).size); acTop(s, "star", C.reduce((a, c) => Math.max(a, starOf(c)), 0)); acTop(s, "lv", C.filter(c => lvOf(c) >= MAXLV).length); }
  const acEnd = s => { acSync(s); acRec.forEach(k => ac(s, k, recSum(s, k))); };
  const acV = (s, k) => k === "pull" ? s.pulls : k === "vs" ? sum3(s.vs) : k === "img" ? (s.imgRec ? s.imgRec.w : 0) : (s.ac.v[k] || 0) + (acRec.includes(k) ? recSum(s, k) : 0);
  // 每一列:v 現在的數字、n 這一階的目標、tk 送幾抽、ur 送不送 UR、i 領到第幾階、can 可以領、done 全部領完。g:b 隊徽、g 積分賽、p 其他玩法、c 養成
  function achs(s) {
    acSync(s); const a = s.ac, bo = s.bd && s.bd.ok || {}, bg = (k, v, n) => { const all = k === "all", done = all ? !!a.ok.ball : !!bo[k]; return { id: "b" + k, k, g: "b", v, n, tk: all && bo.all ? 0 : BADGE[k], ur: all, pt: BADGEPT[k], can: v >= n && !done, done }; };
    return [...Object.keys(CLUB).map(g => bg(g, badges(s, g).filter(Boolean).length, 6)), bg("all", badgeN(s), 24),
      ...ACH.map(q => { const v = acV(s, q.k), i = a.ok[q.k] || 0, m = q.n.length, done = i >= m, n = q.n[done ? m - 1 : i], ur = q.ur && i === m - 1; return { ...q, id: q.k, v, n, i, last: q.ur, ur, pt: q.pt[done ? m - 1 : i], tk: done || ur ? 0 : ACHTK[i], can: !done && v >= n, done }; })];
  }
  const achN = (s, g) => achs(s).filter(q => q.can && (!g || q.g === g)).length;
  // 領一階。回傳 { e 菁英抽, ur 拿到的 UR 卡 },不能領是 null;卡片滿了(MAXCARDS)就先不給領 UR
  function claim(s, id, rnd) {
    const q = achs(s).find(x => x.id === id); if (!q || !q.can || (q.ur && s.cards.length >= MAXCARDS)) return null;
    if (q.g === "b") { s.bd.ok = s.bd.ok || {}; s.bd.ok[q.k] = 1; if (q.k === "all") s.ac.ok.ball = 1; } else s.ac.ok[q.k] = q.i + 1; s.tk.e += q.tk; const out = { e: q.tk, ur: [] };
    if (q.ur) { const p = pick(urNow().length ? urNow() : URS.filter(u => u.open === URSET.open), rnd), neu = !s.cards.some(c => c.p === p.i), c = addCard(s, p.i, 1); c.neu = neu; out.ur.push(c); } return out;
  }
  function claimAll(s, rnd) { const o = { e: 0, ur: [] }; achs(s).forEach(q => { for (let r; (r = claim(s, q.id, rnd)); ) { o.e += r.e; o.ur.push(...r.ur); } }); return o; }   // 一次領完,同一種連過好幾階也一起
  // 成就點數:達成就算,不用等領取。回傳 { pts, n 達成幾階 };只會變多,換季不歸零
  function achPt(s) {
    let pts = 0, n = 0; achs(s).forEach(q => { if (q.g === "b") { if (q.v >= q.n) { pts += q.pt; n++; } return; } const o = ACH.find(x => x.k === q.k); o.n.forEach((v, i) => { if (q.v >= v) { pts += o.pt[i]; n++; } }); }); return { pts, n };
  }
  const achUr = s => s.ac ? (s.ac.ok.ball ? 1 : 0) + ACH.filter(q => q.ur && s.ac.ok[q.k] >= q.n.length).length : 0;   // 成就送過幾位 UR,存檔檢查要扣掉

  // ---------- 存檔檢查 ----------
  // 只抓「照正常方式玩絕對不可能出現」的資料,上限都留很寬,寧可漏抓也不能誤鎖。回傳代碼,沒問題是空字串。
  // now 要是伺服器時間。舊版的合成規則不一樣(同一人合成、星數相加),所以星數只檢查到「每顆星至少用掉一張卡」
  const OPENED = Date.UTC(2026, 11, 23), GAMEDAY = 312;               // 遊戲開始的日子;一天不睡覺最多打幾場(一場最快 277 秒)
  // 遊玩時間:只算比賽裡真的有在操作的時間(兩次操作隔超過 IDLE 秒,超過的不算,掛著不動不會累積)。s.pt[第幾個小時] = 秒數,留三天
  // 24 小時內操作滿 18 小時,或 72 小時內滿 45 小時,就不像一個人在玩
  const IDLE = 60, LONG = [[24, 18 * 3600], [72, 45 * 3600]], hourOf = t => Math.floor(t / HOUR);
  function played(s, sec, now) {
    const h = hourOf(now), o = s.pt = s.pt || {}; Object.keys(o).forEach(k => { if (k <= h - 72 || k > h) delete o[k]; }); o[h] = Math.min(3600, Math.round((o[h] || 0) + sec)); return tooLong(s, now);
  }
  function tooLong(s, now) { const h = hourOf(now), o = s.pt || {}; return LONG.some(([n, max]) => Object.keys(o).reduce((a, k) => a + (k > h - n && k <= h ? +o[k] || 0 : 0), 0) >= max); }
  // 節奏:連續 n 次間隔都跟平均差不到 tol 毫秒就是固定頻率(真人的手做不到)。回傳的函式每次給一個間隔,達到了回傳 true
  function rhythm(n, tol) { let k = 0, sum = 0; return d => { if (k && Math.abs(d - sum / k) <= tol) { k++; sum += d; } else { k = 1; sum = d; } return k >= n; }; }
  const TAPS = [120, 12], GAPS = [20, 300];                          // 操作:連續 120 下差不到 0.012 秒;開下一場:連續 20 次差不到 0.3 秒
  function audit(s, now) {
    if (s.fl) return String(s.fl).slice(0, 2);                       // 遊玩時間(E1)、固定節奏(E2)、程式操作(E3):記在存檔裡,等管理員處理
    const int = (v, max = 1e9) => Number.isInteger(v) && v >= 0 && v <= max, days = Math.max(0, now - OPENED) / DAY + 1, sum = (l, f) => l.reduce((a, c) => a + f(c), 0), C = s.cards, r = s.rec;
    if (![s.nid, s.pulls, s.pts, s.tk.g, s.tk.e, r.w, r.l, r.d].every(v => int(v)) || !(s.xp >= 0 && s.xp < 1e9)) return "A1";                       // 不是正常的數字
    if (C.length > MAXCARDS + 50 || C.some(c => !int(c.id, s.nid) || !c.id || !int(c.s, MAXSTAR) || !int(c.l, MAXLV) || !(c.x >= 0)) || new Set(C.map(c => c.id)).size !== C.length) return "B1";   // 卡片編號、星數、等級
    if (s.hist.length < 12 && s.nid > 21 + s.pulls + s.hist.length * 2 + achUr(s)) return "B2";                      // 卡片比抽過的還多
    if (sum(C, starOf) > s.nid) return "B3";                         // 星數比拿過的卡還多
    const ur = C.filter(c => P(c).r === 4); if (ur.some(c => !urOpen(P(c), now))) return "B4";                  // 還沒開放就有 UR
    if (sum(ur, c => 3 ** (starOf(c) - 1)) > 8 + s.pulls * .06 + achUr(s) || C.filter(c => P(c).r === 3).length > 15 + s.pulls * .25) return "B5";   // UR、SSR 比抽卡次數能抽到的多太多
    if (s.pulls + s.tk.g + s.tk.e > 1000 + days * 1500) return "C1"; // 抽卡次數
    if (s.xp + sum(C, spent) > 2e4 + days * 15e4) return "C2";       // 經驗
    if (r.w > 60 + Math.max(0, now - Math.max(OPENED, seasonEnd(s.season - 1))) / DAY * GAMEDAY || s.pts > 1200 + r.w * 35 + r.d * 5) return "D1";                      // 勝場、積分
    const t = teamStat(r), g = r.w + r.l + r.d; return (t.hr || 0) > g * 30 || (t.sb || 0) > g * 30 ? "D2" : "";
  }

  // ---------- 合成 ----------
  const inLine = (s, id) => Object.values(s.line).includes(id) || !!s.frl && Object.values(s.frl.line).includes(id);   // 積分賽陣容,或另外排過的好友、練習陣容
  // 升星:主卡 + 兩張材料 → 主卡多一星,最高五星。材料要同稀有度、同星數,哪一位球員都可以;稀有度不會變
  // 所以每多一星要三倍的卡:二星 3 張、三星 9 張、四星 27 張、五星 81 張。材料練過的經驗退回球隊經驗
  const STARN = 3, starOf = c => c.s || 1, isMat = (s, a, c) => c !== a && P(c).r === P(a).r && starOf(c) === starOf(a) && !inLine(s, c.id) && !c.lk;   // lk:玩家鎖定的卡不能當材料(當主卡可以,主卡不會消失)
  function lock(s, id) { const c = s.cards.find(x => x.id === id); if (!c) return null; if (c.lk) delete c.lk; else c.lk = 1; return !!c.lk; }
  // N、R、SR、SSR(rar 0~3)一鍵合成:湊得到三星就做三星,不然做二星,都不行是 null。主卡先挑玩家選的球隊、有先發的、星數高的;材料先用別隊的,SR、SSR 再挑有重複的,盡量不用掉唯一一張。只算不動存檔,steps 照順序交給 starUp
  function autoN(s, rar = 0) {
    const own = c => P(c).t === s.team ? 1 : 0, on = new Set(s.cards.filter(c => inLine(s, c.id)).map(c => c.id)), n = s.cards.filter(c => P(c).r === rar), pw = new Map(n.map(c => [c, power(c)])), cnt = {}, dup = c => rar > 1 && cnt[c.p] > 1 ? 1 : 0; n.forEach(c => { cnt[c.p] = (cnt[c.p] || 0) + 1; }); const w = [1, 2].map(k => n.filter(c => starOf(c) === k && !on.has(c.id) && !c.lk).sort((x, y) => own(x) - own(y) || spent(x) - spent(y) || dup(y) - dup(x) || pw.get(x) - pw.get(y) || x.id - y.id));
    const main = n.sort((x, y) => own(y) - own(x) || on.has(y.id) - on.has(x.id) || starOf(y) - starOf(x) || pw.get(y) - pw.get(x) || x.id - y.id);
    for (const to of [3, 2]) for (const a of main) {
      if (starOf(a) >= to) continue; const one = w[0].filter(c => c !== a), two = to > 2 ? w[1].filter(c => c !== a).slice(0, 2) : [], low = starOf(a) === 1 ? 2 : 0, mk = to > 2 ? 2 - two.length : 0; if (one.length < low + mk * 3) continue;
      const use = one.slice(0, low + mk * 3), steps = [], top = two.slice(); let i = 0; if (low) { steps.push([a.id, [use[0].id, use[1].id]]); i = 2; }
      for (let k = 0; k < mk; k++, i += 3) { steps.push([use[i].id, [use[i + 1].id, use[i + 2].id]]); top.push(use[i]); } if (to > 2) steps.push([a.id, top.map(c => c.id)]);
      return { a, to, used: [...two, ...use], steps };
    }
    return null;
  }
  // 可以當材料的卡,最捨得用掉的排前面:沒練過的、有重複的、能力低的
  function mats(s, a) { const n = {}; s.cards.forEach(c => { n[c.p] = (n[c.p] || 0) + 1; }); return s.cards.filter(c => isMat(s, a, c)).sort((x, y) => spent(x) - spent(y) || (n[y.p] > 1) - (n[x.p] > 1) || power(x) - power(y) || x.id - y.id); }
  function starUp(s, id, ids) {
    const a = s.cards.find(c => c.id === id), l = [...new Set(ids)].map(k => s.cards.find(c => c.id === k)); if (!a || starOf(a) >= MAXSTAR || l.length !== STARN - 1 || !l.every(c => c && isMat(s, a, c))) return null; acSync(s); ac(s, "fuse");
    a.s = starOf(a) + 1; l.forEach(c => { s.xp += spent(c); }); s.cards = s.cards.filter(c => !l.includes(c)); return a;
  }

  // ---------- 隊伍 ----------
  const SLOTS = [...POS, "SP", "RP"];
  // 先發輪值:在積分賽先發過,投一休二:休 0 場就再先發只有 SPEN[3],休一場 SPEN[2],休兩場 SPEN[1],休三場全滿。c.f = 還要休幾場才全滿;同一位球員的每張卡都算。每週四 09:00 全部選手恢復(跟全壘打大賽同一個時間)
  // 後援不受影響;練習戰、週末賽、好友對戰不算也不扣。SPCUT:編隊算戰力時,累的先發扣幾分
  const SPEN = [100, 80, 40, 20], SPCUT = [0, 4, 24, 34], tiredOf = c => clamp(c && c.f | 0, 0, 3), spEn = c => SPEN[tiredOf(c)];
  // 打完一場積分賽:d 是自己那一隊(m.sides[me]),own 是搭檔賽時自己派上場的球員編號。同一位球員的每張卡一起累
  function tire(s, d, own) {
    const my = c => c && (!own || own.includes(c.p)), sp = d && my(d.sp) ? P(d.sp).who : -1, use = {}; if (d) d.bats.filter(my).forEach(b => { use[P(b).who] = BATEN[b.pos] || BATEN.on; });
    s.cards.forEach(c => {
      const w = P(c).who; if (P(c).pos === "P") { if (w === sp) c.f = 3; else if (c.f && !--c.f) delete c.f; return; }
      const e = clamp(batEn(c) + (use[w] ? -use[w] : c.r ? BATEN.rest : BATEN.off), 0, 100); if (e < 100) c.e = e; else delete c.e;
    });
  }
  const fresh = s => s.cards.forEach(c => { delete c.f; delete c.e; });
  // 開打前建議換誰:先發投手照 nextSP;累的打者(69 以下)換成沒在場上、體力 70 以上、換上去比較強的人。只算不動存檔
  function nextLine(s) {
    const out = [], b = nextSP(s), on = new Set(lineCards(s).filter(Boolean).map(c => P(c).who)); if (b) out.push({ k: "SP", a: s.cards.find(c => c.id === s.line.SP), b });
    POS.map(k => [k, s.cards.find(c => c.id === s.line[k])]).filter(([, a]) => a && tierOf(a)).sort((x, y) => batEn(x[1]) - batEn(y[1])).forEach(([k, a]) => {
      const c = s.cards.filter(c => !c.r && canPlay(P(c), k) && !tierOf(c) && !on.has(P(c).who)).sort((x, y) => slotScore(y, k) - slotScore(x, k))[0]; if (c && slotScore(c, k) > slotScore(a, k)) { on.add(P(c).who); out.push({ k, a, b: c }); }
    }); return out;
  }
  // 先發還沒恢復的話,建議換哪一位:沒在場上、體力比較多、扣掉疲勞後最強的投手。沒有更好的就是 null
  function nextSP(s) {
    const a = s.cards.find(c => c.id === s.line.SP); if (!tiredOf(a)) return null; const on = lineCards(s).filter(c => c && c !== a).map(c => P(c).who);
    return s.cards.filter(c => !c.r && P(c).pos === "P" && tiredOf(c) < tiredOf(a) && !on.includes(P(c).who)).sort((x, y) => slotScore(y, "SP") - slotScore(x, "SP"))[0] || null;
  }
  const canPlay = (p, slot) => slot === "SP" || slot === "RP" ? p.pos === "P" : slot === "C" ? p.pos === "C" : p.pos !== "P";   // 投手、捕手是專門的位置,別人不能站
  const posFit = (p, slot) => slot === "DH" || p.poss.includes(slot) ? 1 : .6;    // 不擅長的位置,守備剩六成
  const lineCards = s => SLOTS.map(k => s.cards.find(c => c.id === s.line[k]));
  const mates = (cards, t) => cards.filter(c => c && P(c).t === t).length;
  function slotScore(c, slot, team) {
    const o = stats(c), p = P(c), m = COND[condOf(c)].m * weak(c), b = p.t === team ? 7 : 0;
    return (p.pos === "P" ? slot === "SP" ? (o.vel + o.ctl) * .37 + o.sta * .26 : (o.vel + o.ctl) * .46 + o.sta * .08 : slot === "C" ? (o.pow + o.con) * .3 + o.spd * .07 + o.fld * .51 : (o.pow + o.con) * .36 + o.spd * .12 + (slot === "DH" ? 0 : o.fld * posFit(p, slot) * .34)) * m + b - (slot === "SP" ? SPCUT[tiredOf(c)] : 0) - (canPlay(p, slot) && p.pos !== "P" && posFit(p, slot) < 1 ? 6 : 0);
  }
  function autoLine(s, team) {
    const free = s.cards.filter(c => !c.r), L = {}, used = new Set(), cand = [];
    SLOTS.forEach(k => free.forEach(c => { if (canPlay(P(c), k)) cand.push([slotScore(c, k, team) + (k === "SP" ? 1 : 0) - (k === "DH" ? 1 : 0) + (k !== "DH" && P(c).pos === k ? 2 : 0), k, c]); }));
    cand.sort((a, b) => b[0] - a[0]).forEach(([, k, c]) => { if (!L[k] && !used.has(P(c).who)) { L[k] = c.id; used.add(P(c).who); } });
    // 再兩兩交換位置,總分變高就換,避免有人被擠到不擅長的位置
    const sc = (id, k) => { const c = s.cards.find(c => c.id === id); return canPlay(P(c), k) ? slotScore(c, k, team) : -999; }; for (let n = 0, ch = true; ch && n < 9; n++) { ch = false; POS.forEach((a, i) => POS.slice(i + 1).forEach(b => { if (L[a] && L[b] && sc(L[a], b) + sc(L[b], a) > sc(L[a], a) + sc(L[b], b) + .01) { [L[a], L[b]] = [L[b], L[a]]; ch = true; } })); }
    if (L.SP && L.RP && sc(L.RP, "SP") + sc(L.SP, "RP") > sc(L.SP, "SP") + sc(L.RP, "RP") + .01) [L.SP, L.RP] = [L.RP, L.SP];   // 體力好的去先發
    s.line = L;
    return autoBat(s);
  }
  // 排棒次:前兩棒跑速和技巧,三四五棒力量。st(x) 是這個人的能力(沒有人就回傳 null)
  function order(l, st) {
    l = l.slice(); const by = f => (a, b) => (st(b) ? f(st(b)) : 0) - (st(a) ? f(st(a)) : 0), lead = l.sort(by(o => o.spd + o.con)).splice(0, 2), core = l.sort(by(o => o.pow * 1.3 + o.con)); return [...lead, core[1], core[0], core[2], ...core.slice(3)].filter(Boolean);
  }
  function autoBat(s) { s.bat = order(POS, k => { const c = s.cards.find(c => c.id === s.line[k]); return c ? stats(c) : null; }); return s; }
  // 全隊戰力:每個人在那個位置的能力,包含狀態、擅不擅長、同隊加成
  const lineScore = s => { const L = lineCards(s); return Math.round(L.reduce((a, c, i) => a + (c ? slotScore(c, SLOTS[i]) * synergy(mates(L, P(c).t)) : 0), 0)); };
  // 放一張卡到位置;同一位球員不能同時上場兩張,原本在別的位置(或另一張同一人的卡在場上)就互換
  function setSlot(s, slot, id) {
    const c = s.cards.find(x => x.id === id); if (!c || c.r || !canPlay(P(c), slot)) return false;
    const get = k => s.cards.find(x => x.id === s.line[k]), who = P(c).who, old = s.line[slot], from = SLOTS.find(k => s.line[k] === id) || SLOTS.find(k => k !== slot && get(k) && P(get(k)).who === who), o = get(slot);
    s.line[slot] = id; if (from && from !== slot) {                  // 兩個位置的人互換,棒次跟著人走
      if (o && P(o).who !== who && canPlay(P(o), from)) s.line[from] = old; else delete s.line[from]; const i = s.bat.indexOf(slot), j = s.bat.indexOf(from); if (i >= 0 && j >= 0) [s.bat[i], s.bat[j]] = [s.bat[j], s.bat[i]];
    }
    if (!s.line.C) fillC(s); return true;
  }
  // 捕手的位置空著或站的不是捕手(以前可以),換成能上場的捕手裡最好的
  function fillC(s) {
    const a = s.cards.find(c => c.id === s.line.C); if (a && canPlay(P(a), "C")) return false; delete s.line.C; const on = lineCards(s).filter(Boolean).map(c => P(c).who), l = s.cards.filter(c => !c.r && P(c).pos === "C").sort((x, y) => slotScore(y, "C") - slotScore(x, "C")), c = l.find(c => !on.includes(P(c).who)) || l[0];
    if (c) setSlot(s, "C", c.id); return true;
  }
  // 舊存檔:不是捕手的人退下來。被換下的人補回捕手原本的位置;一位捕手都沒有就送開局那位
  function fixC(s) { const a = s.cards.find(c => c.id === s.line.C); if (!a || canPlay(P(a), "C")) return false; if (s.c2 && !s.cards.some(c => P(c).pos === "C")) { const p = PLAYERS.filter(p => p.t === s.team && p.start === p.r && p.pos === "C").sort((x, y) => x.r - y.r)[0]; addCard(s, p.i).lk = 1; } return fillC(s); }
  // 休假的人數限制:每個守備位置(投手也算一個)至少留 RESTMIN 位沒休假的。能兼守的人,他擅長的每個位置都算;同一位球員有好幾張卡只算一位
  // manOf:各位置現在有幾位,out 是當作已經休假的卡片 id。restGap:讓 id 也去休假的話,他的哪些位置會不夠;本來就不夠、但跟他無關的位置不會擋他
  const RESTMIN = 2, RESTPOS = ["P", ...POS.slice(0, 8)], postOf = p => p.pos === "P" ? ["P"] : p.poss;
  function manOf(s, out = []) { const o = Object.fromEntries(RESTPOS.map(k => [k, new Set()])); s.cards.forEach(c => { if (!c.r && !out.includes(c.id)) postOf(P(c)).forEach(k => o[k] && o[k].add(P(c).who)); }); RESTPOS.forEach(k => { o[k] = o[k].size; }); return o; }
  function restGap(s, id, out = []) { const c = s.cards.find(x => x.id === id), a = manOf(s, out), b = manOf(s, [...out, id]); return postOf(P(c)).filter(k => b[k] < a[k] && b[k] < RESTMIN); }
  // 召回:提前結束休假,狀態維持原樣(打完場數回來的才一定是「好」),不會自動排回先發
  function recall(s, id) { const c = s.cards.find(x => x.id === id); if (!c || !c.r) return false; c.r = 0; delete c.rg; return true; }
  function rest(s, id) { const c = s.cards.find(x => x.id === id); if (!c || c.r || restGap(s, id).length) return false; c.r = s.day; c.rg = RESTG; SLOTS.forEach(k => { if (s.line[k] === id) delete s.line[k]; }); return true; }
  function lineError(s) { const l = lineCards(s); const k = SLOTS.find((_, i) => !l[i]); return k ? "「" + (k === "SP" ? "先發投手" : k === "RP" ? "後援投手" : POSN[k]) + "」還沒有人" : l.some(c => c.r) ? "先發名單裡有人在休假" : ""; }
  // 好友對戰、練習用的陣容:s.frl = { line, bat },還沒另外排過就跟積分賽一樣。不看體力,休假中的人也能上場,所以每張卡都拿掉 e、f、r。
  // 回傳的東西可以直接交給 setSlot、autoLine、squad 這些函式;改完要存的話把 line、bat 放回 s.frl。卡片被合成掉或有人去休假而空著的位置,補目前最強的人
  function palTeam(s) {
    const z = s.frl || s, v = { name: s.name, team: s.team, line: {}, bat: z.bat.slice(), cards: s.cards.map(({ e, f, r, rg, ...c }) => c) }, on = new Set();
    SLOTS.forEach(k => { const c = v.cards.find(c => c.id === z.line[k]); if (c && canPlay(P(c), k) && !on.has(P(c).who)) { v.line[k] = c.id; on.add(P(c).who); } });
    SLOTS.forEach(k => { if (v.line[k]) return; let c = null, b = -1; v.cards.forEach(x => { if (!canPlay(P(x), k) || on.has(P(x).who)) return; const n = slotScore(x, k); if (n > b) { b = n; c = x; } }); if (c) { v.line[k] = c.id; on.add(P(c).who); } });
    return v;
  }
  // 出賽用的隊伍資料(也用來傳給連線對手、放到排行榜)
  const side = (s, rank) => { const sp = s.cards.find(x => x.id === s.line.SP), g = k => { const c = s.cards.find(x => x.id === s.line[k]); return { p: c.p, l: lvOf(c), s: starOf(c), c: rank ? condOf(c) : c.c, ...(rank && tierOf(c) ? { t: tierOf(c) } : {}), ...(rank && batEn(c) <= 30 ? { x: 1 } : {}) }; }; return { name: s.name, team: s.team, bats: s.bat.map(k => ({ pos: k, ...g(k) })), sp: { ...g("SP"), ...(rank && tiredOf(sp) ? { f: tiredOf(sp) } : {}) }, rp: g("RP") }; };   // rank:積分賽才帶疲勞;x:累到狀態固定是「差」
  // 比賽中換投手可以選的人(pen):先發、後援以外,沒休假的投手裡能力最好的 PENN 位,同一位球員只算一次。只有開打時才帶,排行榜和戰隊的 line 不放(Firestore 有限制長度)
  const PENN = 4, relief = c => { const o = eff(c, 0); return o.vel + o.ctl + o.sta * .17; };
  function penOf(s, rank) {
    const on = new Set(["SP", "RP"].map(k => s.cards.find(c => c.id === s.line[k])).filter(Boolean).map(c => P(c).who));
    return s.cards.filter(c => !c.r && P(c).pos === "P").sort((a, b) => slotScore(b, "RP") - slotScore(a, "RP")).filter(c => !on.has(P(c).who) && on.add(P(c).who)).slice(0, PENN).map(c => ({ p: c.p, l: lvOf(c), s: starOf(c), c: rank ? condOf(c) : c.c }));
  }
  const squad = (s, rank) => ({ ...side(s, rank), pen: penOf(s, rank) });
  // 比賽開始前:隊上有「安靜」就隨機挑兩位狀態不是「好」的球員變成最佳狀態(b:1,只有這場有效)。連線時由自己這邊挑好再傳給對方,兩邊才會一樣
  function ready(d, rnd) { const all = [...d.bats, d.sp, d.rp]; if (all.some(c => P(c).sk === "quiet")) { const l = all.filter(c => c.c !== 2 && !c.x); for (let n = 0; n < 2 && l.length; n++) Object.assign(l.splice(Math.floor(rnd() * l.length), 1)[0], { c: 2, b: 1 }); } return d; }
  function cleanSide(d) {                                            // 對手傳來的資料先檢查
    const card = c => c && Number.isInteger(c.p) && BY[c.p] && (BY[c.p].r < 4 || urOpen(BY[c.p])) ? { p: c.p, l: clamp(c.l | 0, 1, MAXLV), s: clamp(c.s | 0, 1, MAXSTAR), c: clamp(c.c | 0, 0, 2), ...(c.b && c.c === 2 ? { b: 1 } : {}), ...(c.t > 0 ? { t: clamp(c.t | 0, 1, 4) } : {}), ...(c.x ? { x: 1 } : {}) } : null;
    if (!d || !Array.isArray(d.bats) || d.bats.length !== 9) return null;
    const bats = d.bats.map(b => { const c = card(b); return c && POS.includes(b.pos) && P(c).pos !== "P" ? { pos: b.pos, ...c } : null; }), sp = card(d.sp), rp = card(d.rp); if (sp && tiredOf(d.sp)) sp.f = tiredOf(d.sp);
    if (bats.includes(null) || new Set(bats.map(b => b.pos)).size !== 9 || !sp || !rp || P(sp).pos !== "P" || P(rp).pos !== "P") return null;
    const on = new Set([P(sp).who, P(rp).who]), pen = (Array.isArray(d.pen) ? d.pen : []).slice(0, PENN).map(x => { const c = card(x); return c && x.o != null ? { ...c, o: x.o ? 1 : 0 } : c; }).filter(c => c && P(c).pos === "P" && !on.has(P(c).who) && on.add(P(c).who));
    return { name: String(d.name || "對手").slice(0, 10), team: clamp(d.team | 0, 0, 5), bats, sp, rp, pen };
  }

  // ---------- 搭檔賽:兩個人各派五人組成一隊,對電腦 ----------
  // 十個位子 = 第 1~9 棒加先發投手,隨機抽五個用 a 的人、另外五個用 b 的人,所以棒次不會重複(四棒一定是其中一個人的四棒)。後援投手由沒派先發的那一位出(剛好是同一個人就改用他的先發)。
  // 同一位球員不能上場兩次;守備位置重新分配,盡量抽到每個人都守擅長位置的組合。每張卡的 o:0 是 a 的、1 是 b 的
  function coTeam(a, b, rnd) {
    const S = [a, b], all = []; let best = null; for (let m = 0; m < 1024; m++) { const w = [...Array(10)].map((_, i) => m >> i & 1); if (w.reduce((t, x) => t + x) === 5) all.push(w); }
    while (all.length) {                                             // 252 種分法隨機排,第一個大家都守擅長位置的就用
      const w = all.splice(Math.floor(rnd() * all.length), 1)[0];
      const bats = POS.map((_, i) => ({ ...S[w[i]].bats[i], o: w[i] })), sp = { ...S[w[9]].sp, o: w[9] }, q = S[1 - w[9]], rp = { ...(P(q.rp).who === P(sp).who ? q.sp : q.rp), o: 1 - w[9] }, dup = 11 - new Set([...bats, sp, rp].map(c => P(c).who)).size;
      // 守備位置:每個人放到一個位置,總扣分最少(原本的位置 0、擅長 1、指定打擊 2、不擅長 50)
      const cost = bats.map(c => POS.map(k => k === c.pos ? 0 : k === "DH" ? 2 : posFit(P(c), k) === 1 ? 1 : k === "C" ? 5000 : 50)), D = Array(512).fill(1e9), F = Array(512); D[0] = 0;
      for (let m = 0; m < 511; m++) { let i = 0; for (let x = m; x; x &= x - 1) i++; for (let j = 0; j < 9; j++) if (!(m >> j & 1)) { const v = D[m] + cost[i][j], k = m | 1 << j; if (v < D[k]) { D[k] = v; F[k] = j; } } }
      const v = Math.floor(D[511] / 50) + dup * 100; if (!best || v < best.v) { for (let m = 511, i = 8; i >= 0; i--) { bats[i].pos = POS[F[m]]; m ^= 1 << F[m]; } best = { v, dup, bats, sp, rp }; } if (!v) break;
    }
    const on = new Set([best.sp, best.rp].map(c => P(c).who)), pen = S.flatMap((d, o) => [d.sp, d.rp, ...(d.pen || [])].map(({ f, ...c }) => ({ ...c, o }))).sort((x, y) => relief(y) - relief(x)).filter(c => !on.has(P(c).who) && on.add(P(c).who)).slice(0, PENN);   // 換投手可以選兩個人的投手
    return { name: (a.name + "＆" + b.name).slice(0, 17), team: a.team, bats: best.bats, sp: best.sp, rp: best.rp, pen };
  }
  // 房主把組好的兩隊傳給隊友,收到的人先檢查。npc 的卡用 lv 指定水準
  function cleanCo(d) {
    const own = d && Array.isArray(d.bats) && cleanSide(d); if (!own) return null; [[own.sp, d.sp], [own.rp, d.rp], ...own.bats.map((c, i) => [c, d.bats[i]])].forEach(([c, x]) => { if (d.npc != null) c.lv = clamp(+x.lv || 0, 1, 120); else c.o = x.o ? 1 : 0; }); if (d.npc != null) own.npc = clamp(d.npc | 0, 0, 4); own.name = String(d.name || "").slice(0, 17); return own;
  }

  // ---------- 積分賽 ----------
  // ez:玩家擊球判定(準心和時機)放寬幾倍,日本聯盟以下比較好打,畫面上看不出來(電腦打者、連線對戰沒有);lv:電腦球員的水準;eye/tim/aim:電腦打者選球、時機、瞄準的好壞
  const LEAGUE = [
    { n: "城市棒球聯盟", at: 0, lv: 34, ez: 1.2, eye: .35, tim: 84, aim: .58, win: 30, lose: 10 }, { n: "職棒聯盟", at: 300, lv: 48, ez: 1.1, eye: .5, tim: 77, aim: .54, win: 28, lose: 14 },
    { n: "日本聯盟", at: 700, lv: 58, ez: 1, eye: .62, tim: 71, aim: .5, win: 26, lose: 17 }, { n: "高階聯盟", at: 1200, lv: 69, ez: 1, eye: .74, tim: 66, aim: .46, win: 25, lose: 20 }, { n: "大聯盟", at: 1800, lv: 81, ez: 1, eye: .84, tim: 61, aim: .42, win: 25, lose: 22 }];
  const WINXP = [60, 80, 100, 130, 160], UPXP = [0, 150, 250, 350, 500];   // 贏一場、每季第一次升上這個聯盟,拿到的球隊經驗
  const leagueOf = pts => { let i = 0; LEAGUE.forEach((l, k) => { if (pts >= l.at) i = k; }); return i; };
  const NPCN = ["夜市", "巷口", "河濱", "港口", "山頂", "車站", "校門", "榕樹下", "菜市場", "燈塔"];
  // 有正式球隊的聯盟:電腦隊的隊名、球衣和隊徽(QB.TEAM 的代號 = 隊伍代號 + k)。順序跟 TEAMS 一樣,只借用那一隊的球員長相;沒列到的聯盟是「地名+隊名」
  // own:隊伍顏色跟玩家選的六隊相同,所以不會遇到自己那一隊
  const CLUB = { 1: { k: "P", own: 1, n: ["台中黃象", "台北赤龍", "桃園紅猿", "新北藍將", "高雄綠鷹", "台南橘獅"] }, 2: { k: "J", n: ["關西黃虎", "札幌戰士", "大阪鐵牛", "橫濱藍星", "福岡黑鷹", "東京巨兵"] },
    3: { k: "T", n: ["傑城大蝦", "羅城紅翼", "糖城牛仔", "德城鬥牛", "諾城海潮", "奧城彗星"] }, 4: { k: "M", n: ["密城釀手", "亞城勇者", "費城紅鐘", "洛城道騎", "坦帕陽光", "紐約洋雞"] } };
  // 積分賽抽對手。有正式球隊的聯盟是輪流,全部遇過才重複,順序記在存檔 s.foe(換聯盟就重排);其他聯盟隨機,不會抽到自己選的隊(also:搭檔的隊)
  // peek:只看下一隊是誰,不算遇過;隨機的聯盟回傳 null
  function nextFoe(s, lg, rnd, also, peek) {
    const C = CLUB[lg], me = C && !C.own ? -1 : s.team; if (me < 0) also = -1; if (C && s.foel !== lg) { s.foel = lg; s.foe = []; }
    const can = [0, 1, 2, 3, 4, 5].filter(t => t !== me && t !== also); if (!C) return peek ? null : can[Math.floor(rnd() * can.length)];
    let l = Array.isArray(s.foe) ? s.foe.filter(t => can.includes(t) || t === also) : [], i = l.findIndex(t => t !== also);
    if (i < 0) { const n = [0, 1, 2, 3, 4, 5].filter(t => t !== me && !l.includes(t)); for (let j = n.length - 1; j > 0; j--) { const k = Math.floor(rnd() * (j + 1)); [n[j], n[k]] = [n[k], n[j]]; } if (n[0] === s.foe1 && n.length > 1) n.push(n.shift()); l = [...l, ...n]; i = l.findIndex(t => t !== also); }
    if (peek) { s.foe = l; return l[i]; } const t = l.splice(i, 1)[0]; s.foe = l; s.foe1 = t; return t;
  }
  // 這一場還沒開打就離開:對手放回最前面,下一場還是遇到他
  function unFoe(s, lg, t) { if (CLUB[lg] && s.foel === lg && Array.isArray(s.foe)) s.foe = [t, ...s.foe.filter(x => x !== t)]; }
  function npcSide(lg, team, rnd, plain) {                           // plain:不用正式球隊的名字和球衣(全壘打大賽)
    // 聯盟越高,越常派出陣中最強的人;整體水準再平移到這個聯盟的 lv,所以遇到哪一隊難度都一樣
    const lv = LEAGUE[lg].lv, all = PLAYERS.filter(p => p.t === team && p.r === Math.min(p.top, lg)).map(p => [power({ p: p.i, lv }) + rnd() * (26 - lg * 4), p]).sort((a, b) => b[0] - a[0]).map(q => q[1]), used = new Set(), card = p => ({ p: p.i, lv: lv + Math.round(rnd() * 8 - 4), c: rnd() < .2 ? 0 : rnd() < .7 ? 1 : 2 });
    const bats = all.filter(p => p.pos !== "P"), ps = all.filter(p => p.pos === "P"), out = POS.map(k => { const p = bats.find(q => !used.has(q.who) && (k === "DH" || q.pos === k)) || bats.find(q => !used.has(q.who) && q.poss.includes(k)) || bats.find(q => !used.has(q.who)); used.add(p.who); return { pos: k, ...card(p) }; }), pt = [card(ps[0]), card(ps[1])];
    [out, pt].forEach(l => { const d = Math.round(l.reduce((a, c) => a + power(c) - c.lv, 0) / l.length); l.forEach(c => { c.lv -= d; }); });
    out.splice(0, 9, ...order(out, c => stats(c)));                 // 棒次跟真的球隊一樣:前兩棒上壘和跑速,三四五棒長打
    const nm = NPCN[Math.floor(rnd() * NPCN.length)] + TEAMS[team].n; const o = { name: CLUB[lg] && !plain ? CLUB[lg].n[team] : nm, team, bats: out, sp: pt[0], rp: pt[1] }; if (!plain) o.npc = lg; return o;
  }
  // 賽季結算:超過三個月就把成績存進歷史、發獎勵、降一級重新開始。回傳結算內容或 null
  const PRIZE = [{ g: 5 }, { g: 10 }, { g: 10, r: 2 }, { g: 15, r: 2, n: 2 }, { g: 20, r: 3 }];
  function settle(s, now, rnd) {
    const k = seasonKey(now); if (k <= s.season) return null; acEnd(s);
    const lg = leagueOf(s.pts), z = PRIZE[lg], played = s.rec.w + s.rec.l + s.rec.d, T = teamStat(s.rec), res = { season: s.season, league: lg, pts: s.pts, w: s.rec.w, l: s.rec.l, d: s.rec.d, avg: T.avg, era: T.era, hr: T.hr || 0, sb: T.sb || 0, cards: [], g: 0 };
    if (played) { res.g = z.g; s.tk.g += z.g; if (z.r) for (let i = 0; i < (z.n || 1); i++) { res.cards.push(addCard(s, anyone(z.r, rnd).i, 1)); } s.hist.unshift({ ...res, cards: undefined }); s.hist.length = Math.min(s.hist.length, 12); }
    s.season = k; s.up = Math.max(0, lg - 1); s.pts = LEAGUE[s.up].at; s.rec = newRec(); return played ? res : null;
  }
  // 主畫面站台的五個人(0 正中間、1 左、2 右、3 最左、4 最右)。s.show 是玩家自己排的,存球員編號,不存卡片(卡片會被合成掉);沒排過或已經沒有這個人的,用先發裡最強的補上
  function cast(s) {
    const who = p => P({ p }).who, have = new Set(s.cards.map(c => who(c.p))), used = new Set(), out = [0, 1, 2, 3, 4].map(i => { const p = (s.show || [])[i]; if (!BY[p] || !have.has(who(p)) || used.has(who(p))) return null; used.add(who(p)); return p; });
    const sort = l => l.sort((a, b) => power(b) - power(a)), rest = [...sort(lineCards(s).filter(Boolean)), ...sort(s.cards.slice())]; for (const c of rest) { const i = out.indexOf(null); if (i < 0) break; if (used.has(who(c.p))) continue; used.add(who(c.p)); out[i] = c.p; }
    return out.filter(p => p != null);
  }
  // 把球員放到第 i 個位置;他原本就在台上的話,兩個人互換
  function setCast(s, i, p) { const l = cast(s), who = q => P({ p: q }).who, j = l.findIndex(q => who(q) === who(p)); if (j === i) return false; if (j >= 0) l[j] = l[i]; l[i] = p; s.show = l; return true; }
  // 任務現在的進度,每日四個、每週三個。one:打完(g)或贏了(w)這一場就會完成
  function questNow(s) {
    const mk = (q, v, ok, wk) => ({ k: q.k, n: q.n, t: q.t, v: Math.min(q.n, v || 0), ok: !!ok, one: !ok && q.n - (v || 0) <= 1 && (q.k === "g" || q.k === "w") ? q.k : "", wk });
    return [...quests(s.td.d).map((q, i) => mk(q, s.td.v[q.k], s.td.ok[i], 0)), ...WEEK.map((q, i) => mk(q, s.tw.v[q.k], s.tw.ok[i], 1))];
  }
  // 現在打一場積分賽,贏或輸至少可以拿到幾抽(參加獎、靠這場就會完成的任務、升聯盟)。用複本試算,不會動到存檔
  function nextTk(s, win) {
    const z = JSON.parse(JSON.stringify({ td: s.td, tw: s.tw })); z.tk = { g: win ? PLAYTK.w : PLAYTK.l, e: 0 }; z.xp = 0; tally(z, { g: 1, w: win ? 1 : 0 });
    if (win) z.tk.e += UPTK * Math.max(0, leagueOf(s.pts + LEAGUE[leagueOf(s.pts)].win + 1) - s.up); return z.tk;
  }
  // 打完一場積分賽送一般池:贏 3 次,輸球、和局 2 次(中途離開沒有);升上新的聯盟送菁英池 10 次(跟升聯盟經驗一樣,同一季每個聯盟只送一次)
  const PLAYTK = { w: 3, l: 2, d: 2 }, UPTK = 10, REGTK = 5, REFTK = 1;   // REGTK:Google 註冊送的菁英池次數;REFTK:推薦成功,雙方各得到的菁英池次數
  function addResult(s, m, me, own, at) {   // own:搭檔賽時自己派上場的球員編號,個人成績只記自己的人;at:搭檔賽打的聯盟(比較高的那一位),積分照那個聯盟算,兩個人都拿完整一份
                                       // 積分賽打完:加減積分、累計個人成績
    const a = m.sides[me].score, b = m.sides[1 - me].score, lz = at == null ? leagueOf(s.pts) : at, lg = LEAGUE[lz], w = a > b ? "w" : a < b ? "l" : "d", before = s.pts;
    acRun(s, w === "w"); if (w === "w" && !b) ac(s, "zero"); if (own) ac(s, "co"); s.rec[w]++; s.rec.rs += a; s.rec.ra += b; s.pts = Math.max(0, s.pts + (w === "w" ? lg.win + Math.min(5, a - b) : w === "l" ? -lg.lose : 5));
    Object.entries(m.box[me]).forEach(([p, o]) => { if (own && !own.includes(+p)) return; const q = s.rec.p[p] = s.rec.p[p] || {}; Object.keys(o).forEach(k => { q[k] = (q[k] || 0) + o[k]; }); });
    // 經驗:上場的球員每人 GAMEXP(後援投手有上場投球才算);贏球、升聯盟、完成每日任務給球隊經驗
    const now = leagueOf(s.pts), xp0 = s.xp, lv = [], add = (t, n) => { s.xp += n; gets.push([t, n]); }, gets = [], tk = { g: PLAYTK[w], e: 0 };
    if (w === "w") add("贏球", WINXP[lz]); for (; s.up < now; s.up++) add("升上" + LEAGUE[s.up + 1].n, UPXP[s.up + 1]), tk.e += UPTK; s.tk.g += tk.g; s.tk.e += tk.e;
    lineCards(s).forEach((c, i) => { if (!c || (SLOTS[i] === "RP" && !m.box[me][c.p])) return; const n = gain(s, c, GAMEXP); if (n) lv.push(c); });
    { const d = m.sides[me], r = d.pit === "rp" && d.rp; if (r && (!own || own.includes(r.p)) && m.box[me][r.p] && !lineCards(s).some(c => c && c.p === r.p)) { const c = s.cards.filter(c => c.p === r.p).sort((x, y) => lvOf(y) - lvOf(x) || starOf(y) - starOf(x))[0]; if (c && gain(s, c, GAMEXP)) lv.push(c); } }   // 從名單外換上來投球的投手
    tire(s, m.sides[me].bats ? m.sides[me] : null, own);
    const bd = badge(s, m, me), o = {}, sum = k => Object.values(m.box[me]).reduce((t, o) => t + (o[k] || 0), 0); [["g", 1], ["w", w === "w" ? 1 : 0], ["r", a], ...["h", "hr", "sb", "pso"].map(k => [k, sum(k)])].forEach(([k, n]) => { o[k] = n; }); const qs = tally(s, o), back = s.cards.filter(c => c.r && (restLeft(c) > 1 ? (c.rg--, false) : home(c))).length;
    return { w, d: s.pts - before, up: now - leagueOf(before), tk, gets, lv, qs, bd, back, xp: s.xp - xp0 };
  }
  const div = (a, b) => b ? a / b : 0, fmtAvg = v => v >= 1 ? v.toFixed(3) : v.toFixed(3).slice(1);
  function rates(o) { const z = k => o[k] || 0; return { avg: div(z("h"), z("ab")), obp: div(z("h") + z("bb") + z("hbp"), z("ab") + z("bb") + z("hbp") + z("sf")), slg: div(z("h") + z("d2") + 2 * z("d3") + 3 * z("hr"), z("ab")), err: div(z("e"), z("ch")), sbp: div(z("sb"), z("sb") + z("cs")), era: div(z("er") * 9, z("out") / 3) * (z("out") ? 1 : 0) }; }
  function teamStat(rec) { const o = {}; Object.values(rec.p).forEach(q => Object.keys(q).forEach(k => { o[k] = (o[k] || 0) + q[k]; })); return { ...o, ...rates(o) }; }

  // ---------- 比賽 ----------
  const INN = 3, MERCY = 10, FP = { P: [0, 18], C: [0, -1.2], "1B": [20, 27.5], "2B": [10.5, 42.5], "3B": [-20.5, 28], SS: [-10.5, 43], LF: [-36, 82], CF: [0, 96], RF: [36, 81] };
  const BP = [[0, 0], [19.4, 19.4], [0, 38.8], [-19.4, 19.4], [0, 0]], fence = d => 98 + 22 * Math.cos(2 * d * Math.PI / 180);
  function newMatch(away, home) {
    const S = d => ({ ...d, score: 0, line: [], idx: 0, pit: "sp", en: spEn(d.sp), pn: 0, ip: 0, li: 1, pa: 0, abs: ABS, pen: d.pen || [], all: [...d.bats, d.sp, d.rp] });
    return { sides: [S(away), S(home)], inn: 1, half: 0, o: 0, b: 0, s: 0, bases: [null, null, null], over: false, box: [{}, {}], own: {}, eo: 0, led: 0 };   // led:這半局第一個打席打完了沒;own:每位跑者是誰的責任;eo:因為失誤少掉的出局數
  }
  // 比賽進度存成文字、讀回來(積分賽打到一半關掉遊戲,下次接著打)。all 跟 bats、sp、rp 要是同一批物件,讀回來時重接
  const packMatch = m => ({ ...m, sides: m.sides.map(d => ({ ...d, all: undefined })) });
  function loadMatch(d) {
    if (!d || !Array.isArray(d.sides) || d.sides.length !== 2 || !Array.isArray(d.bases) || !Array.isArray(d.box) || !(d.inn >= 1)) return null; const card = c => c && BY[c.p];
    if (!d.sides.every(x => Array.isArray(x.bats) && x.bats.length === 9 && x.bats.every(card) && card(x.sp) && card(x.rp) && x.bats[x.idx] && (x.pit === "sp" || x.pit === "rp"))) return null; d.sides.forEach(x => { x.pen = Array.isArray(x.pen) ? x.pen.filter(card) : []; x.all = [...x.bats, x.sp, x.rp]; }); return d;
  }
  const off = m => m.sides[m.half], def = m => m.sides[1 - m.half];
  const batter = m => off(m).bats[off(m).idx], pitcher = m => def(m)[def(m).pit];
  const bx = (m, sd, p) => m.box[sd][p] = m.box[sd][p] || {}, inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
  const effOf = (sd, c, press) => { const o = eff(c, mates(sd.all, P(c).t), press), k = P(c).sk; if (k === "kam") o.spd *= 1.15; if (k === "wall" && c.pos === "1B") { o.fld *= 1.15; o.con *= 1.1; } return o; };
  // 百萬球迷:這半局的第一個打席還沒打完(m.led 是空的),而且進攻的隊上有這個技能
  const fansOn = m => !m.led && off(m).bats.some(b => P(b).sk === "fans");
  // 左右投打:左右開弓的打者永遠站在投手的另一邊。左投對右打、右投對左打,打者比較看得清楚(力量、技巧 +3%),同一邊則 -3%
  const pitL = m => P(pitcher(m)).hand[0] === "L", batL = m => { const h = P(batter(m)).hand[1]; return h === "L" || (h === "S" && !pitL(m)); };
  function batStat(m) { const o = effOf(off(m), batter(m), (off(m).score < def(m).score ? .5 : 0) + (m.s === 2 ? .5 : 0)), L = batL(m), k = L === pitL(m) ? .97 : 1.03; o.pow *= k; o.con *= k; o.L = L; if (fansOn(m)) o.con *= 1.25; if (P(batter(m)).sk === "boom") { o.wide = 1.15; o.far = 1.15; } if (m.wk === "hr") o.fly = 1; if (m.wk === "big") o.con += 35; return o; }
  // 體力剩一半(from)以下開始掉球速和控球:球速照體力條等比例掉,剩四分之一少 10 公里左右,見底少 20 公里左右(PIT_STA.slow,能力值)、準確度剩不到一半,也容易失投。
  // 球速超過 99 的部分畫面上只算四分之一(soft),所以先換成畫面上的球速再扣,強投累了才一樣看得出來
  // 抗壓:落後、三壞球、壘上有人(得點圈更多)的時候才有影響,越緊張影響越大,抗壓最高、最低差 ±10% × PIT_MEN(打者是 10%)
  // 準確度:PIT_FAT 失投(低於 ref 才會有:球飄到正中間、變慢、好打),PIT_EDGE 電腦投手故意投壞球時離邊線多近
  // 體力:剩不到 PIT_STA.from 才開始掉(畫面上的體力條變黃),每一球消耗 mid,能力每差 99 點差 k,最後全部乘 fast。低體力大約第一局末開始掉,第二局見底;中等的第二局開始掉;高體力撐完三局
  // 後援投手上場時的體力是 RP_EN,先發撐得久才划算
  const PIT_STA = { from: 50, at: .6, mid: 2.4, k: 3.1, min: .9, fast: 1.15, slow: 47 }, PIT_MEN = 5, PIT_FAT = { ref: 75, p: .5, vel: 6, ez: .4 }, PIT_EDGE = 1, RP_EN = 55;
  function pitStat(m) { const d = def(m), o = effOf(d, pitcher(m), Math.min(1, (d.score < off(m).score ? .5 : 0) + (m.b === 3 ? .5 : 0) + (m.bases[1] != null || m.bases[2] != null ? .7 : m.bases[0] != null ? .4 : 0)) * PIT_MEN), f = clamp((PIT_STA.from - d.en) / PIT_STA.from, 0, 1); if (f) { const v = soft(o.vel) - PIT_STA.slow * f; o.vel = Math.max(Math.min(o.vel, 4), v > 99 ? 99 + (v - 99) * 4 : v); } o.ctl *= 1 - .65 * Math.pow(f, 1.05); if (fansOn(m)) o.ctl *= .9; if (m.wx && m.wx.r) o.ctl *= 1 - RAIN.ctl; o.tired = .55 * Math.pow(f, 1.25); return o; }
  // 天網:守外野才有。守備範圍用移動速度(kr)算,跟神威一樣;th 是回傳球速的倍數
  const OFS = ["LF", "CF", "RF"], netOn = c => P(c).sk === "net" && OFS.includes(c.pos);
  function fielder(m, k) { const d = def(m); if (k === "P") { const o = effOf(d, pitcher(m)); return { p: pitcher(m).p, fld: 40 + o.ctl * .3, spd: 45 }; } const c = d.bats.find(b => b.pos === k), o = effOf(d, c); return { p: c.p, fld: o.fld * posFit(P(c), k), spd: o.spd, kr: P(c).sk === "kam" ? 1.15 : netOn(c) ? 1.1 : 1, th: netOn(c) ? 1.4 : 1, of: OFS.includes(k) }; }
  const thr0 = f => 29 + 9 * f.fld / 99, thr = f => thr0(f) * (f.th || 1);   // 傳球速度(公尺/秒);thr0 不含天網,跑者照這個判斷要不要跑
  const runV = f => ((f.of ? 4.95 : 3.85) + 2.9 * (f.spd * .5 + f.fld * .5) / 99) * (f.kr || 1);                 // 守備員的平均移動速度(公尺/秒),外野手有距離可以加速
  // 投一球用掉的體力。比賽只有三局,一局當真實的三局算:體力普通的先發投 25 球左右(真實約 75 球)就快見底,體力好的能撐到第三局。
  // 壘上有人(固定式投球、壓力大)比較累,同一局投超過 15 球更累;局間休息會恢復一點
  function usePitch(m) {
    const d = def(m), o = effOf(d, pitcher(m)), on = m.bases; if (d.li !== m.inn) { if (d.ip) d.en = Math.min(100, d.en + 4); d.li = m.inn; d.ip = 0; } d.ip++;
    d.en = Math.max(0, d.en - Math.max(PIT_STA.min, PIT_STA.mid - PIT_STA.k * (o.sta / 99 - PIT_STA.at)) * PIT_STA.fast * (on[1] != null || on[2] != null ? 1.16 : on[0] != null ? 1.08 : 1) * (d.ip > 15 ? 1.25 : 1)); d.pn++; inc(bx(m, 1 - m.half, pitcher(m).p), "np");
  }
  const soft = v => v > 99 ? 99 + (v - 99) * .25 : v;                // 球速顯示和跑速:超過 99 之後只慢慢增加,不會超過真人的極限
  const kmh = (vel, type) => Math.round((118 + 42 * soft(vel) / 99) / PIT[type].mul);
  // 球飛到本壘的時間(毫秒):只看畫面上顯示的球速,同樣的時速在哪個聯盟、誰投的都一樣快。真人大約是 66000 / 時速,遊戲放慢成固定的倍數,讓人來得及反應
  const SPEED = 120000, travel = km => SPEED / km;
  // 投球落點:準確度越低越飄
  const scatter = (ctl, x, y, rnd) => { const s = .08 + .5 * Math.pow(1 - clamp(ctl, 0, 105) / 110, 1.2); return [x + gauss(rnd) * s, y + gauss(rnd) * s]; };
  // 好球帶:x、y 都在 ±1 之間就是畫面上的九宮格。照真實規則,球只要有一部分壓到格子就是好球,完全在格子外面一定是壞球。
  // ZX、ZY 是九宮格半寬、半高在畫面上的大小,畫面和判定共用;BALL 是球的半徑(跟真實比例差不多:球寬大約是本壘板的六分之一),比畫出來的小 1,判好球時一定看得到壓線
  const ZX = 60, ZY = 70, BALL = 10, offZone = (x, y) => hyp(Math.max(0, Math.abs(x) - 1) * ZX, Math.max(0, Math.abs(y) - 1) * ZY), inZone = (x, y) => offZone(x, y) <= BALL;
  // 球離「剛好壓到線」還差多少(畫面上的點數):正的是在外面沒碰到,負的是壓到多深。一點大約 0.365 公分(棒球直徑 7.3 公分)
  const gapZone = (x, y) => offZone(x, y) > 0 ? offZone(x, y) - BALL : -BALL - Math.min((1 - Math.abs(x)) * ZX, (1 - Math.abs(y)) * ZY), CM = 7.3 / (BALL * 2), NEAR = 10;
  // 主審跟真人一樣,很接近邊線的球偶爾會看錯(差不到半顆球才會,越接近越容易);這時候可以用 ABS 挑戰。每隊兩次,挑戰成功不扣次數
  // 捕手偷好球:守備好的捕手接得穩,邊線外的球比較常被判好球,壓線的好球也比較少被判成壞球;守備差的相反。fld 60 是中間,最多差 FRAME
  const ABS = 2, FRAME = .5, umpMiss = (pt, fld = 60) => .5 * clamp(1 - Math.abs(gapZone(pt.x, pt.y)) / NEAR, 0, 1) * (1 + (inZone(pt.x, pt.y) ? -1 : 1) * FRAME * clamp((fld - 60) / 40, -1, 1)), wrong = (pt, ev) => (ev.k === "strike") !== inZone(pt.x, pt.y);
  const absSide = (m, ev) => ev.k === "strike" ? m.half : 1 - m.half;   // 這個判決對誰不利,誰才可以挑戰
  const flip = ev => { const o = { ...ev, k: ev.k === "strike" ? "ball" : "strike" }; delete o.d3; return o; };
  // 打者站的位置(離好球帶中線幾點)和身體靠本壘那一側的輪廓:[畫面高度, 身體伸到多遠],照畫出來的人量的。畫面和觸身球判定共用
  const BATX = 158, BODY = [[294, 0], [298, 20], [308, 39], [328, 52], [343, 60], [348, 66], [353, 58], [360, 50], [408, 50], [418, 42], [428, 28], [468, 26], [480, 35], [498, 46], [500, 0]];
  const edge = y => { if (y <= 294 || y >= 500) return -99; const i = BODY.findIndex(b => b[0] >= y), a = BODY[i - 1] || BODY[0], b = BODY[i]; return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0] || 1); };
  // 球會不會打到人:球和身體重疊幾點,0 以下是沒碰到。L 左打(站在右邊)
  const bodyHit = (x, y, L) => { let o = -99; for (let d = -BALL; d <= BALL; d += 2) o = Math.max(o, (L ? x : -x) * ZX + Math.sqrt(BALL * BALL - d * d) - (BATX - edge(350 + y * ZY + d))); return o; };
  // 記下整個比賽狀態、還原(挑戰次數不還原)
  const SNAP = ["inn", "half", "o", "b", "s", "bases", "over", "box", "own", "eo", "inf", "hb", "led"], SIDE = ["score", "line", "idx", "pit", "en", "pn", "ip", "li", "pa", "rp", "pen"], copy = v => v === undefined ? v : JSON.parse(JSON.stringify(v)), pickK = (o, l) => Object.fromEntries(l.map(k => [k, copy(o[k])]));
  const snap = m => ({ m: pickK(m, SNAP), s: m.sides.map(d => pickK(d, SIDE)) }), back = (m, z) => { Object.assign(m, pickK(z.m, SNAP)); m.sides.forEach((d, i) => { Object.assign(d, pickK(z.s[i], SIDE)); d.all = [...d.bats, d.sp, d.rp]; }); };
  const cursorR = (con, big, ez, wide) => (.5 + .5 * con / 99) * (big ? .68 * (wide || 1) : 1) * (ez || 1);   // wide:重砲,只放大強打的準心
  // 重砲:強打準心 wide 倍、飛行距離 far 倍。全壘打大賽(dy)兩樣都不算,同一週的紀錄才能比;短打、擦成界外的也不算

  // 揮棒:dt 揮棒時間差(毫秒,負 = 太早),cx,cy 準心,bx,by 球的位置。回傳 null(揮空)或 { ev, la, dir }
  // 球速對飛行距離的影響(只看畫面上的球速 km):打得一樣正,每快 10 公里大約遠 1.5%,慢的近一點。ref 大約是整場的平均球速,所以整體的全壘打數不變。
  // 距離大約跟擊球初速的 1.7 次方成正比,所以初速每公里只差 k。短打、擦成界外的球不算;全壘打大賽也不算,同一週的紀錄才能比
  const HITV = { ref: 140, k: .0009 }, hitV = km => km ? 1 + (km - HITV.ref) * HITV.k : 1;
  // 球種和落點對擊球的影響。la:各球種的仰角差(度),負的容易滾地,直球容易打高;low:高低,球越低仰角越小(y 往下為正);jam:內角球打在握把附近,最多少幾成力道;
  // 滾地球比例大約是直球 35%、滑球 44%、變速和曲球 50%、伸卡和指叉 53%。短打、全壘打大賽不受影響
  const PITLA = { FB: 3, SL: -2, CB: -4.5, CH: -4.5, FK: -5.5, SK: -5.5 }, LOC = { low: 4.5, jam: .12 };
  const pitLa = pt => pt ? (PITLA[pt.type] || 0) - clamp(pt.y, -1.3, 1.3) * LOC.low : 0, pitJam = (pt, L) => pt ? 1 - LOC.jam * clamp(((L ? pt.x : -pt.x) - .4) / .7, 0, 1) : 1;
  function contact(h, bat, rnd, km, pt) {
    if (h.bunt) return buntHit(h, bat, rnd);
    const r = cursorR(bat.con, h.big, h.ez, h.dy ? 1 : bat.wide), W = (118 + 34 * bat.con / 99) * (h.ez || 1), d = hyp(h.cx - h.bx, h.cy - h.by) / r, t = h.dt / W, q0 = 1 - Math.sqrt(d * d * .8 + t * t), q = q0 > .6 ? .6 + (q0 - .6) * .35 : q0, g = bat.L ? -1 : 1; if (q0 <= 0) return null;
    // 沒有打正就容易擦成界外球;打得越準、技巧越好,越能打進場內
    if (rnd() < clamp(FOUL[0] - FOUL[1] * q0, .06, .85) * (1.15 - .3 * bat.con / 99) * (h.dy ? DERBY.foul : 1)) return { q, ev: 15 + rnd() * 24, la: -10 + rnd() * rnd() * 95, dir: ((t * g < 0) === (rnd() < .7) ? -1 : 1) * (48 + 115 * rnd()) };
    const loose = 1.25 - .75 * clamp(bat.con / 99, 0, 1.1);          // 打擊技巧低:方向、仰角比較散(界外球、滾地球多)
    if (h.dy) return { q, ev: (21 + 26 * Math.pow(q, .6)) * (DERBY.base + DERBY.gap * bat.pow / 99) * (h.big ? 1.12 : 1) * DERBY.ev, la: DERBY.la + (h.cy - h.by) / r * 24 + gauss(rnd) * 9 * loose, dir: (t * 40 - 4) * g + h.bx * 5 + gauss(rnd) * 9 * loose };   // 全壘打大賽:球比較容易往上飛、飛得遠
    // 方向:太早揮會拉向自己站的那一側(右打往左外野、左打往右外野),太晚揮推向反方向
    return { q, far: bat.far || 1, ev: hitV(km) * pitJam(pt, bat.L) * (21 + 26 * Math.pow(q, .6)) * (.79 + .27 * bat.pow / 99) * (h.big ? 1.12 : 1) * (bat.fly ? 1.06 + .16 * (1 - clamp(bat.pow, 0, 99) / 99) : 1), la: 11 + pitLa(pt) + (bat.fly ? 5 : 0) + (h.cy - h.by) / r * 36 + gauss(rnd) * 13 * loose + (h.big ? 5 : 0), dir: (t * 66 - 5) * g + h.bx * 5 + gauss(rnd) * 10 * loose };
  }
  // ---------- 全壘打大賽:十個出局數內比全壘打數,同數比最遠距離。球都進好球帶,打得越多球越快、越會變化;跟聯盟無關,大家遇到的球一樣 ----------
  // prize:一次打到幾支送的抽數,每週各送一次,打越多拿到的級數越多;top:每週前三名另外送的菁英池次數。ez:準心和時機放寬;base、gap:力量的底和差距
  const DERBY = { outs: 10, foul: .3, ev: 1, la: 26, ez: 1.25, base: 1.02, gap: .16, prize: [[1, "g", 1], [3, "g", 2], [5, "g", 3], [8, "g", 4], [12, "e", 2], [16, "e", 3], [20, "e", 5]], top: [10, 6, 4] };
  function derbyPitch(n, rnd) {
    const ty = n < 5 || rnd() < .55 ? "FB" : (n < 10 ? ["CH", "SL"] : Object.keys(PIT).filter(k => k !== "FB"))[Math.floor(rnd() * (n < 10 ? 2 : Object.keys(PIT).length - 1))], vel = clamp(28 + n * 3.2 + rnd() * 8, 0, 99), w = Math.min(.85, .4 + n * .03);
    return { type: ty, x: (rnd() * 2 - 1) * w, y: (rnd() * 2 - 1) * w, hb: 0, tired: 0, vel, km: kmh(vel, ty) };
  }
  // 這一週的紀錄(up:已經送上排行榜)。換週就重新開始,上一週有上榜的話記在 dyp,等查完名次、領完前三名的獎再刪
  function derbyOf(s, now) { const k = dyWeek(now); if (s.dy && s.dy.k < k && s.dy.up) s.dyp = s.dy.k; if (!s.dy || s.dy.k !== k) s.dy = { k, hr: 0, far: 0, p: null, ok: DERBY.prize.map(() => 0), n: 0 }; return s.dy; }
  function derbyEnd(s, now, o) {                                     // o:{ hr, far, p }。回傳 { best, gets }
    acOf(s); const d = derbyOf(s, now), best = o.hr > 0 && (o.hr > d.hr || (o.hr === d.hr && o.far > d.far)), gets = []; d.n++; ac(s, "dyh", o.hr); acTop(s, "dyb", o.hr); if (best) Object.assign(d, { hr: o.hr, far: o.far, p: o.p, up: 0 });
    if (!o.hr) return { best: false, gets }; DERBY.prize.forEach(([n, k, v], i) => { if (!d.ok[i] && o.hr >= n) { d.ok[i] = 1; s.tk[k] += v; gets.push([n, k, v]); } }); return { best, gets };
  }
  const AIM = .79, OZ = .7, FOUL = [.8, .74];
  // 短打:只要準心對到球就會碰到。準心偏左、偏右決定往哪一邊滾,準心太低會點成小飛球
  function buntHit(h, bat, rnd) {
    const r = (.62 + .42 * bat.con / 99) * (h.ez || 1), x = (h.cx - h.bx) / r, y = (h.cy - h.by) / r, d = hyp(x, y); if (d > 1) return null;
    if (rnd() < (.12 + .45 * d) * (1.25 - .4 * bat.con / 99)) return { bunt: 1, q: .2, ev: 12 + rnd() * 5, la: 20, dir: (x < 0 ? -1 : 1) * (52 + 50 * rnd()) };
    if (y > .3 && rnd() < y * .75) return { bunt: 1, pop: 1, q: .2, ev: 9.5 + rnd() * 3, la: 57 + rnd() * 14, dir: x * 30 + gauss(rnd) * 14 };
    return { bunt: 1, q: .5, ev: 10.4 + rnd() * 3 + d * 3.4, la: -12, dir: clamp((Math.abs(x) < .1 ? (rnd() < .5 ? -24 : 24) : x * 60) + gauss(rnd) * 9, -43, 43) };
  }
  // 電腦要不要短打:一個打席決定一次。無人出局、壘上有人、比數接近,輪到力量小的打者時比較常用;腳程快的偶爾突襲
  const squeeze = m => m.bases[2] != null;
  function npcBunt(m, rnd) {
    const key = [m.inn, m.half, off(m).idx, off(m).score].join(); if (!m.bk || m.bk.key !== key) { const b = batStat(m), df = off(m).score - def(m).score, on = m.bases[0] != null || (m.bases[1] != null && m.bases[2] == null), i = off(m).idx; m.bk = { key, on: rnd() < (m.o === 0 && on && Math.abs(df) <= 2 && b.pow < b.con + 12 ? (i > 5 || i === 1 ? .34 : i > 1 && i < 5 ? .03 : .14) : m.o < 2 && m.bases.every(x => x == null) && b.spd > b.pow + 10 ? .06 : m.o < 2 && squeeze(m) && Math.abs(df) <= 2 && b.pow < b.con + 12 ? .18 : 0) }; }
    return m.bk.on && m.s < 2;
  }
  // 電腦打者追打壞球的機率。剛出好球帶(k = 1.17)最容易揮,越遠越不揮;兩好球要保護,三壞球會忍;聯盟越高選球越好。
  // 變化球往下掉、滑球往外跑,一開始看起來像好球,比較容易騙到人。整體大約兩成五,跟大聯盟(28%)差不多
  const CHASE = { base: .36, two: .17, b3: -.14, far: .5, eye: .2, low: .17, away: .1, high: .05 };
  function chaseP(m, pt, lg) {
    const k = Math.max(Math.abs(pt.x), Math.abs(pt.y)), brk = pt.type !== "FB" && pt.type !== "SK", out = (batL(m) ? -pt.x : pt.x) > 1;
    return clamp(CHASE.base + (m.s === 2 ? CHASE.two : m.b === 3 ? CHASE.b3 : 0) - (k - 1.17) * CHASE.far - LEAGUE[lg].eye * CHASE.eye + (brk && pt.y > 1 ? CHASE.low : 0) + (pt.type === "SL" && out ? CHASE.away : 0) + (pt.type === "FB" && pt.y < -1 ? CHASE.high : 0), .02, .7);
  }
  // 電腦打者:要不要揮、揮在哪
  function npcSwing(m, pt, lg, rnd) {
    if (pt.po) return null;
    if (npcBunt(m, rnd)) return Math.max(Math.abs(pt.x), Math.abs(pt.y)) < 1.25 || squeeze(m) ? { bunt: 1, cx: pt.x + gauss(rnd) * .27, cy: pt.y + gauss(rnd) * .24 - .1, bx: pt.x, by: pt.y, dt: 0 } : null;
    const L = LEAGUE[lg], b = batStat(m), k = Math.max(Math.abs(pt.x), Math.abs(pt.y)), two = m.s === 2, z = inZone(pt.x, pt.y);
    const p = z ? .66 + (two ? .22 : 0) + (m.b === 3 && !two ? -.25 : 0) : chaseP(m, pt, lg); if (rnd() > p) return null;
    const hard = 1 + (pt.vel - 60) / 260 + (pt.type === "FB" ? 0 : .14) - (pt.tired || 0) * .9 + (z ? 0 : clamp(k - 1, .1, .8) * OZ), con = 1.22 - .42 * b.con / 99;
    return { cx: pt.x + gauss(rnd) * L.aim * con * hard * AIM, cy: pt.y + gauss(rnd) * L.aim * con * hard * AIM + .04, dt: gauss(rnd) * L.tim * con * hard * AIM + (pt.type === "CH" || pt.type === "CB" ? -22 : 0), big: b.pow > b.con + 8 && rnd() < .35, bx: pt.x, by: pt.y };
  }
  // 選球種和落點:電腦投球、玩家的「自動」都用這個
  function aimPitch(m, lg, rnd) {
    const c = pitcher(m), ty = P(c).types, type = rnd() < .45 ? ty[0] : ty[Math.floor(rnd() * ty.length)], waste = m.s === 2 && m.b < 3 ? .56 : m.b === 3 ? .24 : .46;
    let x = (rnd() * 2 - 1) * (.55 + lg * .1), y = (rnd() * 2 - 1) * (.55 + lg * .1); const g = (clamp((pitStat(m).ctl - 40) / 60, 0, 1) - .5) * PIT_EDGE, off1 = () => 1.2 - .1 * g + rnd() * (.4 - .3 * g);   // 越準,壞球越貼著邊線,打者越容易追打
    if (rnd() < waste) { if (rnd() < .5) x = (rnd() < .5 ? -1 : 1) * off1(); else y = (rnd() < .6 ? 1 : -1) * off1(); }
    return { type, x, y };
  }
  function npcPitch(m, lg, rnd) { const a = aimPitch(m, lg, rnd); return makePitch(m, a.type, a.x, a.y, rnd); }
  // 投手累了:球速、準度下降,也會失投到好球帶中間
  // hb:球往打者身上飛的時候躲不躲得開(越深越難躲)。出手時就決定,這樣畫面才能先閃開或被打到
  // 外吊球:一壘有人時,故意把直球投到離打者很遠的外側,捕手先站出去接,可以很快傳二壘。代價是多一個壞球
  const POUT = .32, canOut = m => m.bases[0] != null;                    // POUT:跑者盜壘成功率少多少
  function pitchOut(m, rnd) { const p = makePitch(m, "FB", 0, 0, rnd); return { ...p, x: (batL(m) ? -1 : 1) * (1.86 + rnd() * .1), y: -.42 + rnd() * .2, hb: 0, po: 1 }; }
  // 同一位投手同一種球,每一球的時速也會上下差 VJIT 公里以內;反應時間、電腦打不打得準都跟著變(能力值 99 點 = 42 公里)
  const VJIT = 3, jit = rnd => clamp(Math.round(gauss(rnd) * 1.4), -VJIT, VJIT);
  function makePitch(m, type, x, y, rnd) { const o = pitStat(m), dv = jit(rnd); const fat = rnd() < clamp(1 - o.ctl / PIT_FAT.ref, 0, 1) * PIT_FAT.p; if (fat) { o.vel = Math.max(Math.min(o.vel, 4), o.vel - PIT_FAT.vel); o.tired = Math.max(o.tired, PIT_FAT.ez); } if (fat || (o.tired && rnd() < o.tired * 1.3)) { x *= .25; y *= .25; } const [px, py] = scatter(o.ctl, x, y, rnd); const X = clamp(px, -2, 2), Y = clamp(py, -2, 2), h = bodyHit(X, Y, batL(m)); return { tired: o.tired, type, x: X, y: Y, hb: h > 0 && rnd() < .06 + h / 75 ? 1 : 0, vel: o.vel + dv * 99 / 42 + (m.wk === "fast" ? 33 : 0), km: kmh(o.vel, type) + dv + (m.wk === "fast" ? 25 : 0) }; }

  // 球被打出去之後:算落點、守備員、傳球、跑壘。結果包含整段動畫需要的時間點(秒、公尺)
  // 俯視角的鏡頭:x 離畫面中線、y 畫面高度、s 人物大小、m 一公尺幾個點。人畫得比實際大,低空的球也要跟著墊高,頭頂飛過的球才不會看起來穿過臉
  const cam = (x, y) => { const d = y + 70; return { x: x * 805 / d, y: -120 + 43750 / d, s: .68 * Math.sqrt(70 / d), m: 805 / d }; }, lift = (z, m, s) => z * m + 130 * s * (1 - Math.exp(-Math.max(0, z) / 2));
  const along = (l, t) => { if (t <= l[0][0]) return l[0].slice(1); for (let i = 1; i < l.length; i++) if (t <= l[i][0]) { const a = l[i - 1], b = l[i], u = (t - a[0]) / (b[0] - a[0] || 1); return a.slice(1).map((v, j) => v + (b[j + 1] - v) * u); } return l[l.length - 1].slice(1); };
  // 安打的畫面要跟結果一致:落地的時候不能疊在守備員身上,飛過去、滾過去的時候也不能穿過守備員
  function looksMissed(o) {
    if (!HITS[o.kind] || o.kind === "hr" || o.inf) return true; const ks = Object.keys(o.f);
    if (o.land) { const B = cam(...o.land.p); if (ks.some(k => { const f = along(o.f[k], o.land.t), F = cam(...f), up = F.y - B.y; return hyp(f[0] - o.land.p[0], f[1] - o.land.p[1]) < 3.6 || Math.abs(B.x - F.x) < 21 * F.s + 6 && up > -10 && up < 90 * F.s; })) return false; }
    for (let t = .12; t < o.tf - .3; t += .04) { const b = along(o.ball, t); if (b[2] < 2.4 && ks.some(k => { if (k === "C" && t < .45) return false; const p = along(o.f[k], t); return hyp(b[0] - p[0], b[1] - p[1]) < 1.4; })) return false; }
    return true;
  }
  // 強襲球從投手身邊過去:來不及接,往旁邊閃開
  function dodge(o) {
    if (o.kind === "hr" || o.by === "P" || !o.f.P) return; const l = o.f.P, [px, py] = FP.P; let t = .1, b; for (; t < 1.6; t += .02) { b = along(o.ball, t); if (b[1] >= py - .3) break; } if (t >= 1.6 || b[2] > 2.4) return;
    const gap = b[0] - px, sd = gap < 0 ? 1 : -1; if (Math.abs(gap) > 2.6 || t < .3) return; const x = px + sd * Math.min(2.8 - Math.abs(gap), 7.5 * (t - .06 - Math.min(.14, t * .3))); o.f.P = [[0, px, py], [Math.min(.14, t * .3), px, py], [t - .06, x, py + .3], [t + .3, x, py + .3], ...l.filter((q, i) => i > 1 && q[0] > t + .3 + hyp(q[1] - x, q[2] - py) / 7)]; if (o.f.P.length === 4 && l.length > 2) { const e = l[l.length - 1]; o.f.P.push([t + .3 + hyp(e[1] - x, e[2] - py) / 7, e[1], e[2]]); }
  }
  // 看起來接得到卻沒接的安打:把方向往旁邊挪幾度、力道差一點點,找一個結果相同、畫面也清楚的落點
  const NUDGE = []; [1, .95, 1.05, .9].forEach(e => [2, -2, 4, -4, 6, -6, 8.5, -8.5, 11, -11, 14, -14].forEach(a => NUDGE.push([a, e])));
// 趨前防守:三壘有人、不到兩出局才有意義。內野手站到草皮邊,傳本壘比較近,但反應時間變短,強勁的滾地球比較容易穿過去。AT:這一球守備員站的位置
  const FPN = { ...FP, "1B": [15.5, 20], "3B": [-15.5, 20.5], "2B": [7.5, 31], SS: [-7.5, 31.5] }, canIn = m => m.bases[2] != null && m.o < 2, drawnIn = m => m.inf === 1 && canIn(m); let AT = FP;
  // 守備站位 m.inf:0 普通、1 趨前、2 雙殺站位、3 外野退後。
  // 雙殺站位:一壘有人、不到兩出局才有。二游往二壘靠、往前站,補二壘和轉傳都比較快;代價是一二壘、三游之間的洞變大。
  // 外野退後:隨時可以。外野手往後站,長打比較少;代價是落在前面的安打變多,對力量小的打者反而吃虧
  const FPD = { ...FP, "2B": [9.5, 39], SS: [-9.5, 39.5] }, FPB = { ...FP, LF: [-38.5, 88], CF: [0, 103], RF: [38.5, 87] }, STN = ["普通站位", "趨前防守", "雙殺站位", "外野退後"], STP = [FP, FPN, FPD, FPB];
  const canDp = m => m.bases[0] != null && m.o < 2, stands = m => [0, ...(canIn(m) ? [1] : []), ...(canDp(m) ? [2] : []), 3], stand = m => stands(m).includes(m.inf) ? m.inf : 0;   // stands:現在可以選哪幾種
  const posOf = (k, w) => [0, 1].map(i => FP[k][i] + STP.reduce((a, q, j) => a + (q[k][i] - FP[k][i]) * (w[j] || 0), 0));   // w:四種站位各佔多少(換站位時慢慢走過去)
  // 電腦要不要趨前:比數越接近越常用,一個打席決定一次
  function npcIn(m, rnd) { if (!canIn(m)) return 0; const df = def(m).score - off(m).score, key = [m.inn, m.half, off(m).idx, m.o].join(); if (!m.ik || m.ik.key !== key) m.ik = { key, on: rnd() < (Math.abs(df) <= 1 ? .6 : Math.abs(df) <= 3 ? .3 : .05) ? 1 : 0 }; return m.ik.on; }
  // 電腦的站位:能趨前就先看要不要趨前;一壘有人常用雙殺站位;最後一局小幅領先、壘上沒人,或遇到力量很大的打者,外野會退後。一個打席決定一次
  function npcStand(m, rnd) {
    if (npcIn(m, rnd)) return 1; const df = def(m).score - off(m).score, key = [m.inn, m.half, off(m).idx, m.o, m.bases.map(x => x == null ? 0 : 1).join("")].join();
    if (!m.dk || m.dk.key !== key) { const big = batStat(m).pow >= 82; m.dk = { key, v: canDp(m) && df >= -3 && rnd() < .6 ? 2 : rnd() < (m.inn >= INN && df > 0 && df <= 2 && m.bases[0] == null ? .5 : big ? .35 : .03) ? 3 : 0 }; } return m.dk.v;
  }
  // ---------- 天氣 ----------
  // m.wx:戶外球場才有,{ w: [往右, 往外野] 風速(公尺/秒), r: 下雨 }。連線對戰、搭檔賽、練習不算,兩邊才公平。
  // 風:飛得越久影響越大,順風每公尺/秒大約讓一般的高飛球遠 1.8 公尺(真實約 2.5,調小一點才不會一場比賽被風決定),側風把球吹偏;滾地球不受影響。雨:球滑,守備失誤多、傳球慢一點,投手控球少 RAIN.ctl
  const WIND = { far: 1.8, side: 1.5, max: 8 }, RAIN = { bad: 1.5, ctl: .05 };
  function newWx(rain, rnd) { const v = Math.min(WIND.max, .5 + Math.abs(gauss(rnd)) * 3.2), a = rnd() * 2 * Math.PI; return { w: [+(v * Math.sin(a)).toFixed(1), +(v * Math.cos(a)).toFixed(1)], r: rain ? 1 : 0 }; }
  const windV = m => m.wx && m.wx.w ? hyp(m.wx.w[0], m.wx.w[1]) : 0;
  function blow(m, h) {
    if (!windV(m) || h.bunt || h.la < 9) return h; const [x, y] = m.wx.w, a = h.dir * Math.PI / 180, { hang, D } = flight(h.ev, h.la), k = clamp(hang / 5, 0, 1.3);
    return { ...h, wd: (x * Math.sin(a) + y * Math.cos(a)) * WIND.far * k * clamp(D / 100, .2, 1.2), dir: h.dir + Math.atan2((x * Math.cos(a) - y * Math.sin(a)) * WIND.side * k, Math.max(D, 20)) * 180 / Math.PI };
  }
  // 高飛球、平飛球:飛多久(秒)、飛多遠(公尺)
  function flight(v, la) { const a = clamp(la, 9, 85) * Math.PI / 180, sin = Math.sin(a), cos = Math.cos(a), hang0 = 2 * v * sin / 9.8 * 1.02 + .15; return { sin, cos, hang: hang0 > 5.6 ? 5.6 + (hang0 - 5.6) * .4 : hang0, D: 2 * v * v * sin * cos / 9.8 / (1 + v * .0112) + 2 }; }
  function resolve(m, h, rnd, going) {
    AT = STP[stand(m)]; h = blow(m, h);
    const F = {}; Object.keys(FP).forEach(k => { F[k] = fielder(m, k); }); const run = z => { const o = resolve0(m, z, rnd, going, F); stage(m, z, o, F); dodge(o); return o; }; let o = run(h);
    if (!looksMissed(o)) for (const [a, e] of NUDGE) { const dir = h.dir + a; if (Math.abs(dir) > 44) continue; const z = run({ ...h, dir, ev: h.ev * e }); if (z.kind === o.kind && z.outs === o.outs && !z.inf && looksMissed(z)) { o = z; break; } }
    if (o.kind !== "hr") o.T = Math.max(o.T, ...o.moves.map(q => q.t1 + .3)); return o;   // 等每位跑者都站上壘包才結束(全壘打是慢跑繞壘,不用等)
  }
  // 長打的數值。chase:外野手往旁邊、往後追很遠才撿到球(超過 near 公尺),要停下來轉身才能傳,每公尺多 turn 秒;往前衝著撿的不用轉身(fw),順勢傳二壘,打者要早 in 秒才敢跑;over:越過頭頂的高飛球要轉身往後追,每公尺多花幾秒;t2、t3:打者搶二壘、三壘時比球早到多少以內會跑
  const ROLL = { keep: .68, dec: 3.4, wall: 1.2, near: 0, turn: .45, cap: 3, in: .7, fw: 1.1, over: .08, t2: .8, t3: -2.3 };
  function resolve0(m, h, rnd, going, F) {
    const IN = AT === FPN;   // 趨前時:來不及往後追,但一接到就準備傳本壘
    const bs = batStat(m), rad = h.dir * Math.PI / 180, ux = Math.sin(rad), uy = Math.cos(rad), at = s => [ux * s, uy * s], dist = (a, b) => hyp(a[0] - b[0], a[1] - b[1]);
    const bad = f => Math.pow(1 - clamp(f.fld, 0, 99) / 105, 1.3) * (m.wx && m.wx.r ? RAIN.bad : 1);
    const bunt = !!h.bunt, t1 = 4.65 - 1.0 * soft(bs.spd) / 99 - (bs.L ? .1 : 0) - (bunt ? .12 : 0), leg = v => 27.4 / (6.3 + 2.3 * soft(v) / 99), O = off(m), rs = i => effOf(O, O.bats[m.bases[i]]).spd, out = { kind: "", moves: [], runs: [], outs: 0, ball: [[0, 0, 0, 1]], hops: [], hold: [], f: {}, thr: [], tf: 0, e: null, by: null, q: h.q, ev: Math.round(h.ev * 3.6) };
    const mv = (w, a, b, t0, te, x) => { out.moves.push({ w, a, b, t0, t1: te, x: x ? 1 : 0 }); if (x) out.outs++; else if (b === 4) out.runs.push(w); };
    const bi = O.idx, foul = Math.abs(h.dir) > 45, go = i => going && going.includes(i) ? .9 : 0, v = h.ev, la = h.la, send = (k, t, p) => { const r = Math.max(.05, Math.min(.3, t * .5, t - dist(p, AT[k]) / 8.5)), a = clamp(r + dist(p, AT[k]) / runV(F[k]), r + .05, t); out.tf = t; out.f[k] = [[0, ...AT[k]], [r, ...AT[k]], [a, ...p]]; if (a < t) out.f[k].push([t, ...p]); };
    const tagC = clamp((F.C.fld - 60) * .006, -.3, .36);              // 本壘攻防:捕手守備好,接球觸殺比較快(秒);差的比較慢,跑者有機會滑進去
    const on3 = m.bases[2] != null, ground = !h.pop && (la < 9 || v < 14), GLOVE = 1.35, arc = (H, S, z, end) => { for (let i = 1; i <= 10; i++) { const u = i / 10; out.ball.push([H * u, ...at(S * u), z * 4 * u * (1 - u) + (1 - u) + (end || 0) * u]); } if (end) out.land = { t: H, p: at(S), c: 1 }; };
    const { sin, cos, hang, D: D0 } = flight(v, la), D = Math.max(2, D0 * (h.far || 1) + (h.wd || 0)), peak = Math.pow(v * sin, 2) / 19.6;
    if (foul) {
      const p = at(Math.min(D, 125)); let best = null; if (!ground && la > 34 && Math.abs(h.dir) < 78) ["C", "1B", "3B", "LF", "RF"].forEach(k => { const t = .45 + dist(p, AT[k]) / runV(F[k]); if (t < hang && (!best || t < best[1])) best = [k, t]; });
      if (best && Math.abs(p[0]) < Math.abs(p[1]) + 24 && rnd() > bad(F[best[0]]) * .3) { arc(hang, D, peak, GLOVE); send(best[0], Math.max(hang, .4), p); out.kind = "foulout"; out.by = best[0]; out.outs = 1; out.T = hang + .5; out.dist = Math.round(D); return out; }
      out.kind = "foul"; if (ground) out.ball.push([.9, ...at(v * .8), .2]); else arc(Math.min(hang, 2), Math.min(D, 125), peak); out.T = 1; return out;
    }
    let tr, pr, who;                                                   // 誰、什麼時候、在哪裡拿到球
    if (ground) {
      const v0 = v * .82, wl = fence(h.dir) - 1.5, S = t => { const te = v0 / 5; return Math.min(wl, t >= te ? v0 * v0 / 10 : v0 * t - 2.5 * t * t); }, first = (ks, a, z) => { for (let t = .25; t < z; t += .05) { const p = at(S(t)), s = S(t); let b = null; ks.forEach(k => { const f = F[k], need = (bunt ? (IN ? .25 : .35) : k === "P" ? .75 : .5) + (IN && !bunt && AT[k] !== FP[k] ? .25 + Math.max(0, hyp(p[0], p[1]) - hyp(AT[k][0], AT[k][1])) * .3 : 0) + (v > 34 ? (v - 34) * .03 * (1 - f.fld / 110) : 0) + Math.max(0, dist(p, AT[k]) - (bunt ? (k === "1B" || k === "3B" ? (IN ? 7 : 4.6) : k === "P" ? 2.2 : 1.2) : .9)) / runV(f), fast = IN && bunt ? .32 + dist(p, AT[k]) / 8.3 : 0; if (need <= t && fast <= t && s >= a && (!b || need < b[1])) b = [k, need]; }); if (b) return [b[0], t, p]; } return null; };
      // 滾地球:從球棒往下砸到地面,彈幾下越彈越低,最後貼著地滾。te 是接到球的時間
      const roll = (te, p) => {
        const vz = v * Math.sin(clamp(la, -30, 30) * Math.PI / 180), t0 = Math.min((vz + Math.sqrt(vz * vz + 19.6)) / 9.8, te * .5), put = (t, z) => { if (t < te - .02) out.ball.push([t, ...at(S(t)), z]); };
        for (const u of [.25, .5, .75]) put(t0 * u, Math.max(.1, 1 - u * u + Math.max(0, vz) * t0 * u * (1 - u))); put(t0, .05); out.hops.push([t0, ...at(S(t0))]); let t = t0, z = clamp((vz * vz + 19.6) * .022, .4, 1.3);
        while (z > .07 && t < te) { const T = 2 * Math.sqrt(2 * z / 9.8); for (const u of [.2, .4, .6, .8, 1]) put(t + T * u, u === 1 ? .05 : z * 4 * u * (1 - u) + .05); t += T; if (t < te - .05) out.hops.push([t, ...at(S(t))]); z *= .5; }
        for (let q = t + .2; q < te; q += .2) put(q, .05); out.ball.push([te, ...p, Math.min(.6, along(out.ball, te)[2] + .05)]);
      };
      let g = first(["P", "C", "1B", "2B", "3B", "SS"], 1.5, bunt ? 3.6 : 2.9);
      if (g) {
        const [k, t, p] = g, f = F[k]; out.by = k; roll(t, p); send(k, t, p);
        const hard = v > 36 ? .1 : 0, pe = .012 + (.13 + hard) * bad(f);
        if (rnd() < pe) { out.e = k; out.kind = "error"; const q = at(S(t) + 4); out.ball.push([t + .5, ...q, .2]); out.drop = { t: t + .3, p: q }; return adv1(t + 1.2); }
        const rel = t + (bunt ? .56 : .66) + .4 * bad(f) + (bunt || k === "C" ? 0 : Math.min(.4, dist(p, AT[k]) * .034)) + (rnd() < .15 ? .3 + rnd() * .35 : 0), rel4 = t + (IN ? .3 : .5) + .4 * bad(f), v2 = thr(f), run2 = i => leg(rs(i)) - .45 - go(i) - (bunt ? .3 : 0), throwTo = (b, t0, from, wild) => { const te = t0 + (dist(from, BP[b]) < 3 ? .1 : dist(from, BP[b]) / v2); out.thr.push({ b, t0, wild }); return te; };
        // 一壘手離開壘包去接球:自己跑回去踩得到(比打者早 .7 秒以上)就自己踩,不然由投手跑到一壘補位,一壘手傳給他。投手起步慢了就可能來不及
        const dB = dist(p, BP[1]), tOwn = t + .35 + dB / 6, own = k === "1B" && (dB < 4.5 || (dB < 12 && tOwn < t1 - .7)); if (k === "1B" && !own && rnd() < .04 + .2 * bad(F.P)) out.slow = .3 + rnd() * .5;
        const tp = .4 + (out.slow || 0) + dist(AT.P, BP[1]) / clamp(runV(F.P) * 1.25, 5.6, 8.4), cov1 = k !== "1B" ? 0 : own ? rel + .2 + dB / 6 : tp; out.own = own;
        const near = b => dist(p, BP[b]) < 6 ? t + .3 + dist(p, BP[b]) / 6 : 99, a1 = k !== "1B" ? rel + dB / v2 : own ? tOwn : Math.max(rel + dB / v2 + .12, tp), a2 = rel + dist(p, BP[2]) / v2, forced1 = m.bases[0] != null && m.o < 2 && k !== "C";
        // 雙殺:接球的人傳二壘,補二壘的人(pv)接到馬上轉傳一壘。二游離二壘近就自己踩了再傳。
        // 看守備技巧:接球的人守備好,出手快(relD);轉傳的人守備好,接、踩、傳一氣呵成(turn),守備差的還可能卡一下
        const pv = ["1B", "2B", "P"].includes(k) ? "SS" : "2B", self2 = forced1 && (k === "SS" || k === "2B") && near(2) < 99 && near(2) < rel + .25, pf2 = F[self2 ? k : pv], relD = rel - (bunt ? 0 : .1 * clamp(f.fld, 0, 99) / 99);
        const x2 = self2 ? near(2) : Math.max(relD + dist(p, BP[2]) / v2, .34 + dist(AT[pv], BP[2]) / clamp(runV(F[pv]) * 1.25, 5.6, 8.4)), turn = .61 - .22 * clamp(pf2.fld, 0, 99) / 99 + (forced1 && rnd() < .02 + .22 * bad(pf2) ? .35 : 0), x1 = Math.max(cov1 + .1, x2 + turn + 27.4 / Math.min(34, thr(pf2))), dbl = forced1 && x2 < run2(0);
        const full = on3 && m.bases[0] != null && m.bases[1] != null, sq = bunt && go(2) > 0, r3 = full ? leg(rs(2)) - (sq ? .25 : .4) - go(2) : 0, own4 = t + .4 + dist(p, BP[0]) / 6, a4 = k === "C" ? own4 : (sq ? rel4 : rel) + dist(p, BP[0]) / v2;   // sq:滿壘強迫取分,守備一接到就準備傳本壘
        if (full && m.o < 2 && (IN || (p[1] < 23 && k !== "SS" && k !== "2B")) && a4 + .1 < r3) {   // 滿壘:先傳本壘封殺,來得及再傳一壘
          throwTo(4, sq ? rel4 : rel, p); mv(m.bases[2], 3, 4, 0, r3, 1); push([1, 2], t1, [0, 1]); if (a4 + .55 + 27.4 / 31 < t1 - .1) { throwTo(1, a4 + .45, BP[0]); mv(bi, 0, 1, 0, t1, 1); out.kind = "dp"; } else { mv(bi, 0, 1, 0, t1, 0); out.kind = "fc"; } return fin(t1);
        }
        // 三壘有人(沒有被迫進壘):跑者看球的方向決定衝不衝,內野手有機會就傳本壘抓他
        let dash = false; if (on3 && !full) {
          const r4 = leg(rs(2)) - .25 - (go(2) || (bunt ? .3 : 0)), ah = (k === "C" ? own4 : rel4 + dist(p, BP[0]) / v2) + .1, close = Math.abs(off(m).score - def(m).score) <= 2, late = IN || m.inn >= INN && Math.abs(off(m).score - def(m).score) <= 1; dash = m.o === 2 || go(2) > 0 || r4 < ah - .15 || (r4 < ah + .3 && rnd() < (close ? .55 : .35));
          if (dash && m.o < 2 && ah - tagC < r4 + .12 && (!dbl || late) && rnd() < (IN ? .97 : close ? .85 : .4)) { const x = ah - tagC < r4 ? 1 : 0; throwTo(4, rel4, p); mv(m.bases[2], 3, 4, 0, r4, x); if (m.bases[1] != null && go(1)) mv(m.bases[1], 2, 3, 0, leg(rs(1)) - .4 - go(1), 0); if (m.bases[0] != null) mv(m.bases[0], 1, 2, 0, run2(0), 0); mv(bi, 0, 1, 0, t1, 0); out.kind = "fc"; if (x) out.tag = 4; return fin(Math.max(t1, ah)); }
        }
        if (k === "3B" && m.bases[0] != null && m.bases[1] != null && near(3) + .1 < leg(rs(1)) - .45 - go(1) && (m.o === 2 || near(3) < 2.4)) {   // 三壘手自己踩三壘
          const e = near(3); throwTo(3, rel, p); mv(m.bases[1], 2, 3, 0, leg(rs(1)) - .45 - go(1), 1); if (m.o < 2) { if (on3) mv(m.bases[2], 3, 4, 0, leg(rs(2)) - .4, 0); mv(m.bases[0], 1, 2, 0, leg(rs(0)) - .4 - go(0), 0); if (e + .55 + 27.4 / 30 < t1 - .1) { throwTo(1, e + .45, BP[3]); mv(bi, 0, 1, 0, t1, 1); out.kind = "dp"; } else { mv(bi, 0, 1, 0, t1, 0); out.kind = "fc"; } } else out.kind = "fc"; return fin(m.o < 2 ? t1 : e + .4);
        }
        if (m.o === 2 && m.bases[0] != null && (k === "SS" || k === "2B") && near(2) + .1 < Math.min(a1 + .1, run2(0))) { throwTo(2, rel, p); mv(m.bases[0], 1, 2, 0, run2(0), 1); out.kind = "fc"; return fin(near(2) + .4); }   // 兩出局:離二壘近就自己踩
        // 做得成就雙殺;差一點點的也會試,二壘先抓一個,轉傳一壘慢了一步(out.near)
        const two = () => { out.self2 = self2; out.thr.push({ b: 2, t0: relD }, { b: 1, t0: x2 + turn, turn }); }; if (dbl && x1 < t1 - .05) { two(); mv(m.bases[0], 1, 2, 0, run2(0), 1); mv(bi, 0, 1, 0, t1, 1); out.kind = "dp"; if (m.o === 0) push([1, 2], t1); return fin(t1); }
        if (dbl && x1 < t1 + .3 && x2 < run2(0) - .05 && !(k === "1B" && own)) { two(); out.near = 1; mv(m.bases[0], 1, 2, 0, run2(0), 1); mv(bi, 0, 1, 0, t1, 0); out.kind = "fc"; push([1, 2], t1); return fin(t1); }
        // 雙殺來不及,但二壘穩穩抓得到:還是傳二壘封殺前面的跑者,不讓他進到得點圈。短打、一壘手自己踩得到一壘的時候,要更有把握才傳
        if (dbl && run2(0) - x2 > (bunt || own ? .25 : .1)) { out.self2 = self2; throwTo(2, relD, p); mv(m.bases[0], 1, 2, 0, run2(0), 1); mv(bi, 0, 1, 0, t1, 0); out.kind = "fc"; push([1, 2], t1, full || dash ? [1, 2] : [1]); return fin(t1); }
        // 兩出局:抓哪一個都結束這半局,傳比較有把握的那一邊;一壘來不及、二壘來得及就傳二壘
        if (m.o === 2 && m.bases[0] != null && k !== "C" && !own) {
          const e2 = (k === "SS" || k === "2B") && near(2) < 99 ? near(2) : Math.max(a2, .34 + dist(AT[pv], BP[2]) / clamp(runV(F[pv]) * 1.25, 5.6, 8.4)), g2 = run2(0) - e2;
          if (g2 > .1 && g2 > t1 - a1) { throwTo(2, rel, p); mv(m.bases[0], 1, 2, 0, run2(0), 1); out.kind = "fc"; return fin(Math.max(e2, run2(0))); }
        }
        if (a1 < t1) {
          if (!own && rnd() < .006 + .07 * bad(f)) { out.e = k; out.kind = "error"; throwTo(1, rel, p, 1); return adv1(a1 + 1); }
          throwTo(1, rel, p); mv(bi, 0, 1, 0, t1, 1); out.kind = "go"; if (m.o < 2) { const forced = [m.bases[0] != null, m.bases[0] != null && m.bases[1] != null, m.bases.every(x => x != null)], soft = ["2B", "1B", "SS"].includes(k); [2, 1, 0].forEach(i => { if (m.bases[i] != null && (forced[i] || (i === 2 ? dash : (soft || bunt || go(i)) && (i < 2 ? m.bases[i + 1] == null || out.moves.some(q => q.a === i + 2 && q.b > i + 2) : true)))) mv(m.bases[i], i + 1, i + 2, 0, leg(rs(i)) - .4 - go(i), 0); }); if (bunt && out.moves.some(q => q.a > 0 && !q.x)) out.sac = 1; } return fin(t1);
        }
        if (dbl) { out.self2 = self2; throwTo(2, relD, p); mv(m.bases[0], 1, 2, 0, run2(0), 1); mv(bi, 0, 1, 0, t1, 0); out.kind = "fc"; if (m.o < 2) push([1, 2], t1); return fin(t1); }
        throwTo(1, rel, p); out.kind = "single"; out.inf = 1; mv(bi, 0, 1, 0, t1, 0); forceRun(1); return fin(Math.max(a1, t1));
      }
      g = first(["LF", "CF", "RF"], 30, 12) || first(Object.keys(FP), 1.5, 14) || ["CF", 6, at(S(6))]; [who, tr, pr] = g; tr = Math.max(tr, .5); roll(tr, pr); out.dist = Math.round(S(tr));
    } else {
      const wall = fence(h.dir); out.dist = Math.round(D);
      if (D > wall) { arc(hang, D, peak); out.kind = "hr"; [2, 1, 0].forEach(i => { if (m.bases[i] != null) mv(m.bases[i], i + 1, 4, 0, (3 - i) * 4.4 + .4, 0); }); mv(bi, 0, 4, 0, 18, 0); send(h.dir < -15 ? "LF" : h.dir > 15 ? "RF" : "CF", hang * .8, at(wall - 2)); out.T = Math.max(6, hang + 1.4); return out; }
      const L = at(D); let best = null; Object.keys(FP).forEach(k => { const f = F[k], o = k.length < 3 && "LFCFRF".includes(k), t = (o ? 1.0 : .6) + (o ? Math.max(0, D - hyp(AT[k][0], AT[k][1])) * ROLL.over : 0) + (v > 34 && la < 20 ? .2 * (1 - f.fld / 110) : 0) + Math.max(0, dist(L, AT[k]) - 1.4) / runV(f); if (!best || t < best[1]) best = [k, t]; });
      const [k, t] = best, f = F[k], slack = hang - t;
      if (slack >= -.12) {
        const tough = slack < .25; out.by = k; send(k, Math.max(.3, hang), L);
        if (rnd() < (tough ? .5 + .45 * f.fld / 99 : 1 - .06 * bad(f))) {
          arc(hang, D, Math.max(peak, 1.2), GLOVE); out.kind = la > 55 && D < 45 ? "pop" : la < 20 ? "lo" : "fo"; out.outs = 1; out.nice = tough ? 1 : 0;
          const OFk = ["LF", "CF", "RF"].includes(k), ar = (b, v = thr(f)) => .75 + dist(L, BP[b]) / v + (dist(L, BP[b]) > 50 ? .4 : 0);
          if (m.o < 2 && OFk && D > 52) {                            // 接殺後起跑:三壘跑者衝本壘(可能被傳殺)、二壘跑者推進到三壘
            const n3 = on3 ? leg(rs(2)) * 1.0 : 99, risk = on3 && n3 >= ar(4) - .1 && n3 < ar(4) + .35 && rnd() < .3; let home = 0;
            if (on3 && (n3 < ar(4) - .1 || risk)) { const x = risk && n3 > ar(4) - tagC ? 1 : 0; mv(m.bases[2], 3, 4, hang, hang + n3, x); if (x) out.tag = 4; else out.sf = 1; home = 1; out.thr.push({ b: 4, t0: hang + .6 }); out.T = hang + Math.max(n3, ar(4)) + .3; }
            if (m.bases[1] != null && (home || !on3) && k !== "LF" && D > 72) { const n2 = leg(rs(1)); if (home ? D > 82 : n2 < ar(3) - .15) { mv(m.bases[1], 2, 3, hang, hang + n2, 0); if (!home) out.thr.push({ b: 3, t0: hang + .6 }); out.T = Math.max(out.T || 0, hang + n2 + .3); } }
            if (out.moves.length) return out;
          }
          const run = (going || []).filter(i => m.bases[i] != null).sort((a, b) => dist(L, BP[a + 1]) - dist(L, BP[b + 1])); if (m.o < 2 && (out.kind === "lo" || bunt) && !OFk && run.length) {   // 跑者已經起跑,平飛球或短打小飛球被接住:傳回最近的壘包雙殺
            const i = run[0], b = i + 1, d = dist(L, BP[b]) / thr(f), te = hang + .5 + d; mv(m.bases[i], b, b, hang * .9, te + .35, 1); out.thr.push({ b, t0: hang + .5 }); out.dbl = 1; out.T = te + .8; return out;
          }
          out.T = hang + .7; return out;
        }
        if (!tough) { arc(hang, D, Math.max(peak, 1.2), GLOVE); out.land.c = 0; out.e = k; out.kind = "error"; out.ball.push([hang + .5, ...at(D + 3), .2]); out.drop = { t: hang + .3, p: at(D + 3) }; return adv1(hang + 1.4); }
      }
      // 落地後彈幾下再往前滾,最多滾到牆邊
      arc(hang, D, Math.max(peak, 1.2)); out.land = { t: hang, p: L };
      // 長打:落地後滾得遠(ROLL.dec 越小滾越遠);打到牆邊會反彈,要多花 ROLL.wall 秒處理
      const vr = v * cos * ROLL.keep, R = t => Math.min(wall - 1.5, D + (t >= vr / ROLL.dec ? vr * vr / ROLL.dec / 2 : vr * t - ROLL.dec / 2 * t * t)), carom = p => hyp(p[0], p[1]) > wall - 1.8 ? ROLL.wall : 0; let g = null;
      for (let t = .1; t < 9 && !g; t += .1) { const p = at(R(t)); Object.keys(FP).forEach(k => { if (k === "C" || k === "P") return; if (!g && .5 + dist(p, AT[k]) / runV(F[k]) + carom(p) <= hang + t) g = [k, hang + t, p]; }); }
      [who, tr, pr] = g || ["CF", hang + 5, at(R(5))]; { let t = 0, z = clamp(peak * .16, .35, 1.7); while (t < tr - hang && z > .12) { const T = 2 * Math.sqrt(2 * z / 9.8); for (const u of [.25, .5, .75, 1]) { const q = t + T * u; if (q < tr - hang - .02) out.ball.push([hang + q, ...at(R(q)), z * 4 * u * (1 - u) + .08]); } t += T; z *= .36; if (t < tr - hang - .05) out.hops.push([hang + t, ...at(R(t))]); } for (const u of [.35, .7]) { const q = t + (tr - hang - t) * u; if (t < tr - hang) out.ball.push([hang + q, ...at(R(q)), .1]); } out.ball.push([tr, ...pr, Math.min(.5, along(out.ball, tr)[2] + .1)]); }
    }
    // 安打:依腳程和傳球決定能跑幾個壘包
    out.by = who; send(who, tr, pr); { const a = Math.max(.3, tr - dist(pr, AT[who]) / runV(F[who])); out.f[who] = [[0, ...AT[who]], [a, ...AT[who]], [tr, ...pr]]; }   // 接不到的球:看準落點,球彈過來時剛好趕到
    // arr 球傳到壘包的時間;差一點點的時候有些跑者會冒險多搶一個壘包,球先到就被觸殺
    const f = F[who], dr = dist(pr, AT[who]), fwd = dr ? (hyp(AT[who][0], AT[who][1]) - hyp(pr[0], pr[1])) / dr : 0, chase = clamp((dr - ROLL.near) * ROLL.turn, 0, ROLL.cap) * clamp(1 - fwd * ROLL.fw, 0, 1), rush = clamp(fwd, 0, 1) * ROLL.in, arr = b => tr + .78 + chase + dist(pr, BP[b]) / thr(f), real = b => arr(b) + (dist(pr, BP[b]) > 50 ? .4 : 0) + .1 - (b === 4 ? tagC : 0); let cap = 9, dead = 0; const wait1 = (i, j) => !ground && m.o < 2 ? clamp(hang - .8, 0, 2.6) * (i ? .22 : j < 4 ? .34 : .08) : 0;   // 跑者要先看球會不會被接殺,不能一打就跑
    const tgt = {}, dare = (tm, b, p) => { const g = tm - real(b); return !dead && g < .5 && rnd() < p * (g < .2 ? 1 : .45) ? (g > 0 ? 2 : 1) : 0; };
    [2, 1, 0].forEach(i => {
      if (m.bases[i] == null) return; const l = leg(rs(i)) * .96, lead = .5 + go(i) + (m.o === 2 ? .5 : 0), tm = j => Math.max(.8, (j - i - 1) * l - lead + (i < 2 ? wait1(i, j) : 0)); let j = i + 2, x = 0; while (j < 4 && j + 1 < cap && tm(j + 1) < arr(j + 1) - .15 + (j === 3 ? (i === 0 ? 1.1 : .12) : i === 0 ? .15 : 0)) j++; if (cap <= 4) j = Math.min(j, cap - 1); j = Math.min(4, Math.max(j, i + 2));
      if (j < 4 && j + 1 < cap) { const z = dare(tm(j + 1), j + 1, j === 3 ? (m.o === 2 ? .6 : .3) : .12); if (z) { j++; x = z === 2 ? 1 : 0; } } if (x) dead = out.tag = j; tgt[i] = [j, tm(j), x]; if (j < 4 || x) cap = j;
    });
    let k = 1, bx1 = 0; const bl = leg(bs.spd) * .94; while (k < 3 && k + 1 < cap && t1 + k * bl < arr(k + 1) - rush + (k === 2 ? ROLL.t3 : ROLL.t2)) k++; let hit = k; if (k < 3 && k + 1 < cap) { const z = dare(t1 + k * bl, k + 1, .14); if (z) { k++; if (z === 2) { bx1 = 1; out.tag = k; } else hit = k; } }
    [2, 1, 0].forEach(i => { if (tgt[i]) mv(m.bases[i], i + 1, tgt[i][0], 0, tgt[i][1], tgt[i][2]); }); mv(bi, 0, k, 0, t1 + (k - 1) * bl, bx1); out.kind = ["", "single", "double", "triple"][hit];
    return fin(t1 + (k - 1) * bl);

    function push(l, t, ks) { (ks ? ks.slice().reverse() : [2, 1]).forEach(i => { if ((ks || l).includes(i) && m.bases[i] != null) mv(m.bases[i], i + 1, i + 2, 0, leg(rs(i)) - .3 - go(i), 0); }); }
    function forceRun() { let chain = true; const l = []; [0, 1, 2].forEach(i => { if (m.bases[i] == null) chain = false; if (chain || (m.bases[i] != null && go(i))) l.push(i); }); l.reverse().forEach(i => mv(m.bases[i], i + 1, i + 2, 0, leg(rs(i)) - .4 - go(i), 0)); }
    function adv1(t) { [2, 1, 0].forEach(i => { if (m.bases[i] != null) mv(m.bases[i], i + 1, i + 2, 0, Math.max(1.5, leg(rs(i)) - .3 - go(i)), 0); }); mv(bi, 0, 1, 0, t1, 0); return fin(Math.max(t, t1)); }
    function fin(t) { out.T = t + .6; return out; }
  }
  const HITS = { single: 1, double: 2, triple: 3, hr: 4 };
  // ---------- 守備跑位 ----------
  // 結果(出局、安打、跑壘)決定之後,替九個守備員排好各自的工作:接球、補壘包、中繼、後援。
  // 規則:球只會傳給已經站在那裡的人。人還沒到,就等他到了才傳;跑者安全上壘的,球一定比跑者晚到。
  // out.f 每個人的路線 [[秒, x, y], ...];out.thr 每一次傳球 { b 壘包, by 誰傳, rc 誰接, t0, te };out.tf 接到球的時間
  function stage(m, h, out, F) {
    if (out.kind === "foul") return; const dist = (a, b) => hyp(a[0] - b[0], a[1] - b[1]), fast = k => clamp(runV(F[k]) * 1.25, 5.6, 8.4);
    const f = out.f, on = m.bases.map(x => x != null), end = k => f[k] ? f[k][f[k].length - 1] : [0, ...AT[k]];
    // 走到某個位置,回傳到達的時間。v:跑速的比例;react:反應時間
    const walk = (k, p, v = 1, react = .3) => { const l = f[k] || (f[k] = [[0, ...AT[k]], [react, ...AT[k]]]), e = l[l.length - 1], d = dist(e.slice(1), p); if (d < .3) return e[0]; const t = e[0] + d / (fast(k) * v); l.push([t, ...p]); return t; };
    const wait = (k, t) => { const e = end(k); if (t > e[0]) f[k].push([t, e[1], e[2]]); }, unit = p => { const d = hyp(p[0], p[1]) || 1; return [p[0] / d, p[1] / d]; }, inPark = p => { const r = hyp(p[0], p[1]), w = fence(Math.atan2(p[0], p[1]) * 180 / Math.PI) - 2.5; return r > w ? [p[0] * w / r, p[1] * w / r] : p; };
    const OUTF = ["LF", "CF", "RF"], k = out.by, bats = out.moves.find(q => q.a === 0), to = q => out.moves.filter(z => z.b === q);
    if (out.kind === "hr") {                                         // 全壘打:外野手追到牆邊,其他人看著球飛出去
      const w = OUTF.find(q => f[q]), p = end(w).slice(1); f[w] = null; walk(w, p, 1, .4); Object.keys(FP).forEach(q => { if (!OUTF.includes(q)) f[q] = [[0, ...AT[q]]]; }); OUTF.filter(q => q !== w).forEach(q => walk(q, [AT[q][0] + (p[0] - AT[q][0]) * .3, AT[q][1] + (p[1] - AT[q][1]) * .3 + 2], .55, .5)); return;
    }
    const pf = end(k).slice(1), tf = out.tf, isOF = OUTF.includes(k), air = ["fo", "lo", "pop", "foulout"].includes(out.kind), side = pf[0] < 0 ? -1 : 1, plan = out.thr; out.thr = [];
    // 安打:傳去哪個壘包。有機會趕上的跑者優先,不然就傳到打者的下一個壘包,不讓他多跑
    if (["single", "double", "triple"].includes(out.kind) && !out.inf) {
      const arr = b => tf + .78 + dist(pf, BP[b]) / thr(F[k]); let b = out.tag || 0; for (let j = 4; j > bats.b && !b; j--) if (to(j).some(q => arr(j) - q.t1 > .1 && arr(j) - q.t1 < 1.1)) b = j; plan.push({ b: b || Math.min(4, bats.b + 1), t0: tf + .6 });
    }
    const grab = (q, t) => out.hold.push([q, t, 99]), drop = t => { const e = out.hold[out.hold.length - 1]; if (e) e[2] = t; }; if (!out.drop) grab(k, tf);   // out.hold:[誰, 拿到, 離手],畫面照這個把球畫在手套裡
    const last = plan.length ? plan[plan.length - 1].b : 0, home = last === 4 && isOF;
    // 誰補哪個壘包
    const cov = { 1: "1B", 2: "2B", 3: "3B", 4: "C" }; let cut = null, self = false;
    if (isOF) { if (home) { cut = k === "LF" ? "3B" : "1B"; if (k === "LF") cov[3] = "SS"; else { cov[2] = "SS"; cov[1] = "2B"; } } else { cut = k === "LF" || (k === "CF" && side < 0) ? "SS" : "2B"; if (cut === "2B") cov[2] = "SS"; } }
    else { if (["1B", "2B", "P", "C"].includes(k)) cov[2] = "SS"; if (k === "3B" && dist(pf, BP[3]) > 4) cov[3] = "SS"; if (k === "C") cov[4] = "P";
      if (k === "1B") { self = plan.length && plan[0].b === 1 && !plan[0].wild && !!out.own; cov[1] = air ? "2B" : plan.length && plan[0].b !== 1 && out.own ? "1B" : "P"; } }
    const SUB = { "1B": ["P", "2B"], "2B": ["SS", "P"], SS: ["2B", "P"], "3B": ["SS", "P"], C: ["P"], P: ["2B"] }; [4, 1, 2, 3].forEach(b => { const c = cov[b], z = f[c] && c !== k && (SUB[c] || []).find(z => !f[z] && !Object.values(cov).includes(z) && z !== cut); if (z) cov[b] = z; });   // 撲球沒接到、離開崗位的人,由別人代替
    const base = (b, from) => { const p = BP[b], d = dist(from, p) || 1, r = Math.min(1.1, d * .5); return [p[0] + (from[0] - p[0]) / d * r, p[1] + (from[1] - p[1]) / d * r]; };
    // 路上會撞到接球的人:繞過去
    const around = (q, p, v, r) => { if (f[q]) return; const a = AT[q], L = dist(a, p) || 1, e = [(p[0] - a[0]) / L, (p[1] - a[1]) / L], g = (pf[0] - a[0]) * e[0] + (pf[1] - a[1]) * e[1], s = (pf[0] - a[0]) * -e[1] + (pf[1] - a[1]) * e[0]; if (g > 1 && g < L - 1 && Math.abs(s) < 2.6) walk(q, [pf[0] + e[1] * (s > 0 ? 3 : -3), pf[1] - e[0] * (s > 0 ? 3 : -3)], v, r); };
    Object.keys(f).forEach(q => { if (q === k) return; const l = f[q][f[q].length - 1], a = AT[q], d = dist(l.slice(1), pf), L = dist(a, pf); if (d < 2.8 && L > 3) f[q].forEach((z, i) => { if (i > 1) { z[1] = pf[0] + (a[0] - pf[0]) / L * 3; z[2] = pf[1] + (a[1] - pf[1]) / L * 3; } }); });   // 兩個人追同一球:沒接到的那個停在旁邊
    const trail = !isOF && !air && !out.moves.some(q => q.b > 2) && !on[1] && !on[2] && k !== "C";
    // 傳球
    let at = pf, hk = k, tb = tf; const safeAt = b => to(b).filter(q => !q.x).map(q => q.t1), toss = (t0, te, from, p, by, rc, b, z) => { const d = dist(from, p), hi = Math.min(5, d * d / 900); out.ball.push([t0, ...from, 1.5]); if (d > 14) [.25, .5, .75].forEach(u => out.ball.push([t0 + (te - t0) * u, from[0] + (p[0] - from[0]) * u, from[1] + (p[1] - from[1]) * u, 1.5 + hi * 4 * u * (1 - u)])); out.ball.push([te, ...p, z || 1.2]); out.thr.push({ b, by, rc, t0, te }); drop(t0); if (!z) grab(rc, te); };
    if (plan.length && !air) out.ball.push([Math.min(tf + .25, plan[0].t0 - .02), ...pf, 1.1]);
    const late = (b, te) => out.moves.forEach(z => { if (z.x && z.b === b && (out.tag || out.dbl)) z.t1 = Math.max(z.t1, te + .12); });
    plan.forEach((q, n) => {
      const v = thr(F[hk]); let rc = cov[q.b], t0 = n ? (q.turn ? tb + q.turn : Math.max(tb + .4, Math.min(q.t0, tb + .45))) : q.t0;
      if (!n && (self || rc === hk || (!q.wild && (q.b < 4 ? dist(at, BP[q.b]) < (q.b === 1 ? 3.2 : 6) && (q.b !== 3 || hk === "3B") && (q.b !== 2 || (hk !== "1B" && hk !== "P" && (out.self2 || (out.self2 == null && (dist(at, BP[2]) < 3.2 || m.o === 2))))) : hk === "C")))) {   // 離壘包很近:自己拿著球踩壘包
        const p = base(q.b, at), s = safeAt(q.b), t = Math.max(tf + .3 + dist(at, p) / 6, ...s.map(x => x + .12)); f[hk].push([tf + .25, ...at], [t, ...p]); out.ball.push([tf + .27, ...at, 1.1], [t, ...p, 1.1]); self = self || q.b; cov[q.b] = hk; tb = t; at = p; out.step = { b: q.b, by: hk, te: t }; late(q.b, t); return;
      }
      // 太遠:外野手先傳給中繼的內野手
      if (isOF && !n && dist(at, BP[q.b]) > 50 && cut) for (const r of q.b === 4 ? [27, 23, 19].map(z => z / dist(at, BP[4])) : [.5, .42, .34, .26]) {
        const p = [BP[q.b][0] + (at[0] - BP[q.b][0]) * r, BP[q.b][1] + (at[1] - BP[q.b][1]) * r], te = t0 + dist(at, p) / v; if (dist(p, BP[2]) < 5 || (f[cut] ? end(cut)[0] : .3) + dist(end(cut).slice(1), p) / fast(cut) > te) continue;
        walk(cut, p); wait(hk, t0 + .1); toss(t0, te, at, p, hk, cut, 0); at = p; hk = cut; tb = te; t0 = te + .4; break;
      }
      const p = base(q.b, at), rt = rc === "P" ? .3 + (out.slow || 0) : .3; around(rc, p, 1, rt); const ra = walk(rc, p, 1, rt), fl = dist(at, p) / thr(F[hk]); let te = Math.max(t0 + fl, ra + .04); if (!q.wild) te = Math.max(te, ...safeAt(q.b).map(x => x + .12)); wait(hk, te - fl + .1);
      toss(te - fl, te, at, p, hk, rc, q.b, q.wild ? 2.8 : 0); tb = te; at = p; hk = rc;
      late(q.b, te);
      if (q.wild) { const w = [27, 14]; out.ball.push([te + .6, ...w, .3]); if (trail) { walk("C", [15, 4.5], .95, .55); tb = walk("C", w, .95); } else { wait(rc, te + .2); tb = walk(rc, w); } tb = Math.max(tb, te + .6); grab(trail ? "C" : rc, tb); out.ball.push([tb, ...w, .1], [tb + .2, ...w, .9]); }   // 傳偏了:在一壘後面後援的捕手去撿,捕手要顧本壘時由一壘手追
    });
    if (cov[1] === k && !self && plan.length) walk(k, base(1, at));   // 一壘手傳完球回去踩壘包
    if (out.drop) { const p = out.drop.p; wait(k, out.drop.t); tb = walk(k, p, .8); const t = Math.max(tb, out.drop.t + .1, out.ball[out.ball.length - 1][0]); grab(k, t); out.ball.push([t, ...p, .1], [t + .25, ...p, 1.1]); }   // 掉球:追上去撿起來
    // 沒有接到傳球的人:補位、後援
    const kp = end(k).slice(1); if (out.drop) [1, 2, 3].forEach(b => { if (dist(kp, BP[b]) < 3.5) cov[b] = k; });
    const go = (q, p, v, r) => { if (f[q]) return; [pf, kp].forEach(z => { const d = dist(p, z); if (d < (v === .92 ? 1.6 : 4)) { const w = d > .5 ? [(p[0] - z[0]) / d, (p[1] - z[1]) / d] : [-side, 0], g = v === .92 ? 2 : 4; p = [z[0] + w[0] * g, z[1] + w[1] * g]; } });
      around(q, p, v, r); walk(q, inPark(p), v, r); }, u = unit(pf);
    if (self || cov[1] === k) { const L = dist(pf, BP[1]) || 1, gap = p => { const z = clamp(((p[0] - pf[0]) * (BP[1][0] - pf[0]) + (p[1] - pf[1]) * (BP[1][1] - pf[1])) / L, 0, L) / L; return dist(p, [pf[0] + (BP[1][0] - pf[0]) * z, pf[1] + (BP[1][1] - pf[1]) * z]); }; go("P", [[16.6, 18.1], [15.4, 21.6], [16.2, 16.2]].find(p => gap(p) > 2) || [16.6, 18.1], .92); }   // 一壘手自己處理:投手還是跑到壘包旁邊,會擋到他回壘包的路就換一側
    [1, 2, 3].forEach(b => go(cov[b], base(b, b === 2 ? (isOF ? pf : [0, 18]) : pf), .92, .3));
    const pb = home ? [-6.5 * side, -2.6] : last === 3 && isOF ? [-26, 15] : null;   // 投手到接球點的後面後援
    if (isOF) {
      if (cut) { const b = BP[last || 2], r = last === 4 ? .32 : .55, p = [b[0] + (pf[0] - b[0]) * r, b[1] + (pf[1] - b[1]) * r]; const c2 = [p[0] - side * 1.8, p[1]]; if (Object.keys(f).some(z => z !== cut && f[z] && dist(end(z).slice(1), c2) < 2.4)) c2[0] -= side * 4; go(cut, c2, .9); }
      if (pb) go("P", pb, .9); else go("P", [-side * 3, 14], .5, .5);
      const wall = hyp(pf[0], pf[1]) > 86, back = wall ? [pf[0] - (side || 1) * 9, pf[1] - 5] : [pf[0] + u[0] * 9 - side * 2, pf[1] + u[1] * 9], near = k === "CF" ? (side < 0 ? "LF" : "RF") : "CF", far = OUTF.find(q => q !== k && q !== near); go(near, k === "CF" ? (wall ? [pf[0] + side * 10, pf[1] - 5] : [pf[0] + side * 3, pf[1] + 8]) : back, .85, .35); go(far, last === 3 && far === "LF" ? [-31, 36] : [AT[far][0] * .5, 54], .7, .45);
    } else {
      const line = h.dir < -12 ? "LF" : h.dir > 12 ? "RF" : "CF";
      if (trail && !f.C) { walk("C", [15, 4.5], .9, .55); walk("C", [26, 13], .9); }                      // 沒有得點圈跑者:捕手跟著打者跑,到一壘後面後援
      if (k === "C") go("P", [0, .6], .9, .3);                       // 捕手出去撿短打:投手補本壘
      if (k === "3B" || k === "SS") go("P", on[1] || on[2] ? [-15, 11] : [-3.5, 16.5], .6, .4); else go("P", k === "2B" ? [11, 17] : [3.5, 15], .75, .3);
      go("2B", k === "1B" || k === "C" ? [15, 30] : k === "P" ? [4.5, 44] : FP["2B"], .7); go("SS", k === "P" ? [-4.5, 44] : [-7, 41], .6);
      const rr = Math.max(hyp(pf[0], pf[1]) + 16, 48); go(line, [u[0] * rr, u[1] * rr], .7, .4); go("RF", [29, 38], .7, .4); go("CF", [side * 3, 56], .6, .4); go("LF", [-29, 38], .6, .4);
    }
    if (!trail && f.C && k !== "C" && dist(end("C").slice(1), BP[4]) > 3 && end("C")[1] < 14) walk("C", [0, .4], .8); else go("C", [0, .4], .5);   // 沒撿到短打的捕手回去守本壘
    if (out.tag && HITS[out.kind] && m.o + out.outs >= 3) { const x = out.moves.find(q => q.x); out.runs = out.moves.filter(q => !q.x && q.b === 4 && q.t1 < x.t1).map(q => q.w); }   // 第三個出局之前先回到本壘的才算分
    if (out.kind === "error" && !out.moves.some(q => q.x) && f[cov[1]]) out.T = Math.max(out.T, Math.min(end(cov[1])[0], out.T + 1));
    out.T = Math.max(out.T, tb + .45); if (bats && bats.b === 1) out.T = Math.max(out.T, bats.t1 + .95); if (air && on.some(Boolean)) out.T = Math.max(out.T, tf + 1.05);
  }
  // 投手看的打者威脅:中心棒次(3~5 棒)、強打者(力量 70 以上,或是隊上力量前兩名)、下一棒明顯比較弱、適不適合故意四壞(一壘空著、得點圈有人)
  function threat(m) { const O = off(m), i = O.idx, a = effOf(O, O.bats[i]), b = effOf(O, O.bats[(i + 1) % 9]), rk = O.bats.filter((c, j) => j !== i && effOf(O, c).pow > a.pow).length; return { mid: i >= 2 && i <= 4, big: a.pow >= 70 || rk < 2, weak: a.pow + a.con > b.pow + b.con + 15, open: m.bases[0] == null && (m.bases[1] != null || m.bases[2] != null) }; }
  // 電腦投手要不要牽制(每球投之前決定一次):日本聯盟開始會,聯盟越高越常抓。see:玩家的跑者離壘很遠時;idle:沒有要跑,偶爾也牽制一下。回傳丟哪個壘包,-1 是不牽制
  // 只看得到「離壘很遠」,強迫取分不會離遠,所以看不出來。抓不抓得到照 pickP
  const NPCPK = { from: 2, see: [0, 0, .12, .17, .22], idle: [0, 0, .02, .025, .03], wait: 800 };   // wait:跑者剛離壘(毫秒)還不會丟,也還不會投,玩家來得及取消
  function npcPick(m, lg, lead, rnd) { const p = stealPlan(m); if (!p || lg < NPCPK.from || rnd() >= (lead ? NPCPK.see : NPCPK.idle)[lg]) return -1; return p.l[Math.floor(rnd() * p.l.length)]; }
  // 電腦故意四壞:最後一局、平手或只領先一分、一壘空著、得點圈有人,打者明顯比下一棒強。一個打席決定一次
  function npcIbb(m, rnd) {
    if (m.inn < INN || m.b || m.s || m.bases[0] != null || (m.bases[1] == null && m.bases[2] == null)) return false; const O = off(m), df = def(m).score - O.score, key = [m.inn, m.half, O.idx, m.o, m.bases.join("-")].join();
    if (!m.ibk || m.ibk.key !== key) { const a = effOf(O, O.bats[O.idx]), b = effOf(O, O.bats[(O.idx + 1) % 9]); m.ibk = { key, on: df >= 0 && df <= 1 && a.pow >= 70 && a.pow + a.con > b.pow + b.con + 25 && rnd() < .6 ? 1 : 0 }; } return !!m.ibk.on;
  }
  // ---------- 玩家分身:記下玩家平常打電腦的習慣,別人挑戰時電腦照著這些習慣打 ----------
  // 每一項都是 [做了幾次, 機會幾次];太多就整體縮小,舊的習慣慢慢淡掉。dt:揮棒時機 [總和, 平方和, 次數];ae:準心偏差 [平方和, 次數];
  // ti:投第幾個球種(球種清單的順序,0 是主力球);loc:落點 5×5 格的次數。打滿 IMG.min 場電腦才能被挑戰
  const IMG = { min: 5, cap: 400, k: 12 }, IMGB = ["zs", "os", "big", "st", "bt", "pk", "po", "di", "ib"];
  function newImg() { const o = { v: 1, g: 0, dt: [0, 0, 0], ae: [0, 0], ti: [0, 0, 0, 0, 0], loc: Array(25).fill(0) }; IMGB.forEach(k => { o[k] = [0, 0]; }); return o; }
  function cleanImg(d) {                                             // 別人的分身資料先檢查,格式不對就當成沒有
    if (!d || typeof d !== "object") return null; const o = newImg(), num = (v, a, b) => Number.isFinite(+v) ? clamp(+v, a, b) : 0;
    IMGB.forEach(k => { const x = Array.isArray(d[k]) ? d[k] : []; o[k] = [num(x[0], 0, 1e4), num(x[1], 0, 1e4)]; o[k][0] = Math.min(o[k][0], o[k][1]); });
    o.g = num(d.g, 0, 1e6) | 0; o.dt = [0, 1, 2].map(i => num((d.dt || [])[i], i === 0 ? -1e6 : 0, 1e8)); o.ae = [0, 1].map(i => num((d.ae || [])[i], 0, 1e6)); o.ti = [0, 1, 2, 3, 4].map(i => num((d.ti || [])[i], 0, 1e4)); o.loc = Array.from({ length: 25 }, (_, i) => num((d.loc || [])[i], 0, 1e4)); return o;
  }
  const imgPack = o => JSON.stringify(o, (k, v) => typeof v === "number" ? +v.toFixed(2) : v);
  const fade = (l, n) => { if (n > IMG.cap) l.forEach((v, i) => { l[i] = v * .9; }); };
  const imgHit = (o, k, yes) => { const a = o[k]; a[1]++; if (yes) a[0]++; fade(a, a[1]); };
  // 打擊:這一球有沒有揮(短打、外吊球不算)。sw:{ dt, cx, cy, bx, by, big }
  function imgBat(o, pt, sw) { if (pt.po || sw && sw.bunt) return; imgHit(o, inZone(pt.x, pt.y) ? "zs" : "os", !!sw); if (!sw) return; o.dt[0] += sw.dt; o.dt[1] += sw.dt * sw.dt; o.dt[2]++; fade(o.dt, o.dt[2]); o.ae[0] += (sw.cx - sw.bx) ** 2 + (sw.cy - sw.by) ** 2; o.ae[1]++; fade(o.ae, o.ae[1]); imgHit(o, "big", !!sw.big); }
  const cell = v => clamp(Math.floor((v + 1.55) / 3.1 * 5), 0, 4);
  function imgPit(o, ti, x, y) { o.ti[clamp(ti, 0, 4)]++; o.loc[cell(y) * 5 + cell(x)]++; fade(o.ti, o.ti.reduce((a, b) => a + b, 0)); fade(o.loc, o.loc.reduce((a, b) => a + b, 0)); }
  // 機會太少的項目往電腦的預設值靠:次數越多越像本人
  const imgRate = (o, k, def) => { const a = o[k]; return (a[0] + def * IMG.k) / (a[1] + IMG.k); };
  const imgReady = o => !!o && o.g >= IMG.min;
  // 分身每週結算(週一 09:00 換週,跟每週任務一樣):分身勝率前五名送菁英抽,第一名 5 抽、二到五名 3 抽
  // 防洗戰績(firestore.rules 也照這些檢查):每位挑戰者每天對同一個分身只算一場、要綁 Google 而且這一季打過 IMGWK.real 場積分賽、
  // 開打後至少 IMGWK.dur 分鐘才能送結果;分身這週要被挑戰 IMGWK.min 場才排名次
  const IMGWK = { min: 5, real: 10, dur: 4, top: [5, 3, 3, 3, 3] }, imgWeek = t => weekOf(dayKey(t));
  const imgScore = (w, n) => n >= IMGWK.min ? Math.floor(w * 1000 / n) * 1000 + Math.min(n, 999) : 0;   // 勝率(千分之幾)× 1000 + 場數:勝率一樣時,被挑戰越多場的排前面
  function imgSwing(o, m, pt, lg, rnd, bunt) {
    if (pt.po) return null; const L = LEAGUE[lg], z = inZone(pt.x, pt.y);
    if (bunt) return Math.max(Math.abs(pt.x), Math.abs(pt.y)) < 1.25 || squeeze(m) ? { bunt: 1, cx: pt.x + gauss(rnd) * .27, cy: pt.y + gauss(rnd) * .24 - .1, bx: pt.x, by: pt.y, dt: 0 } : null;
    if (rnd() > (z ? imgRate(o, "zs", .7) : imgRate(o, "os", .3))) return null;
    const n = o.dt[2], w = n / (n + IMG.k), mu = n ? o.dt[0] / n : 0, sd0 = n > 1 ? Math.sqrt(Math.max(0, o.dt[1] / n - mu * mu)) : L.tim, sd = clamp(sd0 * w + L.tim * (1 - w), 12, 160), ae = o.ae[1] ? Math.sqrt(o.ae[0] / o.ae[1] / 2) : L.aim * AIM, a = clamp(ae * (o.ae[1] / (o.ae[1] + IMG.k)) + L.aim * AIM * (IMG.k / (o.ae[1] + IMG.k)), .03, 1.2);
    return { cx: pt.x + gauss(rnd) * a, cy: pt.y + gauss(rnd) * a, dt: mu * w + gauss(rnd) * sd, big: rnd() < imgRate(o, "big", .35), bx: pt.x, by: pt.y };
  }
  function imgPitch(o, m, lg, rnd) {
    const ty = P(pitcher(m)).types, wt = ty.map((_, i) => o.ti[Math.min(i, 4)] + (i ? 1 : 2)), tot = o.loc.reduce((a, b) => a + b, 0); let r = rnd() * wt.reduce((a, b) => a + b, 0), i = 0; while (i < ty.length - 1 && (r -= wt[i]) > 0) i++;
    if (tot < 10) { const a = aimPitch(m, lg, rnd); return makePitch(m, ty[i], a.x, a.y, rnd); }
    let q = rnd() * tot, c = 0; while (c < 24 && (q -= o.loc[c]) > 0) c++; const at = k => -1.55 + (k + rnd()) * 3.1 / 5; return makePitch(m, ty[i], at(c % 5), at(Math.floor(c / 5)), rnd);
  }
  // 左投面對一壘,看得到跑者:盜二壘的成功率比較低,一壘牽制比較容易抓到(二、三壘沒有差)
  const LHP = { steal: .07, pick: .025, big: .09 };
  // 盜壘成功率:跑者的跑速對上捕手的守備力,投手球速和球種也有一點影響
  function stealP(m, i, type) { const O = off(m), s = effOf(O, O.bats[m.bases[i]]).spd; if (i === 2) return clamp(.13 + (s - 58) * .004, .04, .3); const c = fielder(m, "C").fld, v = pitStat(m).vel; return clamp(.6 + (s - 58) * .0068 - (c - 58) * .0055 - (v - 58) * .0014 + (type && type !== "FB" ? .05 : 0) - (i === 1 ? .08 : 0) - (i === 0 && pitL(m) ? LHP.steal : 0), .08, .95); }
  // 牽制出局的機率:跑者離壘很遠(準備盜壘或裝的)才比較抓得到
  function pickP(m, i, big) { const O = off(m), s = effOf(O, O.bats[m.bases[i]]).spd, k = pitStat(m).ctl; return clamp(((big ? .3 : .04) + (k - 58) * .003 - (s - 58) * .002 + (i === 0 && pitL(m) ? (big ? LHP.big : LHP.pick) : 0)) * (i ? .7 : 1), .01, .5); }
// 現在按「盜壘」誰會跑:一壘或二壘有人就是那個人跑;一、二壘有人是雙盜壘;一、三壘有人只有一壘的跑。l 從前面的跑者排起
  const stealPlan = m => { const [a, b, d] = m.bases.map(x => x != null); return a && b && !d ? { k: "ds", l: [1, 0] } : b && !d ? { k: "st", l: [1] } : a && !b ? { k: "st", l: [0] } : null; };
  // 強迫取分:三壘有人就可以,壘上的人全部一起跑,打者短打
  const squeezePlan = m => m.bases[2] == null ? null : { k: "sq", l: [2, 1, 0].filter(i => m.bases[i] != null) };
  const toSecond = s => !!s && s.l[0] !== 2 && s.l.includes(0) && s.out < 1;   // 捕手會傳二壘(強迫取分時捕手只顧本壘)
  // 跑者起跑了,球沒有打出去的話會怎樣。捕手一次只能傳一個壘包:雙盜壘多半傳三壘;強迫取分沒碰到球,捕手拿著球等在本壘。out:被抓到的那個人,-1 是都安全
  function runSteal(m, l, type, less, rnd) { const g = l.filter(i => m.bases[i] != null); if (!g.length) return null; const i = g.length > 1 && g[0] === 1 && rnd() > .7 ? g[1] : g[0], o = { l: g, out: rnd() < stealP(m, i, type) - (less || 0) ? -1 : i }; if (!toSecond(o)) return o;
    // 捕手傳二壘:g 是真正的時間差(秒),正的 = 手套先碰到(出局)。差不到 0.06 秒時壘審有時候會看錯,越接近越容易,全部加起來大約 8%
    const near = rnd() < .4, a = near ? .012 + rnd() * .048 : .08 + rnd() * .17; o.g = +(o.out ? -a : a).toFixed(3); if (near && rnd() < .42 * (1 - a / .07)) o.out = o.out ? 0 : -1; return o;
  }
  const tagGap = s => s.g || (s.out === 0 ? .15 : -.15), tagBad = ev => tagGap(ev.steal) > 0 !== (ev.steal.out === 0), tagFlip = ev => ({ ...ev, steal: { ...ev.steal, out: ev.steal.out === 0 ? -1 : 0 } });   // tagBad:壘審看錯了;tagFlip:改判

  // 一球投完發生什麼事(打擊那一方判定)。sw 揮棒或 null;st 起跑的跑者(runSteal 的結果)或 null
  function pitchEvent(m, pt, sw, rnd, st) {
    const side = batL(m) ? 1 : -1; let ev;   // side:打者站在哪一邊
    if (!sw) { if (pt.hb && bodyHit(pt.x, pt.y, side > 0) > 0) return { k: "hbp" }; ev = { k: inZone(pt.x, pt.y) !== (rnd() < umpMiss(pt, fielder(m, "C").fld)) ? "strike" : "ball", look: 1 }; }
    else { const h = contact(sw, batStat(m), rnd, pt.km, pt); if (!h) ev = { k: "strike" }; else { const p = resolve(m, h, rnd, st ? st.l : null); ev = { k: p.kind === "foul" ? "foul" : "play", play: p }; } if (sw.bunt) ev.bunt = 1; }
    if (st) ev.steal = st; if (ev.k !== "ball" && ev.k !== "strike") return ev;
    // 捕手沒接好:挖地瓜和偏很遠的球最容易(暴投,2 = 捕逸:球沒那麼偏,是捕手的問題)。捕手守備好就擋得住
    const far = Math.max(0, pt.y - .95) * 1.3 + Math.max(0, Math.abs(pt.x) - 1.25) * .8 + Math.max(0, -1.4 - pt.y), c = fielder(m, "C").fld, k3 = ev.k === "strike" && m.s === 2, w = clamp(1.7 - c / 75, .35, 1.4); if (pt.po && ev.k === "ball") return ev; if (rnd() > (far * .13 + .002) * w * (k3 ? 4 : 1)) return ev;
    const kind = far > .25 ? 1 : 2; if (k3) { if (m.bases[0] == null || m.o === 2) { ev.d3 = rnd() < clamp(.3 + (batStat(m).spd - 60) * .006, .1, .6) ? kind : -1; } } else if ((!st || st.l[0] === 2) && m.bases.some(x => x != null) && !(ev.k === "ball" && m.b === 3)) { ev.wp = kind; delete ev.steal; }   // 強迫取分遇到暴投:跑者直接回來得分
    return ev;
  }
  // 把一球的結果套到比賽上。ev:{ k:"ball"|"strike"|"foul"|"play"|"hbp"|"pick"|"ibb", look, play, bunt, steal:{l,out}, wp, d3 }。回傳發生了什麼
  function apply(m, ev) {
    const O = off(m), D = def(m), oi = m.half, di = 1 - m.half, b = batter(m), B = bx(m, oi, b.p), pc = pitcher(m).p, PB = bx(m, di, pc), r = { kind: ev.k, runs: 0, outs: 0, done: false }, me = O.idx;
    // 得分。自責分算在「讓這位跑者上壘的投手」頭上;靠失誤、捕逸得的分,還有沒失誤的話早就三出局之後的分,都不算自責分
    const add = (l, free) => { l.forEach(w => { O.score++; r.runs++; inc(bx(m, oi, O.bats[w].p), "r"); O.line[m.inn - 1] = (O.line[m.inn - 1] || 0) + 1; const o = m.own[w] || { p: pc }; if (!free && !o.u && m.o + m.eo < 3) inc(bx(m, di, o.p), "er"); }); };
    if (O.line[m.inn - 1] == null) O.line[m.inn - 1] = 0;
    const outs = n => { m.o += n; r.outs += n; inc(PB, "out", n); }, next = () => { r.done = true; m.led = 1; m.hb = 0; O.pa = (O.pa || 0) + 1; O.idx = (O.idx + 1) % 9; m.b = m.s = 0; };
    // 有人被抓到的話,一起跑的另一個人不算盜壘成功。free:捕手漏接,都安全
    const steal = (free, only) => { const s = ev.steal; if (!s || m.o > 2) return; const out = free ? -1 : s.out, l = only || s.l; r.steal = { l, out }; l.forEach(i => { const w = m.bases[i]; if (w == null) return; const q = bx(m, oi, O.bats[w].p); m.bases[i] = null; if (i === out) { inc(q, "cs"); outs(1); return; } if (m.o < 3) { if (i === 2) add([w]); else m.bases[i + 1] = w; if (out < 0 && !free) inc(q, "sb"); } }); };
    const first = (u, rbi) => { if (m.bases[0] != null) { if (m.bases[1] != null) { if (m.bases[2] != null) { add([m.bases[2]], u); if (rbi) inc(B, "rbi"); } m.bases[2] = m.bases[1]; } m.bases[1] = m.bases[0]; } m.bases[0] = me; m.own[me] = { p: pc, u }; };   // 打者上一壘,有人就往前推
    const loose = () => { if (!ev.wp || ev.steal) return; const pb = ev.wp === 2, b3 = m.bases[2]; r.wp = ev.wp; if (b3 != null) add([b3], pb); m.bases = [null, m.bases[0], m.bases[1]]; inc(PB, pb ? "pb" : "wp"); };
    const strike3 = () => { r.kind = "k"; inc(B, "ab"); inc(B, "so"); inc(PB, "pso"); if (ev.d3 > 0) { r.d3 = ev.d3; if (m.bases[0] == null) steal(true); first(ev.d3 === 2); } else { if (ev.d3) r.d3 = ev.d3; outs(1); if (m.o < 3 && !r.fb) steal(); } next(); };
    if (ev.k === "ball") { m.b++; if (m.b >= 4) { r.kind = "walk"; inc(B, "bb"); inc(PB, "pbb"); if (m.bases[0] == null) steal(); else if (m.bases[1] == null && ev.steal && ev.steal.l[0] === 2) steal(false, [2]); first(false, true); next(); } else { steal(); loose(); } }
    else if (ev.k === "ibb") { r.kind = "walk"; r.ibb = 1; inc(B, "bb"); inc(PB, "pbb"); first(false, true); next(); }   // 故意四壞:不用投球,打者直接上一壘
    else if (ev.k === "hbp") { inc(B, "hbp"); inc(PB, "phb"); const n = (m.hb || 0) + 1; first(false, true); next(); r.hb = n; m.hb = n > 2 ? 0 : n; }   // hb:連續幾位打者被觸身球;第三位會引發雙方衝突,之後重新算
    else if (ev.k === "strike") { m.s++; if (m.s >= 3) strike3(); else { steal(); loose(); } }
    else if (ev.k === "foul") { if (m.s < 2) m.s++; else if (ev.bunt) { m.s++; r.fb = 1; strike3(); } }   // 兩好球後短打成界外 = 三振
    else if (ev.k === "pick") { if (ev.out && m.bases[ev.i] != null) { m.bases[ev.i] = null; outs(1); } }
    else {
      const p = ev.play; r.kind = p.kind; r.play = p; const fk = p.by && (p.by === "P" ? pc : D.bats.find(x => x.pos === p.by).p);
      if (p.outs || p.e) { inc(bx(m, di, fk), "ch"); if (p.e) inc(bx(m, di, fk), "e"); }
      const end = m.o + p.outs >= 3;
      const nb = m.bases.slice(); p.moves.forEach(q => { if (q.a > 0) nb[q.a - 1] = null; }); p.moves.forEach(q => { if (!q.x && q.b < 4) nb[q.b - 1] = q.w; });
      // 再見安打:致勝那一分回來比賽就結束,後面的跑者不算分(全壘打全部都算)
      if (m.half === 1 && m.inn >= INN && p.kind !== "hr") p.runs = p.runs.slice(0, Math.max(0, m.sides[0].score - m.sides[1].score + 1));
      m.own[me] = { p: pc, u: p.kind === "error" }; if (p.kind === "fc") { const x = p.moves.find(q => q.x && q.a > 0); if (x && m.own[x.w]) m.own[me] = { ...m.own[x.w] }; }   // 野手選擇:換上來的人算在原本投手頭上
      if (!(end && !HITS[p.kind])) { add(p.runs, !!p.e); if (!p.e) inc(B, "rbi", p.kind === "dp" ? 0 : p.runs.length); } else p.runs = [];
      if (p.kind === "error") m.eo++;
      m.bases = nb; if (p.sf) inc(B, "sf"); else if (p.sac) inc(B, "sac"); else inc(B, "ab"); const n = HITS[p.kind]; if (n) { inc(B, "h"); inc(PB, "ph"); if (n === 2) inc(B, "d2"); if (n === 3) inc(B, "d3"); if (n === 4) inc(B, "hr"); }
      outs(p.outs); next();
    }
    if (m.o >= 3) { r.change = true; if (!r.done) { m.b = m.s = 0; } }
    const walkoff = m.half === 1 && m.inn >= INN && m.sides[1].score > m.sides[0].score;
    const lead = m.sides[1].score - m.sides[0].score;                  // 差 10 分以上就提前結束(先攻領先時,要讓後攻打完這一局)
    if (walkoff || (m.half === 1 && lead >= MERCY) || (r.change && (m.half === 1 ? -lead : lead) >= MERCY)) { m.over = true; r.over = true; r.mercy = !walkoff; } else if (r.change) {
      m.o = m.b = m.s = m.eo = m.inf = m.hb = m.led = 0; m.own = {}; m.bases = [null, null, null];
      if (m.half === 0) { if (m.inn >= INN && m.sides[1].score > m.sides[0].score) m.over = r.over = true; else m.half = 1; } else if (m.inn >= INN) m.over = r.over = true; else { m.half = 0; m.inn++; }
    }
    return r;
  }
  // 換投手:p 是換誰(球員編號,從 arms 裡選),沒給就是名單上的後援。一場只能換一次;選別人的話跟後援對調
  const arms = (m, sd) => [m.sides[sd].rp, ...m.sides[sd].pen], armOf = (m, sd, c) => { const d = m.sides[sd]; return effOf({ all: [...d.bats, d.sp, c] }, c); };
  function subPitcher(m, sd, p) { const s = m.sides[sd]; if (s.pit === "rp") return false; const i = p == null ? -1 : s.pen.findIndex(c => c.p === p); if (i >= 0) { [s.rp, s.pen[i]] = [s.pen[i], s.rp]; s.all = [...s.bats, s.sp, s.rp]; } s.pit = "rp"; s.en = RP_EN; s.pn = 0; s.ip = 0; return true; }

  return { audit, played, tooLong, rhythm, IDLE, TAPS, GAPS, dayKey, dayStart, fixClock, nextReset, seasonKey, seasonEnd, seasonName, TEAMS, RAR, POS, POSN, PIT, ARCH, PLAYERS, URS, URSET, urOpen, urNow, netOn, fielder, runV, thr, SKILL, rateOf, urLeft, URGIFT, urGiftOf, urGift, ready, fansOn, WHO, COND, STATN, KEYS, MAXLV, MAXSTAR, STARUP, GAMEXP, WINXP, UPXP, PLAYTK, UPTK, REGTK, REFTK, cast, setCast, QXP, QUEST, questNow, nextTk, QNET, QALL, WEEK, DAYTK, WEEKTK, weekOf, weekEnd, dyWeek, dyWeekEnd, addNet, addPal, palLeft, nextFoe, unFoe, CLUB, SIGN, signOf, sign, BADGE, badges, badgeN, badge, ACH, ACHTK, ac, acRun, ACHMAX, ACHALL, achs, achN, achPt, claim, claimAll, WKR, WKP, wkend, wkOf, wkWin, PALTK, SLOTS, LEAGUE, POOL, PITY, DAILY, MAXCARDS, PRIZE, INN, FP, BP, HITS, cam, lift,
    seeded, gauss, clamp, P, stats, eff, synergy, power, cleanName, renameAt, rename, fullAt, newSave, suppOf, supply, CGIFT, catOf, catGift, daily, draw, starUp, autoN, mats, STARN, starOf, lvOf, need, spent, cost, gain, train, upgrade, quests, inLine, autoLine, autoBat, lineScore, setSlot, SPEN, tiredOf, spEn, BATEN, batEn, tierOf, condOf, weak, powNow, tire, fresh, nextSP, nextLine, rest, lineError, palTeam, RESTG, restLeft, RESTMIN, RESTPOS, manOf, restGap, recall, lineCards, mates, canPlay, fillC, fixC, posFit, side, squad, RP_EN, arms, armOf, cleanSide, coTeam, cleanCo, packMatch, loadMatch, lock, DERBY, derbyPitch, derbyOf, derbyEnd, leagueOf, npcSide, settle, addResult, rates, teamStat, fmtAvg,
    STN, stands, stand, npcStand, newWx, windV, WIND, newMatch, off, def, batter, pitcher, batStat, pitStat, effOf, usePitch, travel, kmh, ZX, ZY, BALL, CM, NEAR, ABS, inZone, gapZone, umpMiss, wrong, absSide, flip, snap, back, BATX, bodyHit, cursorR, contact, npcSwing, npcPitch, aimPitch, makePitch, npcIbb, npcPick, NPCPK, threat, IMG, newImg, cleanImg, imgPack, imgHit, imgBat, imgPit, imgRate, imgReady, imgSwing, imgPitch, IMGWK, imgWeek, imgScore, pitchOut, canOut, POUT, resolve, stealP, pickP, stealPlan, squeezePlan, toSecond, runSteal, tagGap, tagBad, tagFlip, canIn, drawnIn, posOf, npcIn, pitchEvent, apply, batL, pitL, npcBunt, order, subPitcher, fence };
})();
