// 小型 QR Code 產生器:位元組模式、錯誤修正等級 M、版本 1~10(最多約 210 個字元,房間網址綽綽有餘)
// 依 ISO/IEC 18004 規格實作,不需要外部函式庫

var ECC_LEN = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];   // 每個區塊的修正碼長度(等級 M)
var BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];              // 區塊數(等級 M)
var FORMAT_M = 0;                                            // 格式資訊中等級 M 的代碼

function rawModules(ver) {
  var r = (16 * ver + 128) * ver + 64;
  if (ver >= 2) {
    var n = Math.floor(ver / 7) + 2;
    r -= (25 * n - 10) * n - 55;
    if (ver >= 7) r -= 36;
  }
  return r;
}
function dataCodewords(ver) { return Math.floor(rawModules(ver) / 8) - ECC_LEN[ver] * BLOCKS[ver]; }

function alignPos(ver) {
  if (ver === 1) return [];
  var n = Math.floor(ver / 7) + 2, size = ver * 4 + 17;
  var step = Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2, out = [6];
  for (var p = size - 7; out.length < n; p -= step) out.splice(1, 0, p);
  return out;
}

// GF(256) 乘法與 Reed-Solomon
function mul(x, y) {
  var z = 0;
  for (var i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; }
  return z;
}
function rsDivisor(deg) {
  var r = new Array(deg).fill(0), root = 1;
  r[deg - 1] = 1;
  for (var i = 0; i < deg; i++) {
    for (var j = 0; j < deg; j++) { r[j] = mul(r[j], root); if (j + 1 < deg) r[j] ^= r[j + 1]; }
    root = mul(root, 2);
  }
  return r;
}
function rsRemainder(data, div) {
  var r = new Array(div.length).fill(0);
  data.forEach(function (b) {
    var f = b ^ r.shift(); r.push(0);
    div.forEach(function (c, i) { r[i] ^= mul(c, f); });
  });
  return r;
}

function getBit(x, i) { return ((x >>> i) & 1) !== 0; }

// 回傳 { size, get(x, y) };mask 不給就自動挑最好讀的
export function qrMatrix(text, mask) {
  var bytes = Array.from(new TextEncoder().encode(text));
  var ver = 1;
  for (; ver <= 10; ver++) if (4 + (ver < 10 ? 8 : 16) + bytes.length * 8 <= dataCodewords(ver) * 8) break;
  if (ver > 10) throw new Error("qr: text too long");
  var size = ver * 4 + 17, cap = dataCodewords(ver) * 8;

  // 資料位元
  var bits = [];
  function put(v, n) { for (var i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); }
  put(4, 4); put(bytes.length, ver < 10 ? 8 : 16);
  bytes.forEach(function (b) { put(b, 8); });
  put(0, Math.min(4, cap - bits.length));
  put(0, (8 - bits.length % 8) % 8);
  for (var pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11) put(pad, 8);
  var data = [];
  for (var i = 0; i < bits.length; i += 8) { var v = 0; for (var k = 0; k < 8; k++) v = (v << 1) | bits[i + k]; data.push(v); }

  // 分區塊、加修正碼、交錯
  var nb = BLOCKS[ver], el = ECC_LEN[ver], raw = Math.floor(rawModules(ver) / 8);
  var nShort = nb - raw % nb, shortLen = Math.floor(raw / nb), div = rsDivisor(el), blocks = [];
  for (var b = 0, at = 0; b < nb; b++) {
    var d = data.slice(at, at + shortLen - el + (b < nShort ? 0 : 1));
    at += d.length;
    var e = rsRemainder(d, div);
    if (b < nShort) d.push(0);
    blocks.push(d.concat(e));
  }
  var words = [];
  for (i = 0; i < blocks[0].length; i++) for (b = 0; b < nb; b++) {
    if (i !== shortLen - el || b >= nShort) words.push(blocks[b][i]);
  }

  // 功能圖形
  var mod = [], fn = [];
  for (var y = 0; y < size; y++) { mod.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
  function setF(x, y, on) { mod[y][x] = on; fn[y][x] = true; }
  for (i = 0; i < size; i++) { setF(6, i, i % 2 === 0); setF(i, 6, i % 2 === 0); }
  [[3, 3], [size - 4, 3], [3, size - 4]].forEach(function (c) {
    for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
      var dist = Math.max(Math.abs(dx), Math.abs(dy)), xx = c[0] + dx, yy = c[1] + dy;
      if (xx >= 0 && xx < size && yy >= 0 && yy < size) setF(xx, yy, dist !== 2 && dist !== 4);
    }
  });
  var ap = alignPos(ver), last = ap.length - 1;
  ap.forEach(function (ay, i) {
    ap.forEach(function (ax, j) {
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) setF(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    });
  });
  function drawFormat(m) {
    var d = FORMAT_M << 3 | m, r = d;
    for (var i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    var f = (d << 10 | r) ^ 0x5412;
    for (i = 0; i <= 5; i++) setF(8, i, getBit(f, i));
    setF(8, 7, getBit(f, 6)); setF(8, 8, getBit(f, 7)); setF(7, 8, getBit(f, 8));
    for (i = 9; i < 15; i++) setF(14 - i, 8, getBit(f, i));
    for (i = 0; i < 8; i++) setF(size - 1 - i, 8, getBit(f, i));
    for (i = 8; i < 15; i++) setF(8, size - 15 + i, getBit(f, i));
    setF(8, size - 8, true);
  }
  drawFormat(0);
  if (ver >= 7) {
    var r = ver;
    for (i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    var vb = ver << 12 | r;
    for (i = 0; i < 18; i++) {
      var a = size - 11 + i % 3, c = Math.floor(i / 3), on = getBit(vb, i);
      setF(a, c, on); setF(c, a, on);
    }
  }

  // 放資料(右下角開始,兩欄一組蛇行)
  var n = 0;
  for (var right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (var vert = 0; vert < size; vert++) for (var j = 0; j < 2; j++) {
      var x = right - j, up = ((right + 1) & 2) === 0, yy = up ? size - 1 - vert : vert;
      if (!fn[yy][x] && n < words.length * 8) { mod[yy][x] = getBit(words[n >>> 3], 7 - (n & 7)); n++; }
    }
  }

  var MASKS = [
    function (x, y) { return (x + y) % 2 === 0; },
    function (x, y) { return y % 2 === 0; },
    function (x) { return x % 3 === 0; },
    function (x, y) { return (x + y) % 3 === 0; },
    function (x, y) { return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; },
    function (x, y) { return x * y % 2 + x * y % 3 === 0; },
    function (x, y) { return (x * y % 2 + x * y % 3) % 2 === 0; },
    function (x, y) { return ((x + y) % 2 + x * y % 3) % 2 === 0; }
  ];
  function applyMask(m) {
    for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) if (!fn[y][x] && MASKS[m](x, y)) mod[y][x] = !mod[y][x];
  }
  function penalty() {
    var p = 0, dark = 0, x, y;
    function lines(get) {
      for (var a = 0; a < size; a++) {
        var run = 1, line = [];
        for (var b = 0; b < size; b++) line.push(get(a, b));
        for (b = 1; b <= size; b++) {
          if (b < size && line[b] === line[b - 1]) run++;
          else { if (run >= 5) p += 3 + run - 5; run = 1; }
        }
        var s = line.map(function (v) { return v ? 1 : 0; }).join("");
        for (var k = 0; k + 11 <= size; k++) {
          var w = s.substr(k, 11);
          if (w === "10111010000" || w === "00001011101") p += 40;
        }
      }
    }
    lines(function (a, b) { return mod[a][b]; });
    lines(function (a, b) { return mod[b][a]; });
    for (y = 0; y < size - 1; y++) for (x = 0; x < size - 1; x++) {
      var v = mod[y][x];
      if (v === mod[y][x + 1] && v === mod[y + 1][x] && v === mod[y + 1][x + 1]) p += 3;
    }
    for (y = 0; y < size; y++) for (x = 0; x < size; x++) if (mod[y][x]) dark++;
    var total = size * size;
    p += (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
    return p;
  }
  if (mask == null) {
    var best = 0, bestP = Infinity;
    for (var m = 0; m < 8; m++) {
      applyMask(m); drawFormat(m);
      var pp = penalty();
      if (pp < bestP) { bestP = pp; best = m; }
      applyMask(m);
    }
    mask = best;
  }
  applyMask(mask); drawFormat(mask);
  return { size: size, mask: mask, get: function (x, y) { return mod[y][x]; } };
}

// 畫成 canvas:每格 scale 像素,四周留 4 格白邊
export function qrCanvas(text, scale) {
  var q = qrMatrix(text), border = 4, n = q.size + border * 2;
  var c = document.createElement("canvas");
  c.width = c.height = n * scale;
  var g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#000";
  for (var y = 0; y < q.size; y++) for (var x = 0; x < q.size; x++) {
    if (q.get(x, y)) g.fillRect((x + border) * scale, (y + border) * scale, scale, scale);
  }
  return c;
}
