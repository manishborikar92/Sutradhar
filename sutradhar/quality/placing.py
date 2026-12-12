"""Sound in space: each sound comes from somewhere on the stage.

A timeline event names its source with `at` (a stage thing or a model id bound to one); in a
timeline marked `space: true`, an event with no `at` comes from its `who`. The stage's report at
the event's time sets how loud it is and where it sits left to right (Snapshot.sound_from), so a
sound far back or off the frame is quieter, and one behind a wall is muffled. An event that sets
its own pan keeps it. Nothing here knows any story.
"""

from __future__ import annotations

from .space import Snapshot


def source_of(event: dict, space: bool) -> str:
    return event.get("at") or (event.get("who") if space else "") or ""


def to_place(events: list[dict], space: bool) -> list[float]:
    """The times the stage must be asked about: every event that has a source."""
    return sorted({round(float(e["t"]), 4) for e in events if source_of(e, space)})


def place_events(events: list[dict], space: bool, frames: list[dict], binds: dict | None = None, groups: dict | None = None) -> tuple[list[dict], list[dict]]:
    """Return (events with gain and pan placed, a report line per placed event)."""
    snaps = {round(f["t"], 4): Snapshot(f, binds, groups) for f in frames}
    out, report = [], []
    for e in events:
        src = source_of(e, space)
        snap = snaps.get(round(float(e["t"]), 4)) if src else None
        ms = snap.members(src) if snap else []
        if not ms:
            out.append(e)
            if src:
                report.append({"t": e["t"], "type": e["type"], "at": src, "placed": False, "why": "not on the stage"})
            continue
        k, pan = snap.sound_from(ms[0]) if len(ms) == 1 else _group(snap, ms)
        placed = {**e, "gain": round(float(e.get("gain", 1.0)) * k, 4)}
        if not float(e.get("pan", 0.0)):
            placed["pan"] = round(pan, 3)
        out.append(placed)
        report.append({"t": e["t"], "type": e["type"], "at": src, "placed": True, "gain_k": round(k, 3), "pan": placed["pan"]})
    return out, report


def _group(snap: Snapshot, ms: list[dict]) -> tuple[float, float]:
    """A group sounds from its loudest member, panned to the middle of those heard."""
    placed = [snap.sound_from(m) for m in ms]
    return max(k for k, _ in placed), sum(p for _, p in placed) / len(placed)
