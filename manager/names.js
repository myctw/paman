// 虛構姓名和球隊(隨機組合,不取自真實球員)
const SUR = "陳林黃張李王吳劉蔡楊許鄭謝洪郭邱曾廖賴徐周葉蘇莊呂江何蕭羅高潘簡朱鍾彭游詹胡施沈余盧梁趙顏柯翁魏孫戴".split("");
const A = "承宇冠彥柏子建俊家志育哲奕昱信宏明睿品威皓政紹聖正立振維書凱智仁恩永博諺崇士啟".split(""), B = "翰廷宇豪軒霖安凱哲倫辰緯傑勳瑋毅祥儒平恩賢銘澤丞文揚誠鈞齊佑城維峰逸".split("");
export function named(teams, R) {
  const used = new Set();
  for (const t of teams) { const no = new Set(); for (const p of [...t.lineup, ...t.bench, ...t.rot, ...t.pen]) {
    let n; do { const a = A[Math.floor(R() * A.length)], b = B[Math.floor(R() * B.length)]; n = SUR[Math.floor(R() * SUR.length)] + a + b; if (a === b) n = ""; } while (!n || used.has(n)); used.add(n); p.name = n;
    let k; do k = 1 + Math.floor(R() * 98); while (no.has(k)); no.add(k); p.no = k;
  } }
}
export const CLUBS = [
  { name: "基隆燈塔", short: "基隆", cap: "#12324a", home: "#eceae2" }, { name: "花蓮縱谷", short: "花蓮", cap: "#1f5a3c", home: "#eceae2" },
  { name: "臺南赤崁", short: "臺南", cap: "#8a2b20", home: "#eceae2" }, { name: "嘉義雲海", short: "嘉義", cap: "#4a4458", home: "#eceae2" },
];
export const POSN = ["指定", "投手", "捕手", "一壘", "二壘", "三壘", "游擊", "左外", "中外", "右外"];
