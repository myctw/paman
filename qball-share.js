// 職棒背號王的分享:挑戰連結(寫在網址裡,不用存到雲端)和分享圖。
const QSH = (() => {
  const HOME = "https://tools.myctw.cc/qball.html";
  // 挑戰:?dy=支數.最遠.球員.等級.星數.狀態.球隊&n=名字。網址誰都能改,所以讀進來每一格都檢查,有問題就當成沒有挑戰
  const pack = d => `dy=${[d.hr, d.far, d.p, d.l, d.s, d.c, d.team].join(".")}&n=${encodeURIComponent(QC.cleanName(d.name))}`;
  const link = (d, uid) => HOME + "?" + [d && pack(d), uid && "r=" + uid, "openExternalBrowser=1"].filter(Boolean).join("&");   // openExternalBrowser:LINE 裡面不能登入 Google,請它用外面的瀏覽器開
  function read(q) {
    const t = q.get("dy"); if (!t || !/^\d{1,4}(\.\d{1,4}){6}$/.test(t)) return null; const [hr, far, p, l, s, c, team] = t.split(".").map(Number), z = QC.P({ p }), in2 = (v, a, b) => v >= a && v <= b;
    if (!z || z.pos === "P" || !in2(hr, 1, 150) || !in2(far, 60, 250) || !in2(l, 1, QC.MAXLV) || !in2(s, 1, QC.MAXSTAR) || !in2(c, 0, 2) || !in2(team, 0, 5)) return null;
    return { hr, far, p, l, s, c, team, name: QC.cleanName(q.get("n")) || "朋友" };
  }
  // 玩家分身的挑戰連結:?im=帳號 ID,點開讀雲端上那位玩家的分身
  const imLink = uid => HOME + "?im=" + uid + "&openExternalBrowser=1", imRead = q => { const u = q.get("im"); return u && /^[A-Za-z0-9]{20,64}$/.test(u) ? u : null; };
  const beat = (a, d) => Math.sign(a.hr - d.hr || a.far - d.far);     // 先比支數,一樣再比最遠:1 贏、0 平手、-1 輸

  // 分享圖 1080 × 1080。o:{ bg, ray, top, big, unit, sub, ask, cards, tag },card(c, 卡, 寬) 畫一張球員卡,qr 是畫好的 QR 碼
  const SIZE = 1080, INK = "#2b2230", FONT = '"Huninn","Microsoft JhengHei","PingFang TC",sans-serif';
  const words = o => [o.top, o.big, o.unit, o.sub, o.ask, "職棒背號王掃描就能玩不用下載tools.myctw.cc/qball.html", o.tag].join("");
  function paint(c, o, card, qr) {
    c.fillStyle = o.bg; c.fillRect(0, 0, SIZE, SIZE); c.fillStyle = o.ray; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832; c.beginPath(); c.moveTo(300, 470); c.lineTo(300 + Math.cos(a) * 1500, 470 + Math.sin(a) * 1500); c.lineTo(300 + Math.cos(a + .196) * 1500, 470 + Math.sin(a + .196) * 1500); c.fill(); }
    const txt = (s, x, y, z, max, col, ol, al) => { c.textAlign = al || "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.font = `900 ${z}px ${FONT}`; const w = c.measureText(s).width; if (w > max) { z *= max / w; c.font = `900 ${z}px ${FONT}`; } if (ol) { c.strokeStyle = ol; c.lineWidth = z * .2; c.strokeText(s, x, y); } c.fillStyle = col; c.fillText(s, x, y); };
    txt(o.top, 540, 92, 74, 960, "#fff", INK);
    // 左邊球員卡,微微歪著;多張就疊在後面
    const l = o.cards.slice(0, 3), W = 400; for (let i = l.length - 1; i >= 0; i--) { c.save(); c.translate(300 + i * 34, 470 + i * 10); c.rotate((-4 + i * 7) * Math.PI / 180); c.shadowColor = "rgba(30,20,40,.45)"; c.shadowBlur = 34; c.shadowOffsetY = 14; c.fillStyle = INK; c.beginPath(); c.roundRect(-W / 2, -W * .7, W, W * 1.4, 34); c.fill(); c.shadowColor = "transparent"; c.translate(-W / 2, -W * .7); card(c, l[i], W); c.restore(); }
    // 右邊大數字
    txt(o.big, 790, 400, 270, 480, "#ffd84d", INK); txt(o.unit, 790, 590, 72, 480, "#fff", INK); if (o.sub) txt(o.sub, 790, 690, 50, 480, "#fff", INK);
    // 下面的白條:一句話、遊戲名稱、QR 碼
    c.fillStyle = INK; c.fillRect(0, 780, SIZE, 300); c.fillStyle = "#fffaf0"; c.beginPath(); c.roundRect(16, 796, SIZE - 32, 268, 34); c.fill();
    const w = qr ? 700 : 960; txt(o.ask, 64, 874, 62, w, "#d8372f", null, "left"); txt("職棒背號王", 64, 950, 44, w, INK, null, "left"); txt(qr ? "掃描就能玩，不用下載" : "tools.myctw.cc/qball.html", 64, 1010, 34, w, "#6b5f70", null, "left");
    if (qr) { const n = qr.width, z = Math.max(1, Math.floor(260 / n)) * n; c.imageSmoothingEnabled = false; c.drawImage(qr, 920 - z / 2, 930 - z / 2, z, z); c.imageSmoothingEnabled = true; }
  }
  return { HOME, link, read, imLink, imRead, beat, paint, words, SIZE, FONT };
})();
