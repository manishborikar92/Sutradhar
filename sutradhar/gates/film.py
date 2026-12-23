"""The picture's gates.

    gate_plan        the director's plan (build/<slug>/film/plan.json): every shot has a place the
                     bible lists, the camera never repeats a move twice running in one place, the
                     shots are paced like the reference films, and cuts carry the film
    gate_continuity  the storyboard (build/<slug>/film/storyboard/stills.json): every character the
                     story puts in a beat is on screen during that beat, and every character a
                     narration line names is on screen while it is said
    gate_render      the finished film measured the way a viewer feels it (measure()) against the
                     reference films' range (config.yaml film.reference)

measure() reads the picture at 10 fps on a 72x128 grey thumbnail and the sound at 16 kHz mono:

- motion: how much the picture changes frame to frame (median, and the share of near-still
  frames). The reference films never hold still: the camera drifts, figures breathe, dust floats.
- cuts: picture changes (cuts and quick dissolves) and the time between them.
- walls: the share of the film boxed in by a wall or drape down both sides of the frame, which the
  references never show outside their curtain call.
- breaks: places where the sound stops, is switched off or collapses, other than the very end
  (gates/sound.py breaks()).
"""

from __future__ import annotations

import re
import subprocess
from itertools import pairwise

import numpy as np

from ..config import Format, film_format
from .common import GateResult
from .sound import breaks

FPS = 10
SR = 16000


# ---------------------------------------------------------------- the plan
def gate_plan(plan: dict, cfg: dict, places: set[str] | None = None) -> GateResult:
    """plan: the director's shots; cfg: config.yaml film; places: the bible's place ids."""
    g = GateResult("plan")
    shots = plan["shots"]
    lens = [s["t1"] - s["t0"] for s in shots]
    g.add("plan_has_shots", len(shots) >= 3, f"{len(shots)} shots")
    unplaced = [round(s["t0"], 2) for s in shots if not s["place"]]
    g.add("every_shot_placed", not unplaced, f"give every plate its place (spec.place): shots at {unplaced}")
    if places is not None:
        stray = sorted({s["place"] for s in shots if s["place"]} - places)
        g.add("places_in_bible", not stray, f"plates in places the bible does not list (02_bible.yaml places): {stray}")
    repeats = [round(b["t0"], 2) for a, b in pairwise(shots) if a["move"] == b["move"] and a["place"] == b["place"]]
    g.add("camera_moves_vary", not repeats, f"the same move twice running in one place: shots at {repeats}")
    lo, hi = cfg["shot_s"]
    median = float(np.median(lens)) if lens else 0.0
    g.add("shot_pace", lo <= median <= hi, f"median shot {median:.2f} s, the references cut every {lo}-{hi} s")
    long = [round(s["t0"], 2) for s, n in zip(shots, lens, strict=True) if n > cfg["max_shot_s"]]
    g.add("no_long_holds", not long, f"shots over {cfg['max_shot_s']} s (split them on the narration's phrases): {long}")
    kinds = [s["in"]["kind"] for s in shots[1:]]
    share = sum(k != "cut" for k in kinds) / max(1, len(kinds))
    g.add(
        "cuts_lead",
        share <= cfg["max_transition_share"],
        f"{share:.0%} of the joins are transitions; cuts carry a film, at most {cfg['max_transition_share']:.0%}",
    )
    return g


# ---------------------------------------------------------------- who is on screen
def _on_screen(stills: list[dict], t0: float, t1: float, size: tuple[int, int]) -> set[str]:
    """Whose face is inside the frame: a figure drawn beyond its edge is not seen."""

    def inside(s: dict) -> bool:
        x, y = s.get("head", (0, 0))
        return 0 <= x <= size[0] and 0 <= y <= size[1]

    return {s["id"] for x in stills if t0 - 1e-6 <= x["t"] <= t1 + 1e-6 for s in x["subjects"] if inside(s)}


def _seen(member, ids: set[str]) -> bool:
    """A cast member is seen as its own id, its library entry's or that of a form it takes; an entry
    that takes an argument (nakshatra(k)) as any of its figures."""
    from ..library import cast_entry

    looks = [member.identity, *member.forms]
    if member.id in ids or any(cast_entry(x) in ids for x in looks):
        return True
    return any("(" in x and any(i.startswith(cast_entry(x)) for i in ids) for x in looks)


def gate_continuity(
    stills: list[dict], story, bible, script_lines: list[tuple[str, float, float, list[str]]], shape: Format | None = None, max_ms: int | None = None
) -> GateResult:
    """stills: the storyboard (a frame per shot and per line, with who is on screen); script_lines:
    (text, start, end, offscreen) of each narration line in film time, offscreen being the cast
    the line names on purpose without showing. A character the story or the
    narration puts in a moment must be seen in it, so the picture never shows someone else, or no
    one, while the voice speaks of them."""
    g, shape = GateResult("continuity"), shape or film_format()
    cast = {c.id: c for c in bible.cast}
    missing = []
    for b in story.beats:
        seen = _on_screen(stills, b.t, b.end, shape.size)
        missing += [f"{who} in '{b.beat}'" for who in b.feel if who in cast and not _seen(cast[who], seen)]
    g.add("story_on_screen", not missing, f"a beat's characters are not on screen during it: {missing[:6]}")
    unseen = []
    for text, t0, t1, offscreen in script_lines:
        seen = _on_screen(stills, t0 - 0.5, t1 + 1.5, shape.size)
        words = set(re.findall(r"[\w\u0900-\u0963\u0966-\u097f]+", text))
        for c in bible.cast:
            if c.id in offscreen:
                continue
            if any(n in words for n in c.names) and not _seen(c, seen):
                unseen.append(f"{c.id} named at {t0:.1f}s")
    g.add("named_on_screen", not unseen, f"the narration names someone the picture does not show: {unseen[:6]}")
    safe = shape.safe
    unsafe, covered = caption_problems(stills, safe)
    g.add("captions_in_safe_zone", not unsafe, f"a caption where YouTube draws over the picture (keep inside {safe}): {unsafe[:6]}")
    if max_ms:
        slow = sorted(((s["ms"], s["t"]) for s in stills if s.get("ms")), reverse=True)
        usual = slow[len(slow) // 2][0] if slow else 0
        worst = ", ".join(f"{t:.1f} s ({ms} ms)" for ms, t in slow[:3])
        g.add("drawn_in_time", usual <= max_ms, f"a frame takes {usual} ms to draw, at most {max_ms}: make the slowest shots simpler, at {worst}")
    g.add("captions_clear_faces", not covered, f"a caption over a face: frame the figure higher or wider at {covered[:6]}")
    return g


def caption_problems(stills: list[dict], safe: dict) -> tuple[list[str], list[str]]:
    """Captions that leave the safe area, and captions drawn over a puppet's face."""
    unsafe, covered = [], []
    for x in stills:
        for x0, y0, x1, y1 in x.get("texts") or []:
            if x0 < safe["left"] or x1 > safe["right"] or y1 > safe["bottom"] or y0 < safe["top"]:
                unsafe.append(f"{x['t']:.1f}s")
            for s in x["subjects"]:
                if not s.get("key") or "head" not in s:
                    continue
                (hx, hy), r = s["head"], s.get("r", 40)
                if x0 - r < hx < x1 + r and y0 - r * 0.6 < hy < y1 + r * 0.6:
                    covered.append(f"{s['id']} at {x['t']:.1f}s")
    return sorted(set(unsafe)), sorted(set(covered))


# ---------------------------------------------------------------- the rendered film
def _grey(path: str, fps: int, size: tuple[int, int], short_side: int) -> np.ndarray:
    """The film's frames in grey, small, in its own shape."""
    k = short_side / min(size)
    w, h = round(size[0] * k), round(size[1] * k)
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-vf", f"fps={fps},scale={w}:{h},format=gray", "-f", "rawvideo", "-"], capture_output=True, check=True
    ).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, h, w).astype(np.float32)


def frames(path: str, size: tuple[int, int]) -> np.ndarray:
    return _grey(path, FPS, size, 72)


def audio(path: str) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


def picture(a: np.ndarray) -> dict:
    d = np.abs(np.diff(a, axis=0)).mean(axis=(1, 2))
    cuts = []
    for i, x in enumerate(d):
        loc = np.median(d[max(0, i - 10) : i + 10])
        if x > 10 and x > 4 * max(loc, 0.5) and (not cuts or i - cuts[-1] > 3):
            cuts.append(i)
    ts = [(i + 1) / FPS for i in cuts]
    shots = np.diff([0.0, *ts, len(a) / FPS])
    return {
        "duration_s": round(len(a) / FPS, 1),
        "motion_median": round(float(np.median(d)), 2),
        "still_share": round(float((d < 1.0).mean()), 3),
        "cuts": len(ts),
        "shot_median_s": round(float(np.median(shots)), 2),
    }


def walls(path: str, size: tuple[int, int]) -> dict:
    """Frames (2 a second, 270 pixels on the short side) with a vertical edge running most of the frame's height in
    both the left and the right 15% of the frame: the inner edge of a drape or wall on each side."""
    a = _grey(path, 2, size, 270)
    band = int(a.shape[2] * 0.15)
    hits = 0
    for f in a:
        prof = (np.abs(np.diff(f, axis=1)) > 18).mean(0)
        hits += prof[:band].max() > 0.6 and prof[-band:].max() > 0.6
    return {"walled_share": round(hits / max(1, len(a)), 3)}


def measure(path: str, size: tuple[int, int]) -> dict:
    """What a viewer feels of the film: motion, stillness, cutting, walls, breaks in the sound."""
    return picture(frames(path, size)) | walls(path, size) | {"sound_breaks": breaks(audio(path), SR, stay_s=0.2)}


def gate_render(m: dict, ref: dict) -> GateResult:
    """m: measure() of the film; ref: config.yaml film.reference (the reference films' range)."""
    g = GateResult("render")
    lo = ref["motion_median"][0] * ref["motion_tolerance"]
    g.add("always_moving", m["motion_median"] >= lo, f"motion {m['motion_median']} under {lo:.2f} (the references move {ref['motion_median']})")
    hi = ref["still_share"][1] * ref["still_tolerance"]
    g.add("rarely_still", m["still_share"] <= hi, f"{m['still_share']:.0%} of frames near still, at most {hi:.0%}")
    g.add("frame_never_walled", m["walled_share"] <= ref["max_walled_share"], f"{m['walled_share']:.0%} of the film boxed in by walls at the sides")
    g.add("sound_never_breaks", not m["sound_breaks"], f"the sound stops, switches off or collapses: {m['sound_breaks'][:6]}")
    return g
