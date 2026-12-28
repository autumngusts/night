"""少女藥師的獨語：藥箱相關資料的轉換器（M5～M6）。

- world/map.txt 的【採藥 地點id】【市集 地點id】【標本 地點id】（依卷＝季節列出藥材）
- formula/*.txt 的【方劑 fm_id】
- request/*.txt 的【委託 rq_id】【委託完成 rq_id】
- codex/*.txt 的【風物 cu_id】
→ 併進 yakushi_world.js 的 gather／market／specimen／shopNames／formulas／requests／codex。
寫法見 docs/yakushi_script_guide.md §14；設計見 docs/yakushi_expansion_plan.md §4.4～§4.6。
"""

from __future__ import annotations

import re

from site_src.yakushi_script import STORY_DIR, ScriptError
from site_src.yakushi_world import ITEM_MAP_KINDS, MAP_KINDS, WORLD_FILE, _blocks, _err, _say

FORMULA_DIR = "formula"
REQUEST_DIR = "request"
CODEX_DIR = "codex"
TRUST_MAX = 5
FORMULA_KINDS = {"方劑": {"藥材", "效果", "提示"}}
REQUEST_KINDS = {"委託": {"地點", "條件", "需要", "獎勵", "重複"}, "委託完成": set()}
CODEX_KINDS = {"風物": {"解鎖"}}
_LIST = re.compile(r"[、,，]+")


def _parts(value: str) -> list[str]:
    return [x.strip() for x in _LIST.split(value) if x.strip()]


def _read_dir(d: str) -> list[tuple[str, str]]:
    return [(f"{d}/{p.name}", p.read_text(encoding="utf-8")) for p in sorted((STORY_DIR / d).glob("*.txt"))]


def herb_id(b: dict, name: str, line: int, herbs: dict[str, str]) -> str:
    if name in herbs:
        return name
    by_name = {v: k for k, v in herbs.items()}
    if name not in by_name:
        raise _err(b, f"藥材「{name}」不在藥材資料裡（寫 id 或名字，例如 gancao 或 甘草）", line)
    return by_name[name]


def formula_id(b: dict, name: str, line: int, formulas: list[dict]) -> str:
    for f in formulas:
        if name in (f["id"], f["name"]):
            return f["id"]
    raise _err(b, f"方劑「{name}」不在方劑檔裡（寫 id 或名稱）", line)


# ---- 方劑 ----

def parse_formulas(files: list[tuple[str, str]], herbs: dict[str, str]) -> list[dict]:
    out: list[dict] = []
    combos: dict[tuple, str] = {}
    for name, text in files:
        for b in _blocks(text, name, FORMULA_KINDS):
            f = b["fields"]
            if b["args"]:
                raise _err(b, "【方劑】只寫一個 id")
            if not b["id"].startswith("fm_"):
                raise _err(b, f"方劑的 id 要用 fm_ 開頭：{b['id']}")
            if any(x["id"] == b["id"] for x in out):
                raise _err(b, f"【方劑 {b['id']}】重複")
            if not b["title"]:
                raise _err(b, "【方劑】要寫名稱，例如【方劑 fm_mint_tea】薄荷茶")
            if any(x["name"] == b["title"] for x in out):
                raise _err(b, f"方劑名稱「{b['title']}」重複")
            for need in ("藥材", "效果", "提示"):
                if need not in f:
                    raise _err(b, f"【方劑 {b['id']}】要寫「{need}」")
            if not b["body"]:
                raise _err(b, f"【方劑 {b['id']}】要寫說明（正文）")
            v, ln = f["藥材"]
            ids = [herb_id(b, x, ln, herbs) for x in _parts(v)]
            if not 2 <= len(ids) <= 3 or len(set(ids)) != len(ids):
                raise _err(b, "「藥材」要寫 2～3 味不重複的藥材", ln)
            key = tuple(sorted(ids))
            if key in combos:
                raise _err(b, f"藥材組合和 {combos[key]} 一樣", ln)
            combos[key] = b["id"]
            out.append({"id": b["id"], "name": b["title"], "herbs": ids, "effect": f["效果"][0], "hint": f["提示"][0],
                        "text": "\n".join(s for s, _ in b["body"])})
    return out


def load_formulas(herbs: dict[str, str]) -> list[dict]:
    return parse_formulas(_read_dir(FORMULA_DIR), herbs)


# ---- 採藥、市集（地圖檔） ----

def _by_volume(b: dict, herbs: dict[str, str], priced: bool) -> dict[str, list]:
    out: dict[str, list] = {}
    for key, (v, ln) in sorted(b["fields"].items()):
        vol = key[1:]
        items = []
        for part in _parts(v):
            if priced:
                m = re.fullmatch(r"(\S+?)\s*(\d+)", part)
                if not m or int(m.group(2)) < 1:
                    raise _err(b, f"【{b['kind']}】每一項要寫「藥材 價錢」，例如 甘草 2：{part}", ln)
                items.append({"id": herb_id(b, m.group(1), ln, herbs), "price": int(m.group(2))})
            else:
                items.append(herb_id(b, part, ln, herbs))
        if not items:
            raise _err(b, f"「{key}」沒有寫藥材", ln)
        out[vol] = items
    if not out:
        raise _err(b, f"【{b['kind']} {b['id']}】至少寫一卷，例如 卷1：薄荷、菊花")
    return out


def parse_map_items(world: dict, text: str, name: str, herbs: dict[str, str]) -> None:
    places = {p["id"]: p for p in world["places"]}
    gather: dict[str, dict] = {}
    market: dict[str, dict] = {}
    specimen: dict[str, dict] = {}
    names: dict[str, str] = {}   # 【市集 id】後面寫的名稱（香料庫不叫「市集」）
    for b in _blocks(text, name, {**{k: set() for k in MAP_KINDS}, **ITEM_MAP_KINDS}):
        if b["kind"] not in ITEM_MAP_KINDS:
            continue
        if b["args"] or (b["body"] and b["kind"] != "標本"):
            raise _err(b, f"【{b['kind']}】只寫一個地點 id 與「卷N：」欄位")
        if b["id"] not in places:
            raise _err(b, f"【{b['kind']} {b['id']}】的地點不存在")
        if b["kind"] == "採藥":
            if b["id"] in gather:
                raise _err(b, f"【採藥 {b['id']}】重複")
            gather[b["id"]] = _by_volume(b, herbs, False)
        elif b["kind"] == "標本":
            if b["id"] in specimen:
                raise _err(b, f"【標本 {b['id']}】重複")
            if "specimen" not in places[b["id"]]["facilities"]:
                raise _err(b, f"地點 {b['id']} 要寫「設施：標本」才能開【標本】")
            if not b["title"] or not b["body"]:
                raise _err(b, "【標本】要寫名稱與一句說明，例如【標本 clinic】太醫署的藥櫃")
            vols = _by_volume(b, herbs, True)
            ids = [x["id"] for lst in vols.values() for x in lst]
            dup = sorted({herbs.get(x, x) for x in ids if ids.count(x) > 1})
            if dup:   # 標本跨卷累加，同一味寫兩次會出現兩顆鈕
                raise _err(b, "【標本】的藥材重複（前面的卷寫過，之後的卷會一直留著）：" + "、".join(dup))
            specimen[b["id"]] = {"title": b["title"], "text": "\n".join(s for s, _ in b["body"]), "vols": vols}
        else:
            if b["id"] in market:
                raise _err(b, f"【市集 {b['id']}】重複")
            if "market" not in places[b["id"]]["facilities"]:
                raise _err(b, f"地點 {b['id']} 要寫「設施：市集」才能開【市集】")
            market[b["id"]] = _by_volume(b, herbs, True)
            if b["title"]:
                names[b["id"]] = b["title"]
    for pid, p in places.items():
        if "market" in p["facilities"] and pid not in market:
            raise ScriptError(f"{name}: 地點 {pid} 有「設施：市集」，但沒有【市集 {pid}】")
        if "specimen" in p["facilities"] and pid not in specimen:
            raise ScriptError(f"{name}: 地點 {pid} 有「設施：標本」，但沒有【標本 {pid}】")
    world["gather"] = gather
    world["market"] = market
    world["specimen"] = specimen
    world["shopNames"] = names


# ---- 委託 ----

def _req_needs(b: dict, value: str, line: int, case_ids: set[str], first: int = 1, volumes: int | None = None) -> dict:
    """first：這個地點從第幾卷開放；volumes：最後一卷。"""
    out = {"day": 0, "vol": 0, "cleared": []}
    for part in _parts(value):
        m = re.fullmatch(r"(日|卷)\s*(\d+)", part)
        if m and int(m.group(2)) >= 1:
            out["day" if m.group(1) == "日" else "vol"] = int(m.group(2))
            continue
        m = re.fullmatch(r"只限卷\s*(\d+)", part)
        if m and int(m.group(1)) >= 1:
            if int(m.group(1)) < first or (volumes and int(m.group(1)) > volumes):
                raise _err(b, f"「只限卷 {m.group(1)}」永遠不會出現：這個地點從卷 {first} 開放" + (f"，最後一卷是 {volumes}" if volumes else ""), line)
            out["only"] = int(m.group(1))   # 只在那一卷（季節）出現（2026-12-28）
            continue
        m = re.fullmatch(r"通關\s*([a-z0-9_]+)", part)
        if m:
            if m.group(1) not in case_ids:
                raise _err(b, f"「條件」的案件 {m.group(1)} 不存在", line)
            out["cleared"].append(m.group(1))
            continue
        raise _err(b, f"「條件」只能寫：日 N、卷 N、只限卷 N、通關 案件id（用「、」分隔）：{part}", line)
    return out


def _req_item(b: dict, value: str, line: int, herbs: dict[str, str], formulas: list[dict]) -> dict:
    m = re.fullmatch(r"藥材\s*(\S+?)(?:\s+(\d+))?", value.strip())
    if m:
        n = int(m.group(2) or 1)
        if not 1 <= n <= 3:
            raise _err(b, "「需要」的個數要寫 1～3", line)
        return {"kind": "herb", "id": herb_id(b, m.group(1), line, herbs), "n": n}
    m = re.fullmatch(r"方劑\s*(\S+)", value.strip())
    if m:
        return {"kind": "formula", "id": formula_id(b, m.group(1), line, formulas), "n": 1}
    raise _err(b, "「需要」只能寫：藥材 名字 [個數]、方劑 名稱", line)


def rewards(b: dict, value: str, line: int, herbs: dict[str, str], people: set[str], field: str = "獎勵") -> list[dict]:
    """錢 N、許可 N、藥材 名字、見識 名字、信賴 人物id N。"""
    out = []
    for part in _parts(value):
        m = re.fullmatch(r"(錢|許可)\s*(\d+)", part)
        if m and int(m.group(2)) > 0:
            out.append({"kind": "money" if m.group(1) == "錢" else "pass", "n": int(m.group(2))})
            continue
        m = re.fullmatch(r"(藥材|見識)\s*(\S+)", part)
        if m:
            out.append({"kind": "herb" if m.group(1) == "藥材" else "learn", "id": herb_id(b, m.group(2), line, herbs)})
            continue
        m = re.fullmatch(r"信賴\s*([a-z0-9_]+)\s+(\d+)", part)
        if m:
            if m.group(1) not in people:
                raise _err(b, f"「{field}」的信賴對象 {m.group(1)} 不是地圖上的人物", line)
            if not 1 <= int(m.group(2)) <= TRUST_MAX:
                raise _err(b, f"「信賴」要寫 1～{TRUST_MAX}", line)
            out.append({"kind": "trust", "who": m.group(1), "n": int(m.group(2))})
            continue
        raise _err(b, f"「{field}」只能寫：錢 N、許可 N、藥材 名字、見識 名字、信賴 人物id N（用「、」分隔）：{part}", line)
    if not out:
        raise _err(b, f"「{field}」至少寫一項", line)
    return out


def parse_requests(world: dict, files: list[tuple[str, str]], cast: dict[str, str], herbs: dict[str, str],
                   formulas: list[dict], case_ids: set[str], volumes: int | None = None) -> list[dict]:
    opened = {p["id"]: p.get("open", 1) for p in world["places"]}
    boards = {p["id"] for p in world["places"] if "board" in p["facilities"]}
    people = set(world["people"])
    out: list[dict] = []
    done: dict[str, tuple[list, dict]] = {}
    for name, text in files:
        for b in _blocks(text, name, REQUEST_KINDS):
            if b["args"]:
                raise _err(b, f"【{b['kind']}】只寫一個 id")
            if not b["id"].startswith("rq_"):
                raise _err(b, f"委託的 id 要用 rq_ 開頭：{b['id']}")
            f = b["fields"]
            if b["kind"] == "委託完成":
                if b["id"] in done:
                    raise _err(b, f"【委託完成 {b['id']}】重複")
                if not b["body"]:
                    raise _err(b, f"【委託完成 {b['id']}】沒有對白")
                done[b["id"]] = ([_say(s, cast, b, ln) for s, ln in b["body"]], b)
                continue
            if any(x["id"] == b["id"] for x in out):
                raise _err(b, f"【委託 {b['id']}】重複")
            if not b["title"]:
                raise _err(b, "【委託】要寫標題，例如【委託 rq_cough】咳不停的小宦官")
            for need in ("地點", "需要", "獎勵"):
                if need not in f:
                    raise _err(b, f"【委託 {b['id']}】要寫「{need}」")
            if not b["body"]:
                raise _err(b, f"【委託 {b['id']}】要寫委託內容（正文）")
            place, ln = f["地點"]
            if place not in boards:
                raise _err(b, f"「地點」{place} 沒有「設施：委託板」", ln)
            rep = False
            if "重複" in f:
                if f["重複"][0] != "可":
                    raise _err(b, "「重複」只能寫「可」（可以重複接）", f["重複"][1])
                rep = True
            out.append({
                "id": b["id"], "title": b["title"], "place": place,
                "needs": _req_needs(b, *f["條件"], case_ids, opened.get(place, 1), volumes) if "條件" in f else {"day": 0, "vol": 0, "cleared": []},
                "item": _req_item(b, *f["需要"], herbs, formulas),
                "gives": rewards(b, *f["獎勵"], herbs, people), "repeat": rep,
                "ask": [_say(s, cast, b, ln) for s, ln in b["body"]], "done": None, "_b": b,
            })
    for r in out:
        if r["id"] not in done:
            raise _err(r["_b"], f"【委託 {r['id']}】沒有【委託完成 {r['id']}】")
        r["done"] = done.pop(r["id"])[0]
        r.pop("_b")
    for rid, (_, b) in done.items():
        raise _err(b, f"【委託完成 {rid}】沒有對應的【委託 {rid}】")
    return out


# ---- 風物冊 ----

def _codex_unlock(b: dict, value: str, line: int, ids: dict[str, set[str]]) -> dict:
    v = value.strip()
    if v == "開始":
        return {"kind": "start"}
    m = re.fullmatch(r"卷\s*(\d+)", v)
    if m and int(m.group(1)) >= 1:
        return {"kind": "volume", "n": int(m.group(1))}
    m = re.fullmatch(r"(日課題|支線|通關|認識|委託|小事件)\s*([a-z0-9_]+)", v)
    if m:
        kind = {"日課題": "chore", "支線": "quest", "通關": "case", "認識": "met", "委託": "request", "小事件": "event"}[m.group(1)]
        if m.group(2) not in ids[kind]:
            raise _err(b, f"「解鎖」的{m.group(1)} {m.group(2)} 不存在", line)
        return {"kind": kind, "id": m.group(2)}
    raise _err(b, "「解鎖」只能寫：開始、卷 N、日課題 id、支線 id、通關 案件id、認識 人物id、委託 id、小事件 id", line)


def parse_codex(files: list[tuple[str, str]], ids: dict[str, set[str]]) -> list[dict]:
    out: list[dict] = []
    for name, text in files:
        for b in _blocks(text, name, CODEX_KINDS):
            if b["args"]:
                raise _err(b, "【風物】只寫一個 id")
            if not b["id"].startswith("cu_"):
                raise _err(b, f"風物的 id 要用 cu_ 開頭：{b['id']}")
            if any(x["id"] == b["id"] for x in out):
                raise _err(b, f"【風物 {b['id']}】重複")
            if not b["title"]:
                raise _err(b, "【風物】要寫標題，例如【風物 cu_qingming】清明")
            if not b["body"]:
                raise _err(b, f"【風物 {b['id']}】沒有正文")
            out.append({"id": b["id"], "title": b["title"], "text": "\n".join(s for s, _ in b["body"]),
                        "unlock": _codex_unlock(b, *b["fields"]["解鎖"], ids) if "解鎖" in b["fields"] else {"kind": "start"}})
    return out


# ---- 可以拿到嗎（方劑、委託需要的藥材） ----

def herb_sources(world: dict, daily: dict, skip_request: str | None = None) -> set[str]:
    """拿得到的藥材。skip_request：不算這件委託自己的獎勵（不能拿 A 的獎勵去交 A）。"""
    src: set[str] = set()
    for t in daily.get("types", []):
        for q in t["questions"]:
            src |= {g["id"] for g in q["gives"] if g["kind"] == "herb"}
    for p in world["people"].values():
        for q in p.get("quests", []):
            src |= {g["id"] for g in q["gives"] if g["kind"] == "herb"}
    for vols in world.get("gather", {}).values():
        for lst in vols.values():
            src |= set(lst)
    for vols in world.get("market", {}).values():
        for lst in vols.values():
            src |= {x["id"] for x in lst}
    for r in world.get("requests", []):
        if r["id"] != skip_request:
            src |= {g["id"] for g in r["gives"] if g["kind"] == "herb"}
    return src


def parse_items(world: dict, map_text: str, formulas: list[dict], req_files: list[tuple[str, str]],
                codex_files: list[tuple[str, str]], daily: dict, cast: dict[str, str], herbs: dict[str, str],
                case_ids: set[str], volumes: int | None = None) -> None:
    parse_map_items(world, map_text, WORLD_FILE, herbs)
    if volumes is not None:
        for kind, table in (("採藥", world["gather"]), ("市集", world["market"]),
                            ("標本", {k: v["vols"] for k, v in world["specimen"].items()})):
            for pid, vols in table.items():
                bad = [v for v in vols if int(v) > volumes]
                if bad:
                    raise ScriptError(f"{WORLD_FILE}: 【{kind} {pid}】寫了卷{'、卷'.join(bad)}，日曆只有 {volumes} 卷")
    world["formulas"] = formulas
    world["requests"] = parse_requests(world, req_files, cast, herbs, formulas, case_ids, volumes)
    ids = {
        "chore": {q["id"] for t in daily.get("types", []) for q in t["questions"]},
        "quest": {q["id"] for p in world["people"].values() for q in p.get("quests", [])},
        "case": set(case_ids), "met": set(world["people"]),
        "request": {r["id"] for r in world["requests"]},
        "event": {e["id"] for e in world.get("events", [])},
    }
    world["codex"] = parse_codex(codex_files, ids)
    src = herb_sources(world, daily)
    for fm in formulas:
        miss = [h for h in fm["herbs"] if h not in src]
        if miss:
            raise ScriptError(f"{FORMULA_DIR}: 方劑 {fm['id']} 的藥材 {'、'.join(herbs.get(h, h) for h in miss)} 沒有任何取得管道（日課、支線、採藥、市集、委託獎勵）")
    for r in world["requests"]:
        if r["item"]["kind"] == "herb" and r["item"]["id"] not in herb_sources(world, daily, r["id"]):
            raise ScriptError(f"{REQUEST_DIR}: 委託 {r['id']} 需要的 {herbs.get(r['item']['id'])} 沒有任何取得管道")
    for p in world["people"].values():
        for q in p.get("quests", []):
            fin = q["finish"]
            if fin["kind"] == "herb" and fin["id"] not in src:
                raise ScriptError(f"支線 {q['id']} 要交的 {herbs.get(fin['id'])} 沒有任何取得管道")


def load_items(world: dict, daily: dict, cast: dict[str, str], herbs: dict[str, str], case_ids: set[str],
               formulas: list[dict] | None = None, volumes: int | None = None) -> None:
    formulas = formulas if formulas is not None else load_formulas(herbs)
    parse_items(world, (STORY_DIR / WORLD_FILE).read_text(encoding="utf-8"), formulas,
                _read_dir(REQUEST_DIR), _read_dir(CODEX_DIR), daily, cast, herbs, case_ids, volumes)
