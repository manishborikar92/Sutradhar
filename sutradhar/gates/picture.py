"""Picture gate: checks on what the film registered in probed frames (window.__probe) and
on the rendered pixels. Subjects big enough and visible, text in the safe zone and off the
action, one real-world scale, feet on the ground, tools meeting what they hit, clothes that
cover, faces that blink and play the beat, a sky that rises and sets, a smooth camera."""

from __future__ import annotations

import math
from itertools import pairwise

import numpy as np

from ..documents import ShotList, Story, Timeline
from .common import FRAME, SAFE, GateResult, H
from .engine_data import emotion_faces, motion_step, transitions, whip_max, world_kinds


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


SKY_SPEED = 600.0  # px per second a sun or moon may cross the screen: faster reads as a jump
SKY_SHOWN = 0.06  # share of the disc a body may gain or lose per frame (1/30 s) as it rises or sets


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
    for a, b in pairwise(times):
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
    runs: dict[tuple, list[tuple[float, bool | None]]] = {}
    for t in times:
        here = set()
        for sub in probe[t].get("subjects", []):
            if not sub.get("key", True) or on_screen_fraction(sub["box"]) < 0.35:
                continue
            soft = sub.get("depth", 0) > SOFT_DEPTH or sub.get("alpha", 1) < SOFT_ALPHA
            runs.setdefault((sub["id"], take(float(t))), []).append((float(t), soft))
            here.add((sub["id"], take(float(t))))
        # a figure that has gone (out of the frame, or away through a door) and comes back in
        # the same take leaves and enters again: its fade out and fade in are not mid-action
        for key, seq in runs.items():
            if key[1] == take(float(t)) and key not in here and seq[-1][1] is not None:
                seq.append((float(t), None))
    out = []
    for (sid, _), whole in runs.items():
        for seq in _present_stretches(whole):
            out += _soft_mid_action(sid, seq)
    return out


def _present_stretches(seq: list) -> list[list[tuple[float, bool]]]:
    """Split one figure's frames in a take at the frames where it was not in the picture."""
    parts, cur = [], []
    for t, soft in seq:
        if soft is None:
            if cur:
                parts.append(cur)
            cur = []
        else:
            cur.append((t, soft))
    if cur:
        parts.append(cur)
    return parts


def _soft_mid_action(sid: str, seq: list[tuple[float, bool]]) -> list[str]:
    """Soft stretches with sharp frames on both sides, in one unbroken stretch of a figure."""
    out, i = [], 0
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
    mask[y0 - Y0 : y1 - Y0, x0 - X0 : x1 - X0] = False
    ring = outer[mask]
    sep = abs(float(inner.mean()) - float(ring.mean())) if ring.size else 0.0
    std = float(inner.std())
    return {"std": round(std, 1), "sep": round(sep, 1), "visible": std >= 14.0 or sep >= 12.0}


def gate_picture(
    probe: dict,
    frames: dict,
    shots: ShotList,
    tl: Timeline,
    camera_track: list | None = None,
    kinds: dict | None = None,
    story: Story | None = None,
    look: str | None = None,
) -> GateResult:
    """probe: {t: {"subjects": [...], "texts": [...], "joints": {...}, "scale": [...],
    "ground": {...}, "contacts": [...], "camera": {...}}}; frames: {t: PIL image} rendered at
    some of the same times; camera_track: [{t, x, y, zoom, rot}] every frame."""
    g = GateResult("picture")
    enter_s = transitions(look)  # how long each entering transition darkens or blends the frame
    key_ids = {s.id for s in shots.shots if s.key}
    end = max(s.end for s in shots.shots)
    # breaks in the camera's path: a join marked `through` is no break, the camera carries on
    cuts = [s.start for s in shots.shots if s.start > 0 and s.transition != "through"]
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
            keyed = shot and shot.id in key_ids and sub.get("key", True) and not sub.get("soft")
            if keyed and cam_m is not None and cam_m <= CLOSE_ENOUGH_M and (y1 - y0) < H / 3:
                small.append(f"{sub['id']}@{t}s {int(y1 - y0)}px")
            # a subject lifted toward the lamp is a soft shadow on purpose, and the first and
            # last moments sit in the film's fade: neither is judged for contrast
            # ... nor is the moment a lamp flare, dissolve or dip carries us into a take
            entering = shot is not None and float(t) < shot.start + enter_s.get(shot.transition or "cut", 0)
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
    pops = joint_pops(probe, cuts=cuts, contacts=contacts, step=motion_step(look))
    g.add("no_pose_pops", not pops, f"joint jumps: {pops[:6]}")
    # real-world proportions: one ruler for characters, scenery and props
    reg = sum(1 for d in probe.values() if d.get("scale"))
    g.add(
        "scale_registered",
        reg >= 0.9 * len(probe),
        f"{reg}/{len(probe)} frames registered sizes (90% needed; draw characters, scenery and props with the metre-sized helpers)",
    )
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
        lapses = [s.start for s in shots.shots if s.transition == "lapse"]
        if lapses:
            moved = lapse_problems(camera_track, lapses)
            g.add("lapses_hold_the_frame", not moved, "; ".join(moved[:4]))
    return g


# ---------------------------------------------------------------- real-world checks (picture)
CLOSE_ENOUGH_M = 3.0  # camera height in metres at which a figure should fill a third of the frame
SCALE_TOL = 0.05  # px per metre may differ 5% between things in one frame (rounding, stroke)
GROUND_UP_M = 0.06  # feet more than 6 cm above the ground read as floating
GROUND_DOWN_M = 0.10  # or 10 cm below it as sunk into the floor
CONTACT_M = 0.06  # a tool must be within 6 cm of what it hits on the contact frame
CAM_SPEED = 1.0  # frame heights per second the picture may slide
CAM_ZOOM = 0.9  # natural-log zoom change per second (about x2.5 per second)
CAM_ROT = 0.35  # radians per second of roll
CAM_ACCEL = 3.0  # frame heights per second squared: faster changes read as a jolt
NOT_PHYSICAL = ("sun", "emblem")
FACE_FIELDS = ("browUp", "browTilt", "lid", "mouth", "gaze", "gazeY", "tear")
FEEL_TOL = 0.6  # how far a face may sit from its beat's emotion (face-field distance)
FEEL_SHARE = 0.6  # share of a beat's visible faces that must play the declared emotion
BLINK_MAX_S = 6.0  # an open-eyed living face must have blinked within this many seconds
FIRST_BLINK_S = 3.0  # blinkAt always gives the first blink by 2.8 s, so earlier frames have none yet


FACE_WEIGHT = {"tear": 0.5, "gaze": 0.5, "gazeY": 0.5}  # a tear of joy or a glance aside does not change the feeling


GAZE_FIELDS = ("gaze", "gazeY")


def face_distance(expr: dict, face: dict, watching: bool = False) -> float:
    """How far a drawn face sits from an emotion's face. A figure watching something (the
    blocking's looks) has its eyes on that thing, so where it looks says nothing of the feeling."""
    fields = [f for f in FACE_FIELDS if not (watching and f in GAZE_FIELDS)]
    return math.sqrt(sum((FACE_WEIGHT.get(f, 1.0) * (float(expr.get(f, 0)) - float(face.get(f, 0)))) ** 2 for f in fields))


def visible(sub: dict) -> bool:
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
                    if sub.get("id") == who and sub.get("expr") and visible(sub):
                        ds.append(min(face_distance(sub["expr"], faces[n], bool(sub.get("watching"))) for n in names if n in faces))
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
            if bl is not None and float(t) >= FIRST_BLINK_S and sub.get("key", True) and visible(sub) and bl > BLINK_MAX_S:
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
        subs = [s for s in d.get("subjects", []) if visible(s)]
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
        # a thing drawn at a depth carries the metre there (ppm): judge its size against its own
        # depth's ruler, scaled to the front line's, so a far house is not 'smaller' than a near man
        gr = d.get("ground")
        front = gr["ppm"] if gr else None
        ppm = []
        for e in ents:
            if e.get("soft") or e["kind"] in NOT_PHYSICAL or e["metres"] <= 0 or e["px"] <= 8:
                continue
            k = front / e["ppm"] if front and e.get("ppm") else 1.0
            ppm.append((e["px"] / e["metres"] * k, e["id"]))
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
            g = sub.get("ground") or gr  # a figure drawn at a depth stands on the ground there
            x = (sub["box"][0] + sub["box"][2]) / 2
            gap = (_ground_y(g, x) - sub["low"]) / g["ppm"]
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
            for b in subs[i + 1 :]:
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
    takes (a cut is meant to jump). Speeds are in frame heights per second on screen. A whip pan
    (frames the camera marks whip) may go faster, for at most camera.js WHIP_MAX seconds."""
    worst = {"speed": (0.0, 0.0), "zoom": (0.0, 0.0), "roll": (0.0, 0.0), "accel": (0.0, 0.0)}
    out = whip_problems(track)
    pv = None
    for a, b in pairwise(track):
        dt = b["t"] - a["t"]
        if dt <= 0 or any(a["t"] < c <= b["t"] for c in cuts) or a.get("whip") or b.get("whip"):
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
    return out + [f"{k} {v:.2f} {unit[k]} at {t:.2f}s (max {lim[k]})" for k, (v, t) in worst.items() if v > lim[k]]


def whip_problems(track: list) -> list[str]:
    """Whip pans that run longer than camera.js WHIP_MAX: past that a quick pan is a slow blur."""
    limit, out, start, prev = whip_max(), [], None, None
    for f in track:
        if f.get("whip") and start is None:
            start = f["t"]
        elif not f.get("whip") and start is not None:
            if prev - start + FRAME > limit + 1e-6:
                out.append(f"whip pan {start:.2f}-{prev:.2f}s is longer than {limit} s")
            start = None
        prev = f["t"]
    if start is not None and prev - start + FRAME > limit + 1e-6:
        out.append(f"whip pan {start:.2f}-{prev:.2f}s is longer than {limit} s")
    return out


LAPSE_MOVE = 0.02  # share of the frame height the camera may drift across a lapse
LAPSE_ZOOM = 0.03  # natural-log zoom change across a lapse


def lapse_problems(track: list, joins: list[float]) -> list[str]:
    """A lapse dissolves time inside one held frame: the camera on either side of the join must
    hold the same place and size (the operator's tiny drift aside)."""
    out = []
    for j in joins:
        before = [f for f in track if f["t"] < j - 1e-6]
        after = [f for f in track if f["t"] >= j - 1e-6]
        if not before or not after:
            continue
        a, b = before[-1], after[0]
        z = (a["zoom"] + b["zoom"]) / 2
        move = math.hypot(b["x"] - a["x"], b["y"] - a["y"]) * z / H
        if move > LAPSE_MOVE or abs(math.log(b["zoom"] / a["zoom"])) > LAPSE_ZOOM:
            out.append(f"lapse at {j:.2f}s: the camera moves {move:.2f} frame across it (hold the frame)")
    return out


CONTACT_TYPES = ("chop", "stamp", "impact", "clack", "vajra")


def joint_pops(probe: dict, jump: float = 60.0, cuts=(), contacts=(), step: int = 1) -> list[str]:
    """A joint that moves far more in one frame than in the frames either side of it.
    A look drawn on twos or threes (step) holds each drawing and moves a whole drawing's worth
    at once, so its jump allowance is that many frames' worth.
    Frames that straddle a cut are skipped: a cut is meant to jump. So are a character's
    joints within 0.1 s of one of their contacts (an axe meeting wood, a stamp): a hit is
    meant to stop dead. And a character who flips to face the other way across those frames:
    a flip mirrors the figure on purpose, the way a puppeteer turns a hide."""
    times = sorted(float(t) for t, d in probe.items() if d.get("joints"))
    jump *= max(1, step)

    def faces(d):
        return {s["id"]: s.get("face", 1) for s in d.get("subjects", [])}

    out = []
    for a, b, c in zip(times, times[1:], times[2:], strict=False):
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
