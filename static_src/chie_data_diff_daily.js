// 生活智慧王（chie）：玩法 1 題庫「生活用品・家事」。格式見 docs/chie_game_design.md §2；出處寫在 source。
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  function N(zh, ja) { return { zh: zh, ja: ja }; }
  var LIST = [
    { id: "baking-soda-citric-acid",
      a: { emoji: "🧂", name: N("小蘇打（重曹）", "重曹") },
      b: { emoji: "🍋", name: N("檸檬酸（クエン酸）", "クエン酸") },
      table: [
        { label: N("水溶液性質", "水溶液の性質"), a: N("弱鹼性", "弱アルカリ性"), b: N("酸性", "酸性") },
        { label: N("擅長的髒汙", "得意な汚れ"), a: N("皮脂、油汙、手垢、黏膩", "皮脂・油汚れ・手あか・ぬめり"), b: N("水垢、白色水鹼（鹼性髒汙）", "水垢・白いカルキ（アルカリ性の汚れ）") },
        { label: N("注意", "注意点"), a: N("有研磨效果，素材可能被刮傷，先試小處", "研磨作用があり、素材によっては傷がつく"), b: N("水垢屬鹼性髒汙，要用酸性的檸檬酸中和才能鬆動", "水垢はアルカリ性の汚れで、酸性のクエン酸で中和してゆるめる") }
      ],
      note: N("一句話：油汙找小蘇打，水垢找檸檬酸。", "一言で：油汚れは重曹、水垢はクエン酸。"),
      source: "https://nlab.itmedia.co.jp/cont/articles/3274195/ ; https://www.athome.co.jp/contents/for-buyers/buyers-kurashi/citric-acid/",
      questions: [
        { id: "baking-soda-citric-acid-1", type: "ab", text: N("溶於水呈弱鹼性，擅長清皮脂與油汙", "水に溶かすと弱アルカリ性で、皮脂や油汚れが得意"), answer: "a" },
        { id: "baking-soda-citric-acid-2", type: "ab", text: N("擅長清除水垢與白色水鹼", "水垢や白いカルキ汚れが得意"), answer: "b" },
        { id: "baking-soda-citric-acid-3", type: "choice4", text: N("水垢的主要來源是水中的什麼？", "水垢のもとになるのは水道水中の何？"),
          options: [N("油脂", "油脂"), N("礦物質（鈣、鎂等）", "ミネラル（カルシウム・マグネシウムなど）"), N("蛋白質", "たんぱく質"), N("澱粉", "でんぷん")], answer: 1 }
      ] },

    { id: "pe-wrap-pvdc-wrap",
      a: { emoji: "🧻", name: N("PVDC 保鮮膜（聚偏二氯乙烯）", "塩化ビニリデン製ラップ") },
      b: { emoji: "🥬", name: N("PE 保鮮膜（聚乙烯）", "ポリエチレン製ラップ") },
      table: [
        { label: N("阻隔性", "バリア性"), a: N("不易透過氧氣與水蒸氣，鎖水保鮮", "酸素や水蒸気を通しにくい"), b: N("阻隔與密著度不如 PVDC，與蔬菜等需呼吸的食材合得來", "密着度は劣るが、野菜など呼吸が必要なものと相性がよい") },
        { label: N("耐熱溫度標示", "耐熱温度の表示"), a: N("140℃", "140℃"), b: N("製品而異，約 110℃ 的標示也有", "製品により異なる（約110℃表示のものも）") },
        { label: N("塑化劑", "可塑剤"), a: N("使用塑化劑讓樹脂變軟", "樹脂を柔らかくする可塑剤を使う"), b: N("單層品不使用塑化劑", "単層のものは可塑剤を使わない") }
      ],
      note: N("一句話：PVDC 阻隔力強、PE 不含塑化劑；微波時都別讓膜直接貼到油多的食物。", "一言で：PVDCはバリア性が高く、PEは可塑剤なし。電子レンジでは油分の多い食品にラップを直接触れさせない。"),
      source: "https://www.fsc.go.jp/sonota/factsheets/factsheets_wrapfilm_140331.pdf ; https://osusume.mynavi.jp/articles/278/",
      questions: [
        { id: "pe-wrap-pvdc-wrap-1", type: "ab", text: N("不易透過氧氣與水蒸氣，鎖水保鮮效果高", "酸素や水蒸気を通しにくく、みずみずしさを保ちやすい"), answer: "a" },
        { id: "pe-wrap-pvdc-wrap-2", type: "ab", text: N("單層製品不使用塑化劑", "単層のものは可塑剤を使わない"), answer: "b" },
        { id: "pe-wrap-pvdc-wrap-3", type: "choice4", text: N("PVDC 保鮮膜的耐熱溫度一般標示為幾℃？", "塩化ビニリデン製ラップの耐熱温度表示は？"),
          options: [N("80℃", "80℃"), N("110℃", "110℃"), N("140℃", "140℃"), N("200℃", "200℃")], answer: 2 }
      ] },

    { id: "chlorine-bleach-oxygen-bleach",
      a: { emoji: "🧴", name: N("氯系漂白水", "塩素系漂白剤") },
      b: { emoji: "🧼", name: N("氧系漂白劑", "酸素系漂白剤") },
      table: [
        { label: N("主成分", "主成分"), a: N("次氯酸鈉", "次亜塩素酸ナトリウム"), b: N("過碳酸鈉、過氧化氫等", "過炭酸ナトリウム・過酸化水素など") },
        { label: N("擅長", "得意なこと"), a: N("漂白、殺菌除霉", "脱色・除菌・カビ取り"), b: N("去漬、除臭", "シミ落とし・消臭") },
        { label: N("彩色衣物", "色柄物"), a: N("會褪色，只能用於白色衣物", "色落ちするため白物のみ"), b: N("彩色、花紋衣物也能用", "色柄物にも使える") }
      ],
      note: N("一句話：氯系力道強但只能漂白，氧系溫和、彩色衣物也能用。", "一言で：塩素系は強力だが白物向き、酸素系は色柄物にも使える。"),
      source: "https://www.caa.go.jp/policies/policy/representation/household_goods/guide/zakka/zakka_31.html ; https://jsite.mhlw.go.jp/nara-roudoukyoku/content/contents/002499307.pdf",
      questions: [
        { id: "chlorine-bleach-oxygen-bleach-1", type: "ab", text: N("用在彩色衣物上會褪色，一般只用於白色衣物", "色柄物に使うと色落ちするため、一般に白物だけに使う"), answer: "a" },
        { id: "chlorine-bleach-oxygen-bleach-2", type: "ab", text: N("一般也可以用在彩色、花紋的衣物上", "一般に色柄物にも使える"), answer: "b" },
        { id: "chlorine-bleach-oxygen-bleach-3", type: "choice4", text: N("氯系漂白劑的主成分是？", "塩素系漂白剤の主成分は？"),
          options: [N("過碳酸鈉", "過炭酸ナトリウム"), N("小蘇打", "重曹"), N("檸檬酸", "クエン酸"), N("次氯酸鈉", "次亜塩素酸ナトリウム")], answer: 3 }
      ] },

    { id: "softener-detergent",
      a: { emoji: "🌸", name: N("柔軟精", "柔軟剤") },
      b: { emoji: "🫧", name: N("洗衣精", "洗濯用洗剤") },
      table: [
        { label: N("角色", "役割"), a: N("衣物的「整理劑」（NITE 歸類為衣物用柔軟整理劑）", "衣料の「仕上げ剤」（NITEの分類は衣料用柔軟仕上げ剤）"), b: N("洗掉髒汙", "汚れを落とす") },
        { label: N("主成分", "主成分"), a: N("界面活性劑系多為陽離子界面活性劑", "界面活性剤系は陽イオン（カチオン）界面活性剤が主成分"), b: N("包住皮脂使其溶於水的界面活性劑", "皮脂汚れを包んで水に溶かす界面活性剤") },
        { label: N("作用方式", "はたらき"), a: N("覆在纖維表面，減少纖維間摩擦而變柔軟", "繊維表面を覆い、摩擦を減らして柔らかくする"), b: N("把汙垢從纖維上帶走", "汚れを繊維から引き離して流す") }
      ],
      note: N("一句話：洗衣精負責洗，柔軟精負責「修飾」。", "一言で：洗剤は洗う、柔軟剤は仕上げる。"),
      source: "https://www.pref.nara.jp/secure/196393/R5.6.6.HP.pdf ; https://www.nite.go.jp/data/000097447.pdf",
      questions: [
        { id: "softener-detergent-1", type: "ab", text: N("附著在纖維表面，讓衣物變柔軟", "繊維の表面に付いて、衣類を柔らかくする"), answer: "a" },
        { id: "softener-detergent-2", type: "ab", text: N("主要工作是洗掉皮脂等髒汙", "皮脂汚れなどを洗い落とすのが主な役目"), answer: "b" },
        { id: "softener-detergent-3", type: "choice4", text: N("界面活性劑系柔軟精的主成分是哪一類？", "界面活性剤系の柔軟剤の主成分はどれ？"),
          options: [N("陽離子（カチオン）界面活性劑", "陽イオン（カチオン）界面活性剤"), N("陰離子界面活性劑", "陰イオン界面活性剤"), N("非離子界面活性劑", "非イオン界面活性剤"), N("兩性界面活性劑", "両性界面活性剤")], answer: 0 }
      ] },

    { id: "alkaline-manganese-battery",
      a: { emoji: "🔋", name: N("鹼性乾電池", "アルカリ乾電池") },
      b: { emoji: "⏰", name: N("錳乾電池", "マンガン乾電池") },
      table: [
        { label: N("電解液", "電解液"), a: N("氫氧化鉀水溶液", "水酸化カリウム水溶液"), b: N("弱酸性的氯化鋅等", "弱酸性の塩化亜鉛など") },
        { label: N("負極的鋅", "負極の亜鉛"), a: N("使用反應性高的鋅粉", "表面積が広く反応性の高い亜鉛粉末を使う"), b: N("鋅作為容器（內裝罐）", "亜鉛を内装缶（容器）として使う") },
        { label: N("電流", "電流"), a: N("可取出較大的電流，容量也較大", "大きな電流を取り出せ、容量も大きい"), b: N("適合小電流、斷續使用", "小さな電流を断続的に流す用途向き") },
        { label: N("適合機器", "向く機器"), a: N("收音機、遙控車、LED 手電筒等", "ラジオ・ラジコン・LED懐中電灯など"), b: N("遙控器、廚房計時器等", "リモコン・キッチンタイマーなど") }
      ],
      note: N("一句話：耗電的用鹼性，遙控器這類小電流用錳也行。", "一言で：電気を使う機器はアルカリ、リモコンなど小電流ならマンガンでも。"),
      source: "https://panasonic.jp/life/housework/100075.html ; https://www.nojima.co.jp/support/koneta/125001/",
      questions: [
        { id: "alkaline-manganese-battery-1", type: "ab", text: N("電解液用氫氧化鉀水溶液，能取出較大電流", "電解液に水酸化カリウム水溶液を使い、大きな電流を取り出せる"), answer: "a" },
        { id: "alkaline-manganese-battery-2", type: "ab", text: N("電解液以弱酸性的氯化鋅等為主", "電解液は弱酸性の塩化亜鉛などが中心"), answer: "b" },
        { id: "alkaline-manganese-battery-3", type: "choice4", text: N("鹼性乾電池的負極，使用的是哪種形態的鋅？", "アルカリ乾電池の負極に使われる亜鉛の形は？"),
          options: [N("鋅罐（容器）", "亜鉛缶（容器）"), N("鋅線", "亜鉛線"), N("鋅粉末", "亜鉛粉末"), N("鋅箔", "亜鉛箔")], answer: 2 }
      ] },

    { id: "led-bulb-fluorescent",
      a: { emoji: "💡", name: N("LED 燈泡", "LED電球") },
      b: { emoji: "🔆", name: N("螢光燈", "蛍光灯") },
      table: [
        { label: N("發光原理", "発光のしくみ"), a: N("以 LED 晶片發光", "LED（発光ダイオード）が光る"), b: N("以水銀蒸氣與螢光物質把紫外線轉成可見光", "水銀蒸気と蛍光物質で紫外線を可視光に変える") },
        { label: N("水銀", "水銀"), a: N("不使用，廢棄較容易", "使用しないため廃棄が比較的容易"), b: N("使用水銀", "水銀を使用する") },
        { label: N("壽命（參考）", "寿命（目安）"), a: N("約 4 萬小時", "約4万時間"), b: N("約 6,000〜12,000 小時", "約6,000〜1.2万時間") }
      ],
      note: N("一句話：LED 不含水銀、壽命更長；螢光燈靠水銀蒸氣發光。", "一言で：LEDは水銀不使用で長寿命、蛍光灯は水銀蒸気を使う。"),
      source: "https://www.irisohyama.co.jp/b2b/itrends/articles/2709/ ; https://www.irisohyama.co.jp/b2b/itrends/articles/2318/",
      questions: [
        { id: "led-bulb-fluorescent-1", type: "ab", text: N("不使用水銀", "水銀を使っていない"), answer: "a" },
        { id: "led-bulb-fluorescent-2", type: "ab", text: N("利用水銀蒸氣與螢光物質，把紫外線轉成可見光", "水銀蒸気と蛍光物質で、紫外線を可視光に変えて光る"), answer: "b" },
        { id: "led-bulb-fluorescent-3", type: "choice4", text: N("一般 LED 燈泡的壽命標示約是多久？", "LED電球の寿命の目安は？"),
          options: [N("約 1,000 小時", "約1,000時間"), N("約 4 萬小時", "約4万時間"), N("約 40 萬小時", "約40万時間"), N("約 400 萬小時", "約400万時間")], answer: 1 }
      ] },

    { id: "wool-cashmere",
      a: { emoji: "🐑", name: N("羊毛（ウール）", "ウール（羊毛）") },
      b: { emoji: "🐐", name: N("喀什米爾（カシミヤ）", "カシミヤ") },
      table: [
        { label: N("來源動物", "由来の動物"), a: N("綿羊", "羊"), b: N("喀什米爾山羊", "カシミヤ山羊") },
        { label: N("取材", "取る部分"), a: N("羊毛", "羊の毛"), b: N("覆蓋全身的粗毛底下的細軟絨毛", "全身を覆う粗い毛の下の細かい産毛") },
        { label: N("纖維直徑（參考）", "繊維の直径（目安）"), a: N("約 19〜24 微米", "約19〜24ミクロン"), b: N("約 14〜16 微米", "約14〜16ミクロン") }
      ],
      note: N("一句話：羊毛來自綿羊，喀什米爾來自山羊的細絨，所以更細軟。", "一言で：ウールは羊、カシミヤは山羊の産毛。その分、細くて柔らか。"),
      source: "https://www.britannica.com/topic/cashmere ; https://precious.jp/articles/-/2974",
      questions: [
        { id: "wool-cashmere-1", type: "ab", text: N("取自山羊底層的細軟絨毛", "山羊の下毛にあたる細かい産毛から取る"), answer: "b" },
        { id: "wool-cashmere-2", type: "ab", text: N("取自綿羊的毛", "羊の毛から取る"), answer: "a" },
        { id: "wool-cashmere-3", type: "choice4", text: N("喀什米爾纖維的直徑，大約是多少？", "カシミヤ繊維の直径はおよそ？"),
          options: [N("約 1 微米", "約1ミクロン"), N("約 15 微米", "約15ミクロン"), N("約 50 微米", "約50ミクロン"), N("約 150 微米", "約150ミクロン")], answer: 1 }
      ] },

    { id: "cotton-linen",
      a: { emoji: "☁️", name: N("棉", "綿") },
      b: { emoji: "🌿", name: N("麻", "麻") },
      table: [
        { label: N("取自植物的哪裡", "植物のどこから"), a: N("棉花的種子（種子纖維）", "綿花の種子（種子繊維）"), b: N("莖的皮（韌皮纖維）", "茎の皮（靭皮繊維）") },
        { label: N("纖維長度", "繊維の長さ"), a: N("較短", "麻より短い"), b: N("比棉長", "綿より長い") },
        { label: N("品質標示", "品質表示"), a: N("標示為「綿」", "「綿」と表示"), b: N("「麻」僅限亞麻與苧麻", "「麻」と表示できるのは亜麻と苧麻に限る") }
      ],
      note: N("一句話：棉長在種子上，麻取自莖皮；標示「麻」只限亞麻與苧麻。", "一言で：綿は種子、麻は茎の皮。「麻」表示は亜麻と苧麻だけ。"),
      source: "https://www.caa.go.jp/policies/policy/representation/household_goods/guide/fiber/fiber_term.html ; https://www.asahi-kasei.co.jp/fibers/bemberg/pdf/archives/detail.pdf",
      questions: [
        { id: "cotton-linen-1", type: "ab", text: N("取自植物種子上的纖維", "植物の種子についた繊維から取る"), answer: "a" },
        { id: "cotton-linen-2", type: "ab", text: N("取自植物莖的皮（韌皮）", "植物の茎の皮（靭皮）から取る"), answer: "b" },
        { id: "cotton-linen-3", type: "choice4", text: N("依家庭用品品質表示法，衣物上可以標示「麻」的是哪兩種？", "家庭用品品質表示法で、「麻」と表示できるのはどの2種？"),
          options: [N("黃麻與大麻", "ジュートと大麻"), N("劍麻與蕉麻", "サイザル麻とマニラ麻"), N("亞麻與苧麻", "亜麻と苧麻"), N("竹與蘆葦", "竹と葦")], answer: 2 }
      ] },

    { id: "nonstick-pan-iron-pan",
      a: { emoji: "🍳", name: N("不沾鍋（氟素樹脂加工）", "フッ素樹脂加工フライパン") },
      b: { emoji: "⚫", name: N("鐵鍋", "鉄のフライパン") },
      table: [
        { label: N("表面", "表面"), a: N("樹脂塗層", "フッ素樹脂のコーティング"), b: N("沒有表面加工", "表面加工がない") },
        { label: N("耐用面", "耐久面"), a: N("怕空燒、金屬鏟刮、熱鍋急冷", "空焚き・金属ヘラ・熱い鍋の急冷に弱い"), b: N("沒有塗層，不會剝落，可以長久使用", "表面加工がない分はがれず、長く使える") },
        { label: N("底材", "本体の素材"), a: N("多為導熱佳的鋁合金", "熱伝導のよいアルミ合金が多い"), b: N("鐵", "鉄") }
      ],
      note: N("一句話：不沾鍋怕空燒與金屬鏟，鐵鍋沒塗層所以不會剝落。", "一言で：フッ素加工は空焚きと金属ヘラに弱く、鉄は剥がれる心配がない。"),
      source: "https://news.livedoor.com/article/detail/26291476/ ; https://president.jp/articles/-/86732",
      questions: [
        { id: "nonstick-pan-iron-pan-1", type: "ab", text: N("空燒或用金屬鏟會傷到表面塗層", "空焚きや金属ヘラでコーティングが傷みやすい"), answer: "a" },
        { id: "nonstick-pan-iron-pan-2", type: "ab", text: N("表面沒有塗層，所以不會有塗層剝落的問題", "表面にコーティングがないので、はがれる心配がない"), answer: "b" },
        { id: "nonstick-pan-iron-pan-3", type: "choice4", text: N("氟素樹脂加工的平底鍋，底材多半是？", "フッ素樹脂加工フライパンの本体に多い素材は？"),
          options: [N("木頭", "木"), N("玻璃", "ガラス"), N("鋁合金", "アルミ合金"), N("純金", "純金")], answer: 2 }
      ] },

    { id: "touki-jiki",
      a: { emoji: "🏺", name: N("陶器", "陶器") },
      b: { emoji: "🍽️", name: N("瓷器（磁器）", "磁器") },
      table: [
        { label: N("主原料", "主原料"), a: N("陶土（黏土）", "陶土（粘土）"), b: N("陶石（石粉）", "陶石（石の粉）") },
        { label: N("吸水性", "吸水性"), a: N("胎體有吸水性", "素地に吸水性がある"), b: N("幾乎不吸水", "吸水性がない") },
        { label: N("透光性", "透光性"), a: N("不透光", "光を通さない"), b: N("薄處可透光", "薄いと光を通す") }
      ],
      note: N("一句話：陶器是黏土燒的、會吸水；瓷器是石粉高溫燒的、不吸水。", "一言で：陶器は粘土で吸水あり、磁器は陶石で高温焼成され吸水しない。"),
      source: "https://furunavi.jp/discovery/staff_blog/202503-pottery_porcelain/ ; https://www.pref.nagasaki.jp/yogyo/yakimono/pdf/03dekirumade.pdf",
      questions: [
        { id: "touki-jiki-1", type: "ab", text: N("胎體有吸水性，也不透光", "素地に吸水性があり、光も通さない"), answer: "a" },
        { id: "touki-jiki-2", type: "ab", text: N("主原料是陶石，高溫燒成後幾乎不吸水", "主原料は陶石で、高温で焼き締まって吸水しない"), answer: "b" },
        { id: "touki-jiki-3", type: "choice4", text: N("陶器的主要原料是？", "陶器の主な原料は？"),
          options: [N("陶土（黏土）", "陶土（粘土）"), N("陶石", "陶石"), N("玻璃砂", "ガラス砂"), N("金屬粉", "金属粉")], answer: 0 }
      ] },

    { id: "bandage-hydrocolloid",
      a: { emoji: "🩹", name: N("一般 OK 繃（標準型）", "一般の絆創膏（標準タイプ）") },
      b: { emoji: "💧", name: N("水膠體 OK 繃（濕潤療法型）", "ハイドロコロイド絆創膏（湿潤療法タイプ）") },
      table: [
        { label: N("墊子", "パッド"), a: N("附在膠帶上的不織布墊", "テープに不織布のパッドが付いた形"), b: N("吸收傷口滲出液後會膠狀化、變白膨起的水膠體墊", "浸出液を吸ってゲル化し、白くふくらむパッド") },
        { label: N("概念", "考え方"), a: N("保護傷口的標準款", "傷口を覆って保護する標準タイプ"), b: N("維持適合傷口癒合的濕潤環境", "傷を治すのに適した湿潤環境をつくる") },
        { label: N("分類", "分類"), a: N("屬「標準型」（另有液體型、濕潤療法型）", "「標準タイプ」（ほかに液体タイプ・湿潤療法タイプがある）"), b: N("屬「濕潤療法型」", "「湿潤療法タイプ」にあたる") }
      ],
      note: N("一句話：水膠體 OK 繃是會吸滲出液、營造濕潤環境的那一種。", "一言で：ハイドロコロイドは浸出液を吸って湿潤環境をつくるタイプ。"),
      source: "https://www.kusurinomadoguchi.com/column/?p=12217 ; https://dime.jp/genre/1620777/2/",
      questions: [
        { id: "bandage-hydrocolloid-1", type: "ab", text: N("墊子吸收滲出液後，會變成膠狀、白白地膨起來", "パッドが浸出液を吸ってゲル状になり、白くふくらむ"), answer: "b" },
        { id: "bandage-hydrocolloid-2", type: "ab", text: N("墊子是附在膠帶上的不織布墊", "テープに不織布のパッドが付いた形をしている"), answer: "a" },
        { id: "bandage-hydrocolloid-3", type: "choice4", text: N("水膠體 OK 繃屬於哪一種療法的用品？", "ハイドロコロイド絆創膏は、どの考え方に基づくもの？"),
          options: [N("乾燥療法", "乾燥療法"), N("溫熱療法", "温熱療法"), N("冷卻療法", "冷却療法"), N("濕潤療法", "湿潤療法")], answer: 3 }
      ] },

    { id: "spf-pa",
      a: { emoji: "☀️", name: N("SPF", "SPF") },
      b: { emoji: "➕", name: N("PA", "PA") },
      table: [
        { label: N("防禦對象", "防ぐ紫外線"), a: N("UVB（造成曬紅、日曬）", "UVB（赤くなる日焼け）"), b: N("UVA（深入肌膚、與皺紋鬆弛有關）", "UVA（肌の奥に届き、しわやたるみにつながる）") },
        { label: N("表示方式", "表示"), a: N("數字，最大標示為 SPF50+", "数値。最大表示はSPF50+"), b: N("用「+」的數量表示，最高 PA++++", "「+」の数で表示。最高はPA++++") }
      ],
      note: N("一句話：SPF 看 UVB（曬紅），PA 看 UVA（深層）。", "一言で：SPFはUVB（赤み）、PAはUVA（肌の奥）の目安。"),
      source: "https://www.env.go.jp/chemi/uv/uv_pdf/03.pdf ; https://corp.shiseido.com/jp/releimg/2250-j.pdf",
      questions: [
        { id: "spf-pa-1", type: "ab", text: N("是防禦 UVB（曬紅）的指標，數字最大標示為 50+", "UVB（赤くなる日焼け）を防ぐ指標で、数値の最大表示は50+"), answer: "a" },
        { id: "spf-pa-2", type: "ab", text: N("用「+」的數量來表示防禦 UVA 的程度", "「+」の数でUVAを防ぐ程度を表す"), answer: "b" },
        { id: "spf-pa-3", type: "choice4", text: N("日本 PA 指標的最高標示是？", "日本のPA表示で最高のものは？"),
          options: [N("PA+", "PA+"), N("PA++", "PA++"), N("PA+++", "PA+++"), N("PA++++", "PA++++")], answer: 3 }
      ] },

    { id: "cellophane-masking-tape",
      a: { emoji: "📎", name: N("透明膠帶（セロハンテープ）", "セロハンテープ") },
      b: { emoji: "🎀", name: N("紙膠帶（マスキングテープ）", "マスキングテープ") },
      table: [
        { label: N("基材", "基材"), a: N("玻璃紙（纖維素）薄膜；近年也有 OPP（聚丙烯）製", "セロハン（セルロース）。近年はOPP製もある"), b: N("和紙為主（養生用也有紙或塑膠）", "和紙が一般的（養生用は紙やビニールも）") },
        { label: N("黏著", "粘着力"), a: N("黏著力強、用於貼合與封口", "しっかり貼り付ける"), b: N("黏著力弱，好撕、可暫時固定", "粘着力が弱く、はがしやすく仮止めにも使われる") },
        { label: N("原本用途", "もともとの用途"), a: N("一般事務、貼合", "文具としての接着"), b: N("塗裝時保護不想塗到的部分", "塗装時などに作業箇所以外を保護") }
      ],
      note: N("一句話：紙膠帶原本是塗裝時的遮蔽膠帶，黏性較弱、好撕。", "一言で：マスキングテープは塗装の養生用が原点で、粘着が弱くはがしやすい。"),
      source: "https://ja.wikipedia.org/wiki/マスキングテープ ; https://zatsuneta.com/archives/004641.html",
      questions: [
        { id: "cellophane-masking-tape-1", type: "ab", text: N("基材以和紙為主，黏著力弱、容易撕下", "基材は和紙が一般的で、粘着力が弱くはがしやすい"), answer: "b" },
        { id: "cellophane-masking-tape-2", type: "ab", text: N("基材是玻璃紙（纖維素）薄膜，近年也有 OPP 製的", "基材はセロハン（セルロース）で、近年はOPP製のものもある"), answer: "a" },
        { id: "cellophane-masking-tape-3", type: "choice4", text: N("紙膠帶原本的用途是？", "マスキングテープがもともと使われていた用途は？"),
          options: [N("包裝禮物", "ギフトの包装"), N("電線絕緣", "電線の絶縁"), N("塗裝時保護不想塗到的地方", "塗装時に塗らない部分を保護する"), N("貼郵票", "切手を貼る")], answer: 2 }
      ] },

    { id: "pencil-hb-2b",
      a: { emoji: "✏️", name: N("HB 鉛筆", "HBの鉛筆") },
      b: { emoji: "🖋️", name: N("2B 鉛筆", "2Bの鉛筆") },
      table: [
        { label: N("筆芯硬度", "芯の硬さ"), a: N("較硬", "硬め"), b: N("較軟", "柔らかめ") },
        { label: N("字跡顏色", "色の濃さ"), a: N("較淡", "淡め"), b: N("較濃", "濃いめ") },
        { label: N("構成", "芯の成分"), a: N("石墨與黏土混合（黏土比例越高越硬）", "黒鉛と粘土の混合"), b: N("石墨與黏土混合（石墨比例較高）", "黒鉛と粘土の混合（黒鉛が多め）") }
      ],
      note: N("一句話：H 系硬而淡、B 系軟而濃，2B 比 HB 更軟更濃。", "一言で：H系は硬く淡く、B系は柔らかく濃い。2BはHBより柔らかく濃い。"),
      source: "https://yomuno.jp/posts/135638 ; https://www.bcnretail.com/market/detail/20241112_467928.html",
      questions: [
        { id: "pencil-hb-2b-1", type: "ab", text: N("兩者相比，筆芯較硬、字跡較淡", "二つを比べると、芯が硬く、字は淡め"), answer: "a" },
        { id: "pencil-hb-2b-2", type: "ab", text: N("兩者相比，筆芯較軟、字跡較濃", "二つを比べると、芯が柔らかく、字は濃いめ"), answer: "b" },
        { id: "pencil-hb-2b-3", type: "choice4", text: N("依 JIS 規格，鉛筆芯的硬度共有幾個等級（6B〜9H）？", "JIS規格で、鉛筆の芯の硬度（6B〜9H）は何種類？"),
          options: [N("7 種", "7種類"), N("12 種", "12種類"), N("17 種", "17種類"), N("25 種", "25種類")], answer: 2 }
      ] },

    { id: "zero-calorie-low-calorie",
      a: { emoji: "0️⃣", name: N("零卡（ゼロ／ノンカロリー）", "カロリーゼロ（ノンカロリー）") },
      b: { emoji: "🔽", name: N("低卡（低カロリー）", "低カロリー") },
      table: [
        { label: N("飲料的標準（每 100ml）", "飲料の基準（100mlあたり）"), a: N("未滿 5kcal", "5kcal未満"), b: N("20kcal 以下", "20kcal以下") },
        { label: N("一般食品（每 100g）", "食品の基準（100gあたり）"), a: N("未滿 5kcal", "5kcal未満"), b: N("40kcal 以下", "40kcal以下") },
        { label: N("表示類型", "表示の種類"), a: N("「不含」的表示", "「含まない旨」の表示"), b: N("「低」的表示", "「低い旨」の表示") }
      ],
      note: N("一句話：零卡≠剛好 0，只是每 100ml 未滿 5kcal；低卡則是 20kcal 以下。", "一言で：ゼロは「ぴったり0」ではなく100mlあたり5kcal未満。低カロリーは20kcal以下。"),
      source: "https://www.city.kitakyushu.lg.jp/files/000881518.pdf ; https://www.pref.osaka.lg.jp/shokuhin/prcessed_food/nutritional_value.html",
      questions: [
        { id: "zero-calorie-low-calorie-1", type: "ab", text: N("飲料的標示門檻是每 100ml「未滿 5kcal」", "飲料の表示基準が100mlあたり「5kcal未満」"), answer: "a" },
        { id: "zero-calorie-low-calorie-2", type: "ab", text: N("飲料的標示門檻是每 100ml「20kcal 以下」", "飲料の表示基準が100mlあたり「20kcal以下」"), answer: "b" },
        { id: "zero-calorie-low-calorie-3", type: "choice4", text: N("一般食品標示「低熱量」，每 100g 的標準是？", "食品（固形）で「低カロリー」と表示できる、100gあたりの基準は？"),
          options: [N("4kcal 以下", "4kcal以下"), N("40kcal 以下", "40kcal以下"), N("140kcal 以下", "140kcal以下"), N("400kcal 以下", "400kcal以下")], answer: 1 }
      ] },

    { id: "sesqui-jusou",
      a: { emoji: "🧴", name: N("倍半碳酸鈉（セスキ炭酸ソーダ）", "セスキ炭酸ソーダ") },
      b: { emoji: "🧂", name: N("小蘇打（重曹）", "重曹") },
      table: [
        { label: N("成分", "成分"), a: N("碳酸鈉與碳酸氫鈉的複鹽", "炭酸ナトリウムと炭酸水素ナトリウムの複塩"), b: N("碳酸氫鈉", "炭酸水素ナトリウム") },
        { label: N("鹼性（1% 水溶液）", "アルカリ性（1% 水溶液）"), a: N("pH 約 9.8，較強", "pH 約 9.8 とやや強め"), b: N("pH 約 8.2，較弱", "pH 約 8.2 と弱め") },
        { label: N("溶解度", "溶けやすさ"), a: N("易溶於水，適合做成噴霧", "水に溶けやすく、スプレーにしやすい"), b: N("不易溶，粉粒可當研磨劑", "溶けにくく、粒がクレンザー（研磨）になる") },
        { label: N("食用", "食用"), a: N("清潔用品，不食用", "掃除用で、食用にはしない"), b: N("有食品級產品（膨鬆劑等）", "食品用のもの（ふくらし粉など）がある") }
      ],
      note: N("一句話：油汙用鹼性較強、好溶的倍半碳酸鈉；要磨一磨就用小蘇打。", "一言で：油汚れにはアルカリが強く溶けやすいセスキ、こすり洗いには重曹。"),
      source: "https://ja.wikipedia.org/wiki/セスキ炭酸ナトリウム ; https://ja.wikipedia.org/wiki/炭酸水素ナトリウム",
      questions: [
        { id: "sesqui-jusou-1", type: "ab", text: N("鹼性較強，1% 水溶液 pH 約 9.8", "アルカリ性がやや強く、1% 水溶液で pH 約 9.8"), answer: "a" },
        { id: "sesqui-jusou-2", type: "ab", text: N("不易溶於水，粉粒可以當研磨劑刷洗", "水に溶けにくく、粒をクレンザーとして使える"), answer: "b" },
        { id: "sesqui-jusou-3", type: "choice4", text: N("倍半碳酸鈉的成分是？", "セスキ炭酸ソーダの成分は？"),
          options: [N("碳酸鈉與碳酸氫鈉的複鹽", "炭酸ナトリウムと炭酸水素ナトリウムの複塩"), N("氫氧化鈉", "水酸化ナトリウム"), N("檸檬酸", "クエン酸"), N("次氯酸鈉", "次亜塩素酸ナトリウム")], answer: 0 }
      ] },

    { id: "silicagel-quicklime",
      a: { emoji: "💎", name: N("矽膠乾燥劑（シリカゲル）", "シリカゲル") },
      b: { emoji: "🪨", name: N("生石灰乾燥劑（氧化鈣）", "生石灰（酸化カルシウム）") },
      table: [
        { label: N("遇到水", "水にぬれると"), a: N("吸濕，但幾乎不發熱", "吸湿するが、ほとんど発熱しない"), b: N("與水反應並發出高熱", "水と反応して高い熱を出す") },
        { label: N("再生", "再生"), a: N("加熱烘乾後可以重複使用", "加熱して乾かせば繰り返し使える"), b: N("吸水後變成氫氧化鈣（消石灰），不能直接再用", "吸水すると水酸化カルシウム（消石灰）になり、そのままでは再生できない") },
        { label: N("注意", "注意"), a: N("化學性質穩定", "化学的に安定"), b: N("弄濕可能燙傷或起火，入眼會傷害眼睛", "ぬれると発熱でやけどや発火のおそれ、目に入ると危険") }
      ],
      note: N("一句話：矽膠是「吸住水」，生石灰是「和水起反應」。", "一言で：シリカゲルは水を吸着するだけ、生石灰は水と化学反応する。"),
      source: "https://ja.wikipedia.org/wiki/シリカゲル ; https://ja.wikipedia.org/wiki/酸化カルシウム",
      questions: [
        { id: "silicagel-quicklime-1", type: "ab", text: N("遇到水會起反應並發出高熱", "水と反応して高い熱を出す"), answer: "b" },
        { id: "silicagel-quicklime-2", type: "ab", text: N("加熱烘乾就能再生、重複使用", "加熱して乾かせば再生して繰り返し使える"), answer: "a" },
        { id: "silicagel-quicklime-3", type: "choice4", text: N("生石灰乾燥劑弄濕時，最需要注意的危險是？", "生石灰の乾燥剤がぬれたとき、最も注意すべき危険は？"),
          options: [N("發熱（燙傷、起火）", "発熱（やけど・発火）"), N("變成強酸", "強い酸になる"), N("結冰", "凍る"), N("發出強光", "強い光を出す")], answer: 0 }
      ] },

    { id: "nimh-alkaline",
      a: { emoji: "🔋", name: N("鎳氫充電電池", "ニッケル水素電池") },
      b: { emoji: "🔋", name: N("鹼性乾電池", "アルカリ乾電池") },
      table: [
        { label: N("標稱電壓", "公称電圧"), a: N("1.2V", "1.2V"), b: N("1.5V", "1.5V") },
        { label: N("充電", "充電"), a: N("可以充電重複使用（二次電池）", "充電して繰り返し使える（二次電池）"), b: N("不能充電（一次電池），充電可能漏液或破裂", "充電できない（一次電池）。充電すると液漏れや破裂のおそれ") }
      ],
      note: N("一句話：鎳氫電池能充電但電壓 1.2V，鹼性電池 1.5V 用完就丟。", "一言で：ニッケル水素は充電できて 1.2V、アルカリは使い切りで 1.5V。"),
      source: "https://ja.wikipedia.org/wiki/ニッケル・水素充電池 ; https://ja.wikipedia.org/wiki/アルカリマンガン乾電池",
      questions: [
        { id: "nimh-alkaline-1", type: "ab", text: N("標稱電壓是 1.2V", "公称電圧は 1.2V"), answer: "a" },
        { id: "nimh-alkaline-2", type: "ab", text: N("用完即丟，不能充電", "使い切りで、充電できない"), answer: "b" },
        { id: "nimh-alkaline-3", type: "choice4", text: N("鹼性乾電池的標稱電壓是？", "アルカリ乾電池の公称電圧は？"),
          options: [N("1.2V", "1.2V"), N("1.5V", "1.5V"), N("3.0V", "3.0V"), N("9V", "9V")], answer: 1 }
      ] },

    { id: "ih-gas",
      a: { emoji: "⚡", name: N("IH 電磁爐", "IH クッキングヒーター") },
      b: { emoji: "🔥", name: N("瓦斯爐", "ガスコンロ") },
      table: [
        { label: N("加熱方式", "加熱のしくみ"), a: N("電磁感應讓鍋子本身發熱", "電磁誘導で鍋そのものを発熱させる"), b: N("燃燒瓦斯，用火焰從外面加熱", "ガスを燃やし、炎で外から加熱する") },
        { label: N("可用的鍋", "使える鍋"), a: N("要用鐵、部分不鏽鋼等 IH 對應的鍋；一般陶鍋、玻璃鍋不能用", "鉄や一部のステンレスなど IH 対応の鍋。一般の土鍋やガラス鍋は使えない"), b: N("多數材質都能用", "ほとんどの材質が使える") },
        { label: N("火焰", "炎"), a: N("沒有火焰", "炎が出ない"), b: N("有火焰", "炎が出る") }
      ],
      note: N("一句話：IH 是讓鍋子自己發熱，所以鍋子要選對材質。", "一言で：IH は鍋自体が発熱するので、鍋の材質を選ぶ。"),
      source: "https://ja.wikipedia.org/wiki/電磁調理器",
      questions: [
        { id: "ih-gas-1", type: "ab", text: N("讓鍋子本身發熱來加熱", "鍋そのものを発熱させて加熱する"), answer: "a" },
        { id: "ih-gas-2", type: "ab", text: N("一般的陶鍋（非 IH 專用）也能直接放上去加熱", "一般の土鍋（IH 対応ではないもの）もそのまま使える"), answer: "b" },
        { id: "ih-gas-3", type: "choice4", text: N("IH 電磁爐的加熱原理是？", "IH の加熱のしくみは？"),
          options: [N("電磁感應", "電磁誘導"), N("紅外線燈", "赤外線ランプ"), N("微波", "マイクロ波"), N("燃燒", "燃焼")], answer: 0 }
      ] },

    { id: "renji-oven",
      a: { emoji: "📡", name: N("微波爐（電子レンジ）", "電子レンジ") },
      b: { emoji: "🥖", name: N("烤箱（オーブン）", "オーブン") },
      table: [
        { label: N("原理", "しくみ"), a: N("用微波讓食物中的水分子振動而發熱", "マイクロ波で食品中の水分子を振動させて発熱させる"), b: N("用加熱器把箱內空氣與食物從外面加熱", "ヒーターで庫内の空気と食品を外から加熱する") },
        { label: N("焦色", "焼き色"), a: N("烤不出焦色", "焼き色はつかない"), b: N("能烤出焦色", "焼き色がつく") },
        { label: N("鋁箔", "アルミホイル"), a: N("原則上不能用（可能產生火花）", "基本的に使えない（火花が出ることがある）"), b: N("可以用", "使える") }
      ],
      note: N("一句話：微波爐從食物內部的水加熱，烤箱從外面烤。", "一言で：レンジは食品の水分を内側から、オーブンは外から焼く。"),
      source: "https://ja.wikipedia.org/wiki/電子レンジ ; https://ja.wikipedia.org/wiki/オーブン",
      questions: [
        { id: "renji-oven-1", type: "ab", text: N("讓食物中的水分子振動而發熱", "食品中の水分子を振動させて発熱させる"), answer: "a" },
        { id: "renji-oven-2", type: "ab", text: N("能把麵包、焗烤的表面烤出焦色", "パンやグラタンの表面に焼き色をつけられる"), answer: "b" },
        { id: "renji-oven-3", type: "choice4", text: N("家用微波爐使用的微波頻率大約是？", "家庭用電子レンジのマイクロ波の周波数はおよそ？"),
          options: [N("50Hz", "50Hz"), N("100MHz", "100MHz"), N("2.45GHz", "2.45GHz"), N("60GHz", "60GHz")], answer: 2 }
      ] },

    { id: "steam-ultrasonic",
      a: { emoji: "♨️", name: N("加熱式（蒸氣式）加濕器", "スチーム式（加熱式）加湿器") },
      b: { emoji: "💨", name: N("超音波式加濕器", "超音波式加湿器") },
      table: [
        { label: N("原理", "しくみ"), a: N("用加熱器把水煮沸成蒸氣", "ヒーターで水を沸かして蒸気にする"), b: N("用超音波振動把水變成細霧", "超音波の振動で水を細かい霧にする") },
        { label: N("耗電", "消費電力"), a: N("較高", "大きい"), b: N("較低", "小さい") },
        { label: N("衛生", "衛生面"), a: N("水經過煮沸", "水を沸騰させる"), b: N("水沒加熱，水箱不清潔時細菌可能隨霧散出", "水を加熱しないので、手入れを怠ると雑菌が霧と一緒に出ることがある") }
      ],
      note: N("一句話：蒸氣式費電但水有煮沸；超音波式省電，但要勤清水箱。", "一言で：スチーム式は電気代がかかるが水を沸かす。超音波式は省電力だがこまめな手入れが必要。"),
      source: "https://ja.wikipedia.org/wiki/加湿器",
      questions: [
        { id: "steam-ultrasonic-1", type: "ab", text: N("水沒有加熱，不勤清水箱時細菌可能跟著霧散出", "水を加熱しないので、手入れを怠ると雑菌が霧と一緒に出ることがある"), answer: "b" },
        { id: "steam-ultrasonic-2", type: "ab", text: N("把水煮沸成蒸氣，耗電量較高", "水を沸かして蒸気にするので、消費電力が大きい"), answer: "a" },
        { id: "steam-ultrasonic-3", type: "choice4", text: N("超音波式加濕器靠什麼把水變成霧？", "超音波式加湿器は何で水を霧にする？"),
          options: [N("高頻振動", "高い周波数の振動"), N("加熱沸騰", "加熱して沸騰させる"), N("用風扇吹過濕濾網", "ぬれたフィルターに風を当てる"), N("化學反應", "化学反応")], answer: 0 }
      ] },

    { id: "dry-wet-cleaning",
      a: { emoji: "🧪", name: N("乾洗", "ドライクリーニング") },
      b: { emoji: "💧", name: N("濕洗（專業水洗）", "ウェットクリーニング") },
      table: [
        { label: N("用什麼洗", "何で洗う"), a: N("不用水，用石油系等有機溶劑", "水の代わりに石油系などの有機溶剤"), b: N("水（家裡不能水洗的衣物由專業店家處理）", "水（家庭で水洗いできない衣類をプロが洗う）") },
        { label: N("擅長的髒汙", "得意な汚れ"), a: N("油性髒汙（皮脂、油漬）", "油性の汚れ（皮脂・油じみ）"), b: N("水溶性髒汙（汗等）", "水溶性の汚れ（汗など）") },
        { label: N("洗滌標示", "洗濯表示"), a: N("圓圈裡寫 P 或 F", "丸の中に P や F"), b: N("圓圈裡寫 W", "丸の中に W") }
      ],
      note: N("一句話：乾洗用溶劑去油汙，濕洗是專業的水洗、能去汗漬。", "一言で：ドライは溶剤で油汚れ、ウェットはプロの水洗いで汗汚れ。"),
      source: "消費者庁「洗濯表示（平成28年12月1日以降）」https://www.caa.go.jp/policies/policy/representation/household_goods/laundry_symbols/",
      questions: [
        { id: "dry-wet-cleaning-1", type: "ab", text: N("不用水，改用有機溶劑來洗", "水を使わず、有機溶剤で洗う"), answer: "a" },
        { id: "dry-wet-cleaning-2", type: "ab", text: N("由專業店家用特殊技術水洗，能去汗漬", "プロが特殊な技術で水洗いし、汗汚れを落とす"), answer: "b" },
        { id: "dry-wet-cleaning-3", type: "choice4", text: N("日本洗滌標示中，表示「可以濕洗」的是圓圈裡寫哪個字母？", "洗濯表示で「ウェットクリーニングできる」を表すのは、丸の中のどの文字？"),
          options: [N("W", "W"), N("P", "P"), N("F", "F"), N("D", "D")], answer: 0 }
      ] },

    { id: "neutral-alkaline-detergent",
      a: { emoji: "🧶", name: N("中性洗衣精", "中性洗剤") },
      b: { emoji: "👕", name: N("弱鹼性洗衣精", "弱アルカリ性洗剤") },
      table: [
        { label: N("洗淨力", "洗浄力"), a: N("溫和", "おだやか"), b: N("較強，擅長皮脂髒汙", "高く、皮脂汚れに強い") },
        { label: N("適合衣物", "向く衣類"), a: N("羊毛、絲等怕鹼的纖維、細緻衣物", "ウール・シルクなどアルカリに弱い繊維、おしゃれ着"), b: N("棉、麻、合成纖維等日常衣物", "綿・麻・合成繊維などのふだん着") }
      ],
      note: N("一句話：日常衣物用弱鹼性，羊毛和絲用中性。", "一言で：ふだん着は弱アルカリ性、ウールやシルクは中性。"),
      source: "花王 マイカジスタイル「洗濯洗剤の液性とは」https://www.kao.co.jp/mykajistyle/",
      questions: [
        { id: "neutral-alkaline-detergent-1", type: "ab", text: N("洗淨力較強，適合洗沾了皮脂的日常棉質衣物", "洗浄力が高く、皮脂汚れのついたふだんの綿の服に向く"), answer: "b" },
        { id: "neutral-alkaline-detergent-2", type: "ab", text: N("洗淨力溫和，適合羊毛、絲等怕鹼的纖維", "洗浄力がおだやかで、ウールやシルクなどアルカリに弱い繊維に向く"), answer: "a" },
        { id: "neutral-alkaline-detergent-3", type: "choice4", text: N("在家手洗羊毛毛衣時，比較適合用哪一種？", "ウールのセーターを家で手洗いするとき、向いているのは？"),
          options: [N("中性洗衣精", "中性洗剤"), N("弱鹼性洗衣精", "弱アルカリ性洗剤"), N("含氯漂白劑", "塩素系漂白剤"), N("小蘇打水", "重曹水")], answer: 0 }
      ] },

    { id: "compressor-desiccant",
      a: { emoji: "❄️", name: N("壓縮機式除濕機", "コンプレッサー式除湿機") },
      b: { emoji: "🔥", name: N("乾燥劑式除濕機（デシカント式）", "デシカント式除湿機") },
      table: [
        { label: N("原理", "しくみ"), a: N("把空氣冷卻，讓水氣凝結成水", "空気を冷やして水分を結露させる"), b: N("用沸石吸附水氣，再用加熱器加熱取出", "ゼオライトで水分を吸着し、ヒーターで温めて取り出す") },
        { label: N("擅長的季節", "得意な季節"), a: N("氣溫高的夏天；冬天除濕力下降", "気温の高い夏。冬は除湿力が落ちる"), b: N("氣溫低也穩定，適合冬天", "低温でも安定していて冬に強い") },
        { label: N("室溫與電費", "室温と電気代"), a: N("室溫上升少、電費較省", "室温が上がりにくく、電気代は安め"), b: N("室溫容易上升、電費較高", "室温が上がりやすく、電気代は高め") }
      ],
      note: N("一句話：夏天用壓縮機式，冬天用沸石式。", "一言で：夏はコンプレッサー式、冬はデシカント式が得意。"),
      source: "パナソニック「除湿機の方式の違い」https://panasonic.jp/jyoshitsu/ ; https://ja.wikipedia.org/wiki/除湿機",
      questions: [
        { id: "compressor-desiccant-1", type: "ab", text: N("在氣溫低的冬天也能穩定除濕，但室溫容易上升", "気温の低い冬でも安定して除湿できるが、室温が上がりやすい"), answer: "b" },
        { id: "compressor-desiccant-2", type: "ab", text: N("把空氣冷卻讓水氣凝結，夏天特別有力", "空気を冷やして結露させるしくみで、夏に特に強い"), answer: "a" },
        { id: "compressor-desiccant-3", type: "choice4", text: N("日本家用的乾燥劑式除濕機，最常用來吸附水氣的材料是？", "家庭用のデシカント式除湿機で、水分の吸着によく使われる材料は？"),
          options: [N("沸石", "ゼオライト"), N("活性碳", "活性炭"), N("食鹽", "食塩"), N("小蘇打", "重曹")], answer: 0 }
      ] },

    { id: "yosoku-jissoku",
      a: { emoji: "⏱️", name: N("預測式體溫計", "予測式体温計") },
      b: { emoji: "🌡️", name: N("實測式體溫計", "実測式体温計") },
      table: [
        { label: N("怎麼量", "測り方"), a: N("從溫度上升的情形，推算量夠久時的體溫", "温度の上がり方から、十分に測ったときの体温を予測する"), b: N("量出當下實際的溫度", "その時点の実際の温度を測る") },
        { label: N("所需時間", "かかる時間"), a: N("短，幾十秒內", "短い（数十秒程度）"), b: N("長，腋下要 10 分鐘以上", "長い（わきで 10 分以上）") }
      ],
      note: N("一句話：預測式快但是推算值，實測式慢但是量到的實際溫度。", "一言で：予測式は速いが予測値、実測式は時間がかかるが実際の温度。"),
      source: "テルモ体温研究所「体温計の種類」https://www.terumo-taion.jp/",
      questions: [
        { id: "yosoku-jissoku-1", type: "ab", text: N("從溫度上升的曲線推算出體溫，幾十秒就能量完", "温度の上がり方から体温を推定し、数十秒で測り終わる"), answer: "a" },
        { id: "yosoku-jissoku-2", type: "ab", text: N("量的是當下實際溫度，腋下要量 10 分鐘以上", "その時点の実際の温度を測るもので、わきでは 10 分以上かかる"), answer: "b" }
      ] },

    { id: "kanetsushi-futsushi",
      a: { emoji: "🧾", name: N("感熱紙", "感熱紙") },
      b: { emoji: "📄", name: N("一般影印紙", "普通紙（コピー用紙）") },
      table: [
        { label: N("怎麼印", "印字のしかた"), a: N("紙上塗了遇熱會顯色的藥劑，加熱就出現文字，不用墨水", "熱で発色する薬剤が塗ってあり、熱を当てると字が出る。インク不要"), b: N("用墨水或碳粉印上去", "インクやトナーで印刷する") },
        { label: N("常見用途", "よくある用途"), a: N("收據、標籤", "レシート・ラベル"), b: N("文件、影印", "書類・コピー") },
        { label: N("保存", "保存性"), a: N("光、熱或時間久了會褪色", "光や熱、時間がたつと色あせる"), b: N("比較耐久", "比較的長持ち") }
      ],
      note: N("一句話：收據是靠熱顯色的感熱紙，所以放久了字會變淡。", "一言で：レシートは熱で発色する感熱紙。だから時間がたつと薄くなる。"),
      source: "https://ja.wikipedia.org/wiki/感熱紙",
      questions: [
        { id: "kanetsushi-futsushi-1", type: "ab", text: N("不需要墨水，加熱就會顯出文字", "インクを使わず、熱を当てると字が出る"), answer: "a" },
        { id: "kanetsushi-futsushi-2", type: "ab", text: N("用墨水或碳粉印字，比較不容易褪色", "インクやトナーで印字し、色あせしにくい"), answer: "b" },
        { id: "kanetsushi-futsushi-3", type: "choice4", text: N("感熱紙印字時「不需要」下面哪一樣？", "感熱紙に印字するとき「いらない」ものは？"),
          options: [N("墨水", "インク"), N("熱", "熱"), N("紙上的顯色藥劑", "紙に塗られた発色剤"), N("熱感應印字頭", "サーマルヘッド")], answer: 0 }
      ] },

    { id: "oil-water-pen",
      a: { emoji: "🖊️", name: N("油性筆", "油性ペン") },
      b: { emoji: "✏️", name: N("水性筆", "水性ペン") },
      table: [
        { label: N("墨水的溶劑", "インクの溶剤"), a: N("酒精等有機溶劑", "アルコールなどの有機溶剤"), b: N("水", "水") },
        { label: N("特色", "特徴"), a: N("乾得快，寫在塑膠、金屬上也不易掉；有溶劑氣味", "乾きが速く、プラスチックや金属にも書けて落ちにくい。溶剤のにおいがある"), b: N("氣味少，寫在紙上不容易透到背面", "においが少なく、紙の裏に写りにくい") }
      ],
      note: N("一句話：分法看墨水用什麼溶劑——有機溶劑是油性，水是水性。", "一言で：分け方はインクの溶剤。有機溶剤なら油性、水なら水性。"),
      source: "https://ja.wikipedia.org/wiki/マーカー_(筆記具) ; 日本筆記具工業会 https://www.jwima.org/",
      questions: [
        { id: "oil-water-pen-1", type: "ab", text: N("墨水以水為溶劑，氣味少", "インクの溶剤が水で、においが少ない"), answer: "b" },
        { id: "oil-water-pen-2", type: "ab", text: N("墨水用酒精等有機溶劑，寫在塑膠上也不易掉", "インクにアルコールなどの有機溶剤を使い、プラスチックにも書けて落ちにくい"), answer: "a" }
      ] },

    { id: "alcohol-hypochlorite",
      a: { emoji: "🧴", name: N("消毒用酒精", "消毒用アルコール") },
      b: { emoji: "🧪", name: N("次氯酸鈉（稀釋的漂白水）", "次亜塩素酸ナトリウム（薄めた塩素系漂白剤）") },
      table: [
        { label: N("諾羅病毒", "ノロウイルス"), a: N("效果不好", "効きにくい"), b: N("有效", "有効") },
        { label: N("用在手上", "手指への使用"), a: N("可以", "使える"), b: N("不可以，只用在物品、地板等", "使えない。物や床などに使う") },
        { label: N("注意", "注意点"), a: N("易燃，遠離火源", "引火しやすいので火気に注意"), b: N("會腐蝕金屬；不可與酸性產品混用", "金属を傷める。酸性の製品と混ぜない") }
      ],
      note: N("一句話：諾羅病毒要用稀釋的漂白水擦物品，手要用肥皂洗。", "一言で：ノロウイルスには薄めた塩素系漂白剤で物を拭き、手はせっけんで洗う。"),
      source: "厚生労働省「ノロウイルスに関するQ&A」https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/shokuhin/syokuchu/kanren/yobou/040204-1.html",
      questions: [
        { id: "alcohol-hypochlorite-1", type: "ab", text: N("對諾羅病毒有效，但不能用在手上", "ノロウイルスに有効だが、手指には使えない"), answer: "b" },
        { id: "alcohol-hypochlorite-2", type: "ab", text: N("可以用來消毒手，但對諾羅病毒效果不好", "手指の消毒に使えるが、ノロウイルスには効きにくい"), answer: "a" },
        { id: "alcohol-hypochlorite-3", type: "choice4", text: N("家人感染諾羅病毒時，擦拭門把等物品比較適合用？", "家族がノロウイルスにかかったとき、ドアノブなどを拭くのに向いているのは？"),
          options: [N("稀釋的含氯漂白水", "薄めた塩素系漂白剤"), N("消毒用酒精", "消毒用アルコール"), N("熱水沖一下就好", "お湯をかけるだけ"), N("小蘇打水", "重曹水")], answer: 0 }
      ] },

    { id: "umo-hane",
      a: { emoji: "☁️", name: N("羽絨被（ダウン為主）", "羽毛ふとん") },
      b: { emoji: "🪶", name: N("羽毛被（フェザー為主）", "羽根ふとん") },
      table: [
        { label: N("主要填充物", "おもな中身"), a: N("羽絨：水鳥胸口的絨毛，沒有羽軸", "ダウン：水鳥の胸の綿毛で、羽軸がない"), b: N("羽毛：有羽軸的羽片", "フェザー：羽軸のある羽根") },
        { label: N("日本的標示基準", "日本の表示基準"), a: N("羽絨占 50% 以上", "ダウンが 50% 以上"), b: N("羽毛（フェザー）超過 50%", "フェザーが 50% を超える") },
        { label: N("特色", "特徴"), a: N("輕、保暖", "軽くて暖かい"), b: N("比較重，有彈性", "やや重く、弾力がある") }
      ],
      note: N("一句話：在日本，羽絨 50% 以上才能叫「羽毛ふとん」。", "一言で：ダウン 50% 以上が「羽毛ふとん」、フェザーが多いと「羽根ふとん」。"),
      source: "日本羽毛製品協同組合「羽毛ふとんの品質表示」https://www.umou.or.jp/ ; https://ja.wikipedia.org/wiki/羽毛布団",
      questions: [
        { id: "umo-hane-1", type: "ab", text: N("主要填充物是沒有羽軸、像棉絮一樣的絨毛", "中身のおもなものは、羽軸のない綿毛状のダウン"), answer: "a" },
        { id: "umo-hane-2", type: "ab", text: N("有羽軸的羽片超過一半", "羽軸のある羽根（フェザー）が半分を超える"), answer: "b" },
        { id: "umo-hane-3", type: "choice4", text: N("在日本要標示為「羽毛ふとん」，羽絨（ダウン）至少要多少？", "日本で「羽毛ふとん」と表示するには、ダウンが何％以上必要？"),
          options: [N("50%", "50%"), N("30%", "30%"), N("80%", "80%"), N("100%", "100%")], answer: 0 }
      ] },

    { id: "washi-yoshi",
      a: { emoji: "📜", name: N("和紙", "和紙") },
      b: { emoji: "📄", name: N("洋紙", "洋紙") },
      table: [
        { label: N("原料", "原料"), a: N("楮、三椏、雁皮等植物的樹皮纖維", "コウゾ・ミツマタ・ガンピなどの樹皮の繊維"), b: N("木材紙漿", "木材パルプ") },
        { label: N("纖維", "繊維"), a: N("長，紙薄卻強韌", "長く、薄くても丈夫"), b: N("短，適合機器大量生產", "短く、機械での大量生産に向く") }
      ],
      note: N("一句話：和紙用樹皮的長纖維，洋紙用木材紙漿。", "一言で：和紙は樹皮の長い繊維、洋紙は木材パルプ。"),
      source: "https://ja.wikipedia.org/wiki/和紙 ; https://ja.wikipedia.org/wiki/洋紙",
      questions: [
        { id: "washi-yoshi-1", type: "ab", text: N("用木材紙漿製成，適合大量生產", "木材パルプから作り、大量生産に向く"), answer: "b" },
        { id: "washi-yoshi-2", type: "ab", text: N("用楮等樹皮的長纖維製成，薄卻強韌", "コウゾなどの樹皮の長い繊維で作り、薄くても丈夫"), answer: "a" },
        { id: "washi-yoshi-3", type: "choice4", text: N("下列哪一個是和紙的代表性原料？", "和紙の代表的な原料はどれ？"),
          options: [N("楮（コウゾ）", "コウゾ"), N("棉花", "綿花"), N("玉米", "トウモロコシ"), N("椰子", "ヤシ")], answer: 0 }
      ] },

    { id: "instant-wood-glue",
      a: { emoji: "⚡", name: N("瞬間膠（三秒膠）", "瞬間接着剤") },
      b: { emoji: "🪵", name: N("白膠（木工用）", "木工用ボンド") },
      table: [
        { label: N("成分", "成分"), a: N("氰基丙烯酸酯", "シアノアクリレート"), b: N("醋酸乙烯樹脂乳液（水性）", "酢酸ビニル樹脂エマルジョン（水性）") },
        { label: N("怎麼變硬", "固まり方"), a: N("和空氣中、表面的水分反應，幾秒到幾十秒就固定", "空気中や表面の水分と反応し、数秒〜数十秒で固まる"), b: N("水分蒸發後乾燥變硬，要花比較久", "水分が抜けて乾くと固まり、時間がかかる") },
        { label: N("外觀", "見た目"), a: N("透明液體", "透明な液体"), b: N("白色，乾了變透明", "白く、乾くと透明になる") }
      ],
      note: N("一句話：瞬間膠靠水分反應秒乾，白膠靠水分蒸發慢慢乾。", "一言で：瞬間接着剤は水分と反応してすぐ固まり、木工用ボンドは乾いて固まる。"),
      source: "https://ja.wikipedia.org/wiki/シアノアクリレート ; https://ja.wikipedia.org/wiki/木工用接着剤",
      questions: [
        { id: "instant-wood-glue-1", type: "ab", text: N("白色，乾了以後變透明", "白いが、乾くと透明になる"), answer: "b" },
        { id: "instant-wood-glue-2", type: "ab", text: N("和水分反應，幾秒就能固定", "水分と反応して数秒で固まる"), answer: "a" },
        { id: "instant-wood-glue-3", type: "choice4", text: N("瞬間膠會變硬，主要是和什麼反應？", "瞬間接着剤が固まるきっかけは、おもに何との反応？"),
          options: [N("空氣中或表面的水分", "空気中や表面の水分"), N("光", "光"), N("氧氣", "酸素"), N("熱", "熱")], answer: 0 }
      ] },

    { id: "shomi-shohi",
      a: { emoji: "😋", name: N("賞味期限（最佳食用期限）", "賞味期限") },
      b: { emoji: "⚠️", name: N("消費期限（安全食用期限）", "消費期限") },
      table: [
        { label: N("意思", "意味"), a: N("在這之前吃，能保證好吃的期限", "おいしく食べられる期限"), b: N("在這之前吃，能保證安全的期限", "安全に食べられる期限") },
        { label: N("常見於", "表示される食品"), a: N("零食、罐頭、泡麵等比較不容易壞的食品", "スナック菓子・缶詰・カップめんなど傷みにくい食品"), b: N("便當、三明治、生麵等容易壞的食品", "弁当・サンドイッチ・生めんなど傷みやすい食品") },
        { label: N("過期後", "過ぎたら"), a: N("不代表馬上不能吃", "すぐに食べられなくなるわけではない"), b: N("最好不要吃", "食べないほうがよい") }
      ],
      note: N("一句話：賞味期限講好不好吃，消費期限講安不安全。（兩者都以未開封、照指示保存為前提）", "一言で：賞味期限はおいしさ、消費期限は安全の期限。（どちらも未開封で表示どおり保存した場合）"),
      source: "消費者庁「期限表示（消費期限と賞味期限）」https://www.caa.go.jp/policies/policy/food_labeling/",
      questions: [
        { id: "shomi-shohi-1", type: "ab", text: N("過了這個期限最好不要吃", "過ぎたら食べないほうがよい期限"), answer: "b" },
        { id: "shomi-shohi-2", type: "ab", text: N("保證好吃的期限，過了也不代表馬上不能吃", "おいしく食べられる期限で、過ぎてもすぐ食べられなくなるわけではない"), answer: "a" },
        { id: "shomi-shohi-3", type: "choice4", text: N("便利商店的便當上通常標示的是？", "コンビニの弁当にふつう表示されているのは？"),
          options: [N("消費期限", "消費期限"), N("賞味期限", "賞味期限"), N("製造年份", "製造年"), N("使用期限", "使用期限")], answer: 0 }
      ] },

    { id: "citygas-lpgas",
      a: { emoji: "🏙️", name: N("天然氣（都市瓦斯）", "都市ガス") },
      b: { emoji: "🛢️", name: N("桶裝瓦斯（液化石油氣）", "LPガス（プロパンガス）") },
      table: [
        { label: N("主成分", "主成分"), a: N("甲烷", "メタン"), b: N("丙烷、丁烷", "プロパン・ブタン") },
        { label: N("和空氣比", "空気と比べて"), a: N("比空氣輕，漏出時往上飄", "空気より軽く、漏れると上にたまる"), b: N("比空氣重，漏出時往下沉", "空気より重く、漏れると下にたまる") },
        { label: N("瓦斯警報器位置", "ガス警報器の位置"), a: N("靠近天花板", "天井の近く"), b: N("靠近地板", "床の近く") }
      ],
      note: N("一句話：天然氣比空氣輕、警報器裝高處；桶裝瓦斯比空氣重、裝低處。", "一言で：都市ガスは軽いので警報器は高い所、LP ガスは重いので低い所。"),
      source: "日本ガス協会「ガス警報器」https://www.gas.or.jp/ ; https://ja.wikipedia.org/wiki/液化石油ガス",
      questions: [
        { id: "citygas-lpgas-1", type: "ab", text: N("比空氣重，警報器要裝在靠近地板的地方", "空気より重いので、警報器は床の近くに付ける"), answer: "b" },
        { id: "citygas-lpgas-2", type: "ab", text: N("主成分是甲烷，比空氣輕", "主成分はメタンで、空気より軽い"), answer: "a" }
      ] }
  ];
  if (typeof module !== "undefined" && module.exports) module.exports = LIST;
  if (root.PriTestChieCore && root.PriTestChieCore.registerDiff) root.PriTestChieCore.registerDiff("daily", LIST);
})();
