"""少女藥師的獨語：世界檔轉換器（M3b）。

world/map.txt（區域、地點、路徑、路人）＋ npc/*.txt（人物、日程、接觸）→ yakushi_world.js。
寫法見 docs/yakushi_script_guide.md §11；設計見 docs/yakushi_expansion_plan.md §4.2.1、§5.7。
"""

from __future__ import annotations

import json
import re

from site_src.yakushi_script import BG_RE, ID_RE, SCENE_DIR, STORY_DIR, ScriptError, load_cast, say_line

WORLD_FILE = "world/map.txt"
NPC_DIR = "npc"
WORLD_JS = "yakushi_world.js"
SLOTS = {"早": "morning", "午": "noon", "暮": "dusk", "夜": "night"}
TRUST_KEYS = {f"信賴{i}": f"trust{i}" for i in range(1, 6)}   # M4：【接觸 id】信賴N（信賴到 N 以上時的對白）
CONTACT_KEYS = {"初次": "first", "其他": "default", **SLOTS, **TRUST_KEYS}
VOL_KEYS = {f"卷{i}" for i in range(1, 10)}   # M5：【採藥】【市集】依卷（季節）列出藥材
# M5：地點的「設施」。調製＝可以調方劑；委託板＝委託出現的地方；市集＝可以買藥材
# M6：出宮＝從這裡出去城下（只能在第一個區域）
FACILITIES = {"調製": "brew", "委託板": "board", "市集": "market", "出宮": "gate",
              "標本": "specimen"}   # 標本（2026-12-22）＝付幾文錢看標本，記進藥材冊，但不會拿到藥材
ITEM_MAP_KINDS = {"採藥": VOL_KEYS, "市集": VOL_KEYS, "標本": VOL_KEYS}   # 由 yakushi_items.py 解析；parse_map 跳過
# 2026-12-18：【全景 id】鳳京全景（出宮後選要去哪個區域）；區域的「全景位置」＝在全景圖上的框
MAP_KINDS = {"全景": {"背景"}, "區域": {"背景", "全景位置"}, "地點": {"區域", "位置", "背景", "開放", "設施"}, "路徑": {"從", "到", "點"}, "路人": {"外觀", "路線"},
             **ITEM_MAP_KINDS}
# M4：支線與人物頁也寫在人物檔，由 yakushi_bonds.py 解析；這裡只登記段落種類，parse_npcs 跳過它們
BOND_KINDS = {"支線": {"條件", "地點", "提示", "完成", "獎勵"}, "支線完成": set(), "人物頁": {"解鎖"}}
NPC_KINDS = {"人物": {"外觀", "相識", "夜裡醒著", "觀察", "觀察早", "觀察午", "觀察暮", "觀察夜"}, "日程": set(SLOTS), "接觸": set(), **BOND_KINDS}
_HEAD = re.compile(r"^【\s*(\S+?)((?:\s+[^】\s]+)*)\s*】\s*(.*)$")
_FIELD = re.compile(r"^([^\s：:「（(]{1,5})\s*[：:]\s*(.*)$")
_LIST = re.compile(r"[、,，]+")
_NUM = re.compile(r"\d+(?:\.\d+)?")


def _err(b: dict, msg: str, line: int | None = None) -> ScriptError:
    return ScriptError(f"{b['name']}:{line or b['line']}: {msg}")


def _blocks(text: str, name: str, kinds: dict[str, set[str]]) -> list[dict]:
    """把檔案切成段落：{kind, id, args, title, line, name, fields{名稱:(值,行)}, body[(行文字,行)]}。"""
    out: list[dict] = []
    cur: dict | None = None
    for lineno, raw in enumerate(text.lstrip("﻿").splitlines(), 1):
        s = raw.strip()
        if not s or s.startswith("//"):
            continue
        m = _HEAD.match(s)
        if m:
            kind = m.group(1)
            if kind not in kinds:
                raise ScriptError(f"{name}:{lineno}: 不認得的段落【{kind}】（這個檔案可以寫：" + "、".join(f"【{k}】" for k in kinds) + "）")
            args = m.group(2).split()
            if not args or not ID_RE.match(args[0]):
                raise ScriptError(f"{name}:{lineno}: 【{kind}】後面要寫 id（英文小寫、數字、底線）")
            cur = {"kind": kind, "id": args[0], "args": args[1:], "title": m.group(3).strip(), "line": lineno,
                   "name": name, "fields": {}, "body": []}
            out.append(cur)
            continue
        if cur is None:
            raise ScriptError(f"{name}:{lineno}: 第一個段落之前不能有內容")
        fm = _FIELD.match(s)
        if fm and fm.group(1) in kinds[cur["kind"]]:
            if fm.group(1) in cur["fields"]:
                raise ScriptError(f"{name}:{lineno}: 「{fm.group(1)}」在這個段落寫了兩次")
            cur["fields"][fm.group(1)] = (fm.group(2).strip(), lineno)
            continue
        cur["body"].append((s, lineno))
    return out


def _no_body(b: dict) -> None:
    if b["body"]:
        s, ln = b["body"][0]
        raise _err(b, f"【{b['kind']}】不能寫正文：{s[:20]}", ln)


def _n(v: str) -> int | float:
    f = float(v)
    return int(f) if f.is_integer() else f


def _pos(b: dict, value: str, line: int) -> list:
    nums = value.split()
    if len(nums) != 4 or not all(_NUM.fullmatch(x) for x in nums):
        raise _err(b, "「位置」要寫 4 個數字：左 上 寬 高（地圖的百分比）", line)
    x, y, w, h = (_n(v) for v in nums)
    if w <= 0 or h <= 0 or x + w > 100 or y + h > 100:
        raise _err(b, "「位置」超出地圖（左＋寬、上＋高都要 ≤ 100）", line)
    return [x, y, w, h]


def _points(b: dict, value: str, line: int) -> list:
    out = []
    for part in (x.strip() for x in _LIST.split(value) if x.strip()):
        nums = part.split()
        if len(nums) != 2 or not all(_NUM.fullmatch(x) for x in nums) or not all(0 <= float(x) <= 100 for x in nums):
            raise _err(b, f"「點」要寫「左 上」並用「、」分隔，數字在 0～100：{part}", line)
        out.append([_n(nums[0]), _n(nums[1])])
    return out


def _bg(b: dict, value: str, line: int) -> str:
    if not BG_RE.match(value):
        raise _err(b, "「背景」只能寫插圖檔名（英文小寫、數字、- 與 _，不含 .webp）", line)
    if not (SCENE_DIR / (value + ".webp")).is_file():
        raise _err(b, f"找不到插圖 static_src/images/yakushi/scenes/{value}.webp", line)
    return value


def _route(world: dict, b: dict, token: str, line: int) -> dict:
    m = re.fullmatch(r"([a-z0-9_]+)\s*→\s*([a-z0-9_]+)", token)
    if not m:
        raise _err(b, f"走動要寫「地點→地點」：{token}", line)
    a, z = m.groups()
    for p in world["paths"]:
        if (p["from"], p["to"]) == (a, z):
            return {"from": a, "to": z, "path": p["id"], "reverse": False}
        if (p["from"], p["to"]) == (z, a):
            return {"from": a, "to": z, "path": p["id"], "reverse": True}
    raise _err(b, f"{a} 和 {z} 之間沒有【路徑】", line)


def parse_map(text: str, name: str) -> dict:
    areas: list[dict] = []
    places: list[dict] = []
    paths: list[dict] = []
    raw_walkers: list[dict] = []
    panos: list[dict] = []
    seen: set[tuple[str, str]] = set()
    for b in _blocks(text, name, MAP_KINDS):
        if (b["kind"], b["id"]) in seen:
            raise _err(b, f"【{b['kind']} {b['id']}】重複")
        seen.add((b["kind"], b["id"]))
        if b["kind"] in ITEM_MAP_KINDS:
            continue
        if b["args"]:
            raise _err(b, f"【{b['kind']}】只寫一個 id")
        f = b["fields"]
        if b["kind"] != "地點":
            _no_body(b)
        if b["kind"] == "全景":
            panos.append({"id": b["id"], "name": b["title"] or b["id"], "bg": _bg(b, *f["背景"]) if "背景" in f else None, "_b": b})
        elif b["kind"] == "區域":
            areas.append({"id": b["id"], "name": b["title"] or b["id"], "bg": _bg(b, *f["背景"]) if "背景" in f else None,
                          "pos": _pos(b, *f["全景位置"]) if "全景位置" in f else None, "_b": b})
        elif b["kind"] == "地點":
            if not b["title"]:
                raise _err(b, "【地點】要寫名稱，例如【地點 dorm】下女宿舍")
            for need in ("區域", "位置"):
                if need not in f:
                    raise _err(b, f"【地點 {b['id']}】要寫「{need}」")
            open_v = 1
            if "開放" in f:
                v, ln = f["開放"]
                m = re.fullmatch(r"卷\s*(\d+)", v)
                if not m:
                    raise _err(b, "「開放」要寫「卷 N」", ln)
                open_v = int(m.group(1))
            fac = []
            if "設施" in f:
                v, ln = f["設施"]
                for x in (y.strip() for y in _LIST.split(v) if y.strip()):
                    if x not in FACILITIES:
                        raise _err(b, "「設施」只能寫：" + "、".join(FACILITIES) + f"（用「、」分隔）：{x}", ln)
                    if FACILITIES[x] not in fac:
                        fac.append(FACILITIES[x])
            places.append({"id": b["id"], "name": b["title"], "area": f["區域"][0], "pos": _pos(b, *f["位置"]),
                           "bg": _bg(b, *f["背景"]) if "背景" in f else None, "open": open_v, "facilities": fac,
                           "text": "\n".join(s for s, _ in b["body"]), "_b": b})
        elif b["kind"] == "路徑":
            for need in ("從", "到"):
                if need not in f:
                    raise _err(b, f"【路徑 {b['id']}】要寫「{need}」")
            paths.append({"id": b["id"], "name": b["title"], "from": f["從"][0], "to": f["到"][0],
                          "points": _points(b, *f["點"]) if "點" in f else [], "_b": b})
        else:
            if "路線" not in f:
                raise _err(b, f"【路人 {b['id']}】要寫「路線」，例如 路線：dorm→kitchen、kitchen→garden")
            raw_walkers.append(b)
    if not areas:
        raise ScriptError(f"{name}: 至少要有一個【區域】")
    area_ids = {a["id"] for a in areas}
    place_ids = {p["id"] for p in places}
    for p in places:
        if p["area"] not in area_ids:
            raise _err(p["_b"], f"地點 {p['id']} 的區域「{p['area']}」沒有宣告")
    for pa in paths:
        for k, label in (("from", "從"), ("to", "到")):
            if pa[k] not in place_ids:
                raise _err(pa["_b"], f"路徑 {pa['id']} 的「{label}」{pa[k]} 不是任何【地點】")
        if pa["from"] == pa["to"]:
            raise _err(pa["_b"], f"路徑 {pa['id']} 的起點和終點一樣")
        pa_area = {p["id"]: p["area"] for p in places}
        if pa_area[pa["from"]] != pa_area[pa["to"]]:
            raise _err(pa["_b"], f"路徑 {pa['id']} 跨了區域（{pa['from']} 和 {pa['to']} 不在同一區域；宮內外要從「出宮」設施的地點進出）")
    # M6：第一個區域是宮內；其他區域要有「出宮」設施的地點才去得了
    home = areas[0]["id"]
    for p in places:
        if "gate" in p["facilities"] and p["area"] != home:
            raise _err(p["_b"], f"地點 {p['id']} 的「出宮」設施只能放在第一個區域（{home}）")
    if any(p["area"] != home for p in places) and not any("gate" in p["facilities"] for p in places):
        raise ScriptError(f"{name}: 有宮外的地點，但沒有地點寫「設施：出宮」，去不了")
    # 全景：有兩個以上區域時必寫一個，每個區域都要有「全景位置」（出宮、在宮外換區域、回宮都從全景選）
    if len(panos) > 1:
        raise _err(panos[1]["_b"], "【全景】只能寫一個")
    if len(areas) > 1 and not panos:
        raise ScriptError(f"{name}: 有兩個以上【區域】時要寫【全景 id】名稱（出宮後在全景上選要去哪裡）")
    if panos:
        for a in areas:
            if a["pos"] is None:
                raise _err(a["_b"], f"【區域 {a['id']}】要寫「全景位置」（在全景圖上的框：左 上 寬 高）")
    pano = {k: v for k, v in panos[0].items() if k != "_b"} if panos else None
    areas = [{k: v for k, v in a.items() if k != "_b"} for a in areas]
    world = {"pano": pano, "areas": areas, "places": places, "paths": paths, "walkers": [], "people": {}}
    for b in raw_walkers:
        v, ln = b["fields"]["路線"]
        routes = [_route(world, b, x.strip(), ln) for x in _LIST.split(v) if x.strip()]
        looks = b["fields"]["外觀"][0] if "外觀" in b["fields"] else b["title"]
        world["walkers"].append({"id": b["id"], "looks": looks, "routes": routes})
    return world


def _say(s: str, cast: dict[str, str], b: dict | None = None, line: int | None = None) -> dict:
    """台詞一行（say_line）；寫錯表情時補上檔名與行號。"""
    try:
        return say_line(s, cast)
    except ScriptError as e:
        if b is None:
            raise
        raise _err(b, str(e), line) from None


def _sched_entry(world: dict, b: dict, value: str, line: int) -> dict:
    parts = re.split(r"[｜|]", value, maxsplit=1)
    if len(parts) != 2 or not parts[1].strip():
        raise _err(b, "日程要寫「地點｜在做什麼」，例如 早：laundry｜在井邊洗衣", line)
    where, doing = parts[0].strip(), parts[1].strip()
    if "→" in where:
        e = _route(world, b, where, line)
        e["doing"] = doing
        return e
    if where not in {p["id"] for p in world["places"]}:
        raise _err(b, f"日程的地點 {where} 不是任何【地點】", line)
    return {"place": where, "doing": doing}


def _override(b: dict) -> dict | None:
    """【日程 id 案 case1 日 2】→ {"case": "case1", "day": 2}；【日程 id】→ None。"""
    a = b["args"]
    if not a:
        return None
    if len(a) % 2:
        raise _err(b, "日程覆寫要寫成【日程 人物id 案 案件id 日 N】或【日程 人物id 日 N】")
    kv = dict(zip(a[0::2], a[1::2]))
    if set(kv) - {"案", "日"} or "日" not in kv or not kv["日"].isdigit() or int(kv["日"]) < 1:
        raise _err(b, "日程覆寫要寫成【日程 人物id 案 案件id 日 N】或【日程 人物id 日 N】（N 從 1 開始）")
    if "案" in kv and not ID_RE.match(kv["案"]):
        raise _err(b, f"案件 id「{kv['案']}」只能用英文小寫、數字、底線")
    return {"case": kv.get("案"), "day": int(kv["日"])}


def parse_npcs(world: dict, files: list[tuple[str, str]], cast: dict[str, str]) -> None:
    people = world["people"]
    scheds: list[dict] = []
    contacts: list[dict] = []
    for name, text in files:
        for b in _blocks(text, name, NPC_KINDS):
            if b["kind"] in BOND_KINDS:
                continue
            if b["kind"] == "人物":
                pid = b["id"]
                if cast.get(pid) != pid:
                    raise _err(b, f"人物 {pid} 不在 yakushi_cast.js（地圖上的人物要先加進人物表）")
                if pid == "maomao":
                    raise _err(b, "卯卯是主角，不放在地圖上")
                if b["title"] and cast.get(b["title"]) != pid:
                    raise _err(b, f"人物 {pid} 的名字「{b['title']}」和 yakushi_cast.js 不一致")
                if b["args"]:
                    raise _err(b, "【人物】只寫一個 id")
                if pid in people:
                    raise _err(b, f"人物 {pid} 重複（一位人物只能有一個【人物】段落）")
                _no_body(b)
                f = b["fields"]
                if "外觀" not in f:
                    raise _err(b, f"【人物 {pid}】要寫「外觀」（還沒認識時，資訊卡顯示這句）")
                if "相識" in f and f["相識"][0] != "是":
                    raise _err(b, "「相識」只能寫「是」（卯卯進宮前就認識的人，一開始就叫得出名字）", f["相識"][1])
                if "夜裡醒著" in f and f["夜裡醒著"][0] != "是":
                    raise _err(b, "「夜裡醒著」只能寫「是」（夜裡第一次接觸也播「初次」、算見過；不寫＝夜裡在睡覺）", f["夜裡醒著"][1])
                obs = {}
                for k, (v, _) in f.items():
                    if k == "觀察":
                        obs["default"] = v
                    elif k.startswith("觀察"):
                        obs[SLOTS[k[2:]]] = v
                people[pid] = {"id": pid, "looks": f["外觀"][0], "observe": obs, "contact": {},
                               "schedule": {"base": None, "overrides": []}, "_b": b}
                if "相識" in f:
                    people[pid]["acquainted"] = True
                if "夜裡醒著" in f:
                    people[pid]["awake"] = True
            elif b["kind"] == "日程":
                scheds.append(b)
            else:
                contacts.append(b)
    for b in scheds:
        p = people.get(b["id"])
        if p is None:
            raise _err(b, f"【日程 {b['id']}】的人物沒有【人物 {b['id']}】")
        _no_body(b)
        ov = _override(b)
        slots = {SLOTS[k]: _sched_entry(world, b, v, ln) for k, (v, ln) in b["fields"].items()}
        if not slots:
            raise _err(b, "日程至少要寫一個時段（早／午／暮／夜）")
        if ov is None:
            if p["schedule"]["base"] is not None:
                raise _err(b, f"【日程 {b['id']}】重複")
            p["schedule"]["base"] = slots
        else:
            if any(o["case"] == ov["case"] and o["day"] == ov["day"] for o in p["schedule"]["overrides"]):
                raise _err(b, f"【日程 {b['id']}】同一天的覆寫重複")
            ov["slots"] = slots
            p["schedule"]["overrides"].append(ov)
    for b in contacts:
        p = people.get(b["id"])
        if p is None:
            raise _err(b, f"【接觸 {b['id']}】的人物沒有【人物 {b['id']}】")
        key = CONTACT_KEYS.get(b["title"].replace(" ", "").replace("　", ""))
        if key is None or b["args"]:
            raise _err(b, "【接觸 人物id】後面要寫：初次／其他／早／午／暮／夜／信賴N（N 是 1～5）")
        if key in p["contact"]:
            raise _err(b, f"【接觸 {b['id']}】{b['title']} 重複")
        if not b["body"]:
            raise _err(b, f"【接觸 {b['id']}】{b['title']} 沒有對白")
        p["contact"][key] = [_say(s, cast, b, ln) for s, ln in b["body"]]
    for pid, p in people.items():
        if p["schedule"]["base"] is None:
            raise _err(p["_b"], f"人物 {pid} 沒有【日程 {pid}】")
        for k, label in (("first", "初次"), ("default", "其他")):
            if k not in p["contact"]:
                raise _err(p["_b"], f"人物 {pid} 要寫【接觸 {pid}】{label}")


def finalize(world: dict) -> dict:
    """拿掉報錯用的內部欄位（_b）。"""
    for lst in (world["places"], world["paths"]):
        for o in lst:
            o.pop("_b", None)
    for p in world["people"].values():
        p.pop("_b", None)
    return world


def load_world(cast: dict[str, str] | None = None) -> dict:
    cast = cast if cast is not None else load_cast()
    world = parse_map((STORY_DIR / WORLD_FILE).read_text(encoding="utf-8"), WORLD_FILE)
    files = [(f"{NPC_DIR}/{p.name}", p.read_text(encoding="utf-8")) for p in sorted((STORY_DIR / NPC_DIR).glob("*.txt"))]
    parse_npcs(world, files, cast)
    return finalize(world)


def world_to_js(world: dict) -> str:
    body = json.dumps(world, ensure_ascii=False, indent=1)
    return (
        "// 由 generate.py 從 site_src/yakushi_story/world、npc 產生，請改世界檔，不要改這個檔案。\n"
        "(function () {\n"
        '  "use strict";\n'
        '  var root = typeof window !== "undefined" ? window : globalThis;\n'
        f"  var DEF = {body};\n"
        '  if (typeof module !== "undefined" && module.exports) module.exports = DEF;\n'
        "  if (root.PriTestYakushiMap) root.PriTestYakushiMap.registerWorld(DEF);\n"
        "})();\n"
    )


def schedule_at(world: dict, entries: dict[str, dict], npc: str, abs_day: int, slot: str) -> dict | None:
    """與 static_src/yakushi_map.js 的 scheduleAt 同樣的規則：當天的覆寫優先，其次是平常的日程。"""
    p = world["people"][npc]
    for ov in p["schedule"]["overrides"]:
        d = (entries[ov["case"]]["day"] + ov["day"] - 1) if ov["case"] else ov["day"]
        if d == abs_day and slot in ov["slots"]:
            return ov["slots"][slot]
    return p["schedule"]["base"].get(slot)


def _present(world: dict, entries: dict[str, dict], npc: str, abs_day: int, slot: str, volume: int) -> bool:
    e = schedule_at(world, entries, npc, abs_day, slot)
    if e is None:
        return False
    opened = {p["id"]: p["open"] <= volume for p in world["places"]}
    return all(opened[x] for x in ([e["place"]] if "place" in e else [e["from"], e["to"]]))


def check_links(world: dict, case_defs: dict[str, dict], cal: dict) -> None:
    """世界檔、日曆、案件之間的交叉檢查（建置時就擋下）。"""
    places = {p["id"]: p for p in world["places"]}
    entries = {e["caseId"]: e for e in cal["entries"]}
    for e in cal["entries"]:
        pl = places[e["place"]]
        if pl["area"] != world["areas"][0]["id"]:   # M6：宮外的案件暫時從宮門出發（出宮要許可，不能卡住主線）
            raise ScriptError(f"calendar.txt: 【劇情日 {e['caseId']}】的地點 {pl['id']} 在宮外；劇情地點要在 {world['areas'][0]['id']}（宮外的案件從宮門出發）")
        if pl["open"] > e["volume"]:
            raise ScriptError(f"calendar.txt: 【劇情日 {e['caseId']}】的地點 {pl['id']} 要到卷 {pl['open']} 才開放")
    for pid, p in world["people"].items():
        for ov in p["schedule"]["overrides"]:
            if ov["case"] is None:
                continue
            e = entries.get(ov["case"])
            if e is None:
                raise ScriptError(f"{NPC_DIR}/{pid}.txt: 日程覆寫用到不存在的案件 {ov['case']}")
            if ov["day"] > e["days"]:
                raise ScriptError(f"{NPC_DIR}/{pid}.txt: 日程覆寫「案 {ov['case']} 日 {ov['day']}」超過期限（{e['days']} 天）")
    for cid, d in case_defs.items():
        e = entries[cid]
        for p in d["places"]:   # M5e：調查點的「日」「信賴」
            for s in p["spots"]:
                if s.get("day") and s["day"] > e["days"]:
                    raise ScriptError(f"{cid}.txt: 調查點 {s['id']} 的「日」{s['day']} 超過期限（{e['days']} 天），永遠不會出現")
                if s.get("trust") and s["trust"]["who"] not in world["people"]:
                    raise ScriptError(f"{cid}.txt: 調查點 {s['id']} 的「信賴」對象 {s['trust']['who']} 不是地圖上的人物（信賴拿不到）")
        for sk in d.get("skits", []):
            if sk["when"]["type"] == "time" and sk["when"]["day"] > e["days"]:
                raise ScriptError(f"{cid}.txt: 小劇場 {sk['id']} 的時機「日 {sk['when']['day']}」超過期限（{e['days']} 天）")
        for t in (d.get("aftermath") or {}).get("trust", []):
            if t["who"] not in world["people"]:
                raise ScriptError(f"{cid}.txt: 【餘韻】的信賴對象 {t['who']} 不是地圖上的人物")
        for f in d.get("follows", []):
            where = f"{cid}.txt: 【跟上去 {f['id']}】"
            if f["npc"] not in world["people"]:
                raise ScriptError(where + f"的對象 {f['npc']} 沒有人物檔（{NPC_DIR}/{f['npc']}.txt），不會出現在地圖上")
            if f["day"] and f["day"] > e["days"]:
                raise ScriptError(where + f"的「日」{f['day']} 超過期限（{e['days']} 天）")
            days = [f["day"]] if f["day"] else list(range(1, e["days"] + 1))
            slots = f["slots"] or list(SLOTS.values())
            if not any(_present(world, entries, f["npc"], e["day"] + dd - 1, s, e["volume"]) for dd in days for s in slots):
                raise ScriptError(where + f"：{f['npc']} 在指定的日子／時段不在地圖上，永遠跟不到")
