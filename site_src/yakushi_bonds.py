"""少女藥師的獨語：支線與人物頁轉換器（M4）。

npc/<人物>.txt 裡的【支線】【支線完成】【人物頁】→ 併進 yakushi_world.js 的 people[id].quests／pages。
寫法見 docs/yakushi_script_guide.md §13；設計見 docs/yakushi_expansion_plan.md §4.3、§5.6。
"""

from __future__ import annotations

import re

from site_src.yakushi_script import STORY_DIR, ScriptError, load_cast, load_herb_names
from site_src.yakushi_world import BOND_KINDS, NPC_DIR, NPC_KINDS, _blocks, _err, _say

TRUST_MAX = 5
NO_QUEST = {"xuanshi", "duheng"}   # 主線人物不做支線，只在主線與獨語中推進（擴張計畫 §4.3）
_LIST = re.compile(r"[、,，]+")


def _parts(value: str) -> list[str]:
    return [x.strip() for x in _LIST.split(value) if x.strip()]


def _herb(b: dict, name: str, line: int, herbs: dict[str, str]) -> str:
    by_name = {v: k for k, v in herbs.items()}
    hid = name if name in herbs else by_name.get(name)
    if not hid:
        raise _err(b, f"藥材「{name}」不在藥材資料裡（寫 id 或名字，例如 gancao 或 甘草）", line)
    return hid


def _trust_n(b: dict, s: str, line: int) -> int:
    n = int(s)
    if not 1 <= n <= TRUST_MAX:
        raise _err(b, f"「信賴」要寫 1～{TRUST_MAX}", line)
    return n


def _no_needs() -> dict:
    return {"day": 0, "trust": 0, "cleared": [], "quests": []}


def _needs(b: dict, value: str, line: int, case_ids: set[str]) -> dict:
    out = _no_needs()
    for part in _parts(value):
        m = re.fullmatch(r"日\s*(\d+)", part)
        if m and int(m.group(1)) >= 1:
            out["day"] = int(m.group(1))
            continue
        m = re.fullmatch(r"信賴\s*(\d+)", part)
        if m:
            out["trust"] = _trust_n(b, m.group(1), line)
            continue
        m = re.fullmatch(r"通關\s*([a-z0-9_]+)", part)
        if m:
            if m.group(1) not in case_ids:
                raise _err(b, f"「條件」的案件 {m.group(1)} 不存在", line)
            out["cleared"].append(m.group(1))
            continue
        m = re.fullmatch(r"支線\s*([a-z0-9_]+)", part)
        if m:   # 別人的支線做完才輪到這一步；id 存不存在、會不會互相等，等所有檔案讀完再檢查
            out["quests"].append(m.group(1))
            continue
        raise _err(b, f"「條件」只能寫：日 N、信賴 N、通關 案件id、支線 支線id（用「、」分隔）：{part}", line)
    return out


def _finish(b: dict, value: str, line: int, herbs: dict[str, str], formulas: list[dict]) -> dict:
    v = value.strip()
    if v == "談話":
        return {"kind": "talk"}
    m = re.fullmatch(r"付\s*錢\s*(\d+)", v)
    if m and int(m.group(1)) > 0:
        return {"kind": "money", "n": int(m.group(1))}
    m = re.fullmatch(r"交\s*藥材\s*(\S+)", v)
    if m:
        return {"kind": "herb", "id": _herb(b, m.group(1), line, herbs)}
    m = re.fullmatch(r"交\s*方劑\s*(\S+)", v)
    if m:   # M5：交出藥箱裡的方劑
        from site_src.yakushi_items import formula_id
        return {"kind": "formula", "id": formula_id(b, m.group(1), line, formulas)}
    raise _err(b, "「完成」只能寫：談話、付 錢 N、交 藥材 名字、交 方劑 名稱", line)


def _rewards(b: dict, value: str, line: int, herbs: dict[str, str]) -> list[dict]:
    out = []
    for part in _parts(value):
        m = re.fullmatch(r"信賴\s*(\d+)", part)
        if m:
            out.append({"kind": "trust", "n": _trust_n(b, m.group(1), line)})
            continue
        m = re.fullmatch(r"(錢|許可)\s*(\d+)", part)
        if m and int(m.group(2)) > 0:
            out.append({"kind": "money" if m.group(1) == "錢" else "pass", "n": int(m.group(2))})
            continue
        m = re.fullmatch(r"(藥材|見識)\s*(\S+)", part)
        if m:
            out.append({"kind": "herb" if m.group(1) == "藥材" else "learn", "id": _herb(b, m.group(2), line, herbs)})
            continue
        raise _err(b, f"「獎勵」只能寫：信賴 N、錢 N、許可 N、藥材 名字、見識 名字（用「、」分隔）：{part}", line)
    if not out:
        raise _err(b, "「獎勵」至少寫一項", line)
    return out


def _unlock(b: dict, value: str, line: int, case_ids: set[str]) -> dict:
    v = value.strip()
    if v == "認識":
        return {"kind": "met"}
    m = re.fullmatch(r"信賴\s*(\d+)", v)
    if m:
        return {"kind": "trust", "n": _trust_n(b, m.group(1), line)}
    m = re.fullmatch(r"支線\s*([a-z0-9_]+)", v)
    if m:
        return {"kind": "quest", "id": m.group(1)}
    m = re.fullmatch(r"通關\s*([a-z0-9_]+)", v)
    if m:
        if m.group(1) not in case_ids:
            raise _err(b, f"「解鎖」的案件 {m.group(1)} 不存在", line)
        return {"kind": "case", "id": m.group(1)}
    raise _err(b, "「解鎖」只能寫：認識、信賴 N、支線 支線id、通關 案件id", line)


def _stays_at(person: dict, place: str) -> bool:
    """人物的日程（平常＋覆寫）有沒有任何一個時段停在這個地點。"""
    slots = list(person["schedule"]["base"].values())
    for ov in person["schedule"]["overrides"]:
        slots += list(ov["slots"].values())
    return any(e.get("place") == place for e in slots)


def _check_order(chains: list[list[dict]], heads: dict[str, dict]) -> None:
    """「條件：支線 id」要存在，而且照各人的順序走得完（自己等自己、兩個人互相等＝永遠接不到）。"""
    for qs in chains:
        for q in qs:
            for need in q["needs"]["quests"]:
                if need not in heads:
                    raise _err(heads[q["id"]], f"「條件」的支線 {need} 不存在")
    done: set[str] = set()
    left = [list(qs) for qs in chains]
    moved = True
    while moved:
        moved = False
        for qs in left:
            while qs and set(qs[0]["needs"]["quests"]) <= done:
                done.add(qs.pop(0)["id"])
                moved = True
    for qs in left:
        if qs:
            raise _err(heads[qs[0]["id"]], f"【支線 {qs[0]['id']}】等的支線（{'、'.join(qs[0]['needs']['quests'])}）永遠不會先完成，這一步接不到")


def parse_bonds(world: dict, files: list[tuple[str, str]], cast: dict[str, str], herbs: dict[str, str], case_ids: set[str],
                formulas: list[dict] | None = None) -> None:
    formulas = formulas or []
    place_ids = {p["id"] for p in world["places"]}
    quest_ids: set[str] = set()
    quest_heads: dict[str, dict] = {}
    chains: list[list[dict]] = []
    page_ids: set[str] = set()
    pending: list[tuple[dict, dict]] = []   # (頁面, 段落)：解鎖的支線要等所有檔案讀完才能檢查
    for name, text in files:
        blocks = _blocks(text, name, NPC_KINDS)
        bonds = [b for b in blocks if b["kind"] in BOND_KINDS]
        if not bonds:
            continue
        heads = [b for b in blocks if b["kind"] == "人物"]
        if len(heads) != 1:
            raise ScriptError(f"{name}: 寫【支線】【人物頁】的檔案要剛好有一個【人物】")
        pid = heads[0]["id"]
        person = world["people"][pid]
        quests: list[dict] = []
        done_lines: dict[str, tuple[list, dict]] = {}
        pages: list[dict] = []
        for b in bonds:
            if b["args"]:
                raise _err(b, f"【{b['kind']}】只寫一個 id")
            if not b["id"].startswith(pid + "_"):
                raise _err(b, f"【{b['kind']} {b['id']}】的 id 要用 {pid}_ 開頭")
            f = b["fields"]
            if b["kind"] == "支線":
                if pid in NO_QUEST:
                    raise _err(b, f"{pid} 是主線人物，不做支線（擴張計畫 §4.3）")
                if b["id"] in quest_ids:
                    raise _err(b, f"【支線 {b['id']}】重複")
                quest_ids.add(b["id"])
                quest_heads[b["id"]] = b
                if not b["title"]:
                    raise _err(b, "【支線】要寫標題，例如【支線 xiaoman_1】寄不出去的家書")
                for need in ("提示", "獎勵"):
                    if need not in f:
                        raise _err(b, f"【支線 {b['id']}】要寫「{need}」")
                if not b["body"]:
                    raise _err(b, f"【支線 {b['id']}】要寫請託時的對白")
                place = None
                if "地點" in f:
                    v, ln = f["地點"]
                    if v not in place_ids:
                        raise _err(b, f"「地點」{v} 不是地圖上的地點", ln)
                    if not _stays_at(person, v):
                        raise _err(b, f"{pid} 的日程從來不停在 {v}，這一步永遠接不到", ln)
                    place = v
                quests.append({
                    "id": b["id"], "title": b["title"], "hint": f["提示"][0], "place": place,
                    "needs": _needs(b, *f["條件"], case_ids) if "條件" in f else _no_needs(),
                    "finish": _finish(b, *f["完成"], herbs, formulas) if "完成" in f else {"kind": "talk"},
                    "gives": _rewards(b, *f["獎勵"], herbs),
                    "ask": [_say(s, cast, b, ln) for s, ln in b["body"]], "done": None,
                })
            elif b["kind"] == "支線完成":
                if b["id"] in done_lines:
                    raise _err(b, f"【支線完成 {b['id']}】重複")
                if not b["body"]:
                    raise _err(b, f"【支線完成 {b['id']}】沒有對白")
                done_lines[b["id"]] = ([_say(s, cast, b, ln) for s, ln in b["body"]], b)
            else:
                if b["id"] in page_ids:
                    raise _err(b, f"【人物頁 {b['id']}】重複")
                page_ids.add(b["id"])
                if not b["title"]:
                    raise _err(b, "【人物頁】要寫標題，例如【人物頁 xiaoman_p1】同寢的小滿")
                if not b["body"]:
                    raise _err(b, f"【人物頁 {b['id']}】沒有正文")
                pg = {"id": b["id"], "title": b["title"], "text": "\n".join(s for s, _ in b["body"]),
                      "unlock": _unlock(b, *f["解鎖"], case_ids) if "解鎖" in f else {"kind": "met"}}
                pages.append(pg)
                pending.append((pg, b))
        for q in quests:
            if q["id"] not in done_lines:
                raise ScriptError(f"{name}: 【支線 {q['id']}】沒有【支線完成 {q['id']}】")
            q["done"] = done_lines.pop(q["id"])[0]
        for qid, (_, b) in done_lines.items():
            raise _err(b, f"【支線完成 {qid}】沒有對應的【支線 {qid}】")
        person["quests"] = quests
        chains.append(quests)
        person["pages"] = pages
    _check_order(chains, quest_heads)
    for pg, b in pending:
        if pg["unlock"]["kind"] == "quest" and pg["unlock"]["id"] not in quest_ids:
            raise _err(b, f"「解鎖」的支線 {pg['unlock']['id']} 不存在")
    for p in world["people"].values():
        p.setdefault("quests", [])
        p.setdefault("pages", [])


def load_bonds(world: dict, case_ids: set[str], cast: dict[str, str] | None = None, herbs: dict[str, str] | None = None,
               formulas: list[dict] | None = None) -> None:
    cast = cast if cast is not None else load_cast()
    herbs = herbs if herbs is not None else load_herb_names()
    files = [(f"{NPC_DIR}/{p.name}", p.read_text(encoding="utf-8")) for p in sorted((STORY_DIR / NPC_DIR).glob("*.txt"))]
    if formulas is None:
        from site_src.yakushi_items import load_formulas
        formulas = load_formulas(herbs)
    parse_bonds(world, files, cast, herbs, case_ids, formulas)
