"""The story gates: the tellings that were weighed, the story as it is written, and what a fresh reader
made of it.

Code checks what has one right answer: every claim rests on a quoted fact, every number is the
source's, nothing kept back leaks, the film fits its format. Whether anyone would keep watching is
not a thing the writer can tick for itself, so `gate_reading` holds the story to what someone who had
never met it said (reader.py).
"""

from __future__ import annotations

import re
from difflib import SequenceMatcher
from itertools import combinations

from ..config import config, film_format
from ..documents import Brief, Dossier, Story, Tellings, script_digest
from ..hindi import aksharas, devanagari_share, numbers
from ..paths import ROOT
from .common import MIN_REASON, GateResult
from .fresh import repeated_lines, repeated_shape

# Words that leave a film unfinished. Every film ends on its own last moment; it never
# sends the viewer to another video for the ending.
CLIFFHANGERS = (
    *("to be continued", "next video", "next episode", "next part", "part 2", "part two", "find out next", "stay tuned"),
    *("जारी रहेगा", "जारी है", "अगले भाग", "अगला भाग", "अगली कड़ी", "अगले वीडियो", "अगले एपिसोड", "भाग 2", "भाग २", "आगे क्या हुआ", "जानने के लिए देखें"),
)
SAME = 0.85  # two texts this alike (0..1) are the same text to a listener
REPORTED = re.compile(r"(?:^|\s)(?:बोल[ाेीें]+|कहा|पूछा|कहते|कहती)(?=[\s,।!?:]|$)")


def _alike(a: str, b: str) -> bool:
    return SequenceMatcher(None, " ".join(a.split()), " ".join(b.split())).ratio() >= SAME


def gate_tellings(t: Tellings, cfg: dict, keep: str = "") -> GateResult:
    """Real alternatives, each small. `keep` is the one a fresh reader would go on watching."""
    g = GateResult("tellings")
    ids = [x.id for x in t.tellings]
    g.add("enough_tellings", len(ids) >= cfg["tellings"] and len(set(ids)) == len(ids), f"{len(ids)}: write {cfg['tellings']} tellings, each with its own id")
    long_ = [f"{x.id}: {len(x.pitch.split())}" for x in t.tellings if not 0 < len(x.pitch.split()) <= cfg["pitch_words"]]
    g.add("pitches_are_small", not long_, f"a pitch is at most {cfg['pitch_words']} words: {long_}")
    same = [f"{a.id} and {b.id}" for a, b in combinations(t.tellings, 2) if _alike(a.pitch, b.pitch) or (a.eyes, a.starts) == (b.eyes, b.starts)]
    g.add("tellings_differ", not same, f"tell it through other eyes, from another place, keeping something else back: {same}")
    if keep:
        g.add("one_is_chosen", t.chosen in ids, f"the reader would keep watching {keep!r}: set `chosen`")
        g.add(
            "choice_says_why",
            t.chosen in ("", keep) or len(t.why.strip()) >= MIN_REASON,
            f"the reader kept {keep!r}; say in `why` what {t.chosen!r} has that it lacks",
        )
    return g


def measures(s: Story, slots: list) -> dict:
    """What a viewer's clock says of the story, worked out from its words and takes."""
    said = [x for x in slots if x.spoken > x.start]
    if not said:
        return {}
    first = said[0]
    head = re.split(r"(?<=[।?!])", first.moment.say.strip())[0]
    share = aksharas(head) / max(1, aksharas(first.moment.say))
    quiet = [(round(b.start - a.spoken, 2), a.id) for a, b in zip(said, said[1:], strict=False)] + [(round(slots[-1].end - said[-1].spoken, 2), said[-1].id)]
    return {
        "length_s": round(slots[-1].end, 1),
        "first_thought_s": round(first.start + (first.spoken - first.start) * share, 1),
        "longest_silence_s": max(quiet)[0],
        "longest_silence_after": max(quiet)[1],
        "lines": len(said),
        "lines_of_reported_speech": sum(bool(REPORTED.search(x.moment.say)) for x in said),
    }


def gate_story(s: Story, d: Dossier | None, slots: list, brief: Brief | None = None, root=None) -> GateResult:
    """slots: the story's moments on the clock (timing.slots)."""
    fmt, root = brief.format if brief else "", root or ROOT
    cfg = config(root, fmt)
    g, ms = GateResult("story"), s.moments
    g.add("has_moments", bool(ms), "the story has no moments")
    ids = [m.id for m in ms]
    g.add("moment_ids_unique", len(ids) == len(set(ids)), f"repeated moment ids {sorted({i for i in ids if ids.count(i) > 1})}")
    facts = {f.id: f for f in d.facts} if d else {}
    g.add("dossier_exists", d is not None, "01_research/dossier.yaml is missing: every claim rests on its quoted facts")
    unquoted = [m.id for m in ms if m.say.strip() and m.kind != "telling" and not m.facts]
    g.add(
        "every_claim_quoted",
        not unquoted,
        f"these state something with no dossier fact behind them (a feeling, gesture or question is `kind: telling`): {unquoted}",
    )
    unknown = [f"{m.id}: {f}" for m in ms for f in m.facts if f not in facts]
    unknown += [f"kept_back: {f}" for k in s.kept_back for f in k.facts if f not in facts]
    g.add("facts_exist_in_dossier", not unknown, f"fact ids not in the dossier: {unknown}")

    def backed(m) -> set[str]:
        return set().union(*(numbers(f"{facts[f].claim} ; {facts[f].quote}") for f in (m.facts or facts) if f in facts))

    stray = [f"{m.id}: {n}" for m in ms for n in sorted(numbers(m.say) - backed(m))]
    g.add("numbers_from_sources", not stray, f"numbers no cited fact contains: {stray}")
    used = {f for m in ms for f in m.facts if f in facts}
    g.add("uses_the_research", len(used) >= min(2, len(facts)) if facts else False, f"{len(used)} dossier facts used")

    leaks = []
    for k in s.kept_back:
        if k.until not in ids:
            leaks.append(f"no moment {k.until!r} to let {k.facts} out")
        else:
            leaks += [f"{m.id} gives away {f}" for m in ms[: ids.index(k.until)] for f in m.facts if f in k.facts]
    g.add("kept_back_until_its_moment", not leaks, f"the viewer learns too early: {leaks}")
    twice = [f"{a.id} and {b.id}" for a, b in combinations([m for m in ms if m.say.strip()], 2) if _alike(a.say, b.say)]
    g.add("no_line_said_twice", not twice, f"the same words again: {twice}")
    joined = " ".join(m.say for m in ms).lower()
    hooks = [c for c in CLIFFHANGERS if c in joined]
    g.add("no_cliffhanger", not hooks, f"the film must end on its own; found {hooks}")

    c = cfg["script"]
    if s.language == "hi":
        weak = [m.id for m in ms if devanagari_share(m.say) < c["min_devanagari_share"]]
        g.add("written_in_devanagari", not weak, f"lines mostly not in Devanagari: {weak}")
    long_ = [f"{m.id}: {aksharas(m.say)}" for m in ms if aksharas(m.say) > c["max_segment_aksharas"]]
    g.add("lines_short_enough", not long_, f"split lines over {c['max_segment_aksharas']} aksharas: {long_}")
    opened = " ".join(next((m.say for m in ms if m.say.strip()), "").lower().split())
    cliche = next((x for x in c["cliche_openings"] if opened.startswith(" ".join(x.lower().split()))), None)
    g.add("no_cliche_opening", cliche is None, f"replace the worn opening ({cliche!r})")
    if brief is not None and brief.voice:
        g.add("has_spoken_lines", any(m.say.strip() and m.kind != "caption" for m in ms), "a narrated film needs a spoken line")

    g.add("scenes_have_colors", all(x.colors for x in s.scenes), "each scene needs colors for the color script")
    people = {x.id for x in s.characters}
    if people:
        strangers = [f"{x.beat}: {who}" for x in s.scenes for who in x.feel if who not in people]
        empty = [x.beat for x in s.scenes if not x.feel]
        g.add("scenes_say_who", not empty and not strangers, f"scenes without feel {empty[:4]}; characters not in the story {strangers[:4]}")

    shape = film_format(root, fmt)
    end = slots[-1].end if slots else 0.0
    g.add(
        "length_in_format", end <= shape.max_duration_s, f"{end:.0f} s as told: a {shape.name} film is at most {shape.max_duration_s:g} s, so tell less of it"
    )
    m, want = measures(s, slots), cfg["story"]
    if m:
        first = m["first_thought_s"]
        g.add(
            "first_thought_lands",
            first <= want["first_thought_s"],
            f"the first whole thought ends at {first} s (about {want['first_thought_s']:g} is a good length)",
        )
        g.add(
            "a_silence",
            m["longest_silence_s"] >= want["silence_s"],
            f"the longest silence is {m['longest_silence_s']} s: is there no moment the picture carries alone?",
        )
    return g


def points(r) -> dict[str, str]:
    """Everything the fresh reader said against the script, each under a name the writer answers to."""
    if r is None or r.whole is None:
        return {}
    w, out = r.whole, {}
    for x in r.stops:
        if not x.stay:
            out[f"left-{x.after}"] = f"would have left after {x.after}: {x.why}"
    for kind, items in (("cut", w.cut), ("confusing", w.confusing), ("order", w.out_of_place)):
        for x in items:
            out[f"{kind}-{x.line}"] = x.why
    for i, x in enumerate(w.missing, 1):
        out[f"missing-{i}"] = x
    for x in r.invented:
        out[f"invented-{x.line}"] = x.why
    return out


def gate_reading(r, s: Story, slots: list, cfg: dict, recent: list[dict] = ()) -> GateResult:
    """r: reader.Reading, what a reader who had never met the story made of this very script. `recent`:
    the last films' opening and closing lines and shapes (pipeline.told)."""
    g, digest = GateResult("reading"), script_digest(s.script)
    fresh = r is not None and r.whole is not None and r.script == digest
    g.add("read_by_a_fresh_reader", fresh, "no one new to the story has read this script")
    if not fresh:
        return g
    w = r.whole
    last_word = "" if w.verdict == "tell" or r.round >= cfg["rounds"] else w.why
    g.add("worth_telling", not last_word, f"the reader would not tell it yet: {last_word}")
    open_ = {k: v for k, v in points(r).items() if len(r.answers.get(k, "").strip()) < MIN_REASON}
    g.add(
        "every_point_answered",
        not open_,
        "change the script, or say under `answers` in reading.yaml why each stands: " + "; ".join(f"{k}: {v}" for k, v in open_.items()),
    )
    at = {x.id: x for x in slots}
    if w.over_at in at:
        after = round(slots[-1].end - at[w.over_at].spoken, 1)
        g.add("ends_with_the_story", after <= cfg["after_story_s"], f"the story was over for the reader at {w.over_at!r}, and the film runs {after} s more")
    lines = [m.say for m in s.moments if m.say.strip()]
    again = repeated_lines(lines[0], lines[-1], recent) + repeated_shape(w.shape.model_dump(), recent)
    g.add("unlike_recent_stories", not again, f"it repeats {'; '.join(again[:6])}")
    return g
