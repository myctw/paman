# 棒球經營遊戲

單人版:玩家帶一隊,其他 11 隊由電腦經營。還沒有連線,進度存在瀏覽器。用伺服器開 `index.html`(不能直接點檔案)。

## 球團經營

- `club.js` 經營規則,沒有畫面。狀態是一個純 JSON,之後可以搬到伺服器。選秀、陣容、訓練、傷病、交易、合約、球場生意、賽季、季後賽、休季都在這裡,金額單位是萬元
- `daily.js` 簽到、每日和每週任務、今日一局、收藏、成就。日期用台灣時間,手機時間往回調不會重新領
- `app.js`、`club.css` 首頁小鎮和四個分頁的畫面
- `season.mjs` 跑多季檢查:`node manager/season.mjs 10 6`(季數、種子)。看勝率分布、一軍平均、現金、設施等級,最後要印「結構檢查通過」
- 存檔鍵:`mgr-club-1`(球團)、`mgr-day-1`(每日內容和收藏)。改存檔格式要改 `v` 並處理舊檔
- 收藏只改外觀,不影響比賽
- 一頁只做一件事:首頁是不捲動的球團小鎮(`vTown`),點建築進各功能頁;清單上的球員只顯示總評等級(S/A/B/C/D),細部能力點進去才看。
- 畫面以圖形為主:共用圖示、球衣、能力長條、雷達圖、電池、看台、球場站位都在 `art.js`。說明文字放在 `app.js` 的 `TIP`,點標題旁的「?」才顯示
- 上班時間在 `club.js` 的 `HOURS`(各種事要幾小時)、`PLAN`(主動安排)、`DAY_H`。畫面動作前先 `noTime()`,成功後 `spend()`。比賽、排陣容、票價、觀察不佔時間;人手不夠時簽人免時間,避免卡住
- 長期建設(`PROJ`)和球場老舊(`wear`、`renovate`)是後期花錢的地方,狀態存在 `S.pro`、`S.cond`。只影響養成和人氣,不直接加場上能力
- 經營者能力(口才、管理、政商)在 `club.js` 的 `AB`、`FX`、`PERK`、`SWAY`,只影響經營,不影響場上。舊存檔沒有 `boss` 時,打開會補選一次
- 比較出身平衡:`node manager/season.mjs 10 201 rank agent`(最後是 `BIO` 的代號),最後一行印平均名次、勝場、冠軍數、交易數、現金、能力。單組差異很大,每種至少跑 40 組再比
- 成長:規則在 `club.js` 的「球員升級、突破」「球團等級」「全台地圖」三段。自己的球員只靠經驗升級;對手由 `chase` 跟著變強(`LAG` 越小跟得越緊、`XQ` 越大升級越慢)。看每季成長:`GROW=1 node manager/season.mjs 8 11 rank agent`。目標是認真玩一季戰力約 +5、平均名次 2 上下、不會每季第一
- 檢查抽卡:`node manager/check-gacha.mjs`(機率、50 抽保底、等級一致、待簽期限、簽約限制)。比較抽卡影響:`GACHA=3 node manager/season.mjs 6 1 rank coach`(數字是每個比賽日抽幾次)。規則在 `club.js` 的 `PULL`、`SURE`、`FIRST`;首年年薪六折是模擬後定的,五折會讓抽卡玩家明顯過強

## 比賽模擬核心

- `sim.js` 比賽規則與機率。校準常數集中在 `K`
- `win.js`、`win-data.js` 勝率表和關鍵程度(`win-data.js` 是產生的)
- `coach.js` 總教練、關鍵時刻、選項、教練團的機率估計
- `make.js` 測試用的虛構聯盟和 120 場賽程

改過 `sim.js`、`coach.js` 或 `make.js` 後依序跑:

    node manager/trans.mjs 120000   # 重新產生勝率表
    node manager/test.mjs           # 規則正確性、每項能力有沒有用
    node manager/check.mjs 1000     # 1,000 季,數據像不像真實職棒
    node manager/tactics.mjs 600 1000 40000   # 有沒有必勝戰術

校準目標:打擊率、上壘率、長打率、防禦率、全壘打參考中職 2025、2026 年聯盟數據;
其他項目(三振、保送、盜壘、先發局數等)是一般職棒的合理範圍,還沒有拿中職官方數字核對。

## 比賽畫面

`play.js` 一場比賽的流程和介面(`app.js` 呼叫 `playGame()`)、`field.js` 球場和人物動畫、`names.js` 虛構姓名和球隊、`sound.js` 播放 `snd/` 裡的聲音。
實景圖(`img/`、`park.webp`)由 `art3d/` 的 Blender 程式算圖產生:`town.py` 首頁園區(三種球場等級;第 5 個參數是發展階段 0~3)、`tw.py` 全台地圖、`shots.py` 各頁橫幅、`park.py` 比賽球場、`top.py` 守備圖、`men.py` 加 `pack.py` 球員圖集、`icons.py` 球衣和帽子、`tunnel.py` 抽卡的球員通道、`post.py` 後製輸出。先 `pip install bpy pillow numpy`,在 `art3d/ph/` 用 `get.py` 取材質。材質、天空、樹和棒球模型來自 Poly Haven(CC0)。球衣和帽子是白底圖,顏色由 CSS 相乘;場上球員由 `field.js` 依遮罩圖染成隊色。

`park.webp` 是固定鏡頭的球場圖,鏡頭數字寫在 `field.js` 最上面,換圖要一起改。`num.woff2` 是 Barlow Condensed(SIL OFL 授權)。

### 聲音來源

`snd/*.mp3` 由 `sound-build.py` 混音,曲子是原創的,不要換成有版權的應援曲。標 CC BY 的在遊戲「說明」最下面要保留作者名。素材檔名是 `f` 或 `fs` 加 Freesound 編號。
- 擊球:Freesound 93136「Hitting baseball w. wooden bat」CGEffex(CC BY 4.0)。
- 接球四種音色:a=432502 keus92(CC0)、b=266594 SocializedArtist45 和 85542 MAJ061785(CC BY 3.0)、c=164499 martinimeniscus(CC0)和 120063 kklab5050(CC BY 3.0)、d=810793 designerschoice(CC BY 4.0)。
- 觀眾:112266 edbles、191913/191916/191918 AshFox(CC BY 3.0)、424295 Douglas711(CC0)。
- 口哨:423287 InspectorJ(CC BY 4.0)、42197 fauxpress(CC0)。
- 全場應援(`chant1~3`、`fever`、`drum1~3`):`python3 sound-build.py <素材> <暫存> cheer`。曲子原創,每拍 .52 秒要和 `play.js` 的 `gap` 一樣;吶喊由上面 AshFox 的觀眾錄音剪成。
- 樂器:FluidR3 GM 取樣音色(MIT 授權,Frank Wen 等人)。

全台地圖的地形來自 AWS Terrain Tiles(Tilezen,含 SRTM、GMTED、ETOPO1 等公開資料),圖磚用縮放 10、x 850~860、y 436~448。

## 啦啦隊

- `club.js` 的「啦啦隊」段:虛構成員、三種專長(舞蹈=進場人數、帶動=全場應援、人氣=商品收入),主場比賽和排練升級,存在 `S.ch`。
- `play.js` 的 `rally`:進攻的關鍵時刻一場可用一次,8 拍打鼓,準度決定這半局打者的加成(`p.ch`,換半局由 `calm` 收回)。
- 舞台圖由 `art3d/cheer.py` 算出 `C1.png`(畫面)和 `C2.png`(球衣遮罩),`post.py` 輸出 `img/cheer.webp`、`img/cheer2.webp`,球衣顏色在網頁上依球隊套用。

## 比賽戰術

- 打法和投法互相剋制,數字全在 `sim.js` 的 `MOD`:全力揮擊 > 搶好球 > 等好球 > 閃邊角 > 全力揮擊;推打剋往前站,防盜壘剋盜壘和打帶跑。`clash()` 判斷誰猜中。
- 對手的招由 `coach.js` 的 `weights`/`intent` 決定(看打者、投手、局面和隊伍習慣 `habit`),玩家在關鍵時刻先看到 `peek` 給的動向:站位一定準,想法 66% 起,資料中心每級 +6%。畫面上的機率不含動向,賽後分析才含。
- 只有玩家插手的那個打席對手才會出招,其他打席照總教練和方針(`bat`、`zone`),所以聯盟成績的校準不受影響。
- 改數字後要跑:`node manager/tactics.mjs 600 300 6000`(沒有必勝戰術)、`node manager/test.mjs`、`node manager/check.mjs`。
