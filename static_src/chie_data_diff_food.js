// 生活智慧王（chie）：玩法 1 題庫「食材・調味料」。格式見 docs/chie_game_design.md §2；出處寫在 source。
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  function N(zh, ja) { return { zh: zh, ja: ja }; }
  var LIST = [
    { id: "doubanjiang-doenjang",
      a: { emoji: "🌶️", name: N("豆瓣醬", "豆板醤") },
      b: { emoji: "🫘", name: N("大醬（黃豆醬）", "テンジャン（大醤）") },
      table: [
        { label: N("主原料", "主原料"), a: N("蠶豆＋辣椒", "そら豆＋唐辛子"), b: N("黃豆", "大豆") },
        { label: N("製法", "製法"), a: N("蠶豆發酵後拌入辣椒再熟成", "発酵させたそら豆に唐辛子を加えて熟成"), b: N("黃豆煮熟做成醬麴塊後加鹽水發酵", "煮た大豆を麹玉（メジュ）にし塩水で発酵") },
        { label: N("味道", "味"), a: N("鹹辣", "塩辛く辛い"), b: N("鹹香、幾乎不辣", "塩気とコク、ほぼ辛くない") },
        { label: N("代表料理", "代表料理"), a: N("麻婆豆腐、回鍋肉", "麻婆豆腐、回鍋肉"), b: N("大醬湯", "テンジャンチゲ") }
      ],
      note: N("一句話：豆瓣醬是辣的蠶豆醬，大醬是不辣的黃豆醬。", "一言で：豆板醤は辛いそら豆の味噌、テンジャンは辛くない大豆の味噌。"),
      source: "https://ja.wikipedia.org/wiki/豆板醤 ; https://ja.wikipedia.org/wiki/テンジャン",
      questions: [
        { id: "doubanjiang-doenjang-1", type: "ab", text: N("主原料是蠶豆", "主原料はそら豆"), answer: "a" },
        { id: "doubanjiang-doenjang-2", type: "ab", text: N("主原料是黃豆，幾乎不辣", "主原料は大豆で、ほとんど辛くない"), answer: "b" },
        { id: "doubanjiang-doenjang-3", type: "choice4", text: N("豆瓣醬的辣味主要來自？", "豆板醤の辛さのもとは？"),
          options: [N("辣椒", "唐辛子"), N("花椒", "花椒"), N("芥末", "わさび"), N("胡椒", "胡椒")], answer: 0 }
      ] },

    { id: "mirin-ryorishu",
      a: { emoji: "🍯", name: N("味醂（本味醂）", "本みりん") },
      b: { emoji: "🍶", name: N("料理酒", "料理酒") },
      table: [
        { label: N("分類", "分類"), a: N("酒類（課酒稅）", "酒類（酒税の対象）"), b: N("調味料（以食品販售）", "調味料（食品として販売）") },
        { label: N("食鹽", "食塩"), a: N("不含食鹽", "食塩は入っていない"), b: N("多數產品有添加食鹽，不能直接喝", "食塩を加えた製品が多く、飲用には向かない") },
        { label: N("購買", "購入"), a: N("因為是酒類，未成年者不能買", "酒類なので未成年は買えない"), b: N("一般食品，誰都能買", "一般の食品として誰でも買える") }
      ],
      note: N("一句話：味醂是帶甜味的酒類，料理酒是加了鹽的調味料。", "一言で：本みりんは甘みのある酒類、料理酒は塩入りの調味料。"),
      source: "https://www.walkerplus.com/article/1063270/ ; https://macaro-ni.jp/25183",
      questions: [
        { id: "mirin-ryorishu-1", type: "ab", text: N("在酒稅法上屬於酒類", "酒税法上は酒類にあたる"), answer: "a" },
        { id: "mirin-ryorishu-2", type: "ab", text: N("多數產品為了不能直接飲用而添加食鹽", "飲用できないよう食塩を加えた製品が多い"), answer: "b" },
        { id: "mirin-ryorishu-3", type: "choice4", text: N("本味醂的糖分大約占多少？", "本みりんの糖分はおよそどれくらい？"),
          options: [N("約 5%", "約5%"), N("約 15%", "約15%"), N("約 45%", "約45%"), N("約 80%", "約80%")], answer: 2 }
      ] },

    { id: "hon-mirin-mirin-fu",
      a: { emoji: "🍶", name: N("本味醂（本みりん）", "本みりん") },
      b: { emoji: "🧴", name: N("味醂風調味料", "みりん風調味料") },
      table: [
        { label: N("酒精濃度", "アルコール分"), a: N("約 14%（12.5〜14.5%）", "約14%（12.5〜14.5%）"), b: N("未滿 1%", "1%未満") },
        { label: N("酒稅", "酒税"), a: N("課酒稅", "酒税がかかる"), b: N("不課酒稅，價格容易壓低", "酒税がかからず価格を抑えやすい") },
        { label: N("作法", "つくり"), a: N("釀造熟成而成", "醸造・熟成させたもの"), b: N("以麥芽糖漿、米麴、鮮味調味料等調配", "水あめ・米こうじ・うま味調味料などをブレンド") }
      ],
      note: N("一句話：本味醂是酒類，味醂風調味料只是「風味像」的調配品。", "一言で：本みりんは酒類、みりん風調味料は味を似せたブレンド品。"),
      source: "https://www.nta.go.jp/taxes/sake/koujikin/pdf/0021012-102_05.pdf ; https://www.walkerplus.com/article/1240148/",
      questions: [
        { id: "hon-mirin-mirin-fu-1", type: "ab", text: N("酒精濃度未滿 1%", "アルコール分は1%未満"), answer: "b" },
        { id: "hon-mirin-mirin-fu-2", type: "ab", text: N("需要課酒稅", "酒税の対象になる"), answer: "a" },
        { id: "hon-mirin-mirin-fu-3", type: "choice4", text: N("本味醂的酒精濃度大約是？", "本みりんのアルコール分はおよそ？"),
          options: [N("約 1%", "約1%"), N("約 14%", "約14%"), N("約 40%", "約40%"), N("約 70%", "約70%")], answer: 1 }
      ] },

    { id: "koikuchi-usukuchi",
      a: { emoji: "🍶", name: N("濃口醬油", "濃口醤油") },
      b: { emoji: "🥣", name: N("薄口醬油", "薄口醤油") },
      table: [
        { label: N("顏色", "色"), a: N("較深", "濃い"), b: N("較淡", "淡い") },
        { label: N("鹽分", "塩分"), a: N("略低（約 14.5%，依品牌而異）", "やや低め（約14.5%、銘柄で差あり）"), b: N("略高（約 16%，依品牌而異）", "やや高め（約16%、銘柄で差あり）") },
        { label: N("地位", "位置づけ"), a: N("日本最普遍，約占國內生產量八成", "最も一般的で国内生産量の約8割"), b: N("關西發祥，適合想保留食材原色的煮物與湯", "関西発祥、素材の色を活かす煮物・吸い物向き") }
      ],
      note: N("一句話：薄口的「薄」是顏色淡，不是鹹度低，反而更鹹。", "一言で：薄口の「薄」は色のこと。塩分はむしろ高め。"),
      source: "https://delishkitchen.tv/articles/846 ; https://allabout.co.jp/gm/gc/494975/",
      questions: [
        { id: "koikuchi-usukuchi-1", type: "ab", text: N("鹽分比另一種高", "もう一方より塩分が高い"), answer: "b" },
        { id: "koikuchi-usukuchi-2", type: "ab", text: N("約占日本醬油生產量的八成", "日本の醤油生産量の約8割を占める"), answer: "a" },
        { id: "koikuchi-usukuchi-3", type: "choice4", text: N("「薄口」醬油的「薄」指的是？", "「薄口」醤油の「薄」が指すのは？"),
          options: [N("顏色淡", "色が淡い"), N("鹽分少", "塩分が少ない"), N("價格便宜", "値段が安い"), N("味道不鹹", "味が薄い")], answer: 0 }
      ] },

    { id: "johakuto-granulated",
      a: { emoji: "🥄", name: N("上白糖", "上白糖") },
      b: { emoji: "🍬", name: N("細砂糖（グラニュー糖）", "グラニュー糖") },
      table: [
        { label: N("結晶", "結晶"), a: N("細小、質地濕潤", "細かくしっとり"), b: N("較大、乾爽", "大きくさらさら") },
        { label: N("特徵", "特徴"), a: N("結晶時噴上少量轉化糖液（ビスコ），甜感濃郁、易上色", "結晶時に転化糖液（ビスコ）をまとわせ、こくがあり焼き色がつきやすい"), b: N("味道清爽、沒有雜味", "くせのない淡泊な甘さ") },
        { label: N("一大匙重量", "大さじ1杯の重さ"), a: N("約 9g", "約9g"), b: N("約 11〜13g", "約11〜13g") }
      ],
      note: N("一句話：上白糖濕潤、含轉化糖；細砂糖乾爽、清爽。", "一言で：上白糖はしっとり転化糖入り、グラニュー糖はさらさらで淡泊。"),
      source: "https://alic.go.jp/term/sugar.html ; https://delishkitchen.tv/articles/839",
      questions: [
        { id: "johakuto-granulated-1", type: "ab", text: N("結晶表面噴有少量轉化糖液", "結晶に少量の転化糖液（ビスコ）がかけてある"), answer: "a" },
        { id: "johakuto-granulated-2", type: "ab", text: N("用同樣的湯匙舀一匙，這一種比較重", "同じ大さじ1杯で比べると、こちらのほうが重い"), answer: "b" },
        { id: "johakuto-granulated-3", type: "choice4", text: N("上白糖表面加的少量液體叫什麼？", "上白糖に少量かけられている液は？"),
          options: [N("焦糖", "カラメル"), N("轉化糖液", "転化糖液（ビスコ）"), N("糖蜜", "糖蜜"), N("麥芽糖", "水あめ")], answer: 1 }
      ] },

    { id: "katakuriko-komugiko",
      a: { emoji: "🥔", name: N("太白粉（片栗粉）", "片栗粉") },
      b: { emoji: "🌾", name: N("麵粉（小麥粉）", "小麦粉") },
      table: [
        { label: N("原料", "原料"), a: N("現在多為馬鈴薯澱粉（原本是片栗的鱗莖）", "現在は主にじゃがいものでんぷん（本来はカタクリの球根）"), b: N("小麥磨成的粉", "小麦を製粉したもの") },
        { label: N("麩質", "グルテン"), a: N("主成分是澱粉，不會形成麩質", "主成分はでんぷんでグルテンを作らない"), b: N("含麩質蛋白，加水揉會產生黏性", "たんぱく質を含み、練ると粘りが出る") },
        { label: N("用法", "使い方"), a: N("勾芡；裹炸物口感酥脆", "とろみづけ、揚げ物の衣はカリッと仕上がる"), b: N("做麵糰、麵衣、蛋糕等", "生地、衣、お菓子づくりなど") }
      ],
      note: N("一句話：片栗粉是澱粉，小麥粉是穀粉；一個勾芡，一個做麵糰。", "一言で：片栗粉はでんぷん、小麦粉は穀粉。とろみ付けと生地づくりの違い。"),
      source: "https://alic.go.jp/koho/kikaku03_001461.html ; https://delishkitchen.tv/articles/1011",
      questions: [
        { id: "katakuriko-komugiko-1", type: "ab", text: N("主成分是澱粉，不會形成麩質", "主成分はでんぷんで、グルテンを作らない"), answer: "a" },
        { id: "katakuriko-komugiko-2", type: "ab", text: N("是把小麥磨成粉製成的", "小麦を製粉して作られる"), answer: "b" },
        { id: "katakuriko-komugiko-3", type: "choice4", text: N("現在市售的片栗粉，多數是用哪種作物做的？", "現在市販の片栗粉は、主にどの作物から作られる？"),
          options: [N("玉米", "とうもろこし"), N("小麥", "小麦"), N("馬鈴薯", "じゃがいも"), N("地瓜", "さつまいも")], answer: 2 }
      ] },

    { id: "kyoriki-hakuriki",
      a: { emoji: "🍞", name: N("高筋麵粉（強力粉）", "強力粉") },
      b: { emoji: "🍰", name: N("低筋麵粉（薄力粉）", "薄力粉") },
      table: [
        { label: N("蛋白質含量", "たんぱく質"), a: N("約 11.5〜13%", "約11.5〜13%"), b: N("約 6.5〜8.5%", "約6.5〜8.5%") },
        { label: N("小麥", "原料の小麦"), a: N("硬質小麥", "硬質小麦"), b: N("軟質小麥", "軟質小麦") },
        { label: N("適合", "向く用途"), a: N("麵包（黏性與彈性強）", "パン（粘りと弾力が強い）"), b: N("蛋糕、餅乾（粒子細、不易出筋）", "ケーキ、クッキー（粒子が細かく粘りが出にくい）") }
      ],
      note: N("一句話：差別在蛋白質（麩質）的量，高筋做麵包、低筋做點心。", "一言で：違いはたんぱく質（グルテン）の量。強力粉はパン、薄力粉はお菓子向き。"),
      source: "https://macaro-ni.jp/72215 ; https://allabout.co.jp/gm/gc/492593/",
      questions: [
        { id: "kyoriki-hakuriki-1", type: "ab", text: N("蛋白質含量約 11% 以上，適合做麵包", "たんぱく質が約11%以上で、パン向き"), answer: "a" },
        { id: "kyoriki-hakuriki-2", type: "ab", text: N("用軟質小麥製成，適合蛋糕與餅乾", "軟質小麦から作られ、ケーキやクッキー向き"), answer: "b" },
        { id: "kyoriki-hakuriki-3", type: "choice4", text: N("低筋麵粉的蛋白質含量大約是？", "薄力粉のたんぱく質量はおよそ？"),
          options: [N("約 2%", "約2%"), N("約 7%", "約7%"), N("約 12%", "約12%"), N("約 20%", "約20%")], answer: 1 }
      ] },

    { id: "butter-margarine",
      a: { emoji: "🧈", name: N("奶油（バター）", "バター") },
      b: { emoji: "🥄", name: N("乳瑪琳（マーガリン）", "マーガリン") },
      table: [
        { label: N("原料", "原料"), a: N("牛乳的乳脂肪", "牛乳の乳脂肪"), b: N("食用油脂（乳脂肪不是主原料）", "食用油脂（乳脂肪が主原料ではない）") },
        { label: N("規格", "規格"), a: N("乳脂肪 80% 以上、水分 17% 以下（乳等省令）", "乳脂肪分80%以上・水分17%以下（乳等省令）"), b: N("JAS：油脂 80% 以上為乳瑪琳，未滿為塗抹脂（ファットスプレッド）", "JAS：油脂80%以上がマーガリン、未満がファットスプレッド") },
        { label: N("市面上", "市販品"), a: N("以牛乳製成", "牛乳から作る"), b: N("家庭用的多半其實是塗抹脂（ファットスプレッド）", "家庭用の多くは分類上ファットスプレッド") }
      ],
      note: N("一句話：奶油是乳脂肪，乳瑪琳是油脂做的。", "一言で：バターは乳脂肪、マーガリンは食用油脂から作る。"),
      source: "https://www.kokusen.go.jp/t_box/data/t_box-faq_qa2013_16.html ; https://furunavi.jp/discovery/?p=12609",
      questions: [
        { id: "butter-margarine-1", type: "ab", text: N("規格要求乳脂肪分 80% 以上", "規格で乳脂肪分80%以上とされる"), answer: "a" },
        { id: "butter-margarine-2", type: "ab", text: N("原料是食用油脂，乳脂肪不是主原料", "原料は食用油脂で、乳脂肪が主原料ではない"), answer: "b" },
        { id: "butter-margarine-3", type: "choice4", text: N("JAS 中，油脂含量未滿 80% 的這類製品叫什麼？", "JASで、油脂分が80%未満のものは何と呼ぶ？"),
          options: [N("塗抹脂（ファットスプレッド）", "ファットスプレッド"), N("起酥油", "ショートニング"), N("豬油", "ラード"), N("澄清奶油", "ギー")], answer: 0 }
      ] },

    { id: "namacream-whip",
      a: { emoji: "🥛", name: N("鮮奶油（生クリーム）", "生クリーム") },
      b: { emoji: "☁️", name: N("植物性奶油（ホイップ）", "ホイップクリーム（植物性）") },
      table: [
        { label: N("脂肪來源", "脂肪の由来"), a: N("牛乳的乳脂肪", "牛乳の乳脂肪"), b: N("椰子油、棕櫚油、菜籽油等植物油脂", "ヤシ油・パーム油・なたね油などの植物性油脂") },
        { label: N("乳等省令", "乳等省令"), a: N("將生乳等去除乳脂肪以外的成分，乳脂肪達 18% 以上才稱「鮮奶油」（クリーム）", "生乳等から乳脂肪分以外の成分を除去し、乳脂肪分18%以上にしたものが「クリーム」"), b: N("以植物油脂取代乳脂肪者不屬「鮮奶油」，歸為「以乳等為主要原料的食品」", "乳脂肪を植物性油脂で置き換えたものは「クリーム」に入らず、乳等を主要原料とする食品") },
        { label: N("打發", "泡立て"), a: N("打過頭會變粗糙", "泡立て過ぎるとぼそぼそになる"), b: N("打過頭也不易分離", "泡立て過ぎてもなかなか分離しにくい") }
      ],
      note: N("一句話：鮮奶油用乳脂肪，植物性的是用植物油脂代替。", "一言で：生クリームは乳脂肪、植物性ホイップは植物油脂で代用したもの。"),
      source: "https://macaro-ni.jp/8797 ; https://delishkitchen.tv/articles/73",
      questions: [
        { id: "namacream-whip-1", type: "ab", text: N("脂肪只來自牛乳的乳脂肪", "脂肪分は牛乳の乳脂肪だけ"), answer: "a" },
        { id: "namacream-whip-2", type: "ab", text: N("脂肪可以用椰子油或棕櫚油等植物油脂取代", "脂肪をヤシ油やパーム油などの植物性油脂で置き換えている"), answer: "b" },
        { id: "namacream-whip-3", type: "choice4", text: N("乳等省令規定，乳脂肪要達多少以上才能稱為「鮮奶油」？", "乳等省令で「クリーム」と呼べる乳脂肪分は？"),
          options: [N("3% 以上", "3%以上"), N("8% 以上", "8%以上"), N("18% 以上", "18%以上"), N("48% 以上", "48%以上")], answer: 2 }
      ] },

    { id: "ketchup-puree",
      a: { emoji: "🍅", name: N("番茄醬（ケチャップ）", "トマトケチャップ") },
      b: { emoji: "🥫", name: N("番茄泥（トマトピューレー）", "トマトピューレー") },
      table: [
        { label: N("原料", "原料"), a: N("番茄＋洋蔥、大蒜、香辛料等調味", "トマト＋たまねぎ・にんにく・香辛料などで調味"), b: N("只有番茄（濃縮番茄）與食鹽", "トマト（濃縮トマト）と食塩のみ") },
        { label: N("性質", "性格"), a: N("調味過的醬料", "味付けされたソース"), b: N("單純濃縮的番茄，料理的底料", "トマトを濃縮した素材（料理のベース）") }
      ],
      note: N("一句話：番茄醬是調過味的，番茄泥只是濃縮番茄。", "一言で：ケチャップは味付き、ピューレーはトマトを煮詰めただけ。"),
      source: "https://www.maff.go.jp/j/pr/aff/2208/spe1_02.html ; https://www.maff.go.jp/j/jas/kaigi/pdf/090209_sokai_p.pdf",
      questions: [
        { id: "ketchup-puree-1", type: "ab", text: N("可以加入洋蔥、大蒜與香辛料來調味", "たまねぎ・にんにく・香辛料を加えて調味できる"), answer: "a" },
        { id: "ketchup-puree-2", type: "ab", text: N("JAS 規格中原料限於番茄（含濃縮番茄）與食鹽", "JAS規格で原材料がトマト（濃縮トマト含む）と食塩に限られる"), answer: "b" },
        { id: "ketchup-puree-3", type: "choice4", text: N("番茄醬調味時常加入的是哪一組？", "ケチャップの味付けに使われるのはどれ？"),
          options: [N("洋蔥與大蒜", "たまねぎとにんにく"), N("巧克力", "チョコレート"), N("海苔", "のり"), N("豆腐", "豆腐")], answer: 0 }
      ] },

    { id: "worcester-chuno",
      a: { emoji: "🥫", name: N("伍斯特醬（ウスターソース）", "ウスターソース") },
      b: { emoji: "🍖", name: N("中濃醬（中濃ソース）", "中濃ソース") },
      table: [
        { label: N("黏度（JAS）", "粘度（JAS）"), a: N("未滿 0.2 Pa·s", "0.2Pa·s未満"), b: N("0.2 以上、未滿 2.0 Pa·s", "0.2以上2.0Pa·s未満") },
        { label: N("口感", "口当たり"), a: N("稀、偏辛口，也可當隱藏調味", "さらさらで辛口、隠し味にも"), b: N("較濃稠，甜與辣兼具", "とろみがあり甘みと辛みを併せ持つ") },
        { label: N("名稱由來", "名前の由来"), a: N("最稀的一類", "最もさらっとした区分"), b: N("黏度介於伍斯特與濃厚之間", "ウスターと濃厚の中間のとろみ") }
      ],
      note: N("一句話：JAS 以黏度分三級，稀的是伍斯特醬，中間是中濃醬，最稠是濃厚醬。", "一言で：JASは粘度で3区分。さらさらがウスター、中間が中濃、最も濃いのが濃厚。"),
      source: "https://tenki.jp/suppl/kana/2018/04/03/27993.html ; https://www.pref.hiroshima.lg.jp/soshiki/26/foodfaq9-2.html",
      questions: [
        { id: "worcester-chuno-1", type: "ab", text: N("JAS 黏度未滿 0.2 Pa·s", "JASの粘度が0.2Pa·s未満"), answer: "a" },
        { id: "worcester-chuno-2", type: "ab", text: N("名稱來自黏度介於「伍斯特」與「濃厚」之間", "名前は、ウスターと濃厚の中間のとろみに由来する"), answer: "b" },
        { id: "worcester-chuno-3", type: "choice4", text: N("JAS 中，黏度在 2.0 Pa·s 以上的屬於哪一類？", "JASで、粘度が2.0Pa·s以上のものはどの区分？"),
          options: [N("伍斯特醬", "ウスターソース"), N("中濃醬", "中濃ソース"), N("濃厚醬", "濃厚ソース"), N("魚露", "魚醤")], answer: 2 }
      ] },

    { id: "asatsuki-aonegi",
      a: { emoji: "🌿", name: N("淺蔥（あさつき）", "あさつき") },
      b: { emoji: "🧅", name: N("青蔥（青ねぎ）", "青ねぎ（小ねぎ）") },
      table: [
        { label: N("栽培", "育ち方"), a: N("由鱗莖（球根）長出，根部膨大", "球根から育ち、根元がふくらむ"), b: N("由種子栽培，沒有球根", "種から育ち、球根はない") },
        { label: N("辣味", "辛味"), a: N("辛味較強", "辛味が強め"), b: N("辛味較溫和", "辛味はまろやか") },
        { label: N("身分", "位置づけ"), a: N("山菜的一種，是蝦夷蔥（エゾネギ）的變種", "山菜の一種でエゾネギの変種"), b: N("青蔥；「萬能蔥」（万能ねぎ）是小蔥的品牌名", "青ねぎ。「万能ねぎ」は小ねぎのブランド名") }
      ],
      note: N("一句話：淺蔥有球根、較辣；青蔥從種子長、較溫和。", "一言で：あさつきは球根育ちで辛め、青ねぎは種育ちでまろやか。"),
      source: "https://delishkitchen.tv/articles/1385 ; https://news.allabout.co.jp/articles/o/52760/",
      questions: [
        { id: "asatsuki-aonegi-1", type: "ab", text: N("根部有膨大的鱗莖（由球根長出）", "根元がふくらんだ球根から育つ"), answer: "a" },
        { id: "asatsuki-aonegi-2", type: "ab", text: N("和另一種相比，辛味比較溫和", "もう一方に比べて、辛味がまろやか"), answer: "b" },
        { id: "asatsuki-aonegi-3", type: "choice4", text: N("淺蔥（あさつき）是哪一類食材？", "あさつきはどんな食材？"),
          options: [N("山菜的一種", "山菜の一種"), N("洋蔥的幼苗", "玉ねぎの苗"), N("韭菜的別名", "ニラの別名"), N("大蒜的花莖", "にんにくの芽")], answer: 0 }
      ] },

    { id: "ginger-turmeric",
      a: { emoji: "🫚", name: N("生薑", "しょうが") },
      b: { emoji: "🟡", name: N("薑黃（ターメリック／ウコン）", "ターメリック（ウコン）") },
      table: [
        { label: N("科・屬", "科・属"), a: N("薑科 薑屬", "ショウガ科 ショウガ属"), b: N("薑科 薑黃屬", "ショウガ科 ウコン属") },
        { label: N("使用部位", "使う部分"), a: N("地下莖（根莖）", "地下茎（根茎）"), b: N("地下莖（根莖）", "地下茎（根茎）") },
        { label: N("特徵成分", "特徴的な成分"), a: N("辣味來自薑辣素、薑烯酚類", "辛味はジンゲロール・ショウガオール類"), b: N("黃色來自薑黃素等色素", "黄色はクルクミン類の色素") }
      ],
      note: N("一句話：兩個都是薑科、吃根莖，但辣的是生薑、黃的是薑黃。", "一言で：どちらもショウガ科の根茎。辛いのはしょうが、黄色いのはターメリック。"),
      source: "https://www.nibiohn.go.jp/eiken/info/pdf/k062.pdf ; https://www.nibiohn.go.jp/eiken/info/pdf/k044.pdf",
      questions: [
        { id: "ginger-turmeric-1", type: "ab", text: N("辣味成分主要是薑辣素（ジンゲロール）類", "辛味成分は主にジンゲロール類"), answer: "a" },
        { id: "ginger-turmeric-2", type: "ab", text: N("鮮黃色來自薑黃素（クルクミン）", "鮮やかな黄色はクルクミンによる"), answer: "b" },
        { id: "ginger-turmeric-3", type: "choice4", text: N("生薑和薑黃都屬於哪一科？", "しょうがとウコンはどの科？"),
          options: [N("百合科", "ユリ科"), N("豆科", "マメ科"), N("十字花科", "アブラナ科"), N("薑科", "ショウガ科")], answer: 3 }
      ] },

    { id: "oyster-sauce-fish-sauce",
      a: { emoji: "🦪", name: N("蠔油", "オイスターソース") },
      b: { emoji: "🐟", name: N("魚露（ナンプラー）", "ナンプラー（魚醤）") },
      table: [
        { label: N("原料", "原料"), a: N("蠔（牡蠣）的萃取汁", "牡蠣のエキス"), b: N("魚（常用鯷魚）", "魚（主にかたくちいわし）") },
        { label: N("製法", "製法"), a: N("煮濃縮後加玉米澱粉等增稠", "煮詰めてコーンスターチなどでとろみをつける"), b: N("加鹽漬，長時間熟成發酵", "塩漬けにして長期間熟成発酵させる") },
        { label: N("質地", "質感"), a: N("濃稠", "とろっとしている"), b: N("清稀、像水一樣", "さらさらしている") }
      ],
      note: N("一句話：蠔油是蠔的濃縮醬，魚露是魚發酵出來的液體。", "一言で：オイスターソースは牡蠣の濃縮ソース、ナンプラーは魚を発酵させた液体。"),
      source: "https://smartlog.jp/156723 ; https://delishkitchen.tv/articles/1899",
      questions: [
        { id: "oyster-sauce-fish-sauce-1", type: "ab", text: N("以蠔的萃取汁為基底，常用玉米澱粉增稠", "牡蠣のエキスがベースで、コーンスターチでとろみをつけることが多い"), answer: "a" },
        { id: "oyster-sauce-fish-sauce-2", type: "ab", text: N("把魚加鹽漬、長期發酵熟成而成", "魚を塩漬けにして長期間熟成発酵させたもの"), answer: "b" },
        { id: "oyster-sauce-fish-sauce-3", type: "choice4", text: N("魚露（ナンプラー）常用哪種魚製作？", "ナンプラーに主に使われる魚は？"),
          options: [N("鮪魚", "まぐろ"), N("鯖魚", "さば"), N("鯷魚（かたくちいわし）", "かたくちいわし"), N("鮭魚", "鮭")], answer: 2 }
      ] },

    { id: "kome-su-kokumotsu-su",
      a: { emoji: "🍚", name: N("米醋（米酢）", "米酢") },
      b: { emoji: "🌾", name: N("穀物醋（穀物酢）", "穀物酢") },
      table: [
        { label: N("原料標準", "原料の基準"), a: N("米的使用量需達每公升 40g 以上", "米の使用量が1Lあたり40g以上"), b: N("穀類的使用量需達每公升 40g 以上（不限於米）", "穀物の使用量が1Lあたり40g以上（米に限らない）") },
        { label: N("無鹽可溶性固形分（JAS）", "無塩可溶性固形分（JAS）"), a: N("1.5% 以上", "1.5%以上"), b: N("1.3% 以上", "1.3%以上") }
      ],
      note: N("一句話：米醋規定一定要用米，穀物醋只要用夠穀類就行。", "一言で：米酢は米が条件、穀物酢は穀物なら米に限らない。"),
      source: "https://ja.wikipedia.org/wiki/酢 ; https://www.maff.go.jp/j/jas/kaigi/pdf/080826_sokai_k.pdf",
      questions: [
        { id: "kome-su-kokumotsu-su-1", type: "ab", text: N("標準要求「米」的用量要達每公升 40g 以上", "基準で「米」の使用量が1Lあたり40g以上と定められている"), answer: "a" },
        { id: "kome-su-kokumotsu-su-2", type: "ab", text: N("標準只要求「穀類」合計達每公升 40g 以上，沒有指定一定是米", "基準は「穀物」が1Lあたり40g以上で、米と指定していない"), answer: "b" },
        { id: "kome-su-kokumotsu-su-3", type: "choice4", text: N("JAS 中，每公升醋的原料（米或穀類）用量門檻是？", "JASで、酢1Lあたりの原料（米・穀物）の使用量の基準は？"),
          options: [N("4g 以上", "4g以上"), N("40g 以上", "40g以上"), N("400g 以上", "400g以上"), N("4kg 以上", "4kg以上")], answer: 1 }
      ] },

    { id: "ryokucha-kocha",
      a: { emoji: "🍵", name: N("綠茶", "緑茶") },
      b: { emoji: "☕", name: N("紅茶", "紅茶") },
      table: [
        { label: N("原料", "原料"), a: N("茶樹（チャノキ）的葉", "チャノキの葉"), b: N("茶樹（チャノキ）的葉", "チャノキの葉") },
        { label: N("氧化", "酸化"), a: N("不氧化（無酸化・不發酵茶）", "無酸化（不発酵茶）"), b: N("充分氧化（發酵茶）", "酸化させる（発酵茶）") },
        { label: N("關鍵步驟", "ポイント"), a: N("加熱讓酵素失去活性，維持綠色", "加熱して酵素の働きを止め、緑色を保つ"), b: N("讓酵素充分作用，使茶葉變紅褐色", "酵素を働かせて茶葉を赤褐色にする") }
      ],
      note: N("一句話：同一種茶樹，差在有沒有讓茶葉氧化（烏龍茶則在中間）。", "一言で：同じ茶の木から、酸化させるかどうかの違い（烏龍茶はその中間）。"),
      source: "https://www.mlit.go.jp/tagengo-db/zhTW/R2-01976.html ; https://www.pref.saitama.lg.jp/a0904/ochanoiroiro.html",
      questions: [
        { id: "ryokucha-kocha-1", type: "ab", text: N("以加熱讓酵素失去活性，不讓茶葉氧化", "加熱して酵素の働きを止め、酸化させない"), answer: "a" },
        { id: "ryokucha-kocha-2", type: "ab", text: N("讓茶葉中的酵素充分作用（氧化）後製成", "茶葉の酵素を十分に働かせて（酸化させて）作る"), answer: "b" },
        { id: "ryokucha-kocha-3", type: "choice4", text: N("烏龍茶的氧化程度屬於哪一種？", "ウーロン茶の酸化の程度は？"),
          options: [N("不發酵（無酸化）", "無酸化"), N("半發酵（半酸化）", "半酸化"), N("完全發酵（酸化）", "酸化"), N("後發酵", "後発酵")], answer: 1 }
      ] },

    { id: "udon-hiyamugi",
      a: { emoji: "🍜", name: N("烏龍麵（うどん）", "うどん") },
      b: { emoji: "🥢", name: N("冷麥（ひやむぎ）", "ひやむぎ") },
      table: [
        { label: N("直徑（機械製麵，JAS）", "太さ（機械麺・JAS）"), a: N("1.7mm 以上", "1.7mm以上"), b: N("1.3mm 以上、未滿 1.7mm", "1.3mm以上1.7mm未満") },
        { label: N("手延", "手延べの場合"), a: N("長徑 1.7mm 以上", "長径1.7mm以上"), b: N("長徑未滿 1.7mm（也可標為素麵）", "長径1.7mm未満（そうめんとも表示できる）") }
      ],
      note: N("一句話：分界靠粗細，1.7mm 以上是烏龍麵，1.3〜1.7mm 是冷麥。", "一言で：太さで区分。1.7mm以上がうどん、1.3〜1.7mmがひやむぎ。"),
      source: "https://www.nippon.com/ja/japan-data/h02034/ ; https://zatsuneta.com/archives/006963.html",
      questions: [
        { id: "udon-hiyamugi-1", type: "ab", text: N("（機械製麵）直徑在 1.7mm 以上", "（機械麺で）直径が1.7mm以上"), answer: "a" },
        { id: "udon-hiyamugi-2", type: "ab", text: N("（機械製麵）直徑 1.3mm 以上、未滿 1.7mm", "（機械麺で）直径が1.3mm以上1.7mm未満"), answer: "b" },
        { id: "udon-hiyamugi-3", type: "choice4", text: N("JAS 中，機械製麵直徑 1.7mm 以上的是哪一種？", "JASで、機械麺の直径が1.7mm以上なのは？"),
          options: [N("素麵", "そうめん"), N("冷麥", "ひやむぎ"), N("粉絲", "春雨"), N("烏龍麵", "うどん")], answer: 3 }
      ] },

    { id: "hiyamugi-somen",
      a: { emoji: "🥢", name: N("冷麥（ひやむぎ）", "ひやむぎ") },
      b: { emoji: "🎋", name: N("素麵（そうめん）", "そうめん") },
      table: [
        { label: N("直徑（機械製麵，JAS）", "太さ（機械麺・JAS）"), a: N("1.3mm 以上、未滿 1.7mm", "1.3mm以上1.7mm未満"), b: N("未滿 1.3mm", "1.3mm未満") },
        { label: N("起源／製法", "起源・製法"), a: N("起源是把擀平的麵團切細的「切麥」（切り麦）", "平らに延ばした生地を細く切った「切り麦」が起源"), b: N("邊搓撚邊拉長成細麵的製法", "生地を撚りながら延ばして細くする製法") }
      ],
      note: N("一句話：原料相同，冷麥是切出來的、素麵是拉出來的，也更細。", "一言で：原料は同じ。ひやむぎは切り麦由来、そうめんは撚って延ばす細麺。"),
      source: "https://www.nippon.com/ja/japan-data/h02034/ ; https://delishkitchen.tv/articles/870",
      questions: [
        { id: "hiyamugi-somen-1", type: "ab", text: N("起源是把擀平的麵團切細的「切麥」（切り麦）", "平らに延ばした生地を細く切る「切り麦」が起源"), answer: "a" },
        { id: "hiyamugi-somen-2", type: "ab", text: N("特徵是邊搓撚邊拉長，做成細麵", "生地を撚りながら延ばして細くするのが特徴"), answer: "b" },
        { id: "hiyamugi-somen-3", type: "choice4", text: N("JAS 中，機械製麵直徑未滿 1.3mm 的是？", "JASで、機械麺の直径が1.3mm未満なのは？"),
          options: [N("烏龍麵", "うどん"), N("素麵", "そうめん"), N("冷麥", "ひやむぎ"), N("寬扁烏龍麵（きしめん）", "きしめん")], answer: 1 }
      ] },

    { id: "yuba-aburaage",
      a: { emoji: "🥛", name: N("腐皮（湯葉）", "湯葉") },
      b: { emoji: "🟫", name: N("油豆腐皮（油揚げ）", "油揚げ") },
      table: [
        { label: N("材料", "材料"), a: N("豆乳", "豆乳"), b: N("豆腐（薄切）", "豆腐（薄切り）") },
        { label: N("製法", "製法"), a: N("加熱豆乳，把表面的薄膜撈起（熱凝固，不用凝固劑）", "豆乳を加熱し表面にできる膜を引き上げる（熱凝固・凝固剤なし）"), b: N("薄切豆腐先低溫再高溫二次油炸", "薄切りの豆腐を低温→高温の二度揚げにする") },
        { label: N("型態", "形"), a: N("有生湯葉與乾燥湯葉", "生湯葉と干し湯葉がある"), b: N("炸過後蓬鬆如海綿", "揚げて膨らみ、スポンジ状になる") }
      ],
      note: N("一句話：湯葉是撈豆乳的膜，油豆腐皮是炸薄豆腐。", "一言で：湯葉は豆乳の膜をすくったもの、油揚げは薄い豆腐を揚げたもの。"),
      source: "https://ja.wikipedia.org/wiki/湯葉 ; https://ja.wikipedia.org/wiki/油揚げ",
      questions: [
        { id: "yuba-aburaage-1", type: "ab", text: N("把豆乳加熱，撈起表面形成的薄膜", "豆乳を加熱し、表面にできる膜をすくい上げる"), answer: "a" },
        { id: "yuba-aburaage-2", type: "ab", text: N("把薄切的豆腐用油炸過", "薄く切った豆腐を油で揚げる"), answer: "b" },
        { id: "yuba-aburaage-3", type: "choice4", text: N("製作湯葉時，和豆腐不同、不需要的是？", "湯葉づくりで、豆腐と違って必要ないものは？"),
          options: [N("凝固劑（鹽滷等）", "凝固剤（にがり等）"), N("豆乳", "豆乳"), N("加熱", "加熱"), N("竹籤等工具", "竹串などの道具")], answer: 0 }
      ] },

    { id: "baking-powder-soda",
      a: { emoji: "🧁", name: N("泡打粉（ベーキングパウダー）", "ベーキングパウダー") },
      b: { emoji: "🧂", name: N("小蘇打粉（重曹）", "重曹") },
      table: [
        { label: N("成分", "成分"), a: N("小蘇打＋酸性劑＋澱粉等", "重曹＋酸性剤＋でんぷん等"), b: N("碳酸氫鈉（單一成分）", "炭酸水素ナトリウム（単独）") },
        { label: N("加熱後", "加熱後"), a: N("酸性劑中和，不容易殘留苦味", "酸性剤で中和され、苦味が残りにくい"), b: N("產生碳酸鈉，呈鹼性、帶苦味", "炭酸ナトリウムが生じ、アルカリ性で苦味がある") },
        { label: N("適合", "向く場面"), a: N("酸性材料少、烘烤時間長時", "酸性材料が少ない・焼き時間が長いとき"), b: N("有優格、蜂蜜等酸性材料、烘烤時間短時", "ヨーグルト・はちみつなど酸性材料があり焼き時間が短いとき") }
      ],
      note: N("一句話：泡打粉是小蘇打加了酸性劑等的組合包。", "一言で：ベーキングパウダーは重曹に酸性剤などを組み合わせたもの。"),
      source: "https://ja.wikipedia.org/wiki/ベーキングパウダー ; https://delishkitchen.tv/articles/229",
      questions: [
        { id: "baking-powder-soda-1", type: "ab", text: N("成分裡除了小蘇打，還含有酸性劑與澱粉等", "重曹のほかに酸性剤やでんぷんなども含む"), answer: "a" },
        { id: "baking-powder-soda-2", type: "ab", text: N("單獨加熱分解後，會產生帶苦味的碳酸鈉（呈鹼性）", "単独で加熱分解すると、苦味のある炭酸ナトリウム（アルカリ性）が生じる"), answer: "b" },
        { id: "baking-powder-soda-3", type: "choice4", text: N("泡打粉中的澱粉，主要作用是？", "ベーキングパウダーに入っているでんぷんの主な役割は？"),
          options: [N("增加甜味", "甘みを足す"), N("避免保存時氣體產生劑與酸性劑先反應", "保存中にガス発生剤と酸性剤が反応しないよう隔てる"), N("讓顏色變白", "白くする"), N("殺菌", "殺菌する")], answer: 1 }
      ] },

    { id: "akamiso-shiromiso",
      a: { emoji: "🟤", name: N("赤味噌", "赤味噌") },
      b: { emoji: "⚪", name: N("白味噌", "白味噌") },
      table: [
        { label: N("熟成時間", "熟成期間"), a: N("較長", "長い"), b: N("較短", "短い") },
        { label: N("顏色", "色"), a: N("紅褐色到深褐色", "赤褐色〜濃い茶色"), b: N("淡黃白色", "淡い黄白色") },
        { label: N("味道", "味"), a: N("鹹味與濃郁感較明顯", "塩味とコクがしっかり"), b: N("米麴多、鹽少，偏甜（如西京味噌）", "米こうじが多く塩分控えめで甘口（西京味噌など）") }
      ],
      note: N("一句話：熟成越久顏色越深；顏色主要來自胺基酸與糖的梅納反應。", "一言で：熟成が長いほど色が濃い。色はおもにアミノ酸と糖のメイラード反応による。"),
      source: "https://ja.wikipedia.org/wiki/味噌 ; 全国味噌工業協同組合連合会「みその種類」https://miso.or.jp/",
      questions: [
        { id: "akamiso-shiromiso-1", type: "ab", text: N("米麴比例高、鹽少、熟成短，味道偏甜", "米こうじが多く塩分控えめ、熟成が短くて甘口"), answer: "b" },
        { id: "akamiso-shiromiso-2", type: "ab", text: N("熟成時間較長，顏色呈紅褐色", "熟成期間が長く、赤褐色をしている"), answer: "a" },
        { id: "akamiso-shiromiso-3", type: "choice4", text: N("味噌在熟成中顏色變深，主要原因是？", "みそが熟成中に色が濃くなるおもな理由は？"),
          options: [N("梅納反應（胺基酸與糖的反應）", "メイラード反応（アミノ酸と糖の反応）"), N("加了醬油", "しょうゆを加えるから"), N("加了紅辣椒", "赤唐辛子を加えるから"), N("黴菌本身的顏色", "カビそのものの色")], answer: 0 }
      ] },

    { id: "kombudashi-katsuodashi",
      a: { emoji: "🌊", name: N("昆布高湯", "昆布だし") },
      b: { emoji: "🐟", name: N("柴魚高湯（鰹魚高湯）", "かつおだし") },
      table: [
        { label: N("主要鮮味成分", "おもなうま味成分"), a: N("麩胺酸（グルタミン酸）", "グルタミン酸"), b: N("肌苷酸（イノシン酸）", "イノシン酸") },
        { label: N("原料", "原料"), a: N("乾燥昆布（海藻）", "乾燥した昆布（海藻）"), b: N("柴魚片（鰹節）", "かつお節") },
        { label: N("兩者混合", "合わせると"), a: N("鮮味相乘，感覺更強（合わせだし）", "うま味の相乗効果で強く感じる（合わせだし）"), b: N("鮮味相乘，感覺更強（合わせだし）", "うま味の相乗効果で強く感じる（合わせだし）") }
      ],
      note: N("一句話：昆布是麩胺酸、柴魚是肌苷酸，兩者一起用鮮味會相乘。", "一言で：昆布はグルタミン酸、かつお節はイノシン酸。合わせるとうま味が相乗効果で強まる。"),
      source: "うま味インフォメーションセンター https://www.umamiinfo.jp/ ; https://ja.wikipedia.org/wiki/出汁",
      questions: [
        { id: "kombudashi-katsuodashi-1", type: "ab", text: N("主要的鮮味成分是麩胺酸", "おもなうま味成分はグルタミン酸"), answer: "a" },
        { id: "kombudashi-katsuodashi-2", type: "ab", text: N("主要的鮮味成分是肌苷酸", "おもなうま味成分はイノシン酸"), answer: "b" },
        { id: "kombudashi-katsuodashi-3", type: "choice4", text: N("把昆布和柴魚一起煮成「合わせだし」，鮮味會？", "昆布とかつお節を合わせた「合わせだし」のうま味はどうなる？"),
          options: [N("相乘而感覺更強", "相乗効果で強く感じる"), N("互相抵消而變弱", "打ち消し合って弱まる"), N("完全不變", "まったく変わらない"), N("變成酸味", "酸味に変わる")], answer: 0 }
      ] },

    { id: "hakusai-cabbage",
      a: { emoji: "🥬", name: N("白菜（大白菜）", "白菜") },
      b: { emoji: "🥗", name: N("高麗菜（甘藍）", "キャベツ") },
      table: [
        { label: N("學名", "学名"), a: N("Brassica rapa（和蕪菁、小松菜同一物種）", "Brassica rapa（カブ・小松菜と同じ種）"), b: N("Brassica oleracea（和青花菜、白花椰菜同一物種）", "Brassica oleracea（ブロッコリー・カリフラワーと同じ種）") },
        { label: N("起源", "ルーツ"), a: N("在中國培育出來", "中国で生まれた"), b: N("源自歐洲地中海沿岸的野生甘藍", "ヨーロッパ地中海沿岸の野生キャベツが起源") },
        { label: N("共通點", "共通点"), a: N("都是十字花科蕓薹屬", "どちらもアブラナ科アブラナ属"), b: N("都是十字花科蕓薹屬", "どちらもアブラナ科アブラナ属") }
      ],
      note: N("一句話：白菜是蕪菁的親戚，高麗菜是青花菜的親戚。", "一言で：白菜はカブの仲間、キャベツはブロッコリーの仲間。"),
      source: "https://ja.wikipedia.org/wiki/ハクサイ ; https://ja.wikipedia.org/wiki/キャベツ",
      questions: [
        { id: "hakusai-cabbage-1", type: "ab", text: N("和蕪菁、小松菜是同一個物種", "カブや小松菜と同じ種"), answer: "a" },
        { id: "hakusai-cabbage-2", type: "ab", text: N("和青花菜是同一個物種", "ブロッコリーと同じ種"), answer: "b" },
        { id: "hakusai-cabbage-3", type: "choice4", text: N("下列哪一個和高麗菜是同一物種（Brassica oleracea）？", "キャベツと同じ種（Brassica oleracea）なのはどれ？"),
          options: [N("白花椰菜", "カリフラワー"), N("小松菜", "小松菜"), N("蕪菁", "カブ"), N("青江菜", "チンゲンサイ")], answer: 0 }
      ] },

    { id: "gyunyu-kakonyu",
      a: { emoji: "🥛", name: N("牛乳（日本標示「牛乳」）", "牛乳") },
      b: { emoji: "🍼", name: N("加工乳（日本標示）", "加工乳") },
      table: [
        { label: N("原料", "原料"), a: N("只有生乳（不得添加其他東西、不調整成分）", "生乳のみ（ほかの原料を加えず、成分も調整しない）"), b: N("生乳加上脫脂奶粉、奶油、鮮奶油等乳製品", "生乳に脱脂粉乳・バター・クリームなどの乳製品を加える") },
        { label: N("成分規格", "成分規格"), a: N("乳脂肪 3.0% 以上、無脂乳固形分 8.0% 以上", "乳脂肪分 3.0% 以上、無脂乳固形分 8.0% 以上"), b: N("無脂乳固形分 8.0% 以上（乳脂肪沒有下限）", "無脂乳固形分 8.0% 以上（乳脂肪分の下限なし）") },
        { label: N("依據", "根拠"), a: N("日本《乳等省令》", "乳等省令"), b: N("日本《乳等省令》", "乳等省令") }
      ],
      note: N("一句話：這是日本的分類；「牛乳」只能用生乳，「加工乳」可以加入乳製品。", "一言で：日本の分類。「牛乳」は生乳だけ、「加工乳」は乳製品を加えてよい。"),
      source: "乳及び乳製品の成分規格等に関する省令 https://laws.e-gov.go.jp/law/326M50000100052 ; https://ja.wikipedia.org/wiki/加工乳",
      questions: [
        { id: "gyunyu-kakonyu-1", type: "ab", text: N("可以加入脫脂奶粉或奶油等乳製品來製造", "脱脂粉乳やバターなどの乳製品を加えて作ってよい"), answer: "b" },
        { id: "gyunyu-kakonyu-2", type: "ab", text: N("原料只能是生乳，也不能調整成分", "原料は生乳だけで、成分の調整もできない"), answer: "a" },
        { id: "gyunyu-kakonyu-3", type: "choice4", text: N("在日本要標示為「牛乳」，乳脂肪至少要多少？", "日本で「牛乳」と表示するには、乳脂肪分は最低どれだけ必要？"),
          options: [N("1.5%", "1.5%"), N("3.0%", "3.0%"), N("0.5%", "0.5%"), N("5.0%", "5.0%")], answer: 1 }
      ] },

    { id: "chukamen-udon",
      a: { emoji: "🍜", name: N("中華麵（拉麵的麵條）", "中華麺") },
      b: { emoji: "🍲", name: N("烏龍麵（うどん）", "うどん") },
      table: [
        { label: N("基本材料", "基本の材料"), a: N("麵粉＋鹼水（かんすい）", "小麦粉＋かんすい"), b: N("麵粉＋鹽＋水", "小麦粉＋塩＋水") },
        { label: N("顏色", "色"), a: N("鹼水讓麵粉中的類黃酮變色，帶黃色", "かんすいで小麦粉のフラボノイドが変色し、黄色っぽい"), b: N("白色", "白い") },
        { label: N("風味", "風味"), a: N("鹼水帶來特有的香氣與彈性", "かんすい特有の風味とコシ"), b: N("口感柔軟有嚼勁", "もちもちとしたコシ") }
      ],
      note: N("一句話：讓拉麵成為拉麵的，是鹼水。", "一言で：ラーメンの麺を中華麺にしているのは、かんすい。"),
      source: "https://ja.wikipedia.org/wiki/中華麺 ; https://ja.wikipedia.org/wiki/かんすい",
      questions: [
        { id: "chukamen-udon-1", type: "ab", text: N("麵團裡加了鹼水（かんすい）", "生地にかんすいを加える"), answer: "a" },
        { id: "chukamen-udon-2", type: "ab", text: N("基本材料只有麵粉、鹽和水", "基本の材料は小麦粉・塩・水だけ"), answer: "b" },
        { id: "chukamen-udon-3", type: "choice4", text: N("中華麵帶黃色，主要原因是？", "中華麺が黄色っぽいおもな理由は？"),
          options: [N("鹼水讓麵粉裡的色素變黃", "かんすいで小麦粉の色素が黄色くなる"), N("加了薑黃", "ターメリックを加える"), N("用黃色的小麥品種", "黄色い品種の小麦を使う"), N("加了咖哩粉", "カレー粉を加える")], answer: 0 }
      ] },

    { id: "hojicha-genmaicha",
      a: { emoji: "🍵", name: N("焙茶（ほうじ茶）", "ほうじ茶") },
      b: { emoji: "🍚", name: N("玄米茶", "玄米茶") },
      table: [
        { label: N("做法", "作り方"), a: N("把煎茶、番茶等茶葉以大火焙炒到褐色", "煎茶や番茶などの茶葉を強火で焙じて茶色にする"), b: N("在番茶或煎茶中混入炒過的米", "番茶や煎茶に炒った米を混ぜる") },
        { label: N("外觀", "見た目"), a: N("褐色的茶葉", "茶色の茶葉"), b: N("綠色茶葉＋米粒", "緑の茶葉＋米粒") },
        { label: N("香氣", "香り"), a: N("茶葉焙炒的香氣", "茶葉を焙じた香ばしさ"), b: N("炒米的香氣", "炒った米の香ばしさ") }
      ],
      note: N("一句話：焙茶是「烤茶葉」，玄米茶是「茶葉＋炒米」。", "一言で：ほうじ茶は茶葉そのものを焙じる、玄米茶は茶葉に炒り米を混ぜる。"),
      source: "https://ja.wikipedia.org/wiki/ほうじ茶 ; https://ja.wikipedia.org/wiki/玄米茶",
      questions: [
        { id: "hojicha-genmaicha-1", type: "ab", text: N("把茶葉本身焙炒成褐色", "茶葉そのものを焙じて茶色にする"), answer: "a" },
        { id: "hojicha-genmaicha-2", type: "ab", text: N("茶葉裡混有炒過的米粒", "茶葉に炒った米粒が混ざっている"), answer: "b" }
      ] },

    { id: "satsumaimo-jagaimo",
      a: { emoji: "🍠", name: N("地瓜（番薯）", "さつまいも") },
      b: { emoji: "🥔", name: N("馬鈴薯", "じゃがいも") },
      table: [
        { label: N("科", "科"), a: N("旋花科（牽牛花的親戚）", "ヒルガオ科（アサガオの仲間）"), b: N("茄科（番茄、茄子的親戚）", "ナス科（トマト・ナスの仲間）") },
        { label: N("吃的部位", "食べる部分"), a: N("膨大的根（塊根）", "根が太ったもの（塊根）"), b: N("膨大的地下莖（塊莖）", "地下茎が太ったもの（塊茎）") },
        { label: N("注意", "注意"), a: N("沒有芽毒的問題", "芽の毒の心配はない"), b: N("芽和變綠的皮含天然毒素（龍葵鹼等），要削掉", "芽や緑色になった皮に天然毒素（ソラニン等）があり、取り除く") }
      ],
      note: N("一句話：地瓜吃的是根，馬鈴薯吃的是莖。", "一言で：さつまいもは根、じゃがいもは茎を食べている。"),
      source: "https://ja.wikipedia.org/wiki/サツマイモ ; https://ja.wikipedia.org/wiki/ジャガイモ ; 農林水産省「ジャガイモによる食中毒を予防するために」https://www.maff.go.jp/j/syouan/seisaku/solanin/",
      questions: [
        { id: "satsumaimo-jagaimo-1", type: "ab", text: N("吃的部分是膨大的根", "食べているのは根が太った部分"), answer: "a" },
        { id: "satsumaimo-jagaimo-2", type: "ab", text: N("芽和變綠的部分含天然毒素，要削掉", "芽や緑色の部分に天然毒素があり、取り除く"), answer: "b" },
        { id: "satsumaimo-jagaimo-3", type: "choice4", text: N("下列哪一種和馬鈴薯一樣是茄科？", "じゃがいもと同じナス科なのはどれ？"),
          options: [N("番茄", "トマト"), N("牛蒡", "ごぼう"), N("紅蘿蔔", "にんじん"), N("白蘿蔔", "だいこん")], answer: 0 }
      ] }
  ];
  if (typeof module !== "undefined" && module.exports) module.exports = LIST;
  if (root.PriTestChieCore && root.PriTestChieCore.registerDiff) root.PriTestChieCore.registerDiff("food", LIST);
})();
