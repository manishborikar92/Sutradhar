"""A film's identity, declared and measured.

YouTube's Partner Program does not pay for "inauthentic" content: videos that look made from a
template, with minimal variation from one to the next. Every Sutradhar film must therefore be
its own film, not the last one with a new story poured in. Two checks hold the line:

- **Declared** (the bible's `identity`, gate_bible): the look, the motion, the camera, the
  cuts, the lettering, the music (ensemble, mode, tempo, meter, form), the sound world and the
  shape of the story (structure, opening, signature, ending) must differ from the films
  already made, read from the ledger. Words are compared as sets of content words, so the same
  idea reworded does not pass as new.
- **Measured** (fingerprint, after the render): what the finished film actually looks and
  sounds like, as numbers: its colour (a Lab histogram), how busy its lines and textures are,
  how much it moves, its harmony (a pitch-class profile), its brightness of sound (spectral
  centroid) and how often a sound starts (onsets). A film whose picture or sound is too close
  to any film already made fails, however different its bible says it is. The ledger keeps
  every approved film's fingerprint (`python -m sutradhar approve` records it).
"""

from __future__ import annotations

import math
import re
import subprocess
from pathlib import Path

import numpy as np

# measured: a new film fails when its picture or its sound is this close to a film already made
# (0 nothing alike .. 1 the same). Two films in the same look over the same tanpura drone
# scored 0.85 in picture and 0.78 in sound when this was tuned; that is the repetition this
# check exists to stop. Unrelated films score 0.3 to 0.7.
PICTURE_MAX = 0.75
SOUND_MAX = 0.75
# declared: content-word overlap above this counts as the same idea
WORDS_MAX = 0.5
ENSEMBLE_MAX = 0.5  # share of instruments two films may have in common (Jaccard)
RECENT = 2  # a new film's look must differ from the last this many films

_STOP = set(
    "a an the and or of to in on at by for with from into over under as is are be it its this that these those "
    "then than so but not no one two three his her their them they he she we us our you your who whom which what "
    "when where while until after before up down out off all each every film films story shot take takes".split()
)


def words(text: str | list[str]) -> set[str]:
    """Content words of a phrase (or of a list of phrases), lightly stemmed (plural s and ing/ed
    endings dropped)."""
    if isinstance(text, list):
        text = " ".join(text)
    out = set()
    for w in re.findall(r"[a-z]+", (text or "").lower()):
        if w in _STOP or len(w) < 3:
            continue
        for suf, keep in (("ing", 4), ("ed", 4), ("es", 4), ("s", 3)):
            if w.endswith(suf) and not w.endswith("ss") and len(w) - len(suf) >= keep:
                w = w[: -len(suf)]
                break
        out.add(w)
    return out


def jaccard(a: set, b: set) -> float:
    return len(a & b) / len(a | b) if a | b else 1.0


def palette_distance(a: list[str], b: list[str]) -> float:
    """How far apart two palettes are: the mean, over each colour of either, of the CIE76 distance
    to the nearest colour of the other (Lab units; under 10 reads as the same palette)."""
    if not a or not b:
        return 100.0
    la, lb = _hex_lab(a), _hex_lab(b)
    d = np.linalg.norm(la[:, None, :] - lb[None, :, :], axis=-1)
    return float((d.min(1).mean() + d.min(0).mean()) / 2)


def declared_clashes(new: dict, old: dict) -> list[str]:
    """What a new film's declared identity shares with an earlier film's (both as the ledger keeps
    them: the bible's identity plus look and palette). Empty when they are different films."""
    out = []
    if new.get("look") and new.get("look") == old.get("look") and new.get("motion") == old.get("motion"):
        out.append(f"same look and motion ({new['look']})")
    for k in ("medium", "structure", "opening", "signature", "ending", "camera", "lettering"):
        a, b = words(new.get(k, "")), words(old.get(k, ""))
        if a and b and jaccard(a, b) > WORDS_MAX:
            out.append(f"{k} reads the same ({', '.join(sorted(a & b)[:5])})")
    na, oa = new.get("music", {}) or {}, old.get("music", {}) or {}
    ea, eb = {x.lower() for x in na.get("ensemble", [])}, {x.lower() for x in oa.get("ensemble", [])}
    if ea and eb and jaccard(ea, eb) > ENSEMBLE_MAX:
        out.append(f"the same band ({', '.join(sorted(ea & eb))})")
    if na.get("mode") and na.get("mode", "").lower() == oa.get("mode", "").lower() and na.get("meter") == oa.get("meter"):
        out.append(f"the same mode and meter ({na['mode']}, {na.get('meter')})")
    sa, sb = {x.lower() for x in new.get("sound_world", [])}, {x.lower() for x in old.get("sound_world", [])}
    if sa and sb and jaccard(sa, sb) > WORDS_MAX:
        out.append(f"the same sound world ({', '.join(sorted(sa & sb)[:4])})")
    if new.get("palette") and old.get("palette") and palette_distance(new["palette"], old["palette"]) < 12:
        out.append("the same palette")
    ta, tb = set(new.get("transitions", [])) - {"cut"}, set(old.get("transitions", [])) - {"cut"}
    if ta and ta == tb:
        out.append(f"the same cuts ({', '.join(sorted(ta))})")
    return out


# ---------------------------------------------------------------- measured
FPS = 4  # frames a second sampled for the picture
SR = 22050


def _hex_lab(cols: list[str]) -> np.ndarray:
    rgb = np.array([[int(c.lstrip("#")[i : i + 2], 16) for i in (0, 2, 4)] for c in cols], dtype=np.float64)
    return rgb_to_lab(rgb[None])[0]


def rgb_to_lab(rgb: np.ndarray) -> np.ndarray:
    """sRGB 0..255 (..., 3) to CIE Lab (D65)."""
    c = rgb / 255.0
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = c @ M.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def _frames(mp4: Path, w: int = 108, h: int = 192) -> np.ndarray:
    p = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(mp4), "-vf", f"fps={FPS},scale={w}:{h}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        capture_output=True,
        check=True,
    )
    return np.frombuffer(p.stdout, np.uint8).reshape(-1, h, w, 3)


def _audio(src: Path) -> np.ndarray:
    p = subprocess.run(["ffmpeg", "-v", "error", "-i", str(src), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True)
    return np.frombuffer(p.stdout, np.float32).astype(np.float64)


def picture_fingerprint(frames: np.ndarray) -> dict:
    # trim the fades at either end: every film starts and ends in black
    n = len(frames)
    frames = frames[int(n * 0.04) : max(int(n * 0.04) + 1, int(n * 0.96))]
    lab = rgb_to_lab(frames.astype(np.float64))
    L, a, b = lab[..., 0], lab[..., 1], lab[..., 2]
    hab, _, _ = np.histogram2d(a.ravel(), b.ravel(), bins=8, range=[[-48, 48], [-24, 72]])
    hl, _ = np.histogram(L.ravel(), bins=8, range=(0, 100))
    colour = np.concatenate([hab.ravel() / max(1, hab.sum()), 0.5 * hl / max(1, hl.sum())])
    gy, gx = np.gradient(L, axis=(1, 2))
    edges = float(np.hypot(gx, gy).mean())
    blur = (L + np.roll(L, 1, 1) + np.roll(L, -1, 1) + np.roll(L, 1, 2) + np.roll(L, -1, 2)) / 5
    texture = float(np.abs(L - blur).mean())
    motion = float(np.abs(np.diff(L, axis=0)).mean()) if len(L) > 1 else 0.0
    chroma = float(np.hypot(a, b).mean())
    return {
        "colour": [round(float(x), 5) for x in colour],
        "edges": round(edges, 3),
        "texture": round(texture, 3),
        "motion": round(motion, 3),
        "chroma": round(chroma, 3),
    }


def sound_fingerprint(x: np.ndarray) -> dict:
    n, hop = 4096, 2048
    if len(x) < n:
        x = np.pad(x, (0, n - len(x)))
    win = np.hanning(n)
    frames = np.lib.stride_tricks.sliding_window_view(x, n)[::hop] * win
    S = np.abs(np.fft.rfft(frames, axis=1))
    f = np.fft.rfftfreq(n, 1 / SR)
    loud = S.sum(1) > 1e-3 * S.sum(1).max()
    S = S[loud] if loud.any() else S
    band = (f >= 55) & (f <= 4200)
    pc = np.round(12 * np.log2(f[band] / 440.0)).astype(int) % 12
    E = S[:, band] ** 2
    chroma = np.array([E[:, pc == k].sum() for k in range(12)])
    chroma = chroma / max(1e-12, chroma.sum())
    cent = (S * f).sum(1) / np.maximum(1e-12, S.sum(1))
    flux = np.maximum(0, np.diff(np.log1p(S), axis=0)).sum(1)
    thr = flux.mean() + 1.5 * flux.std()
    peaks = np.sum((flux[1:-1] > thr) & (flux[1:-1] >= flux[:-2]) & (flux[1:-1] >= flux[2:]))
    secs = len(x) / SR
    # the long-term spectrum: where the sound's energy sits (its instruments' colour), in dB
    bands = np.geomspace(60, 10000, 25)
    P = (S**2).mean(0)
    db = 10 * np.log10(np.array([P[(f >= lo) & (f < hi)].mean() for lo, hi in zip(bands[:-1], bands[1:], strict=True)]) + 1e-12)
    # the shape of the harmony, wherever it is pitched: the profile is rotated to its strongest class
    k = int(np.argmax(chroma))
    return {
        "chroma": [round(float(v), 4) for v in chroma],
        "shape": [round(float(v), 4) for v in np.roll(chroma, -k)],
        "centroid": round(float(np.median(cent)), 1),
        "centroid_spread": round(float(np.std(cent)), 1),
        "onsets": round(float(peaks / max(1e-6, secs)), 3),
        "spectrum": [round(float(v), 2) for v in db - db.max()],
    }


def fingerprint(mp4: Path, score: Path | None = None) -> dict:
    """What a finished film looks and sounds like, as numbers (see the module notes). The sound is
    measured from `score` (the music and effects before any voice) when given, so that a
    narrator shared by every film does not count as the films sounding alike."""
    return {"picture": picture_fingerprint(_frames(mp4)), "sound": sound_fingerprint(_audio(score or mp4))}


def _near(a: float, b: float, scale: float) -> float:
    """1 when two measures match, falling toward 0 as their ratio grows."""
    return math.exp(-abs(math.log((a + 1e-6) / (b + 1e-6))) / scale)


def similarity(fa: dict, fb: dict) -> dict:
    """How alike two films are, 0..1, in picture and in sound."""
    pa, pb = fa["picture"], fb["picture"]
    colour = float(np.minimum(pa["colour"], pb["colour"]).sum() / max(1e-9, min(sum(pa["colour"]), sum(pb["colour"]))))
    form = np.mean([_near(pa[k], pb[k], 0.35) for k in ("edges", "texture", "motion", "chroma")])
    sa, sb = fa["sound"], fb["sound"]
    cos = lambda u, v: float(np.dot(u, v) / max(1e-12, np.linalg.norm(u) * np.linalg.norm(v)))  # noqa: E731
    harmony = 0.5 * cos(sa["chroma"], sb["chroma"]) + 0.5 * cos(sa["shape"], sb["shape"])
    spectrum = math.exp(-float(np.abs(np.subtract(sa["spectrum"], sb["spectrum"])).mean()) / 8.0)
    timbre = np.mean(
        [
            _near(sa["centroid"], sb["centroid"], 0.25),
            _near(sa["centroid_spread"] + 50, sb["centroid_spread"] + 50, 0.3),
            _near(sa["onsets"] + 0.2, sb["onsets"] + 0.2, 0.35),
            spectrum,
        ]
    )
    return {
        "picture": round(0.6 * colour + 0.4 * float(form), 3),
        "sound": round(0.6 * harmony + 0.4 * float(timbre), 3),
        "parts": {"colour": round(colour, 3), "form": round(float(form), 3), "harmony": round(harmony, 3), "timbre": round(float(timbre), 3)},
    }


def rivals(registry: list[dict], slug: str) -> list[dict]:
    """The films a film must differ from: every film already made, or none when this film is itself
    one of them (an approved film being remade is checked against its own approved hash by
    `python -m sutradhar repro`, not judged again). A remake is not judged against the unpublished
    film it replaces, which is withdrawn when the remake is approved."""
    if any(e.get("slug") == slug for e in registry):
        return []
    return [e for e in registry if e.get("replaced_by") != slug]


def measured_clashes(fp: dict, registry: list[dict], slug: str) -> list[str]:
    """Films already made that this one looks or sounds too much like."""
    out = []
    for e in rivals(registry, slug):
        if not e.get("fingerprint"):
            continue
        s = similarity(fp, e["fingerprint"])
        if s["picture"] >= PICTURE_MAX:
            out.append(f"looks like {e['slug']} ({s['picture']:.2f} >= {PICTURE_MAX}; {s['parts']})")
        if s["sound"] >= SOUND_MAX:
            out.append(f"sounds like {e['slug']} ({s['sound']:.2f} >= {SOUND_MAX}; {s['parts']})")
    return out
