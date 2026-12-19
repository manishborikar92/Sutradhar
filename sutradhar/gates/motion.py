"""Motion checks for the picture gate: how the figures move, the way an animation supervisor
reads a cut at speed and then frame by frame.

- **smooth motion**: a joint whose acceleration changes all at once (a move that starts or
  stops dead with no ease, a twitch) reads as mechanical. Measured in the world, in the
  figure's own body lengths, so a camera move or a figure's size does not count.
- **planted feet**: a foot standing on the ground holds its place; one that drifts while it
  carries the weight reads as skating.
- **silhouettes that read on a phone**: during a key action each figure that plays it is big
  enough to read at phone size and holds a pose whose outline says what it does (a hand clear of
  the body), as the old test of filling the figure in black asks.

Each limit is a fault line, not a style: a film may move fast, slow, held on twos or snappy,
and the checks leave out what a story does on purpose (a cut, a contact meant to stop dead, a
flip to face the other way, a figure the story makes tiny, one lifted off the cloth or fading).
The numbers live here, named, so a look or a film that needs another can say so in review.
"""

from __future__ import annotations

import math

from .common import FRAME

JERK = 1.2  # body lengths a second: how sharply a joint's change of speed may itself change from one
#             drawing to the next (a move started or stopped dead at this speed, with no ease)
MOVING = 0.5  # only a joint moving at least this many body lengths a second is judged
SLIDE_M = 0.06  # metres a planted foot may drift while it carries the weight
PLANT_M = 0.03  # a foot this close to the ground and this still vertically is planted
PLANT_S = 0.3  # for at least this long, to count as a stance
PHONE_MIN = 0.12  # share of the frame's height a figure playing a key action fills, at least
CLEAR = 0.25  # torso lengths a hand stands off the body line for the pose to read in silhouette
CLEAR_SHARE = 0.5  # share of a key action's frames in which some limb must read


def _world(cam: dict, p) -> tuple[float, float]:
    """Screen px back to world units under the probe's camera (the inverse of toScreen)."""
    c, s = math.cos(cam.get("rot") or 0), math.sin(cam.get("rot") or 0)
    d0, d1 = p[0] - 540, p[1] - 960
    return cam["x"] + (c * d0 + s * d1) / cam["zoom"], cam["y"] + (-s * d0 + c * d1) / cam["zoom"]


def ds_of(e: dict) -> float:
    """How big a thing is drawn at its depth (1 at the front of the stage, or in older probe data)."""
    return float(e.get("ds") or 1)


def ground_y(gr: dict, x: float) -> float:
    """Screen y of the front floor line (depth 0) at screen x."""
    (ax, ay), (bx, by) = gr["a"], gr["b"]
    if abs(bx - ax) < 1e-6:
        return ay
    return ay + (by - ay) * (x - ax) / (bx - ax)


def depth_y(gr: dict, y: float, ds: float) -> float:
    """A front-plane screen y moved back to depth scale ds, toward the horizon. Older probe data
    (no horizon, `hz`) or a thing at the front (ds 1) keeps y as it is."""
    hz = gr.get("hz")
    return y if hz is None or ds == 1 else hz + (y - hz) * ds


def floor_y(gr: dict, sub: dict, x: float | None = None) -> float:
    """Screen y of the floor a subject stands on, at its own depth: the ground line drawn back to
    its depth scale (`hz + (ground_y(x) - hz) * ds`). Without `hz` or `ds`, the ground line. x is
    the subject's middle unless given (a foot)."""
    if x is None:
        x = (sub["box"][0] + sub["box"][2]) / 2
    return depth_y(gr, ground_y(gr, x), ds_of(sub))


def _judged(sub: dict) -> bool:
    box = sub["box"]
    w, h = box[2] - box[0], box[3] - box[1]
    on = max(0.0, min(box[2], 1080) - max(box[0], 0)) * max(0.0, min(box[3], 1920) - max(box[1], 0)) / max(1.0, w * h)
    return not sub.get("soft") and (sub.get("alpha") or 1) >= 0.5 and on >= 0.35


def _body_len(J: dict, who: str, cam: dict) -> float | None:
    """Head to the feet's midpoint, in world units: the figure's own length."""
    keys = [f"{who}.{n}" for n in ("head", "footF", "footB")]
    if not all(k in J for k in keys):
        return None
    h, a, b = (_world(cam, J[k]) for k in keys)
    return math.dist(h, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) or None


def joint_jerks(probe: dict, cuts=(), contacts=(), step: int = 1, moving: float = MOVING):
    """Yield (joint, t, jerk) for every run of four drawings in a row (every `step` frames, so a
    look on twos or threes is read drawing to drawing) of a moving joint. The measure is the
    jerk times the time between drawings squared, in body lengths a second: a joint that starts
    from rest at speed v with no ease scores v, one that eases in scores a small part of it.
    Runs that straddle a cut, a figure's contact (meant to stop dead), a flip of facing, or a
    change of the size the story gives the figure are left out."""
    dt = FRAME * max(1, step)
    have = {round(float(t), 3): t for t, d in probe.items() if d.get("joints") and d.get("camera")}
    for t0 in sorted(have):
        w = [round(t0 + i * dt, 3) for i in range(4)]
        if not all(x in have for x in w) or any(w[0] < c <= w[3] for c in cuts):
            continue
        D = [probe[have[t]] for t in w]
        subs = [{s["id"]: s for s in d.get("subjects", [])} for d in D]
        for who in sorted(set(subs[0]) & set(subs[1]) & set(subs[2]) & set(subs[3])):
            ss = [s[who] for s in subs]
            if not all(_judged(s) for s in ss):
                continue
            if len({s.get("face", 1) for s in ss}) > 1 or len({round(s.get("size", 1), 3) for s in ss}) > 1:
                continue
            if any(c_who == who and w[0] - 0.1 <= tc <= w[3] + 0.1 for c_who, tc in contacts):
                continue
            L = _body_len(D[1]["joints"], who, D[1]["camera"])
            if not L:
                continue
            for name in ("head", "handF", "handB", "footF", "footB", "hip"):
                key = f"{who}.{name}"
                if not all(key in d["joints"] for d in D):
                    continue
                P = [_world(d["camera"], d["joints"][key]) for d in D]
                v = [((P[j + 1][0] - P[j][0]) / dt / L, (P[j + 1][1] - P[j][1]) / dt / L) for j in range(3)]
                if max(math.hypot(*x) for x in v) < moving:
                    continue
                acc = [((v[j + 1][0] - v[j][0]) / dt, (v[j + 1][1] - v[j][1]) / dt) for j in range(2)]
                yield key, w[1], math.hypot(acc[1][0] - acc[0][0], acc[1][1] - acc[0][1]) * dt


def jerk_problems(probe: dict, cuts=(), contacts=(), step: int = 1, jerk: float = JERK, moving: float = MOVING) -> list[str]:
    """Joints whose acceleration changes too suddenly between drawings: the first one per figure."""
    out, seen = [], set()
    for key, t, j in joint_jerks(probe, cuts, contacts, step, moving):
        who = key.split(".")[0]
        if j > jerk and who not in seen:
            out.append(f"{key}@{t:.2f}s {j:.1f} body lengths/s")
            seen.add(who)
    return out


def foot_slides(probe: dict, cuts=(), slide: float = SLIDE_M, plant: float = PLANT_M, hold: float = PLANT_S) -> list[str]:
    """A foot on the ground, still in height for at least `hold` s (a stance), that drifts more
    than `slide` metres along the ground meanwhile. A stance ends at a cut or a flip of facing.
    A figure at depth (ds < 1) stands on its own floor, nearer the horizon, and a metre there is
    `ppm * ds` px: height and drift are measured on that floor, in metres at its depth."""
    have = {float(t): t for t, d in probe.items() if d.get("joints") and d.get("camera") and d.get("ground")}
    runs: dict[str, list] = {}
    out: list[str] = []

    def close(key: str) -> None:
        run = runs.pop(key, [])
        if len(run) >= 2 and run[-1][0] - run[0][0] >= hold - 1e-6:
            xs = [x for _, x in run]
            if max(xs) - min(xs) > slide and not any(o.startswith(key + " ") for o in out):
                out.append(f"{key} {run[0][0]:.1f}-{run[-1][0]:.1f}s slides {100 * (max(xs) - min(xs)):.0f} cm")

    prev_t, prev_face = None, {}
    for t in sorted(have):
        d = probe[have[t]]
        J, cam, gr = d["joints"], d["camera"], d["ground"]
        cut = prev_t is not None and any(prev_t < c <= t for c in cuts)
        here = set()
        for sub in d.get("subjects", []):
            who = sub["id"]
            if sub.get("air") or not _judged(sub):
                continue
            if cut or prev_face.get(who, sub.get("face", 1)) != sub.get("face", 1):
                for k in [k for k in runs if k.startswith(who + ".")]:
                    close(k)
            prev_face[who] = sub.get("face", 1)
            ds = ds_of(sub)
            for foot in ("footF", "footB"):
                key = f"{who}.{foot}"
                if key not in J:
                    continue
                x, y = J[key]
                up = (floor_y(gr, sub, x) - y) / (gr["ppm"] * ds)
                if abs(up) > plant:
                    close(key)
                    continue
                wx, _ = _world(cam, J[key])  # front-plane world x; at depth it is drawn toward cam.x by ds
                if ds != 1:
                    wx = cam["x"] + (wx - cam["x"]) / ds
                metres = wx * cam["zoom"] / gr["ppm"]
                runs.setdefault(key, []).append((t, metres))
                here.add(key)
        for k in [k for k in runs if k not in here]:
            close(k)
        prev_t = t
    for k in list(runs):
        close(k)
    return out


def silhouette_problems(probe: dict, actions, phone: float = PHONE_MIN, clear: float = CLEAR, share: float = CLEAR_SHARE) -> list[str]:
    """During each key action, the figures who play it (its `who`, or else the biggest key figure
    on screen, the one carrying it) must fill `phone` of the frame's height, by their longer side
    so a figure lying in flight counts whole, and in at least `share` of the action's frames hold
    a hand `clear` torso lengths off the body line, so the pose reads as a shape on a phone held
    at arm's length. A figure the story makes small on purpose (size under 1) is left out; others
    may be small around it."""
    out = []
    for a in actions:
        small: dict[str, int] = {}
        reads: dict[str, list[bool]] = {}
        n = 0
        for t in (t for t in probe if a.t0 <= float(t) <= a.t1):
            d = probe[t]
            J = d.get("joints") or {}
            subs = [s for s in d.get("subjects", []) if s.get("key", True) and _judged(s)]
            if getattr(a, "who", None):
                subs = [s for s in subs if s["id"] in a.who]
            elif subs:
                subs = [max(subs, key=lambda s: max(s["box"][2] - s["box"][0], s["box"][3] - s["box"][1]))]
            n += 1
            for sub in subs:
                who = sub["id"]
                if (sub.get("size") or 1) < 0.999:
                    continue
                x0, y0, x1, y1 = sub["box"]
                if max(x1 - x0, y1 - y0) < phone * 1920:
                    small[who] = small.get(who, 0) + 1
                keys = [f"{who}.{k}" for k in ("head", "hip", "handF", "handB")]
                if not all(k in J for k in keys):
                    continue
                h, p, hf, hb = (J[k] for k in keys)
                T = math.dist(h, p)
                if T > 1e-6:
                    reads.setdefault(who, []).append(max(_off(hf, h, p, T), _off(hb, h, p, T)) >= clear)
        for who, k in small.items():
            if k > n / 2:
                out.append(f"{who} in {a.name} {a.t0:.1f}-{a.t1:.1f}s too small to read on a phone")
        for who, r in reads.items():
            if r and sum(r) < share * len(r):
                out.append(f"{who} in {a.name} {a.t0:.1f}-{a.t1:.1f}s: no hand clear of the body, the pose does not read in silhouette")
    return out


def _off(q, h, p, T: float) -> float:
    """How far point q stands off the body line from hip p to head h, in torso lengths T."""
    u = max(0.0, min(1.0, ((q[0] - p[0]) * (h[0] - p[0]) + (q[1] - p[1]) * (h[1] - p[1])) / (T * T)))
    return math.dist(q, (p[0] + u * (h[0] - p[0]), p[1] + u * (h[1] - p[1]))) / T
