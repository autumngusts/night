// 少女藥師的獨語（yakushi）：人物。規則依據 docs/yakushi_game_design.md §3。
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  var LIST = [
    { id: "maomao", name: "卯卯", role: "藥師養女・下女", desc: "在柳巷旁的農村長大，被老藥師杜衡收養。表面冷淡寡言、怕麻煩，一碰到藥和毒就兩眼發亮。",
      notes: [{ after: null, text: "……只要能碰到宮裡的藥庫，當下女也不算太虧。" },
              { after: "case1", text: "毒沒有錯，錯的是拿它的人。這句話，我大概要記很久。" }] },
    { id: "xuanshi", name: "玄氏", role: "掖庭令", desc: "管理後宮宮人的官員。俊美到不像真人，笑容溫和，卻看不透他在想什麼。",
      notes: [{ after: null, text: "笑得越好看的人越麻煩。這是花街教我的。" },
              { after: "case3", text: "那天他封存證物的手，比平常快了一點。" }] },
    { id: "handang", name: "韓當", role: "貼身禁衛", desc: "玄氏的護衛。寡言、正直、勞碌命，常負責收拾卯卯惹出的麻煩。少數會把卯卯的推理認真聽完的人。",
      notes: [{ after: null, text: "不多話，但會把我說的聽完。這種人很少見。" },
              { after: "case2", text: "我嚐毒的時候他臉色比我還白。下次還是別讓他看見。" }] },
    { id: "duheng", name: "杜衡", role: "養父・老藥師", desc: "住在柳巷邊的老藥師，溫和、跛腳。他曾經待過宮中，卯卯的藥學知識全部來自他。",
      notes: [{ after: null, text: "我會的東西，全是他教的。" },
              { after: "case3", text: "他從不提宮裡的事。我也從來沒問。" }] },
    { id: "gepo", name: "葛婆", role: "錦鯉樓老鴇", desc: "錦鯉樓的老鴇。吝嗇刁鑽、精明毒舌，會把麻煩事丟給卯卯，也會敲竹槓，但在緊要關頭護短。",
      notes: [{ after: null, text: "跟她說話要先數好錢袋。" },
              { after: "case2", text: "嘴上收我雙倍價，手卻把人護在身後。真是的。" }] },
    { id: "yuetang", name: "月棠", role: "錦鯉樓紅牌（琴）", desc: "錦鯉樓紅牌，擅琴。沉穩大姊，最懂人心。",
      notes: [{ after: null, text: "她看人的眼神，比我看藥材還準。" }] },
    { id: "xuejuan", name: "雪鵑", role: "錦鯉樓紅牌（詩）", desc: "錦鯉樓紅牌，擅詩。高傲毒舌，其實最心軟。",
      notes: [{ after: null, text: "嘴巴很毒的人，通常心裡最軟。" },
              { after: "case2", text: "她肯說出口，比任何證物都難得。" }] },
    { id: "feitong", name: "緋桐", role: "錦鯉樓紅牌（舞）", desc: "錦鯉樓紅牌，擅舞。開朗愛玩，消息靈通。",
      notes: [{ after: null, text: "花街裡的風聲，找她就對了。就是話太多。" }] },
    { id: "qin", name: "秦尚宮", role: "女官・下女上司", desc: "管下女的女官。嚴厲，但賞罰分明。",
      notes: [{ after: null, text: "很可怕，但從不亂罰人。這樣的上司，還算好伺候。" }] },
    { id: "xiaoman", name: "小滿", role: "同期下女", desc: "卯卯的同寢。愛聊八卦、消息通，是後宮情報來源。",
      notes: [{ after: null, text: "宮裡的消息，十件有九件從她嘴裡先傳出來。" }] },
    { id: "zhou", name: "周太醫", role: "太醫", desc: "膽小的庸醫，負責誤診與搞笑。並非壞人。",
      notes: [{ after: null, text: "診斷總是差一點點。但他不是壞人，這點我可以保證。" }] },
    { id: "liang", name: "梁昭儀", role: "後宮妃嬪", desc: "案 1 登場的妃嬪，依案件需要出場。",
      notes: [{ after: "case1", text: "身分高的人，煩惱也不會比較少。" }] },
    // 市井人物（2026-12-28，docs/yakushi_townsfolk.md）
    { id: "sangpo", name: "桑婆", role: "浣衣局的老宮女", desc: "浣衣局的老宮女，從不開口，用繩子上的結說話。什麼都看在眼裡。",
      notes: [{ after: null, text: "她用一個結就能罵完一個人。我寫字要寫三行。" }] },
    { id: "dinghu", name: "丁虎", role: "宮門的少年守衛", desc: "十六歲的少年守衛，盔帽大了一號。崇拜韓當，肚子總是很餓。",
      notes: [{ after: null, text: "守門的人裡，他是最用力的一個。連眨眼都很用力。" }] },
    { id: "bolao", name: "柏老", role: "御花園的老花匠", desc: "種了四十年花的老花匠。對人用吼的，對花輕聲細語。",
      notes: [{ after: null, text: "踩到花比踩到他還嚴重。這點，我可以理解。" }] },
    { id: "wenlan", name: "溫若蘭", role: "香料庫的管庫女官", desc: "香料庫的管庫女官，一錢一兩都要對得上。說話像在報數。",
      notes: [{ after: null, text: "她的帳，一粒花椒都不會錯。所以她說沒事的時候，要多看一眼。" }] },
    { id: "baisanxing", name: "白三醒", role: "柳巷的說書人", desc: "在南市和錦鯉樓說書的人，什麼事到他嘴裡都要多出三隻妖怪。",
      notes: [{ after: null, text: "他說的話，十句只能信一句。麻煩的是，那一句通常最好聽。" }] },
    { id: "ludalu", name: "魯大櫓", role: "渡口的船夫", desc: "在渡口撐了三十年船的船夫。記不住名字，但記得每個人的第一句話。",
      notes: [{ after: null, text: "嗓門大，腳很髒，船很乾淨。順序沒有錯。" }] },
    { id: "tianshen", name: "田嬸", role: "南市的接生婆", desc: "接生三十年的接生婆，半個南市都是她抱過的。見人先問吃了沒。",
      notes: [{ after: null, text: "她的手比太醫署大半的人都乾淨。我是認真的。" }] }
  ];
  var byId = {};
  LIST.forEach(function (c) { byId[c.id] = c; });
  var api = { get: function (id) { return byId[id] || null; }, list: function () { return LIST.slice(); } };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PriTestYakushiCast = api;
})();
