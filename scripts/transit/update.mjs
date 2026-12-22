// 更新高鐵轉乘王的班次與路線資料。用法:node scripts/transit/update.mjs [--full]
//   每天:台鐵班表(官方開放資料,不用金鑰)
//   每三天(或 --full):高鐵、捷運、公車客運(TDX,需要環境變數 TDX_CLIENT_ID、TDX_CLIENT_SECRET),並比對高鐵班次有沒有異動
// 任何一個來源失敗時保留舊資料,不會寫入空的內容。
import { gunzipSync } from "node:zlib";
import { STATIONS } from "../../hsr-stations.js";
import * as L from "./lib.mjs";

const DAYS = 28, FULL_EVERY = 3;
const KEY = process.env.TDX_CLIENT_ID, SECRET = process.env.TDX_CLIENT_SECRET;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const today = L.taipeiDate();
const meta = L.readJson("meta.json", {});
const errors = [];
async function get(url, opt = {}, tries = 3) {
  for (let i = 1; ; i++) {
    try { const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(60000) }); if (!r.ok) throw Object.assign(new Error(`${r.status} ${url.split("?")[0]}`), { status: r.status }); return r; }
    catch (e) { if (i >= tries || (e.status >= 400 && e.status < 500 && e.status !== 429)) throw e; await sleep(e.status === 429 ? 61000 : 3000 * i); }
  }
}
async function step(name, fn) { try { await fn(); console.log("OK", name); return true; } catch (e) { errors.push(name); console.error("失敗", name, e.message); return false; } }

// ---------- 台鐵 ----------
const ODS = "https://ods.railway.gov.tw";
async function tra() {
  const html = await (await get(ODS + "/tra-ods-web/ods/download/dataResource/railway_schedule/JSON/list")).text();
  const links = {}; let href = "";
  for (const m of html.matchAll(/href="([^"]*DataResource\/[0-9a-f]{32})"|(\d{8})\.json/g)) { if (m[1]) href = m[1]; else links[`${m[2].slice(0, 4)}-${m[2].slice(4, 6)}-${m[2].slice(6)}`] = href; }
  const want = STATIONS.flatMap(s => s.rail.filter(r => r.sys === "TRA").map(r => r.st)), tables = Object.fromEntries(want.map(s => [s, new L.DayTable()]));
  const dates = Array.from({ length: DAYS + 1 }, (_, i) => L.taipeiDate(i - 1)).filter(d => links[d]);   // 含昨天:半夜查詢時會用到前一天的末班車
  if (dates.length < 7) throw new Error("台鐵班表清單格式變了");
  const days = {};
  const queue = [...dates];
  await Promise.all([1, 2, 3, 4].map(async () => { for (let d; (d = queue.shift());) days[d] = L.traDay(JSON.parse((await (await get(ODS + links[d])).text()).replace(/^\uFEFF/, "")), want); }));
  for (const d of dates) for (const s of want) { if (days[d][s].length < 10) throw new Error(`${d} ${s} 班次太少`); tables[s].add(d, days[d][s]); }
  const st = JSON.parse((await (await get(ODS + "/tra-ods-web/ods/download/dataResource/0518b833e8964d53bfea3f7691aea0ee")).text()).replace(/^\uFEFF/, ""));
  const code = n => String(n).padStart(4, "0"), used = new Set(want.flatMap(s => [s, ...tables[s].rows.flatMap(r => [r[2], r[3], ...[...r[7], ...r[8]].filter((_, i) => i % 2 === 0).map(code)])]));
  for (const s of want) L.writeJson(`tra/${s}.json`, tables[s]);        // 一站一個檔,手機只下載查詢的那一站
  L.writeJson("tra.json", { updated: L.taipeiNow(), names: Object.fromEntries(st.filter(x => used.has(x.stationCode)).map(x => [x.stationCode, [x.stationName, x.stationEName]])) });
}

// ---------- TDX ----------
let token = "", lastCall = 0;
async function tdx(path) {
  if (!token) token = (await (await get("https://tdx.transportdata.tw/auth/realms/TDXConnect/protocol/openid-connect/token", { method: "POST", body: new URLSearchParams({ grant_type: "client_credentials", client_id: KEY, client_secret: SECRET }) })).json()).access_token;
  const wait = lastCall + 12500 - Date.now(); if (wait > 0) await sleep(wait);     // 免費會員每分鐘 5 次
  lastCall = Date.now();
  return (await get(`https://tdx.transportdata.tw/api/basic/${path}${path.includes("?") ? "&" : "?"}$format=JSON`, { headers: { authorization: "Bearer " + token } })).json();
}
async function thsr() {
  const t = new L.DayTable(), old = L.readJson("thsr.json");
  if (old && L.trainsOn(old, L.taipeiDate(-1))) t.add(L.taipeiDate(-1), L.trainsOn(old, L.taipeiDate(-1)));
  for (let i = 0; i < DAYS; i++) {
    const d = L.taipeiDate(i), a = await tdx(`v2/Rail/THSR/DailyTimetable/TrainDate/${d}`);
    if (!Array.isArray(a) || a.length < 50) { if (i < 7) throw new Error(`${d} 高鐵班次太少`); break; }    // 太後面的日期可能還沒公布
    t.add(d, a.map(x => L.thsrRow(x.DailyTrainInfo, x.StopTimes)));
  }
  const now = JSON.parse(JSON.stringify(t));
  meta.changes = old && old.src === "daily" ? L.diffThsr(old, now, today) : {};
  L.writeJson("thsr.json", { updated: L.taipeiNow(), src: "daily", ...now });
}
async function metro() {
  const recs = [], filt = ids => "$filter=" + encodeURIComponent(ids.map(i => `StationID eq '${i}'`).join(" or "));
  for (const sys of ["TRTC", "NTMC", "TYMC", "KRTC"]) {
    const ids = STATIONS.flatMap(s => s.rail.filter(r => r.sys === sys).map(r => r.st));
    const a = await tdx(`v2/Rail/Metro/StationTimeTable/${sys}?${filt(ids)}`);
    if (!a.length) throw new Error(sys + " 沒有時刻");
    a.forEach(x => recs.push(L.metroRec(sys, x)));
  }
  const fq = await tdx("v2/Rail/Metro/Frequency/TMRT"), fl = (await tdx("v2/Rail/Metro/FirstLastTimetable/TMRT")).filter(x => x.StationID === "G17");
  const freq = { TMRT: { to: fl[0].DestinationStationName.Zh_tw, first: L.mins(fl[0].FirstTrainTime), last: L.mins(fl[0].LastTrainTime) + (L.mins(fl[0].LastTrainTime) < 180 ? 1440 : 0),
    list: fq.map(f => [L.dayMask(f.ServiceDay), f.Headways.map(h => [L.mins(h.StartTime), L.mins(h.EndTime), h.MinHeadwayMins, h.MaxHeadwayMins]).sort((a, b) => a[0] - b[0])]) } };
  L.writeJson("metro.json", { updated: L.taipeiNow(), t: L.metroTable(recs), freq });
}
const PAGE = { "1020": "fbd828d8-b1da-4b06-a3bd-680cdca4d2cd", "1030": "a7a04c89-900b-4798-95a3-c01c455622f4", "1035": "e8fc2123-2aaf-46ff-ad79-51d4002a1ef3", "1040": "3301e395-46b8-47aa-aa37-139e15708779", "1043": "38b8c40b-aef0-4d66-b257-da96ec51620e", "1047": "5f4c7bb0-c676-4e39-8d3c-f12fc188ee5f", "1050": "60831846-f0e4-47f6-9b5b-46323ebdcef7", "1060": "9c5ac6ca-ec89-48f8-aab0-41b738cb1814", "1070": "f2519629-5973-4d08-913b-479cce78a356" };
async function bus() {
  const opts = {}, need = {};
  for (const [st, id] of Object.entries(PAGE)) {
    opts[st] = L.parseStationPage(await (await get("https://www.thsrc.com.tw/ArticleContent/" + id)).text()).map(([sel, t, u]) => [sel, L.parseOption(t), L.parseUrl(u)]).filter(x => x[2]);
    if (!opts[st].length) throw new Error(st + " 官網沒有路線");
    for (const [, o, u] of opts[st]) (need[u.scope] = need[u.scope] || new Set()).add(u.route || o.no);
  }
  const recs = {};
  for (const [scope, set] of Object.entries(need)) {
    const names = [...set], a = [];
    for (let i = 0; i < names.length; i += 25) a.push(...await tdx(`v2/Bus/StopOfRoute/${scope}?$filter=` + encodeURIComponent(names.slice(i, i + 25).map(n => `RouteName/Zh_tw eq '${n}'`).join(" or "))));
    recs[scope] = a.map(L.busRec);
  }
  // 名稱對不到的,再用開頭比對查一次
  const none = (o, u) => !(L.matchRoute(o, u, recs[u.scope]) || { v: [] }).v.length, more = {}, loose = {};
  for (const list of Object.values(opts)) for (const [, o, u] of list) if (u.scope !== "InterCity" && none(o, u)) L.looseFilter(o, u).forEach(x => (more[u.scope] = more[u.scope] || new Set()).add(x));
  for (const [scope, set] of Object.entries(more)) {
    const q = [...set]; loose[scope] = [];
    for (let i = 0; i < q.length; i += 20) loose[scope].push(...(await tdx(`v2/Bus/StopOfRoute/${scope}?$filter=` + encodeURIComponent(q.slice(i, i + 20).join(" or ")))).map(L.busRec));
  }
  for (const st of Object.keys(PAGE)) {
    const old = L.readJson(`bus/${st}.json`, { routes: [] }).routes;
    const routes = opts[st].map(([sel, o, u]) => { const e = L.matchRoute(o, u, recs[u.scope]), n = e && e.v.length ? e : L.matchLoose(o, u, loose[u.scope] || []) || e, m = (n && n.v.length ? n : old.find(x => x.no === o.no)) || n || { op: "", v: [] }; return { k: L.kindOf(sel, u.scope), ...o, op: m.op, v: m.v }; });
    L.writeJson(`bus/${st}.json`, { updated: today, routes });
  }
  const hubs = Object.values(L.NORTH).flat().filter(n => /轉運站|客運站/.test(n)).map(n => `s/StopName/Zh_tw eq '${n}'`).join(" or ");
  const coach = L.northCoach((await tdx("v2/Bus/StopOfRoute/InterCity?$filter=" + encodeURIComponent(`Stops/any(s: ${hubs})`))).map(L.busRec).sort((a, b) => a.uid.localeCompare(b.uid)));
  await north(coach);
}
// 台北、新北市區公車不用金鑰
const AT = { "0990": [25.05318, 121.60706], "1000": [25.04767, 121.51698], "1010": [25.01395, 121.46385] };
async function north(coach) {
  const files = [];
  for (const c of ["blobbus", "ntpcbus"]) { const f = async n => JSON.parse(gunzipSync(Buffer.from(await (await get(`https://tcgbusfs.blob.core.windows.net/${c}/${n}.gz`)).arrayBuffer())).toString("utf8").replace(/^\uFEFF/, "")).BusInfo; files.push({ routes: await f("GetRoute"), stops: await f("GetStop") }); }
  const city = L.northCity(files, (s, st) => Math.hypot((s.latitude - AT[st][0]) * 111000, (s.longitude - AT[st][1]) * 100700) < 450);
  for (const st of Object.keys(city)) {
    if (city[st].length < 10) throw new Error(st + " 公車路線太少");
    const co = coach ? coach[st] : L.readJson(`bus/${st}.json`, { routes: [] }).routes.filter(r => r.k === "coach");
    L.writeJson(`bus/${st}.json`, { updated: today, routes: [...co, ...city[st]] });
  }
}

const due = !meta.checked || (Date.parse(today) - Date.parse(meta.checked.slice(0, 10))) / 864e5 >= FULL_EVERY;
await step("台鐵班表", tra);
if (due || process.argv.includes("--full")) {
  if (KEY && SECRET) {
    const a = await step("高鐵班表", thsr); await step("捷運時刻", metro); await step("公車客運路線", bus);
    if (a) meta.checked = L.taipeiNow();
  } else { console.log("沒有 TDX 金鑰,只更新免金鑰的資料"); await step("台北、新北公車", () => north(null)); }
}
meta.tra = L.readJson("tra.json")?.updated;
L.writeJson("meta.json", meta);
if (errors.length) { console.error("有來源更新失敗,保留舊資料:" + errors.join("、")); process.exitCode = 1; }
