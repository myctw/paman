// AI SEO 的內容來源:每一頁的功能說明與常見問題(五種語言)。
// 改完這裡執行 `npm run seo`,會一起更新各頁的 <head>、結構化資料、頁面下方的說明、i18n/about-*.js、llms.txt、llms-full.txt、sitemap.xml。
// 內容要和實際功能一致;頁面上看得到的文字才放進結構化資料。
export const SITE = "https://tools.myctw.cc/";
export const UPDATED = "2026-12-23";   // 說明內容最後更新日(sitemap 的 lastmod)

export const PAGES = [
{
  file: "index.html", id: "index", type: "WebApplication", cat: "FinanceApplication", icon: "icons/icon-512.png",
  name: "多幣別匯率計算機", en: "Multi-Currency Converter",
  title: "多幣別匯率計算機|一次換算多種外幣,用臺灣銀行現金匯率",
  desc: "免費匯率換算工具:輸入一個幣別的金額,同時換算成美金、日圓、人民幣、歐元、韓元等 18 種幣別。採用臺灣銀行牌告現金匯率,每天更新,金額欄可以直接輸入算式。",
  about: {
    "zh-Hant": {
      h: "關於多幣別匯率計算機",
      p: "輸入一個幣別的金額,就能同時看到換算成多種幣別的結果,適合出國換錢、海外購物和比較各國價格。免費使用,不用註冊也不用安裝。",
      f: ["一次換算多種幣別,可自由勾選要顯示哪些", "支援 18 種幣別:新臺幣、美金、港幣、英鎊、澳幣、加拿大幣、新加坡幣、瑞士法郎、日圓、紐西蘭幣、泰幣、菲律賓比索、印尼盾、歐元、韓元、越南盾、馬來幣、人民幣", "金額可以輸入算式,例如 500*3 或 1200+350", "記住上次選的幣別,也可以用「分享連結」把目前的換算傳給別人"],
      q: [["用的是哪一種匯率?", "臺灣銀行牌告的現金匯率。外幣換新臺幣用「現金買入」,新臺幣換外幣用「現金賣出」;兩種外幣互換時,先換成新臺幣再換成目標幣別。"],
          ["匯率多久更新一次?", "系統每天檢查一次臺灣銀行牌告匯率,有變動就更新,所以可能和銀行當下的牌告不同。頁面上方會顯示這份匯率的更新時間。"],
          ["換算結果和銀行實際換到的一樣嗎?", "不一定。結果僅供參考,未含手續費,實際金額以銀行交易當下的牌告為準。"]]
    },
    "zh-Hans": {
      h: "关于多币种汇率计算器",
      p: "输入一种货币的金额,就能同时看到换算成多种货币的结果,适合出国换钱、海外购物和比较各国价格。免费使用,不用注册也不用安装。",
      f: ["一次换算多种货币,可自由勾选要显示哪些", "支持 18 种货币:新台币、美元、港币、英镑、澳元、加元、新加坡元、瑞士法郎、日元、新西兰元、泰铢、菲律宾比索、印尼盾、欧元、韩元、越南盾、马来西亚林吉特、人民币", "金额可以输入算式,例如 500*3 或 1200+350", "记住上次选的货币,也可以用「分享链接」把当前的换算发给别人"],
      q: [["用的是哪一种汇率?", "台湾银行牌告的现金汇率。外币换新台币用「现金买入」,新台币换外币用「现金卖出」;两种外币互换时,先换成新台币再换成目标货币。"],
          ["汇率多久更新一次?", "系统每天检查一次台湾银行牌告汇率,有变动就更新,所以可能和银行当时的牌告不同。页面上方会显示这份汇率的更新时间。"],
          ["换算结果和银行实际换到的一样吗?", "不一定。结果仅供参考,未含手续费,实际金额以银行交易当时的牌告为准。"]]
    },
    en: {
      h: "About the Multi-Currency Converter",
      p: "Type an amount in one currency and see it in several currencies at the same time. Handy for travel money, overseas shopping and comparing prices between countries. Free, with no sign-up and nothing to install.",
      f: ["Convert into several currencies at once and choose which ones to show", "18 currencies: TWD, USD, HKD, GBP, AUD, CAD, SGD, CHF, JPY, NZD, THB, PHP, IDR, EUR, KRW, VND, MYR and CNY", "The amount box accepts simple math, such as 500*3 or 1200+350", "Remembers your last currencies, and a share link sends the current conversion to someone else"],
      q: [["Which exchange rates are used?", "The cash rates posted by Bank of Taiwan. Foreign currency to TWD uses the cash buying rate, and TWD to foreign currency uses the cash selling rate. Converting between two foreign currencies goes through TWD."],
          ["How often are the rates updated?", "The site checks Bank of Taiwan's posted rates once a day and updates when they change, so they may differ from the bank's current rates. The time of the current rates is shown at the top of the page."],
          ["Will I get exactly this amount at the bank?", "Not necessarily. Results are for reference and exclude fees. The bank's posted rate at the time of your transaction applies."]]
    },
    ja: {
      h: "多通貨為替計算機について",
      p: "ひとつの通貨の金額を入力すると、複数の通貨への換算結果をまとめて表示します。海外旅行の両替、海外通販、各国の価格比較に便利です。無料で、登録もインストールも不要です。",
      f: ["複数の通貨に一度に換算。表示する通貨は自由に選べます", "18 通貨に対応:台湾ドル、米ドル、香港ドル、英ポンド、豪ドル、カナダドル、シンガポールドル、スイスフラン、日本円、NZドル、タイバーツ、フィリピンペソ、インドネシアルピア、ユーロ、韓国ウォン、ベトナムドン、マレーシアリンギット、人民元", "金額欄には 500*3 や 1200+350 のような計算式も入力できます", "前回選んだ通貨を記憶。共有リンクで今の換算結果を送れます"],
      q: [["どの為替レートを使っていますか?", "台湾銀行が公表する現金レートです。外貨から台湾ドルへは現金買取レート、台湾ドルから外貨へは現金売渡レートを使います。外貨同士は台湾ドルを経由して換算します。"],
          ["レートはどのくらいの頻度で更新されますか?", "1 日 1 回、台湾銀行の公表レートを確認し、変更があれば更新します。そのため、銀行の最新レートと異なる場合があります。ページ上部にレートの更新時刻を表示しています。"],
          ["銀行で実際に両替できる金額と同じですか?", "同じとは限りません。結果は参考値で、手数料は含みません。実際の金額は取引時点の銀行の公表レートによります。"]]
    },
    ko: {
      h: "다중 통화 환율 계산기 소개",
      p: "한 통화의 금액을 입력하면 여러 통화로 환산한 결과를 한 번에 볼 수 있습니다. 여행 환전, 해외 쇼핑, 나라별 가격 비교에 편리합니다. 무료이며 가입이나 설치가 필요 없습니다.",
      f: ["여러 통화로 한 번에 환산하고, 표시할 통화를 자유롭게 선택", "18개 통화 지원: 대만 달러, 미국 달러, 홍콩 달러, 영국 파운드, 호주 달러, 캐나다 달러, 싱가포르 달러, 스위스 프랑, 일본 엔, 뉴질랜드 달러, 태국 밧, 필리핀 페소, 인도네시아 루피아, 유로, 한국 원, 베트남 동, 말레이시아 링깃, 중국 위안", "금액 칸에 500*3, 1200+350 같은 계산식도 입력 가능", "마지막에 고른 통화를 기억하고, 공유 링크로 현재 환산 결과를 보낼 수 있음"],
      q: [["어떤 환율을 사용하나요?", "대만은행이 고시하는 현금 환율입니다. 외화를 대만 달러로 바꿀 때는 현금 매입률, 대만 달러를 외화로 바꿀 때는 현금 매도율을 씁니다. 외화끼리는 대만 달러를 거쳐 환산합니다."],
          ["환율은 얼마나 자주 업데이트되나요?", "하루에 한 번 대만은행 고시 환율을 확인하고, 바뀌면 업데이트합니다. 그래서 은행의 현재 고시 환율과 다를 수 있습니다. 페이지 위쪽에 환율 업데이트 시간이 표시됩니다."],
          ["은행에서 실제로 받는 금액과 같나요?", "꼭 같지는 않습니다. 결과는 참고용이며 수수료는 포함되지 않습니다. 실제 금액은 거래 시점의 은행 고시 환율을 따릅니다."]]
    }
  }
},
{
  file: "split.html", id: "split", type: "WebApplication", cat: "FinanceApplication", icon: "icons/icon-512.png",
  name: "分帳達人", en: "Bill Splitter",
  title: "分帳達人|旅遊聚餐線上分帳,自動算出誰該付給誰",
  desc: "免費線上分帳工具:建立計畫、用邀請碼找朋友加入,一起記下誰先墊了多少錢,自動算出誰該付給誰。最多 8 人,不用安裝 App,適合旅遊、聚餐和室友分攤。",
  about: {
    "zh-Hant": {
      h: "關於分帳達人",
      p: "旅遊、聚餐或室友一起花錢時,大家各自記下先墊的錢,分帳達人會算好每個人該付或該收多少,最後列出誰該付給誰。免費使用,用瀏覽器就能開。",
      f: ["用 6 碼邀請碼或連結找朋友加入,每個人用自己的手機記帳", "每筆記下項目、金額、誰先墊的、誰要分攤,由勾選的人平均分", "自動結算,列出誰該付給誰、付多少", "建立者可以開啟「公開瀏覽」,讓沒加入的人也能看,但不能修改"],
      q: [["一個分帳計畫最多幾個人?可以用多久?", "最多 8 人。計畫建立後 4 天內可以記帳,之後只能查看,再過 30 天會自動刪除。"],
          ["需要註冊帳號嗎?", "不用,打開就能建立計畫,最多同時擁有 5 個自己建立的計畫。綁定 Google 帳號後可以提高到 25 個,換手機也找得回來。"],
          ["換手機或清除瀏覽器資料後,怎麼回到原本的計畫?", "綁定過 Google 的話,用同一個帳號登入就會回來。沒綁定的話,用邀請碼進入計畫,選「我之前加入過」,再輸入當初設定的 4 位數 PIN。"]]
    },
    "zh-Hans": {
      h: "关于分账达人",
      p: "旅游、聚餐或室友一起花钱时,大家各自记下先垫的钱,分账达人会算好每个人该付或该收多少,最后列出谁该付给谁。免费使用,用浏览器就能打开。",
      f: ["用 6 位邀请码或链接邀请朋友加入,每个人用自己的手机记账", "每笔记下项目、金额、谁先垫的、谁要分摊,由勾选的人平均分", "自动结算,列出谁该付给谁、付多少", "创建者可以开启公开浏览,让没加入的人也能看,但不能修改"],
      q: [["一个分账计划最多几个人?可以用多久?", "最多 8 人。计划创建后 4 天内可以记账,之后只能查看,再过 30 天会自动删除。"],
          ["需要注册账号吗?", "不用,打开就能创建计划,最多同时拥有 5 个自己创建的计划。绑定 Google 账号后可以提高到 25 个,换手机也找得回来。"],
          ["换手机或清除浏览器数据后,怎么回到原来的计划?", "绑定过 Google 的话,用同一个账号登录就会回来。没绑定的话,用邀请码进入计划,选择之前加入过的身份,再输入当初设置的 4 位数 PIN。"]]
    },
    en: {
      h: "About Bill Splitter",
      p: "On a trip, at dinner or between roommates, everyone records what they paid up front. Bill Splitter works out each person's balance and lists who should pay whom. It is free and runs in the browser.",
      f: ["Invite friends with a 6-character code or a link, and everyone adds expenses from their own phone", "Each expense records the item, the amount, who paid and who shares it, split evenly between the people you tick", "Settles up automatically and shows who pays whom and how much", "The creator can turn on public viewing so people who have not joined can look but not edit"],
      q: [["How many people can join, and how long does a plan last?", "Up to 8 people. Expenses can be added for 4 days after the plan is created. After that it is view-only, and it is deleted automatically 30 days later."],
          ["Do I need an account?", "No. You can create a plan right away and own up to 5 plans at a time. Linking a Google account raises that to 25 and lets you get your plans back on a new phone."],
          ["How do I get back to my plan after changing phones or clearing browser data?", "If you linked Google, sign in with the same account. If not, open the plan with its invite code, say that you joined before, and enter the 4-digit PIN you set."]]
    },
    ja: {
      h: "割り勘名人について",
      p: "旅行や食事会、ルームシェアで、それぞれが立て替えた金額を記録すると、一人ひとりの過不足を計算し、誰が誰にいくら払えばよいかを一覧にします。無料で、ブラウザだけで使えます。",
      f: ["6 文字の招待コードかリンクで友だちを招待。各自のスマホから記録できます", "項目、金額、立て替えた人、分担する人を記録し、選んだ人で均等に割ります", "自動で精算し、誰が誰にいくら払うかを表示します", "作成者が公開表示をオンにすると、参加していない人も閲覧だけできます"],
      q: [["何人まで参加できますか?期間はどのくらいですか?", "最大 8 人です。プラン作成から 4 日間は記録でき、その後は閲覧のみになり、さらに 30 日後に自動で削除されます。"],
          ["アカウント登録は必要ですか?", "不要です。すぐにプランを作れ、同時に 5 個まで持てます。Google アカウントを連携すると 25 個に増え、機種変更しても元に戻せます。"],
          ["機種変更やブラウザのデータ削除のあと、元のプランに戻るには?", "Google を連携していれば、同じアカウントでログインすると戻ります。連携していない場合は、招待コードでプランを開き、以前参加したことを選んで、設定した 4 桁の PIN を入力します。"]]
    },
    ko: {
      h: "더치페이 달인 소개",
      p: "여행, 식사, 룸메이트 생활에서 각자 먼저 낸 돈을 기록하면 사람마다 내거나 받을 금액을 계산해, 누가 누구에게 얼마를 보내야 하는지 알려 줍니다. 무료이며 브라우저에서 바로 쓸 수 있습니다.",
      f: ["6자리 초대 코드나 링크로 친구를 초대하고, 각자 휴대폰으로 기록", "항목, 금액, 먼저 낸 사람, 나눌 사람을 기록하고 선택한 사람끼리 똑같이 분담", "자동으로 정산해 누가 누구에게 얼마를 보낼지 표시", "만든 사람이 공개 보기를 켜면 참여하지 않은 사람도 볼 수만 있음"],
      q: [["몇 명까지, 얼마 동안 쓸 수 있나요?", "최대 8명입니다. 계획을 만든 뒤 4일 동안 기록할 수 있고, 그 뒤에는 보기만 가능하며 30일이 더 지나면 자동으로 삭제됩니다."],
          ["계정이 필요한가요?", "아니요. 바로 계획을 만들 수 있고 동시에 5개까지 가질 수 있습니다. Google 계정을 연결하면 25개로 늘어나고 휴대폰을 바꿔도 되찾을 수 있습니다."],
          ["휴대폰을 바꾸거나 브라우저 데이터를 지운 뒤 원래 계획으로 돌아가려면?", "Google을 연결했다면 같은 계정으로 로그인하면 됩니다. 연결하지 않았다면 초대 코드로 계획을 열고 이전에 참여했음을 선택한 뒤, 설정해 둔 4자리 PIN을 입력하세요."]]
    }
  }
},
{
  file: "unitprice.html", id: "unitprice", type: "WebApplication", cat: "ShoppingApplication", icon: "icons/icon-512.png",
  name: "比價單價王", en: "Unit Price Checker",
  title: "比價單價王|單價計算機,算出哪種包裝最划算",
  desc: "免費單價計算機:輸入每種包裝的價格、數量和容量,換算成相同單位(每 100 公克、每 100 毫升、每 100 抽等),馬上看出哪一種最便宜。可以存下紀錄,下次購物直接對照。",
  about: {
    "zh-Hant": {
      h: "關於比價單價王",
      p: "同一樣商品有大包裝、小包裝和促銷組合,光看總價很難判斷。輸入每種包裝的價格與規格,比價單價王會換算成相同單位,標出最便宜的,並算出其他選項貴多少百分比。",
      f: ["一次比較多種包裝,支援重量、容量、張數(抽)、個數和長度", "包裝分兩層:例如一袋 12 包、每包 100 抽,會自動算出每 100 抽的價格", "公斤、公克、台斤、台兩、磅、盎司可以互相比較,公升和毫升也可以", "儲存比價紀錄,也可以在「大家的價格」看別人匿名分享的結果"],
      q: [["單價怎麼算?", "單價 = 價格 ÷(數量 × 每份內容量)。例如衛生紙一袋 239 元、12 包、每包 100 抽,總共 1200 抽,每 100 抽約 19.9 元。"],
          ["分享到「大家的價格」會公開我的資料嗎?", "不會。只會匿名分享商品名稱、價格、規格和購買地點,不包含你的帳號。你也可以關閉分享。"],
          ["換手機後紀錄還在嗎?", "登入 Google 帳號後,紀錄會跟著帳號走,換手機登入同一個帳號就看得到。"]]
    },
    "zh-Hans": {
      h: "关于比价单价王",
      p: "同一种商品有大包装、小包装和促销组合,光看总价很难判断。输入每种包装的价格与规格,比价单价王会换算成相同单位,标出最便宜的,并算出其他选项贵多少百分比。",
      f: ["一次比较多种包装,支持重量、容量、张数(抽)、个数和长度", "包装分两层:例如一袋 12 包、每包 100 抽,会自动算出每 100 抽的价格", "公斤、克、台斤、台两、磅、盎司可以互相比较,升和毫升也可以", "保存比价记录,也可以在「大家的价格」看别人匿名分享的结果"],
      q: [["单价怎么算?", "单价 = 价格 ÷(数量 × 每份内容量)。例如纸巾一袋 239 元、12 包、每包 100 抽,总共 1200 抽,每 100 抽约 19.9 元。"],
          ["分享到「大家的价格」会公开我的资料吗?", "不会。只会匿名分享商品名称、价格、规格和购买地点,不包含你的账号。你也可以关闭分享。"],
          ["换手机后记录还在吗?", "登录 Google 账号后,记录会跟着账号走,换手机登录同一个账号就看得到。"]]
    },
    en: {
      h: "About Unit Price Checker",
      p: "The same product comes in large packs, small packs and bundles, and the total price alone does not tell you which is cheaper. Enter the price and size of each option. Unit Price Checker converts them to the same unit, marks the cheapest, and shows how much more the others cost in percent.",
      f: ["Compare several packages at once by weight, volume, sheets, pieces or length", "Handles two-level packaging: a bag of 12 packs with 100 sheets each becomes a price per 100 sheets", "Compares kg, g, Taiwanese catty and tael, lb and oz with each other, and litres with millilitres", "Save your comparisons, and browse results that other people shared anonymously"],
      q: [["How is the unit price calculated?", "Unit price = price ÷ (quantity × contents of each). For example, a bag of tissues at 239 with 12 packs of 100 sheets is 1,200 sheets, or about 19.9 per 100 sheets."],
          ["Does sharing a price reveal who I am?", "No. Only the product name, price, size and place of purchase are shared, anonymously and without your account. You can also turn sharing off."],
          ["Will I keep my records on a new phone?", "Yes, if you sign in with Google. Records follow your account, so sign in with the same one on the new phone."]]
    },
    ja: {
      h: "比較単価王について",
      p: "同じ商品でも大容量、少量、まとめ売りがあり、合計金額だけではどれが得かわかりません。それぞれの価格と規格を入力すると同じ単位に換算し、いちばん安いものと、ほかが何%高いかを表示します。",
      f: ["重さ、容量、枚数、個数、長さで、複数のパッケージを一度に比較", "2 段階の包装に対応:1 袋 12 パック、各 100 組なら、100 組あたりの価格を計算します", "kg、g、台湾の斤と両、ポンド、オンスを相互に比較。リットルとミリリットルも比較できます", "比較の記録を保存でき、ほかの人が匿名で共有した結果も見られます"],
      q: [["単価はどう計算しますか?", "単価 = 価格 ÷(数量 × 1 つあたりの内容量)です。たとえば 1 袋 239 元、12 パック、各 100 組のティッシュは合計 1200 組で、100 組あたり約 19.9 元です。"],
          ["共有すると個人情報が公開されますか?", "いいえ。商品名、価格、規格、購入場所だけを匿名で共有し、アカウントは含みません。共有はオフにもできます。"],
          ["機種変更しても記録は残りますか?", "Google でログインすると記録はアカウントに保存されます。新しい端末で同じアカウントにログインすれば見られます。"]]
    },
    ko: {
      h: "단가왕 소개",
      p: "같은 상품도 대용량, 소용량, 묶음 상품이 있어 총액만으로는 무엇이 싼지 알기 어렵습니다. 각 포장의 가격과 규격을 입력하면 같은 단위로 환산해 가장 싼 것을 표시하고, 나머지가 몇 % 더 비싼지 알려 줍니다.",
      f: ["무게, 용량, 매수, 개수, 길이 기준으로 여러 포장을 한 번에 비교", "2단계 포장 지원: 한 봉지 12팩, 팩당 100매라면 100매당 가격을 계산", "kg, g, 대만 근과 냥, 파운드, 온스를 서로 비교하고 리터와 밀리리터도 비교 가능", "비교 기록을 저장하고, 다른 사람이 익명으로 공유한 결과도 볼 수 있음"],
      q: [["단가는 어떻게 계산하나요?", "단가 = 가격 ÷ (수량 × 개당 내용량)입니다. 예를 들어 한 봉지 239 대만 달러, 12팩, 팩당 100매인 티슈는 총 1200매로 100매당 약 19.9입니다."],
          ["공유하면 내 정보가 공개되나요?", "아니요. 상품명, 가격, 규격, 구매 장소만 익명으로 공유하며 계정은 포함되지 않습니다. 공유를 끌 수도 있습니다."],
          ["휴대폰을 바꿔도 기록이 남나요?", "Google로 로그인하면 기록이 계정에 저장됩니다. 새 휴대폰에서 같은 계정으로 로그인하면 볼 수 있습니다."]]
    }
  }
},
{
  file: "hsr.html", id: "hsr", type: "WebApplication", cat: "TravelApplication", icon: "icons/icon-512.png",
  name: "台灣高鐵轉乘王", en: "Taiwan HSR Transfer Finder",
  title: "台灣高鐵轉乘王|高鐵接捷運、台鐵、公車,要等幾分鐘一次看懂",
  desc: "免費查高鐵轉乘:輸入高鐵站和時間或車次,列出發車前、抵達後銜接的捷運和台鐵班次與相差幾分鐘,還有五都捷運路網圖和全線 12 站的接駁車、客運、公車路線。",
  about: {
    "zh-Hant": {
      h: "關於台灣高鐵轉乘王",
      p: "輸入高鐵站和時間(或車次),就能看到發車前該搭哪班捷運、台鐵過去,或抵達後接哪一班、要等幾分鐘。適合手機使用,免費,不用註冊。",
      f: ["去搭高鐵:捷運列出高鐵發車前 3 班和發車後 1 班,台鐵列出來得及的 2 班,並建議最剛好的一班", "高鐵抵達:捷運列出剛開走的 1 班和接下來 3 班,台鐵列出接得上的 2 班,接不到末班車會提醒", "台鐵:南港、台北、板橋、新竹(六家)、苗栗(豐富)、台中(新烏日)、台南(沙崙)、左營(新左營),可選上車站或到達站,直接看到開車和到站時間", "捷運:台北捷運、環狀線、機場捷運、高雄捷運逐班時刻,台中捷運為班距", "12 個高鐵站的接駁車、客運、公車路線號碼與月台,點開可看行經站牌(部分市區公車整理中)", "常用高鐵班次可以存起來,登入 Google 後換手機也看得到", "捷運路網圖:台北、新北、桃園、台中、高雄,自製示意圖,可縮放、點車站看轉乘"],
      q: [["高鐵哪些站沒有直接接捷運或台鐵?", "彰化、雲林、嘉義三站沒有直接相連的軌道,要搭接駁車、客運或公車。彰化站可搭 7 路到台鐵田中站,雲林站可搭 201 路到台鐵斗六站,嘉義站可搭 7211、7212 到嘉義市區。"],
          ["班次資料多久更新?", "台鐵班次每天更新,高鐵、捷運和公車客運路線每三天檢查一次。「設定」頁會顯示各項資料的更新時間和高鐵班次異動。"],
          ["會顯示誤點嗎?", "不會。顯示的是表定時刻,不含即時誤點和天災停駛,請以車站公告為準。"]]
    },
    "zh-Hans": {
      h: "关于台湾高铁换乘王",
      p: "输入台湾高铁站和时间(或车次),就能看到发车前该坐哪班捷运、台铁过去,或到达后接哪一班、要等几分钟。适合手机使用,免费,不用注册。",
      f: ["去坐高铁:捷运列出高铁发车前 3 班和发车后 1 班,台铁列出来得及的 2 班,并建议最刚好的一班", "高铁到达:捷运列出刚开走的 1 班和接下来 3 班,台铁列出接得上的 2 班,接不到末班车会提醒", "台铁可选上车站或到达站,直接看到开车和到站时间", "12 个高铁站的接驳车、客运、公交路线号码与站台,点开可看途经站点(部分市区公交整理中)", "常用高铁班次可以存起来,登录 Google 后换手机也看得到", "捷运路网图:台北、新北、桃园、台中、高雄,自制示意图,可缩放、点车站看换乘"],
      q: [["高铁哪些站没有直接接捷运或台铁?", "彰化、云林、嘉义三站没有直接相连的轨道,要坐接驳车、客运或公交。"], ["会显示晚点吗?", "不会。显示的是计划时刻,不含实时晚点和天灾停运,请以车站公告为准。"]]
    },
    en: {
      h: "About the Taiwan HSR Transfer Finder",
      p: "Enter a Taiwan High Speed Rail station and a time or train number. You will see which MRT or TRA train gets you there in time, or which one to take after you arrive and how long you will wait. Built for phones, free, no sign-up.",
      f: ["To HSR: the 3 MRT trains before departure and the 1 after it, or the 2 TRA trains that still get you there, with a suggested train", "From HSR: the 1 MRT train you just missed and the next 3, or the next 2 TRA trains you can catch, with a warning when the last train has gone", "Pick your TRA station to see when the train leaves there or arrives there", "Shuttle, coach and city bus routes with platforms at all 12 HSR stations; tap a route to see its stops (some city routes are still being added)", "Save your usual HSR trains and see them on other phones by signing in with Google", "MRT maps for Taipei, New Taipei, Taoyuan, Taichung and Kaohsiung: our own schematics, zoom in and tap a station for transfers"],
      q: [["Which HSR stations have no direct rail connection?", "Changhua, Yunlin and Chiayi. Take a shuttle, coach or city bus there: route 7 to TRA Tianzhong from Changhua, route 201 to TRA Douliu from Yunlin, and routes 7211 and 7212 to Chiayi City from Chiayi."], ["Does it show delays?", "No. Times are scheduled and do not include live delays or weather suspensions. Check station notices."]]
    },
    ja: {
      h: "台湾新幹線 乗り換えナビについて",
      p: "台湾高速鉄道の駅と時刻(または列車番号)を入力すると、間に合うMRT・台湾鉄道の列車や、到着後に乗る列車と待ち時間がわかります。スマートフォン向け、無料、登録不要です。",
      f: ["高鉄に乗る:MRTは発車前の3本と発車後の1本、台湾鉄道は間に合う2本を表示し、ちょうどよい列車をおすすめ", "高鉄を降りる:MRTは直前に出た1本と次の3本、台湾鉄道は間に合う2本を表示。終電に間に合わない場合はお知らせ", "台湾鉄道は乗る駅・降りる駅を選ぶと、その駅の発車・到着時刻を表示", "全12駅のシャトル、長距離バス、路線バスの番号と乗り場。タップで停留所を表示(一部の市内路線は準備中)", "よく使う列車を保存。Googleでログインすると他の端末でも見られます", "MRT路線図:台北・新北・桃園・台中・高雄。当サイト作成の略図で、拡大や駅の乗り換え確認ができます"],
      q: [["鉄道に直結していない高鉄の駅は?", "彰化、雲林、嘉義の3駅です。シャトルやバスをご利用ください。"], ["遅延は表示されますか?", "表示されません。所定の時刻のみです。駅の案内をご確認ください。"]]
    },
    ko: {
      h: "대만 고속철도 환승왕 소개",
      p: "대만 고속철도역과 시간(또는 열차 번호)을 입력하면 제시간에 도착하는 지하철·대만철도 열차나, 도착 후 탈 열차와 대기 시간을 알려 줍니다. 휴대폰에 맞춰 만들었으며 무료이고 가입이 필요 없습니다.",
      f: ["타러 가기: 지하철은 출발 전 3편과 출발 후 1편, 대만철도는 탈 수 있는 2편을 보여 주고 알맞은 열차를 추천", "도착 후: 지하철은 방금 떠난 1편과 다음 3편, 대만철도는 탈 수 있는 2편을 보여 주고, 막차를 놓치면 알림", "대만철도는 타는 역이나 내리는 역을 고르면 그 역의 출발·도착 시각을 표시", "12개 역의 셔틀·시외버스·시내버스 번호와 승강장. 누르면 정류장 표시(일부 시내 노선은 준비 중)", "자주 타는 열차 저장, Google 로그인 시 다른 기기에서도 확인", "지하철 노선도: 타이베이, 신베이, 타오위안, 타이중, 가오슝. 직접 그린 약도로 확대하고 역을 눌러 환승을 확인"],
      q: [["철도와 바로 연결되지 않는 고속철도역은?", "장화, 윈린, 자이 3개 역입니다. 셔틀이나 버스를 이용하세요."], ["지연도 표시되나요?", "아니요. 계획된 시각만 표시합니다. 역 안내를 확인하세요."]]
    }
  }
},
{
  file: "units.html", id: "units", type: "WebApplication", cat: "UtilitiesApplication", icon: "icons/icon-512.png",
  name: "單位轉換", en: "Unit Converter",
  title: "單位轉換|長度、重量、時間換算,支援台斤、台兩、台尺",
  desc: "免費單位換算工具:公分、英吋、英尺、英里、公斤、磅、盎司、台斤、台兩、台尺、小時、天等 28 種單位,輸入一個數值就列出同類別所有換算結果。",
  about: {
    "zh-Hant": {
      h: "關於單位轉換",
      p: "輸入數值並選擇單位,同一類別的換算結果會一次全部列出,不用一個一個選目標單位。",
      f: ["長度:公釐、公分、公尺、公里、英吋、英尺、碼、英里、海里、台尺", "重量:毫克、公克、公斤、公噸、克拉、盎司、磅、台兩、台斤、市斤", "時間:毫秒、秒、分鐘、小時、天、週、月、年", "可以用「分享連結」把目前的換算傳給別人"],
      q: [["1 台斤是幾公斤?", "1 台斤 = 0.6 公斤 = 600 公克 = 16 台兩,約 1.323 磅。1 台兩是 37.5 公克。"],
          ["台斤和市斤(中國的斤)有什麼不同?", "台斤是 600 公克,市斤是 500 公克,所以 1 台斤 = 1.2 市斤。"],
          ["1 英吋、1 英尺、1 英里是多長?", "1 英吋 = 2.54 公分,1 英尺 = 30.48 公分,1 英里 = 1.609344 公里。"],
          ["時間換算裡的一個月和一年是幾天?", "用平均值計算:一年 365.2425 天,一個月 30.436875 天。"]]
    },
    "zh-Hans": {
      h: "关于单位转换",
      p: "输入数值并选择单位,同一类别的换算结果会一次全部列出,不用一个一个选目标单位。",
      f: ["长度:毫米、厘米、米、公里、英寸、英尺、码、英里、海里、台尺", "重量:毫克、克、公斤、吨、克拉、盎司、磅、台两、台斤、市斤", "时间:毫秒、秒、分钟、小时、天、周、月、年", "可以用「分享链接」把当前的换算发给别人"],
      q: [["1 台斤是多少公斤?", "1 台斤 = 0.6 公斤 = 600 克 = 16 台两,约 1.323 磅。1 台两是 37.5 克。"],
          ["台斤和市斤有什么不同?", "台斤是 600 克,市斤是 500 克,所以 1 台斤 = 1.2 市斤。"],
          ["1 英寸、1 英尺、1 英里是多长?", "1 英寸 = 2.54 厘米,1 英尺 = 30.48 厘米,1 英里 = 1.609344 公里。"],
          ["时间换算里的一个月和一年是几天?", "用平均值计算:一年 365.2425 天,一个月 30.436875 天。"]]
    },
    en: {
      h: "About Unit Converter",
      p: "Enter a value and pick its unit. Every other unit in the same category is listed at once, so there is no need to choose a target unit each time.",
      f: ["Length: mm, cm, m, km, inch, foot, yard, mile, nautical mile, Taiwanese foot (chi)", "Weight: mg, g, kg, tonne, carat, oz, lb, Taiwanese tael (liang), Taiwanese catty (jin), Chinese jin", "Time: millisecond, second, minute, hour, day, week, month, year", "A share link sends the current conversion to someone else"],
      q: [["How many kilograms is one Taiwanese catty (jin)?", "1 Taiwanese catty = 0.6 kg = 600 g = 16 taels, or about 1.323 lb. One Taiwanese tael is 37.5 g."],
          ["What is the difference between a Taiwanese catty and a Chinese jin?", "A Taiwanese catty is 600 g and a Chinese jin is 500 g, so 1 Taiwanese catty = 1.2 Chinese jin."],
          ["How long are an inch, a foot and a mile?", "1 inch = 2.54 cm, 1 foot = 30.48 cm and 1 mile = 1.609344 km."],
          ["How many days are in the month and year used here?", "Averages: a year is 365.2425 days and a month is 30.436875 days."]]
    },
    ja: {
      h: "単位換算について",
      p: "数値と単位を選ぶと、同じ種類のすべての単位への換算結果を一度に表示します。換算先を一つずつ選ぶ必要はありません。",
      f: ["長さ:ミリメートル、センチメートル、メートル、キロメートル、インチ、フィート、ヤード、マイル、海里、台湾の尺", "重さ:ミリグラム、グラム、キログラム、トン、カラット、オンス、ポンド、台湾の両、台湾の斤、中国の斤", "時間:ミリ秒、秒、分、時間、日、週、月、年", "共有リンクで今の換算結果を送れます"],
      q: [["台湾の 1 斤は何キログラムですか?", "台湾の 1 斤 = 0.6 kg = 600 g = 16 両で、約 1.323 ポンドです。台湾の 1 両は 37.5 g です。"],
          ["台湾の斤と中国の斤の違いは?", "台湾の斤は 600 g、中国の斤は 500 g です。台湾の 1 斤 = 中国の 1.2 斤になります。"],
          ["1 インチ、1 フィート、1 マイルの長さは?", "1 インチ = 2.54 cm、1 フィート = 30.48 cm、1 マイル = 1.609344 km です。"],
          ["時間換算の 1 か月と 1 年は何日ですか?", "平均値で計算します。1 年は 365.2425 日、1 か月は 30.436875 日です。"]]
    },
    ko: {
      h: "단위 변환 소개",
      p: "값을 입력하고 단위를 고르면 같은 종류의 모든 단위로 변환한 결과가 한 번에 나옵니다. 변환할 단위를 하나씩 고를 필요가 없습니다.",
      f: ["길이: 밀리미터, 센티미터, 미터, 킬로미터, 인치, 피트, 야드, 마일, 해리, 대만 척", "무게: 밀리그램, 그램, 킬로그램, 톤, 캐럿, 온스, 파운드, 대만 냥, 대만 근, 중국 근", "시간: 밀리초, 초, 분, 시간, 일, 주, 월, 년", "공유 링크로 현재 변환 결과를 보낼 수 있음"],
      q: [["대만 1근은 몇 킬로그램인가요?", "대만 1근 = 0.6kg = 600g = 16냥이며 약 1.323파운드입니다. 대만 1냥은 37.5g입니다."],
          ["대만 근과 중국 근은 어떻게 다른가요?", "대만 근은 600g, 중국 근은 500g입니다. 대만 1근 = 중국 1.2근입니다."],
          ["1인치, 1피트, 1마일은 얼마나 긴가요?", "1인치 = 2.54cm, 1피트 = 30.48cm, 1마일 = 1.609344km입니다."],
          ["시간 변환에서 한 달과 1년은 며칠인가요?", "평균값으로 계산합니다. 1년은 365.2425일, 한 달은 30.436875일입니다."]]
    }
  }
},
{
  file: "workout.html", id: "workout", hideAbout: true, type: "WebApplication", cat: "HealthApplication", icon: "icons/workout-512.png", zhOnly: true, updated: "2027-01-02",
  name: "健身計時器", en: "Workout Timer",
  title: "健身計時器｜組間休息倒數、動作次數組數課表，鎖定畫面也能用",
  desc: "免費的健身組間休息計時器：自訂每個動作的次數、組數和休息秒數，時間到用聲音提醒，可以跟 Spotify 一起用。也記錄開始時間和總運動時間，不用安裝 App。",
  about: {
    "zh-Hant": {
      h: "關於健身計時器",
      p: "先把今天要做的動作、次數和組數排好，按「開始訓練」就照順序帶著你做。每做完一組自動倒數組間休息，時間到用聲音提醒下一組。",
      f: ["HIIT：選 10 到 30 分鐘，暖身、主要動作和收操都排好了", "瘦肚子特餐：平板支撐、死蟲式、臀橋、登山跑、側橋和拉伸，附動作示範動畫，記錄一週做了幾次", "每個動作可以設定不同的休息秒數", "每一組可以設定不同的次數", "註冊後可以記錄每組重量，單位可選公斤或磅", "訓練時看得到上次的重量和次數，當場就能改成實際做的", "每個動作的進步曲線和最佳紀錄，破紀錄會提示", "註冊後課表和紀錄自動備份，換手機登入就回來", "中文語音播報：說出剩下幾秒、完成了，和下一個動作", "最後 3 秒倒數，時間到響三聲，聲音可以關閉", "休息中可以加減 15 秒、暫停或跳過", "打開鎖定畫面計時，鎖定時可以看到倒數，也能按下一首跳到下一步", "記錄每次訓練的日期、開始時間、總運動時間和組數", "統計每月、每年運動幾次", "沒註冊可以存 3 份課表，註冊後最多 12 份"],
      q: [["鎖定螢幕後還會提醒嗎？", "會，請先打開「鎖定畫面計時」。倒數會像音樂一樣顯示在鎖定畫面上，時間到會響，但是正在播放的音樂會暫停。"],
          ["可以邊聽 Spotify 邊用嗎？", "可以，預設就是跟音樂一起播，不會中斷。這時候螢幕要亮著才會提醒，訓練時會自動保持螢幕開啟。"],
          ["關掉網頁後，課表和紀錄還在嗎？", "還在，會存在這台裝置的瀏覽器裡。註冊後課表和訓練紀錄會自動備份到雲端，換裝置用同一個 Google 帳號登入就回來。沒註冊的話不會上傳，換裝置要重新設定。"],
          ["一定要註冊嗎？", "不用。計時、課表和訓練紀錄都可以直接用。註冊免費，用 Google 帳號登入，可以多記錄每組重量、自動備份課表和紀錄，課表從 3 份增加到 12 份。"]]
    },
    en: {
      h: "About Workout Timer",
      p: "Plan your exercises with reps and sets, then follow them one by one. After each set the rest timer starts, and a sound tells you when to begin the next set. The interface is in Traditional Chinese.",
      f: ["Ready-made HIIT sessions from 10 to 30 minutes with warm-up and cool-down", "A ready-made core routine with animated demonstrations and a three-times-a-week goal", "A separate rest time for each exercise", "Different reps for every set", "Weight for every set, in kg or lb, after a free sign-up", "Shows last time's weight and reps during training, editable on the spot", "Progress chart and personal records for each exercise", "Automatic cloud backup of plans and workout logs after a free sign-up", "A three-second countdown and a finishing sound that can be turned off", "Add or remove 15 seconds, pause or skip a rest", "Optional countdown on the phone's lock screen", "Logs the date, start time, duration and sets of each workout, with monthly and yearly counts", "Save 3 workout plans, or 12 after a free sign-up"],
      q: [["Does it work when the screen is locked?", "Yes. Turn on the lock screen option and the countdown appears like a music player, with a sound at the end. Other music is paused in this mode."],
          ["Can I listen to Spotify at the same time?", "Yes, this is the default. Your music keeps playing, but the screen has to stay on."],
          ["Are my plans saved?", "Yes, in this device's browser. After a free sign-up they are also backed up to the cloud, so you can sign in on another device and carry on. Without an account nothing is uploaded."]]
    }
  }
},
{
  file: "fitness.html", id: "fitness", type: "WebApplication", cat: "HealthApplication", icon: "icons/fitness-512.png", zhOnly: true, updated: "2026-12-28",
  name: "動作圖解", en: "Exercise Guide",
  title: "動作圖解｜72 個暖身、健身房器材和徒手動作，肌群、做法和注意事項",
  desc: "免費的健身動作圖解：胸、背、肩、腿、臀、手臂、核心、全身的暖身、健身房器材和徒手訓練，共 72 個動作，附中英文名稱、肌肉圖、步驟、注意事項和常見錯誤，可以加進健身計時器的課表。",
  about: {
    "zh-Hant": {
      h: "關於動作圖解",
      p: "收錄 72 個動作：23 個暖身、25 台健身房器材、24 個徒手訓練和伸展。器材都是插銷選重量的機型，不用自己搬槓片。每個動作都有會動的線條圖，標出主要出力和協助出力的肌肉，並說明步驟、注意事項和常見錯誤。",
      f: ["每個動作都有中文和英文名稱", "可以用動作名稱或肌肉名稱搜尋，中英文都可以", "依全身、胸、背、肩、腿、臀、手臂、核心分類，每個部位都有暖身和訓練動作", "25 台健身房器材的外觀圖，標出插銷、座椅調整和握把的位置", "線條圖標出肌肉的位置，另附正面和背面的肌肉圖", "圖可以播放、暫停，也可以停在每個關鍵姿勢", "可以把動作加進健身計時器的課表"],
      q: [["每個部位要做哪些暖身？", "先做 1 到 2 個全身暖身，例如原地踏步、蹲站舉手，再做今天要練的部位。每個動作約 30 秒，由慢到快，做到身體微微發熱。"],
          ["健身房的器材要怎麼調重量？", "找到機器上一疊配重片，把插銷拔出來，插進要用的重量那一片的洞，插到底。第一次先插在上面第 2 或第 3 片，試做 10 下，太輕鬆就一次加 1 片。"],
          ["新手要從哪些動作開始？", "先選標示「入門」的動作，例如徒手深蹲、臀橋、跪姿伏地挺身、棒式和鳥狗式。姿勢穩定後再增加次數或換難一點的動作。"],
          ["圖上的紅色是什麼意思？", "深紅色是主要出力的肌肉，淺紅色是協助出力的肌肉。圖是示意圖，每個人的體型和活動度不同。"],
          ["做動作時會痛怎麼辦？", "關節痛或刺痛就馬上停止。有受傷、慢性病或懷孕，先問過醫師或物理治療師再練。"]]
    },
    en: {
      h: "About Exercise Guide",
      p: "An illustrated guide to 72 exercises: warm-ups, 25 pin-loaded gym machines and bodyweight moves. Each one has an animated line drawing showing the main and assisting muscles, with steps, form tips and common mistakes. The interface is in Traditional Chinese, with English exercise and muscle names.",
      f: ["Chinese and English names for every exercise", "Search by exercise or muscle", "Browse by body part, with warm-ups for each", "See what each gym machine looks like and where to set the weight", "Front and back muscle maps", "Play the movement or stop at a key position", "Add an exercise to a Workout Timer plan"],
      q: [["Where should a beginner start?", "With the entry-level moves: bodyweight squat, glute bridge, knee push-up, plank and bird dog."],
          ["What do the colors mean?", "Dark red marks the main muscles and light red marks the assisting ones."],
          ["What if a move hurts?", "Stop at once if you feel joint pain or a sharp pain. Ask a doctor or physiotherapist first if you are injured, pregnant or have a health condition."]]
    }
  }
},
{
  file: "hourglass.html", id: "hourglass", type: "WebApplication", cat: "UtilitiesApplication", icon: "icons/icon-512.png",
  name: "時間沙漏", en: "Time Hourglass",
  title: "時間沙漏|倒數計時與紀念日計算,還有幾天、過了多久",
  desc: "免費倒數計時與紀念日工具:選一個日期時間,看看還有幾天幾小時幾分幾秒到來,或已經過去多久。可以取主題名稱,並用連結分享給朋友。",
  about: {
    "zh-Hant": {
      h: "關於時間沙漏",
      p: "選一個日期和時間,未來的會倒數還有多久,過去的會計算已經過了多久,每秒更新。適合倒數考試、旅行、跨年,或計算交往、結婚、寶寶出生的天數。",
      f: ["顯示天、小時、分鐘、秒,以及換算成總共幾秒", "可以填主題名稱,例如「畢業」或「結婚紀念日」", "快速選擇:現在、明天 0 點、明年元旦", "分享連結包含時區,不同時區的人打開看到的是同一個時刻"],
      q: [["可以計算過去的日期嗎?", "可以。選過去的時間會顯示已經過去多久,選未來的時間會顯示還有多久到來。"],
          ["關掉網頁後,設定還在嗎?", "還在。主題和時間會存在這台裝置的瀏覽器裡,下次打開會自動帶出來。"],
          ["時間到了會響鈴或通知嗎?", "不會。時間沙漏只顯示時間,到了之後會改成計算已經過去多久。"]]
    },
    "zh-Hans": {
      h: "关于时间沙漏",
      p: "选一个日期和时间,未来的会倒数还有多久,过去的会计算已经过了多久,每秒更新。适合倒数考试、旅行、跨年,或计算恋爱、结婚、宝宝出生的天数。",
      f: ["显示天、小时、分钟、秒,以及换算成总共几秒", "可以填主题名称,例如「毕业」或「结婚纪念日」", "快速选择:现在、明天 0 点、明年元旦", "分享链接包含时区,不同时区的人打开看到的是同一个时刻"],
      q: [["可以计算过去的日期吗?", "可以。选过去的时间会显示已经过去多久,选未来的时间会显示还有多久到来。"],
          ["关掉网页后,设置还在吗?", "还在。主题和时间会存在这台设备的浏览器里,下次打开会自动带出来。"],
          ["时间到了会响铃或通知吗?", "不会。时间沙漏只显示时间,到了之后会改成计算已经过去多久。"]]
    },
    en: {
      h: "About Time Hourglass",
      p: "Pick a date and time. A future moment counts down, and a past one shows how long ago it was, updated every second. Use it for exams, trips and New Year, or to count the days since a relationship, wedding or birth began.",
      f: ["Shows days, hours, minutes and seconds, plus the total in seconds", "Add a topic name, such as Graduation or Wedding anniversary", "Quick picks: now, midnight tomorrow and next New Year's Day", "Share links include the time zone, so people elsewhere see the same moment"],
      q: [["Can it count from a past date?", "Yes. A past time shows how long ago it was, and a future time shows how long is left."],
          ["Is my setting kept after I close the page?", "Yes. The topic and time are stored in this device's browser and come back next time."],
          ["Does it ring or notify me when the time comes?", "No. It only displays the time. Once the moment passes, it starts showing how long ago it was."]]
    },
    ja: {
      h: "時間の砂時計について",
      p: "日付と時刻を選ぶと、未来ならあとどれくらいか、過去ならどれくらい経ったかを毎秒更新で表示します。試験や旅行、年越しのカウントダウン、交際、結婚、赤ちゃんの誕生からの日数の計算に使えます。",
      f: ["日、時間、分、秒と、合計の秒数を表示", "「卒業」や「結婚記念日」などのテーマ名を付けられます", "クイック選択:今、明日の 0 時、来年の元日", "共有リンクにはタイムゾーンが含まれ、別の地域の人にも同じ瞬間が表示されます"],
      q: [["過去の日付も計算できますか?", "できます。過去の日時を選ぶと経過時間、未来の日時を選ぶと残り時間を表示します。"],
          ["ページを閉じても設定は残りますか?", "残ります。テーマと日時はこの端末のブラウザに保存され、次に開くと自動で表示されます。"],
          ["時間になったら音や通知で知らせてくれますか?", "いいえ。時間を表示するだけで、その時刻を過ぎると経過時間の表示に変わります。"]]
    },
    ko: {
      h: "시간 모래시계 소개",
      p: "날짜와 시간을 고르면 미래는 얼마나 남았는지, 과거는 얼마나 지났는지 매초 업데이트해 보여 줍니다. 시험, 여행, 새해 카운트다운이나 연애, 결혼, 아기 탄생 후 며칠인지 계산할 때 좋습니다.",
      f: ["일, 시간, 분, 초와 총 초 수를 표시", "졸업, 결혼기념일 같은 주제 이름을 붙일 수 있음", "빠른 선택: 지금, 내일 0시, 내년 1월 1일", "공유 링크에 시간대가 포함되어 다른 지역에서도 같은 순간이 표시됨"],
      q: [["과거 날짜도 계산할 수 있나요?", "네. 과거를 고르면 지난 시간, 미래를 고르면 남은 시간을 보여 줍니다."],
          ["페이지를 닫아도 설정이 남나요?", "네. 주제와 시간은 이 기기의 브라우저에 저장되어 다음에 열 때 자동으로 나타납니다."],
          ["시간이 되면 소리나 알림이 오나요?", "아니요. 시간만 표시하며, 그 시각이 지나면 얼마나 지났는지로 바뀝니다."]]
    }
  }
},
{
  file: "baseball.html", id: "baseball", type: "VideoGame", genre: "Sports", icon: "icons/baseball-512.png", og: "icons/baseball-og.png",
  name: "小小棒球王", en: "Little Baseball Star",
  title: "小小棒球王|免費線上棒球遊戲,可單人或和朋友連線對戰",
  desc: "免費網頁棒球遊戲:主審視角打擊、投手視角投球,五種難度,可選三局、六局或完整九局。可以單人對電腦,也能用 3 碼代碼、連結或 QR Code 和朋友連線對戰,免安裝。",
  about: {
    "zh-Hant": {
      h: "關於小小棒球王",
      p: "用手機或電腦的瀏覽器就能玩的休閒棒球遊戲,免費、免安裝。打擊時從主審的角度看球,投球時從投手的角度瞄準九宮格。",
      f: ["三局、六局或完整九局,五種難度:簡單、普通、困難、專家、大聯盟", "打擊:按住打者,球到本壘的瞬間用手指滑過球,滑得越快打得越遠", "投球:直球、曲球、變速球、龍捲風球,在九宮格上瞄準後放開就投出", "連線對戰:隨機配對,或用 3 碼代碼、連結、QR Code 邀請朋友"],
      q: [["怎麼和朋友連線對戰?", "按「建立房間」,把 3 碼房間代碼、連結或 QR Code 傳給朋友,對方加入後就會開打。房間 5 分鐘內沒開始會自動關閉。局數、難度和先攻先守照房主的設定。"],
          ["要付費或下載 App 嗎?", "不用,打開網頁就能玩。也可以加到手機主畫面,像 App 一樣打開。"],
          ["戰績會保留嗎?", "會,記錄各種局數的勝、敗、和。訪客的戰績跟著這台裝置,登入 Google 後換裝置也看得到。"]]
    },
    "zh-Hans": {
      h: "关于小小棒球王",
      p: "用手机或电脑的浏览器就能玩的休闲棒球游戏,免费、免安装。打击时从主审的角度看球,投球时从投手的角度瞄准九宫格。",
      f: ["三局、六局或完整九局,五种难度:简单、普通、困难、专家、大联盟", "打击:按住打者,球到本垒的瞬间用手指滑过球,滑得越快打得越远", "投球:直球、曲球、变速球、龙卷风球,在九宫格上瞄准后松开就投出", "联机对战:随机配对,或用 3 位代码、链接、QR Code 邀请朋友"],
      q: [["怎么和朋友联机对战?", "点「建立房间」,把 3 位房间代码、链接或 QR Code 发给朋友,对方加入后就会开打。房间 5 分钟内没开始会自动关闭。局数、难度和先攻先守按房主的设置。"],
          ["要付费或下载 App 吗?", "不用,打开网页就能玩。也可以添加到手机主屏幕,像 App 一样打开。"],
          ["战绩会保留吗?", "会,记录各种局数的胜、负、平。访客的战绩跟着这台设备,登录 Google 后换设备也看得到。"]]
    },
    en: {
      h: "About Little Baseball Star",
      p: "A casual baseball game that runs in the browser on a phone or computer, free and with nothing to install. You bat from the umpire's view and pitch from the mound, aiming at a nine-square strike zone.",
      f: ["3, 6 or a full 9 innings, with five levels: Easy, Normal, Hard, Expert and Big League", "Batting: hold the batter, then swipe through the ball as it reaches the plate. Faster swipes hit farther", "Pitching: fastball, curveball, changeup and tornado ball. Aim on the grid and let go to throw", "Online play: Quick Match, or invite a friend with a 3-digit code, link or QR code"],
      q: [["How do I play a friend online?", "Tap Create Room and send your friend the 3-digit room code, link or QR code. The game starts when they join. A room closes if no game starts within 5 minutes. Innings, difficulty and batting order follow the host's settings."],
          ["Does it cost anything or need an app?", "No. Open the page and play. You can also add it to your home screen and open it like an app."],
          ["Is my record saved?", "Yes. Wins, losses and ties are kept for each game length. A guest's record stays on this device, and signing in with Google makes it available on other devices."]]
    },
    ja: {
      h: "ちびっこ野球王について",
      p: "スマホやパソコンのブラウザで遊べる気軽な野球ゲームです。無料でインストール不要。打撃は球審目線、投球はピッチャー目線で 9 分割のストライクゾーンを狙います。",
      f: ["3・6・9 イニングから選択。難易度はかんたん、ふつう、むずかしい、エキスパート、メジャーの 5 段階", "打撃:打者を押さえ、ボールがホームに来た瞬間に指でボールをなぞります。速いほど遠くへ飛びます", "投球:ストレート、カーブ、チェンジアップ、トルネード。マス目で狙って指を離すと投げます", "オンライン対戦:ランダムマッチ、または 3 桁のコード、リンク、QR コードで友だちを招待"],
      q: [["友だちとオンラインで対戦するには?", "「ルームを作る」を押し、3 桁のルームコード、リンク、QR コードのどれかを友だちに送ります。相手が参加すると試合が始まります。5 分以内に始まらないルームは自動で閉じます。イニング数、難易度、先攻後攻はホストの設定に従います。"],
          ["料金やアプリのダウンロードは必要ですか?", "不要です。ページを開くだけで遊べます。ホーム画面に追加すればアプリのように開けます。"],
          ["戦績は残りますか?", "残ります。イニング数ごとの勝ち、負け、引き分けを記録します。ゲストの戦績はこの端末に残り、Google でログインすると別の端末でも見られます。"]]
    },
    ko: {
      h: "꼬마 야구왕 소개",
      p: "휴대폰이나 컴퓨터 브라우저에서 바로 즐기는 가벼운 야구 게임입니다. 무료이고 설치가 필요 없습니다. 타격은 주심 시점, 투구는 투수 시점에서 9칸 스트라이크 존을 노립니다.",
      f: ["3·6·9이닝 선택, 난이도 5단계: 쉬움, 보통, 어려움, 전문가, 메이저리그", "타격: 타자를 누르고 있다가 공이 홈에 오는 순간 손가락으로 공을 스치세요. 빠를수록 멀리 날아갑니다", "투구: 직구, 커브, 체인지업, 토네이도 볼. 칸을 조준하고 손을 떼면 던집니다", "온라인 대전: 랜덤 매칭 또는 3자리 코드, 링크, QR 코드로 친구 초대"],
      q: [["친구와 온라인으로 대전하려면?", "「방 만들기」를 누르고 3자리 방 코드, 링크, QR 코드 중 하나를 친구에게 보내세요. 친구가 들어오면 경기가 시작됩니다. 5분 안에 시작하지 않으면 방이 자동으로 닫힙니다. 이닝, 난이도, 선공 여부는 방장의 설정을 따릅니다."],
          ["돈을 내거나 앱을 받아야 하나요?", "아니요. 페이지를 열면 바로 할 수 있습니다. 홈 화면에 추가하면 앱처럼 열 수 있습니다."],
          ["전적이 저장되나요?", "네. 이닝별 승, 패, 무승부를 기록합니다. 게스트 전적은 이 기기에 남고, Google로 로그인하면 다른 기기에서도 볼 수 있습니다."]]
    }
  }
},
{
  file: "qball.html", id: "qball", type: "VideoGame", genre: "Sports", icon: "icons/qball-512.png", og: "icons/qball-og.png", zhOnly: true, fullscreen: true,   // 整頁都是遊戲畫面,說明只放進 llms-full.txt
  name: "職棒背號王", en: "Jersey Number King",
  title: "職棒背號王｜免費線上棒球遊戲，Q 版球員抽卡組隊，手機電腦免安裝", updated: "2026-12-27",
  desc: "免費的 Q 版線上棒球遊戲：抽 430 位球員卡組隊，親手投球、打擊，打積分賽升聯盟，也能和朋友連線對戰。手機、電腦打開瀏覽器就能玩，不用安裝、不用課金。",
  about: {
    "zh-Hant": {
      h: "關於職棒背號王",
      p: "Q 版棒球養成遊戲,用手機或電腦的瀏覽器就能玩,免費、免安裝、不用課金。抽球員卡組成自己的球隊,親手打擊、投球,比賽規則和跑壘、守備都照真實棒球。",
      f: ["六支球隊、430 位球員,可以跨隊組隊", "每天免費抽卡:一般池 10 次、菁英池 2 次", "積分賽打三局,分五個聯盟,每三個月結算一次", "投打都自己操作:巧打、強打、短打,投球可以選球種和落點,還能牽制和換投手", "球員可以升級,同稀有度、同星數的卡三張合成升一星", "用三碼房間編號和朋友連線對戰，也能搭檔一起打電腦", "全壘打大賽、週末限定賽、打擊練習", "四位傳奇球員 UR，各有專屬技能"],
      q: [["要付費嗎?", "不用,遊戲裡沒有付費項目。抽卡次數每天 09:00 補充。"],
          ["怎麼和朋友對戰?", "進「好友對戰」按「建立房間」,把三碼編號告訴朋友,對方輸入後就開打。房間會保留 5 分鐘。"],
          ["換手機進度會不見嗎?", "用 Google 註冊後,進度會存到雲端,換手機登入同一個帳號就能接著玩。沒註冊的話,進度只存在原本的裝置。"]]
    },
    en: {
      h: "About Jersey Number King",
      p: "A chibi-style baseball team-building game that runs in the browser on a phone or computer, free, with nothing to install and nothing to buy. Draw player cards, build a lineup, then bat and pitch yourself. The game's text is in Traditional Chinese.",
      f: ["Six teams and 430 players, and you can mix players from different teams", "Free draws every day: 10 from the regular pool and 2 from the elite pool", "Three-inning ranked games across five leagues, with a new season every three months", "You control both sides: contact, power and bunt swings, pitch type and location, pickoffs and pitching changes", "Level up players, and combine three cards of the same rarity and stars to add a star", "Play a friend online with a 3-digit room code, or team up against the computer", "Home run derby, weekend games and batting practice", "Four legendary UR players, each with a unique skill"],
      q: [["Does it cost anything?", "No. There is nothing to buy in the game. Draws are refilled every day at 09:00 Taiwan time."],
          ["How do I play a friend?", "Create a room and tell your friend the 3-digit code. The game starts when they join. A room stays open for 5 minutes."],
          ["Will I lose my progress on a new phone?", "Not if you sign up with Google: progress is saved online. Without signing up, it stays on the original device."]]
    }
  }
},
{
  file: "qball-guide.html", id: "qball-guide", type: "HowTo", icon: "icons/qball-512.png", og: "icons/qball-og.png", zhOnly: true, updated: "2026-12-27",   // 遊戲頁整頁都是畫面,文字介紹放這裡
  name: "職棒背號王玩法介紹", en: "How to Play Jersey Number King",
  title: "職棒背號王玩法介紹｜免費線上棒球遊戲怎麼玩、模式與常見問題",
  desc: "職棒背號王是免費的網頁棒球遊戲。介紹怎麼開始、六種比賽模式、球員卡養成、選手體力、UR 傳奇球員機率和好友對戰，附遊戲畫面。",
  enDesc: "Guide to Jersey Number King, a free browser baseball game in Traditional Chinese: how to start, game modes, player cards, and frequently asked questions."
},
{
  file: "duel.html", id: "duel", zhOnly: true, type: "VideoGame", genre: "Action", icon: "icons/duel-512.png", og: "icons/duel-og.png",
  name: "動物射擊對決", en: "Animal Shootout",
  title: "動物射擊對決|免費雙人像素射擊遊戲,可和朋友連線對戰",
  desc: "免費網頁對戰遊戲:兔子對熊貓,在棋盤上移動、射擊、打開木箱拿炸彈和機關,先把對手的三顆心打光就贏。可以單人對電腦,也能用 3 碼代碼、連結或 QR Code 和朋友連線,免安裝。",
  about: {   // 這款遊戲目前只有繁體中文,英文只放進 llms-full.txt
    "zh-Hant": {
      h: "關於動物射擊對決",
      p: "兔子和熊貓的像素風一對一對決,用手機或電腦的瀏覽器就能玩,免費、免安裝。",
      f: ["單人對電腦,三種難度:簡單、普通、困難", "連線對戰:隨機配對,或用 3 碼代碼、連結、QR Code 邀請朋友", "打破木箱可能拿到炸彈或自動射擊的機關", "開打 40 秒後毒霧從外圈開始,每 10 秒往內擴大一圈"],
      q: [["怎麼和朋友連線對戰?", "按「建立房間」,把 3 碼房間代碼、連結或 QR Code 傳給朋友,對方加入後就會開打。房間 5 分鐘內沒開始會自動關閉。"],
          ["電腦上怎麼操作?", "方向鍵或 WASD 移動,空白鍵或 J 射擊,K 放炸彈,L 放機關,P 暫停。手機會出現十字鍵和攻擊鍵。"],
          ["怎麼樣算贏?", "每人 3 顆心,先把對手的心打光就贏。被子彈、炸彈打到,或待在毒霧裡超過 3 秒都會扣心。"]]
    },
    en: {
      h: "About Animal Shootout",
      p: "A pixel-art one-on-one duel between a rabbit and a panda. It runs in the browser on a phone or computer, free and with nothing to install. The game's text is in Traditional Chinese.",
      f: ["Single player against the computer with three levels: easy, normal and hard", "Online play: quick match, or invite a friend with a 3-digit code, link or QR code", "Break crates to find bombs or turrets that fire automatically", "Poison fog starts at the outer ring after 40 seconds and moves in one ring every 10 seconds"],
      q: [["How do I play a friend online?", "Create a room and send your friend the 3-digit room code, link or QR code. The game starts when they join. A room closes if no game starts within 5 minutes."],
          ["What are the keyboard controls?", "Arrow keys or WASD to move, Space or J to shoot, K for a bomb, L for a turret and P to pause. Phones show an on-screen pad."],
          ["How do you win?", "Each player has 3 hearts, and the first to empty the other's hearts wins. Bullets, bombs and staying in the fog for more than 3 seconds cost hearts."]]
    }
  }
},
{
  file: "ios.html", id: "ios", type: "HowTo", icon: "icons/icon-512.png",
  name: "iPhone / iPad 加入主畫面教學", en: "Add to Home Screen on iPhone / iPad",
  title: "iPhone 加入主畫面教學|把匯率計算機變成桌面 App",
  desc: "圖解教學:用 iPhone 或 iPad 的 Safari,五個步驟把多幣別匯率計算機加入主畫面,像 App 一樣全螢幕打開。包含舊版 iOS 的做法和常見問題。",
  enDesc: "Illustrated guide: five steps in Safari to add the currency converter to an iPhone or iPad home screen as a full-screen web app, with notes for older iOS versions."
},
{
  file: "android.html", id: "android", type: "HowTo", icon: "icons/icon-512.png",
  name: "Android 加入主畫面教學", en: "Add to Home Screen on Android",
  title: "Android 加入主畫面教學|把匯率計算機變成桌面 App",
  desc: "圖解教學:用 Android 手機的 Chrome,四個步驟把多幣別匯率計算機加到主畫面,像 App 一樣全螢幕打開。包含三星瀏覽器的做法和常見問題。",
  enDesc: "Illustrated guide: four steps in Chrome to install the currency converter on an Android home screen as a full-screen web app, with notes for Samsung Internet."
},
{
  file: "feedback.html", id: "feedback", type: "ContactPage", icon: "icons/icon-512.png",
  name: "意見回饋", en: "Feedback",
  title: "意見回饋|PAMAN 小工具問題回報與功能建議",
  desc: "使用 PAMAN 小工具時遇到問題,或想要新功能,都可以在這裡留言,訊息會直接寄給作者。Email 可以不填,想收到回覆再填。",
  enDesc: "Contact form for reporting problems or suggesting features. Messages go directly to the author, and an email address is optional."
}
];
