// 動物射擊對決:像素圖。每張 16×16;角色只畫左半邊 8 格,再左右鏡射,確保對稱
export var TILE = 16;

// 角色:臉部(兩點眼睛、一線嘴巴)兩隻完全一樣,只有耳朵、毛色、身體不同
var CHAR_PAL = {
  o: "#3b2f2f", // 外框
  k: "#1e1a1a", // 眼睛、嘴巴
  w: null,      // 毛色(各角色自訂)
  p: "#f39bb0", // 兔耳內側
  b: "#2b2b30"  // 熊貓黑毛
};
var ART = {
  rabbit: {
    fur: "#f3e6d8",
    rows: [
      "....oo..",
      "...owwo.",
      "...owpo.",
      "...owpo.",
      "...owpo.",
      "...owpo.",
      "..oowwoo",
      ".owwwwww",
      ".owwwwww",
      ".owwwkww",
      ".owwwkww",
      ".owwwwww",
      ".owwwwwk",
      "..owwwww",
      "..owwwww",
      "...ooo.."
    ]
  },
  panda: {
    fur: "#fbfbf7",
    rows: [
      "........",
      "........",
      "........",
      "..ooo...",
      ".obbbo..",
      ".obbbooo",
      ".oobwwww",
      ".owwwwww",
      ".owwwwww",
      ".owwwkww",
      ".owwwkww",
      ".owwwwww",
      ".owwwwwk",
      "..owwwww",
      "..obbwww",
      "...bbb.."
    ]
  }
};
export var ANIMALS = ["rabbit", "panda"];
// 每隻角色的代表色:腳下光圈、子彈、機關、血條都用這個顏色
export var TEAM = { rabbit: "#ff6f91", panda: "#2fa36b" };

function canvas(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }

function drawChar(name) {
  var a = ART[name], c = canvas(TILE, TILE), g = c.getContext("2d");
  a.rows.forEach(function (half, y) {
    var row = half + half.split("").reverse().join("");
    for (var x = 0; x < TILE; x++) {
      var ch = row[x];
      if (ch === ".") continue;
      g.fillStyle = ch === "w" ? a.fur : CHAR_PAL[ch];
      g.fillRect(x, y, 1, 1);
    }
  });
  return c;
}

// 小工具:用像素字串畫圖,任意寬高
function pix(rows, pal) {
  var c = canvas(rows[0].length, rows.length), g = c.getContext("2d");
  rows.forEach(function (r, y) {
    for (var x = 0; x < r.length; x++) { if (pal[r[x]]) { g.fillStyle = pal[r[x]]; g.fillRect(x, y, 1, 1); } }
  });
  return c;
}

function floor(alt) {
  var c = canvas(TILE, TILE), g = c.getContext("2d");
  g.fillStyle = alt ? "#c9d4b8" : "#d0dac0"; g.fillRect(0, 0, TILE, TILE);
  g.fillStyle = alt ? "#c1cdaf" : "#c8d3b7";
  [[3, 4], [11, 9], [6, 13]].forEach(function (p) { g.fillRect(p[0], p[1], 1, 1); });
  return c;
}

function rock() {
  return pix([
    "................",
    "...oooooooooo...",
    "..ohhhhhhhhhmo..",
    ".ohhmmmmmmmmmso.",
    ".ohmmmmmmmmmmso.",
    ".ohmmmmcmmmmmso.",
    ".ohmmmmmcmmmmso.",
    ".ohmmmmmmcmmmso.",
    ".ohmmmmmmmmmmso.",
    ".ohmmmmmmmmmmso.",
    ".ohmmcmmmmmmmso.",
    ".ohmmmcmmmmmmso.",
    ".ommmmmmmmmmsso.",
    "..ossssssssssso.",
    "...oooooooooooo.",
    "................"
  ], { o: "#4a4c52", h: "#b5b8be", m: "#8e9197", s: "#6d7076", c: "#5d6066" });
}

function crate(cracked) {
  var c = pix([
    "................",
    ".oooooooooooooo.",
    ".onlllllllllldo.",
    ".olbbbbbbbbbbdo.",
    ".olbbbbbbbbbbdo.",
    ".oppppppppppppo.",
    ".olbbbbbbbbbbdo.",
    ".olbbbbbbbbbbdo.",
    ".olbbbbbbbbbbdo.",
    ".olbbbbbbbbbbdo.",
    ".oppppppppppppo.",
    ".olbbbbbbbbbbdo.",
    ".olbbbbbbbbbbdo.",
    ".onddddddddddno.",
    ".oooooooooooooo.",
    "................"
  ], { o: "#6b4220", l: "#dba66c", b: "#c78c4f", d: "#9a6533", p: "#8a5a2c", n: "#5a3618" });
  if (cracked) {
    var g = c.getContext("2d"); g.fillStyle = "#5a3618";
    [[6, 3], [7, 4], [7, 6], [8, 7], [9, 8], [8, 11], [9, 12]].forEach(function (p) { g.fillRect(p[0], p[1], 1, 1); });
  }
  return c;
}

function bomb(lit) {
  return pix([
    "..........y.....",
    ".........yfy....",
    "..........f.....",
    ".........f......",
    "......oooo......",
    "....oobbbboo....",
    "...obbhhbbbbo...",
    "...obhhbbbbbo...",
    "..obbhbbbbbbbo..",
    "..obbbbbbbbbbo..",
    "..obbbbbbbbbbo..",
    "..obbbbbbbbbbo..",
    "...obbbbbbbbo...",
    "...oobbbbbboo...",
    ".....oooooo.....",
    "................"
  ], { o: "#141418", b: lit ? "#3a3a46" : "#2b2b34", h: "#8a8aa0", f: "#c9a46a", y: lit ? "#fff07a" : "#ff9d3a" });
}

function flame(f) {
  var c = canvas(TILE, TILE), g = c.getContext("2d");
  var j = f ? 1 : 0;
  g.fillStyle = "#ff7a2e"; g.fillRect(1 - j, 1, 14 + j * 2, 14);
  g.fillStyle = "#ffb03a"; g.fillRect(3, 3 - j, 10, 10 + j * 2);
  g.fillStyle = "#ffe066"; g.fillRect(5 + j, 5, 6 - j * 2, 6);
  g.fillStyle = "#fffbe0"; g.fillRect(7, 7, 2, 2);
  return c;
}

// 機關:底座加上朝右的砲管,畫的時候再旋轉
function turret(color) {
  return pix([
    "................",
    "................",
    "...oooooooo.....",
    "..oggggggggo....",
    "..ogccccccgo....",
    "..ogcttttcgoooo.",
    "..ogcttttcgsssso",
    "..ogcttttcgsssso",
    "..ogcttttcgoooo.",
    "..ogccccccgo....",
    "..oggggggggo....",
    "...oooooooo.....",
    "................",
    "................",
    "................",
    "................"
  ], { o: "#2f3136", g: "#7c8088", c: "#a4a8b0", t: color, s: "#55585f" });
}

function heart(full) {
  return pix([
    ".oo.oo.",
    "ohhohho",
    "ohhhhho",
    ".ohhho.",
    "..oho..",
    "...o..."
  ], { o: "#3b2f2f", h: full ? "#ff5a6e" : "#d9cfc9" });
}

function rotate(src, quarter) {
  var c = canvas(TILE, TILE), g = c.getContext("2d");
  g.translate(TILE / 2, TILE / 2); g.rotate(quarter * Math.PI / 2); g.drawImage(src, -TILE / 2, -TILE / 2);
  return c;
}

export function buildSprites() {
  var s = {
    rabbit: drawChar("rabbit"), panda: drawChar("panda"),
    floor: [floor(false), floor(true)], rock: rock(), crate: crate(false), crate2: crate(true),
    bomb: [bomb(false), bomb(true)], flame: [flame(false), flame(true)],
    heart: heart(true), heartEmpty: heart(false), turret: {}, turretIcon: turret("#7c8088")
  };
  // 機關原圖朝右,另外轉出上下左三個方向
  ANIMALS.forEach(function (a) {
    var base = turret(TEAM[a]);
    s.turret[a] = { right: base, down: rotate(base, 1), left: rotate(base, 2), up: rotate(base, 3) };
  });
  return s;
}

// 單獨畫一張放大的角色(選單、血條旁的頭像用)
export function charCanvas(name, scale) {
  var src = drawChar(name), c = canvas(TILE * scale, TILE * scale), g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.drawImage(src, 0, 0, TILE * scale, TILE * scale);
  return c;
}
export function iconCanvas(kind, scale) {
  var src = kind === "bomb" ? bomb(false) : turret("#7c8088"), c = canvas(TILE * scale, TILE * scale), g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.drawImage(src, 0, 0, TILE * scale, TILE * scale);
  return c;
}
