// 高鐵車站與可轉乘的軌道(網頁和 scripts/transit 共用)
// rail:sys 系統代碼、st 該系統的車站代碼、line 路線代碼
// walk:沒有時刻資料、但走得到的捷運線,只列出來給人參考
export const LINES = {
  TRA:  { zh: "台鐵", en: "TRA", color: "#1f3f8f" },
  R:    { zh: "淡水信義線", en: "Red Line", color: "#e3002c", sys: "TRTC" },
  BL:   { zh: "板南線", en: "Blue Line", color: "#0070bd", sys: "TRTC" },
  G:    { zh: "松山新店線", en: "Green Line", color: "#008659", sys: "TRTC" },
  Y:    { zh: "環狀線", en: "Circular Line", color: "#ffdb00", ink: "#2b2b2b", sys: "NTMC" },
  A:    { zh: "機場捷運", en: "Airport MRT", color: "#8246af", sys: "TYMC" },
  TMG:  { zh: "台中捷運綠線", en: "Taichung Green Line", color: "#4c8c2b", sys: "TMRT" },
  KR:   { zh: "高雄捷運紅線", en: "Kaohsiung Red Line", color: "#e20b65", sys: "KRTC" }
};
export const STATIONS = [
  { id: "0990", zh: "南港", en: "Nangang", rail: [{ sys: "TRA", st: "0980", line: "TRA" }, { sys: "TRTC", st: "BL22", line: "BL" }] },
  { id: "1000", zh: "台北", en: "Taipei", rail: [{ sys: "TRTC", st: "R10", line: "R" }, { sys: "TRTC", st: "BL12", line: "BL" }, { sys: "TYMC", st: "A1", line: "A" }, { sys: "TRA", st: "1000", line: "TRA" }], walk: [{ line: "G", zh: "北門站", en: "Beimen" }] },
  { id: "1010", zh: "板橋", en: "Banqiao", rail: [{ sys: "TRTC", st: "BL07", line: "BL" }, { sys: "NTMC", st: "Y16", line: "Y" }, { sys: "TRA", st: "1020", line: "TRA" }] },
  { id: "1020", zh: "桃園", en: "Taoyuan", rail: [{ sys: "TYMC", st: "A18", line: "A" }] },
  { id: "1030", zh: "新竹", en: "Hsinchu", rail: [{ sys: "TRA", st: "1194", line: "TRA", zh: "六家線・六家站", en: "Liujia Line, Liujia" }] },
  { id: "1035", zh: "苗栗", en: "Miaoli", rail: [{ sys: "TRA", st: "3150", line: "TRA", zh: "豐富站", en: "Fengfu" }] },
  { id: "1040", zh: "台中", en: "Taichung", rail: [{ sys: "TRA", st: "3340", line: "TRA", zh: "新烏日站", en: "Xinwuri" }, { sys: "TMRT", st: "G17", line: "TMG" }] },
  { id: "1043", zh: "彰化", en: "Changhua", rail: [] },
  { id: "1047", zh: "雲林", en: "Yunlin", rail: [] },
  { id: "1050", zh: "嘉義", en: "Chiayi", rail: [] },
  { id: "1060", zh: "台南", en: "Tainan", rail: [{ sys: "TRA", st: "4272", line: "TRA", zh: "沙崙線・沙崙站", en: "Shalun Line, Shalun" }] },
  { id: "1070", zh: "左營", en: "Zuoying", rail: [{ sys: "TRA", st: "4340", line: "TRA", zh: "新左營站", en: "Xinzuoying" }, { sys: "KRTC", st: "R16", line: "KR" }] }
];
