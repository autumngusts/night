"""少女藥師的獨語：劇本轉換器（site_src/yakushi_script.py）的回歸測試。

    py -3 tools/yakushi_check/script_check.py

放一份最小的正確劇本，再逐一做「故意寫錯」的變形，確認每一種錯誤都會被擋下、而且錯誤訊息說得出錯在哪。
改轉換器之後跑一次；新增一種檢查時，在 BAD 加一筆。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

from site_src import yakushi_script as ys  # noqa: E402
from site_src import yakushi_world as yw  # noqa: E402
from site_src import yakushi_daily as yd  # noqa: E402
from site_src import yakushi_events as ye  # noqa: E402
from site_src import yakushi_bonds as yb  # noqa: E402

BASE = """// 測試用最小劇本
【需求】
負責：測試
狀態：草稿
疑點：1 以上

【案件 t1】測試
時辰：6
起點：a
登場：卯卯
必要疑點：q1

【開場】
卯卯：開始。

【場所 a】某處

【查看 s1】看
位置：10 10 20 20
獲得：ev1
正文一。

【問話 s2】問
獲得：p1
不知道。

【追問 s2】出示 ev1
獲得：tes1
旁白：招了。

【追問 s2】其他
旁白：走開。

【疑點 q1】問題？
需要：ev1
答案：ev1、p1
獲得：inf1
提示：想想看。
答錯：卯卯：不對。
卯卯：想通了。

【小劇場 k1】標題
時機：取得 inf1 後
卯卯：嗯。

【卡片 ev1】證物
種類：證物
x

【卡片 p1】人
種類：人物

【卡片 tes1】證言
種類：證言

【卡片 inf1】推論
種類：推論

【正解】
誰：p1
用什麼：ev1
怎麼下手：tes1
為什麼：inf1

【辯解】
主張：不是我。
可反駁：tes1
回應：唔。

【辯解】
主張：還是不是我。
可反駁：inf1
回應：唔唔。
"""

# (說明, 要替換的原文, 換成, 錯誤訊息要包含的字)
BAD = [
    ("疑點沒寫答案", "答案：ev1、p1\n", "", "沒寫「答案」"),
    ("調查點正文寫表情（正文不是對白）", "獲得：ev1\n正文一。", "獲得：ev1\n卯卯［think］：正文一。", "正文不能寫表情"),
    ("疑點答案的卡不存在", "答案：ev1、p1", "答案：ev1、p9", "用到不存在的卡片「p9」"),
    ("疑點答案重複", "答案：ev1、p1", "答案：ev1、ev1", "不重複"),
    ("疑點沒寫獲得", "獲得：inf1\n提示", "提示", "沒寫「獲得」"),
    ("疑點解不開", "需要：ev1\n答案", "需要：tes1、inf1\n答案", "解不開"),
    ("必要疑點不存在", "必要疑點：q1", "必要疑點：q9", "不是任何【疑點】"),
    ("疑點重複", "【小劇場 k1】", "【疑點 q1】再一次\n答案：ev1\n獲得：inf1\n\n【小劇場 k1】", "【疑點 q1】重複了"),
    ("小劇場時機寫錯", "時機：取得 inf1 後", "時機：拿到 inf1 的時候", "「時機」要寫"),
    ("小劇場沒寫時機", "時機：取得 inf1 後\n", "", "沒寫「時機」"),
    ("小劇場沒有對白", "時機：取得 inf1 後\n卯卯：嗯。", "時機：取得 inf1 後", "沒有對白"),
    ("小劇場時機的卡不存在", "時機：取得 inf1 後", "時機：取得 inf9 後", "不存在的卡片「inf9」"),
    ("小劇場時機的疑點不存在", "時機：取得 inf1 後", "時機：解開 q9 後", "不存在的疑點「q9」"),
    ("小劇場時機的調查點不存在", "時機：取得 inf1 後", "時機：查看 s9 前", "不存在的調查點「s9」"),
    ("小劇場永遠不會播", "【小劇場 k1】標題\n時機：取得 inf1 後",
     "【卡片 orphan】沒人給\n種類：證物\n\n【小劇場 k1】標題\n時機：取得 orphan 後", "永遠不會播"),
    ("小劇場用了別段的欄位", "時機：取得 inf1 後\n", "時機：取得 inf1 後\n提示：這不行\n", "不是【小劇場】可以用的欄位"),
    ("追問接在查看上", "【追問 s2】出示 ev1", "【追問 s1】出示 ev1", "只能接在【問話】上"),
    ("追問標題格式錯", "【追問 s2】出示 ev1", "【追問 s2】給他看 ev1", "【追問】格式"),
    ("追問的問話不存在", "【追問 s2】出示 ev1", "【追問 s9】出示 ev1", "調查點不存在"),
    ("追問出示不存在的卡", "【追問 s2】出示 ev1", "【追問 s2】出示 ev9", "不存在的卡片「ev9」"),
    ("追問其他不能獲得", "【追問 s2】其他\n", "【追問 s2】其他\n獲得：tes1\n", "不能「獲得」"),
    ("追問沒有對白", "獲得：tes1\n旁白：招了。", "獲得：tes1", "沒有對白"),
    ("追問重複", "【追問 s2】其他", "【追問 s2】出示 ev1\n旁白：又一次。\n\n【追問 s2】其他", "重複了"),
    ("追問時辰不是數字", "獲得：tes1\n旁白：招了。", "獲得：tes1\n時辰：兩個\n旁白：招了。", "要寫數字"),
    ("需求完成但不達標", "狀態：草稿\n疑點：1 以上", "狀態：完成\n疑點：3 以上", "不能交稿"),
    ("需求數量寫錯", "疑點：1 以上", "疑點：很多", "要寫數量"),
    ("需求狀態寫錯", "狀態：草稿", "狀態：寫好了", "「狀態」要寫"),
    ("需求寫了 id", "【需求】", "【需求 x】", "不用寫 id"),
    ("卡片種類寫錯", "種類：推論", "種類：推理", "卡片「種類」要寫"),
    ("正解拿不到", "【查看 s1】看\n位置：10 10 20 20\n獲得：ev1", "【查看 s1】看\n位置：10 10 20 20\n需要：tes1\n獲得：ev1", "解不開"),
    ("辯解沒有拿得到的卡", "可反駁：inf1", "可反駁：p9", "不存在的卡片「p9」"),
    ("追問重複（藥材寫法不同也算同一張）", "【追問 s2】其他",
     "【追問 s2】出示 藥材:banxia\n旁白：一。\n\n【追問 s2】出示 herb:banxia\n旁白：二。\n\n【追問 s2】其他", "重複了"),
    ("追問的問話永遠去不了", "【問話 s2】問\n獲得：p1", "【問話 s2】問\n需要：tes1\n獲得：p1", None),
    ("追問出示的卡存在但拿不到", "【追問 s2】其他",
     "【追問 s2】出示 orphan\n旁白：嗯。\n\n【卡片 orphan】沒人給\n種類：證物\n\n【追問 s2】其他", "永遠拿不到"),
    ("辯解超過 3 輪", "【辯解】\n主張：還是不是我。",
     "【辯解】\n主張：三。\n可反駁：inf1\n回應：嗯。\n\n【辯解】\n主張：四。\n可反駁：inf1\n回應：嗯。\n\n【辯解】\n主張：還是不是我。", "要 2～3 輪"),
    ("本案配角沒寫身分", "【正解】", "【人物 qiuwen】秋紋\n貼身侍女。\n\n【正解】", "沒寫「身分」"),
    ("本案配角和主要人物撞名", "【正解】", "【人物 xiaoman2】小滿\n身分：同名\n\n【正解】", "撞名"),
    ("本案配角重複宣告", "【正解】", "【人物 qw】秋紋\n身分：甲\n\n【人物 qw2】秋紋\n身分：乙\n\n【正解】", "重複宣告"),
    ("本案配角名字含標點", "【正解】", "【人物 qw】秋紋（侍女）\n身分：甲\n\n【正解】", "只能用中文字"),
    ("本案配角名字有頓號", "【正解】", "【人物 qw】秋、紋\n身分：甲\n\n【正解】", "只能用中文字"),
    ("本案配角叫旁白", "【正解】", "【人物 qw】旁白\n身分：甲\n\n【正解】", "不能叫「旁白」"),
    ("本案配角名字是欄位名", "【正解】", "【人物 qw】身分\n身分：甲\n\n【正解】", "不能叫「旁白」或欄位名稱"),
    ("本案配角沒寫 id", "【正解】", "【人物】秋紋\n身分：甲\n\n【正解】", "要寫 id 與名字"),
    ("本案配角 id 和卡片重複", "【正解】", "【人物 ev1】秋紋\n身分：甲\n\n【正解】", "id 重複"),
    # 既有的檢查（M1 以前）
    ("試藥標題寫成藥材", "【正解】", "【試藥 藥材:banxia】細看\n\n【正解】", "不是藥材"),
    ("同一欄位寫兩次", "獲得：ev1\n正文一。", "獲得：ev1\n獲得：p1\n正文一。", "寫了兩次"),
    ("位置超出畫面", "位置：10 10 20 20", "位置：90 10 20 20", "超出畫面"),
    ("id 格式", "【查看 s1】看", "【查看 S-1】看", "只能用英文小寫"),
    ("登場人物不存在", "登場：卯卯", "登場：路人甲", "不在 yakushi_cast.js"),
]

passed = 0
failed = []


def check(name, fn):
    global passed
    try:
        fn()
        passed += 1
        print("ok - " + name)
    except AssertionError as e:
        failed.append(name)
        print("FAIL - " + name + "：" + str(e))


def ok_base():
    p = ys.parse_full(BASE, "base.txt")
    d = p.d
    assert d["requiredPuzzles"] == ["q1"]
    q = d["puzzles"][0]
    assert q["answer"] == ["ev1", "p1"] and q["gives"] == ["inf1"] and q["hint"] == "想想看。"
    assert q["miss"] == {"who": "maomao", "text": "不對。"}, q["miss"]
    assert q["lines"] == [{"who": "maomao", "text": "想通了。"}]
    assert d["skits"][0]["when"] == {"type": "card", "ref": "inf1"}
    pr = d["presses"]
    assert pr[0] == {"spot": "s2", "card": "ev1", "gives": ["tes1"], "lines": [{"who": None, "text": "招了。"}], "cost": 0}, pr[0]
    assert pr[1]["card"] is None and pr[1]["cost"] == 1
    assert d["cards"]["inf1"]["kind"] == "inference"
    assert p.meta["n_puzzles"] == (1, None) and p.warnings == []
    assert "【需求】" not in ys.to_js(d, "base.txt") and "owner" not in ys.to_js(d, "base.txt"), "需求不輸出到遊戲"


check("最小劇本可以轉換，欄位轉成引擎格式", ok_base)


def draft_warns():
    p = ys.parse_full(BASE.replace("疑點：1 以上", "疑點：2～4\n小劇場：3"), "base.txt")
    assert len(p.warnings) == 2, p.warnings
    assert "疑點 要 2～4，目前 1" in p.warnings[0], p.warnings


check("需求未達標但狀態是草稿：只有警告", draft_warns)


def every_when():
    for text, typ in (("開場後", "start"), ("推理前", "board"), ("解開 q1 後", "solved"), ("答錯 q1 時", "missed"), ("查看 s1 前", "spot")):
        d = ys.parse(BASE.replace("時機：取得 inf1 後", "時機：" + text), "base.txt")
        assert d["skits"][0]["when"]["type"] == typ, text


check("小劇場的六種時機都認得", every_when)


def outline_ok():
    out = ys.outline(ys.parse_full(BASE, "base.txt"))
    for want in ("■ 需求檢查", "○ 疑點：1", "q1【必要】", "└ 追問：出示 ev1（證物）", "k1「標題」", "■ 取得順序", "第 2 層："):
        assert want in out, want + " 不在大綱裡\n" + out


check("大綱包含需求檢查、疑點、追問、小劇場、取得順序", outline_ok)

for name, old, new, want in BAD:
    def run(old=old, new=new, want=want):
        assert BASE.count(old) == 1, "測試寫錯：原文要剛好出現一次：" + old
        try:
            ys.parse(BASE.replace(old, new), "bad.txt")
        except ys.ScriptError as e:
            msg = str(e)
            assert msg.startswith("bad.txt"), "錯誤訊息要以檔名開頭：" + msg
            if want:
                assert want in msg, f"訊息應包含「{want}」，實際：{msg}"
            return
        raise AssertionError("沒有被擋下")
    check("擋下：" + name, run)


def patient_only():
    # 「必要疑點只能靠病人」：p1 改成只從病人取得
    bad = BASE.replace("【問話 s2】問\n獲得：p1", "【問話 s2】問")
    bad = bad.replace("【正解】", "【病人 pt1】病人\n解方：shengjiang\n獲得：p1\n\n【正解】")
    bad = bad.replace("必要疑點：q1", "必要疑點：q1\n藥箱：shengjiang")
    try:
        ys.parse(bad, "bad.txt")
    except ys.ScriptError as e:
        assert "只能靠病人" in str(e), str(e)
        return
    raise AssertionError("沒有被擋下")


check("擋下：必要疑點／正解只能靠病人的證言", patient_only)


def local_people():
    # 宣告寫在檔尾也有效（預掃描）；配角可以當說話者與辯解對象
    text = BASE.replace("卯卯：開始。", "卯卯：開始。\n秋紋：「奴婢一直守著。」").replace(
        "主張：不是我。", "對象：秋紋\n主張：不是我。") + "\n【人物 qiuwen】秋紋\n身分：貼身侍女\n守在內殿的侍女。\n"
    d = ys.parse(text, "base.txt")
    assert d["story"]["intro"][1] == {"who": "qiuwen", "text": "「奴婢一直守著。」"}, d["story"]["intro"]
    assert d["rebuttals"][0]["who"] == "qiuwen"
    assert d["people"] == {"qiuwen": {"name": "秋紋", "role": "貼身侍女", "text": "守在內殿的侍女。"}}, d["people"]
    assert d["cast"] == ["maomao"]


check("本案配角：檔尾宣告也能當說話者與辯解對象", local_people)


def local_in_cast_field():
    text = BASE.replace("登場：卯卯", "登場：卯卯、秋紋") + "\n【人物 qiuwen】秋紋\n身分：貼身侍女\n"
    try:
        ys.parse(text, "bad.txt")
    except ys.ScriptError as e:
        assert "本案配角不用寫" in str(e), str(e)
        return
    raise AssertionError("沒有被擋下")


check("擋下：登場寫了本案配角", local_in_cast_field)


def char_count():
    n = ys.count_chars(ys.parse(BASE, "base.txt"))
    assert 30 < n < 120, n
    assert "玩家看得到的中文字：約" in ys.outline(ys.parse_full(BASE, "base.txt"))


check("字數統計（只算玩家看得到的字）", char_count)


def template_ok():
    p = ys.parse_full((ROOT / "docs" / "yakushi_script_template.txt").read_text(encoding="utf-8"), "template.txt")
    assert p.meta.get("status") == "草稿"


check("寫手範本 docs/yakushi_script_template.txt 能通過轉換", template_ok)


def real_files():
    cast = ys.load_cast()
    for src, _ in ys.CASE_FILES:
        ys.parse_full((ys.STORY_DIR / src).read_text(encoding="utf-8"), src, cast)


check("yakushi_story 的正式劇本全部通過", real_files)

CAL_OK = """【卷 1】入宮
季節：春

【劇情日 t1】
卷：1
日：2
期限：1

【劇情日 t2】
卷：1
日：4
"""
CAL_HOURS = {"t1": 6, "t2": 30}


def calendar_ok():
    cal = ys.parse_calendar(CAL_OK, "cal.txt", CAL_HOURS)
    assert cal["volumes"] == [{"id": 1, "title": "入宮", "season": "春"}], cal
    assert cal["entries"] == [
        {"caseId": "t1", "volume": 1, "day": 2, "days": 1},
        {"caseId": "t2", "volume": 1, "day": 4, "days": 4},   # 沒寫期限：ceil(30/12)+1
    ], cal


check("日曆：正確範例", calendar_ok)


def calendar_case_season():
    # 劇情日可以單獨寫季節（例：卷 3 是秋，案 3 的端午是夏）；沒寫就沒有這個欄位
    cal = ys.parse_calendar(CAL_OK.replace("卷：1\n日：4", "卷：1\n日：4\n季節：夏"), "cal.txt", CAL_HOURS)
    assert cal["entries"][1].get("season") == "夏" and "season" not in cal["entries"][0], cal


check("日曆：劇情日可以單獨寫季節", calendar_case_season)

CAL_BAD = [
    ("不認得的案件", CAL_OK.replace("劇情日 t2", "劇情日 t9"), "t9"),
    ("卷不存在", CAL_OK.replace("卷：1\n日：4", "卷：2\n日：4"), "卷 2"),
    ("期限是 0", CAL_OK.replace("期限：1", "期限：0"), "期限"),
    ("期限比需要的時辰短", CAL_OK.replace("日：4\n", "日：4\n期限：2\n"), "期限"),
    ("日數重疊", CAL_OK.replace("日：4", "日：2"), "重疊"),
    ("日不是數字", CAL_OK.replace("日：4", "日：四"), "日"),
    ("少了案件", CAL_OK.replace("【劇情日 t2】\n卷：1\n日：4\n", ""), "t2"),
    ("案件重複", CAL_OK + "\n【劇情日 t1】\n卷：1\n日：9\n", "重複"),
]


def calendar_bad(text, needle):
    def fn():
        assert text != CAL_OK, "測試字串沒有被替換"
        try:
            ys.parse_calendar(text, "cal.txt", CAL_HOURS)
        except ys.ScriptError as e:
            assert "cal.txt" in str(e) and needle in str(e), str(e)
            return
        raise AssertionError("沒有被擋下")
    return fn


for label, text, needle in CAL_BAD:
    check("日曆錯誤：" + label, calendar_bad(text, needle))


def real_calendar():
    cast = ys.load_cast()
    defs = {}
    for src, _ in ys.CASE_FILES:
        d = ys.parse_full((ys.STORY_DIR / src).read_text(encoding="utf-8"), src, cast).d
        defs[d["id"]] = d
    w = yw.load_world(cast)
    cal = ys.load_calendar(defs, {p["id"] for p in w["places"]})
    yw.check_links(w, defs, cal)
    assert [e["caseId"] for e in cal["entries"]] == list(defs), cal


check("yakushi_story/calendar.txt 通過", real_calendar)

MAP_OK = """【區域 inner】內廷

【地點 a】甲處
區域：inner
位置：0 0 10 10
甲處的說明。

【地點 b】乙處
區域：inner
位置：50 0 10 10

【地點 c】丙處
區域：inner
位置：0 50 10 10
開放：卷 2

【路徑 ab】甲到乙
從：a
到：b
點：30 5

【路人 w1】小宦官
路線：a→b、b→a
"""

NPC_OK = """【人物 xiaoman】小滿
外觀：綁著兩條辮子的下女
觀察：指尖有皂角味。
觀察午：袖口沾了麵粉。

【日程 xiaoman】
早：a｜在井邊洗衣
午：b→a｜提著籃子往甲處走
夜：c｜已經睡了

【日程 xiaoman 案 t1 日 1】
早：b｜在乙處張望

【接觸 xiaoman】初次
小滿：你就是新來的？

【接觸 xiaoman】其他
小滿：又是你。
"""


def world_ok():
    w = yw.parse_map(MAP_OK, "map.txt")
    yw.parse_npcs(w, [("xiaoman.txt", NPC_OK)], ys.load_cast())
    yw.finalize(w)
    assert [p["id"] for p in w["places"]] == ["a", "b", "c"]
    assert w["places"][0]["text"] == "甲處的說明。" and w["places"][2]["open"] == 2
    assert w["paths"][0] == {"id": "ab", "name": "甲到乙", "from": "a", "to": "b", "points": [[30, 5]]}, w["paths"][0]
    assert w["walkers"][0]["routes"][1] == {"from": "b", "to": "a", "path": "ab", "reverse": True}
    p = w["people"]["xiaoman"]
    assert p["observe"] == {"default": "指尖有皂角味。", "noon": "袖口沾了麵粉。"}, p["observe"]
    assert p["schedule"]["base"]["noon"] == {"from": "b", "to": "a", "path": "ab", "reverse": True, "doing": "提著籃子往甲處走"}
    assert p["schedule"]["overrides"] == [{"case": "t1", "day": 1, "slots": {"morning": {"place": "b", "doing": "在乙處張望"}}}]
    assert p["contact"]["first"] == [{"who": "xiaoman", "text": "你就是新來的？"}]
    assert "_b" not in str(w), "內部欄位不能輸出"
    js = yw.world_to_js(w)
    assert "registerWorld(DEF)" in js and "PriTestYakushiMap" in js


check("世界檔：正確範例", world_ok)

# (說明, 地圖檔, 人物檔, 錯誤訊息要包含的字)
WORLD_BAD = [
    ("地點的區域不存在", MAP_OK.replace("區域：inner\n位置：50", "區域：outer\n位置：50"), NPC_OK, "區域「outer」"),
    ("位置超出地圖", MAP_OK.replace("位置：50 0 10 10", "位置：95 0 10 10"), NPC_OK, "超出地圖"),
    ("路徑端點不存在", MAP_OK.replace("到：b", "到：z"), NPC_OK, "z 不是任何【地點】"),
    ("路人路線沒有路徑", MAP_OK.replace("路線：a→b、b→a", "路線：a→c"), NPC_OK, "沒有【路徑】"),
    ("不認得的段落", MAP_OK + "\n【商店 s】雜貨\n", NPC_OK, "不認得的段落"),
    ("人物不在人物表", MAP_OK, NPC_OK.replace("【人物 xiaoman】小滿", "【人物 nobody】路人"), "yakushi_cast.js"),
    ("人物沒寫外觀", MAP_OK, NPC_OK.replace("外觀：綁著兩條辮子的下女\n", ""), "外觀"),
    ("日程的地點不存在", MAP_OK, NPC_OK.replace("早：a｜在井邊洗衣", "早：zz｜在井邊洗衣"), "zz"),
    ("日程沒寫在做什麼", MAP_OK, NPC_OK.replace("早：a｜在井邊洗衣", "早：a"), "在做什麼"),
    ("日程走動沒有路徑", MAP_OK, NPC_OK.replace("午：b→a｜", "午：a→c｜"), "沒有【路徑】"),
    ("缺少初次接觸", MAP_OK, NPC_OK.replace("【接觸 xiaoman】初次\n小滿：你就是新來的？\n", ""), "初次"),
    ("接觸標題寫錯", MAP_OK, NPC_OK.replace("【接觸 xiaoman】其他", "【接觸 xiaoman】平常"), "初次／其他"),
    ("沒有日程", MAP_OK, NPC_OK.replace("【日程 xiaoman】\n早：a｜在井邊洗衣\n午：b→a｜提著籃子往甲處走\n夜：c｜已經睡了\n", ""), "沒有【日程"),
    ("卯卯不放在地圖上", MAP_OK, NPC_OK.replace("xiaoman", "maomao").replace("小滿", "卯卯"), "主角"),
]


def world_bad(map_text, npc_text, needle):
    def fn():
        try:
            w = yw.parse_map(map_text, "map.txt")
            yw.parse_npcs(w, [("xiaoman.txt", npc_text)], ys.load_cast())
        except ys.ScriptError as e:
            assert needle in str(e), str(e)
            assert ("map.txt:" in str(e)) or ("xiaoman.txt:" in str(e)), str(e)
            return
        raise AssertionError("沒有被擋下")
    return fn


for label, m_text, n_text, needle in WORLD_BAD:
    check("世界檔錯誤：" + label, world_bad(m_text, n_text, needle))


def real_world():
    w = yw.load_world(ys.load_cast())
    home = [p["id"] for p in w["places"] if p["area"] == "inner"]
    assert len(home) == 8, home
    assert [a["id"] for a in w["areas"]] == ["inner", "city", "huajie"], w["areas"]   # M6：宮外分南市、花街（2026-12-18）
    assert w["pano"]["id"] == "fengjing" and all(a["pos"] for a in w["areas"]), w["pano"]
    assert "gate" in next(p for p in w["places"] if p["id"] == "gate")["facilities"]
    assert sorted(w["people"]) == ["baisanxing", "bolao", "dinghu", "duheng", "feitong", "gepo", "handang", "liang", "ludalu", "qin",
                                   "sangpo", "tianshen", "wenlan", "xiaoman", "xuanshi", "xuejuan", "yuetang",
                                   "zhou"], sorted(w["people"])   # 2026-12-22：宮外的五人；2026-12-28：市井人物 7 人
    yb.load_bonds(w, {src[:-4] for src, _ in ys.CASE_FILES})   # "case1.txt" → "case1"
    xm = w["people"]["xiaoman"]
    assert [q["id"] for q in xm["quests"]] == ["xiaoman_1", "xiaoman_2", "xiaoman_3"], xm["quests"]
    q1 = xm["quests"][0]
    assert q1["place"] == "garden" and q1["needs"]["day"] == 2 and q1["finish"] == {"kind": "money", "n": 2}, q1
    assert xm["quests"][1]["finish"] == {"kind": "herb", "id": "jiegeng"}
    assert xm["quests"][2]["finish"] == {"kind": "talk"}
    assert [p["id"] for p in xm["pages"]] == ["xiaoman_p1", "xiaoman_p2", "xiaoman_p3"]
    assert "trust2" in xm["contact"]
    assert w["people"]["xuanshi"]["quests"] == [] and w["people"]["duheng"]["quests"] == []   # 主線人物不做支線
    outside = {"duheng", "gepo", "yuetang", "xuejuan", "feitong", "baisanxing", "tianshen"}
    assert {k for k, p in w["people"].items() if p.get("acquainted")} == outside, "卯卯進宮前就認識的人"
    assert {k for k, p in w["people"].items() if p.get("awake")} == {"handang", "qin", "dinghu", "wenlan"}, "夜裡醒著的人"
    for pid, p in w["people"].items():
        if pid not in ("xuanshi", "duheng"):
            assert len(p["quests"]) >= 3, f"{pid} 的支線至少 3 步"
        assert len(p["pages"]) >= 3, f"{pid} 的人物頁至少 3 頁"
    # 宮外最早午後才到得了（出宮耗 1 時段），每個宮外地點在午或暮要有人
    area = {p["id"]: p["area"] for p in w["places"]}
    for pl in (x for x in area if area[x] != "inner"):
        who = [k for k, p in w["people"].items() for s in ("noon", "dusk") if p["schedule"]["base"].get(s, {}).get("place") == pl]
        assert who, f"{pl} 午、暮都沒有人"


check("yakushi_story/world、npc 通過", real_world)

FOLLOW = "\n【跟上去 f1】跟上去看看\n對象：小滿\n日：1\n時段：早\n獲得：tes1\n旁白：她去了乙處。\n"


def follow_ok():
    d = ys.parse(BASE + FOLLOW, "base.txt")
    assert d["follows"] == [{"id": "f1", "title": "跟上去看看", "npc": "xiaoman", "day": 1, "slots": ["morning"],
                             "requires": [], "gives": ["tes1"], "lines": [{"who": None, "text": "她去了乙處。"}]}], d["follows"]
    assert ys.parse(BASE, "base.txt")["follows"] == []


check("【跟上去】：正確範例", follow_ok)

# (說明, 整份劇本, 錯誤訊息要包含的字)
FOLLOW_BAD = [
    ("沒寫對象", BASE + FOLLOW.replace("對象：小滿\n", ""), "對象"),
    ("對象不是人物", BASE + FOLLOW.replace("對象：小滿", "對象：路人甲"), "對象"),
    ("時段寫錯", BASE + FOLLOW.replace("時段：早", "時段：清晨"), "時段"),
    ("日不是數字", BASE + FOLLOW.replace("日：1", "日：一"), "日"),
    ("沒寫獲得", BASE + FOLLOW.replace("獲得：tes1\n", ""), "獲得"),
    ("獲得的卡不存在", BASE + FOLLOW.replace("獲得：tes1", "獲得：zz9"), "zz9"),
    ("沒有對白", BASE + FOLLOW.replace("旁白：她去了乙處。\n", ""), "沒有對白"),
    # ev_f 只有跟上去拿得到，卻被疑點 q1 當成「需要」
    ("只有跟上去拿得到的卡被疑點用到",
     BASE.replace("需要：ev1\n答案", "需要：ev_f\n答案") + FOLLOW.replace("獲得：tes1", "獲得：ev_f") + "\n【卡片 ev_f】跟來的\n種類：證物\n",
     "額外證據"),
    ("重複", BASE + FOLLOW + FOLLOW, "重複"),
]


def follow_bad(text, needle):
    def fn():
        try:
            ys.parse(text, "base.txt")
        except ys.ScriptError as e:
            assert needle in str(e), str(e)
            return
        raise AssertionError("沒有被擋下")
    return fn


for label, text, needle in FOLLOW_BAD:
    check("【跟上去】錯誤：" + label, follow_bad(text, needle))


def calendar_place():
    text = CAL_OK.replace("期限：1\n", "期限：1\n地點：a\n").replace("日：4\n", "日：4\n地點：b\n")
    cal = ys.parse_calendar(text, "cal.txt", CAL_HOURS, {"a", "b"})
    assert [e["place"] for e in cal["entries"]] == ["a", "b"], cal
    for bad, needle in ((CAL_OK, "地點"), (text.replace("地點：b", "地點：zz"), "zz")):
        try:
            ys.parse_calendar(bad, "cal.txt", CAL_HOURS, {"a", "b"})
        except ys.ScriptError as e:
            assert needle in str(e), str(e)
            assert str(e).startswith("cal.txt:4:" if needle == "地點" else "cal.txt:10:"), "行號要指向那一筆【劇情日】：" + str(e)
        else:
            raise AssertionError("沒有被擋下：" + needle)


check("日曆：地點（有地圖時必填、要在地圖上）", calendar_place)


def links():
    w = yw.parse_map(MAP_OK, "map.txt")
    yw.parse_npcs(w, [("xiaoman.txt", NPC_OK)], ys.load_cast())
    yw.finalize(w)
    cal = {"volumes": [{"id": 1}], "entries": [{"caseId": "t1", "volume": 1, "day": 2, "days": 2, "place": "a"}]}
    d = ys.parse(BASE + FOLLOW, "base.txt")
    yw.check_links(w, {"t1": d}, cal)                       # 第 1 天早上：覆寫成在乙處 → 跟得到
    for txt, cal2, needle in (
        (FOLLOW.replace("對象：小滿", "對象：韓當"), cal, "沒有人物檔"),
        (FOLLOW.replace("時段：早", "時段：暮"), cal, "永遠跟不到"),           # 小滿暮時沒有日程
        (FOLLOW.replace("日：1", "日：3"), cal, "超過期限"),
        (FOLLOW, {"volumes": [{"id": 1}], "entries": [{"caseId": "t1", "volume": 1, "day": 2, "days": 2, "place": "c"}]}, "卷 2 才開放"),
    ):
        try:
            yw.check_links(w, {"t1": ys.parse(BASE + txt, "base.txt")}, cal2)
        except ys.ScriptError as e:
            assert needle in str(e), str(e)
        else:
            raise AssertionError("沒有被擋下：" + needle)


check("交叉檢查：日曆地點、跟上去的對象", links)

DAILY_OK = """【日課 laundry】洗衣
地點：a

【日課題 l1】黃漬
旁白：袖口一圈黃。
問：這是什麼？
選項：薑黃、雄黃、蛋黃
答案：薑黃
獲得：錢 2、藥材 甘草、許可 1
對了：卯卯：薑黃。
對了：旁白：洗掉了。
錯了：旁白：沒洗掉。

【日課題 l2】紅點
問：這是什麼？
選項：紅花、胭脂
答案：胭脂
對了：卯卯：胭脂。
錯了：旁白：不對。

【日課題 l3】白粉
問：這是什麼？
選項：麵粉、石灰
答案：麵粉
對了：卯卯：麵粉。
錯了：旁白：不對。
"""


def daily_ok():
    d = yd.parse_daily(DAILY_OK, "laundry.txt", {"a", "b"}, ys.load_cast(), ys.load_herb_names())
    assert (d["id"], d["name"], d["place"]) == ("laundry", "洗衣", "a"), d
    q = d["questions"][0]
    assert q["lines"] == [{"who": None, "text": "袖口一圈黃。"}], q["lines"]
    assert (q["ask"], q["options"], q["answer"]) == ("這是什麼？", ["薑黃", "雄黃", "蛋黃"], 0)
    assert q["gives"] == [{"kind": "money", "n": 2}, {"kind": "herb", "id": "gancao"}, {"kind": "pass", "n": 1}], q["gives"]
    assert q["right"] == [{"who": "maomao", "text": "薑黃。"}, {"who": None, "text": "洗掉了。"}], q["right"]
    assert d["questions"][1]["gives"] == [] and d["questions"][1]["lines"] == [] and d["questions"][1]["answer"] == 1
    js = yd.daily_to_js({"types": [d]})
    assert "registerChores(DEF)" in js and "PriTestYakushiChores" in js


check("日課檔：正確範例", daily_ok)

# (說明, 錯的文字, 錯誤訊息要包含的字)
DAILY_BAD = [
    ("沒有【日課】", DAILY_OK.replace("【日課 laundry】洗衣\n地點：a\n", ""), "【日課】"),
    ("地點不在地圖上", DAILY_OK.replace("地點：a", "地點：zz"), "zz"),
    ("答案不在選項裡", DAILY_OK.replace("答案：薑黃", "答案：硃砂"), "選項"),
    ("只有一個選項", DAILY_OK.replace("選項：紅花、胭脂", "選項：胭脂"), "2～4"),
    ("選項重複", DAILY_OK.replace("選項：紅花、胭脂", "選項：胭脂、胭脂"), "重複"),
    ("沒寫問", DAILY_OK.replace("問：這是什麼？\n選項：紅花", "選項：紅花"), "要寫「問」"),
    ("選項超過 4 個", DAILY_OK.replace("選項：紅花、胭脂", "選項：紅花、胭脂、血、墨、泥"), "2～4"),
    ("獲得 0", DAILY_OK.replace("獲得：錢 2", "獲得：錢 0"), "錢 N"),
    ("對了寫在問之前", DAILY_OK.replace("旁白：袖口一圈黃。", "對了：卯卯：太早了。"), "之後"),
    ("沒寫對了", DAILY_OK.replace("對了：卯卯：胭脂。\n", ""), "對了"),
    ("沒寫錯了", DAILY_OK.replace("錯了：旁白：沒洗掉。\n", ""), "錯了"),
    ("獲得寫錯", DAILY_OK.replace("獲得：錢 2", "獲得：金子 2"), "錢 N"),
    ("藥材不存在", DAILY_OK.replace("藥材 甘草", "藥材 仙丹"), "仙丹"),
    ("題目太少", DAILY_OK[:DAILY_OK.index("【日課題 l3】")], "至少 3 題"),
    ("題目 id 重複", DAILY_OK.replace("【日課題 l3】", "【日課題 l2】"), "重複"),
    ("問之後還有對白", DAILY_OK.replace("問：這是什麼？\n選項：薑黃", "問：這是什麼？\n旁白：多的一句。\n選項：薑黃"), "「問」之後"),
]


def daily_bad(text, needle):
    def fn():
        try:
            yd.parse_daily(text, "laundry.txt", {"a", "b"}, ys.load_cast(), ys.load_herb_names())
        except ys.ScriptError as e:
            assert needle in str(e), str(e)
            assert str(e).startswith("laundry.txt"), str(e)
            return
        raise AssertionError("沒有被擋下")
    return fn


for label, text, needle in DAILY_BAD:
    check("日課檔錯誤：" + label, daily_bad(text, needle))


def real_daily():
    w = yw.load_world(ys.load_cast())
    d = yd.load_daily(w)
    assert [t["id"] for t in d["types"]] == ["carry", "errand", "kitchen", "laundry", "sweep"], d["types"]
    for t in d["types"]:
        assert len(t["questions"]) >= yd.CHORE_MIN_QUESTIONS, t["id"]


check("yakushi_story/daily 通過", real_daily)


def daily_cross_files():
    from pathlib import Path
    import tempfile
    w = yw.load_world(ys.load_cast())
    old_dir = yd.STORY_DIR
    other = DAILY_OK.replace("【日課 laundry】洗衣\n地點：a", "【日課 carry】搬藥\n地點：clinic")
    for second, needle in ((other.replace("地點：clinic", "地點：laundry"), "一個地點只能有一種日課"),
                           (other, "日課題 id")):
        with tempfile.TemporaryDirectory() as tmp:
            d = Path(tmp) / yd.DAILY_DIR
            d.mkdir()
            (d / "a.txt").write_text(DAILY_OK.replace("地點：a", "地點：laundry"), encoding="utf-8")
            (d / "b.txt").write_text(second, encoding="utf-8")
            yd.STORY_DIR = Path(tmp)
            try:
                yd.load_daily(w)
            except ys.ScriptError as e:
                assert needle in str(e), str(e)
            else:
                raise AssertionError("沒有被擋下：" + needle)
            finally:
                yd.STORY_DIR = old_dir


check("日課檔錯誤：跨檔案（地點重複、題目 id 重複）", daily_cross_files)


BOND_NPC = NPC_OK + """
【接觸 xiaoman】信賴2
小滿：今天的飯幫你多盛了。

【支線 xiaoman_1】寄不出去的家書
條件：日 2、信賴 1、通關 t1
地點：a
提示：先湊 2 文錢。
完成：付 錢 2
獎勵：信賴 1、錢 1、許可 1、藥材 甘草
小滿：你識字對吧？
旁白：她搓著手。

【支線完成 xiaoman_1】
小滿：謝謝你。

【支線 xiaoman_2】娘的咳嗽
提示：認得桔梗。
完成：交 藥材 桔梗
獎勵：信賴 1
小滿：娘入冬就咳。

【支線完成 xiaoman_2】
卯卯：先給大夫看。

【人物頁 xiaoman_p1】同寢的小滿
話多，嘴快。
第二段。

【人物頁 xiaoman_p2】識字的人
解鎖：支線 xiaoman_1
只會寫自己的名字。

【人物頁 xiaoman_p3】棗樹
解鎖：信賴 3
棗樹。
"""


def _bond_world(npc_text):
    w = yw.parse_map(MAP_OK, "map.txt")
    files = [("xiaoman.txt", npc_text)]
    yw.parse_npcs(w, files, ys.load_cast())
    yw.finalize(w)
    yb.parse_bonds(w, files, ys.load_cast(), ys.load_herb_names(), {"t1"})
    return w


def bonds_ok():
    w = _bond_world(BOND_NPC)
    p = w["people"]["xiaoman"]
    assert p["contact"]["trust2"] == [{"who": "xiaoman", "text": "今天的飯幫你多盛了。"}], p["contact"]
    q1, q2 = p["quests"]
    assert (q1["id"], q1["title"], q1["hint"], q1["place"]) == ("xiaoman_1", "寄不出去的家書", "先湊 2 文錢。", "a"), q1
    assert q1["needs"] == {"day": 2, "trust": 1, "cleared": ["t1"], "quests": []}, q1["needs"]
    assert q1["finish"] == {"kind": "money", "n": 2}, q1["finish"]
    assert q1["gives"] == [{"kind": "trust", "n": 1}, {"kind": "money", "n": 1}, {"kind": "pass", "n": 1}, {"kind": "herb", "id": "gancao"}], q1["gives"]
    assert q1["ask"] == [{"who": "xiaoman", "text": "你識字對吧？"}, {"who": None, "text": "她搓著手。"}], q1["ask"]
    assert q1["done"] == [{"who": "xiaoman", "text": "謝謝你。"}], q1["done"]
    assert q2["place"] is None and q2["needs"] == {"day": 0, "trust": 0, "cleared": [], "quests": []}
    assert q2["finish"] == {"kind": "herb", "id": "jiegeng"}, q2["finish"]
    pg = p["pages"]
    assert [x["id"] for x in pg] == ["xiaoman_p1", "xiaoman_p2", "xiaoman_p3"]
    assert pg[0] == {"id": "xiaoman_p1", "title": "同寢的小滿", "text": "話多，嘴快。\n第二段。", "unlock": {"kind": "met"}}, pg[0]
    assert pg[1]["unlock"] == {"kind": "quest", "id": "xiaoman_1"} and pg[2]["unlock"] == {"kind": "trust", "n": 3}
    assert "_b" not in str(w), "內部欄位不能輸出"


check("支線與人物頁：正確範例", bonds_ok)


def bonds_default_empty():
    w = _bond_world(NPC_OK)
    assert w["people"]["xiaoman"]["quests"] == [] and w["people"]["xiaoman"]["pages"] == []


check("支線與人物頁：沒寫就是空陣列", bonds_default_empty)

# (說明, 錯的人物檔, 錯誤訊息要包含的字)
BOND_BAD = [
    ("id 沒用人物 id 開頭", BOND_NPC.replace("【支線 xiaoman_2】", "【支線 mom_2】").replace("【支線完成 xiaoman_2】", "【支線完成 mom_2】"), "xiaoman_ 開頭"),
    ("沒寫提示", BOND_NPC.replace("提示：先湊 2 文錢。\n", ""), "提示"),
    ("沒寫獎勵", BOND_NPC.replace("獎勵：信賴 1\n小滿：娘入冬就咳。", "小滿：娘入冬就咳。"), "獎勵"),
    ("沒寫標題", BOND_NPC.replace("【支線 xiaoman_2】娘的咳嗽", "【支線 xiaoman_2】"), "標題"),
    ("沒有請託對白", BOND_NPC.replace("小滿：娘入冬就咳。\n", ""), "請託"),
    ("沒有支線完成", BOND_NPC.replace("【支線完成 xiaoman_2】\n卯卯：先給大夫看。\n", ""), "【支線完成 xiaoman_2】"),
    ("支線完成沒有對應", BOND_NPC + "\n【支線完成 xiaoman_9】\n小滿：咦？\n", "沒有對應"),
    ("支線完成沒有對白", BOND_NPC.replace("【支線完成 xiaoman_1】\n小滿：謝謝你。\n", "【支線完成 xiaoman_1】\n"), "對白"),
    ("支線 id 重複", BOND_NPC.replace("【支線 xiaoman_2】", "【支線 xiaoman_1】").replace("【支線完成 xiaoman_2】", "【支線完成 xiaoman_1】"), "重複"),
    ("條件寫錯", BOND_NPC.replace("條件：日 2、信賴 1、通關 t1", "條件：月 2"), "條件"),
    ("條件的信賴超過上限", BOND_NPC.replace("信賴 1、通關 t1", "信賴 6、通關 t1"), "1～5"),
    ("條件的案件不存在", BOND_NPC.replace("通關 t1", "通關 t9"), "t9"),
    ("條件的支線不存在", BOND_NPC.replace("通關 t1", "支線 qin_9"), "qin_9"),
    ("條件的支線是自己後面那一步", BOND_NPC.replace("通關 t1", "支線 xiaoman_2"), "永遠不會先完成"),
    ("條件的支線是自己", BOND_NPC.replace("通關 t1", "支線 xiaoman_1"), "永遠不會先完成"),
    ("地點不存在", BOND_NPC.replace("地點：a\n提示：先湊", "地點：zz\n提示：先湊"), "zz"),
    # NPC_OK 的覆寫（案 t1 日 1 早：b）會讓 b 算停留，先拿掉；剩下的 b 只在「午：b→a」的走動路線上
    ("日程從不停在那個地點", BOND_NPC.replace("【日程 xiaoman 案 t1 日 1】\n早：b｜在乙處張望\n", "").replace("地點：a\n提示：先湊", "地點：b\n提示：先湊"), "永遠接不到"),
    ("完成寫錯", BOND_NPC.replace("完成：付 錢 2", "完成：跳舞"), "完成"),
    ("完成的藥材不存在", BOND_NPC.replace("完成：交 藥材 桔梗", "完成：交 藥材 仙丹"), "仙丹"),
    ("獎勵寫錯", BOND_NPC.replace("獎勵：信賴 1、錢 1", "獎勵：金子 1、錢 1"), "獎勵"),
    ("獎勵的信賴是 0", BOND_NPC.replace("獎勵：信賴 1\n", "獎勵：信賴 0\n"), "1～5"),
    ("人物頁沒寫正文", BOND_NPC.replace("【人物頁 xiaoman_p3】棗樹\n解鎖：信賴 3\n棗樹。\n", "【人物頁 xiaoman_p3】棗樹\n解鎖：信賴 3\n"), "正文"),
    ("人物頁解鎖寫錯", BOND_NPC.replace("解鎖：信賴 3", "解鎖：天亮"), "解鎖"),
    ("人物頁解鎖的支線不存在", BOND_NPC.replace("解鎖：支線 xiaoman_1", "解鎖：支線 xiaoman_9"), "xiaoman_9"),
    ("人物頁 id 重複", BOND_NPC.replace("【人物頁 xiaoman_p3】", "【人物頁 xiaoman_p2】"), "重複"),
    ("接觸信賴超過上限", BOND_NPC.replace("【接觸 xiaoman】信賴2", "【接觸 xiaoman】信賴6"), "信賴N"),
]


def bonds_bad(npc_text, needle):
    def fn():
        try:
            _bond_world(npc_text)
        except ys.ScriptError as e:
            assert needle in str(e), str(e)
            assert str(e).startswith("xiaoman.txt"), str(e)
            return
        raise AssertionError("沒有被擋下")
    return fn


for label, n_text, needle in BOND_BAD:
    check("支線檔錯誤：" + label, bonds_bad(n_text, needle))


def bonds_main_character():
    w = yw.parse_map(MAP_OK, "map.txt")
    npc = NPC_OK.replace("【人物 xiaoman】小滿", "【人物 xuanshi】玄氏").replace("xiaoman", "xuanshi").replace("小滿：", "玄氏：")
    files = [("xuanshi.txt", npc + "\n【支線 xuanshi_1】秘密\n提示：無\n獎勵：信賴 1\n玄氏：嗯。\n\n【支線完成 xuanshi_1】\n玄氏：好。\n")]
    yw.parse_npcs(w, files, ys.load_cast())
    try:
        yb.parse_bonds(w, files, ys.load_cast(), ys.load_herb_names(), set())
    except ys.ScriptError as e:
        assert "主線人物" in str(e), str(e)
        return
    raise AssertionError("主線人物的支線沒有被擋下")


check("支線檔錯誤：主線人物不做支線", bonds_main_character)


def bonds_wait_other():
    """條件「支線 id」：可以等別的檔案的人；兩個人互相等就擋下。"""
    def world(xm_need, qin_need):
        w = yw.parse_map(MAP_OK, "map.txt")
        xm = BOND_NPC.replace("條件：日 2、信賴 1、通關 t1", "條件：" + xm_need)
        qin = NPC_OK.replace("【人物 xiaoman】小滿", "【人物 qin】秦尚宮").replace("xiaoman", "qin").replace("小滿：", "秦尚宮：")
        qin += f"\n【支線 qin_1】名冊\n{qin_need}提示：無\n獎勵：信賴 1\n秦尚宮：嗯。\n\n【支線完成 qin_1】\n秦尚宮：好。\n"
        files = [("qin.txt", qin), ("xiaoman.txt", xm)]
        yw.parse_npcs(w, files, ys.load_cast())
        yb.parse_bonds(w, files, ys.load_cast(), ys.load_herb_names(), {"t1"})
        return w
    w = world("日 2、支線 qin_1", "")
    assert w["people"]["xiaoman"]["quests"][0]["needs"] == {"day": 2, "trust": 0, "cleared": [], "quests": ["qin_1"]}
    try:
        world("支線 qin_1", "條件：支線 xiaoman_1\n")
    except ys.ScriptError as e:
        assert "永遠不會先完成" in str(e), str(e)
        return
    raise AssertionError("互相等的支線沒有被擋下")


check("支線的條件可以等別人的支線", bonds_wait_other)



# ---- M5～M6：採藥、市集、方劑、委託、風物（site_src/yakushi_items.py）----
from site_src import yakushi_items as yi  # noqa: E402

ITEM_MAP = MAP_OK.replace("【地點 a】甲處\n區域：inner\n", "【地點 a】甲處\n區域：inner\n設施：調製、委託板\n").replace(
    "【地點 b】乙處\n區域：inner\n", "【地點 b】乙處\n區域：inner\n設施：市集\n") + """
【採藥 a】
卷1：薄荷、甘草
卷2：金銀花

【市集 b】
卷1：甘草 2、綠豆 3
"""

FORMULA_OK = """【方劑 fm_tea】薄荷甘草茶
藥材：薄荷、甘草
效果：提神
提示：涼涼的葉子配甜根。
說明一行。

【方劑 fm_soup】綠豆甘草湯
藥材：綠豆、甘草
效果：消暑
提示：夏天的湯。
說明。
"""

REQUEST_OK = """【委託 rq_tea】值夜的茶
地點：a
條件：日 2、卷 1、通關 t1
需要：方劑 薄荷甘草茶
獎勵：錢 2、許可 1、藥材 甘草、信賴 xiaoman 1
重複：可
旁白：布告欄上的字。

【委託完成 rq_tea】
小滿：謝謝。

【委託 rq_herb】要甘草
地點：a
需要：藥材 甘草 2
獎勵：錢 1
旁白：要兩把甘草。

【委託完成 rq_herb】
旁白：收下了。
"""

CODEX_OK = """【風物 cu_a】低頭
正文。

【風物 cu_b】井
解鎖：委託 rq_tea
井水。

【風物 cu_c】艾草
解鎖：卷 3
艾草。
"""


def _items_world(map_text=ITEM_MAP, formula=FORMULA_OK, request=REQUEST_OK, codex=CODEX_OK):
    w = yw.parse_map(map_text, "map.txt")
    yw.parse_npcs(w, [("xiaoman.txt", NPC_OK)], ys.load_cast())
    yw.finalize(w)
    herbs = ys.load_herb_names()
    fms = yi.parse_formulas([("formula/f.txt", formula)], herbs)
    yi.parse_items(w, map_text, fms, [("request/r.txt", request)], [("codex/c.txt", codex)], {"types": []},
                   ys.load_cast(), herbs, {"t1"}, 4)
    return w


def items_ok():
    w = _items_world()
    assert w["places"][0]["facilities"] == ["brew", "board"] and w["places"][1]["facilities"] == ["market"]
    assert w["gather"] == {"a": {"1": ["bohe", "gancao"], "2": ["jinyinhua"]}}, w["gather"]
    assert w["market"] == {"b": {"1": [{"id": "gancao", "price": 2}, {"id": "lvdou", "price": 3}]}}, w["market"]
    f = w["formulas"][0]
    assert f == {"id": "fm_tea", "name": "薄荷甘草茶", "herbs": ["bohe", "gancao"], "effect": "提神",
                 "hint": "涼涼的葉子配甜根。", "text": "說明一行。"}, f
    r = w["requests"][0]
    assert r["needs"] == {"day": 2, "vol": 1, "cleared": ["t1"]} and r["repeat"] is True, r
    assert r["item"] == {"kind": "formula", "id": "fm_tea", "n": 1}, r["item"]
    assert r["gives"] == [{"kind": "money", "n": 2}, {"kind": "pass", "n": 1}, {"kind": "herb", "id": "gancao"},
                          {"kind": "trust", "who": "xiaoman", "n": 1}], r["gives"]
    assert r["done"] == [{"who": "xiaoman", "text": "謝謝。"}] and w["requests"][1]["item"] == {"kind": "herb", "id": "gancao", "n": 2}
    assert [c["unlock"] for c in w["codex"]] == [{"kind": "start"}, {"kind": "request", "id": "rq_tea"}, {"kind": "volume", "n": 3}]
    assert "'_b'" not in str(w), [k for k in str(w).split() if "_b" in k][:5]


check("藥箱資料：正確範例（採藥、市集、方劑、委託、風物）", items_ok)


def items_empty():
    w = _items_world(MAP_OK, "", "", "")
    assert w["gather"] == {} and w["market"] == {} and w["formulas"] == [] and w["requests"] == [] and w["codex"] == []
    assert all(p["facilities"] == [] for p in w["places"])


check("藥箱資料：沒寫就是空的", items_empty)

# (說明, 改哪個（map/formula/request/codex）, 原文, 改成, 錯誤訊息要包含的字)
ITEM_BAD = [
    ("設施寫錯", "map", "設施：市集", "設施：當鋪", "設施"),
    ("採藥的地點不存在", "map", "【採藥 a】", "【採藥 zz】", "zz"),
    ("採藥的藥材不存在", "map", "卷2：金銀花", "卷2：仙丹", "仙丹"),
    ("採藥沒寫卷", "map", "卷1：薄荷、甘草\n卷2：金銀花\n", "", "至少寫一卷"),
    ("市集的地點沒有市集設施", "map", "【市集 b】", "【市集 a】", "設施：市集"),
    ("市集沒寫價錢", "map", "甘草 2、綠豆 3", "甘草、綠豆 3", "價錢"),
    ("有市集設施卻沒有【市集】", "map", "【市集 b】\n卷1：甘草 2、綠豆 3\n", "", "【市集 b】"),
    ("方劑 id 沒用 fm_ 開頭", "formula", "【方劑 fm_tea】", "【方劑 tea】", "fm_"),
    ("方劑只有 1 味", "formula", "藥材：薄荷、甘草", "藥材：薄荷", "2～3"),
    ("方劑的組合重複", "formula", "藥材：綠豆、甘草", "藥材：甘草、薄荷", "一樣"),
    ("方劑沒寫提示", "formula", "提示：夏天的湯。\n", "", "提示"),
    ("方劑沒有說明", "formula", "提示：夏天的湯。\n說明。\n", "提示：夏天的湯。\n", "說明"),
    ("委託 id 沒用 rq_ 開頭", "request", "【委託 rq_herb】", "【委託 herb】", "rq_"),
    ("委託的地點沒有委託板", "request", "地點：a\n需要：藥材", "地點：b\n需要：藥材", "委託板"),
    ("委託沒寫需要", "request", "需要：藥材 甘草 2\n", "", "需要"),
    ("委託的需要寫錯", "request", "需要：藥材 甘草 2", "需要：銀子 2", "需要"),
    ("委託的方劑不存在", "request", "需要：方劑 薄荷甘草茶", "需要：方劑 仙丹", "仙丹"),
    ("委託的信賴對象不存在", "request", "信賴 xiaoman 1", "信賴 nobody 1", "nobody"),
    ("委託的條件寫錯", "request", "條件：日 2、卷 1、通關 t1", "條件：月 2", "條件"),
    ("委託只限的卷不存在", "request", "條件：日 2、卷 1、通關 t1", "條件：只限卷 5", "永遠不會出現"),
    ("委託沒有委託完成", "request", "【委託完成 rq_herb】\n旁白：收下了。\n", "", "【委託完成 rq_herb】"),
    ("委託完成沒有對應", "request", "旁白：收下了。\n", "旁白：收下了。\n\n【委託完成 rq_zz】\n旁白：咦。\n", "rq_zz"),
    ("風物 id 沒用 cu_ 開頭", "codex", "【風物 cu_a】", "【風物 a】", "cu_"),
    ("風物解鎖的委託不存在", "codex", "解鎖：委託 rq_tea", "解鎖：委託 rq_zz", "rq_zz"),
    ("風物解鎖寫錯", "codex", "解鎖：卷 3", "解鎖：天亮", "解鎖"),
    ("風物沒有正文", "codex", "【風物 cu_c】艾草\n解鎖：卷 3\n艾草。\n", "【風物 cu_c】艾草\n解鎖：卷 3\n", "正文"),
]


def items_bad(which, old, new, needle):
    def fn():
        texts = {"map": ITEM_MAP, "formula": FORMULA_OK, "request": REQUEST_OK, "codex": CODEX_OK}
        assert texts[which].count(old) == 1, ("測試的原文要剛好出現一次", old)
        texts[which] = texts[which].replace(old, new)
        try:
            _items_world(texts["map"], texts["formula"], texts["request"], texts["codex"])
        except ys.ScriptError as e:
            assert needle in str(e), str(e)
            return
        raise AssertionError("沒有被擋下")
    return fn


for label, which, old, new, needle in ITEM_BAD:
    check("藥箱資料錯誤：" + label, items_bad(which, old, new, needle))


def items_unobtainable():
    herbs = ys.load_herb_names()
    w = yw.parse_map(ITEM_MAP, "map.txt")
    yw.finalize(w)
    fms = yi.parse_formulas([("formula/f.txt", FORMULA_OK.replace("藥材：綠豆、甘草", "藥材：人參、甘草"))], herbs)
    try:
        yi.parse_items(w, ITEM_MAP, fms, [], [], {"types": []}, ys.load_cast(), herbs, set())
    except ys.ScriptError as e:
        assert "人參" in str(e) and "取得管道" in str(e), str(e)
        return
    raise AssertionError("拿不到的藥材沒有被擋下")


check("藥箱資料錯誤：方劑的藥材沒有任何取得管道", items_unobtainable)


def items_real():
    w = yw.load_world(ys.load_cast())
    herbs = ys.load_herb_names()
    case_ids = {src[:-4] for src, _ in ys.CASE_FILES}
    fms = yi.load_formulas(herbs)
    yb.load_bonds(w, case_ids, ys.load_cast(), herbs, fms)
    daily = yd.load_daily(w, ys.load_cast())
    cases = {src[:-4]: ys.parse_full((ys.STORY_DIR / src).read_text(encoding="utf-8"), src, ys.load_cast()).d for src, _ in ys.CASE_FILES}
    ye.load_events(w, ys.load_cast(), herbs, cases)
    yi.load_items(w, daily, ys.load_cast(), herbs, case_ids, fms)
    assert "garden" in w["gather"] and len(w["formulas"]) >= 4 and len(w["requests"]) >= 4 and len(w["codex"]) >= 3
    assert "brew" in [p for p in w["places"] if p["id"] == "dorm"][0]["facilities"]


check("yakushi_story 的採藥、方劑、委託、風物通過", items_real)



# ---- 小事件（2026-12-27）----
EVENT_OK = """【小事件 se_x】標題
地點：a
日：2
時段：早、午
條件：通關 case0
配角：阿寶、大廚＝case0 cook
問：是誰？
選項：貓，黑的那隻、狗
答案：狗
提示：看腳印。
獎勵：錢 1、信賴 xiaoman 1
一次答對：見識 甘草
卯卯［think］：（咦。）
大廚［angry］：「哼！」
阿寶：我沒有。

【查看 se_x l1】一
看一。
【查看 se_x l2】二
旁白：看二。
【查看 se_x l3】三
看三。
【小事件答錯 se_x】貓，黑的那隻
卯卯：不是。
【小事件結尾 se_x】
卯卯：是狗。
"""


def parse_event(text, name="x.txt"):
    w = {"places": [{"id": "a"}], "people": {"xiaoman": {}}}
    return ye.parse_events(w, [(name, text)], ys.load_cast(), ys.load_herb_names(), {"case0": {"people": {"cook": {"name": "大廚"}}}})


def event_ok():
    e = parse_event(EVENT_OK)[0]
    assert e["options"] == ["貓，黑的那隻", "狗"] and e["answer"] == 1 and e["wrong"][1] is None
    assert e["slots"] == ["morning", "noon"] and e["cleared"] == ["case0"] and e["day"] == 2
    assert e["lines"][1] == {"who": "cook", "of": "case0", "name": "大廚", "text": "「哼！」", "face": "angry"}
    assert e["lines"][2] == {"who": None, "name": "阿寶", "text": "我沒有。"}
    assert [x["id"] for x in e["looks"]] == ["l1", "l2", "l3"] and e["bonus"] == [{"kind": "learn", "id": "gancao"}]


check("小事件檔：正確範例", event_ok)


def event_own_portrait():
    """配角：名字＝event 代號 → 小事件自己的立繪，可以寫表情；圖還沒來也不報錯。"""
    e = parse_event(EVENT_OK.replace("配角：阿寶、", "配角：阿寶＝event abao、").replace("阿寶：我沒有。", "阿寶［cry］：我沒有。"))[0]
    assert e["lines"][2] == {"who": "abao", "of": "event", "name": "阿寶", "text": "我沒有。", "face": "cry"}, e["lines"][2]


check("小事件檔：配角用小事件自己的立繪", event_own_portrait)


def small_art():
    """方劑、風物小圖：照 id 收進 yakushi_art.js；檔名對不上 id 就擋下。"""
    import tempfile
    from pathlib import Path
    old = ys.FORMULA_ART_DIR, ys.CUSTOM_ART_DIR
    with tempfile.TemporaryDirectory() as d:
        ys.FORMULA_ART_DIR, ys.CUSTOM_ART_DIR = Path(d) / "f", Path(d) / "c"
        try:
            art = ys.load_art()
            assert art["formulas"] == [] and art["customs"] == [], "資料夾不存在＝沒有圖"
            ys.FORMULA_ART_DIR.mkdir(), ys.CUSTOM_ART_DIR.mkdir()
            (ys.FORMULA_ART_DIR / "fm_throat.webp").write_bytes(b"x")
            (ys.CUSTOM_ART_DIR / "cu_label.webp").write_bytes(b"x")
            art = ys.load_art()
            assert art["formulas"] == ["fm_throat"] and art["customs"] == ["cu_label"], art
            (ys.CUSTOM_ART_DIR / "cu_nope.webp").write_bytes(b"x")
            try:
                ys.load_art()
            except ys.ScriptError as e:
                assert "cu_nope" in str(e), str(e)
                return
            raise AssertionError("檔名錯誤沒有被擋下")
        finally:
            ys.FORMULA_ART_DIR, ys.CUSTOM_ART_DIR = old


check("方劑、風物小圖的掃描", small_art)


def scene_auto_bg():
    """沒寫「背景」的場所：有 <案件id>_<場所id>.webp 就自動用；案 6 的 5 個場景照要求書的檔名放進去就會出現。"""
    import re
    import tempfile
    from pathlib import Path
    text = (ys.STORY_DIR / "case6.txt").read_text(encoding="utf-8")
    want = re.findall(r"`(case6_[a-z_]+)`　", (ys.ROOT / "docs" / "yakushi_art_case6.md").read_text(encoding="utf-8").split("## 3.")[0])
    old = ys.SCENE_DIR
    with tempfile.TemporaryDirectory() as d:
        ys.SCENE_DIR = Path(d)
        try:
            assert all(not p.get("bg") for p in ys.parse_full(text, "case6.txt").d["places"]), "沒有圖＝沒有背景"
            for n in want:
                (Path(d) / f"{n}.webp").write_bytes(b"x")
            got = [p.get("bg") for p in ys.parse_full(text, "case6.txt").d["places"]]
            assert len(want) == 5 and sorted(got) == sorted(want), (want, got)
        finally:
            ys.SCENE_DIR = old


check("場所的插圖照檔名自動接上（案 6）", scene_auto_bg)


def event_bad(a, b, needle):
    def run():
        assert a in EVENT_OK
        try:
            parse_event(EVENT_OK.replace(a, b, 1))
        except ys.ScriptError as e:
            assert needle in str(e), str(e)
            return
        raise AssertionError("沒有被擋下")
    return run


for label, a, b, needle in (
    ("id 開頭", "【小事件 se_x】", "【小事件 x】", "se_"),
    ("沒寫提示", "提示：看腳印。\n", "", "提示"),
    ("地點不存在", "地點：a", "地點：zz", "地點"),
    ("日不是數字", "日：2", "日：二", "日"),
    ("時段寫錯", "時段：早、午", "時段：早、晚", "時段"),
    ("條件的案件不存在", "通關 case0", "通關 case99", "條件"),
    ("答案不在選項", "答案：狗", "答案：鳥", "答案"),
    ("說話者沒宣告", "阿寶：我沒有。", "阿飽：我沒有。", "阿飽"),
    ("沒有立繪卻寫表情", "阿寶：我沒有。", "阿寶［angry］：我沒有。", "立繪"),
    ("配角借用的立繪不存在", "case0 cook", "case0 nobody", "nobody"),
    ("查看太少", "【查看 se_x l3】三\n看三。\n", "", "3～4"),
    ("查看代號重複", "【查看 se_x l3】", "【查看 se_x l2】", "重複"),
    ("錯選項沒有回應", "【小事件答錯 se_x】貓，黑的那隻\n卯卯：不是。\n", "", "小事件答錯"),
    ("沒有結尾", "【小事件結尾 se_x】\n卯卯：是狗。\n", "", "結尾"),
    ("段落 id 不同", "【小事件結尾 se_x】", "【小事件結尾 se_y】", "se_x"),
    ("獎勵寫錯", "錢 1、", "錢一、", "獎勵"),
):
    check("小事件檔錯誤：" + label, event_bad(a, b, needle))


def i18n_no_dup():
    from site_src import i18n_yakushi as iy
    keys = [k for k, _ in iy._ROWS]
    dup = sorted({k for k in keys if keys.count(k) > 1})
    assert not dup, "i18n 鍵重複（後面的會蓋掉前面的）：" + "、".join(dup)


check("i18n_yakushi 的鍵不能重複", i18n_no_dup)


def items_volume_over():
    herbs = ys.load_herb_names()
    w = yw.parse_map(ITEM_MAP, "map.txt")
    yw.finalize(w)
    try:
        yi.parse_items(w, ITEM_MAP, [], [], [], {"types": []}, ys.load_cast(), herbs, set(), 1)
    except ys.ScriptError as e:
        assert "卷2" in str(e) and "1 卷" in str(e), str(e)
        return
    raise AssertionError("超過日曆卷數的採藥沒有被擋下")


check("藥箱資料錯誤：採藥寫了日曆沒有的卷", items_volume_over)


def items_self_source():
    herbs = ys.load_herb_names()
    w = yw.parse_map(MAP_OK.replace("【地點 a】甲處\n區域：inner\n", "【地點 a】甲處\n區域：inner\n設施：委託板\n"), "map.txt")
    yw.finalize(w)
    req = "【委託 rq_x】繞圈\n地點：a\n需要：藥材 人參\n獎勵：藥材 人參\n旁白：給我人參，我給你人參。\n\n【委託完成 rq_x】\n旁白：嗯。\n"
    try:
        yi.parse_items(w, MAP_OK, [], [("request/r.txt", req)], [], {"types": []}, ys.load_cast(), herbs, set())
    except ys.ScriptError as e:
        assert "取得管道" in str(e), str(e)
        return
    raise AssertionError("只能靠自己的獎勵拿到的藥材沒有被擋下")


check("藥箱資料錯誤：委託需要的藥材只能從自己的獎勵拿到", items_self_source)



# ---- M5e：調查點的時段／日／信賴、小劇場「日 N 時段」、【餘韻】、日課的信賴 ----
SPOT_T = "【查看 s3】夜裡再看\n時段：夜\n日：2\n正文。\n\n【問話 s4】熟人\n信賴：小滿 2\n她說了實話。\n"
AFTER = "\n【餘韻】\n信賴：小滿 1、周太醫 2\n旁白：過了幾天。\n小滿：謝謝。\n"


def m5e_ok():
    d = ys.parse(BASE.replace("【追問 s2】出示 ev1", SPOT_T + "\n【追問 s2】出示 ev1") + AFTER, "base.txt")
    sp = {s["id"]: s for s in d["places"][0]["spots"]}
    assert sp["s3"]["slots"] == ["night"] and sp["s3"]["day"] == 2, sp["s3"]
    assert sp["s4"]["trust"] == {"who": "xiaoman", "n": 2}, sp["s4"]
    assert d["aftermath"]["trust"] == [{"who": "xiaoman", "n": 1}, {"who": "zhou", "n": 2}], d["aftermath"]
    assert d["aftermath"]["lines"][1] == {"who": "xiaoman", "text": "謝謝。"}
    k = ys.parse(BASE.replace("時機：取得 inf1 後", "時機：日 2 暮"), "base.txt")["skits"][0]["when"]
    assert k == {"type": "time", "ref": None, "day": 2, "slot": "dusk"}, k
    assert ys.parse(BASE, "base.txt")["aftermath"] is None


check("M5e：調查點的時段／日／信賴、時機「日 N 時段」、【餘韻】", m5e_ok)

M5E_BAD = [
    ("信賴寫錯人", "信賴：小滿 2", "信賴：阿貓 2", "「信賴」要寫"),
    ("信賴超過 5", "信賴：小滿 2", "信賴：小滿 6", "「信賴」要寫"),
    ("調查點信賴寫兩人", "信賴：小滿 2", "信賴：小滿 2、周太醫 1", "只能寫一個人物"),
    ("時段寫錯", "時段：夜", "時段：半夜", "「時段」要寫"),
    ("日寫 0", "日：2", "日：0", "「日」要寫數字"),
    ("餘韻沒有對白", "旁白：過了幾天。\n小滿：謝謝。\n", "", "【餘韻】沒有對白"),
    ("餘韻寫兩次", AFTER, AFTER + AFTER, "重複"),
]


def m5e_bad():
    full = BASE.replace("【追問 s2】出示 ev1", SPOT_T + "\n【追問 s2】出示 ev1") + AFTER
    for label, old, new, needle in M5E_BAD:
        assert old in full, label
        try:
            ys.parse(full.replace(old, new), "bad.txt")
        except ys.ScriptError as e:
            assert needle in str(e), f"{label}：{e}"
            continue
        raise AssertionError("沒有被擋下：" + label)


check("M5e 錯誤：信賴、時段、日、餘韻", m5e_bad)


# ---- 2026-12-22：劇情中途的「場景」、賞錢、餘韻的獎勵、日曆的「場景」 ----
def light_and_reward():
    assert BASE.count("【開場】\n") == 1
    src = BASE.replace("【開場】\n", "【開場】\n場景：早\n旁白：天亮了。\n旁白：忙了一天。\n場景：夜\n旁白：天黑了。\n", 1)
    src += AFTER.replace("信賴：小滿 1、周太醫 2\n", "信賴：小滿 1、周太醫 2\n獎勵：錢 30、許可 1、藥材 甘草、見識 砒霜\n")
    d = ys.parse(src, "base.txt")
    assert [ln.get("light") for ln in d["story"]["intro"][:3]] == ["morning", None, "night"], d["story"]["intro"][:3]
    assert d["aftermath"]["gives"] == [{"kind": "money", "n": 30}, {"kind": "pass", "n": 1}, {"kind": "herb", "id": "gancao"},
                                       {"kind": "learn", "id": "pishuang"}], d["aftermath"]
    assert d["bounty"] == 0
    head = next(ln for ln in BASE.splitlines() if ln.startswith("【案件"))
    assert ys.parse(BASE.replace(head, head + "\n賞錢：200"), "base.txt")["bounty"] == 200
    bad = [
        (src.replace("場景：早\n", "場景：半夜\n"), "「場景」只能寫"),
        (src + "\n【獨語】\n場景：夜\n", "後面要接台詞"),
        (src.replace("旁白：過了幾天。\n", "場景：早\n旁白：過了幾天。\n"), "只能寫在【開場】"),
        (src.replace("見識 砒霜", "見識 仙丹"), "仙丹"),
        (src.replace("錢 30", "賞金 30"), "「獎勵」只能寫"),
        (BASE.replace(head, head + "\n賞錢：很多"), "「賞錢」要寫數字"),
    ]
    for i, (text, needle) in enumerate(bad):
        try:
            ys.parse(text, "bad.txt")
        except ys.ScriptError as e:
            assert needle in str(e), f"{i}：{e}"
            continue
        raise AssertionError(f"沒有被擋下：{i} {needle}")


check("劇情中途的「場景」、賞錢、餘韻的獎勵", light_and_reward)


def real_calendar_light():
    cast = ys.load_cast()
    defs = {}
    for src, _ in ys.CASE_FILES:
        d = ys.parse((ys.STORY_DIR / src).read_text(encoding="utf-8"), src, cast)
        defs[d["id"]] = d
    cal = ys.load_calendar(defs)
    light = {e["caseId"]: e.get("light") for e in cal["entries"]}
    assert light == {"case0": "night", "case1": None, "case2": None, "case3": None, "case4": "night", "case5": "night", "case6": None}, light
    assert [v["title"] for v in cal["volumes"]] == ["入宮", "柳巷", "雙節", "冬至"], cal["volumes"]
    for cid in ("case0", "case4", "case5", "case6"):   # 結尾都是隔天早上，不能還是夜景
        assert defs[cid]["story"]["outro"][0].get("light") == "morning", cid
    for cid, d in defs.items():
        assert d["aftermath"] and d["aftermath"]["trust"] and d["aftermath"]["gives"], f"{cid} 要有餘韻"
    assert defs["case0"]["bounty"] == 200 and defs["case2"]["bounty"] == 120, "劇情說的賞錢要進錢袋"


check("日曆：深夜的案件固定夜景、卷名；每一案都有餘韻、賞錢", real_calendar_light)


SPEC_MAP = ITEM_MAP.replace("設施：市集", "設施：市集、標本", 1) + "\n【標本 b】老櫃子\n卷1：砒霜 3\n卷2：朱砂 2\n只能看。\n"


def specimen_ok():
    herbs = ys.load_herb_names()
    w = yw.finalize(yw.parse_map(SPEC_MAP, "map.txt"))
    yi.parse_map_items(w, SPEC_MAP.replace("【市集 b】", "【市集 b】後門的攤子"), "map.txt", herbs)
    assert w["specimen"] == {"b": {"title": "老櫃子", "text": "只能看。", "vols": {"1": [{"id": "pishuang", "price": 3}], "2": [{"id": "zhusha", "price": 2}]}}}, w["specimen"]
    assert w["shopNames"] == {"b": "後門的攤子"}
    bad = [
        (SPEC_MAP.replace("設施：市集、標本", "設施：市集", 1), "設施：標本"),
        (SPEC_MAP.replace("朱砂 2", "砒霜 2"), "重複"),
        (SPEC_MAP.replace("【標本 b】老櫃子", "【標本 b】"), "名稱"),
        (SPEC_MAP.replace("砒霜 3", "砒霜"), "藥材 價錢"),
        (SPEC_MAP[: SPEC_MAP.index("\n【標本")], "沒有【標本 b】"),
    ]
    for text, needle in bad:
        w = yw.finalize(yw.parse_map(text, "map.txt"))
        try:
            yi.parse_map_items(w, text, "map.txt", herbs)
        except ys.ScriptError as e:
            assert needle in str(e), f"{needle}：{e}"
            continue
        raise AssertionError("沒有被擋下：" + needle)


check("標本：付錢看、跨卷累加、錯誤寫法", specimen_ok)


def m5e_trust_only():
    # p1 只能從有信賴條件的問話拿到 → 信賴不夠就卡關
    bad = BASE.replace("【問話 s2】問\n獲得：p1", "【問話 s2】問\n獲得：p1\n信賴：小滿 2")
    try:
        ys.parse(bad, "bad.txt")
    except ys.ScriptError as e:
        assert "信賴" in str(e) and "卡關" in str(e), str(e)
        return
    raise AssertionError("只靠信賴調查點的正解沒有被擋下")


check("擋下：必要疑點／正解只能靠有信賴條件的調查點", m5e_trust_only)


def m5e_links():
    w = yw.parse_map(MAP_OK, "map.txt")
    yw.parse_npcs(w, [("xiaoman.txt", NPC_OK)], ys.load_cast())
    yw.finalize(w)
    cal = {"volumes": [{"id": 1}], "entries": [{"caseId": "t1", "volume": 1, "day": 2, "days": 2, "place": "a"}]}
    good = BASE.replace("【追問 s2】出示 ev1", SPOT_T + "\n【追問 s2】出示 ev1") + AFTER.replace("、周太醫 2", "")
    yw.check_links(w, {"t1": ys.parse(good, "base.txt")}, cal)
    for txt, needle in (
        (good.replace("日：2", "日：3"), "超過期限"),
        (good.replace("時機：取得 inf1 後", "時機：日 3 早"), "超過期限"),
        (good.replace("信賴：小滿 1", "信賴：周太醫 1"), "不是地圖上的人物"),
        (good.replace("信賴：小滿 2", "信賴：周太醫 2"), "不是地圖上的人物"),
    ):
        try:
            yw.check_links(w, {"t1": ys.parse(txt, "base.txt")}, cal)
        except ys.ScriptError as e:
            assert needle in str(e), str(e)
        else:
            raise AssertionError("沒有被擋下：" + needle)


check("M5e 交叉檢查：日／時機不超過期限、信賴對象要在地圖上", m5e_links)


def daily_trust():
    t = DAILY_OK.replace("獲得：錢 2、藥材 甘草、許可 1", "獲得：錢 2、信賴 xiaoman 1")
    d = yd.parse_daily(t, "laundry.txt", {"a", "b"}, ys.load_cast(), ys.load_herb_names(), {"xiaoman"})
    assert d["questions"][0]["gives"][1] == {"kind": "trust", "who": "xiaoman", "n": 1}, d["questions"][0]["gives"]
    for bad, needle in (("信賴 zhou 1", "不是地圖上的人物"), ("信賴 xiaoman 9", "1～5")):
        try:
            yd.parse_daily(t.replace("信賴 xiaoman 1", bad), "laundry.txt", {"a", "b"}, ys.load_cast(), ys.load_herb_names(), {"xiaoman"})
        except ys.ScriptError as e:
            assert needle in str(e), str(e)
        else:
            raise AssertionError("沒有被擋下：" + bad)


check("日課：獲得 信賴 人物id N", daily_trust)



def m5e_time_only():
    bad = BASE.replace("【問話 s2】問\n獲得：p1", "【問話 s2】問\n獲得：p1\n時段：夜")
    try:
        ys.parse(bad, "bad.txt")
    except ys.ScriptError as e:
        assert "時間不對就卡關" in str(e), str(e)
        return
    raise AssertionError("只靠時段調查點的正解沒有被擋下")


check("擋下：必要疑點／正解只能靠有時段／日條件的調查點", m5e_time_only)



# ---- M6：城下（第二個區域）與出宮 ----
CITY = "\n【全景 fj】鳳京\n\n【區域 city】城下\n全景位置：40 50 20 20\n\n【地點 m】市集\n區域：city\n位置：10 10 10 10\n開放：卷 2\n"


def m6_areas():
    gate_map = MAP_OK.replace("【地點 a】甲處\n區域：inner\n", "【地點 a】甲處\n區域：inner\n設施：出宮\n").replace("【區域 inner】內廷\n", "【區域 inner】內廷\n全景位置：30 0 40 30\n")
    w = yw.parse_map(gate_map + CITY, "map.txt")
    assert [a["id"] for a in w["areas"]] == ["inner", "city"]
    assert w["pano"] == {"id": "fj", "name": "鳳京", "bg": None} and w["areas"][1]["pos"] == [40, 50, 20, 20], (w["pano"], w["areas"])
    assert "gate" in w["places"][0]["facilities"]
    for text, needle in (
        (MAP_OK + CITY, "沒有地點寫「設施：出宮」"),
        (MAP_OK + CITY.replace("開放：卷 2\n", "開放：卷 2\n設施：出宮\n"), "只能放在第一個區域"),
        (gate_map + CITY + "\n【路徑 am】跨\n從：a\n到：m\n", "跨了區域"),
        (gate_map + CITY.replace("【全景 fj】鳳京\n", ""), "要寫【全景 id】"),
        (gate_map + CITY + "\n【全景 fj2】又一個\n", "只能寫一個"),
        (gate_map + CITY.replace("全景位置：40 50 20 20\n", ""), "要寫「全景位置」"),
        (gate_map + CITY.replace("全景位置：40 50 20 20", "全景位置：90 50 20 20"), "超出地圖"),
    ):
        try:
            yw.parse_map(text, "map.txt")
        except ys.ScriptError as e:
            assert needle in str(e), str(e)
        else:
            raise AssertionError("沒有被擋下：" + needle)
    w = yw.parse_map(gate_map + CITY, "map.txt")
    yw.finalize(w)
    cal = {"volumes": [{"id": 1}, {"id": 2}], "entries": [{"caseId": "t1", "volume": 2, "day": 2, "days": 2, "place": "m"}]}
    try:
        yw.check_links(w, {"t1": ys.parse(BASE, "base.txt")}, cal)
    except ys.ScriptError as e:
        assert "在宮外" in str(e), str(e)
    else:
        raise AssertionError("劇情地點在宮外沒有被擋下")


check("M6：城下區域、出宮設施、路徑不跨區域、劇情地點要在宮內、全景與全景位置", m6_areas)

# ---- 幕間（語法指南 §18）----
from site_src import yakushi_scenes as yc  # noqa: E402

SCENE_OK = """【幕間 sc_a】甲
種類：卷頭 1
地點：a
場景：早
旁白：一
轉場：a 夜
旁白：二

【幕間 sc_b】乙
種類：收集
條件：藥材 2、通關 t1
地點：a
獎勵：錢 3
旁白：三
"""


def scenes():
    def run(text):
        w = {"places": [{"id": "a"}], "people": {}, "formulas": [], "codex": []}
        return yc.parse_scenes(w, [("s.txt", text)], ys.load_cast(), {"甲草": "h1", "乙草": "h2"}, {"t1": {}}, {1})
    out = run(SCENE_OK)
    assert [s["id"] for s in out] == ["sc_a", "sc_b"]
    assert "at" not in out[0]["lines"][0] and out[0]["lines"][1]["at"] == "a" and out[0]["lines"][1]["light"] == "night", out[0]
    assert out[1]["needs"] == {"cleared": ["t1"], "book": "herb", "n": 2} and len(out[1]["gives"]) == 1, out[1]
    for old, new, needle in (
        ("【幕間 sc_a】", "【幕間 a】", "sc_ 開頭"),
        ("【幕間 sc_b】", "【幕間 sc_a】", "重複"),
        ("種類：卷頭 1", "種類：卷頭 9", "不在日曆"),
        ("種類：卷頭 1", "種類：開頭", "只能寫"),
        ("種類：卷頭 1", "種類：終章\n條件：藥材 1", "才要寫的"),
        ("種類：卷頭 1", "種類：卷頭 1\n獎勵：錢 1", "卷頭不能寫"),
        ("藥材 2、", "藥材 3、", "永遠收集不到"),
        ("藥材 2、", "", "收集什麼"),
        ("通關 t1", "通關 t9", "不存在"),
        ("轉場：a 夜", "轉場：zz 夜", "寫法：轉場"),
        ("轉場：a 夜\n旁白：二", "轉場：a 夜", "後面沒有對白"),
        ("地點：a\n場景：早", "地點：zz\n場景：早", "不是地圖上的地點"),
    ):
        assert old in SCENE_OK, old
        try:
            run(SCENE_OK.replace(old, new, 1))
        except ys.ScriptError as e:
            assert needle in str(e), (needle, str(e))
        else:
            raise AssertionError("沒有被擋下：" + needle)


check("幕間：轉場、條件、獎勵、順序，以及各種寫錯會被擋下", scenes)

print(f"\n{passed} passed" + (f"，{len(failed)} failed" if failed else ""))
sys.exit(1 if failed else 0)
