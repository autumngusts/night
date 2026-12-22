"""少女藥師的獨語：日課檔轉換器（M3c）。

daily/<日課>.txt（一個【日課】＋多個【日課題】）→ yakushi_daily.js。
寫法見 docs/yakushi_script_guide.md §12；設計見 docs/yakushi_expansion_plan.md §4.1、§5.5。
"""

from __future__ import annotations

import json
import re

from site_src.yakushi_script import STORY_DIR, ScriptError, load_cast, load_herb_names
from site_src.yakushi_world import _blocks, _err, _say

DAILY_DIR = "daily"
DAILY_JS = "yakushi_daily.js"
CHORE_MIN_QUESTIONS = 3
KINDS = {"日課": {"地點"}, "日課題": {"問", "選項", "答案", "獲得"}}
_LIST = re.compile(r"[、,，]+")
_LINE_FIELD = re.compile(r"^(對了|錯了)\s*[：:]\s*(.+)$")


def _gives(b: dict, value: str, line: int, herbs: dict[str, str], people: set[str] | None = None) -> list[dict]:
    by_name = {v: k for k, v in herbs.items()}
    out = []
    for part in (x.strip() for x in _LIST.split(value) if x.strip()):
        m = re.fullmatch(r"(錢|許可)\s*(\d+)", part)
        if m and int(m.group(2)) > 0:
            out.append({"kind": "money" if m.group(1) == "錢" else "pass", "n": int(m.group(2))})
            continue
        m = re.fullmatch(r"(藥材|見識)\s*(\S+)", part)
        if m:   # 見識＝只認得（記進藥材冊），不放進藥箱；毒物一律用見識
            hid = m.group(2) if m.group(2) in herbs else by_name.get(m.group(2))
            if not hid:
                raise _err(b, f"藥材「{m.group(2)}」不在藥材資料裡（寫 id 或名字，例如 gancao 或 甘草）", line)
            out.append({"kind": "herb" if m.group(1) == "藥材" else "learn", "id": hid})
            continue
        m = re.fullmatch(r"信賴\s*([a-z0-9_]+)\s+(\d+)", part)
        if m:   # M5e：日課時遇到的人
            if people is not None and m.group(1) not in people:
                raise _err(b, f"「獲得」的信賴對象 {m.group(1)} 不是地圖上的人物", line)
            if not 1 <= int(m.group(2)) <= 5:
                raise _err(b, "「信賴」要寫 1～5", line)
            out.append({"kind": "trust", "who": m.group(1), "n": int(m.group(2))})
            continue
        raise _err(b, f"「獲得」只能寫：錢 N、許可 N、藥材 名字、見識 名字、信賴 人物id N（用「、」分隔）：{part}", line)
    return out


def parse_daily(text: str, name: str, place_ids: set[str], cast: dict[str, str], herbs: dict[str, str],
                people: set[str] | None = None) -> dict:
    blocks = _blocks(text, name, KINDS)
    heads = [b for b in blocks if b["kind"] == "日課"]
    if len(heads) != 1:
        raise ScriptError(f"{name}: 一個日課檔要剛好一個【日課】（例：【日課 laundry】洗衣）")
    h = heads[0]
    if h["body"]:
        raise _err(h, "【日課】不能寫正文", h["body"][0][1])
    if not h["title"]:
        raise _err(h, "【日課】要寫名稱，例如【日課 laundry】洗衣")
    if "地點" not in h["fields"]:
        raise _err(h, "【日課】要寫「地點」（地圖上的地點 id）")
    place, ln = h["fields"]["地點"]
    if place not in place_ids:
        raise _err(h, f"「地點」{place} 不是地圖上的地點", ln)
    out = {"id": h["id"], "name": h["title"], "place": place, "questions": []}
    seen: set[str] = set()
    for b in blocks:
        if b["kind"] != "日課題":
            continue
        if b["id"] in seen:
            raise _err(b, f"【日課題 {b['id']}】重複")
        seen.add(b["id"])
        f = b["fields"]
        for need in ("問", "選項", "答案"):
            if need not in f:
                raise _err(b, f"【日課題 {b['id']}】要寫「{need}」")
        ask_line = f["問"][1]
        lines, right, wrong = [], [], []
        for s, lno in b["body"]:
            m = _LINE_FIELD.match(s) if lno > ask_line else None
            if m:
                (right if m.group(1) == "對了" else wrong).append(_say(m.group(2).strip(), cast, b, lno))
            elif _LINE_FIELD.match(s):
                raise _err(b, "「對了：」「錯了：」要寫在「問」之後", lno)
            elif lno > ask_line:
                raise _err(b, f"「問」之後只能寫選項、答案、獲得、對了、錯了：{s[:20]}", lno)
            else:
                lines.append(_say(s, cast, b, lno))
        opts_v, opts_ln = f["選項"]
        options = [x.strip() for x in _LIST.split(opts_v) if x.strip()]
        if not 2 <= len(options) <= 4:
            raise _err(b, "「選項」要寫 2～4 個，用「、」分隔", opts_ln)
        if len(set(options)) != len(options):
            raise _err(b, "「選項」重複", opts_ln)
        ans_v, ans_ln = f["答案"]
        if ans_v not in options:
            raise _err(b, f"「答案」{ans_v} 不在「選項」裡", ans_ln)
        if not right:
            raise _err(b, f"【日課題 {b['id']}】要寫「對了：」（答對時的對白）")
        if not wrong:
            raise _err(b, f"【日課題 {b['id']}】要寫「錯了：」（答錯時的對白）")
        out["questions"].append({
            "id": b["id"], "title": b["title"], "lines": lines, "ask": f["問"][0], "options": options,
            "answer": options.index(ans_v), "gives": _gives(b, *f["獲得"], herbs, people) if "獲得" in f else [],
            "right": right, "wrong": wrong,
        })
    if len(out["questions"]) < CHORE_MIN_QUESTIONS:
        raise ScriptError(f"{name}: 日課 {out['id']} 至少 {CHORE_MIN_QUESTIONS} 題（現在 {len(out['questions'])} 題）")
    return out


def load_daily(world: dict, cast: dict[str, str] | None = None, herbs: dict[str, str] | None = None) -> dict:
    cast = cast if cast is not None else load_cast()
    herbs = herbs if herbs is not None else load_herb_names()
    place_ids = {p["id"] for p in world["places"]}
    types, ids, places = [], set(), {}
    for p in sorted((STORY_DIR / DAILY_DIR).glob("*.txt")):
        name = f"{DAILY_DIR}/{p.name}"
        t = parse_daily(p.read_text(encoding="utf-8"), name, place_ids, cast, herbs, set(world["people"]))
        if t["id"] in ids:
            raise ScriptError(f"{name}: 日課 {t['id']} 和別的檔案重複")
        ids.add(t["id"])
        if t["place"] in places:
            raise ScriptError(f"{name}: 地點 {t['place']} 已經有日課 {places[t['place']]}（一個地點只能有一種日課）")
        places[t["place"]] = t["id"]
        types.append(t)
    qids = [q["id"] for t in types for q in t["questions"]]
    dup = sorted({x for x in qids if qids.count(x) > 1})
    if dup:
        raise ScriptError(f"{DAILY_DIR}: 日課題 id 在不同檔案重複：{'、'.join(dup)}")
    return {"types": types}


def daily_to_js(daily: dict) -> str:
    body = json.dumps(daily, ensure_ascii=False, indent=1)
    return (
        "// 由 generate.py 從 site_src/yakushi_story/daily 產生，請改日課檔，不要改這個檔案。\n"
        "(function () {\n"
        '  "use strict";\n'
        '  var root = typeof window !== "undefined" ? window : globalThis;\n'
        f"  var DEF = {body};\n"
        '  if (typeof module !== "undefined" && module.exports) module.exports = DEF;\n'
        "  if (root.PriTestYakushiChores) root.PriTestYakushiChores.registerChores(DEF);\n"
        "})();\n"
    )
