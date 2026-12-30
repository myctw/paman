# 棒球經營遊戲:比賽模擬核心

沒有畫面、沒有連線,只有比賽計算。還沒接到網站任何頁面。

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

## 單人試玩版

`index.html` 開啟(要用伺服器開,不能直接點檔案)。`play.js` 流程和介面、`field.js` 球場和人物動畫、`names.js` 虛構姓名和球隊、`sound.js` 播放 `snd/` 裡的聲音。
`park.webp` 是固定鏡頭的球場圖,鏡頭數字寫在 `field.js` 最上面,換圖要一起改。`num.woff2` 是 Barlow Condensed(SIL OFL 授權)。

### 聲音來源

`snd/*.mp3` 由 `sound-build.py` 混音,曲子是原創的,不要換成有版權的應援曲。
- 觀眾、擊球、手套:南加大電影學院音效庫(CC0),archive.org 的 `SSE_Library_CROWDS`、`SSE_Library_SPORTS`、`SSE_Library_WOOD`、`Red_Library_Crowds_Sports`、`Red_Library_Sports`。
- 樂器:FluidR3 GM 取樣音色(MIT 授權,Frank Wen 等人)。
- 重做時素材檔名對照:bigleague=Big League baseball game crowd、clap=Large group of men cheer clap and whistle、football=Football cheers; huge excited crowd、oohs=Crowd reactions; oohs、unhappy=Unhappy baseball crowd、handball=Handball game、axes=Two people chopping a tree、bag=Hitting punching bag、golfhit=R19-33、r05=R07-05、r32=R07-32、r38=R08-38。
