// 班次資料的整理函式(不連網,方便測試)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = fileURLToPath(new URL("../../", import.meta.url));
export const DATA = ROOT + "data/hsr/";
export const readJson = (f, d = null) => existsSync(DATA + f) ? JSON.parse(readFileSync(DATA + f, "utf8")) : d;
export function writeJson(f, o) { mkdirSync(dirname(DATA + f), { recursive: true }); writeFileSync(DATA + f, JSON.stringify(o) + "\n"); }

export const mins = s => s ? Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5)) : null;
export const taipeiDate = (add = 0) => new Date(Date.now() + 8 * 3600e3 + add * 864e5).toISOString().slice(0, 10);
export const taipeiNow = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 16).replace("T", " ");

// 同一份班表在很多天重複出現,所以把「每天有哪些車」存成共用的集合
export class DayTable {
  constructor() { this.rows = []; this.sets = []; this.dates = {}; this.ri = new Map(); this.si = new Map(); }
  add(date, rows) {
    const idx = [...new Set(rows.map(r => { const k = JSON.stringify(r); if (!this.ri.has(k)) { this.ri.set(k, this.rows.length); this.rows.push(r); } return this.ri.get(k); }))].sort((a, b) => a - b);
    const k = idx.join(); if (!this.si.has(k)) { this.si.set(k, this.sets.length); this.sets.push(idx); }
    this.dates[date] = this.si.get(k);
  }
  toJSON() { return { trains: this.rows, sets: this.sets, dates: this.dates }; }
}
export const trainsOn = (t, date) => t && t.dates[date] != null ? t.sets[t.dates[date]].map(i => t.trains[i]) : null;

// 跨過午夜的時間加 24 小時,讓一班車的時間一路遞增
export function unwrap(stops) {
  let last = -1;
  return stops.map(([id, a, d]) => {
    const fix = m => { if (m == null) return null; while (m < last) m += 1440; last = m; return m; };
    return [id, fix(a), fix(d)];
  });
}

// ---------- 高鐵 ----------
// 一班車 → [車次, 方向(0 南下 1 北上), [[站, 到, 開], ...]]
export function thsrRow(info, stopTimes) {
  const s = stopTimes.map(x => [x.StationID, mins(x.ArrivalTime), mins(x.DepartureTime)]);
  s[0][1] = null; s[s.length - 1][2] = null;
  return [info.TrainNo, info.Direction, unwrap(s)];
}

// ---------- 台鐵 ----------
export function traType(c) {
  if (c === "1132") return "區間快";
  if (/^113/.test(c)) return "區間";
  if (/^111/.test(c)) return "莒光";
  if (/^11[45]/.test(c)) return c[2] === "4" ? "復興" : "普快";
  if (c === "1107") return "普悠瑪";
  if (c === "1101" || c === "1102") return "太魯閣";
  if (/^110[GHK]/.test(c)) return "自強3000";
  return "自強";
}
// 方向:0 北上 1 南下 2 端點支線(六家、沙崙只有一個方向)
export function traDir(st, prev, next) {
  if (st === "1194" || st === "4272") return 2;
  const n = Number(st), up = code => {               // code 在這一站的北邊嗎
    const c = Number(code);
    if (st === "3340" && c >= 2000 && c < 3000) return false;   // 新烏日 → 追分(成追線)算往南
    return c < n;
  };
  return next ? (up(next) ? 0 : 1) : up(prev) ? 1 : 0;
}
// 台鐵每日檔 → { 站: [[車次, 車種, 起站, 迄站, 方向, 到, 開, 前面各站, 後面各站], ...] }
// 前面各站 = [站碼, 開車, 站碼, 開車, ...];後面各站 = [站碼, 到達, ...]。站碼存成數字(0980 → 980)
export function traDay(json, want) {
  const out = Object.fromEntries(want.map(s => [s, []]));
  for (const t of json.TrainInfos) {
    const seq = [...t.TimeInfos].sort((a, b) => a.Order - b.Order);
    if (!seq.some(x => out[x.Station])) continue;
    const s = unwrap(seq.map(x => [x.Station, mins(x.ARRTime), mins(x.DEPTime)])), last = s.length - 1;
    s.forEach(([st, a, d], i) => {
      if (!out[st]) return;
      out[st].push([t.Train, traType(t.CarClass), s[0][0], s[last][0], traDir(st, i ? s[i - 1][0] : null, i < last ? s[i + 1][0] : null), i ? a : null, i < last ? d : null, s.slice(0, i).flatMap(x => [Number(x[0]), x[2]]), s.slice(i + 1).flatMap(x => [Number(x[0]), x[1]])]);
    });
  }
  return out;
}

// ---------- 捷運 ----------
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday", "NationalHolidays"];
export const dayMask = s => DAYS.map(k => s && s[k] ? 1 : 0).join("");
// [系統, 站, 線, 方向, 終點, 星期遮罩, [[分鐘, 車種], ...]] 的陣列 → { "TRTC-BL22-BL": [{dir,to,days,t,x}] }
export function metroTable(recs) {
  const out = {};
  for (const [sys, st, line, dir, to, days, times] of recs) {
    const k = `${sys}-${st}-${line}`, L = out[k] = out[k] || [];
    let e = L.find(x => x.dir === dir && x.to === to && x.days === days);
    if (!e) L.push(e = { dir, to, days, t: [], x: [] });
    for (const [m, type] of times) { const v = m < 180 ? m + 1440 : m; if (!e.t.includes(v)) e.t.push(v); if (type === 2 && !e.x.includes(v)) e.x.push(v); }
  }
  for (const L of Object.values(out)) for (const e of L) { e.t.sort((a, b) => a - b); if (!e.x.length) delete e.x; else e.x.sort((a, b) => a - b); }
  return out;
}
export const metroRec = (sys, x) => [sys, x.StationID, x.LineID, x.Direction, x.DestinationStationName.Zh_tw.replace(/站$/, m => /航廈站|環北站|老街溪站/.test(x.DestinationStationName.Zh_tw) ? "" : m), dayMask(x.ServiceDay),
  (x.Timetables || []).map(t => [mins(t.DepartureTime || t.ArrivalTime), t.TrainType]).filter(t => t[0] != null)];

// ---------- 公車、接駁車、客運 ----------
// 高鐵官網的選單文字 → { no, name, p(月台) }
export function parseOption(text) {
  let s = text.replace(/\s+/g, " ").trim();
  const m = s.match(/^(\S+(?: 延(?= ))?) ?(.*)$/); let no = m[1].replace(" ", ""), rest = m[2];
  const cut = no.match(/^([^–－]+)[–－](.+)$/); if (cut) { no = cut[1]; rest = cut[2] + (rest ? " " + rest : ""); }   // 幸福六腳1路–六腳–環狀線
  const parts = []; let pos = 0;
  for (const g of rest.matchAll(/\(([^()]*月台[^()]*)\)/g)) { parts.push([rest.slice(pos, g.index), g[1].trim()]); pos = g.index + g[0].length; }
  const clean = t => t.replace(/^[\s/]+|[\s/]+$/g, "");
  if (!parts.length) return { no, name: clean(rest), p: "" };
  let name = clean(parts[0][0]); const towards = name.match(/^(.*?)\s*\((往[^()]*)\)$/);
  if (towards) name = towards[1].trim();
  const p = parts.length === 1 ? parts[0][1] : parts.map(([t, g], i) => { const w = i === 0 ? (towards ? towards[2] : name) : clean(t).replace(/^\((.*)\)$/, "$1"); return /^\d{4}\w? /.test(w) ? null : `${w} ${g}`; }).filter(Boolean).join("、");
  const dash = t => t.replace(/ ?[-─－–~] ?/g, "－");
  return { no, name: dash(name).replace(/ ?: ?/, ":"), p: dash(p) };
}
// 官網連結裡的條件 → { scope: "InterCity" | "City/xxx", route, ids }
export function parseUrl(u) {
  let s = u; try { s = decodeURIComponent(u); } catch { /* 有些連結沒有編碼 */ }
  const m = s.match(/EstimatedTimeOfArrival\/(interCity|City\/[A-Za-z]+)(?:\/([^?]+))?/i);
  return m && { scope: /^inter/i.test(m[1]) ? "InterCity" : m[1], route: m[2] || "", ids: [...s.matchAll(/'([^']+)'/g)].map(x => x[1]) };
}
export const kindOf = (sel, scope) => sel === "selTBusRoute" ? "shuttle" : scope === "InterCity" ? "coach" : "bus";
// 公路客運的支線代碼:THB5807A1 → 5807A
export const variant = uid => { const m = uid.replace(/^THB/, "").match(/^(\d{4})(\w?)/); return m ? m[1] + (/[A-Z]/.test(m[2]) ? m[2] : "") : ""; };
// 從站序資料找出這條路線;rec:{ uid, ruid, route, sub, dir, op, stops }
export function matchRoute(opt, url, recs) {
  const bare = u => (u || "").replace(/^[A-Z]{3}/, "");
  const ids = url.ids.map(bare);
  const tries = [
    r => ids.includes(bare(r.uid)),
    r => url.scope === "InterCity" && variant(r.uid) === opt.no,
    r => r.ruid && ids.includes(bare(r.ruid)),
    r => r.sub === opt.no, r => r.route === opt.no, r => url.route && r.route === url.route
  ];
  for (const f of tries) { const hit = recs.filter(f); if (hit.length) return stopsOf(hit); }
  return null;
}
function stopsOf(hit) {
  const v = [], seen = new Set();
  for (const r of hit) { if (seen.has(r.dir) || r.stops.length < 2) continue; seen.add(r.dir); v.push([`往 ${r.stops[r.stops.length - 1]}`, r.stops.join("|")]); }
  return { op: hit[0].op, v };
}
// TDX 的路線名稱常在號碼後面多加文字(E04燕巢學園快線、8501(部分繞駛義守大學)),完全相同找不到時用開頭比對
// looseFilter:查詢條件;matchLoose:號碼後面不能再接英數字(90 不會對到 90A、901);只靠路線代碼對到的,行經站要有高鐵站才算
export const looseFilter = (opt, url) => [`startswith(RouteName/Zh_tw,'${opt.no.replace(/(?<=\d)[A-Z延]$/, "")}')`, ...url.ids.filter(i => /^\d+$/.test(i)).map(i => `RouteID eq '${i}'`)];
export function matchLoose(opt, url, recs) {
  const pre = s => s.startsWith(opt.no) && !/^[0-9A-Za-z]/.test(s.slice(opt.no.length));
  const bare = u => (u || "").replace(/^[A-Z]{3}/, ""), ids = url.ids.map(bare);
  for (const f of [r => pre(r.sub), r => pre(r.route), r => (ids.includes(bare(r.ruid)) || ids.includes(bare(r.uid))) && r.stops.some(s => s.includes("高鐵"))]) { const hit = recs.filter(f); if (hit.length) return stopsOf(hit); }
  return null;
}
export const busRec = x => ({ uid: x.SubRouteUID || "", ruid: x.RouteUID || "", route: x.RouteName.Zh_tw, sub: x.SubRouteName?.Zh_tw || "", dir: x.Direction, op: (x.Operators || []).map(o => o.OperatorName.Zh_tw).join("、"), stops: x.Stops.map(s => s.StopName.Zh_tw) });
// 高鐵官網一頁 → [[選單代號, 文字, 連結], ...]
const unesc = s => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
export function parseStationPage(html) {
  const out = []; let sel = "";
  for (const m of html.matchAll(/<select[^>]*id="([^"]+)"|<option[^>]*data-url="([^"]*)"[^>]*>([\s\S]*?)<\/option>/g)) {
    if (m[1]) sel = m[1]; else out.push([sel, unesc(m[3]).replace(/\s+/g, " ").trim(), unesc(m[2])]);
  }
  return out;
}

// ---------- 台北、新北公車(免金鑰的官方檔案) ----------
export const NORTH = {   // 站牌名稱(走路到得了高鐵站的)
  "0990": ["南港行政中心(南港車站)", "捷運南港站", "南港車站", "南港轉運站東站"],
  "1000": ["臺北車站(忠孝)", "臺北車站(鄭州)", "臺北車站(青島)", "臺北車站(承德)", "臺北轉運站"],
  "1010": ["新北板橋公車站", "新北板橋公車站(新府路)", "板橋車站(文化路)", "板橋客運站"]
};
export function northCity(files, near) {       // files:[{ routes, stops }, ...] 台北、新北各一份;near(stop, 站) 過濾座標
  const out = Object.fromEntries(Object.keys(NORTH).map(k => [k, new Map()]));
  for (const { routes, stops } of files) {
    const R = new Map(routes.map(r => [r.Id, r])), by = new Map();
    for (const s of stops) { if (!R.has(s.routeId)) continue; if (!by.has(s.routeId)) by.set(s.routeId, []); by.get(s.routeId).push(s); }
    for (const [rid, L] of by) for (const [st, names] of Object.entries(NORTH)) {
      const at = [...new Set(L.filter(s => names.includes(s.nameZh) && near(s, st)).map(s => s.nameZh))]; if (!at.length) continue;
      const r = R.get(rid); if (out[st].has(r.nameZh)) continue;
      const v = ["0", "1"].map(g => L.filter(s => String(s.goBack) === g).sort((a, b) => a.seqNo - b.seqNo).map(s => s.nameZh)).filter(a => a.length > 1).map(a => [`往 ${a[a.length - 1]}`, a.join("|")]);
      out[st].set(r.nameZh, { k: "bus", no: r.nameZh, name: `${r.departureZh}－${r.destinationZh}`, p: at.join("、"), op: r.providerName, v });
    }
  }
  const num = s => { const m = s.match(/^\d+/); return m ? Number(m[0]) : 1e6; };
  return Object.fromEntries(Object.entries(out).map(([k, m]) => [k, [...m.values()].sort((a, b) => num(a.no) - num(b.no) || a.no.localeCompare(b.no, "zh-Hant"))]));
}
// 南港、台北、板橋的公路客運:停靠轉運站的路線
export function northCoach(recs) {
  const out = Object.fromEntries(Object.keys(NORTH).map(k => [k, new Map()]));
  for (const r of recs) for (const [st, names] of Object.entries(NORTH)) {
    const at = r.stops.filter(s => names.includes(s)); if (!at.length) continue;
    const m = out[st]; if (!m.has(r.route)) m.set(r.route, { k: "coach", no: r.route, name: "", p: "", op: r.op, v: [], at: new Set(), dirs: new Set() });
    const e = m.get(r.route); if (e.dirs.has(r.dir)) continue;
    e.dirs.add(r.dir); at.forEach(a => e.at.add(a)); e.v.push([`往 ${r.stops[r.stops.length - 1]}`, r.stops.join("|")]);
    if (!e.name) e.name = `${r.stops[0]}－${r.stops[r.stops.length - 1]}`;
  }
  return Object.fromEntries(Object.entries(out).map(([k, m]) => [k, [...m.values()].map(({ at, dirs, ...e }) => ({ ...e, p: [...at].join("、") })).sort((a, b) => a.no.localeCompare(b.no))]));
}

// ---------- 比對異動 ----------
// 兩份高鐵班表都有的日子,哪些車次新增、取消、改時間
export function diffThsr(a, b, from) {
  const ch = {};
  if (!a) return ch;
  for (const d of Object.keys(b.dates)) {
    if (d < from || a.dates[d] == null) continue;
    const A = new Map(trainsOn(a, d).map(r => [r[0], JSON.stringify(r[2])])), B = new Map(trainsOn(b, d).map(r => [r[0], JSON.stringify(r[2])]));
    const add = [...B.keys()].filter(k => !A.has(k)), del = [...A.keys()].filter(k => !B.has(k)), mod = [...B.keys()].filter(k => A.has(k) && A.get(k) !== B.get(k));
    if (add.length || del.length || mod.length) ch[d] = { add, del, mod };
  }
  return ch;
}
