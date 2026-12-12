"""Joins between takes that the camera carries in the world (engine/kit/takes.js).

A `cover` join jumps the camera while something fills the frame: it passes behind a thing close
to the lens, or pushes into an opening, and comes out somewhere else. The jump is only hidden if
that thing really fills the frame in the last frame before the join, so this is measured on the
stage, never taken on trust. Nothing here knows any story: the shot list names the thing
(cover_by) and the blocking binds it to the stage.
"""

from __future__ import annotations

from .space import COVER_SHARE, Snapshot

FRAME = 1 / 30


def cover_times(shots) -> list[float]:
    """When to ask the stage: the last frame before every cover join."""
    return [round(max(0.0, s.start - FRAME), 4) for s in shots if s.transition == "cover"]


def cover_problems(shots, frames: list[dict], binds: dict | None = None, groups: dict | None = None) -> list[str]:
    """Cover joins whose cover does not fill the frame just before the camera jumps."""
    snaps = [Snapshot(f, binds, groups) for f in frames]
    out = []
    for s in (x for x in shots if x.transition == "cover"):
        t = max(0.0, s.start - FRAME)
        snap = min(snaps, key=lambda f: abs(f.t - t), default=None)
        if snap is None or abs(snap.t - t) > FRAME:
            out.append(f"{s.id}: the stage was not asked at {t:.2f} s")
            continue
        ms = snap.members(s.cover_by)
        if not ms:
            out.append(f"{s.id}: {s.cover_by!r} is not on the stage (bind it in the blocking)")
            continue
        share = max(snap.frame_share(m) for m in ms)
        if share < COVER_SHARE:
            out.append(f"{s.id}: {s.cover_by} fills {share:.0%} of the frame at {t:.2f} s (needs {COVER_SHARE:.0%} to hide the jump)")
    return out
