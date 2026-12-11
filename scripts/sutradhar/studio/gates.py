"""Quality gates for the Studio v2 stages. Each gate is a pure function that returns a
GateResult; nothing here renders or writes. production stages call them in order and a
failed gate stops the run with its reasons.

Thresholds live here, in one place, with the reason for each.
"""

from __future__ import annotations

import math
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
import yaml

from .production import Bible, Brief, ShotList, Story, Timeline

H = 1920
SAFE = {"top": 288, "left": 48, "right": 888, "bottom": 1700}
FRAME = 1 / 30
# how long each entering transition darkens or blends the frame (film.js ENTER)
TRANSITION_S = {"cut": 0.0, "flash": 0.3, "dip": 0.6, "dissolve": 0.7, "cloth": 0.8, "lamp": 0.9}


@dataclass
class GateResult:
    stage: str
    checks: dict[str, tuple[bool, str]] = field(default_factory=dict)

    def add(self, name: str, ok: bool, detail: str = "") -> None:
        self.checks[name] = (bool(ok), detail)

    @property
    def passed(self) -> bool:
        return all(ok for ok, _ in self.checks.values())

    def failures(self) -> list[str]:
        return [f"{k}: {d}" for k, (ok, d) in self.checks.items() if not ok]

    def as_dict(self) -> dict:
        return {"stage": self.stage, "passed": self.passed, "checks": {k: {"ok": ok, "detail": d} for k, (ok, d) in self.checks.items()}}


# ---------------------------------------------------------------- registry
def load_registry(root: Path) -> list[dict]:
    p = root / "episodes" / "_registry.yaml"
    if not p.exists():
        return []
    return (yaml.safe_load(p.read_text(encoding="utf-8")) or {}).get("episodes", [])


def _norm(s: str) -> str:
    return " ".join(str(s).lower().replace("-", " ").replace("_", " ").split())


# ---------------------------------------------------------------- 0 producer
def gate_brief(b: Brief, registry: list[dict]) -> GateResult:
    g = GateResult("brief")
    g.add("topic_set", bool(b.topic.strip()), "topic is empty")
    g.add("fps_allowed", b.fps in (24, 25, 30, 60), f"fps {b.fps}")
    made = [e for e in registry if _norm(e.get("topic", "")) == _norm(b.topic) and e.get("slug") != b.slug]
    g.add("topic_not_made_before", not made, f"already made as {[e['slug'] for e in made]}")
    return g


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
    gaps = [round(b.t - a.end, 2) for a, b in zip(beats, beats[1:]) if abs(b.t - a.end) > 0.05]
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
        bad = [f"{b.beat}: {who}={v}" for b in beats for who, v in b.feel.items()
               if who not in ids or any(n not in names for n in ([v] if isinstance(v, str) else v))]
        g.add("beats_declare_feelings", not bare and not bad,
              f"beats without feel {bare[:4]}; unknown character or emotion {bad[:4]} (emotions: {sorted(names)})")
    return g


# ---------------------------------------------------------------- 2 creative director
def distinctness(d: dict, registry: list[dict], slug: str) -> list[tuple[str, int]]:
    keys = ("look", "structure", "opening", "signature", "score_shape", "ending")
    out = []
    for e in registry:
        if e.get("slug") == slug:
            continue
        other = e.get("distinct", {})
        out.append((e.get("slug", "?"), sum(_norm(d.get(k, "")) != _norm(other.get(k, "")) for k in keys)))
    return out


def gate_bible(b: Bible, registry: list[dict], slug: str, looks_dir: Path) -> GateResult:
    g = GateResult("bible")
    g.add("look_exists", (looks_dir / b.look / "look.js").exists(), f"templates/studio/looks/{b.look}/look.js not found")
    g.add("references_with_limits", bool(b.references) and all(r.learn.strip() and r.avoid.strip() for r in b.references), "each reference needs what to learn and what not to copy")
    g.add("palette_size", 3 <= len(b.palette) <= 8, f"{len(b.palette)} colours")
    cr = contrast_ratio(b.text_color, b.text_bg)
    g.add("text_contrast", cr >= 4.5, f"text on its plate {cr:.1f}:1, want 4.5:1")
    g.add("native_move_named", len(b.native_move.strip()) > 5, "name the climax's native move")
    g.add("camera_grammar", len(b.camera_grammar) >= 4, f"{len(b.camera_grammar)} moves listed, want 4+")
    g.add("sound_palette", len(b.sound_palette) >= 3, "list the look's instruments and materials")
    diffs = distinctness(b.distinct.model_dump(), registry, slug)
    close = [(s, n) for s, n in diffs if n < 4]
    g.add("distinct_from_earlier_episodes", not close, f"only {close} of 6 traits differ (need 4)")
    return g


def _lum(hexcol: str) -> float:
    c = [int(hexcol.lstrip("#")[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def contrast_ratio(a: str, b: str) -> float:
    la, lb = sorted((_lum(a), _lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


# ---------------------------------------------------------------- 3 art director
def gate_art(art_dir: Path, bible: Bible) -> GateResult:
    g = GateResult("art")
    for f in ("color_script.png", "model_sheet.png"):
        g.add(f"{f}_exists", (art_dir / f).exists(), f"run `studio.py art` to make 03_art/{f}")
    frames = sorted(art_dir.glob("style_frame_*.png"))
    g.add("style_frames", len(frames) >= max(2, min(3, len(bible.style_frames))), f"{len(frames)} style frames")
    return g


# ---------------------------------------------------------------- 4 cinematographer
# Editing grammar. The film should feel like one journey, not a slideshow: the camera
# travels inside long takes and a cut happens only when it earns its place.
MAX_CUTS_PER_MIN = 4.0   # a 56 s short gets at most 3 cuts
MIN_TAKE = 3.0           # nothing shorter than 3 s: shorter reads as choppy
CLOSE = {"mcu", "cu", "ecu", "insert"}


def gate_shots(sl: ShotList, duration: float, bible: Bible | None = None) -> GateResult:
    g = GateResult("shots")
    shots = sorted(sl.shots, key=lambda s: s.start)
    gaps = [s.id for a, s in zip(shots, shots[1:]) if abs(s.start - a.end) > 0.02]
    g.add("shots_cover_film", shots and abs(shots[0].start) < 0.02 and abs(shots[-1].end - duration) < 0.1 and not gaps, f"gaps before {gaps}")
    cuts = len(shots) - 1
    budget = int(MAX_CUTS_PER_MIN * duration / 60.0)
    g.add("cut_budget", cuts <= budget, f"{cuts} cuts in {duration:.0f} s, at most {budget}: move the camera inside a take instead")
    shorts = [s.id for s in shots if s.end - s.start < MIN_TAKE]
    g.add("take_lengths", not shorts, f"shorter than {MIN_TAKE} s: {shorts}")
    unexplained = [s.id for s in shots[1:] if len(s.cut_reason.strip()) < 8]
    g.add("every_cut_has_reason", not unexplained, f"say why each cut is needed (cut_reason): {unexplained}")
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


def gate_timeline(tl: Timeline, duration: float, shots: ShotList | None = None) -> GateResult:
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


# ---------------------------------------------------------------- sound (from the rendered pre-mix)
HUSH_RING_S = 0.45  # the last sound and the room's reverb may die away over this much of a hush


def measure_silences(x: np.ndarray, sr: int, declared: list[tuple[float, float]], floor_db: float = -38.0) -> list[dict]:
    """RMS of each declared silence relative to the film's loud parts (95th percentile),
    measured over its held part: the first HUSH_RING_S (at most 40% of it) is where the sound
    that came before rings out, as a struck sound does in a real room."""
    mono = x.mean(axis=1) if x.ndim == 2 else x
    win = int(sr * 0.05)
    n = len(mono) // win
    rms = np.sqrt((mono[: n * win].reshape(n, win) ** 2).mean(axis=1) + 1e-12)
    ref = np.percentile(rms, 95)
    out = []
    for a, b in declared:
        a0 = a + min(HUSH_RING_S, 0.4 * (b - a))
        seg = rms[int(a0 / 0.05) + 1: max(int(a0 / 0.05) + 2, int(b / 0.05) - 1)]
        lvl = 20 * math.log10(float(seg.mean()) / ref + 1e-12) if len(seg) else 0.0
        out.append({"span": [a, b], "rel_db": round(lvl, 1), "ok": lvl <= floor_db + 1e-9})
    return out


def window_db(x: np.ndarray, sr: int, win_s: float = 0.05) -> tuple[np.ndarray, float]:
    """Level of each `win_s` window in dB relative to the loud parts (95th percentile)."""
    mono = x.mean(axis=1) if x.ndim == 2 else x
    win = max(1, int(sr * win_s))
    n = len(mono) // win
    rms = np.sqrt((mono[: n * win].reshape(n, win) ** 2).mean(axis=1) + 1e-12)
    ref = float(np.percentile(rms, 95)) or 1e-9
    return 20 * np.log10(rms / ref + 1e-12), win_s


DEAD_AIR_DB = -62.0      # below this (relative to the loud parts) the film has dropped out
CUT_DROP_DB = 30.0       # a fall this deep inside CUT_WINDOW_S is a switch, not a decay
CUT_WINDOW_S = 0.1
BED_GAP_DB = -30.0       # the music stem this far under its own usual level counts as gone
BED_GAP_S = 1.5          # ...and may stay gone this long outside a declared silence


def dead_air(x: np.ndarray, sr: int, fade_in: float = 0.3, fade_out: float = 1.8) -> list[str]:
    """Spans where the mix drops to (near) digital silence between the fades. A film is never
    truly silent: even a hush keeps room tone."""
    lv, w = window_db(x, sr)
    i0, i1 = int(fade_in / w) + 1, len(lv) - int(fade_out / w) - 1
    out, i = [], i0
    while i < i1:
        if lv[i] < DEAD_AIR_DB:
            j = i
            while j + 1 < i1 and lv[j + 1] < DEAD_AIR_DB:
                j += 1
            out.append(f"{i * w:.2f}-{(j + 1) * w:.2f}s at {lv[i:j + 1].min():.0f} dB")
            i = j + 1
        else:
            i += 1
    return out


def abrupt_cuts(x: np.ndarray, sr: int, fade_out: float = 1.8) -> list[str]:
    """Places where the sound is switched off: the level falls more than CUT_DROP_DB within
    CUT_WINDOW_S. A struck sound or a reverb tail decays slower than that; a hard mute does
    not. Uses 10 ms windows."""
    lv, w = window_db(x, sr, 0.01)
    k = int(round(CUT_WINDOW_S / w))
    end = len(lv) - int(fade_out / w)
    out, last = [], -1.0
    for i in range(0, max(0, end - k)):
        drop = lv[i] - lv[i + 1: i + k + 1].min()
        if lv[i] > -40 and drop > CUT_DROP_DB and i * w - last > 0.5:
            out.append(f"{i * w:.2f}s falls {drop:.0f} dB in {CUT_WINDOW_S}s")
            last = i * w
    return out


def music_gaps(music: np.ndarray, sr: int, silences: list[tuple[float, float]], fade_in: float = 0.3, fade_out: float = 1.8) -> list[str]:
    """Stretches where the music bed drops out (BED_GAP_DB under its median level) for longer
    than BED_GAP_S, not counting the part inside a declared silence (a hush). Music that
    vanishes for no reason reads as a broken mix."""
    lv, w = window_db(music, sr, 0.25)
    med = float(np.median(lv[lv > -120])) if (lv > -120).any() else 0.0
    gone = lv < med + BED_GAP_DB
    i0, i1 = int(fade_in / w) + 1, len(lv) - int(fade_out / w) - 1
    out, i = [], i0
    while i < i1:
        if gone[i]:
            j = i
            while j + 1 < i1 and gone[j + 1]:
                j += 1
            a, b = i * w, (j + 1) * w
            hushed = sum(max(0.0, min(b, z + 0.5) - max(a, s0 - 0.75)) for s0, z in silences)
            if (b - a) - hushed > BED_GAP_S:
                out.append(f"{a:.2f}-{b:.2f}s")
            i = j + 1
        else:
            i += 1
    return out


def band_balance(x: np.ndarray, sr: int) -> float:
    """Energy of 20-120 Hz minus energy of 120-8000 Hz, in dB (synth scores run bass-heavy)."""
    mono = x.mean(axis=1) if x.ndim == 2 else x
    spec = np.abs(np.fft.rfft(mono * np.hanning(len(mono)))) ** 2
    f = np.fft.rfftfreq(len(mono), 1 / sr)
    low = spec[(f >= 20) & (f < 120)].sum()
    rest = spec[(f >= 120) & (f < 8000)].sum()
    return 10 * math.log10(low / max(rest, 1e-20) + 1e-20)


def gate_sound(tl: Timeline, score_report: dict, premix: np.ndarray, sr: int, music: np.ndarray | None = None) -> GateResult:
    g = GateResult("sound")
    placed = [float(e["t"]) for e in score_report.get("events", []) if str(e.get("what", e.get("label", ""))).startswith("foley:")]
    # a foley hit is placed a few ms early so its transient lands on the frame; allow 15 ms
    missing = [f"{e.type}@{e.t}" for e in tl.events if not any(abs(p - e.t) <= 0.015 for p in placed)]
    g.add("every_event_has_a_sound", not missing, f"no foley for {missing[:6]}")
    sil = measure_silences(premix, sr, tl.silences)
    g.add("silences_are_silent", all(s["ok"] for s in sil) and len(sil) >= 2, f"{sil}")
    dead = dead_air(premix, sr)
    g.add("no_dead_air", not dead, f"the mix drops to digital silence (keep room tone under a hush): {dead[:6]}")
    cuts = abrupt_cuts(premix, sr)
    g.add("no_abrupt_cuts", not cuts, f"sound switched off instead of fading or ringing out: {cuts[:6]}")
    if music is not None:
        gaps = music_gaps(music, sr, tl.silences)
        g.add("music_bed_continuous", not gaps, f"the music drops out outside a declared hush: {gaps[:6]}")
    bb = band_balance(premix, sr)
    g.add("low_end_balanced", bb <= 0.0, f"20-120 Hz is {bb:+.1f} dB against the rest, want <= 0")
    return g


# ---------------------------------------------------------------- picture probe (from the render)
def luma(img) -> np.ndarray:
    a = np.asarray(img.convert("RGB"), dtype=np.float32)
    return 0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]


def on_screen_fraction(box, w: int = 1080, h: int = H) -> float:
    """How much of a box lies inside the frame (0..1)."""
    x0, y0, x1, y1 = box
    area = max(1e-6, (x1 - x0) * (y1 - y0))
    cx = max(0.0, min(w, x1) - max(0, x0))
    cy = max(0.0, min(h, y1) - max(0, y0))
    return cx * cy / area


def _point_in_box(p, box, pad: float = 0) -> bool:
    return box[0] - pad <= p[0] <= box[2] + pad and box[1] - pad <= p[1] <= box[3] + pad


def _circle_in_box(c, r: float, box) -> bool:
    """Does a circle overlap a box?"""
    nx = min(max(c[0], box[0]), box[2])
    ny = min(max(c[1], box[1]), box[3])
    return (c[0] - nx) ** 2 + (c[1] - ny) ** 2 <= r * r


def text_cover_problems(probe: dict) -> list[str]:
    """Words must not sit on a face, or on the feet that carry the action, of a key subject."""
    out = []
    for t, data in probe.items():
        for tx in data.get("texts", []):
            for sub in data.get("subjects", []):
                if sub.get("soft") or not sub.get("key", True):
                    continue
                hit = []
                hc, hr = sub.get("headC"), sub.get("headR", 0)
                if hc and _circle_in_box(hc, hr * 0.6, tx["box"]):
                    hit.append("face")
                for foot in ("footF", "footB"):
                    pt = (data.get("joints") or {}).get(f"{sub['id']}.{foot}")
                    if pt and _point_in_box(pt, tx["box"], pad=8):
                        hit.append("feet")
                        break
                if hit:
                    out.append(f"{tx['id']} over {sub['id']} {'+'.join(hit)}@{t}s")
    return out


def sky_problems(probe: dict) -> list[str]:
    """A sun or moon is far away: it belongs in clear sky. Behind a figure it shows through
    the translucent hide and reads as sitting on the body. Its circle must stay off every
    key character's box (soft shadows excepted), and no title or caption may touch it."""
    out = []
    for t, data in probe.items():
        for body in data.get("sky", []):
            (sx, sy), r = body["c"], body["r"]
            for sub in data.get("subjects", []):
                if sub.get("soft") or not sub.get("key", True):
                    continue
                x0, y0, x1, y1 = sub["box"]
                dx, dy = sx - min(max(sx, x0), x1), sy - min(max(sy, y0), y1)
                if math.hypot(dx, dy) < r * 0.8:
                    out.append(f"{body['id']} behind {sub['id']}@{t}s")
            for tx in data.get("texts", []):  # a title or caption may not cut into it either
                x0, y0, x1, y1 = tx["box"]
                dx, dy = sx - min(max(sx, x0), x1), sy - min(max(sy, y0), y1)
                if math.hypot(dx, dy) < r:
                    out.append(f"{body['id']} under {tx['id']}@{t}s")
    return out


SKY_SPEED = 600.0          # px per second a sun or moon may cross the screen: faster reads as a jump
SKY_SHOWN = 0.06           # share of the disc a body may gain or lose per frame (1/30 s) as it rises or sets


def sky_motion_problems(probe: dict, cuts: list[float] | None = None) -> list[str]:
    """A sun or moon comes and goes only by rising, setting or leaving the frame. It never
    fades (registered alpha under 1 while it shows), never appears or vanishes between two
    frames of one take while much of its disc is on screen, and never jumps across the sky.
    Bodies register {id, c, r, vis, alpha}: vis is the share of the disc on screen and above
    the hills, so a body that sets reaches vis 0 before it leaves the list."""
    cuts = sorted(cuts or [])
    times = sorted(probe, key=float)
    out = []
    for t in times:
        for b in probe[t].get("sky", []):
            if b.get("alpha", 1.0) < 0.98 and b.get("vis", 1.0) > 0.05:
                out.append(f"{b['id']} fades (alpha {b['alpha']})@{t}s")
    for a, b in zip(times, times[1:]):
        ta, tb = float(a), float(b)
        if tb - ta > 0.25 or any(ta < c <= tb for c in cuts):
            continue
        shown = SKY_SHOWN * max(1.0, (tb - ta) * 30)  # probes may skip frames: allow what a real rise covers
        A = {x["id"]: x for x in probe[a].get("sky", [])}
        B = {x["id"]: x for x in probe[b].get("sky", [])}
        for i in A.keys() | B.keys():
            if i in A and i in B:
                (x0, y0), (x1, y1) = A[i]["c"], B[i]["c"]
                v = math.hypot(x1 - x0, y1 - y0) / (tb - ta)
                if v > SKY_SPEED:
                    out.append(f"{i} jumps {int(v)}px/s@{b}s")
            elif i in A and A[i].get("vis", 1.0) > shown:
                out.append(f"{i} vanishes@{b}s")
            elif i in B and B[i].get("vis", 1.0) > shown:
                out.append(f"{i} pops in@{b}s")
    return out


# a key figure reads as "lifted off the cloth" (blurred, swollen, see-through) past these
SOFT_DEPTH, SOFT_ALPHA = 0.12, 0.85


def sharpness_problems(probe: dict, cuts: list[float] | None = None) -> list[str]:
    """A key figure stays sharp on the cloth while it acts. It may go soft only while it
    presses on (enters) or lifts off (leaves): a soft stretch with sharp frames of the same
    figure on both sides inside one take is a blur in the middle of the action, which reads
    as a rendering fault, not as staging. Subjects register depth (0 = pressed on the cloth)
    and alpha; ones marked key: false (shadows, ghosts) are not judged."""
    cuts = sorted(cuts or [])
    times = sorted(probe, key=float)
    take = lambda t: sum(1 for c in cuts if c <= t)
    runs: dict[tuple, list[tuple[float, bool]]] = {}
    for t in times:
        for sub in probe[t].get("subjects", []):
            if not sub.get("key", True) or on_screen_fraction(sub["box"]) < 0.35:
                continue
            soft = sub.get("depth", 0) > SOFT_DEPTH or sub.get("alpha", 1) < SOFT_ALPHA
            runs.setdefault((sub["id"], take(float(t))), []).append((float(t), soft))
    out = []
    for (sid, _), seq in runs.items():
        i = 0
        while i < len(seq):
            if not seq[i][1]:
                i += 1
                continue
            j = i
            while j + 1 < len(seq) and seq[j + 1][1]:
                j += 1
            if i > 0 and j < len(seq) - 1:  # sharp before and after: soft mid-action
                out.append(f"{sid} soft {seq[i][0]:.1f}-{seq[j][0]:.1f}s")
            i = j + 1
    return out


def subject_visibility(L: np.ndarray, box) -> dict:
    """How well a subject reads: its own detail (std) and its separation from a ring around it."""
    h, w = L.shape
    x0, y0, x1, y1 = [int(round(v)) for v in box]
    x0, x1 = max(0, x0), min(w, x1)
    y0, y1 = max(0, y0), min(h, y1)
    if x1 - x0 < 4 or y1 - y0 < 4:
        return {"std": 0.0, "sep": 0.0, "visible": False}
    inner = L[y0:y1, x0:x1]
    pad = int(0.25 * max(x1 - x0, y1 - y0))
    X0, Y0, X1, Y1 = max(0, x0 - pad), max(0, y0 - pad), min(w, x1 + pad), min(h, y1 + pad)
    outer = L[Y0:Y1, X0:X1].copy()
    mask = np.ones_like(outer, dtype=bool)
    mask[y0 - Y0: y1 - Y0, x0 - X0: x1 - X0] = False
    ring = outer[mask]
    sep = abs(float(inner.mean()) - float(ring.mean())) if ring.size else 0.0
    std = float(inner.std())
    return {"std": round(std, 1), "sep": round(sep, 1), "visible": std >= 14.0 or sep >= 12.0}


def gate_probe(probe: dict, frames: dict, shots: ShotList, tl: Timeline, camera_track: list | None = None, kinds: dict | None = None,
               story: Story | None = None) -> GateResult:
    """probe: {t: {"subjects": [...], "texts": [...], "joints": {...}, "scale": [...],
    "ground": {...}, "contacts": [...], "camera": {...}}}; frames: {t: PIL image} rendered at
    some of the same times; camera_track: [{t, x, y, zoom, rot}] every frame."""
    g = GateResult("picture")
    key_ids = {s.id for s in shots.shots if s.key}
    end = max(s.end for s in shots.shots)
    cuts = [s.start for s in shots.shots if s.start > 0]
    small, hidden, unsafe = [], [], []
    covered = text_cover_problems(probe)
    behind = sky_problems(probe)
    for t, data in probe.items():
        shot = next((s for s in shots.shots if s.start <= float(t) < s.end), None)
        L = luma(frames[t]) if t in frames else None
        cam_m = (data.get("camera") or {}).get("metres")
        for sub in data.get("subjects", []):
            x0, y0, x1, y1 = sub["box"]
            # a subject the framing leaves out on purpose is not judged; one it cuts is
            if on_screen_fraction(sub["box"]) < 0.35:
                continue
            # in a framing of a full figure or closer, the subject must fill a third of the frame
            if shot and shot.id in key_ids and sub.get("key", True) and not sub.get("soft") and cam_m is not None and cam_m <= CLOSE_ENOUGH_M and (y1 - y0) < H / 3:
                small.append(f"{sub['id']}@{t}s {int(y1 - y0)}px")
            # a subject lifted toward the lamp is a soft shadow on purpose, and the first and
            # last moments sit in the film's fade: neither is judged for contrast
            # ... nor is the moment a lamp flare, dissolve or dip carries us into a take
            entering = shot is not None and float(t) < shot.start + TRANSITION_S.get(shot.transition or "cut", 0)
            if L is not None and shot and shot.id in key_ids and not sub.get("soft") and not entering and 0.5 <= float(t) <= end - 1.2:
                v = subject_visibility(L, sub["box"])
                if not v["visible"]:
                    hidden.append(f"{sub['id']}@{t}s std {v['std']} sep {v['sep']}")
        for tx in data.get("texts", []):
            x0, y0, x1, y1 = tx["box"]
            if x0 < SAFE["left"] - 1 or x1 > 1080 - SAFE["left"] + 1 or y0 < SAFE["top"] - 1 or y1 > SAFE["bottom"] + 1:
                unsafe.append(f"{tx['id']}@{t}s")
    g.add("subject_big_enough_at_key_beats", not small, f"under a third of frame height: {small[:6]}")
    g.add("subject_visible_at_key_beats", not hidden, f"hidden or flat: {hidden[:6]}")
    g.add("text_inside_safe_zone", not unsafe, f"outside safe zone: {unsafe[:6]}")
    g.add("text_clear_of_faces_and_feet", not covered, f"words cover the action: {covered[:6]}")
    g.add("sky_clear_of_figures", not behind, f"a sun or moon sits behind a figure or under a title: {behind[:6]}")
    drift = sky_motion_problems(probe, cuts)
    g.add("sky_moves_naturally", not drift, f"a sun or moon must rise, set or leave the frame, never fade, pop or jump: {drift[:6]}")
    blur = sharpness_problems(probe, cuts)
    g.add("key_figures_sharp", not blur, f"a key figure may blur or fade only as it enters or leaves, never mid-action: {blur[:6]}")
    contacts = [(e.who, e.t) for e in tl.events if e.type in CONTACT_TYPES and e.who]
    pops = joint_pops(probe, cuts=cuts, contacts=contacts)
    g.add("no_pose_pops", not pops, f"joint jumps: {pops[:6]}")
    # real-world proportions: one ruler for characters, scenery and props
    reg = sum(1 for d in probe.values() if d.get("scale"))
    g.add("scale_registered", reg >= 0.9 * len(probe), f"{reg}/{len(probe)} frames registered sizes (90% needed; draw characters, scenery and props with the metre-sized helpers)")
    mixed, odd = scale_problems(probe, kinds or world_kinds())
    g.add("one_scale_per_frame", not mixed, f"things drawn at different scales in one frame: {mixed[:5]}")
    g.add("real_world_sizes", not odd, f"implausible sizes: {odd[:6]}")
    flo, sink = ground_problems(probe)
    g.add("feet_on_the_ground", not flo and not sink, f"floating {flo[:4]} sunk {sink[:4]}")
    hits = head_collisions(probe)
    g.add("no_character_overlap", not hits, f"heads overlapping: {hits[:5]}")
    miss = contact_problems(probe, tl)
    g.add("tools_meet_targets", not miss, f"contacts that miss: {miss[:6]}")
    # acting and costume
    bare = bare_legs(probe)
    g.add("clothes_cover_legs", not bare, f"legs showing through the garment: {bare[:5]}")
    through = cloth_overlaps(probe)
    g.add("bodies_clear_of_clothes", not through, f"{through[:5]}")
    frozen = frozen_faces(probe)
    g.add("faces_alive", not frozen, f"open eyes that never blink (pass t to drawPuppet): {frozen[:5]}")
    if story is not None and any(b.feel for b in story.beats):
        off = feeling_problems(probe, story)
        g.add("faces_match_beats", not off, "; ".join(off[:4]))
    if camera_track is not None:
        g.add("camera_track_exported", len(camera_track) > 10, "the film must pass cameraAt(t) to createFilm so the camera can be checked")
        bad = camera_problems(camera_track, cuts)
        g.add("camera_moves_smoothly", not bad, "; ".join(bad[:4]))
    return g


# ---------------------------------------------------------------- real-world checks (picture)
CLOSE_ENOUGH_M = 3.0       # camera height in metres at which a figure should fill a third of the frame
SCALE_TOL = 0.05           # px per metre may differ 5% between things in one frame (rounding, stroke)
GROUND_UP_M = 0.06         # feet more than 6 cm above the ground read as floating
GROUND_DOWN_M = 0.10       # or 10 cm below it as sunk into the floor
CONTACT_M = 0.06           # a tool must be within 6 cm of what it hits on the contact frame
CAM_SPEED = 1.0            # frame heights per second the picture may slide
CAM_ZOOM = 0.9             # natural-log zoom change per second (about x2.5 per second)
CAM_ROT = 0.35             # radians per second of roll
CAM_ACCEL = 3.0            # frame heights per second squared: faster changes read as a jolt
NOT_PHYSICAL = ("sun", "emblem")
WORLD_JS = Path(__file__).resolve().parents[3] / "templates" / "studio" / "world.js"


PUPPET_JS = WORLD_JS.with_name("puppet.js")
FACE_FIELDS = ("browUp", "browTilt", "lid", "mouth", "gaze", "gazeY", "tear")
FEEL_TOL = 0.6             # how far a face may sit from its beat's emotion (face-field distance)
FEEL_SHARE = 0.6           # share of a beat's visible faces that must play the declared emotion
BLINK_MAX_S = 6.0          # an open-eyed living face must have blinked within this many seconds


def emotion_faces(path: Path = PUPPET_JS) -> dict[str, dict[str, float]]:
    """The emotions and their faces, read from puppet.js EMOTIONS so JS and Python share one table."""
    import re

    text = path.read_text(encoding="utf-8")
    block = text[text.index("export const EMOTIONS"):]
    block = block[: block.index("\n};")]
    out = {}
    for name, face in re.findall(r"^\s*(\w+):\s*\{\s*face:\s*\{([^}]*)\}", block, re.M):
        out[name] = {k: float(v) for k, v in re.findall(r"(\w+):\s*(-?[\d.]+)", face)}
    return out


FACE_WEIGHT = {"tear": 0.5, "gaze": 0.5, "gazeY": 0.5}  # a tear of joy or a glance aside does not change the feeling


def face_distance(expr: dict, face: dict) -> float:
    return math.sqrt(sum((FACE_WEIGHT.get(f, 1.0) * (float(expr.get(f, 0)) - float(face.get(f, 0)))) ** 2 for f in FACE_FIELDS))


def _visible(sub: dict) -> bool:
    return not sub.get("soft") and on_screen_fraction(sub["box"]) >= 0.35


def feeling_problems(probe: dict, story: Story | None, settle: float = 0.6) -> list[str]:
    """Each beat's declared feelings must be on the faces: of the frames where a character is on
    screen (after the first `settle` s of the beat, while faces change), FEEL_SHARE must sit
    within FEEL_TOL of one of the emotions the beat names for them."""
    if story is None:
        return []
    faces, out = emotion_faces(), []
    for b in story.beats:
        for who, want in b.feel.items():
            names = [want] if isinstance(want, str) else list(want)
            ds = []
            for t, d in probe.items():
                if not (b.t + settle <= float(t) < b.end):
                    continue
                for sub in d.get("subjects", []):
                    if sub.get("id") == who and sub.get("expr") and _visible(sub):
                        ds.append(min(face_distance(sub["expr"], faces[n]) for n in names if n in faces))
            if ds and sum(x <= FEEL_TOL for x in ds) < FEEL_SHARE * len(ds):
                out.append(f"{who} in '{b.beat}' should feel {'/'.join(names)}: {sum(x <= FEEL_TOL for x in ds)}/{len(ds)} frames do")
    return out


def frozen_faces(probe: dict) -> list[str]:
    """A living face with its eyes open blinks: a figure that reports no recent blink is a
    painted mask (the film forgot to hand drawPuppet its time t)."""
    out = []
    for t, d in probe.items():
        for sub in d.get("subjects", []):
            bl = sub.get("blink")
            if bl is not None and sub.get("key", True) and _visible(sub) and bl > BLINK_MAX_S:
                out.append(f"{sub['id']}@{t}s")
    return out


def bare_legs(probe: dict) -> list[str]:
    out = []
    for t, d in probe.items():
        for sub in d.get("subjects", []):
            if sub.get("bare", 0) > 0 and not sub.get("soft"):
                out.append(f"{sub['id']}@{t}s {sub['bare']} points")
    return out


def cloth_overlaps(probe: dict) -> list[str]:
    """A head inside another character's garment is a body passing through cloth, unless the
    garment's owner is drawn passing behind that character (`behind`), so the head covers it."""
    out = []
    for t, d in probe.items():
        subs = [s for s in d.get("subjects", []) if _visible(s)]
        for a in subs:
            for b in subs:
                if a is b or not a.get("headC") or not b.get("cloth") or a["id"] in b.get("behind", []):
                    continue
                if _in_poly(a["headC"], b["cloth"]) and _poly_depth(a["headC"], b["cloth"]) > 0.5 * a["headR"]:
                    out.append(f"{a['id']} head in {b['id']}'s clothes @{t}s")
    return out


def _in_poly(p, poly) -> bool:
    x, y, c = p[0], p[1], False
    for i in range(len(poly)):
        (xi, yi), (xk, yk) = poly[i], poly[i - 1]
        if (yi > y) != (yk > y) and x < (xk - xi) * (y - yi) / (yk - yi) + xi:
            c = not c
    return c


def _poly_depth(p, poly) -> float:
    """Distance from p to the nearest edge of poly."""
    best = 1e9
    for i in range(len(poly)):
        a, b = poly[i - 1], poly[i]
        dx, dy = b[0] - a[0], b[1] - a[1]
        L2 = dx * dx + dy * dy or 1
        k = max(0.0, min(1.0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2))
        best = min(best, math.dist(p, (a[0] + k * dx, a[1] + k * dy)))
    return best


def world_kinds(path: Path = WORLD_JS) -> dict[str, tuple[float, float]]:
    """The size ranges in metres, read from world.js so JS and Python share one table."""
    import re

    text = path.read_text(encoding="utf-8")
    block = text[text.index("export const KINDS"):]
    block = block[: block.index("};")]
    return {k: (float(a), float(b)) for k, a, b in re.findall(r"^\s*(\w+):\s*\[([\d.e+]+),\s*([\d.e+]+)\]", block, re.M)}


def scale_problems(probe: dict, kinds: dict) -> tuple[list[str], list[str]]:
    mixed, odd = [], []
    seen = set()
    for t, d in probe.items():
        ents = d.get("scale") or []
        for e in ents:
            rng = kinds.get(e["kind"])
            key = (e["id"], e["kind"])
            if rng is None:
                if key not in seen:
                    odd.append(f"{e['id']}: unknown kind {e['kind']!r}")
            elif not rng[0] <= e["metres"] <= rng[1] and key not in seen:
                odd.append(f"{e['id']} {e['metres']:.2f} m (a {e['kind']} is {rng[0]}-{rng[1]} m)")
            seen.add(key)
        ppm = [(e["px"] / e["metres"], e["id"]) for e in ents if not e.get("soft") and e["kind"] not in NOT_PHYSICAL and e["metres"] > 0 and e["px"] > 8]
        gr = d.get("ground")
        if gr and ppm:
            ppm.append((gr["ppm"], "ground"))
        if len(ppm) >= 2:
            lo, hi = min(ppm), max(ppm)
            if hi[0] / lo[0] > 1 + SCALE_TOL:
                mixed.append(f"{t}s {hi[1]} {hi[0]:.0f} vs {lo[1]} {lo[0]:.0f} px/m")
    return mixed, odd


def _ground_y(gr: dict, x: float) -> float:
    (ax, ay), (bx, by) = gr["a"], gr["b"]
    if abs(bx - ax) < 1e-6:
        return ay
    return ay + (by - ay) * (x - ax) / (bx - ax)


def ground_problems(probe: dict) -> tuple[list[str], list[str]]:
    flo, sink = [], []
    for t, d in probe.items():
        gr = d.get("ground")
        if not gr:
            continue
        for sub in d.get("subjects", []):
            if sub.get("air") or sub.get("soft") or sub.get("low") is None:
                continue
            x = (sub["box"][0] + sub["box"][2]) / 2
            gap = (_ground_y(gr, x) - sub["low"]) / gr["ppm"]
            if gap > GROUND_UP_M:
                flo.append(f"{sub['id']}@{t}s {gap * 100:.0f} cm up")
            elif gap < -GROUND_DOWN_M:
                sink.append(f"{sub['id']}@{t}s {-gap * 100:.0f} cm down")
    return flo, sink


def head_collisions(probe: dict) -> list[str]:
    out = []
    for t, d in probe.items():
        subs = [s for s in d.get("subjects", []) if s.get("headC") and not s.get("soft")]
        for i, a in enumerate(subs):
            for b in subs[i + 1:]:
                if math.dist(a["headC"], b["headC"]) < 0.85 * (a["headR"] + b["headR"]):
                    out.append(f"{a['id']}/{b['id']}@{t}s")
    return out


def contact_problems(probe: dict, tl: Timeline) -> list[str]:
    """Every event with a target (an axe into a trunk) must have the tool on the target
    at the event frame. The probe renders the exact event times (stages.picture_gate)."""
    out = []
    for e in tl.events:
        if not (e.target and e.who):
            continue
        key = next((k for k in probe if abs(float(k) - e.t) < 1e-3), None)
        if key is None:
            out.append(f"{e.type}@{e.t}: frame not probed")
            continue
        cs = [c for c in probe[key].get("contacts", []) if c["id"] in (e.who, f"{e.who}.{e.target}")]
        if not cs:
            out.append(f"{e.type}@{e.t}: {e.who} registered no contact with {e.target}")
            continue
        gap = min(math.dist(c["tool"], c["target"]) / c["ppm"] for c in cs)
        if gap > CONTACT_M:
            out.append(f"{e.type}@{e.t}: {e.who}'s tool {gap * 100:.0f} cm from the {e.target}")
    return out


def camera_problems(track: list, cuts) -> list[str]:
    """Speed, zoom rate, roll rate and acceleration of the camera, frame to frame, inside
    takes (a cut is meant to jump). Speeds are in frame heights per second on screen."""
    worst = {"speed": (0.0, 0.0), "zoom": (0.0, 0.0), "roll": (0.0, 0.0), "accel": (0.0, 0.0)}
    pv = None
    for a, b in zip(track, track[1:]):
        dt = b["t"] - a["t"]
        if dt <= 0 or any(a["t"] < c <= b["t"] for c in cuts):
            pv = None
            continue
        z = (a["zoom"] + b["zoom"]) / 2
        v = ((b["x"] - a["x"]) * z / H / dt, (b["y"] - a["y"]) * z / H / dt)
        sp = math.hypot(*v)
        zr = abs(math.log(b["zoom"] / a["zoom"])) / dt
        rr = abs(b["rot"] - a["rot"]) / dt
        for k, val in (("speed", sp), ("zoom", zr), ("roll", rr)):
            if val > worst[k][0]:
                worst[k] = (val, b["t"])
        if pv is not None:
            ac = math.hypot(v[0] - pv[0], v[1] - pv[1]) / dt
            if ac > worst["accel"][0]:
                worst["accel"] = (ac, b["t"])
        pv = v
    lim = {"speed": CAM_SPEED, "zoom": CAM_ZOOM, "roll": CAM_ROT, "accel": CAM_ACCEL}
    unit = {"speed": "frame/s", "zoom": "ln/s", "roll": "rad/s", "accel": "frame/s2"}
    return [f"{k} {v:.2f} {unit[k]} at {t:.2f}s (max {lim[k]})" for k, (v, t) in worst.items() if v > lim[k]]


CONTACT_TYPES = ("chop", "stamp", "impact", "clack")


def joint_pops(probe: dict, jump: float = 60.0, cuts=(), contacts=()) -> list[str]:
    """A joint that moves far more in one frame than in the frames either side of it.
    Frames that straddle a cut are skipped: a cut is meant to jump. So are a character's
    joints within 0.1 s of one of their contacts (an axe meeting wood, a stamp): a hit is
    meant to stop dead. And a character who flips to face the other way across those frames:
    a flip mirrors the figure on purpose, the way a puppeteer turns a hide."""
    times = sorted(float(t) for t, d in probe.items() if d.get("joints"))

    def faces(d):
        return {s["id"]: s.get("face", 1) for s in d.get("subjects", [])}

    out = []
    for a, b, c in zip(times, times[1:], times[2:]):
        if b - a > FRAME * 1.5 or c - b > FRAME * 1.5:
            continue
        if any(a < x <= c for x in cuts):
            continue
        da, db, dc = (probe[_k(probe, x)] for x in (a, b, c))
        A, B, C = da["joints"], db["joints"], dc["joints"]
        fa, fc = faces(da), faces(dc)
        for name in B:
            if name in A and name in C:
                who = name.split(".", 1)[0]
                if any(w == who and abs(b - tc) <= 0.1 for w, tc in contacts):
                    continue
                if fa.get(who, 1) != fc.get(who, 1):
                    continue
                d1 = math.dist(A[name], B[name])
                d2 = math.dist(B[name], C[name])
                if max(d1, d2) > jump and min(d1, d2) < jump * 0.25:
                    out.append(f"{name}@{b:.2f}s")
    return out


def _k(probe: dict, t: float):
    for k in probe:
        if abs(float(k) - t) < 1e-6:
            return k
    raise KeyError(t)
