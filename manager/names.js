// 虛構姓名和球隊(隨機組合,不取自真實球員)
const SUR = "陳林黃張李王吳劉蔡楊許鄭謝洪郭邱曾廖賴徐周葉蘇莊呂江何蕭羅高潘簡朱鍾彭游詹胡施沈余盧梁趙顏柯翁魏孫戴".split("");
const A = "承宇冠彥柏子建俊家志育哲奕昱信宏明睿品威皓政紹聖正立振維書凱智仁恩永博諺崇士啟".split(""), B = "翰廷宇豪軒霖安凱哲倫辰緯傑勳瑋毅祥儒平恩賢銘澤丞文揚誠鈞齊佑城維峰逸".split("");
export function fullname(R, used) { for (;;) { const a = A[Math.floor(R() * A.length)], b = B[Math.floor(R() * B.length)], n = SUR[Math.floor(R() * SUR.length)] + a + b; if (a !== b && !used.has(n)) { used.add(n); return n; } } }
export function named(teams, R) {
  const used = new Set();
  for (const t of teams) { const no = new Set(); for (const p of [...t.lineup, ...t.bench, ...t.rot, ...t.pen]) { p.name = fullname(R, used); let k; do k = 1 + Math.floor(R() * 98); while (no.has(k)); no.add(k); p.no = k; } }
}
// 12 隊,第 0 隊是玩家(名稱和顏色開局可以改)
export const CLUBS = [
  { name: "基隆燈塔", short: "基隆", cap: "#12324a" }, { name: "花蓮縱谷", short: "花蓮", cap: "#1f5a3c" }, { name: "臺南赤崁", short: "臺南", cap: "#8a2b20" }, { name: "嘉義雲海", short: "嘉義", cap: "#4a4458" },
  { name: "臺北霓虹", short: "臺北", cap: "#6b1f5c" }, { name: "新竹疾風", short: "新竹", cap: "#0e5c6b" }, { name: "臺中晴空", short: "臺中", cap: "#1f4f9c" }, { name: "高雄港灣", short: "高雄", cap: "#0b3d63" },
  { name: "屏東椰影", short: "屏東", cap: "#2c6b34" }, { name: "宜蘭雨燕", short: "宜蘭", cap: "#33424f" }, { name: "苗栗山嵐", short: "苗栗", cap: "#5b4a1e" }, { name: "桃園航線", short: "桃園", cap: "#a3541a" },
].map(c => ({ ...c, home: "#eceae2" }));
export const POSN = ["指定", "投手", "捕手", "一壘", "二壘", "三壘", "游擊", "左外", "中外", "右外"];
