"""Pre-production gates: the documents each studio role hands to the next, checked before
anything is drawn or scored. One gate per role, in the order they work."""

from __future__ import annotations

import math
import unicodedata
from itertools import pairwise
from pathlib import Path

import numpy as np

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
    if b.wordless:
        g.add("wordless_has_no_voice", not b.voice, "a wordless film has no narration: set voice: false")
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
    # a film being made again keeps its story: the live production is the remake that replaces it
    mine = live is None or live.slug == b.slug or live.replaces == b.slug
    free = mine and s.status not in ("rejected", "blocked")
    g.add("story_free", free, f"{s.id} is {live.status + ' as ' + live.slug if live and not mine else s.status}")
    v = check(Candidate.from_story(s), led, own_slug=b.slug)
    g.add("story_not_made_before", v.verdict == "distinct", f"{v.verdict}: {_matches(v)}; {fix}")


def _matches(v) -> str:
    return ", ".join(f"{m.other} ({m.verdict}, {'; '.join(m.reasons)[:90]})" for m in v.matches if m.verdict != "distinct")[:400] or "-"


# ---------------------------------------------------------------- 1 story writer
def gate_story(s: Story, duration: float) -> GateResult:
    g = GateResult("story")
    names = [x.name for x in s.structures]
    g.add("three_structures_considered", len(s.structures) >= 3, f"{len(s.structures)} given")
    g.add("chosen_is_one_of_them", s.chosen in names, f"{s.chosen!r} not in {names}")
    hook_t = float(s.hook.get("t", 99))
    g.add("hook_by_3s", hook_t <= 3.0 and bool(s.hook.get("what")), f"hook at {hook_t}s")
    g.add("turn_in_middle", 0.35 * duration <= s.turn_at <= 0.85 * duration, f"turn at {s.turn_at}s of {duration}s")
    g.add("ending_echoes_opening", len(s.ending_echo.strip()) > 10, "say how the ending echoes the opening")
    beats = sorted(s.beats, key=lambda b: b.t)
    gaps = [round(b.t - a.end, 2) for a, b in pairwise(beats) if abs(b.t - a.end) > 0.05]
    cover = bool(beats) and abs(beats[0].t) <= 0.05 and abs(beats[-1].end - duration) <= 0.25
    g.add("beats_cover_film", cover and not gaps, f"gaps/overlaps {gaps}; first {beats[0].t if beats else '-'}, last end {beats[-1].end if beats else '-'}")
    lo, hi = max(3, int(duration / 9)), max(4, int(math.ceil(duration / 2.5)))
    g.add("beat_count_fits_length", lo <= len(beats) <= hi, f"{len(beats)} beats, want {lo}..{hi}")
    inten = np.array([b.intensity for b in beats]) if beats else np.zeros(1)
    g.add("emotional_curve_varies", float(inten.std()) >= 0.15, f"intensity std {inten.std():.2f} (flat films fail)")
    peak = beats[int(inten.argmax())] if beats else None
    g.add("peak_after_turn", peak is not None and peak.end >= s.turn_at and inten.max() >= 0.8, "the strongest beat should come at or after the turn")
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
    g.add("native_move_named", len(b.native_move.strip()) > 5, "name the climax's native move")
    g.add("camera_grammar", len(b.camera_grammar) >= 4, f"{len(b.camera_grammar)} moves listed, want 4+")
    m = b.identity.music
    unknown = [x for x in m.ensemble if x not in NAMES]
    g.add("ensemble_playable", bool(m.ensemble) and not unknown, f"instruments must come from {sorted(NAMES)}; unknown {unknown}")
    g.add("ensemble_size", len(m.ensemble) >= 3, f"{len(m.ensemble)} instruments, want 3+")
    g.add("mode_known", m.mode in SCALES and m.tonic in NOTES, f"mode {m.mode!r} (one of {sorted(SCALES)}), tonic {m.tonic!r} (one of {NOTES})")
    g.add("sound_world", len(b.identity.sound_world) >= 3, "name 3+ places or materials the effects come from")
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
# Editing grammar. The film should feel like one journey, not a slideshow: the camera
# travels inside long takes and a cut happens only when it earns its place.
MAX_CUTS_PER_MIN = 4.0  # a 56 s short gets at most 3 cuts
MIN_TAKE = 3.0  # nothing shorter than 3 s: shorter reads as choppy
CLOSE = {"mcu", "cu", "ecu", "insert"}


def camera_runs(shots: list) -> list[list]:
    """The takes in runs that share one camera path: a new run starts at every break."""
    runs: list[list] = []
    for i, s in enumerate(shots):
        if i == 0 or s.transition != "through":
            runs.append([])
        runs[-1].append(s)
    return runs


def gate_shots(sl: ShotList, duration: float, bible: Bible | None = None) -> GateResult:
    g = GateResult("shots")
    shots = sorted(sl.shots, key=lambda s: s.start)
    gaps = [s.id for a, s in pairwise(shots) if abs(s.start - a.end) > 0.02]
    g.add("shots_cover_film", shots and abs(shots[0].start) < 0.02 and abs(shots[-1].end - duration) < 0.1 and not gaps, f"gaps before {gaps}")
    # a join marked `through` is no break: the camera carries on (engine/kit/takes.js). A `cover`
    # jump is hidden while something fills the frame, so the viewer does not see a cut there.
    breaks = [s for s in shots[1:] if s.transition != "through"]
    cuts = sum(1 for s in breaks if s.transition != "cover")
    budget = int(MAX_CUTS_PER_MIN * duration / 60.0)
    g.add("cut_budget", cuts <= budget, f"{cuts} cuts in {duration:.0f} s, at most {budget}: move the camera inside a take instead")
    runs = camera_runs(shots)
    shorts = [r[0].id for r in runs if r[-1].end - r[0].start < MIN_TAKE]
    g.add("take_lengths", not shorts, f"shorter than {MIN_TAKE} s: {shorts}")
    unexplained = [s.id for s in breaks if len(s.cut_reason.strip()) < 8]
    g.add("every_cut_has_reason", not unexplained, f"say why the camera's path breaks here (cut_reason): {unexplained}")
    unnamed = [s.id for s in shots if s.transition == "cover" and not s.cover_by.strip()]
    g.add("covers_name_their_cover", not unnamed, f"a cover join names the thing that fills the frame (cover_by): {unnamed}")
    bad_paths = []
    for s in shots:
        ts = [k.t for k in s.path]
        if s.path and (ts != sorted(ts) or ts[0] < s.start - 0.01 or ts[-1] > s.end + 0.01):
            bad_paths.append(s.id)
    g.add("camera_paths_inside_takes", not bad_paths, f"path keys out of order or outside the take: {bad_paths}")
    framings = {s.framing for s in shots} | {k.framing for s in shots for k in s.path}
    g.add("framing_range", len(framings) >= 3, f"{sorted(framings)}: the camera should travel through 3+ framings")
    g.add("has_close_shot", bool(framings & CLOSE), "no close framing anywhere")
    g.add("key_shots", sum(s.key for s in shots) >= 1, "mark at least one key take (checked for subject size and contrast)")
    g.add("every_shot_has_reason", all(len(s.why.strip()) > 8 for s in shots), "every take needs a why")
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


def gate_timeline(tl: Timeline, duration: float, shots: ShotList | None = None, wordless: bool = False) -> GateResult:
    g = GateResult("timeline")
    if wordless:
        g.add("no_words_on_screen", not tl.texts, f"a wordless film shows no text: {[t.id for t in tl.texts]}")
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
    short = [f"{t.id} {t.t1 - t.t0:.1f}s<{read_time_needed(t):.1f}s" for t in tl.texts if t.read and (t.t1 - t.t0) < read_time_needed(t) - 1e-6]
    g.add("text_reading_time", not short, f"too short to read: {short}")
    paces = {s.pace for s in tl.sections}
    g.add("pace_varies", ({"still", "slow"} & paces) and "fast" in paces, f"paces {sorted(paces)}: need a slow breath and a fast stretch")
    g.add("sections_change_instruments", len({tuple(sorted(s.instruments)) for s in tl.sections}) >= 3, "3+ sections with different instrumentation")
    g.add("two_silences", len(tl.silences) >= 2 and all(0.3 <= b - a <= 3.0 for a, b in tl.silences), f"{tl.silences}: need 2+ silences of 0.3..3 s")
    g.add("two_sound_bridges", len(tl.bridges) >= 2, f"{len(tl.bridges)} J/L cuts, need 2+")
    if shots:
        cuts = [s.start for s in shots.shots if s.start > 0]
        bad = [b.t for b in tl.bridges if min((abs(b.t - c) for c in cuts), default=9) > 0.1]
        g.add("bridges_sit_on_cuts", not bad, f"bridges not on a cut: {bad}")
    g.add("key_actions_listed", len(tl.key_actions) >= 2, "list 2+ key actions for 0.2 s review strips")
    return g
