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
