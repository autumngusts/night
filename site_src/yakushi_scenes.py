"""少女藥師的獨語：幕間檔轉換器（2026-12-28）。

scene/*.txt（【幕間 sc_id】標題）→ 世界資料的 scenes（輸出在 yakushi_world.js）。
幕間＝各卷的卷頭、卷尾、終章，以及圖鑑收集到一定數量時想起的事。
寫法見 docs/yakushi_script_guide.md §18。規則在 static_src/yakushi_scenes.js。
"""

from __future__ import annotations

import re

from site_src.yakushi_events import _extras, _lines, _list
from site_src.yakushi_items import _read_dir, rewards
from site_src.yakushi_script import ScriptError
from site_src.yakushi_world import SLOTS, _blocks, _err

SCENE_DIR = "scene"
KINDS = {"幕間": {"種類", "條件", "地點", "場景", "配角", "獎勵"}}
COLLECT = {"藥材": "herb", "方劑": "formula", "人物頁": "cast", "場所": "place", "風物": "custom"}


def _kind(b: dict, value: str, line: int, volumes: set[int]) -> dict:
    if value == "終章":
        return {"kind": "end"}
    if value == "收集":
        return {"kind": "collect"}
    m = re.fullmatch(r"(卷頭|卷尾)\s*(\d+)", value)
    if not m:
        raise _err(b, "「種類」只能寫：卷頭 N、卷尾 N、終章、收集", line)
    if int(m.group(2)) not in volumes:
        raise _err(b, f"「種類」的卷 {m.group(2)} 不在日曆裡", line)
    return {"kind": "head" if m.group(1) == "卷頭" else "tail", "vol": int(m.group(2))}


def _needs(b: dict, value: str, line: int, totals: dict[str, int], case_ids: set[str]) -> dict:
    out: dict = {"cleared": []}
    for part in _list(value):
        m = re.fullmatch(r"通關\s*(\S+)", part)
        if m:
            if m.group(1) not in case_ids:
                raise _err(b, f"「條件」的案件 {m.group(1)} 不存在", line)
            out["cleared"].append(m.group(1))
            continue
        m = re.fullmatch(r"(\S+?)\s*(\d+)", part)
        if not m or m.group(1) not in COLLECT:
            raise _err(b, "「條件」只能寫：" + "、".join(f"{k} N" for k in COLLECT) + f"、通關 案件id：{part}", line)
        if "book" in out:
            raise _err(b, "「條件」只能寫一種收集", line)
        out["book"], out["n"] = COLLECT[m.group(1)], int(m.group(2))
        if not 1 <= out["n"] <= totals[out["book"]]:
            raise _err(b, f"「條件」{m.group(1)} 最多只有 {totals[out['book']]}，寫 {out['n']} 永遠收集不到", line)
    if "book" not in out:
        raise _err(b, "「種類：收集」的條件要寫收集什麼、幾個，例如 藥材 25", line)
    return out


_MOVE = re.compile(r"^轉場[：:]\s*(\S+)\s+(\S+)$")


def _scene_lines(b: dict, places: dict[str, dict], cast: dict[str, str], extras: dict[str, dict]) -> list[dict]:
    """對白；中間可以寫「轉場：地點id 時段」，從下一句起換背景（記在那一句的 at／light）。"""
    body, moves, move = [], {}, None
    for s, ln in b["body"]:
        if s.startswith("轉場"):
            m = _MOVE.match(s)
            if not m or m.group(1) not in places or m.group(2) not in SLOTS:
                raise _err(b, "寫法：轉場：地點id 時段（例如 轉場：garden 夜）", ln)
            move = {"at": m.group(1), "light": SLOTS[m.group(2)]}
            continue
        if move:
            moves[len(body)], move = move, None
        body.append((s, ln))
    if move:
        raise _err(b, "「轉場」後面沒有對白")
    out = _lines({**b, "body": body}, cast, extras)
    for i, mv in moves.items():
        out[i].update(mv)
    return out


def parse_scenes(world: dict, files: list[tuple[str, str]], cast: dict[str, str], herbs: dict[str, str],
                 cases: dict[str, dict], volumes: set[int]) -> list[dict]:
    places = {p["id"]: p for p in world["places"]}
    totals = {"herb": len(herbs), "formula": len(world.get("formulas", [])), "place": len(places),
              "cast": sum(len(p.get("pages", [])) for p in world["people"].values()), "custom": len(world.get("codex", []))}
    out: list[dict] = []
    for name, text in files:
        for b in _blocks(text, name, KINDS):
            f = b["fields"]
            if not b["id"].startswith("sc_") or b["args"]:
                raise _err(b, f"幕間的 id 要用 sc_ 開頭，而且只寫一個：{b['id']}")
            if any(s["id"] == b["id"] for s in out):
                raise _err(b, f"【幕間 {b['id']}】重複")
            if not b["title"]:
                raise _err(b, "【幕間】要寫標題")
            for need in ("種類", "地點"):
                if need not in f:
                    raise _err(b, f"【幕間 {b['id']}】要寫「{need}」")
            k = _kind(b, *f["種類"], volumes)
            if any((s["kind"], s.get("vol")) == (k["kind"], k.get("vol")) for s in out) and k["kind"] != "collect":
                raise _err(b, f"「種類：{f['種類'][0]}」已經有了", f["種類"][1])
            if (k["kind"] == "collect") != ("條件" in f):
                raise _err(b, "「條件」是「種類：收集」才要寫的，而且一定要寫")
            if f["地點"][0] not in places:
                raise _err(b, f"「地點」{f['地點'][0]} 不是地圖上的地點", f["地點"][1])
            if "場景" in f and f["場景"][0] not in SLOTS:
                raise _err(b, "「場景」只能寫早、午、暮、夜", f["場景"][1])
            if k["kind"] == "head" and "獎勵" in f:
                raise _err(b, "卷頭不能寫「獎勵」（錯過時只收進獨語帖）", f["獎勵"][1])
            sc = {"id": b["id"], "title": b["title"], **k, "place": f["地點"][0],
                  "light": SLOTS[f["場景"][0]] if "場景" in f else None,
                  "lines": _scene_lines(b, places, cast, _extras(b, *f["配角"], cases, cast) if "配角" in f else {}),
                  "gives": rewards(b, *f["獎勵"], herbs, set(world["people"])) if "獎勵" in f else []}
            if "條件" in f:
                sc["needs"] = _needs(b, *f["條件"], totals, set(cases))
                key = (sc["needs"]["book"], sc["needs"]["n"])
                if any(s.get("needs") and (s["needs"]["book"], s["needs"]["n"]) == key for s in out):
                    raise _err(b, f"「條件」{f['條件'][0]} 和別的幕間重複", f["條件"][1])
            out.append(sc)
    # 播放順序：卷頭 1、卷尾 1、卷頭 2……終章，再來是收集（同一冊由少到多）
    rank = {"head": 0, "tail": 1}
    out.sort(key=lambda s: (0, s["vol"], rank[s["kind"]], "") if s["kind"] in rank else (1, 0, 0, "") if s["kind"] == "end"
             else (2, s["needs"]["n"], 0, s["needs"]["book"]))
    return out


def load_scenes(world: dict, cast: dict[str, str], herbs: dict[str, str], cases: dict[str, dict], cal: dict) -> None:
    """要在 load_items 之後（條件會用到方劑、風物的總數）。"""
    world["scenes"] = parse_scenes(world, _read_dir(SCENE_DIR), cast, herbs, cases, {v["id"] for v in cal["volumes"]})


def count_chars(sc: dict) -> int:
    """玩家看得到的中文字數。"""
    return sum(1 for c in sc["title"] + "".join(x["text"] for x in sc["lines"]) if "一" <= c <= "鿿")


__all__ = ["ScriptError", "load_scenes", "parse_scenes", "count_chars"]
