"""少女藥師的獨語：小事件檔轉換器（2026-12-27）。

event/*.txt（【小事件】＋【查看】3～4 個＋【小事件答錯】＋【小事件結尾】）→ 世界資料的 events（輸出在 yakushi_world.js）。
寫法見 docs/yakushi_script_guide.md §17；規格見 docs/yakushi_commissions/events.md。規則在 static_src/yakushi_events.js。
"""

from __future__ import annotations

import re

from site_src.yakushi_items import _read_dir, rewards
from site_src.yakushi_script import ScriptError
from site_src.yakushi_world import SLOTS, _blocks, _err, _say

EVENT_DIR = "event"
LOOKS_MIN, LOOKS_MAX = 3, 4
KINDS = {"小事件": {"地點", "日", "時段", "條件", "配角", "問", "選項", "答案", "提示", "獎勵", "一次答對"},
         "查看": set(), "小事件答錯": set(), "小事件結尾": set()}
_SAY = re.compile(r"^([^：:「（(\s］\]]{1,12})(?:［([a-z_]+)］)?\s*[：:]\s*(.+)$")


def _list(value: str) -> list[str]:
    """只用「、」分隔：選項裡可以有逗號。"""
    return [x.strip() for x in value.split("、") if x.strip()]


def _extras(b: dict, value: str, line: int, cases: dict[str, dict], cast: dict[str, str]) -> dict[str, dict]:
    """配角：小順子＝event xiaoshunzi、劉廚娘＝case0 liucook、老爺爺。
    ＝event 代號：用小事件配角的立繪 portraits/event_<代號>.webp（圖還沒來就只有名字）；
    ＝案件id 配角id：借用那個案件的立繪；只寫名字：沒有立繪。"""
    out: dict[str, dict] = {}
    for part in _list(value):
        m = re.fullmatch(r"(\S+?)\s*＝\s*(case\d+|event)\s+([a-z0-9_]+)", part)
        name = m.group(1) if m else part
        if name in cast:
            raise _err(b, f"「配角」{name} 是主要人物，不用寫", line)
        if name in out:
            raise _err(b, f"「配角」{name} 重複", line)
        out[name] = {}
        if m and m.group(2) == "event":
            out[name] = {"who": m.group(3), "of": "event"}
        elif m:
            who = cases.get(m.group(2), {}).get("people", {}).get(m.group(3))
            if not who or who["name"] != name:
                raise _err(b, f"「配角」{m.group(2)} 沒有叫「{name}」的 {m.group(3)}", line)
            out[name] = {"who": m.group(3), "of": m.group(2)}
        elif re.search(r"[\s＝=]", part):
            raise _err(b, f"「配角」寫法是「名字」「名字＝event 代號」或「名字＝case0 配角id」：{part}", line)
    return out


def _lines(b: dict, cast: dict[str, str], extras: dict[str, dict]) -> list[dict]:
    if not b["body"]:
        raise _err(b, f"【{b['kind']} {b['id']}】沒有對白")
    out = []
    for s, ln in b["body"]:
        m = _SAY.match(s)
        if m and m.group(1) in extras:
            o = {"who": None, "name": m.group(1), "text": m.group(3), **extras[m.group(1)]}
            if m.group(2):
                if not extras[m.group(1)]:
                    raise _err(b, f"「{m.group(1)}」沒有立繪，不能寫表情", ln)
                o["face"] = m.group(2)
            out.append(o)
            continue
        # 說話者寫錯字時 _say 會把整行當旁白念出來，這裡擋下
        if m and m.group(1) not in cast and m.group(1) != "旁白":
            raise _err(b, f"「{m.group(1)}」不是人物，也沒有寫在「配角」裡", ln)
        out.append(_say(s, cast, b, ln))
    return out


def parse_events(world: dict, files: list[tuple[str, str]], cast: dict[str, str], herbs: dict[str, str],
                 cases: dict[str, dict]) -> list[dict]:
    places = {p["id"] for p in world["places"]}
    people = set(world["people"])
    out: list[dict] = []
    for name, text in files:
        blocks = _blocks(text, name, KINDS)
        heads = [b for b in blocks if b["kind"] == "小事件"]
        if len(heads) != 1:
            raise ScriptError(f"{name}: 一個檔案要剛好一個【小事件】")
        h = heads[0]
        f = h["fields"]
        if not h["id"].startswith("se_"):
            raise _err(h, f"小事件的 id 要用 se_ 開頭：{h['id']}")
        if any(e["id"] == h["id"] for e in out):
            raise _err(h, f"【小事件 {h['id']}】重複")
        if not h["title"]:
            raise _err(h, "【小事件】要寫標題")
        for need in ("地點", "日", "問", "選項", "答案", "提示", "獎勵"):
            if need not in f or not f[need][0]:
                raise _err(h, f"【小事件 {h['id']}】要寫「{need}」")
        if f["地點"][0] not in places:
            raise _err(h, f"「地點」{f['地點'][0]} 不是地圖上的地點", f["地點"][1])
        if not re.fullmatch(r"[1-9]\d*", f["日"][0]):
            raise _err(h, "「日」要寫數字（日曆第幾天起）", f["日"][1])
        slots = _list(f["時段"][0]) if "時段" in f else list(SLOTS)
        if not slots or any(s not in SLOTS for s in slots):
            raise _err(h, "「時段」只能寫早、午、暮、夜", f["時段"][1])
        cleared = []
        for part in _list(f["條件"][0]) if "條件" in f else []:
            m = re.fullmatch(r"通關\s*(\S+)", part)
            if not m or m.group(1) not in cases:
                raise _err(h, f"「條件」只能寫「通關 案件id」：{part}", f["條件"][1])
            cleared.append(m.group(1))
        options = _list(f["選項"][0])
        if not 2 <= len(options) <= 4 or len(set(options)) != len(options):
            raise _err(h, "「選項」要寫 2～4 個、不能重複，用「、」分隔", f["選項"][1])
        if f["答案"][0] not in options:
            raise _err(h, f"「答案」{f['答案'][0]} 不在「選項」裡", f["答案"][1])
        extras = _extras(h, *f["配角"], cases, cast) if "配角" in f else {}
        ev = {"id": h["id"], "title": h["title"], "place": f["地點"][0], "day": int(f["日"][0]),
              "slots": [SLOTS[s] for s in slots], "cleared": cleared, "lines": _lines(h, cast, extras),
              "looks": [], "ask": f["問"][0], "hint": f["提示"][0], "options": options, "answer": options.index(f["答案"][0]),
              "wrong": [None] * len(options), "end": [],
              "gives": rewards(h, *f["獎勵"], herbs, people),
              "bonus": rewards(h, *f["一次答對"], herbs, people, "一次答對") if "一次答對" in f else []}
        for b in blocks:
            if b is h:
                continue
            if b["id"] != h["id"]:
                raise _err(b, f"【{b['kind']}】後面要寫這件小事件的 id：{h['id']}")
            if b["kind"] == "查看":
                if len(b["args"]) != 1 or not b["title"]:
                    raise _err(b, f"寫法：【查看 {h['id']} 代號】名稱")
                if any(x["id"] == b["args"][0] for x in ev["looks"]):
                    raise _err(b, f"【查看】的代號 {b['args'][0]} 重複")
                ev["looks"].append({"id": b["args"][0], "label": b["title"], "lines": _lines(b, cast, extras)})
            elif b["kind"] == "小事件答錯":
                if b["title"] not in options or b["title"] == f["答案"][0]:
                    raise _err(b, f"【小事件答錯】後面要寫一個錯的選項，一字不差：{b['title']}")
                i = options.index(b["title"])
                if ev["wrong"][i]:
                    raise _err(b, f"【小事件答錯】{b['title']} 重複")
                ev["wrong"][i] = _lines(b, cast, extras)
            else:
                if ev["end"]:
                    raise _err(b, "【小事件結尾】重複")
                ev["end"] = _lines(b, cast, extras)
        if not LOOKS_MIN <= len(ev["looks"]) <= LOOKS_MAX:
            raise _err(h, f"【查看】要 {LOOKS_MIN}～{LOOKS_MAX} 個（現在 {len(ev['looks'])} 個）")
        miss = [o for i, o in enumerate(options) if i != ev["answer"] and not ev["wrong"][i]]
        if miss:
            raise _err(h, f"這些錯的選項沒有寫【小事件答錯】：{'、'.join(miss)}")
        if not ev["end"]:
            raise _err(h, "要寫【小事件結尾】")
        out.append(ev)
    return out


def load_events(world: dict, cast: dict[str, str], herbs: dict[str, str], cases: dict[str, dict]) -> None:
    """要在 load_items 之前（風物冊的「解鎖：小事件 id」要查得到）。cases：案件 id → 案件資料（配角立繪用）。"""
    world["events"] = parse_events(world, _read_dir(EVENT_DIR), cast, herbs, cases)


def count_chars(ev: dict) -> int:
    """玩家看得到的中文字數（全部選項都看過）。"""
    parts = [ev["title"], ev["ask"], *ev["options"]]
    for lines in [ev["lines"], ev["end"], *[x["lines"] for x in ev["looks"]], *[w for w in ev["wrong"] if w]]:
        parts += [x["text"] for x in lines]
    return sum(1 for c in "".join(parts) if "一" <= c <= "鿿")
