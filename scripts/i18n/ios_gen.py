# 產生 i18n/ios.js:iPhone 教學頁的各語言內容(繁中直接寫在 ios.html)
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
          <div class="app">
            <div class="t">{app}</div>
            <div class="in">1000</div>
            <div class="r"><span>{r1}</span><b>{v1}</b></div>
            <div class="r"><span>{r2}</span><b>{v2}</b></div>
            <div class="r"><span>{r3}</span><b>{v3}</b></div>
          </div>
          <div class="bar"><div class="url">blog.myctw.cc</div><div class="dot hl">⋯</div></div>
        </div></div>
      </li>

      <li class="card step">
        <div>
          <h3>{s2h}</h3>
          <p>{s2p}</p>
        </div>
        <div class="phone" aria-hidden="true"><div class="scr dim">
          <div class="status"><span>9:41</span><span>●●●</span></div>
          <div class="app"><div class="t">{app}</div><div class="in">1000</div></div>
          <div class="sheet">
            <div class="row hl"><span>{mShare}</span><span class="ico">↑</span></div>
            <div class="row"><span>{mBookmark}</span><span class="ico">□</span></div>
            <div class="row"><span>{mReading}</span><span class="ico">∞</span></div>
            <div class="row"><span>{mNewTab}</span><span class="ico">+</span></div>
            <div class="row"><span>{mReload}</span><span class="ico">↻</span></div>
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
          <div class="sheet">
            <div class="share-head"><span class="ap"></span><div><b>{app}</b><div class="addr">blog.myctw.cc</div></div></div>
            <div class="row"><span>{mCopy}</span><span class="ico">⧉</span></div>
            <div class="row"><span>{mReading}</span><span class="ico">∞</span></div>
            <div class="row"><span>{mBookmark}</span><span class="ico">□</span></div>
            <div class="row hl"><span>{mAddHome}</span><span class="ico">+</span></div>
            <div class="row"><span>{mMarkup}</span><span class="ico">✎</span></div>
            <div class="row"><span>{mPrint}</span><span class="ico">⎙</span></div>
          </div>
        </div></div>
      </li>

      <li class="card step">
        <div>
          <h3>{s4h}</h3>
          <p>{s4p}</p>
          <p class="sub">{s4sub}</p>
        </div>
        <div class="phone" aria-hidden="true"><div class="scr">
          <div class="dlg">
            <div class="nav"><span>{dCancel}</span><span>{mAddHome}</span><span class="add hl">{dAdd}</span></div>
            <div class="box"><span class="ap"></span><div><div class="name">{short}</div><div class="addr">blog.myctw.cc/currencypaman</div></div></div>
            <div class="sw"><span>{dWebApp}</span><span class="tog"></span></div>
          </div>
        </div></div>
      </li>

      <li class="card step">
        <div>
          <h3>{s5h}</h3>
          <p>{s5p}</p>
        </div>
        <div class="phone" aria-hidden="true"><div class="scr">
          <div class="home">
            <div class="status" style="padding:0 2px 14px;color:#fff;margin-top:-26px"><span>9:41</span><span>●●●</span></div>
            <div class="grid">
              <div class="i"><span></span>{hCamera}</div><div class="i"><span></span>{hPhotos}</div><div class="i"><span></span>{hMaps}</div><div class="i"><span></span>{hWeather}</div>
              <div class="i"><span></span>{hClock}</div><div class="i"><span></span>{hNotes}</div><div class="i"><span></span>{hSettings}</div><div class="i"><span class="ap hl"></span><small class="lbl">{short}</small></div>
            </div>
          </div>
        </div></div>
      </li>
    </ol>

    <section class="card alt" id="old">
      <h2>{oldH}</h2>
      <p>{oldP}</p>
    </section>

    <h2>{faqH}</h2>
    <div class="faq">
      <details class="card"><summary>{q1}</summary><p>{a1}</p></details>
      <details class="card"><summary>{q2}</summary><p>{a2}</p></details>
      <details class="card"><summary>{q3}</summary><p>{a3}</p></details>
      <details class="card"><summary>{q4}</summary><p>{a4}</p></details>
      <details class="card"><summary>{q5}</summary><p>{a5}</p></details>
    </div>

    <div class="cta"><a href="./">{cta}</a></div>
"""

K = lambda s: '<b class="k">' + s + '</b>'

L = {}

L["zh-Hans"] = dict(
  title="添加到主屏幕教程(iPhone / iPad)", desc="把汇率计算器添加到 iPhone / iPad 主屏幕,像 App 一样全屏打开。",
  h1="把汇率计算器添加到主屏幕", date="适用 iPhone / iPad,最后更新:2026-12-01",
  lede="添加后,主屏幕会多一个图标,点一下就直接打开计算器:全屏、没有地址栏,出国换钱时不用再找书签。不用去 App Store 下载,几乎不占空间。",
  beforeT="开始前", before=":请用 iPhone / iPad 自带的 <b>Safari</b> 打开这个计算器的网址。如果你是在微信、微博等 App 里点开的链接,请先点右上角的菜单,选「在 Safari 中打开」(或「在浏览器中打开」)。",
  stepsH="五个步骤", hint='Android 手机请看 <a href="android.html">Android 版教程</a>。示意图按 iOS 26 之后的 Safari 默认布局绘制,实际画面会因系统版本与设置略有不同。',
  s1h="点地址栏旁的「⋯」", s1p="打开计算器后,点屏幕下方地址栏右边的 " + K("「⋯」") + "(三个点)。",
  s1sub='屏幕下方是一整排工具栏,中间有「方框加向上箭头」的分享按钮?请看下方的<a href="#old">旧版 iOS</a>,直接从第 3 步继续。',
  app="多币种汇率计算器", r1="美元(USD)", v1="137.80", r2="港币(HKD)", v2="1,073.10", r3="新台币(TWD)", v3="4,350.00",
  s2h="点「分享」", s2p="在弹出的菜单中点 " + K("「分享」") + "。",
  mShare="分享", mBookmark="添加书签", mReading="添加到阅读列表", mNewTab="新建标签页", mReload="重新载入",
  s3h="滚动列表,点「添加到主屏幕」", s3p="分享菜单打开后,把下方列表往下滚,找到 " + K("「添加到主屏幕」") + "(图标是方框里一个加号)。",
  s3sub="找不到?滑到列表最底部点「编辑操作⋯」,把「添加到主屏幕」加进来。",
  mCopy="拷贝", mAddHome="添加到主屏幕", mMarkup="标记", mPrint="打印",
  s4h="保持开关打开,点「添加」", s4p="名称默认是「多币种汇率换算」,也可以自己改短一点,主屏幕上才不会被截断。下方的 " + K("「作为网页 App 打开」") + "请保持打开,这样打开时才会全屏、没有地址栏。确认后点右上角的 " + K("「添加」") + "。",
  s4sub="旧版 iOS 没有这个开关,直接点右上角的「添加」即可。",
  dCancel="取消", dAdd="添加", short="多币种汇率换算", dWebApp="作为网页 App 打开",
  s5h="从主屏幕打开", s5p="回到主屏幕,就会看到计算器的图标。之后点它就能直接换算,上次选的货币也会记住。",
  hCamera="相机", hPhotos="照片", hMaps="地图", hWeather="天气", hClock="时钟", hNotes="备忘录", hSettings="设置",
  oldH="旧版 iOS,或标签栏在底部 / 顶部", oldP="如果 Safari 下方是一整排工具栏(iOS 18 以前,或在「设置 › App › Safari」把标签栏改成「底部」或「顶部」),不用点「⋯」:直接点工具栏中间的分享按钮(方框加向上箭头),再从第 3 步继续。iPad 的分享按钮在屏幕右上角。",
  faqH="常见问题",
  q1="从主屏幕打开后,货币设置不见了?", a1="是的。从主屏幕打开的计算器和 Safari 的数据是分开保存的,第一次打开会回到默认的美元、港币、新台币。重新勾选一次之后就会记住。",
  q2="汇率会自动更新吗?", a2="会。每次打开都会读取最新的台湾银行现钞汇率,页面上方会显示汇率的更新时间。需要联网才能获取汇率。",
  q3="可以用 Chrome 或其他浏览器吗?", a3="较新的 iOS 在 Chrome 等浏览器也能从「分享」添加到主屏幕,但菜单位置各不相同。用 Safari 最稳定,建议按这页的步骤操作。",
  q4="想删除怎么办?", a4="在主屏幕长按计算器图标,选「移除 App」,再选「从主屏幕移除」或「删除」即可。",
  q5="Android 手机呢?", a5='请看 <a href="android.html">Android 版添加到主屏幕教程</a>:用 Chrome 打开计算器网址,点右上角的「⋮」菜单,选「添加到主屏幕」。',
  cta="开始换算",
)

L["en"] = dict(
  title="Add to Home Screen (iPhone / iPad)", desc="Add the currency converter to your iPhone or iPad Home Screen and open it full screen like an app.",
  h1="Add the converter to your Home Screen", date="For iPhone / iPad · Last updated: 2026-12-01",
  lede="Once added, a new icon appears on your Home Screen. Tap it to open the converter full screen with no address bar, so there's no hunting for bookmarks when you're changing money abroad. No App Store download, and it takes almost no space.",
  beforeT="Before you start", before=": open the converter's address in <b>Safari</b>, the browser built into your iPhone / iPad. If you opened the link inside an app such as LINE, Facebook or Threads, first tap the menu in the top or bottom right corner and choose “Open in Safari” (or “Open in browser”).",
  stepsH="Five steps", hint='On Android? See the <a href="android.html">Android guide</a>. The pictures follow Safari\'s default layout on iOS 26 and later; your screen may look slightly different depending on your iOS version and settings.',
  s1h="Tap “⋯” next to the address bar", s1p="With the converter open, tap " + K("“⋯”") + " (three dots) to the right of the address bar at the bottom of the screen.",
  s1sub='Do you see a full toolbar at the bottom with a Share button (a square with an up arrow) in the middle? See <a href="#old">Older iOS</a> below and continue from step 3.',
  app="Multi-Currency Converter", r1="Euro (EUR)", v1="902.50", r2="British Pound (GBP)", v2="748.00", r3="Japanese Yen (JPY)", v3="156,630",
  s2h="Tap “Share”", s2p="In the menu that appears, tap " + K("“Share”") + ".",
  mShare="Share", mBookmark="Add Bookmark", mReading="Add to Reading List", mNewTab="New Tab", mReload="Reload",
  s3h="Scroll and tap “Add to Home Screen”", s3p="With the share sheet open, scroll the list down and find " + K("“Add to Home Screen”") + " (a square with a plus sign).",
  s3sub="Can't find it? Scroll to the very bottom, tap “Edit Actions…” and add “Add to Home Screen”.",
  mCopy="Copy", mAddHome="Add to Home Screen", mMarkup="Markup", mPrint="Print",
  s4h="Keep the switch on, then tap “Add”", s4p="The name defaults to “Currency Converter”. You can shorten it so it isn't cut off on the Home Screen. Keep " + K("“Open as Web App”") + " turned on so the converter opens full screen without an address bar, then tap " + K("“Add”") + " in the top right corner.",
  s4sub="Older iOS versions don't have this switch; just tap “Add” in the top right corner.",
  dCancel="Cancel", dAdd="Add", short="Currency Converter", dWebApp="Open as Web App",
  s5h="Open it from the Home Screen", s5p="Go back to your Home Screen and you'll see the converter's icon. Tap it any time to convert; it remembers the currencies you picked last time.",
  hCamera="Camera", hPhotos="Photos", hMaps="Maps", hWeather="Weather", hClock="Clock", hNotes="Notes", hSettings="Settings",
  oldH="Older iOS, or the tab bar at the bottom / top", oldP="If Safari shows a full toolbar at the bottom (before iOS 18, or if you set the tab layout to “Bottom” or “Top” in Settings › Apps › Safari), skip the “⋯”: tap the Share button in the middle of the toolbar (a square with an up arrow) and continue from step 3. On iPad, the Share button is in the top right corner.",
  faqH="FAQ",
  q1="My currency choices are gone after opening it from the Home Screen?", a1="That's expected. The Home Screen app keeps its data separately from Safari, so the first time it opens with the defaults (Euro, British Pound, Japanese Yen). Pick your currencies once and it will remember them.",
  q2="Do the rates update automatically?", a2="Yes. Every time you open it, it loads the latest Bank of Taiwan cash rates and shows when they were updated at the top. You need an internet connection to get the rates.",
  q3="Can I use Chrome or another browser?", a3="On recent iOS versions, Chrome and other browsers can also add to the Home Screen from “Share”, but the menus differ. Safari is the most reliable, so we recommend following the steps on this page.",
  q4="How do I remove it?", a4="Touch and hold the converter's icon on the Home Screen, choose “Remove App”, then “Remove from Home Screen” or “Delete App”.",
  q5="What about Android?", a5='See the <a href="android.html">Android guide</a>: open the converter in Chrome, tap the “⋮” menu in the top right corner and choose “Add to Home screen”.',
  cta="Start converting",
)

L["ja"] = dict(
  title="ホーム画面に追加(iPhone / iPad)", desc="為替計算機を iPhone / iPad のホーム画面に追加して、アプリのように全画面で開けます。",
  h1="為替計算機をホーム画面に追加", date="iPhone / iPad 向け・最終更新:2026-12-01",
  lede="追加するとホーム画面にアイコンができ、タップするだけで計算機がすぐ開きます。全画面でアドレスバーもなく、海外で両替するときにブックマークを探す必要もありません。App Store からのダウンロードは不要で、容量もほとんど使いません。",
  beforeT="はじめに", before=":iPhone / iPad に標準搭載の <b>Safari</b> で計算機のアドレスを開いてください。LINE、Facebook、Threads などのアプリ内でリンクを開いた場合は、右上または右下のメニューから「Safari で開く」(または「ブラウザで開く」)を選んでください。",
  stepsH="5 つのステップ", hint='Android の方は <a href="android.html">Android 版の手順</a>をご覧ください。図は iOS 26 以降の Safari の標準レイアウトをもとにしています。実際の画面は iOS のバージョンや設定によって多少異なります。',
  s1h="アドレスバー横の「⋯」をタップ", s1p="計算機を開いたら、画面下のアドレスバー右側にある " + K("「⋯」") + "(3 つの点)をタップします。",
  s1sub='画面下にツールバーが並んでいて、中央に「四角と上向き矢印」の共有ボタンがありますか? 下の<a href="#old">古い iOS</a>を見て、ステップ 3 から続けてください。',
  app="多通貨為替計算機", r1="米ドル(USD)", v1="5.87", r2="台湾ドル(TWD)", v2="195.90", r3="韓国ウォン(KRW)", v3="7,221",
  s2h="「共有」をタップ", s2p="表示されたメニューで " + K("「共有」") + " をタップします。",
  mShare="共有", mBookmark="ブックマークを追加", mReading="リーディングリストに追加", mNewTab="新規タブ", mReload="再読み込み",
  s3h="リストをスクロールして「ホーム画面に追加」をタップ", s3p="共有シートが開いたら、下のリストをスクロールして " + K("「ホーム画面に追加」") + "(四角の中にプラスのアイコン)を探します。",
  s3sub="見つからない場合は、リストのいちばん下の「アクションを編集…」から「ホーム画面に追加」を追加してください。",
  mCopy="コピー", mAddHome="ホーム画面に追加", mMarkup="マークアップ", mPrint="プリント",
  s4h="スイッチはオンのまま「追加」をタップ", s4p="名前は「為替計算機」になっています。ホーム画面で途切れないよう、短く変えてもかまいません。下の " + K("「Webアプリとして開く」") + " はオンのままにしてください。全画面・アドレスバーなしで開けます。確認したら右上の " + K("「追加」") + " をタップします。",
  s4sub="古い iOS にはこのスイッチがありません。右上の「追加」をそのままタップしてください。",
  dCancel="キャンセル", dAdd="追加", short="為替計算機", dWebApp="Webアプリとして開く",
  s5h="ホーム画面から開く", s5p="ホーム画面に戻ると計算機のアイコンがあります。タップすればすぐ換算でき、前回選んだ通貨も覚えています。",
  hCamera="カメラ", hPhotos="写真", hMaps="マップ", hWeather="天気", hClock="時計", hNotes="メモ", hSettings="設定",
  oldH="古い iOS、またはタブバーが下部 / 上部の場合", oldP="Safari の画面下にツールバーが並んでいる場合(iOS 18 より前、または「設定 › アプリ › Safari」でタブを「下部」や「上部」にしている場合)は「⋯」は不要です。ツールバー中央の共有ボタン(四角と上向き矢印)をタップして、ステップ 3 から続けてください。iPad の共有ボタンは画面右上にあります。",
  faqH="よくある質問",
  q1="ホーム画面から開いたら、通貨の設定が消えた?", a1="はい。ホーム画面から開く計算機は Safari とは別にデータを保存するため、初回は初期設定(米ドル、台湾ドル、韓国ウォン)に戻ります。一度選び直せば、次からは覚えています。",
  q2="為替レートは自動で更新されますか?", a2="はい。開くたびに台湾銀行の最新の現金レートを読み込み、画面上部に更新時刻を表示します。レートの取得にはインターネット接続が必要です。",
  q3="Chrome など他のブラウザでも使えますか?", a3="最近の iOS では Chrome などでも「共有」からホーム画面に追加できますが、メニューの位置はブラウザごとに異なります。Safari がいちばん確実なので、このページの手順をおすすめします。",
  q4="削除するには?", a4="ホーム画面で計算機のアイコンを長押しし、「Appを削除」を選んでから「ホーム画面から取り除く」または「削除」を選びます。",
  q5="Android の場合は?", a5='<a href="android.html">Android 版の手順</a>をご覧ください。Chrome で計算機を開き、右上の「⋮」メニューから「ホーム画面に追加」を選びます。',
  cta="換算をはじめる",
)

L["ko"] = dict(
  title="홈 화면에 추가 (iPhone / iPad)", desc="환율 계산기를 iPhone / iPad 홈 화면에 추가하고 앱처럼 전체 화면으로 열어요.",
  h1="환율 계산기를 홈 화면에 추가하기", date="iPhone / iPad용 · 마지막 업데이트: 2026-12-01",
  lede="추가하면 홈 화면에 아이콘이 생기고, 탭 한 번으로 계산기가 바로 열려요. 주소창 없는 전체 화면이라 해외에서 환전할 때 북마크를 찾을 필요가 없어요. App Store에서 받을 필요도 없고 용량도 거의 차지하지 않아요.",
  beforeT="시작하기 전에", before=": iPhone / iPad에 기본으로 있는 <b>Safari</b>로 계산기 주소를 열어 주세요. 카카오톡, Facebook, Threads 같은 앱 안에서 링크를 열었다면, 먼저 오른쪽 위나 오른쪽 아래의 메뉴에서 ‘Safari로 열기’(또는 ‘브라우저에서 열기’)를 선택하세요.",
  stepsH="다섯 단계", hint='Android 휴대폰은 <a href="android.html">Android 가이드</a>를 보세요. 그림은 iOS 26 이후 Safari의 기본 레이아웃을 기준으로 그렸으며, 실제 화면은 iOS 버전과 설정에 따라 조금 다를 수 있어요.',
  s1h="주소창 옆의 ‘⋯’ 탭하기", s1p="계산기를 연 뒤 화면 아래 주소창 오른쪽의 " + K("‘⋯’") + "(점 세 개)를 탭하세요.",
  s1sub='화면 아래에 도구 막대가 있고 가운데에 ‘네모와 위쪽 화살표’ 모양의 공유 버튼이 있나요? 아래 <a href="#old">이전 iOS</a>를 보고 3단계부터 이어서 하세요.',
  app="다중 통화 환율 계산기", r1="미국 달러(USD)", v1="0.70", r2="일본 엔(JPY)", v2="111", r3="대만 달러(TWD)", v3="23.23",
  s2h="‘공유’ 탭하기", s2p="나타난 메뉴에서 " + K("‘공유’") + "를 탭하세요.",
  mShare="공유", mBookmark="책갈피 추가", mReading="읽기 목록에 추가", mNewTab="새로운 탭", mReload="새로 고침",
  s3h="목록을 스크롤해 ‘홈 화면에 추가’ 탭하기", s3p="공유 시트가 열리면 아래 목록을 스크롤해서 " + K("‘홈 화면에 추가’") + "(네모 안에 더하기 아이콘)를 찾으세요.",
  s3sub="보이지 않나요? 목록 맨 아래의 ‘동작 편집…’에서 ‘홈 화면에 추가’를 추가하세요.",
  mCopy="복사", mAddHome="홈 화면에 추가", mMarkup="마크업", mPrint="프린트",
  s4h="스위치는 켠 채로 ‘추가’ 탭하기", s4p="이름은 기본으로 ‘환율 계산기’예요. 홈 화면에서 잘리지 않게 짧게 바꿔도 돼요. 아래의 " + K("‘웹 앱으로 열기’") + "는 켜 두세요. 그래야 주소창 없이 전체 화면으로 열려요. 확인한 뒤 오른쪽 위의 " + K("‘추가’") + "를 탭하세요.",
  s4sub="이전 iOS에는 이 스위치가 없어요. 오른쪽 위의 ‘추가’를 바로 탭하면 돼요.",
  dCancel="취소", dAdd="추가", short="환율 계산기", dWebApp="웹 앱으로 열기",
  s5h="홈 화면에서 열기", s5p="홈 화면으로 돌아가면 계산기 아이콘이 보여요. 탭하면 바로 환산할 수 있고, 지난번에 고른 통화도 기억해요.",
  hCamera="카메라", hPhotos="사진", hMaps="지도", hWeather="날씨", hClock="시계", hNotes="메모", hSettings="설정",
  oldH="이전 iOS, 또는 탭 막대가 아래 / 위에 있을 때", oldP="Safari 화면 아래에 도구 막대가 있다면(iOS 18 이전이거나 ‘설정 › 앱 › Safari’에서 탭을 ‘아래’ 또는 ‘위’로 바꾼 경우) ‘⋯’를 누를 필요 없이 도구 막대 가운데의 공유 버튼(네모와 위쪽 화살표)을 탭한 뒤 3단계부터 이어서 하세요. iPad는 공유 버튼이 화면 오른쪽 위에 있어요.",
  faqH="자주 묻는 질문",
  q1="홈 화면에서 열었더니 통화 설정이 사라졌어요?", a1="네, 정상이에요. 홈 화면에서 여는 계산기는 Safari와 데이터를 따로 저장하기 때문에 처음에는 기본값(미국 달러, 일본 엔, 대만 달러)으로 열려요. 한 번 다시 고르면 그다음부터는 기억해요.",
  q2="환율이 자동으로 업데이트되나요?", a2="네. 열 때마다 대만은행의 최신 현찰 환율을 불러오고, 화면 위쪽에 업데이트 시간을 보여줘요. 환율을 가져오려면 인터넷 연결이 필요해요.",
  q3="Chrome이나 다른 브라우저도 되나요?", a3="최신 iOS에서는 Chrome 등에서도 ‘공유’를 통해 홈 화면에 추가할 수 있지만, 메뉴 위치가 브라우저마다 달라요. Safari가 가장 안정적이니 이 페이지의 순서대로 해 보세요.",
  q4="삭제하려면 어떻게 하나요?", a4="홈 화면에서 계산기 아이콘을 길게 누르고 ‘앱 제거’를 선택한 뒤 ‘홈 화면에서 제거’ 또는 ‘앱 삭제’를 선택하세요.",
  q5="Android 휴대폰은요?", a5='<a href="android.html">Android 가이드</a>를 보세요. Chrome으로 계산기를 열고 오른쪽 위의 ‘⋮’ 메뉴에서 ‘홈 화면에 추가’를 선택하면 돼요.',
  cta="환산 시작하기",
)

out = {}
for lang, d in L.items():
    out[lang] = {"ios.title": d["title"], "ios.desc": d["desc"], "ios.main": TPL.format(**d)}
open(__import__("os").path.join(__import__("os").path.dirname(__file__), "..", "..", "i18n", "ios.js"), "w", encoding="utf-8").write(
    "// iPhone 加入主畫面教學(由 scripts/i18n/ios_gen.py 產生的內容;繁中寫在 ios.html)\nI18N.add(" + json.dumps(out, ensure_ascii=False, indent=1) + ");\n")
print("ok")
