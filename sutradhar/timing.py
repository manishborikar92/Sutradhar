"""When everything happens. The writer decides what is said, what is shown and how long a silence
lasts; this module lays it on the clock, so no document holds a time that a machine can work out.

    slots      each moment's words from their recorded take (an estimate until it is recorded),
               one after another, with the silence each asks for after it
    length     the film ends when its last silence does
    beats      each scene from its first moment to the next scene's
    lay        03_timeline.yaml with those times in it: a caption for every line, every word-synced
               event on its word, and every time written as an anchor turned into seconds

An anchor is written as a plate's start is in film.mjs: [moment], [moment, word number, offset] or
[moment, hold, offset], where `hold` is the silence after its words. It moves with the voice.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from .config import config, format_of
from .documents import Beat, Moment, Story, load_doc
from .hindi import aksharas

BEFORE_S = 0.06  # a scene turns, and a caption clears, this long before the next words
CAPTION_STAYS_S = 0.45  # a caption stays this long after its last word when nothing follows sooner
TIMES = ("t", "t0", "t1", "start", "end")


@dataclass
class Slot:
    moment: Moment
    start: float  # its first word, or its picture when it has none
    spoken: float  # its last word ends (equal to start when it has none)
    end: float  # its silence ends

    @property
    def id(self) -> str:
        return self.moment.id


def slots(story: Story, takes: dict, cfg: dict) -> list[Slot]:
    """takes: voice.takes.TakeInfo by line id; a line without one is timed at the usual pace."""
    out, t = [], story.starts
    breath = cfg["breath_s"] if story.breath is None else story.breath
    for i, m in enumerate(story.moments):
        said = m.say.strip() and m.kind != "caption"
        if not i:
            t = max(t, takes[m.id].lead if m.id in takes else 0.0) if said else 0.0
        speech = 0.0
        if said:
            speech = takes[m.id].speech if m.id in takes else aksharas(m.say) / cfg["target_aksharas_per_second"]
        hold = m.hold if m.hold is not None else breath
        out.append(Slot(m, round(t, 3), round(t + speech, 3), round(t + speech + hold, 3)))
        t = round(t + speech + hold, 2)
    return out


def story_slots(edir: Path) -> list[Slot]:
    """The episode's moments on the clock; none before it has a story."""
    from .voice.takes import load_manifest

    try:
        story = load_doc(edir, "story")
    except FileNotFoundError:
        return []
    root, slug = edir.parent.parent, edir.name
    return slots(story, load_manifest(root, slug), config(root, format_of(root, slug).name)["script"])


def length(edir: Path) -> float:
    s = story_slots(edir)
    return round(s[-1].end, 2) if s else 0.0


def beats(edir: Path) -> list[Beat]:
    """The story's scenes with their times, for the director, the staging, the storyboard and the review."""
    s = story_slots(edir)
    if not s:
        return []
    at = {x.id: x.start for x in s}
    scenes, end = load_doc(edir, "story").scenes, round(s[-1].end, 2)
    starts = [max(0.0, round(at[x.moments[0].id] - (BEFORE_S if x.moments[0].say.strip() else 0), 2)) for x in scenes]
    starts[0] = 0.0
    return [Beat(t=a, end=b, **x.model_dump(exclude={"moments"})) for x, a, b in zip(scenes, starts, [*starts[1:], end], strict=True)]


def _captions(s: list[Slot], own: set[str]) -> list[dict]:
    out = []
    for i, x in enumerate(s):
        if not x.moment.say.strip() or x.id in own:
            continue
        clear = s[i + 1].start - BEFORE_S if i + 1 < len(s) else x.end
        last = clear if x.moment.kind == "caption" else min(clear, x.spoken + CAPTION_STAYS_S)
        out.append({"id": x.id, "t0": x.start, "t1": round(max(last, x.spoken), 3), "text": x.moment.say, "kind": "caption"})
    return out


def lay(edir: Path, data: dict) -> dict:
    """The timeline as written, with the story's times in it."""
    from .voice.assemble import words_of
    from .voice.takes import load_manifest

    s = story_slots(edir)
    by_id = {x.id: x for x in s}
    takes = load_manifest(edir.parent.parent, edir.name)
    words = {x.id: words_of(takes[x.id], x.start) for x in s if x.id in takes and x.spoken > x.start}

    def at(a) -> float:
        if not isinstance(a, list):
            return a
        name, where, offset = (*a, *(0, 0.0)[len(a) - 1 :]) if len(a) < 3 else a
        if name not in by_id:
            raise ValueError(f"no moment {name!r} in the story: {a}")
        x = by_id[name]
        if where == "hold":
            return round(x.spoken + offset, 3)
        if where == 0 or name not in words:
            return round(x.start + offset, 3)
        if where >= len(words[name]):
            raise ValueError(f"no word {where} in {name}: {a}")
        return round(words[name][where][1] + offset, 3)

    def turn(d: dict) -> dict:
        return {k: at(v) if k in TIMES else v for k, v in d.items()}

    out = dict(data)
    for k in ("sections", "events", "texts", "pauses", "bridges"):
        out[k] = [turn(x) for x in data.get(k) or []]
    out["cues"] = {k: at(v) for k, v in (data.get("cues") or {}).items()}
    for e in out["events"]:
        if e.get("sync") == "word":
            e["t"] = _word_time(e, words, by_id)
    out["texts"] = sorted([*out["texts"], *_captions(s, {x["id"] for x in out["texts"]})], key=lambda x: x["t0"])
    return out


def _word_time(e: dict, words: dict, by_id: dict) -> float:
    """When the word an event falls on is said (its line's start until the line is recorded)."""
    line, word, nth = e.get("line", ""), e.get("word", ""), int(e.get("occurrence", 1))
    if line not in by_id:
        raise ValueError(f"event {e.get('id') or e.get('type')}: no moment {line!r} in the story")
    if line not in words:
        return by_id[line].start
    hits = [a for w, a, _ in words[line] if w.strip(" ।,!?…:;.-") == word]
    if len(hits) < nth:
        raise ValueError(f"event {e.get('id') or e.get('type')}: {word!r} is said {len(hits)} time(s) in {line}, not {nth}")
    return hits[nth - 1]
