"""Pre-production gates: the documents each studio role hands to the next, checked before
anything is drawn or scored. One gate per role, in the order they work."""

from __future__ import annotations

from itertools import pairwise
from pathlib import Path

from ..config import config, film_format
from ..documents import Bible, Brief, Story, Timeline
from ..hindi import aksharas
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
        film_format(root or ROOT, b.format)
        g.add("format_known", True)
    except ValueError as e:
        g.add("format_known", False, str(e))
    made = [e for e in registry if _norm(e.get("topic", "")) == _norm(b.topic) and e.get("slug") != b.slug]
    again = [f"already made as {e['slug']}" for e in made]
    if ledger is not None:
        again += _brief_against_ledger(g, b, ledger)
    g.add("story_not_made_before", not again, "; ".join(again))
    return g


def _brief_against_ledger(g: GateResult, b: Brief, led) -> list[str]:
    """What in the ledger says this story was made, is being made or was set aside."""
    from ..ledger import Candidate, check

    if not b.story_id:
        v = check(Candidate.from_text(b.topic), led, own_slug=b.slug)
        return [] if v.verdict == "distinct" else [f"topic looks like {_matches(v)}; claim a researched story and set story_id"]
    s = led.stories.get(b.story_id)
    g.add("story_recorded", s is not None, f"{b.story_id!r} is not a recorded story: claim it from topic research (`run --topics`)")
    if s is None:
        return []
    live = led.live_video_for(s.id)
    again = [f"{s.id} is {live.status} as {live.slug}"] if live is not None and live.slug != b.slug else []
    if led.dropped(s.id):
        again.append(f"{s.id} was researched and dropped")
    v = check(Candidate.from_story(s), led, own_slug=b.slug)
    if v.verdict != "distinct":
        again.append(f"{v.verdict}: {_matches(v)}; record a judgment with `python -m sutradhar ledger judge` if a person decides they differ")
    return again


def _matches(v) -> str:
    return ", ".join(f"{m.other} ({m.verdict}, {'; '.join(m.reasons)[:90]})" for m in v.matches if m.verdict != "distinct")[:400] or "-"


# ---------------------------------------------------------------- creative director
def not_in_library(cast, known) -> list[str]:
    """The looks a film casts, each character's own and any it is disguised in, that the library lacks."""
    from .. import library as L

    return [x for c in cast for x in (c.identity, *c.forms) if L.cast_entry(x) not in known]


def gate_bible(b: Bible, story: Story | None = None, root: Path | None = None) -> GateResult:
    """The bible casts from the library and places its plates in the library's sets, plays a
    known ensemble led by its lead, and casts everyone the story has."""
    from .. import library as L
    from ..audio.theory import NOTES, SCALES

    root = root or L.ROOT
    g = GateResult("bible")
    g.add("palette_size", 3 <= len(b.palette) <= 8, f"{len(b.palette)} colours")
    known = L.characters(root)
    missing = not_in_library(b.cast, known)
    g.add("cast_in_library", bool(b.cast) and not missing, f"add these characters to theatre/cast first (.claude/skills/stage/characters.md): {missing}")
    ids = [c.id for c in b.cast]
    g.add("cast_ids_distinct", len(ids) == len(set(ids)), f"duplicate cast ids {ids}")
    if story is not None:
        need = {c.id for c in story.characters} | {who for x in story.scenes for who in x.feel}
        uncast = sorted(need - set(ids))
        g.add("story_cast", not uncast, f"the story's characters missing from the cast: {uncast}")
        named = {c.id for c in story.characters}
        unnamed = [c.id for c in b.cast if c.id in named and not c.names]
        g.add("cast_named", not unnamed, f"say how the narration names each of the story's characters (names): {unnamed}")
    sets = L.sets(root)
    bad = [f"{p.id}: {p.set}" for p in b.places if p.set != "film" and p.set not in sets]
    g.add("places_in_library", bool(b.places) and not bad, f"no such set in theatre/sets (add it, or draw the place in film.mjs as set: film): {bad}")
    m = b.music
    keep = config(root)["sound"]["keep"]["instruments"]
    unknown = [x for x in m.ensemble if x not in keep]
    g.add("ensemble_playable", bool(m.ensemble) and not unknown, f"choose from the instruments the channel keeps, {keep}: not {unknown}")
    g.add("lead_in_ensemble", m.lead in m.ensemble, f"the lead {m.lead!r} must be in the ensemble")
    g.add("mode_known", m.mode in SCALES and m.tonic in NOTES, f"mode {m.mode!r} (one of {sorted(SCALES)}), tonic {m.tonic!r} (one of {NOTES})")
    g.add("sound_world", any(x.strip() for x in b.sound_world), "describe the sound world")
    return g


# ---------------------------------------------------------------- music director / editor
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


def gate_timeline(tl: Timeline, duration: float, *, words: dict | None = None, root: Path | None = None) -> GateResult:
    g = GateResult("timeline")
    outside = [k for k, v in tl.cues.items() if not 0 <= v <= duration] + [f"event@{e.t}" for e in tl.events if not 0 <= e.t <= duration]
    outside += [f"pause@{p.start}" for p in tl.pauses if p.end > duration or p.start < 0]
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
    places = config(root or ROOT)["sound"]["keep"]["places"]
    unknown = sorted({s.environment for s in tl.sections if s.environment} - set(places))
    g.add("places_are_kept", not unknown, f"a section's environment is one of {places}, or empty for the bed alone: {unknown}")
    ids = [e.id or f"{e.type}-{i}" for i, e in enumerate(tl.events)]
    g.add("distinct_cues", len(ids) == len(set(ids)) and all(e.gain > 0 for e in tl.events), "duplicate cue ID or zero gain")
    return g
