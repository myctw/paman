// 捷運路網圖(自己畫的示意圖,方位大致正確、距離不照比例)
// 路線寫法:「代碼 中文=英文@x,y」有座標的是固定點,「@x,y」是轉彎點,其餘車站在兩個固定點之間平均分布。
// 不同路線的車站座標相同就是轉乘站。新路線通車時在這裡加。
export const U = 40;                                                         // 一格幾個單位
const L = (zh, en, color, ink, path) => ({ zh, en, color, ink, path });
const TP = {
  A: L("機場捷運", "Airport MRT", "#8246af", "#fff", `A1 台北車站=Taipei Main Station@8.2,13.9;@6,13.9;A2 三重=Sanchong@2,10;@-1,7;A3 新北產業園區=New Taipei Industrial Park@-2,7;A4 新莊副都心=Xinzhuang Fuduxin;A5 泰山=Taishan;A6 泰山貴和=Taishan Guihe;A7 體育大學=National Taiwan Sport University;A8 長庚醫院=Chang Gung Memorial Hospital;A9 林口=Linkou@-14,7;@-16.5,7`),
  LB: L("三鶯線", "Sanying Line", "#79bce8", "#12324a", `LB01 頂埔=Dingpu@-10,25;@-12,27;LB02 媽祖田=Mazutian;LB03 長壽山=Changshoushan;LB04 橫溪=Hengxi;LB05 龍埔=Longpu;@-17,27;@-19,25;LB06 三峽=Sanxia;LB07 臺北大學=National Taipei University;LB08 鶯歌車站=Yingge Station;LB09 陶瓷老街=Ceramics Old Street;LB10 國華=Guohua;LB11 永吉公園=Yongji Park;LB12 鶯桃福德=Yingtao Fude@-19,14`),
  V: L("淡海輕軌", "Danhai Light Rail", "#d9534a", "#fff", `V01 紅樹林=Hongshulin@3,-9;V02 竿蓁林=Ganzhenlin;V03 淡金鄧公=Danjin Denggong;V04 淡江大學=Tamkang University;V05 淡金北新=Danjin Beixin;@3,-15;@2,-16;V06 新市一路=Xinshi 1st Rd.;V07 淡水行政中心=Tamsui District Office;V08 濱海義山=Binhai Yishan;V09 濱海沙崙=Binhai Shalun@-5,-16;V10 淡海新市鎮=Danhai New Town;V11 崁頂=Kanding@-5,-19.2|V09 濱海沙崙=Binhai Shalun@-5,-16;V28 台北海洋大學=Taipei University of Marine Technology;V27 沙崙=Shalun;V26 淡水漁人碼頭=Tamsui Fisherman's Wharf@-5,-10.9`),
  K: L("安坑輕軌", "Ankeng Light Rail", "#a08f4f", "#fff", `K09 十四張=Shisizhang@8.5,26.5;@6,29;K08 新和國小=Xinhe Elementary School;K07 陽光運動公園=Sunshine Sports Park;K06 安康=Ankang;K05 景文科大=Jinwen University;K04 耕莘安康院區=Cardinal Tien Hospital Ankang Branch;K03 台北小城=Taipei Xiaocheng;K02 玫瑰中國城=Rose China Town;K01 二叭子植物園=Erbazi Botanical Garden@-6,29`),
  BR: L("文湖線", "Brown Line", "#c48c31", "#fff", `BR01 動物園=Taipei Zoo@23.5,26;@22,26;BR02 木柵=Muzha;BR03 萬芳社區=Wanfang Community;BR04 萬芳醫院=Wanfang Hospital;BR05 辛亥=Xinhai;BR06 麟光=Linguang;BR07 六張犁=Liuzhangli;BR08 科技大樓=Technology Building;@16,20;BR09 大安=Daan@16,18;BR10 忠孝復興=Zhongxiao Fuxing@16,15;BR11 南京復興=Nanjing Fuxing@16,12;BR12 中山國中=Zhongshan Junior High School@16,10;BR13 松山機場=Songshan Airport@16,8;BR14 大直=Dazhi@16,6;@16,5;@17,4;BR15 劍南路=Jiannan Rd.;BR16 西湖=Xihu;BR17 港墘=Gangqian;BR18 文德=Wende;BR19 內湖=Neihu;BR20 大湖公園=Dahu Park;BR21 葫洲=Huzhou;BR22 東湖=Donghu;@28,4;@30,6;BR23 南港軟體園區=Nangang Software Park;BR24 南港展覽館=Taipei Nangang Exhibition Center@30,8`),
  Y: L("環狀線", "Circular Line", "#ffdb00", "#2b2b2b", `Y07 大坪林=Dapinglin@10,26.5;Y08 十四張=Shisizhang@8.5,26.5;@7.5,26.5;Y09 秀朗橋=Xiulang Bridge;Y10 景平=Jingping;Y11 景安=Jingan@5,24;@3,24;Y12 中和=Zhonghe;Y13 橋和=Qiaohe;Y14 中原=Zhongyuan;Y15 板新=Banxin;@-2,19;Y16 板橋=Banqiao@-2,18;Y17 新埔民生=Xinpu Minsheng@-2,15.5;Y18 頭前庄=Touqianzhuang@-2,10;Y19 幸福=Xingfu;Y20 新北產業園區=New Taipei Industrial Park@-2,7`),
  G: L("松山新店線", "Green Line", "#008659", "#fff", `G01 新店=Xindian@10,31.3;G02 新店區公所=Xindian District Office;G03 七張=Qizhang@10,28.1;G04 大坪林=Dapinglin@10,26.5;G05 景美=Jingmei;G06 萬隆=Wanlong;G07 公館=Gongguan;G08 台電大樓=Taipower Building;G09 古亭=Guting@10,20;G10 中正紀念堂=Chiang Kai-shek Memorial Hall@10,18;@9,18;G11 小南門=Xiaonanmen;@6,15.5;G12 西門=Ximen@6,15;G13 北門=Beimen@6,13;@7,12;G14 中山=Zhongshan@10,12;G15 松江南京=Songjiang Nanjing@13,12;G16 南京復興=Nanjing Fuxing@16,12;G17 台北小巨蛋=Taipei Arena;G18 南京三民=Nanjing Sanmin;G19 松山=Songshan@23.5,12|G03 七張=Qizhang@10,28.1;G03A 小碧潭=Xiaobitan@12.2,28.1`),
  O: L("中和新蘆線", "Orange Line", "#f8b61c", "#2b2b2b", `O01 南勢角=Nanshijiao@3.4,25.6;O02 景安=Jingan@5,24;O03 永安市場=Yongan Market;O04 頂溪=Dingxi;@9,20;O05 古亭=Guting@10,20;@12,20;@13,19;O06 東門=Dongmen@13,18;O07 忠孝新生=Zhongxiao Xinsheng@13,15;O08 松江南京=Songjiang Nanjing@13,12;@13,11;O09 行天宮=Xingtian Temple;O10 中山國小=Zhongshan Elementary School;@12,10;O11 民權西路=Minquan W. Rd.@10,10;O12 大橋頭=Daqiaotou@8,10;O13 台北橋=Taipei Bridge;O14 菜寮=Cailiao;O15 三重=Sanchong@2,10;O16 先嗇宮=Xianse Temple;O17 頭前庄=Touqianzhuang@-2,10;O18 新莊=Xinzhuang;O19 輔大=Fu Jen University;O20 丹鳳=Danfeng;O21 迴龍=Huilong@-10,10|O12 大橋頭=Daqiaotou@8,10;O50 三重國小=Sanchong Elementary School;O51 三和國中=Sanhe Junior High School;O52 徐匯中學=St. Ignatius High School;O53 三民高中=Sanmin Senior High School;O54 蘆洲=Luzhou@1.5,3.5`),
  BL: L("板南線", "Blue Line", "#0070bd", "#fff", `BL01 頂埔=Dingpu@-10,25;BL02 永寧=Yongning;BL03 土城=Tucheng;BL04 海山=Haishan;BL05 亞東醫院=Far Eastern Hospital;BL06 府中=Fuzhong;@-3,18;BL07 板橋=Banqiao@-2,18;BL08 新埔=Xinpu;BL09 江子翠=Jiangzicui@2,18;@3,18;BL10 龍山寺=Longshan Temple;BL11 西門=Ximen@6,15;BL12 台北車站=Taipei Main Station@10,15;BL13 善導寺=Shandao Temple;BL14 忠孝新生=Zhongxiao Xinsheng@13,15;BL15 忠孝復興=Zhongxiao Fuxing@16,15;BL16 忠孝敦化=Zhongxiao Dunhua;BL17 國父紀念館=Sun Yat-sen Memorial Hall;BL18 市政府=Taipei City Hall;BL19 永春=Yongchun@24,15;@25,15;BL20 後山埤=Houshanpi;BL21 昆陽=Kunyang;BL22 南港=Nangang;@30,10;BL23 南港展覽館=Taipei Nangang Exhibition Center@30,8`),
  R: L("淡水信義線", "Red Line", "#e3002c", "#fff", `R01 廣慈/奉天宮=Guangci/Fengtian Temple@24,18;R02 象山=Xiangshan;R03 台北101/世貿=Taipei 101/World Trade Center;R04 信義安和=Xinyi Anhe;R05 大安=Daan@16,18;R06 大安森林公園=Daan Park;R07 東門=Dongmen@13,18;R08 中正紀念堂=Chiang Kai-shek Memorial Hall@10,18;R09 台大醫院=NTU Hospital;R10 台北車站=Taipei Main Station@10,15;R11 中山=Zhongshan@10,12;R12 雙連=Shuanglian;R13 民權西路=Minquan W. Rd.@10,10;R14 圓山=Yuanshan;R15 劍潭=Jiantan;R16 士林=Shilin;R17 芝山=Zhishan;R18 明德=Mingde;R19 石牌=Shipai;R20 唭哩岸=Qilian;R21 奇岩=Qiyan;R22 北投=Beitou@10,-4;R23 復興崗=Fuxinggang;R24 忠義=Zhongyi;R25 關渡=Guandu;R26 竹圍=Zhuwei;@5,-9;R27 紅樹林=Hongshulin@3,-9;R28 淡水=Tamsui@1,-9|R22 北投=Beitou@10,-4;R22A 新北投=Xinbeitou@11.7,-5.7`)
};
const TY = {
  A: L("機場捷運", "Airport MRT", "#8246af", "#fff", `A1 台北車站=Taipei Main Station@12.5,20;A2 三重=Sanchong;A3 新北產業園區=New Taipei Industrial Park;A4 新莊副都心=Xinzhuang Fuduxin;A5 泰山=Taishan;A6 泰山貴和=Taishan Guihe;A7 體育大學=National Taiwan Sport University;A8 長庚醫院=Chang Gung Memorial Hospital;@12.5,9;@9.5,6;A9 林口=Linkou;A10 山鼻=Shanbi;A11 坑口=Kengkou;A12 機場第一航廈=Airport Terminal 1;@7,6;@4,9;A13 機場第二航廈=Airport Terminal 2;A14a 機場旅館=Airport Hotel;A15 大園=Dayuan;A16 橫山=Hengshan;A17 領航=Linghang;A18 高鐵桃園站=Taoyuan HSR Station;A19 桃園體育園區=Taoyuan Sports Park;A20 興南=Xingnan;A21 環北=Huanbei;A22 老街溪=Laojie River@4,24`)
};
const TC = {
  G: L("台中捷運綠線", "Taichung Green Line", "#6fa52b", "#fff", `103a 北屯總站=Beitun Main Station@10,1;103 舊社=Jiushe;@10,4;104 松竹=Songzhu;105 四維國小=Sihwei Elementary School;@8,6;106 文心崇德=Wenxin Chongde;107 文心中清=Wenxin Zhongqing;108 文華高中=Wenhua Senior High School;@6.5,6;@4,8.5;109 文心櫻花=Wenxin Yinghua;110 市政府=Taichung City Hall;111 水安宮=Shui-an Temple;112 文心森林公園=Wenxin Forest Park;113 南屯=Nantun;114 豐樂公園=Feng-le Park;115 大慶=Daqing;@4,20;116 九張犁=Jiuzhangli;117 九德=Jiude;118 烏日=Wuri;119 高鐵台中站=HSR Taichung Station@1,23`)
};
const KS = {
  C: L("環狀輕軌", "Circular Light Rail", "#7cbd52", "#1c3310", `C1 籬仔內=Lizihnei@15.3,24;C2 凱旋瑞田=Kaisyuan Rueitian;C3 前鎮之星=Cianjhen Star@10,24;C4 凱旋中華=Kaisyuan Jhonghua;C5 夢時代=Dream Mall;C6 經貿園區=Commerce and Trade Park;@3.4,24;@2,22.6;C7 軟體園區=Software Technology Park;C8 高雄展覽館=Kaohsiung Exhibition Center;C9 旅運中心=Cruise Terminal;C10 光榮碼頭=Glory Pier;C11 真愛碼頭=Love Pier;C12 駁二大義=Dayi Pier-2;C13 駁二蓬萊=Penglai Pier-2;C14 哈瑪星=Hamasen@2,14;C15 壽山公園=Shoushan Park;C16 文武聖殿=Wenwu Temple;C17 鼓山區公所=Gushan District Office;C18 鼓山=Gushan;C19 馬卡道=Makadao;C20 臺鐵美術館=TRA Museum of Fine Arts;@2,4;@4,2;C21A 內惟藝術中心=Neiwei Arts Center;C21 美術館=Kaohsiung Museum of Fine Arts;C22 聯合醫院=Municipal United Hospital;C23 龍華國小=Longhua Elementary School;C24 愛河之心=Heart of Love River@10,2;C25 新上國小=Sinshang Elementary School;C26 大順民族=Dashun Minzu;C27 灣仔內=Wanzihnei;@16,2;@18,4;C28 高雄高工=Kaohsiung Industrial High School;C29 樹德家商=Shu-Te Home Economics & Commercial High School;C30 科工館=Science and Technology Museum;C31 聖功醫院=St. Joseph Hospital;C32 凱旋公園=Kaisyuan Park@18,14;C33 衛生局=Department of Health;C34 五權國小=Wucyuan Elementary School;C35 凱旋武昌=Kaisyuan Wuchang;C36 凱旋二聖=Kaisyuan Ersheng;@18,22;C37 輕軌機廠=LRT Depot;@16,24;C1 籬仔內=Lizihnei@15.3,24`),
  O: L("橘線", "Orange Line", "#faa73f", "#3a2400", `O1 哈瑪星=Hamasen@2,14;O2 鹽埕埔=Yanchengpu;O4 前金=Cianjin;O5 美麗島=Formosa Boulevard@10,14;O6 信義國小=Sinyi Elementary School;O7 文化中心=Cultural Center;O8 五塊厝=Wukuaicuo@18,14;O9 苓雅運動園區=Lingya Sports Park;O10 衛武營=Weiwuying;O11 鳳山西=Fongshan West;O12 鳳山=Fongshan;@26,14;@29,17;O13 大東=Dadong;O14 鳳山國中=Fongshan Junior High School;OT1 大寮=Daliao@29,24`),
  R: L("紅線", "Red Line", "#e20b65", "#fff", `R3 小港=Siaogang@10,31;R4 高雄國際機場=Kaohsiung International Airport;R4A 草衙=Caoya;R5 前鎮高中=Cianjhen Senior High School;R6 凱旋=Kaisyuan@10,24;R7 獅甲=Shihjia;R8 三多商圈=Sanduo Shopping District;R9 中央公園=Central Park;R10 美麗島=Formosa Boulevard@10,14;R11 高雄車站=Kaohsiung Main Station;R12 後驛=Houyi;R13 凹子底=Aozihdi@10,2;R14 巨蛋=Kaohsiung Arena;R15 生態園區=Ecological District;R16 左營=Zuoying/THSR;R17 世運=World Games;R18 油廠國小=Oil Refinery Elementary School;R19 楠梓科技園區=Nanzih Technology Industrial Park;R20 後勁=Houjing;R21 都會公園=Metropolitan Park;R22 青埔=Cingpu;R22A 橋頭糖廠=Ciaotou Sugar Refinery;R23 橋頭火車站=Ciaotou Station;R24 岡山高醫=KMU Gangshan Hospital;RK1 岡山車站=Gangshan Station@10,-17.5`)
};
// focus:這張圖的主角路線,其餘畫淡;at:打開時對準哪一站;hsr:車站代碼 → 高鐵站;link:站外步行轉乘
const TPL = [["A1", "R10"], ["A1", "G13"], ["BL08", "Y17"]], TPH = { BL22: "0990", R10: "1000", BL07: "1010" };
export const MAPS = {
  tp: { zh: "台北", en: "Taipei", lines: TP, focus: ["R", "BL", "G", "O", "BR"], at: "R10", hsr: TPH, link: TPL, more: [-16.7, 7, "ty"] },
  nt: { zh: "新北", en: "New Taipei", lines: TP, focus: ["Y", "V", "K", "LB"], at: "Y16", hsr: TPH, link: TPL, more: [-16.7, 7, "ty"] },
  ty: { zh: "桃園", en: "Taoyuan", lines: TY, focus: ["A"], at: "A18", hsr: { A1: "1000", A18: "1020" } },
  tc: { zh: "台中", en: "Taichung", lines: TC, focus: ["G"], at: "119", hsr: { 119: "1040" } },
  ks: { zh: "高雄", en: "Kaohsiung", lines: KS, focus: ["R", "O", "C"], at: "R10", hsr: { R16: "1070" } }
};

// 把路線寫法變成座標
function lay(path, line, nodes, byCode) {
  const pts = path.split(";").map(s => { const [a, xy] = s.split("@"), m = a.match(/^(\S+) (.+?)=(.+)$/); return { code: m && m[1], zh: m && m[2], en: m && m[3], p: xy ? xy.split(",").map(Number) : null }; });
  const poly = [];
  for (let i = 0; i < pts.length;) {
    let j = i + 1; while (j < pts.length && !(pts[j].code && pts[j].p)) j++;              // 下一個有座標的車站
    if (j >= pts.length) { pts.slice(i).forEach(x => x.p && poly.push(x.p)); break; }
    const seg = pts.slice(i, j + 1), way = seg.filter(x => x.p).map(x => x.p), mid = seg.slice(1, -1).filter(x => x.code);
    const len = way.slice(1).map((b, k) => Math.hypot(b[0] - way[k][0], b[1] - way[k][1])), sum = len.reduce((a, b) => a + b, 0);
    mid.forEach((x, k) => { let d = sum * (k + 1) / (mid.length + 1), s = 0; while (d > len[s]) d -= len[s++]; const f = d / len[s]; x.p = [way[s][0] + (way[s + 1][0] - way[s][0]) * f, way[s][1] + (way[s + 1][1] - way[s][1]) * f]; });
    way.slice(0, -1).forEach(p => poly.push(p)); i = j;
    if (j === pts.length - 1) poly.push(pts[j].p);
  }
  for (const x of pts) if (x.code) {
    const k = x.p.map(v => v.toFixed(2)).join(), n = nodes[k] = nodes[k] || { x: x.p[0] * U, y: x.p[1] * U, codes: [], names: [] };
    if (!n.codes.some(c => c.code === x.code)) n.codes.push({ code: x.code, line });
    if (!n.names.some(m => m.zh === x.zh)) n.names.push({ zh: x.zh, en: x.en });
    byCode[x.code] = n;
  }
  return poly.map(p => p.map(v => v * U));
}

// 站名換行:中文超過 6 個字、英文超過 14 個字母就分行
const FS = 14;
const wrap = (s, zh) => { if (zh) return s.length > 6 && s.includes("/") ? s.replace("/", "/\n").split("\n") : [s]; const o = []; for (const w of s.split(/ |(?<=\/)/)) { const l = o.length - 1; if (l >= 0 && (o[l] + " " + w).length <= 14) o[l] += (o[l].endsWith("/") ? "" : " ") + w; else o.push(w); } return o; };
const width = (s, zh) => [...s].reduce((a, c) => a + (c.charCodeAt(0) > 255 ? 1 : zh ? .6 : .56), 0) * (zh ? FS : FS - 2);

// 排版:每個站名試右、左、上、下和四個角,挑最不會壓到線、站點、其他站名的位置
export function build(id, zh) {
  const M = MAPS[id], nodes = {}, byCode = {}, lines = [];
  for (const k in M.lines) lines.push({ k, ...M.lines[k], polys: M.lines[k].path.split("|").map(p => lay(p, k, nodes, byCode)) });
  const N = Object.values(nodes), segs = lines.flatMap(l => l.polys.flatMap(p => p.slice(1).map((b, i) => [p[i], b])));
  const hit = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  const cross = (r, [p, q]) => { let n = 0; for (let t = 0, T = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 5); t <= T; t++) { const x = p[0] + (q[0] - p[0]) * t / T, y = p[1] + (q[1] - p[1]) * t / T; if (x > r[0] - 4 && x < r[2] + 4 && y > r[1] - 4 && y < r[3] + 4) n++; } return n; };
  for (const n of N) {
    n.text = n.names.flatMap(m => wrap(zh ? m.zh : m.en, zh)); n.lh = zh ? 15 : 12;
    const w = Math.max(...n.text.map(s => width(s, zh))), h = n.text.length * n.lh, g = n.codes.length > 1 ? 14 : 11, d = g * .72;
    n.dot = [n.x - g + 2, n.y - g + 2, n.x + g - 2, n.y + g - 2];
    n.opt = [["start", g, -h / 2, 0], ["end", -g, -h / 2, 1], ["middle", 0, g - 2, 2], ["middle", 0, 2 - g - h, 2], ["start", d, d - 3, 4], ["end", -d, d - 3, 4], ["start", d, 3 - d - h, 4], ["end", -d, 3 - d - h, 4]]
      .map(([a, x, y, c]) => { const l = n.x + x - (a === "end" ? w : a === "middle" ? w / 2 : 0), t = n.y + y; return { a, x: n.x + x, y: t, r: [l, t, l + w, t + h], c }; });
    for (const o of n.opt) { const near = segs.reduce((s, q) => s + cross(o.r, q), 0); o.c += near * 14 + N.reduce((s, m) => s + (m !== n && m.dot ? hit(o.r, m.dot) : 0), 0); }
    n.at = n.opt.reduce((a, b) => b.c < a.c ? b : a);
  }
  for (const n of N) for (const o of n.opt) o.c += N.reduce((s, m) => s + (m !== n ? hit(o.r, m.dot) * 2 : 0), 0);
  for (let k = 0; k < 12; k++) { let ch = 0; for (const n of N) { const cost = o => o.c + N.reduce((s, m) => s + (m !== n ? hit(o.r, m.at.r) * 2 : 0), 0); let b = n.at, c = cost(b); for (const o of n.opt) { const v = cost(o); if (v < c - .01) { b = o; c = v; } } if (b !== n.at) { n.at = b; ch++; } n.bad = c; } if (!ch) break; }
  const R = N.map(n => n.at.r), pad = 26, P = segs.flat();
  const box = [Math.min(...R.map(r => r[0]), ...P.map(p => p[0])) - pad, Math.min(...R.map(r => r[1]), ...P.map(p => p[1])) - pad, Math.max(...R.map(r => r[2]), ...P.map(p => p[0])) + pad + 44, Math.max(...R.map(r => r[3]), ...P.map(p => p[1])) + pad];
  return { id, M, lines, nodes: N, byCode, box };
}

const E = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const round = (pts, r = 14) => pts.map((p, i) => { if (!i) return `M${p}`; if (i === pts.length - 1) return `L${p}`; const go = q => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), f = Math.min(r, d / 2) / (d || 1); return [(p[0] + (q[0] - p[0]) * f).toFixed(1), (p[1] + (q[1] - p[1]) * f).toFixed(1)]; }; return `L${go(pts[i - 1])}Q${p} ${go(pts[i + 1])}`; }).join("");
export function draw(m, zh, word, focus = m.M.focus) {
  const F = new Set(focus), [x0, y0, x1, y1] = m.box;
  const on = n => n.codes.some(c => F.has(c.line)), H = {}; for (const c in m.M.hsr || {}) H[m.nodes.indexOf(m.byCode[c])] = m.M.hsr[c];
  const order = [...m.lines].sort((a, b) => F.has(a.k) - F.has(b.k));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0.toFixed(0)} ${y0.toFixed(0)} ${(x1 - x0).toFixed(0)} ${(y1 - y0).toFixed(0)}" role="group" aria-label="${E(word.title)}">
<g class="ln">${order.map(l => `<g class="${F.has(l.k) ? "" : "dim"}" stroke="${l.color}">${l.polys.map(p => `<path d="${round(p)}"/>`).join("")}</g>`).join("")}</g>
<g class="lk">${(m.M.link || []).map(([a, b]) => { const p = m.byCode[a], q = m.byCode[b]; return `<path d="M${p.x},${p.y}L${q.x},${q.y}"/>`; }).join("")}</g>
${m.nodes.map((n, i) => { const c = m.M.lines[n.codes[0].line].color, x = n.codes.length > 1; return `<g class="s${on(n) ? "" : " dim"}${H[i] ? " h" : ""}" data-n="${i}" tabindex="0" role="button" aria-label="${E(n.names.map(k => zh ? k.zh : k.en).join(" / "))}"><circle class="tap" cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="20"/><circle class="${x ? "x" : "o"}" cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${x ? 9 : 6.5}"${x ? "" : ` stroke="${c}"`}/><text x="${n.at.x.toFixed(1)}" y="${n.at.y.toFixed(1)}" text-anchor="${n.at.a}" font-size="${zh ? FS : FS - 2}">${n.text.map((t, k) => `<tspan x="${n.at.x.toFixed(1)}" dy="${k ? n.lh : n.lh * .8}">${E(t)}</tspan>`).join("")}</text></g>`; }).join("\n")}${m.M.more ? `<text class="more" data-map="${m.M.more[2]}" tabindex="0" role="button" x="${m.M.more[0] * U}" y="${m.M.more[1] * U + 5}" text-anchor="end" font-size="${FS - 1}">‹ ${E(word.more)}</text>` : ""}</svg>`;
}
export const hsrOf = (m, i) => { for (const c in m.M.hsr || {}) if (m.byCode[c] === m.nodes[i]) return m.M.hsr[c]; return null; };
