# 產生 i18n/android.js:Android 教學頁的各語言內容(繁中直接寫在 android.html)
import json

TPL = """
    <h1>{h1}</h1>
    <div class="date">{date}</div>
    <p class="lede">{lede}</p>

    <div class="card before">
      <strong>{beforeT}</strong>{before}
    </div>

    <h2>{stepsH}</h2>
    <p class="hint">{hint}</p>

    <ol class="steps">
      <li class="card step">
        <div>
          <h3>{s1h}</h3>
          <p>{s1p}</p>
          <p class="sub">{s1sub}</p>
        </div>
        <div class="phone" aria-hidden="true"><div class="scr">
          <div class="status"><span>9:41</span><span>●●●</span></div>
          <div class="cbar"><div class="url">blog.myctw.cc/currencypaman</div><div class="dot hl">⋮</div></div>
          <div class="app">
            <div class="t">{app}</div>
            <div class="in">1000</div>
            <div class="r"><span>{r1}</span><b>{v1}</b></div>
            <div class="r"><span>{r2}</span><b>{v2}</b></div>
            <div class="r"><span>{r3}</span><b>{v3}</b></div>
          </div>
        </div></div>
      </li>

      <li class="card step">
        <div>
          <h3>{s2h}</h3>
          <p>{s2p}</p>
          <p class="sub">{s2sub}</p>
        </div>
        <div class="phone" aria-hidden="true"><div class="scr dim">
          <div class="status"><span>9:41</span><span>●●●</span></div>
          <div class="cbar"><div class="url">blog.myctw.cc/currencypaman</div><div class="dot">⋮</div></div>
          <div class="app"><div class="t">{app}</div><div class="in">1000</div></div>
          <div class="menu">
            <div class="row"><span>{mNewTab}</span></div>
            <div class="row"><span>{mBookmarks}</span></div>
            <div class="row"><span>{mHistory}</span></div>
            <div class="row"><span>{mShare}</span></div>
            <div class="row"><span>{mFind}</span></div>
            <div class="row hl"><span>{mAddHome}</span></div>
            <div class="row"><span>{mDesktop}</span></div>
            <div class="row"><span>{mSettings}</span></div>
          </div>
        </div></div>
      </li>

      <li class="card step">
        <div>
          <h3>{s3h}</h3>
          <p>{s3p}</p>
          <p class="sub">{s3sub}</p>
        </div>
        <div class="phone" aria-hidden="true"><div class="scr dim">
          <div class="status"><span>9:41</span><span>●●●</span></div>
          <div class="adlg">
            <div class="ttl">{mAddHome}</div>
            <div class="box"><span class="ap"></span><div class="field">{short}</div></div>
            <div class="opt on hl"><i></i><span>{oInstall}</span></div>
            <div class="opt"><i></i><span>{oShortcut}</span></div>
            <div class="btns"><span>{bCancel}</span><span class="hl">{bInstall}</span></div>
          </div>
        </div></div>
      </li>

      <li class="card step">
        <div>
          <h3>{s4h}</h3>
          <p>{s4p}</p>
        </div>
        <div class="phone" aria-hidden="true"><div class="scr">
          <div class="ahome">
            <div class="status" style="padding:0 2px 14px;color:#fff;margin-top:-22px"><span>9:41</span><span>●●●</span></div>
            <div class="grid">
              <div class="i"><span></span>{hCamera}</div><div class="i"><span></span>{hGallery}</div><div class="i"><span></span>{hMaps}</div><div class="i"><span></span>Chrome</div>
              <div class="i"><span></span>{hClock}</div><div class="i"><span></span>{hCalendar}</div><div class="i"><span></span>{hSettings}</div><div class="i"><span class="ap hl"></span><small class="lbl">{short}</small></div>
            </div>
          </div>
        </div></div>
      </li>
    </ol>

    <section class="card alt">
      <h2>{samH}</h2>
      <p>{samP}</p>
    </section>

    <h2>{faqH}</h2>
    <div class="faq">
      <details class="card"><summary>{q1}</summary><p>{a1}</p></details>
      <details class="card"><summary>{q2}</summary><p>{a2}</p></details>
      <details class="card"><summary>{q3}</summary><p>{a3}</p></details>
      <details class="card"><summary>{q4}</summary><p>{a4}</p></details>
    </div>

    <div class="cta"><a href="./">{cta}</a></div>
"""

K = lambda s: '<b class="k">' + s + '</b>'
L = {}

L["zh-Hans"] = dict(
  title="Android 添加到主屏幕", desc="把汇率计算器添加到 Android 主屏幕,像 App 一样全屏打开。",
  h1="Android 添加到主屏幕", date="适用 Android 手机 / 平板的 Chrome,最后更新:2026-12-06",
  lede="添加后,主屏幕会多一个图标,点一下就直接打开计算器:全屏、没有地址栏,出国换钱时不用再找书签。不用去应用商店下载,几乎不占空间。",
  beforeT="开始前", before=":请用 <b>Chrome</b> 打开这个计算器的网址。如果你是在微信、微博等 App 里点开的链接,请先点右上角的菜单,选「在 Chrome 中打开」(或「在浏览器中打开」)。",
  stepsH="四个步骤", hint='示意图按 Chrome 默认布局绘制,菜单名称会因 Chrome 版本与手机品牌略有不同。iPhone / iPad 请看 <a href="ios.html">iPhone 版教程</a>。',
  s1h="点右上角的「⋮」", s1p="打开计算器后,点地址栏右边的 " + K("「⋮」") + "(竖排三个点)打开菜单。", s1sub="如果你把 Chrome 地址栏移到了屏幕下方,「⋮」会在右下角。",
  app="多币种汇率计算器", r1="美元(USD)", v1="137.80", r2="港币(HKD)", v2="1,073.10", r3="新台币(TWD)", v3="4,350.00",
  s2h="点「添加到主屏幕」", s2p="在菜单中往下找到 " + K("「添加到主屏幕」") + "并点一下。", s2sub="部分版本会直接显示「安装应用」,点它也可以,然后从第 3 步继续。",
  mNewTab="新标签页", mBookmarks="书签", mHistory="历史记录", mShare="分享…", mFind="在网页中查找", mAddHome="添加到主屏幕", mDesktop="桌面版网站", mSettings="设置",
  s3h="选「安装」,再点「安装」", s3p="弹出的窗口中,名称默认是「多币种汇率换算」,可以自己改短一点。请选 " + K("「安装」") + ",这样打开时才会全屏、没有地址栏,确认后点右下角的 " + K("「安装」") + "。",
  s3sub="如果只看到「添加」按钮,直接点它即可;有些手机会再问一次要不要添加到主屏幕,点「添加」或「自动添加」。",
  short="多币种汇率换算", oInstall="安装(全屏 App)", oShortcut="创建快捷方式", bCancel="取消", bInstall="安装",
  s4h="从主屏幕打开", s4p="回到主屏幕,就会看到计算器的图标(有些手机会放在应用列表里,可以长按拖到主屏幕)。之后点它就能直接换算,上次选的货币也会记住。",
  hCamera="相机", hGallery="相册", hMaps="地图", hClock="时钟", hCalendar="日历", hSettings="设置",
  samH="三星浏览器(Samsung Internet)", samP="点屏幕下方的 " + K("「≡」") + "菜单,选「添加页面到」,再选 " + K("「主屏幕」") + ",最后点「添加」。地址栏旁出现「下载」形状的安装图标时,也可以直接点它安装。",
  faqH="常见问题",
  q1="菜单里找不到「添加到主屏幕」?", a1="请确认是用 Chrome 打开,而不是微信、微博等 App 内置的浏览器。也可以先把 Chrome 更新到最新版,再试一次。",
  q2="「安装」和「创建快捷方式」有什么区别?", a2="选「安装」会像普通 App 一样全屏打开,也会出现在应用列表里。选「创建快捷方式」只是主屏幕上的书签,打开后还是在 Chrome 里、有地址栏。建议选「安装」。",
  q3="汇率会自动更新吗?", a3="会。每次打开都会读取最新的台湾银行现钞汇率,页面上方会显示汇率的更新时间。需要联网才能获取汇率。",
  q4="想删除怎么办?", a4="在主屏幕长按计算器图标,选「卸载」或「移除」即可。",
  cta="开始换算",
)

L["en"] = dict(
  title="Add to Home Screen on Android", desc="Add the currency converter to your Android Home screen and open it full screen like an app.",
  h1="Add to Home Screen on Android", date="For Chrome on Android phones / tablets · Last updated: 2026-12-06",
  lede="Once added, a new icon appears on your Home screen. Tap it to open the converter full screen with no address bar, so there's no hunting for bookmarks when you're changing money abroad. No Google Play download, and it takes almost no space.",
  beforeT="Before you start", before=": open the converter's address in <b>Chrome</b>. If you opened the link inside an app such as LINE, Facebook or Threads, first tap the “⋮” menu in the top right corner and choose “Open in Chrome” (or “Open in browser”).",
  stepsH="Four steps", hint='The pictures follow Chrome\'s default layout; menu names may differ slightly by Chrome version and phone brand. On iPhone / iPad? See the <a href="ios.html">iPhone guide</a>.',
  s1h="Tap “⋮” in the top right", s1p="With the converter open, tap " + K("“⋮”") + " (three vertical dots) to the right of the address bar to open the menu.", s1sub="If you moved Chrome's address bar to the bottom, the “⋮” is in the bottom right corner.",
  app="Multi-Currency Converter", r1="Euro (EUR)", v1="902.50", r2="British Pound (GBP)", v2="748.00", r3="Japanese Yen (JPY)", v3="156,630",
  s2h="Tap “Add to Home screen”", s2p="Scroll down the menu and tap " + K("“Add to Home screen”") + ".", s2sub="Some versions show “Install app” instead. Tapping that works too; then continue from step 3.",
  mNewTab="New tab", mBookmarks="Bookmarks", mHistory="History", mShare="Share…", mFind="Find in page", mAddHome="Add to Home screen", mDesktop="Desktop site", mSettings="Settings",
  s3h="Choose “Install”, then tap “Install”", s3p="In the dialog, the name defaults to “Currency Converter”; you can shorten it if you like. Choose " + K("“Install”") + " so it opens full screen without an address bar, then tap " + K("“Install”") + " in the bottom right corner.",
  s3sub="If you only see an “Add” button, just tap it. Some phones ask once more whether to add it to the Home screen; tap “Add” or “Add automatically”.",
  short="Currency Converter", oInstall="Install (full-screen app)", oShortcut="Create shortcut", bCancel="Cancel", bInstall="Install",
  s4h="Open it from the Home screen", s4p="Go back to your Home screen and you'll see the converter's icon (some phones put it in the app drawer; touch and hold to drag it to the Home screen). Tap it any time to convert; it remembers the currencies you picked last time.",
  hCamera="Camera", hGallery="Gallery", hMaps="Maps", hClock="Clock", hCalendar="Calendar", hSettings="Settings",
  samH="Samsung Internet", samP="Tap the " + K("“≡”") + " menu at the bottom of the screen, choose “Add page to”, then " + K("“Home screen”") + ", and tap “Add”. If an install icon shaped like a download arrow appears next to the address bar, you can tap that instead.",
  faqH="FAQ",
  q1="I can't find “Add to Home screen” in the menu?", a1="Make sure you're in Chrome, not the built-in browser of an app like LINE or Facebook. You can also update Chrome to the latest version and try again.",
  q2="What's the difference between “Install” and “Create shortcut”?", a2="“Install” opens full screen like a regular app and also appears in your app list. “Create shortcut” is just a bookmark on your Home screen; it still opens in Chrome with the address bar. We recommend “Install”.",
  q3="Do the rates update automatically?", a3="Yes. Every time you open it, it loads the latest Bank of Taiwan cash rates and shows when they were updated at the top. You need an internet connection to get the rates.",
  q4="How do I remove it?", a4="Touch and hold the converter's icon on the Home screen and choose “Uninstall” or “Remove”.",
  cta="Start converting",
)

L["ja"] = dict(
  title="Android でホーム画面に追加", desc="為替計算機を Android のホーム画面に追加して、アプリのように全画面で開けます。",
  h1="Android でホーム画面に追加", date="Android スマートフォン / タブレットの Chrome 向け・最終更新:2026-12-06",
  lede="追加するとホーム画面にアイコンができ、タップするだけで計算機がすぐ開きます。全画面でアドレスバーもなく、海外で両替するときにブックマークを探す必要もありません。Google Play からのダウンロードは不要で、容量もほとんど使いません。",
  beforeT="はじめに", before=":<b>Chrome</b> で計算機のアドレスを開いてください。LINE、Facebook、Threads などのアプリ内でリンクを開いた場合は、右上の「⋮」メニューから「Chrome で開く」(または「ブラウザで開く」)を選んでください。",
  stepsH="4 つのステップ", hint='図は Chrome の標準レイアウトをもとにしています。メニュー名は Chrome のバージョンや機種によって多少異なります。iPhone / iPad の方は <a href="ios.html">iPhone 版の手順</a>をご覧ください。',
  s1h="右上の「⋮」をタップ", s1p="計算機を開いたら、アドレスバー右側の " + K("「⋮」") + "(縦に 3 つの点)をタップしてメニューを開きます。", s1sub="Chrome のアドレスバーを画面下に移動している場合、「⋮」は右下にあります。",
  app="多通貨為替計算機", r1="米ドル(USD)", v1="5.87", r2="台湾ドル(TWD)", v2="195.90", r3="韓国ウォン(KRW)", v3="7,221",
  s2h="「ホーム画面に追加」をタップ", s2p="メニューを下にスクロールして " + K("「ホーム画面に追加」") + " をタップします。", s2sub="バージョンによっては「アプリをインストール」と表示されます。それをタップしてもかまいません。その後ステップ 3 から続けてください。",
  mNewTab="新しいタブ", mBookmarks="ブックマーク", mHistory="履歴", mShare="共有…", mFind="ページ内検索", mAddHome="ホーム画面に追加", mDesktop="PC 版サイト", mSettings="設定",
  s3h="「インストール」を選び、「インストール」をタップ", s3p="表示されたダイアログでは、名前が「為替計算機」になっています。短く変えてもかまいません。" + K("「インストール」") + " を選ぶと、全画面・アドレスバーなしで開けます。確認したら右下の " + K("「インストール」") + " をタップします。",
  s3sub="「追加」ボタンだけが表示される場合は、そのままタップしてください。機種によってはホーム画面に追加するか再度確認されるので、「追加」または「自動的に追加」をタップします。",
  short="為替計算機", oInstall="インストール(全画面アプリ)", oShortcut="ショートカットを作成", bCancel="キャンセル", bInstall="インストール",
  s4h="ホーム画面から開く", s4p="ホーム画面に戻ると計算機のアイコンがあります(機種によってはアプリ一覧に入るので、長押ししてホーム画面にドラッグしてください)。タップすればすぐ換算でき、前回選んだ通貨も覚えています。",
  hCamera="カメラ", hGallery="ギャラリー", hMaps="マップ", hClock="時計", hCalendar="カレンダー", hSettings="設定",
  samH="Samsung Internet", samP="画面下の " + K("「≡」") + " メニューから「ページを追加」を選び、" + K("「ホーム画面」") + " を選んで「追加」をタップします。アドレスバーの横にダウンロード型のインストールアイコンが出ていれば、それをタップしてもインストールできます。",
  faqH="よくある質問",
  q1="メニューに「ホーム画面に追加」が見つからない?", a1="LINE や Facebook などのアプリ内ブラウザではなく、Chrome で開いているか確認してください。Chrome を最新版に更新してから、もう一度お試しください。",
  q2="「インストール」と「ショートカットを作成」の違いは?", a2="「インストール」は通常のアプリのように全画面で開き、アプリ一覧にも表示されます。「ショートカットを作成」はホーム画面上のブックマークで、開くと Chrome の中でアドレスバー付きで表示されます。「インストール」をおすすめします。",
  q3="為替レートは自動で更新されますか?", a3="はい。開くたびに台湾銀行の最新の現金レートを読み込み、画面上部に更新時刻を表示します。レートの取得にはインターネット接続が必要です。",
  q4="削除するには?", a4="ホーム画面で計算機のアイコンを長押しし、「アンインストール」または「削除」を選びます。",
  cta="換算をはじめる",
)

L["ko"] = dict(
  title="Android 홈 화면에 추가", desc="환율 계산기를 Android 홈 화면에 추가하고 앱처럼 전체 화면으로 열어요.",
  h1="Android 홈 화면에 추가하기", date="Android 휴대폰 / 태블릿의 Chrome용 · 마지막 업데이트: 2026-12-06",
  lede="추가하면 홈 화면에 아이콘이 생기고, 탭 한 번으로 계산기가 바로 열려요. 주소창 없는 전체 화면이라 해외에서 환전할 때 북마크를 찾을 필요가 없어요. Google Play에서 받을 필요도 없고 용량도 거의 차지하지 않아요.",
  beforeT="시작하기 전에", before=": <b>Chrome</b>으로 계산기 주소를 열어 주세요. 카카오톡, Facebook, Threads 같은 앱 안에서 링크를 열었다면, 먼저 오른쪽 위의 ‘⋮’ 메뉴에서 ‘Chrome으로 열기’(또는 ‘브라우저에서 열기’)를 선택하세요.",
  stepsH="네 단계", hint='그림은 Chrome의 기본 레이아웃을 기준으로 그렸으며, 메뉴 이름은 Chrome 버전과 휴대폰 제조사에 따라 조금 다를 수 있어요. iPhone / iPad는 <a href="ios.html">iPhone 가이드</a>를 보세요.',
  s1h="오른쪽 위의 ‘⋮’ 탭하기", s1p="계산기를 연 뒤 주소창 오른쪽의 " + K("‘⋮’") + "(세로 점 세 개)를 탭해 메뉴를 여세요.", s1sub="Chrome 주소창을 화면 아래로 옮겼다면 ‘⋮’는 오른쪽 아래에 있어요.",
  app="다중 통화 환율 계산기", r1="미국 달러(USD)", v1="0.70", r2="일본 엔(JPY)", v2="111", r3="대만 달러(TWD)", v3="23.23",
  s2h="‘홈 화면에 추가’ 탭하기", s2p="메뉴를 아래로 내려 " + K("‘홈 화면에 추가’") + "를 탭하세요.", s2sub="버전에 따라 ‘앱 설치’가 바로 보일 수 있어요. 그걸 탭해도 되고, 그다음 3단계부터 이어서 하세요.",
  mNewTab="새 탭", mBookmarks="북마크", mHistory="방문 기록", mShare="공유…", mFind="페이지에서 찾기", mAddHome="홈 화면에 추가", mDesktop="데스크톱 사이트", mSettings="설정",
  s3h="‘설치’를 고르고 ‘설치’ 탭하기", s3p="나타난 창에서 이름은 기본으로 ‘환율 계산기’예요. 짧게 바꿔도 돼요. " + K("‘설치’") + "를 골라야 주소창 없이 전체 화면으로 열려요. 확인한 뒤 오른쪽 아래의 " + K("‘설치’") + "를 탭하세요.",
  s3sub="‘추가’ 버튼만 보이면 그냥 탭하세요. 일부 휴대폰은 홈 화면에 추가할지 한 번 더 물어보니 ‘추가’ 또는 ‘자동으로 추가’를 탭하세요.",
  short="환율 계산기", oInstall="설치(전체 화면 앱)", oShortcut="바로가기 만들기", bCancel="취소", bInstall="설치",
  s4h="홈 화면에서 열기", s4p="홈 화면으로 돌아가면 계산기 아이콘이 보여요(일부 휴대폰은 앱 목록에 들어가니 길게 눌러 홈 화면으로 끌어다 놓으세요). 탭하면 바로 환산할 수 있고, 지난번에 고른 통화도 기억해요.",
  hCamera="카메라", hGallery="갤러리", hMaps="지도", hClock="시계", hCalendar="캘린더", hSettings="설정",
  samH="삼성 인터넷(Samsung Internet)", samP="화면 아래의 " + K("‘≡’") + " 메뉴에서 ‘현재 페이지 추가’를 선택하고 " + K("‘홈 화면’") + "을 고른 뒤 ‘추가’를 탭하세요. 주소창 옆에 다운로드 모양의 설치 아이콘이 보이면 그걸 탭해서 설치해도 돼요.",
  faqH="자주 묻는 질문",
  q1="메뉴에서 ‘홈 화면에 추가’가 안 보여요?", a1="카카오톡이나 Facebook 같은 앱의 내장 브라우저가 아니라 Chrome으로 열었는지 확인하세요. Chrome을 최신 버전으로 업데이트한 뒤 다시 시도해 보세요.",
  q2="‘설치’와 ‘바로가기 만들기’는 뭐가 달라요?", a2="‘설치’는 일반 앱처럼 전체 화면으로 열리고 앱 목록에도 나타나요. ‘바로가기 만들기’는 홈 화면의 북마크일 뿐이라 열면 Chrome 안에서 주소창과 함께 보여요. ‘설치’를 추천해요.",
  q3="환율이 자동으로 업데이트되나요?", a3="네. 열 때마다 대만은행의 최신 현찰 환율을 불러오고, 화면 위쪽에 업데이트 시간을 보여줘요. 환율을 가져오려면 인터넷 연결이 필요해요.",
  q4="삭제하려면 어떻게 하나요?", a4="홈 화면에서 계산기 아이콘을 길게 누르고 ‘제거’ 또는 ‘삭제’를 선택하세요.",
  cta="환산 시작하기",
)

out = {}
for lang, d in L.items():
    out[lang] = {"and.title": d["title"], "and.desc": d["desc"], "and.main": TPL.format(**d)}
open(__import__("os").path.join(__import__("os").path.dirname(__file__), "..", "..", "i18n", "android.js"), "w", encoding="utf-8").write(
    "// Android 加入主畫面教學(由 scripts/i18n/and_gen.py 產生的內容;繁中寫在 android.html)\nI18N.add(" + json.dumps(out, ensure_ascii=False, indent=1) + ");\n")
print("ok")
