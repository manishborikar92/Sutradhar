"""Pre-production gates: the documents each studio role hands to the next, checked before
anything is drawn or scored. One gate per role, in the order they work."""

from __future__ import annotations

import math
import unicodedata
from itertools import pairwise
from pathlib import Path

from ..config import DEFAULT_FORMAT, config, film_format
from ..documents import Bible, Brief, Story, Timeline
from ..paths import ROOT
from .common import FRAME, GateResult


def _norm(s: str) -> str:
    return " ".join(str(s).lower().replace("-", " ").replace("_", " ").split())


def gate_brief(b: Brief, registry: list[dict], ledger=None, root: Path | None = None) -> GateResult:
    """The topic is set and not made before. With a ledger, the brief's story_id must be the
    story this episode claimed (from its topic research) and not a duplicate of another made
    film; a brief without a story_id has its topic checked as free text instead."""
    g = GateResult("brief")
    g.add("topic_set", bool(b.topic.strip()), "topic is empty")
    g.add("fps_allowed", b.fps in (24, 25, 30, 60), f"fps {b.fps}")
    try:
        fmt = film_format(root or ROOT, b.format)
        g.add("format_known", True)
        g.add("length_in_format", b.duration <= fmt.max_duration_s, f"{b.duration:g} s: a {fmt.name} film is at most {fmt.max_duration_s:g} s")
    except ValueError as e:
        g.add("format_known", False, str(e))
    made = [e for e in registry if _norm(e.get("topic", "")) == _norm(b.topic) and e.get("slug") != b.slug]
    g.add("topic_not_made_before", not made, f"already made as {[e['slug'] for e in made]}")
    if ledger is not None:
        _brief_against_ledger(g, b, ledger)
    return g


def _brief_against_ledger(g: GateResult, b: Brief, led) -> None:
    from ..ledger import Candidate, check

    fix = "record a judgment with `python -m sutradhar ledger judge` if a person decides they differ"
    if not b.story_id:
        v = check(Candidate.from_text(b.topic), led, own_slug=b.slug)
        g.add("story_not_made_before", v.verdict == "distinct", f"topic looks like {_matches(v)}; claim a researched story and set story_id")
        return
    s = led.stories.get(b.story_id)
    g.add("story_recorded", s is not None, f"{b.story_id!r} is not a recorded story: claim it from topic research (`run --topics`)")
    if s is None:
        return
    live = led.live_video_for(s.id)
    free = (live is None or live.slug == b.slug) and not led.dropped(s.id)
    g.add("story_free", free, f"{s.id} is {live.status + ' as ' + live.slug if live and live.slug != b.slug else 'researched and dropped'}")
    v = check(Candidate.from_story(s), led, own_slug=b.slug)
    g.add("story_not_made_before", v.verdict == "distinct", f"{v.verdict}: {_matches(v)}; {fix}")


def _matches(v) -> str:
    return ", ".join(f"{m.other} ({m.verdict}, {'; '.join(m.reasons)[:90]})" for m in v.matches if m.verdict != "distinct")[:400] or "-"


# ---------------------------------------------------------------- 1 story writer
def gate_story(s: Story, duration: float, root: Path | None = None, fmt: str = DEFAULT_FORMAT) -> GateResult:
    cfg = config(root or ROOT, fmt)["story"]
    g = GateResult("story")
    names = [x.name for x in s.structures]
    g.add("chosen_is_one_of_them", bool(s.chosen.strip()) and s.chosen in names, f"{s.chosen!r} not in {names}")
    hook_t = s.hook.get("t")
    max_hook = float(cfg.get("max_hook_s", 3.0))
    hook_ok = isinstance(hook_t, (int, float)) and 0 <= hook_t < duration and hook_t <= max_hook and bool(str(s.hook.get("what") or "").strip())
    g.add("hook_in_film", hook_ok, f"place a non-empty opening hook within 0..{min(max_hook, duration):.1f}s (got {hook_t})")
    lo = duration * float(cfg.get("min_turn_share", 0.35))
    hi = duration * float(cfg.get("max_turn_share", 0.85))
    g.add("turn_in_film", lo - 1e-6 <= s.turn_at <= hi + 1e-6, f"turn at {s.turn_at}s of {duration}s (want {lo:.1f}..{hi:.1f}s)")
    beats = sorted(s.beats, key=lambda b: b.t)
    gaps = [round(b.t - a.end, 2) for a, b in pairwise(beats) if abs(b.t - a.end) > 0.05]
    cover = bool(beats) and abs(beats[0].t) <= 0.05 and abs(beats[-1].end - duration) <= 0.25
    g.add("beats_cover_film", cover and not gaps, f"gaps/overlaps {gaps}; first {beats[0].t if beats else '-'}, last end {beats[-1].end if beats else '-'}")
    invalid = [b.beat for b in beats if not (0 <= b.t < b.end <= duration and b.beat.strip())]
    g.add("beat_intervals", not invalid, f"empty or out-of-bounds beats: {invalid}")
    a = s.arc
    g.add(
        "one_incident_told_whole",
        all(x.strip() for x in (a.incident, a.want, a.obstacle, a.turn, a.resolution)),
        "name the incident, the want, the obstacle, the turn and the resolution in a sentence each",
    )
    g.add("facts_sourced", all(f.source.strip() for f in s.facts), "every fact needs a source")
    g.add("beats_have_colors", all(b.colors for b in beats), "each beat needs colors for the color script")
    # who is in each beat is planned with the story, by the characters' ids
    if s.characters:
        ids = {c.id for c in s.characters}
        bare = [b.beat for b in beats if not b.feel]
        bad = [f"{b.beat}: {who}" for b in beats for who in b.feel if who not in ids]
        g.add("beats_declare_who", not bare and not bad, f"beats without feel {bare[:4]}; characters not in the story {bad[:4]}")
    return g


# ---------------------------------------------------------------- 2 creative director
def gate_bible(b: Bible, story: Story | None = None, root: Path | None = None) -> GateResult:
    """The bible casts from the library and places its plates in the library's sets, plays a
    known ensemble led by its lead, and casts everyone the story has."""
    from .. import library as L
    from ..audio.instruments import NAMES
    from ..audio.theory import NOTES, SCALES

    root = root or L.ROOT
    g = GateResult("bible")
    g.add("palette_size", 3 <= len(b.palette) <= 8, f"{len(b.palette)} colours")
    known = L.characters(root)
    missing = [c.identity for c in b.cast if L.cast_entry(c.identity) not in known]
    g.add("cast_in_library", bool(b.cast) and not missing, f"add these characters to theatre/cast first (docs/PRODUCTION.md): {missing}")
    ids = [c.id for c in b.cast]
    g.add("cast_ids_distinct", len(ids) == len(set(ids)), f"duplicate cast ids {ids}")
    if story is not None:
        need = {c.id for c in story.characters} | {who for x in story.beats for who in x.feel}
        uncast = sorted(need - set(ids))
        g.add("story_cast", not uncast, f"the story's characters missing from the cast: {uncast}")
        named = {c.id for c in story.characters}
        unnamed = [c.id for c in b.cast if c.id in named and not c.names]
        g.add("cast_named", not unnamed, f"say how the narration names each of the story's characters (names): {unnamed}")
    sets = L.sets(root)
    bad = [f"{p.id}: {p.set}" for p in b.places if p.set != "film" and p.set not in sets]
    g.add("places_in_library", bool(b.places) and not bad, f"no such set in theatre/sets (add it, or draw the place in film.mjs as set: film): {bad}")
    m = b.music
    unknown = [x for x in m.ensemble if x not in NAMES]
    g.add("ensemble_playable", bool(m.ensemble) and not unknown, f"choose instruments from {sorted(NAMES)}; unknown {unknown}")
    g.add("lead_in_ensemble", m.lead in m.ensemble, f"the lead {m.lead!r} must be in the ensemble")
    g.add("mode_known", m.mode in SCALES and m.tonic in NOTES, f"mode {m.mode!r} (one of {sorted(SCALES)}), tonic {m.tonic!r} (one of {NOTES})")
    g.add("sound_world", any(x.strip() for x in b.sound_world), "describe the sound world")
    return g


# ---------------------------------------------------------------- 5 music director / editor
def aksharas(text: str) -> int:
    """Readable units: Devanagari aksharas (conjuncts count once) plus Latin words."""
    n, prev_virama, latin = 0, False, 0
    for ch in text:
        cat = unicodedata.category(ch)
        if "ऀ" <= ch <= "ॿ":
            if ch == "्":
                prev_virama = True
                continue
            if cat in ("Mn", "Mc"):
                continue
            if cat == "Lo" and not prev_virama:
                n += 1
            prev_virama = False
        elif ch.isalpha():
            latin += 1
        elif ch.isdigit():
            n += 1
    return n + math.ceil(latin / 3)


def read_time_needed(t) -> float:
    a = aksharas(t.text)
    if t.kind == "title":
        return max(2.5, a / 6.0 + 1.2)
    return max(1.8, a / 6.0 + 1.2)


def _grid_err(t: float, tl: Timeline, half: bool = False) -> float:
    """Seconds from t to the nearest beat (or half-beat)."""
    step = 60.0 / tl.bpm / (2 if half else 1)
    k = (t - tl.offset) / step
    return abs(round(k) - k) * step


def gate_timeline(tl: Timeline, duration: float, *, words: dict | None = None, root: Path | None = None, fmt: str = DEFAULT_FORMAT) -> GateResult:
    g = GateResult("timeline")
    outside = [k for k, v in tl.cues.items() if not 0 <= v <= duration] + [f"event@{e.t}" for e in tl.events if not 0 <= e.t <= duration]
    outside += [t.id for t in tl.texts if not (0 <= t.t0 < t.t1 <= duration)]
    g.add("times_inside_film", not outside, f"outside 0..{duration}: {outside}")
    off = []
    for e in tl.events:
        if e.sync == "beat":
            err = _grid_err(e.t, tl)
        elif e.sync == "offbeat":
            step = 60.0 / tl.bpm
            k = (e.t - tl.offset) / step
            err = abs((k % 1) - 0.5) * step
        else:
            continue
        if err > FRAME + 1e-6:
            off.append(f"{e.type}@{e.t} ({err * 1000:.0f} ms)")
    g.add("cue_sync_within_one_frame", not off, f"off the grid: {off[:6]}")
    from ..captions import KINDS, minimum_display, split_phrases, timed_phrases

    short = []
    for t in tl.texts:
        aligned = (words or {}).get(t.id)
        if aligned and t.kind in ("caption", "subtitle"):
            parts = timed_phrases(t, aligned)
            if [p[0] for p in parts] != split_phrases(t.text):
                short.append(f"{t.id} lost words in phrase timing")
            for i, (text, start, end) in enumerate(parts):
                if end - start < minimum_display(text) - 1e-6:
                    short.append(f"{t.id} phrase {i + 1} needs {minimum_display(text):.2f}s")
        elif t.read and t.t1 - t.t0 < read_time_needed(t) - 1e-6:
            short.append(f"{t.id} {t.t1 - t.t0:.1f}s<{read_time_needed(t):.1f}s")
    cues = sorted((t for t in tl.texts if t.kind in KINDS), key=lambda x: x.t0)
    conflicts = [f"{a.id}/{b.id}" for a, b in pairwise(cues) if a.t1 > b.t0 + 1e-6]
    g.add("caption_slots", not conflicts and len({t.id for t in cues}) == len(cues), f"overlapping captions or duplicate IDs {conflicts}")
    g.add("text_reading_time", not short, f"too short to read: {short}")
    starts = [s.t for s in tl.sections]
    g.add(
        "section_times", bool(starts) and starts == sorted(set(starts)) and 0 <= starts[0] <= starts[-1] < duration, "place sections in order inside the film"
    )
    g.add("environments_named", all(s.environment.strip() for s in tl.sections), "describe the environment in each section")
    g.add("pause_bounds", all(0 <= p.start < p.end <= duration for p in tl.pauses), "emotional pause outside film")
    g.add(
        "silence_justified",
        len(tl.silence_reasons) == len(tl.silences) and all(r.strip() for r in tl.silence_reasons) and all(0 <= a < b <= duration for a, b in tl.silences),
        "give each exceptional silence a reason and valid bounds",
    )
    from .sound import MAX_HUSH_S

    long_hush = [(a, b) for a, b in tl.silences if b - a > MAX_HUSH_S]
    g.add(
        "music_flows_on",
        not long_hush,
        f"the music never stops: a hush is a held breath of at most {MAX_HUSH_S} s, these are stops: {long_hush}",
    )
    # a narrated film ends as its curtain closes, not on a long tail of music after the last word
    spoken = [w[2] for line in (words or {}).values() for w in line]
    max_tail = float(config(root or ROOT, fmt)["story"]["max_tail_s"])
    tail = duration - max(spoken) if spoken else 0.0
    g.add(
        "ending_not_drawn_out",
        tail <= max_tail + 1e-6,
        f"the film runs {tail:.1f}s past its last spoken word (at most {max_tail:.1f}s): end it as the curtain closes, not on a long music tail",
    )
    ids = [e.id or f"{e.type}-{i}" for i, e in enumerate(tl.events)]
    g.add("distinct_cues", len(ids) == len(set(ids)) and all(e.gain > 0 for e in tl.events), "duplicate cue ID or zero gain")
    return g
