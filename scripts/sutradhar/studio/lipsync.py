"""Hindi lip-sync: turn a spoken line into a jaw-opening track for a puppet or rig.

Without a voice track we time the line by reading speed; with word timings from a TTS
alignment (ElevenLabs returns character times) each word's aksharas are spread over
its own span. The track is [[t, open], ...] with open in 0..1, which rig v2's
``visemeAt(track, t)`` reads.

Openness comes from the akshara's vowel (aa widest, i and u narrow), and lip
consonants (p, ph, b, bh, m, v) close the mouth at the start of their akshara.
"""

from __future__ import annotations

import re

from .gates import aksharas

VIRAMA = "्"
VOWEL_SIGNS = {"ा": 0.85, "ि": 0.35, "ी": 0.38, "ु": 0.3, "ू": 0.32, "ृ": 0.4,
               "े": 0.5, "ै": 0.6, "ो": 0.6, "ौ": 0.66}
INDEPENDENT = {"अ": 0.7, "आ": 0.85, "इ": 0.35, "ई": 0.38, "उ": 0.3, "ऊ": 0.32, "ऋ": 0.4, "ए": 0.5, "ऐ": 0.6, "ओ": 0.6, "औ": 0.66}
LABIALS = set("पफबभमव")
INHERENT = 0.62  # the short a every bare consonant carries


def split_aksharas(word: str) -> list[str]:
    """Split a Devanagari word into aksharas (consonant clusters with their vowel sign)."""
    out: list[str] = []
    for ch in word:
        cat = _cat(ch)
        if not out or cat == "independent" or (cat == "consonant" and not out[-1].endswith(VIRAMA)):
            out.append(ch)
        else:
            out[-1] += ch
    return [a for a in out if a.strip()]


def _cat(ch: str) -> str:
    if ch in INDEPENDENT:
        return "independent"
    if "क" <= ch <= "ह" or "क़" <= ch <= "य़":
        return "consonant"
    return "mark"


def openness(ak: str) -> tuple[float, bool]:
    """(how wide the mouth opens, whether the akshara starts with closed lips)."""
    if ak[0] in INDEPENDENT:
        return INDEPENDENT[ak[0]], False
    sign = next((VOWEL_SIGNS[c] for c in ak if c in VOWEL_SIGNS), None)
    if ak.endswith(VIRAMA):
        sign = 0.15
    return (INHERENT if sign is None else sign), ak[0] in LABIALS


def track(text: str, t0: float, t1: float | None = None, words: list[tuple[str, float, float]] | None = None, rate: float = 6.5) -> list[list[float]]:
    """Jaw track for `text` starting at t0. Give t1 to fit the line into a span, or `words`
    [(word, start, end), ...] from a voice alignment. rate: aksharas per second otherwise."""
    if words is None:
        ws = [w for w in re.split(r"[\s,।.!?:;\"'()-]+", text) if w]
        total = sum(max(1, len(split_aksharas(w))) for w in ws) or 1
        span = (t1 - t0) if t1 is not None else total / rate
        per = span / (total + 0.6 * max(0, len(ws) - 1))
        words, t = [], t0
        for w in ws:
            n = max(1, len(split_aksharas(w)))
            words.append((w, t, t + n * per))
            t += n * per + 0.6 * per
    pts: list[list[float]] = [[round(t0 - 0.05, 3), 0.0]]
    for w, a, b in words:
        aks = split_aksharas(w) or [w]
        d = (b - a) / len(aks)
        for i, ak in enumerate(aks):
            o, lips = openness(ak)
            s = a + i * d
            if lips:
                pts.append([round(s, 3), 0.0])
            pts.append([round(s + d * 0.45, 3), round(o, 2)])
        pts.append([round(b, 3), 0.1])
        pts.append([round(b + 0.06, 3), 0.0])
    return pts


__all__ = ["track", "split_aksharas", "openness", "aksharas"]
