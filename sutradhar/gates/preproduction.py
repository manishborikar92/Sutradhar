"""Pre-production gates: the documents each studio role hands to the next, checked before
anything is drawn or scored. One gate per role, in the order they work."""

from __future__ import annotations

import math
import unicodedata
from itertools import pairwise
from pathlib import Path

from ..documents import Bible, Brief, ShotList, Story, Timeline
from .common import FRAME, GateResult
from .engine_data import emotion_faces, transitions


def _norm(s: str) -> str:
    return " ".join(str(s).lower().replace("-", " ").replace("_", " ").split())


def gate_brief(b: Brief, registry: list[dict], ledger=None) -> GateResult:
    """The topic is set and not made before. With a ledger, the brief's story_id must be a
    catalog story that is free (or this episode's own) and not a duplicate of a made film; a
    brief without a story_id has its topic checked as free text instead."""
    g = GateResult("brief")
    g.add("topic_set", bool(b.topic.strip()), "topic is empty")
    g.add("fps_allowed", b.fps in (24, 25, 30, 60), f"fps {b.fps}")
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
        g.add("story_not_made_before", v.verdict == "distinct", f"topic looks like {_matches(v)}; set story_id from ledger/catalog.yaml")
        return
    s = led.stories.get(b.story_id)
    g.add("story_in_catalog", s is not None, f"{b.story_id!r} is not in ledger/catalog.yaml")
    if s is None:
        return
    live = led.live_video_for(s.id)
    free = (live is None or live.slug == b.slug) and s.status not in ("rejected", "blocked")
    g.add("story_free", free, f"{s.id} is {live.status + ' as ' + live.slug if live and live.slug != b.slug else s.status}")
    v = check(Candidate.from_story(s), led, own_slug=b.slug)
    g.add("story_not_made_before", v.verdict == "distinct", f"{v.verdict}: {_matches(v)}; {fix}")


def _matches(v) -> str:
    return ", ".join(f"{m.other} ({m.verdict}, {'; '.join(m.reasons)[:90]})" for m in v.matches if m.verdict != "distinct")[:400] or "-"


# ---------------------------------------------------------------- 1 story writer
def gate_story(s: Story, duration: float) -> GateResult:
    g = GateResult("story")
    names = [x.name for x in s.structures]
    g.add("chosen_is_one_of_them", bool(s.chosen.strip()) and s.chosen in names, f"{s.chosen!r} not in {names}")
    hook_t = s.hook.get("t")
    hook_ok = isinstance(hook_t, (int, float)) and 0 <= hook_t < duration and str(s.hook.get("what") or "").strip()
    g.add("hook_in_film", hook_ok, f"describe the opening interest and place it in the film (got {hook_t})")
    g.add("turn_in_film", 0 <= s.turn_at <= duration, f"turn at {s.turn_at}s of {duration}s")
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
    # acting is planned with the story: every beat says what its characters feel, by name
    if s.characters:
        ids, names = {c.id for c in s.characters}, set(emotion_faces())
        bare = [b.beat for b in beats if not b.feel]
        bad = [
            f"{b.beat}: {who}={v}"
            for b in beats
            for who, v in b.feel.items()
            if who not in ids or any(n not in names for n in ([v] if isinstance(v, str) else v))
        ]
        g.add(
            "beats_declare_feelings", not bare and not bad, f"beats without feel {bare[:4]}; unknown character or emotion {bad[:4]} (emotions: {sorted(names)})"
        )
    return g


# ---------------------------------------------------------------- 2 creative director
def gate_bible(b: Bible, registry: list[dict], slug: str, looks_dir: Path, shots: ShotList | None = None) -> GateResult:
    from ..audio.instruments import NAMES
    from ..audio.theory import NOTES, SCALES
    from ..identity import RECENT, declared_clashes, rivals

    g = GateResult("bible")
    g.add("look_exists", (looks_dir / b.look / "kit.js").exists(), f"engine/looks/{b.look}/kit.js not found")
    limited = bool(b.references) and all(r.learn.strip() and r.avoid.strip() for r in b.references)
    g.add("references_with_limits", limited, "each reference needs what to learn and what not to copy")
    g.add("palette_size", 3 <= len(b.palette) <= 8, f"{len(b.palette)} colours")
    cr = contrast_ratio(b.text_color, b.text_bg)
    g.add("text_contrast", cr >= 4.5, f"text on its plate {cr:.1f}:1, want 4.5:1")
    g.add("native_move_named", bool(b.native_move.strip()), "name the climax's native move")
    g.add("camera_grammar", any(x.strip() for x in b.camera_grammar), "describe how the camera directs attention")
    m = b.identity.music
    unknown = [x for x in m.ensemble if x not in NAMES]
    g.add("ensemble_playable", bool(m.ensemble) and not unknown, f"choose instruments from {sorted(NAMES)}; unknown {unknown}")
    g.add("mode_known", m.mode in SCALES and m.tonic in NOTES, f"mode {m.mode!r} (one of {sorted(SCALES)}), tonic {m.tonic!r} (one of {NOTES})")
    g.add("sound_world", any(x.strip() for x in b.identity.sound_world), "describe the sound world")
    mine = b.declared(shots.shots if shots else None)
    others = [e for e in rivals(registry, slug) if e.get("identity")]
    clashes = [f"{e['slug']}: {c}" for e in others for c in declared_clashes(mine, e["identity"])]
    g.add("identity_its_own", not clashes, "; ".join(clashes)[:600])
    recent = [e["identity"].get("look") for e in others[-RECENT:]]
    g.add("look_not_recent", b.look not in recent, f"the last {RECENT} films used {recent}: pick another look")
    return g


def _lum(hexcol: str) -> float:
    c = [int(hexcol.lstrip("#")[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def contrast_ratio(a: str, b: str) -> float:
    la, lb = sorted((_lum(a), _lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


# ---------------------------------------------------------------- 3 art director
def gate_art(art_dir: Path, bible: Bible) -> GateResult:
    g = GateResult("art")
    for f in ("color_script.png", "model_sheet.png"):
        g.add(f"{f}_exists", (art_dir / f).exists(), f"run `python -m sutradhar art` to make 03_art/{f}")
    frames = sorted(art_dir.glob("style_frame_*.png"))
    g.add("style_frames", len(frames) >= max(2, min(3, len(bible.style_frames))), f"{len(frames)} style frames")
    return g


# ---------------------------------------------------------------- 4 cinematographer
def gate_shots(sl: ShotList, duration: float, bible: Bible | None = None) -> GateResult:
    g = GateResult("shots")
    shots = sorted(sl.shots, key=lambda s: s.start)
    gaps = [s.id for a, s in pairwise(shots) if abs(s.start - a.end) > 0.02]
    g.add("shots_cover_film", shots and abs(shots[0].start) < 0.02 and abs(shots[-1].end - duration) < 0.1 and not gaps, f"gaps before {gaps}")
    invalid = [s.id for s in shots if not (s.id.strip() and 0 <= s.start < s.end <= duration)]
    g.add("valid_takes", not invalid and len({s.id for s in shots}) == len(shots), f"invalid takes {invalid} or duplicate shot IDs")
    unexplained = [s.id for s in shots[1:] if not s.cut_reason.strip()]
    g.add("every_cut_has_reason", not unexplained, f"say why each cut is needed (cut_reason): {unexplained}")
    bad_paths = []
    for s in shots:
        ts = [k.t for k in s.path]
        if s.path and (ts != sorted(ts) or ts[0] < s.start - 0.01 or ts[-1] > s.end + 0.01):
            bad_paths.append(s.id)
    g.add("camera_paths_inside_takes", not bad_paths, f"path keys out of order or outside the take: {bad_paths}")
    g.add("key_shots", sum(s.key for s in shots) >= 1, "mark at least one key take (checked for subject size and contrast)")
    g.add("every_shot_has_reason", all(s.why.strip() for s in shots), "every take needs a why")
    known = transitions(bible.look if bible else None)
    odd = [f"{s.id}: {s.transition}" for s in shots if s.transition not in known]
    g.add("transitions_known", not odd, f"not a transition of this look: {odd} (one of {sorted(known)})")
    if bible:
        g.add("signature_shot_exists", any(s.id == bible.signature_shot for s in shots), f"{bible.signature_shot!r} not in shot list")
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


def gate_timeline(tl: Timeline, duration: float, shots: ShotList | None = None, *, words: dict | None = None) -> GateResult:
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
        if tl.caption_timing != "legacy" and aligned and t.kind in ("caption", "subtitle"):
            parts = timed_phrases(t, aligned, tl.caption_timing)
            if [p[0] for p in parts] != split_phrases(t.text):
                short.append(f"{t.id} lost words in phrase timing")
            for i, (text, start, end) in enumerate(parts):
                if end - start < minimum_display(text) - 1e-6:
                    short.append(f"{t.id} phrase {i + 1} needs {minimum_display(text):.2f}s")
        elif t.read and t.t1 - t.t0 < read_time_needed(t) - 1e-6:
            short.append(f"{t.id} {t.t1 - t.t0:.1f}s<{read_time_needed(t):.1f}s")
    if tl.caption_timing != "legacy":
        cues = sorted((t for t in tl.texts if t.kind in KINDS), key=lambda x: x.t0)
        conflicts = [f"{a.id}/{b.id}" for a, b in pairwise(cues) if a.t1 > b.t0 + 1e-6]
        g.add("caption_slots", not conflicts and len({t.id for t in cues}) == len(cues), f"overlapping captions or duplicate IDs {conflicts}")
    g.add("text_reading_time", not short, f"too short to read: {short}")
    starts = [s.t for s in tl.sections]
    g.add(
        "section_times", bool(starts) and starts == sorted(set(starts)) and 0 <= starts[0] <= starts[-1] < duration, "place sections in order inside the film"
    )
    if tl.sound_version == 1:
        g.add("two_silences", len(tl.silences) >= 2 and all(0.3 <= b - a <= 3.0 for a, b in tl.silences), f"{tl.silences}: need 2+ silences of 0.3..3 s")
        g.add("two_sound_bridges", len(tl.bridges) >= 2, f"{len(tl.bridges)} J/L cuts, need 2+")
    else:
        g.add("environments_named", all(s.environment.strip() for s in tl.sections), "describe the environment in each section")
        g.add("pause_bounds", all(0 <= p.start < p.end <= duration for p in tl.pauses), "emotional pause outside film")
        g.add(
            "silence_justified",
            len(tl.silence_reasons) == len(tl.silences) and all(r.strip() for r in tl.silence_reasons) and all(0 <= a < b <= duration for a, b in tl.silences),
            "give each exceptional silence a reason and valid bounds",
        )
        ids = [e.id or f"{e.type}-{i}" for i, e in enumerate(tl.events)]
        g.add("distinct_cues", len(ids) == len(set(ids)) and all(e.gain > 0 for e in tl.events), "duplicate cue ID or zero gain")
        if shots:
            g.add(
                "every_cut_planned",
                sorted(b.t for b in tl.bridges) == sorted(s.start for s in shots.shots if s.start > 0) and all(b.sound.strip() for b in tl.bridges),
                "give each picture cut one J, L, carry or crossfade and name its sound",
            )
    if shots:
        cuts = [s.start for s in shots.shots if s.start > 0]
        bad = [b.t for b in tl.bridges if min((abs(b.t - c) for c in cuts), default=9) > 0.1]
        g.add("bridges_sit_on_cuts", not bad, f"bridges not on a cut: {bad}")
        # a flash, dip or whip hides the picture while it plays: never over a key action
        from .engine_data import base_transitions

        hide = {k: v for k, v in base_transitions().items() if k in ("flash", "dip", "whip")}
        hidden = [
            f"{a.name} under the {s.transition} into {s.id}"
            for s in shots.shots
            if s.transition in hide and s.start > 0
            for a in tl.key_actions
            if a.t0 < s.start + hide[s.transition] and a.t1 > s.start - 0.05
        ]
        g.add("key_actions_seen", not hidden, f"move the cut or the action: {hidden[:4]}")
    g.add("key_action_times", all(0 <= a.t0 < a.t1 <= duration for a in tl.key_actions), "place each key action inside the film")
    return g
