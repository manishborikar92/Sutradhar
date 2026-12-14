"""Lay the takes on the film's timeline: each spoken line starts speaking at its timeline
text's t0 (the text with the same id as the script line), and the whole narration is written
as one WAV the master ducks the score under. The same placement gives word times for the
captions' timing check and the puppets' lip-sync.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import numpy as np
import soundfile as sf

from ..config import config
from ..documents import Script, Timeline
from ..gates.common import GateResult
from .takes import SPOKEN, SR, TakeInfo, decode, load_manifest, voice_dir

GAP = 0.12  # seconds of air kept between two lines


@dataclass
class Placed:
    take: TakeInfo
    start: float  # film time the take's file starts
    speak: float  # film time the first word sounds (= the timeline text's t0)
    end: float  # film time the last word ends
    caption: tuple[float, float]


def place(script: Script, tl: Timeline, takes: dict[str, TakeInfo]) -> tuple[list[Placed], list[str]]:
    texts = {x.id: x for x in tl.texts}
    placed, missing = [], []
    for ln in script.lines:
        if ln.kind not in SPOKEN:
            continue
        t, x = takes.get(ln.id), texts.get(ln.id)
        if t is None:
            missing.append(f"{ln.id}: no take")
            continue
        if x is None:
            missing.append(f"{ln.id}: no timeline text with this id (05_timeline.yaml texts)")
            continue
        placed.append(Placed(t, x.t0 - t.lead, x.t0, x.t0 + t.speech, (x.t0, x.t1)))
    placed.sort(key=lambda p: p.speak)
    return placed, missing


def word_anchor(event, aligned):
    matches = [a for w, a, _ in aligned.get(event.line, []) if w.strip(" ।,!?…:;.-") == event.word]
    if len(matches) < event.occurrence or abs(matches[event.occurrence - 1] - event.t) > 0.015:
        raise ValueError(f"{event.line}/{event.word} at {event.t}, found {matches}")
    return matches[event.occurrence - 1]


def gate_voice_fit(script: Script, tl: Timeline, takes: dict[str, TakeInfo], duration: float, root=None) -> GateResult:
    """Every spoken line has a take and a timeline slot it fits: no two lines talk over each
    other, none runs past the film, and each caption stays up about as long as its line."""
    tol = config(root)["voice_qa"]["fit_tolerance"] if root else config()["voice_qa"]["fit_tolerance"]
    g = GateResult("voice")
    placed, missing = place(script, tl, takes)
    g.add("every_line_has_take_and_slot", not missing, "; ".join(missing))
    if tl.sound_version == 2:
        aligned = film_words(script, tl, takes)
        bad = []
        for event in tl.events:
            if event.sync != "word":
                continue
            try:
                word_anchor(event, aligned)
            except ValueError as error:
                bad.append(str(error))
        g.add("spoken_cue_alignment", not bad, str(bad))
    over = [f"{a.take.id}->{b.take.id} by {a.end + GAP - b.speak:.2f} s" for a, b in zip(placed, placed[1:], strict=False) if a.end + GAP > b.speak]
    g.add("lines_do_not_overlap", not over, f"move the later line or shorten the earlier: {over}")
    late = [f"{p.take.id} ends {p.end:.2f} s" for p in placed if p.end > duration - 0.3]
    g.add("speech_inside_film", not late, f"film is {duration:.1f} s: {late}")
    early = [p.take.id for p in placed if p.start < 0]
    g.add("speech_after_start", not early, f"lines starting before 0 s: {early}")
    long_ = [
        f"{p.take.id}: speaks {p.end - p.speak:.2f} s, caption {p.caption[1] - p.caption[0]:.2f} s"
        for p in placed
        if (p.end - p.speak) > (p.caption[1] - p.caption[0]) * tol
    ]
    g.add("captions_cover_speech", not long_, f"lengthen these captions (t1) to the line: {long_}")
    # pacing: the voices leave the film room to breathe, and the ending is heard, then held
    cfg = config(root)["script"] if root else config()["script"]
    spoken = sum(p.end - p.speak for p in placed)
    share = spoken / duration if duration else 0.0
    g.add("speech_leaves_room", share <= cfg["max_speech_share"], f"voices fill {share:.0%} of the film, want at most {cfg['max_speech_share']:.0%}")
    last = max((p.end for p in placed), default=0.0)
    g.add("ending_breathes", not placed or duration - last >= 2.0, f"the last line ends {duration - last:.2f} s before the film does, want 2 s of held ending")
    return g


def suggest_times(script: Script, takes: dict[str, TakeInfo], start: float = 1.0, gap: float = 0.6) -> dict[str, tuple[float, float]]:
    """A first timeline for the spoken lines, back to back from `start`: {id: (t0, t1)}.
    The author moves them to the picture; the gate keeps them honest."""
    out, t = {}, start
    for ln in script.lines:
        tk = takes.get(ln.id)
        if ln.kind in SPOKEN and tk is not None:
            out[ln.id] = (round(t, 2), round(t + tk.speech + 0.25, 2))
            t += tk.speech + gap
    return out


def render_track(root: Path, slug: str, script: Script, tl: Timeline, duration: float, out_wav: Path) -> Path:
    """One mono 48 kHz WAV of the narration, each take at its place, the length of the film."""
    takes = load_manifest(root, slug)
    placed, missing = place(script, tl, takes)
    if missing:
        raise ValueError("; ".join(missing))
    track = np.zeros(int(round(duration * SR)) + 1, dtype=np.float32)
    vdir = voice_dir(root, slug)
    for p in placed:
        y = decode(vdir / p.take.file)
        i = int(round(p.start * SR))
        if i < 0:
            y, i = y[-i:], 0
        j = min(len(track), i + len(y))
        # 8 ms fades so a take never clicks in or out
        f = min(len(y), int(SR * 0.008))
        if f:
            y = y.copy()
            y[:f] *= np.linspace(0, 1, f, dtype=np.float32)
            y[-f:] *= np.linspace(1, 0, f, dtype=np.float32)
        track[i:j] += y[: j - i]
    out_wav.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(out_wav), np.clip(track, -1, 1), SR, subtype="PCM_16")
    return out_wav


def spoken_words(words):
    """A direction can span several alignment tokens, e.g. [like a young boy]."""
    inside = False
    for word, start, end in words:
        if inside or word.startswith("["):
            inside = "]" not in word
            continue
        yield word, start, end


def film_words(script: Script, tl: Timeline, takes: dict[str, TakeInfo]) -> dict[str, list[list]]:
    """{line id: [[word, start, end], ...]} in film time, for lip-sync and caption timing."""
    placed, _ = place(script, tl, takes)
    aligned = {}
    for p in placed:
        if p.take.words:
            words = spoken_words(p.take.words) if tl.sound_version == 2 else p.take.words
            aligned[p.take.id] = [[w, round(p.start + a, 3), round(p.start + b, 3)] for w, a, b in words]
    return aligned
