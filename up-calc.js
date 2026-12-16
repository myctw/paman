// 比價單價王:單位換算與比價
// 一個組合 = 金額買到「n 個大單位」,每個大單位含「qty 個小單位」。
//   例:衛生紙 $239 一袋 → 12 包(大單位)× 每包 100 抽(小單位)
// 小單位可以不填(例如雞蛋 10 顆),這時就比「每個大單位」的價格。
export var BIG = ["pc", "pack", "bag", "bottle", "can", "box", "roll", "ke", "pian", "zhi", "tiao", "set", "ru"];
// 小單位:[key, 類別, 換成該類別基準單位的倍數];只有同類別才能比
export var SMALL = [
  ["g", "w", 1], ["kg", "w", 1000], ["tw-jin", "w", 600], ["tw-liang", "w", 37.5], ["lb", "w", 453.59237], ["oz", "w", 28.349523125],
  ["ml", "v", 1], ["L", "v", 1000],
  ["draw", "sheet", 1], ["sheet", "sheet", 1],
  ["spc", "pc", 1], ["sp", "pc", 1], ["ske", "pc", 1], ["li", "pc", 1],
  ["m", "len", 1], ["cm", "len", 0.01]
];
export var SMALL_GROUPS = ["w", "v", "sheet", "pc", "len"];
var BY_SMALL = {};
SMALL.forEach(function (u) { BY_SMALL[u[0]] = { group: u[1], factor: u[2] }; });
// 單價以「每多少基準單位」顯示,和賣場標示習慣一致;each = 沒填小單位,比每個大單位
export var BASIS = { w: 100, v: 100, sheet: 100, pc: 1, len: 1, each: 1 };

export function isBig(k) { return BIG.indexOf(k) >= 0; }
export function isSmall(k) { return !!BY_SMALL[k]; }

// 全形數字、逗號都接受;不是正數回傳 NaN
export function num(s) {
  var t = String(s == null ? "" : s).normalize("NFKC").replace(/[,\s]/g, "");
  if (!/^\d*\.?\d+$|^\d+\.$/.test(t)) return NaN;
  var n = Number(t);
  return n > 0 ? n : NaN;
}

// 一個組合的單價;資料不完整回傳 null。each = 每個大單位的價格
export function unitPrice(o) {
  var price = num(o.price), n = o.n === "" || o.n == null ? 1 : num(o.n);
  if (!(price > 0) || !(n > 0)) return null;
  if (!o.su) return { group: "each", value: price / n, each: price / n };
  var u = BY_SMALL[o.su], qty = num(o.qty);
  if (!u || !(qty > 0)) return null;
  return { group: u.group, value: price / (n * qty * u.factor) * BASIS[u.group], each: price / n };
}

// 比較一組組合:以「有效組合最多的類別」為主,類別不同的標記 mismatch
export function rank(opts) {
  var ups = opts.map(unitPrice), cnt = {}, main = null;
  ups.forEach(function (r) { if (r) { cnt[r.group] = (cnt[r.group] || 0) + 1; if (!main || cnt[r.group] > cnt[main]) main = r.group; } });
  var min = Infinity;
  ups.forEach(function (r) { if (r && r.group === main && r.value < min) min = r.value; });
  var best = [];
  var rows = ups.map(function (r, i) {
    if (!r) return { up: null };
    if (r.group !== main) return { up: r, mismatch: true };
    var isBest = Math.abs(r.value - min) < 1e-9 * Math.max(1, min);
    if (isBest) best.push(i);
    return { up: r, best: isBest, pct: isBest ? 0 : (r.value / min - 1) * 100 };
  });
  var valid = rows.filter(function (r) { return r.up && !r.mismatch; }).length;
  return { rows: rows, best: best, group: main, valid: valid };
}

// 舊格式(單一單位 + 件數)轉成新格式;缺的欄位補空字串
export function normOpt(o) {
  o = o || {};
  if (o.bu === undefined && o.unit !== undefined) {
    o = { price: o.price, n: o.count, bu: "pc", qty: o.qty, su: isSmall(o.unit) ? o.unit : "", brand: "", place: o.place };
  }
  return {
    price: String(o.price || ""), n: String(o.n || ""), bu: isBig(o.bu) ? o.bu : "pc",
    qty: String(o.qty || ""), su: isSmall(o.su) ? o.su : "", brand: String(o.brand || ""), place: String(o.place || "")
  };
}

export function normName(s) { return String(s || "").normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " "); }

export function money(v) {
  if (!isFinite(v)) return "";
  var d = v >= 1000 ? 0 : v >= 100 ? 1 : 2;
  return v.toLocaleString("zh-TW", { maximumFractionDigits: d, minimumFractionDigits: 0 });
}
