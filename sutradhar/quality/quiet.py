"""Secret acts stay soft: a measured check on the mixed sound.

An event kept from someone (`secret_from` in the story model) must not be given away by its
own noise. Every sound of the world its doers make on the thing the act changes (a cue whose
`at` is a thing in the event's `state`) while it goes on (from the event's time until the next
event), and that the stage says one of the people it is kept from is near enough to hear,
has to sit under the music at that moment by at least UNDER dB on the effects stem (the music read no quieter than BED). Cartoon accents (sfx.SIGNS) are for the
viewer and are left out, and so are people the story says hear it anyway (they notice it by
sound). The check knows no story: it reads the film's own model, timeline, stage and stems.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np

from .model import StoryModel

UNDER = 6.0  # dB an effect of a secret act stays under the music
WINDOW = 0.35  # seconds of sound read after each cue
FLOOR = -70.0  # dB: an effect below this is silent, whatever the music does
BED = -40.0  # dB: with the music quieter than this, an effect is weighed against this level


def _peak_db(x: np.ndarray, sr: int, t: float) -> float:
    a, b = max(0, int(t * sr)), max(0, int((t + WINDOW) * sr))
    s = x[a:b]
    return float(20 * np.log10(np.abs(s).max() + 1e-9)) if len(s) else -200.0


def _mono(path: Path) -> tuple[np.ndarray, int]:
    import soundfile as sf

    x, sr = sf.read(str(path))
    return (x if x.ndim == 1 else x.mean(axis=1)), sr


def secret_sounds(m: StoryModel, events: list[dict], facts=None) -> list[tuple[str, dict]]:
    """(event id, timeline cue): the world's sounds a secret event's doers make while it goes on
    that someone it is kept from could hear (by the stage, when facts are given)."""
    from ..audio.sfx import SIGNS
    from .checks import Call

    evs = m.ordered_events()
    out = []
    for i, e in enumerate(evs):
        kept = set(e.secret_from) - {n.who for n in e.noticed_by if n.by == "sound"}
        if not kept or not e.who:
            continue
        end = evs[i + 1].t if i + 1 < len(evs) else float("inf")
        for c in events:
            if not (e.t <= float(c.get("t", -1)) < end and c.get("who") in e.who) or c.get("type") in SIGNS or c.get("at") not in e.state:
                continue
            if facts is not None:
                src = c.get("at") or c["who"]
                try:
                    near = any(facts.value(Call("hears", (k, src)), float(c["t"])) for k in kept)
                except Exception:  # a listener or source not on the stage cannot hear it
                    near = False
                if not near:
                    continue
            out.append((e.id, c))
    return out


def loud_secrets(m: StoryModel, events: list[dict], stems: Path, facts=None) -> list[str]:
    sfx_p, mus_p = stems / "sfx.wav", stems / "music.wav"
    if not (sfx_p.exists() and mus_p.exists()):
        return []
    sfx, sr = _mono(sfx_p)
    mus, sr2 = _mono(mus_p)
    out = []
    for ev, c in secret_sounds(m, events, facts):
        t = float(c["t"])
        a, b = _peak_db(sfx, sr, t), max(_peak_db(mus, sr2, t), BED)
        if a > FLOOR and a > b - UNDER:
            out.append(f"{ev}: {c.get('type', 'sound')} at {t:.2f} s is {a - b:+.1f} dB against the music")
    return out
