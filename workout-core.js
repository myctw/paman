// 健身計時器的計算:課表、進度、提示音音軌。不碰畫面,測試:node scripts/test-workout.cjs
const WK = (() => {
  const LIM = { rest: [5, 900], kg: [0, 999], reps: [1, 999], sec: [5, 900], sets: 20, ex: 40, plans: 12, keep: 30, free: 3, gone: 1000, name: 24, log: 3000 };
  const num = (v, [lo, hi], d, dec) => { const n = parseFloat(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, dec ? Math.round(n * 100) / 100 : Math.round(n))) : d; };
  const text = (v, d) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, LIM.name) || d;
  const newEx = (n = "", rest = 90) => ({ n, rest, sets: [1, 2, 3].map(() => ({ kg: 0, reps: 10 })) });
  // 動作庫:分類勾選用。算秒數的動作另外列;練法是 [名稱, 組數, 次數, 休息秒數]
  const LIB = [["胸", "坐姿推胸機 上斜推胸機 蝴蝶機夾胸 槓鈴臥推 啞鈴臥推 上斜臥推 伏地挺身 跪姿伏地挺身"], ["背", "引體向上 滑輪下拉 槓鈴划船 啞鈴划船 坐姿划船 輔助引體向上機 背部伸展機 硬舉 俯臥超人式"], ["腿", "深蹲 前蹲舉 腿推 弓箭步 硬舉 羅馬尼亞硬舉 臀推 腿後彎舉 腿伸展 提踵 徒手深蹲 後跨弓箭步 保加利亞分腿蹲 臀橋 靠牆坐 大腿內收機 坐姿提踵機"], ["臀", "臀推機 髖外展機 後踢機 臀推 臀橋 羅馬尼亞硬舉"], ["肩", "肩推機 側平舉機 反向蝴蝶機 滑輪面拉 肩推 側平舉 派克伏地挺身"], ["手臂", "二頭彎舉機 三頭伸展機 滑輪二頭彎舉 二頭彎舉 三頭下壓 椅子撐體"], ["核心", "捲腹機 轉體機 棒式 側棒式 捲腹 仰臥起坐 仰臥抬腿 死蟲式 鳥狗式 登山者"], ["有氧", "開合跳 高抬膝 原地踏步 波比跳 深蹲跳"], ["暖身", "蹲站舉手 毛毛蟲爬行 夾肘擴胸 扶牆伏地挺身 肩胛伏地挺身 貓牛式 徒手下拉 俯身徒手划船 手臂繞圈 手臂側舉過頭 牆壁天使 前後擺腿 站姿抱膝 半蹲 髖部前彎 站姿側抬腿 跪姿後抬腿 手腕屈伸 徒手彎舉 過頭伸直手臂 站姿側彎 站姿提膝捲腹"], ["伸展", "眼鏡蛇伸展"]].map(([t, l]) => ({ t, l: l.split(" ") }));
  const SECS = new Set("棒式 側棒式 靠牆坐 登山者 開合跳 高抬膝 原地踏步 眼鏡蛇伸展 蹲站舉手 毛毛蟲爬行 夾肘擴胸 扶牆伏地挺身 肩胛伏地挺身 貓牛式 徒手下拉 俯身徒手划船 手臂繞圈 手臂側舉過頭 牆壁天使 前後擺腿 站姿抱膝 半蹲 髖部前彎 站姿側抬腿 跪姿後抬腿 手腕屈伸 徒手彎舉 過頭伸直手臂 站姿側彎 站姿提膝捲腹".split(" ")), WAYS = [["增肌", 3, 12, 60], ["力量", 5, 5, 180], ["耐力", 3, 20, 45]];
  const pick = (n, [, s, reps, rest]) => ({ n, rest, sets: Array.from({ length: s }, () => ({ kg: 0, reps, ...(SECS.has(n) ? { sec: 30 } : {}) })) });
  // 固定式器材課表(含滑輪機,不用槓鈴和啞鈴),一鍵加到我的課表。每個動作是 [名稱, 練到哪裡, 組數, 次數, 休息秒數]
  const GYM = [
    ["全身", "新手，或一週只練兩三天", [["腿推", "大腿、臀部", 3, 12, 90], ["坐姿推胸機", "胸", 3, 12, 90], ["滑輪下拉", "背", 3, 12, 90], ["腿後彎舉", "大腿後側", 3, 12, 60], ["肩推機", "肩膀", 3, 12, 60], ["坐姿划船", "背", 3, 12, 60], ["捲腹機", "腹部", 3, 15, 60]]],
    ["胸", "整個胸部、上胸、三頭", [["坐姿推胸機", "整個胸部", 3, 10, 90], ["上斜推胸機", "上胸", 3, 10, 90], ["蝴蝶機夾胸", "整個胸部，夾緊停一下", 3, 12, 60], ["三頭下壓", "上臂後側，推胸也會用到", 3, 12, 60]]],
    ["背", "背部寬度、厚度、下背", [["滑輪下拉", "背部寬度", 3, 10, 90], ["坐姿划船", "背部厚度", 3, 10, 90], ["輔助引體向上機", "背部寬度", 3, 8, 90], ["背部伸展機", "下背", 3, 12, 60]]],
    ["肩", "肩膀前側、側邊、後側", [["肩推機", "肩膀前側", 3, 10, 90], ["側平舉機", "肩膀側邊", 3, 15, 60], ["反向蝴蝶機", "肩膀後側", 3, 15, 60], ["滑輪面拉", "肩膀後側、上背", 3, 15, 60]]],
    ["腿", "大腿前後、內側、小腿", [["腿推", "大腿、臀部", 3, 10, 90], ["腿伸展", "大腿前側", 3, 12, 60], ["腿後彎舉", "大腿後側", 3, 12, 60], ["大腿內收機", "大腿內側", 3, 15, 60], ["坐姿提踵機", "小腿", 3, 15, 60]]],
    ["臀", "整個臀部、臀部側邊", [["臀推機", "整個臀部", 3, 10, 90], ["腿推", "腳踩高一點，臀部更出力", 3, 12, 90], ["後踢機", "臀部，左右各做 12 次", 3, 12, 60], ["髖外展機", "臀部側邊", 3, 15, 60]]],
    ["手臂", "二頭、三頭", [["二頭彎舉機", "上臂前側", 3, 12, 60], ["三頭下壓", "上臂後側", 3, 12, 60], ["滑輪二頭彎舉", "上臂前側", 3, 12, 60], ["三頭伸展機", "上臂後側", 3, 12, 60]]],
    ["核心", "腹部、側腹、下背", [["捲腹機", "腹部", 3, 15, 60], ["轉體機", "側腹，左右各做 12 次", 3, 12, 60], ["背部伸展機", "下背", 3, 12, 60]]]
  ].map(([t, d, l]) => ({ t, d, n: "器材・" + t, l: l.map(([n, m, ...k]) => ({ m, e: pick(n, ["", ...k]) })) }));
  const gym = g => ({ n: g.n, ex: JSON.parse(JSON.stringify(g.l.map(q => q.e))) });
  // 換動作:組數、重量、休息留著,只有算次和算秒不同時才換
  const swap = ({ note, ...e }, n) => ({ ...e, n, sets: e.sets.map(({ sec, ...s }) => SECS.has(n) ? { ...s, sec: sec || 30 } : s) });
  // 加減一格:先對齊整格,例如 41 公斤加 2.5 會到 42.5
  const nudge = (v, d) => { const a = Math.abs(d), k = v / a; return (d > 0 ? Math.floor(k + 1e-9) + 1 : Math.ceil(k - 1e-9) - 1) * a; };
  const sizes = (e, k) => { const l = e.sets.map(s => s[k] || 0), lo = Math.min(...l), hi = Math.max(...l); return lo === hi ? String(lo) : l.length > 6 ? `${lo} 到 ${hi}` : l.join("/"); };
  const brief = (e, u) => `${e.sets.length} 組 × ` + (e.sets[0].sec ? sizes(e, "sec") + " 秒" : sizes(e, "reps") + " 次") + (u && e.sets.some(s => s.kg && !s.sec) ? `，${sizes(e, "kg")} ${u}` : "") + `，休息 ${e.rest} 秒`;
  const sample = () => ({ n: "我的課表", ex: [{ n: "槓鈴臥推", rest: 90, sets: [{ kg: 40, reps: 10 }, { kg: 50, reps: 8 }, { kg: 50, reps: 8 }] }, { n: "啞鈴划船", rest: 60, sets: [{ kg: 16, reps: 12 }, { kg: 16, reps: 12 }, { kg: 16, reps: 12 }] }] });
  // 一筆訓練紀錄。ex 是每個動作實際做的:[[名稱, [[重量, 次數] 或 [0, 0, 秒數], …]], …]。舊的紀錄和套餐沒有 ex
  function cleanLog(x) {
    if (!x || !(x.at > 0) || !(x.fin >= x.at)) return null;
    const ex = (Array.isArray(x.ex) ? x.ex : []).slice(0, LIM.ex).filter(e => Array.isArray(e) && Array.isArray(e[1])).map(([n, l]) => [text(n, ""), l.filter(Array.isArray).slice(0, LIM.sets).map(s => s[2] > 0 ? [0, 0, num(s[2], [1, LIM.sec[1]], 1)] : [num(s[0], LIM.kg, 0, 1), num(s[1], LIM.reps, 1)])]).filter(e => e[0] && e[1].length);
    return { n: text(x.n, "課表"), at: +x.at, fin: +x.fin, sets: num(x.sets, [0, 9999], 0), kg: num(x.kg, [0, 1e9], 0), unit: x.unit === "lb" ? "lb" : "kg", ...(x.pk ? { pk: text(x.pk, "") } : {}), ...(ex.length ? { ex } : {}) };
  }
  // 刪掉的課表和紀錄:{ 編號: 什麼時候刪的 },按了復原是負的時間,備份時比較晚的算數。太多就留最近的
  const trim = g => Object.fromEntries(Object.entries(g && typeof g === "object" ? g : {}).filter(([, t]) => Number.isFinite(t) && t).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, LIM.gone));
  // 存檔讀進來先整理,壞掉的欄位用預設值
  function clean(d) {
    d = d && typeof d === "object" ? d : {}; const arr = v => Array.isArray(v) ? v : [], plans = arr(d.plans).slice(0, LIM.keep).map(p => ({ ...(p && p.id ? { id: text(p.id, ""), t: +p.t || 0, h: text(p.h, "") } : {}), n: text(p && p.n, "課表"), ex: arr(p && p.ex).slice(0, LIM.ex).map(e => ({ n: text(e && e.n, ""), rest: num(e && e.rest, LIM.rest, 90), ...(e && e.note ? { note: text(e.note, "") } : {}), sets: arr(e && e.sets).slice(0, LIM.sets).map(s => ({ kg: num(s && s.kg, LIM.kg, 0, 1), reps: num(s && s.reps, LIM.reps, 10), ...(s && s.sec > 0 ? { sec: num(s.sec, LIM.sec, 30) } : {}) })) })).filter(e => e.sets.length) }));
    if (!plans.length) plans.push(sample()); const o = d.set || {}, r = d.run;
    const log = arr(d.log).map(cleanLog).filter(Boolean).slice(0, LIM.log);
    return { plans, log, gone: trim(d.gone), ...(d.uid ? { uid: String(d.uid) } : {}), cur: num(d.cur, [0, plans.length - 1], 0), set: { snd: o.snd !== false, voice: o.voice !== false, lock: o.lock === true, unit: o.unit === "lb" ? "lb" : "kg", ut: +o.ut || 0, hiit: HMIN(o.hiit), pack: Object.fromEntries(PACKS.map(p => [p.pk, packSet(o.pack && o.pack[p.pk])])) }, run: r && r.plan && arr(r.plan.ex).length && ["work", "rest", "done"].includes(r.ph) && steps(r.plan)[r.i] ? r : null };
  }
  // 沒註冊:最多 LIM.free 份課表,不能記重量(已經存的不會刪,註冊後就回來)
  const max = reg => reg ? LIM.plans : LIM.free, lite = p => ({ ...p, ex: p.ex.map(e => ({ ...e, sets: e.sets.map(s => ({ ...s, kg: 0 })) })) });
  const steps = p => p.ex.flatMap((e, x) => e.sets.map((s, i) => ({ x, i })));
  // 算秒數的動作(棒式、拉伸)做的時候也會倒數。ticking:現在有沒有在倒數
  const timed = r => r.ph === "work" && at(r).s.sec > 0, ticking = r => r.ph === "rest" || timed(r), READY = 10;
  // 進度:i 做到第幾組;ph:work 做組、rest 休息、done 結束;end 休息結束的時間,left 暫停時剩幾毫秒
  // 第一個動作算秒數的話,先給 READY 秒擺好姿勢
  const start = (p, now) => { const s = READY * 1000, r = { plan: JSON.parse(JSON.stringify(p)), i: 0, ph: "work", at: now, end: 0, all: 0, left: null }; return timed(r) ? { ...r, ph: "rest", all: s, end: now + s } : r; };
  const at = r => { const q = steps(r.plan)[r.i], e = r.plan.ex[q.x]; return { ...q, e, s: e.sets[q.i], n: e.sets.length }; };
  // 做完一組:還有下一組就開始休息(秒數照剛做完的動作),i 先移到下一組;最後一組做完就結束
  function done(r, now) { if (r.ph !== "work") return r; if (timed(r)) { const s = at(r).s, k = Math.ceil(remain(r, now) / 1000); if (k > 0) s.did = Math.max(1, s.sec - k); else delete s.did; } const l = steps(r.plan); if (r.i + 1 >= l.length) return finish(r, now, l.length); const s = at(r).e.rest * 1000; return { ...r, i: r.i + 1, ph: "rest", all: s, end: now + s, left: null }; }
  // 結束訓練(做完或提早結束):n 是做完幾組。at 是開始時間、fin 是結束時間
  const finish = (r, now, n) => ({ ...r, ph: "done", fin: now, n: n == null ? r.i : n, left: null });
  const record = (r, unit) => cleanLog({ n: r.plan.n, at: r.at, fin: r.fin, sets: r.n, kg: Math.round(total(r.plan, r.n)), unit, pk: r.plan.pk, ex: r.plan.pk ? [] : did(r.plan, r.n) });
  const did = (p, n) => { const o = []; steps(p).slice(0, n).forEach(q => { const e = p.ex[q.x], s = e.sets[q.i]; if (!q.i) o.push([e.n, []]); o[o.length - 1][1].push(s.sec ? [0, 0, s.did || s.sec] : [s.kg, s.reps]); }); return o; };
  // 訓練中改第 k 組實際的重量或次數。重量改了,這個動作後面原本一樣重的組也跟著改
  function fix(r, k, key, v) {
    const q = steps(r.plan)[k], e = q && r.plan.ex[q.x]; if (!e || e.sets[q.i].sec) return r; const was = e.sets[q.i][key], val = num(v, LIM[key], was, key === "kg");
    return { ...r, plan: { ...r.plan, ex: r.plan.ex.map((z, x) => x !== q.x ? z : { ...z, sets: z.sets.map((s, i) => i === q.i || key === "kg" && i > q.i && s.kg === was ? { ...s, [key]: val } : s) }) } };
  }
  // 公斤和磅換算,同單位原樣回傳
  const conv = (kg, a, b) => a === b || !kg ? kg : Math.round((b === "lb" ? kg * 2.20462 : kg / 2.20462) * 10) / 10;
  // 某個動作的歷史,新的在前:[{ at, sets: [[重量, 次數, 秒數]] }],重量換成 unit
  const hist = (log, n, unit) => log.map(x => ({ at: x.at, sets: (x.ex || []).filter(e => e[0] === n).flatMap(e => e[1]).map(s => s[2] ? s : [conv(s[0], x.unit, unit), s[1]]) })).filter(x => x.sets.length).sort((a, b) => b.at - a.at);
  // 上次這個動作的第 i 組;上次組數比較少就看最後一組
  const last = (log, n, i, unit) => { const q = hist(log, n, unit)[0]; return q ? { at: q.at, s: q.sets[Math.min(i, q.sets.length - 1)] } : null; };
  // 估計最大重量(只做一下):Epley 公式,超過 12 下不準,不算
  const e1rm = ([kg, reps]) => kg > 0 && reps > 0 && reps <= 12 ? Math.round((reps === 1 ? kg : kg * (1 + reps / 30)) * 10) / 10 : 0;
  // 一組拿什麼比:有重量比重量,徒手比次數,算秒的比秒數
  const kind = s => s[2] ? "sec" : s[0] > 0 ? "kg" : "reps", val = s => s[2] || s[0] || s[1];
  const top = (l, k) => Math.max(0, ...l.filter(s => kind(s) === k).map(val));
  // 做完的前 n 組裡破紀錄的:{ 動作名稱: { k 第幾組, kind, v } }。要以前做過同一種才算,第一次不算
  function prs(log, r, n, unit) {
    const o = {}, seen = {}; if (r.plan.pk) return o; const old = log.filter(x => x.at !== r.at);
    steps(r.plan).slice(0, n).forEach((q, k) => { const e = r.plan.ex[q.x], z = e.sets[q.i], s = z.sec ? [0, 0, z.did || z.sec] : [z.kg, z.reps], t = kind(s), id = e.n + "/" + t; if (!e.n) return; if (!(id in seen)) seen[id] = top(hist(old, e.n, unit).flatMap(x => x.sets), t); if (seen[id] && val(s) > seen[id]) { seen[id] = val(s); o[e.n] = { k, kind: t, v: val(s) }; } });
    return o;
  }
  // 每個練過的動作:最近練的在前。pts 每次訓練的最好成績(舊的在前),kg 表示有重量,看的是重量。reg 沒註冊不看重量
  function progress(log, unit, reg) {
    const m = new Map(); [...log].sort((a, b) => b.at - a.at).forEach(x => (x.ex || []).forEach(e => { if (!m.has(e[0])) m.set(e[0], 0); }));
    return [...m.keys()].map(n => { const h = hist(log, n, unit), all = h.flatMap(x => x.sets), k = all.some(s => s[2]) && h[0].sets[0][2] ? "sec" : reg && all.some(s => s[0] > 0) ? "kg" : "reps", best = l => k === "reps" ? Math.max(0, ...l.filter(s => !s[2]).map(s => s[1])) : top(l, k);
      return { n, kind: k, h, pts: h.map(x => ({ at: x.at, v: best(x.sets), sets: x.sets })).filter(q => q.v).reverse(), best: best(all), rm: k === "kg" ? Math.max(0, ...all.map(e1rm)) : 0, reps: Math.max(0, ...all.map(s => s[1])) }; });
  }
  // 練完把實際的重量和次數存回課表。同名、組數一樣的動作才改;回傳改好的課表,沒有不同就回傳 null。沒註冊只改次數
  function learn(p, r, reg) {
    let ch = false; const ex = p.ex.map((e, x) => { const z = r.plan.ex[x]; if (!z || z.n !== e.n || z.sets.length !== e.sets.length) return e; return { ...e, sets: e.sets.map((s, i) => { const n = r.plan.ex.slice(0, x).reduce((a, q) => a + q.sets.length, 0) + i, w = z.sets[i]; if (n >= r.n || s.sec || w.sec) return s; const kg = reg ? w.kg : s.kg; if (kg === s.kg && w.reps === s.reps) return s; ch = true; return { ...s, kg, reps: w.reps }; }) }; });
    return ch ? { ...p, ex } : null;
  }

  // ---------- 雲端備份 ----------
  // 課表各有編號 id、改過的時間 t、內容的指紋 h。內容跟指紋不同就是改過,蓋上新的時間。還沒動過的範例 t 是 0
  const hash = s => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = a * 33 ^ c; b = b * 31 + c | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
  const body = p => hash(JSON.stringify([p.n, p.ex.map(e => [e.n, e.rest, e.note || "", e.sets.map(s => [s.kg, s.reps, s.sec || 0])])]));
  const newId = () => Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10), SAMPLE = body(sample());
  function stamp(D, now) { D.plans.forEach(p => { const h = body(p); if (!p.id) { p.id = newId(); p.t = h === SAMPLE ? 0 : now; } else if (p.h !== h) p.t = now; p.h = h; }); return D; }
  const month = x => new Date(x.at).toISOString().slice(0, 7);
  // 要放到雲端的樣子:main 是課表、刪除的記號和單位;紀錄照月份分開放,mon 是 { 月份: 字串 }
  function pack2(D) {
    const mon = {}; [...D.log].sort((a, b) => a.at - b.at).forEach(x => { (mon[month(x)] = mon[month(x)] || []).push(x); }); Object.keys(mon).forEach(k => { mon[k] = JSON.stringify(mon[k]); });
    return { main: JSON.stringify({ plans: D.plans.map(({ id, t, h, n, ex }) => ({ id, t, h, n, ex })), gone: Object.fromEntries(Object.entries(D.gone).sort(([a], [b]) => a < b ? -1 : 1)), unit: D.set.unit, ut: D.set.ut }), mon };
  }
  // 兩邊合併:課表同一份留比較晚改的,紀錄兩邊都留,刪掉的不會跑回來。合併幾次結果都一樣
  function merge(L, C) {
    const gone = trim([L.gone, C.gone].reduce((o, g) => { Object.entries(g).forEach(([k, t]) => { if (Math.abs(t) >= Math.abs(o[k] || 0)) o[k] = t; }); return o; }, {})), live = p => !(gone[p.id] > 0 && gone[p.id] >= p.t);
    const mine = new Map(L.plans.map(p => [p.id, p])), plans = C.plans.map(c => { const l = mine.get(c.id); mine.delete(c.id); return l && (l.t > c.t || l.t === c.t && l.h >= c.h) ? l : c; }).filter(live), hs = new Set(plans.map(p => p.h));
    L.plans.forEach(p => { if (mine.has(p.id) && live(p) && !hs.has(p.h) && (p.t || !plans.length)) plans.push(p); });
    const logs = new Map(); [...C.log, ...L.log].forEach(x => { const o = logs.get(x.at); if (!(gone["L" + x.at] > 0) && (!o || x.ex && !o.ex)) logs.set(x.at, x); });
    const cur = L.plans[L.cur], i = plans.findIndex(p => cur && (p.id === cur.id || p.h === cur.h)), u = C.set.ut > L.set.ut ? C.set : L.set;
    return { ...L, plans: plans.length ? plans.slice(0, LIM.keep) : stamp({ plans: [sample()] }, 0).plans, log: [...logs.values()].sort((a, b) => b.at - a.at).slice(0, LIM.log), gone, cur: Math.max(0, i), set: { ...L.set, unit: u.unit, ut: u.ut } };
  }
  // 跟雲端對一次。get(月份或 "") 讀、put(月份或 "", 內容) 寫,main 裡的 m 是每個月的指紋,一樣的月份不用讀也不用寫。回傳雲端現在的樣子
  async function sync(D, get, put) {
    const main = await get(""), m = main && main.m || {}, mine = pack2(D).mon, need = Object.keys(m).filter(k => m[k] !== hash("[]") && (!mine[k] || hash(mine[k]) !== m[k])), logs = (await Promise.all(need.map(get))).flatMap(s => s ? JSON.parse(s.d) : []);
    let c = {}; if (main) c = JSON.parse(main.d); const C = clean({ plans: c.plans, gone: c.gone, log: logs, set: { unit: c.unit, ut: c.ut } }); if (!main) C.plans = [];
    const M = merge(D, C), o = pack2(M), nm = {}; Object.keys(o.mon).forEach(k => { nm[k] = hash(o.mon[k]); }); Object.keys(m).forEach(k => { if (!(k in nm)) nm[k] = hash("[]"); });
    Object.keys(nm).forEach(k => { if (nm[k] !== m[k]) put(k, { d: o.mon[k] || "[]" }); });
    const same = main && main.d === o.main && Object.keys(nm).every(k => nm[k] === m[k]); if (!same) put("", { d: o.main, m: nm });
    return M;
  }
  // 運動多久:一小時內 12:05,超過 1:02:05
  const span = ms => { const s = Math.max(0, Math.floor(ms / 1000)), p = n => String(n).padStart(2, "0"), hr = Math.floor(s / 3600); return hr ? `${hr}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}` : `${Math.floor(s / 60)}:${p(s % 60)}`; };
  // 統計:照開始那天(當地時間)算。years:[{ y, n, ms }] 新的在前;months:一年 12 個月 [{ n, ms }]
  const sumUp = (o, x) => { o.n++; o.ms += x.fin - x.at; };
  function years(log) { const m = new Map(); log.forEach(x => { const y = new Date(x.at).getFullYear(); if (!m.has(y)) m.set(y, { y, n: 0, ms: 0 }); sumUp(m.get(y), x); }); return [...m.values()].sort((a, b) => b.y - a.y); }
  function months(log, y) { const l = Array.from({ length: 12 }, () => ({ n: 0, ms: 0 })); log.forEach(x => { const d = new Date(x.at); if (d.getFullYear() === y) sumUp(l[d.getMonth()], x); }); return l; }
  const remain = (r, now) => !ticking(r) ? 0 : r.left != null ? r.left : Math.max(0, r.end - now);
  function go(r, now) { const q = { ...r, ph: "work", end: 0, all: 0, left: null }; if (!timed(q)) return q; const s = at(q).s.sec * 1000; return { ...q, all: s, end: now + s }; }
  // 倒數完:休息完開始做,做完就休息
  const over = (r, now) => r.ph === "rest" ? go(r, now) : done(r, now);
  const pause = (r, now) => ticking(r) && r.left == null ? { ...r, left: remain(r, now) } : r, resume = (r, now) => ticking(r) && r.left != null ? { ...r, end: now + r.left, left: null } : r;
  function add(r, sec, now) { if (r.ph !== "rest") return r; const v = Math.min(LIM.rest[1] * 1000, Math.max(1000, remain(r, now) + sec * 1000)), all = Math.max(v, r.all + sec * 1000); return r.left != null ? { ...r, left: v, all } : { ...r, end: now + v, all }; }
  // 回上一組(按錯時用)
  const back = (r, now) => r.i && r.ph !== "done" ? go({ ...r, i: r.i - 1 }, now) : r;
  const total = (p, n) => steps(p).slice(0, n).reduce((a, q) => { const s = p.ex[q.x].sets[q.i]; return a + (s.sec ? 0 : s.kg * s.reps); }, 0);
  // 套餐:n 名稱、w 一週幾次,ex 裡的 m 是 fitness-data.js 的動作編號,flip 示範圖左右相反
  const P = (n, m, v, o = {}) => ({ n, m, rest: 15, sets: [{ kg: 0, reps: 10, ...v }], ...o });
  const PACKS = [{ pk: "belly", n: "瘦肚子特餐", w: 3, ex: [P("平板支撐", "plank", { sec: 30 }), P("死蟲式", "dead-bug", { reps: 20 }, { note: "左右各 10 次" }), P("臀橋", "glute-bridge", { reps: 20 }), P("登山跑", "mountain-climber", { sec: 30 }), P("側橋（左邊）", "side-plank", { sec: 20 }), P("側橋（右邊）", "side-plank", { sec: 20 }, { flip: true }), P("拉伸", "cobra", { sec: 60 }, { last: true })] }];
  // 套餐可以調的:round 做幾輪、rest 動作之間休息幾秒、gap 每輪之間休息幾秒
  const packSet = o => ({ round: num(o && o.round, [1, 3], 1), rest: num(o && o.rest, [5, 120], 15), gap: num(o && o.gap, [15, 300], 60) });
  // 照設定展開成一份課表。last 的動作(拉伸)只在最後一輪做;rd 第幾輪、k 這輪的第幾個、kn 這輪共幾個
  function pack(p, o) { const { round, rest, gap } = packSet(o), ex = []; for (let r = 1; r <= round; r++) { const l = p.ex.filter(e => !e.last || r === round); l.forEach((e, i) => ex.push({ ...e, rest: i === l.length - 1 ? gap : rest, rd: r, k: i + 1, kn: l.length })); } return { pk: p.pk, n: p.n, round, ex }; }
  // HIIT:選總時間(10 分鐘起,每次加 5 分鐘),動作排好了。暖身 2 分鐘,主要動作一個 1 分鐘(做 40 秒、休息 20 秒),最後收操。
  // 連開始前準備的 READY 秒算在內,剛好是選的時間。MAIN 照順序輪流,同一個部位和跳躍的動作盡量不連在一起
  const T = (n, m, note) => ({ n, m, ...(note ? { note } : {}) });
  const WARM = [T("原地踏步", "march", "慢慢加快"), T("開合跳", "jumping-jack", "放慢速度做"), T("徒手深蹲", "squat", "放慢速度做"), T("後跨弓箭步", "reverse-lunge", "左右輪流，放慢速度做")];
  const MAIN = [T("高抬膝", "high-knees"), T("徒手深蹲", "squat"), T("伏地挺身", "push-up", "撐不住就改成膝蓋著地"), T("登山跑", "mountain-climber"), T("後跨弓箭步", "reverse-lunge", "左右輪流"), T("平板支撐", "plank"), T("開合跳", "jumping-jack"), T("俯臥超人式", "superman"), T("深蹲跳", "squat-jump", "膝蓋不舒服就改成徒手深蹲"), T("捲腹", "crunch"), T("波比跳", "burpee", "太累就不要跳，走回來站直")];
  const COOL = [T("原地踏步", "march", "慢慢變慢，讓呼吸緩下來"), T("拉伸", "cobra")];
  const HMIN = v => 5 * Math.round(num(v, [10, 30], 10) / 5);
  function hiit(min) {
    const t = HMIN(min), sec = (l, ph, s, rest) => l.map((e, i) => ({ ...e, rest, ph, k: i + 1, kn: l.length, sets: [{ kg: 0, reps: 10, sec: s }] }));
    return { pk: "hiit", n: `HIIT ${t} 分鐘`, ex: [...sec(WARM, "暖身", 25, 5), ...sec(Array.from({ length: t - 3 }, (_, i) => MAIN[i % MAIN.length]), "HIIT", 40, 20), ...sec(COOL, "收操", 20, 10)] };
  }
  // 套餐和 HIIT 加到我的課表:照現在的設定展開成一般課表,之後可以自己改
  const own = p => ({ n: p.n + (p.round > 1 ? ` ${p.round} 輪` : ""), ex: p.ex.map(({ n, rest, note, sets }) => ({ n, rest, ...(note ? { note } : {}), sets: sets.map(s => ({ ...s })) })) });
  // 大約幾分鐘:算次數的一次抓 3 秒,最後一個動作後面不休息
  const mins = p => { const l = steps(p); return Math.round(l.reduce((a, q, i) => { const e = p.ex[q.x], s = e.sets[q.i]; return a + (s.sec || s.reps * 3) + (i < l.length - 1 ? e.rest : 0); }, READY) / 60); };
  // 這週(週一開始)有幾天做完套餐(加到我的課表的那份也算),做完一輪的組數就算
  function week(log, p, now) { const d = new Date(now), from = +new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7), all = steps(p).length; return new Set(log.filter(x => (x.pk === p.pk || !x.pk && String(x.n).startsWith(p.n)) && x.at >= from && x.at <= now && x.sets >= all).map(x => new Date(x.at).toDateString())).size; }
  // ---------- 語音要說的話 ----------
  // 括號唸出來會怪,換成停頓
  const spoken = r => { const q = at(r); return (q.e.n || "還沒取名的動作").replace(/[（(]/g, "，").replace(/[）)]/g, "") + (q.n > 1 ? `，第 ${q.i + 1} 組` : ""); };
  // 剛換到新階段時說的話:開始訓練、做完一組、全部做完。休息很短的話,馬上接著說下一個動作
  // pr:剛做完的那組破紀錄了
  function tell(r, pr) {
    if (r.ph === "done") return r.n === steps(r.plan).length ? (pr ? "新紀錄！" : "") + "完成！今天的訓練全部做完了，辛苦了" : "";
    if (!r.i) return timed(r) ? "" : r.ph === "rest" ? `準備開始，第一個動作是${spoken(r)}` : `開始，第一個動作是${spoken(r)}`;
    if (r.ph !== "rest") return ""; const s = Math.round(r.all / 1000);
    return "完成" + (pr ? "，新紀錄" : "") + (s >= 8 ? `，休息 ${s} 秒` : "") + (s < 13 ? `，下一個動作是${spoken(r)}` : "");
  }
  // 倒數途中說的話 [剩幾毫秒, 內容]。做動作:開始後 5、10 秒,一半,後半每 5 秒(剩 30 秒以上改成每 30 秒);離一半太近的不說,免得疊在一起
  function cues(r) {
    if (r.ph === "rest") return r.i && r.all >= 13e3 ? [[1e4, `還剩 10 秒，下一個動作是${spoken(r)}`]] : []; if (!timed(r)) return [];
    const s = at(r).s.sec, half = s / 2, l = [5, 10].filter(e => e <= half - 2).map(e => [s - e, `${e} 秒`]); if (s >= 10) l.push([half, "剩下一半了，加油"]);
    for (let k = Math.floor((half - 2) / 5) * 5; k > 0; k -= 5) if (k <= 30 || k % 30 === 0) l.push([k, `還有 ${k} 秒`]); return l.map(([k, t]) => [k * 1000, t]);
  }
  // 從剩 a 毫秒走到剩 b 毫秒,中間該說哪一句。隔太久(畫面剛回來、按了減秒)就不補說
  const cue = (r, a, b) => { const q = cues(r).filter(([k]) => a > k && b <= k && k - b < 1500).pop(); return q ? q[1] : ""; };
  const mmss = ms => { const s = Math.ceil(ms / 1000 - .02); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  // 音軌(WAV,單聲道 8 位元):安靜 sec 秒,最後 3 秒各一聲短音,時間到響三聲。整段交給系統播放,鎖定螢幕也會準時響
  const RATE = 8000, TAIL = 1.4;
  function wav(sec, beep) {
    const n = Math.round((sec + (beep == null ? 0 : TAIL)) * RATE), b = new Uint8Array(44 + n), v = new DataView(b.buffer), str = (o, s) => [...s].forEach((c, i) => { b[o + i] = c.charCodeAt(0); });
    str(0, "RIFF"); v.setUint32(4, 36 + n, true); str(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); str(36, "data"); v.setUint32(40, n, true); b.fill(128, 44);
    if (beep) { const T = new Float32Array(Math.ceil((TAIL + 3) * RATE)); notes().forEach(q => { const o = Math.round((3 + q[0]) * RATE); chime(q, RATE).forEach((x, i) => { if (o + i < T.length) T[o + i] += x; }); }); const o = Math.round((sec - 3) * RATE); T.forEach((x, i) => { if (o + i >= 0 && o + i < n) b[44 + o + i] = 128 + Math.round(120 * Math.max(-1, Math.min(1, x))); }); }
    return b;
  }
  const notes = () => [[-3, .3, 523, .4], [-2, .3, 523, .4], [-1, .3, 523, .4], [0, .6, 659, .6], [.28, .6, 784, .6], [.56, .84, 1047, .55]];   // 相對於時間到的秒數、長度、音高、音量
  // 一聲柔和的鐘聲:慢一點起音,再慢慢變小,不會尖銳刺耳
  function chime([, d, f, g], rate) { const l = new Float32Array(Math.round(d * rate)); for (let i = 0; i < l.length; i++) { const t = i / rate, w = 2 * Math.PI * f * t; l[i] = g * Math.min(1, t / .015, (d - t) / .06) * Math.exp(-4 * t / d) * (.88 * Math.sin(w) + .12 * Math.exp(-8 * t) * Math.sin(2 * w)); } return l; }
  return { cleanLog, fix, conv, hist, last, e1rm, prs, progress, learn, stamp, merge, sync, hash, LIM, num, text, newEx, LIB, SECS, WAYS, GYM, gym, pick, swap, nudge, brief, sample, clean, max, lite, steps, start, at, done, finish, record, span, years, months, remain, go, over, timed, ticking, pause, resume, add, back, total, PACKS, pack, own, packSet, WARM, MAIN, COOL, hiit, mins, week, tell, cues, cue, mmss, wav, notes, chime, RATE, TAIL };
})();
