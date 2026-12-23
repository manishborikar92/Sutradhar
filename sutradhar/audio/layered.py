"""Dialogue and stems. All times refer to the untrimmed film clock."""

from __future__ import annotations

import hashlib
import json

import numpy as np
import soundfile as sf
from scipy.ndimage import gaussian_filter1d

from ..config import config
from ..voice.assemble import place
from ..voice.takes import decode, load_manifest, voice_dir
from .dialogue import clarity, de_ess, place_in_rooms, room_keys, speech_spans
from .dsp import SR, db, samples, seed
from .score import rms, rms_db


def level_take(x):
    """Estimate level from active syllables without penalising pauses."""
    w = samples(0.05)
    n = len(x) // w
    if not n:
        return rms_db(x)
    levels = 10 * np.log10(np.mean(x[: n * w].reshape(n, w) ** 2, axis=1) + 1e-12)
    return float(np.median(levels[levels > levels.max() - 16]))


def lift_quiet_words(x, level):
    """A slow, bounded upward compressor. Ignore silence and isolated breaths."""
    w = samples(0.05)
    power = np.mean(np.pad(x, (0, (-len(x)) % w)).reshape(-1, w) ** 2, axis=1)
    local = 10 * np.log10(gaussian_filter1d(power, 1.5) + 1e-12)
    lift = np.clip((level - local - 2) * 0.65, 0, 5) * np.clip((local - level + 24) / 8, 0, 1)
    gains = gaussian_filter1d(lift, 1.3)
    return x * db(np.interp(np.arange(len(x)), (np.arange(len(gains)) + 0.5) * w, gains))


def dialogue_track(root, spec, script, tl, adir):
    a = spec.audio
    takes = load_manifest(root, spec.slug)
    rows, missing = place(script, tl, takes)
    if missing:
        raise ValueError(str(missing))
    who = {line.id: line.who for line in script.lines}
    n = samples(spec.duration)
    mono = np.zeros(n)
    speaker_dir = adir / "speakers"
    speaker_dir.mkdir(exist_ok=True)
    report = []
    for i, speaker in enumerate(sorted({who[p.take.id] for p in rows})):
        track = np.zeros(n)
        for p in rows:
            k = p.take
            if who[k.id] != speaker:
                continue
            path = voice_dir(root, spec.slug) / k.file
            if k.sha256 and hashlib.sha256(path.read_bytes()).hexdigest() != k.sha256:
                raise ValueError(f"changed take: {k.id}")
            x = clarity(decode(path).astype(float), a.voice_clarity)
            x, _ = de_ess(x, a.de_ess_db)
            level = level_take(x)
            if level < -65:
                raise ValueError(f"empty speech: {k.id}")
            # Partial correction retains whispered and emphatic performances.
            trim = np.clip((-19 - level) * 0.63, -4, 5) + a.speaker_trim_db.get(speaker, 0) + a.line_trim_db.get(k.id, 0)
            trim = float(np.clip(trim, -6, 8))
            x = lift_quiet_words(x, level) * db(trim)
            f = min(len(x) // 2, samples(0.008))
            if f:
                x[:f] *= np.linspace(0, 1, f)
                x[-f:] *= np.linspace(1, 0, f)
            start = samples(p.start)
            if start < 0 or p.end > spec.duration:
                raise ValueError(f"voice out of bounds: {k.id}")
            track[start : start + len(x)] += x[: n - start]
            report.append(
                dict(
                    id=k.id,
                    speaker=speaker,
                    start=p.speak,
                    end=p.end,
                    active_db=round(level, 2),
                    gain_db=round(trim, 2),
                    adjusted_db=round(level + trim, 2),
                    track=i,
                )
            )
        sf.write(speaker_dir / f"{i:02}.wav", track, SR, subtype="FLOAT")
        mono += track
    sf.write(adir / "voice.wav", mono, SR, subtype="FLOAT")
    seed(spec.seed + 17)
    keys = room_keys(a.voice_rooms, tl.cues)
    return place_in_rooms(mono, keys, xfade=0.75).astype("float32"), sorted(report, key=lambda r: r["start"])


def between_lines(n, spans, lift_db, over_s=1.6):
    """How far the background rises while nobody speaks: slowly, by a little, never a dip."""
    at = 100  # drawn at 100 Hz
    talk = np.zeros(n // (SR // at) + 2)
    for a, b in spans:
        talk[int(a * at) : int(np.ceil(b * at))] = 1
    k = np.hanning(int(over_s * at) | 1)
    quiet = 1 - np.convolve(np.pad(talk, len(k) // 2, mode="edge"), k / k.sum(), "valid")
    return db(lift_db * np.interp(np.arange(n) / SR * at, np.arange(len(quiet)), quiet))


def layered_mix(root, spec, script, adir, tl=None):
    """Lay the narration over the score at one fixed distance: the background is set once for the whole
    film and rises a little between lines. Nothing ducks, so nothing pumps. Writes each track as it
    stands in the mix, and their sum."""
    mix = config()["sound"]
    n = samples(spec.duration)
    if script is None:
        voice = np.zeros((n, 2), dtype="float32")
        lines, spans = [], []
    else:
        voice, lines = dialogue_track(root, spec, script, tl, adir)
        spans = speech_spans(sf.read(adir / "voice.wav", dtype="float32")[0])
    out = adir / "mixed"
    out.mkdir(exist_ok=True)
    stems = {}
    for name in ("bed", "music", "effects"):
        x, sr = sf.read(adir / "stems" / f"{name}.wav", dtype="float32")
        if sr != SR or x.shape != voice.shape:
            raise ValueError(f"duration or format mismatch in {name}")
        stems[name] = x
    gain = 1.0
    if spans:
        talk = np.zeros(n, bool)
        for a, b in spans:
            talk[samples(a) : samples(b)] = True
        gain = rms(voice[talk]) * db(-mix["voice_over_background_db"]) / rms((stems["bed"] + stems["music"])[talk])
        rise = between_lines(n, spans, mix["lift_between_lines_db"])[:, None]
        stems["bed"], stems["music"] = stems["bed"] * rise, stems["music"] * rise
    stems = {k: (x * gain).astype("float32") for k, x in stems.items()}
    bed = sum(stems.values())
    peak = float(np.max(np.abs(bed + voice)))
    scale = 0.94 / max(0.94, peak)
    for old in out.glob("*.wav"):
        old.unlink()  # a track of an earlier mix is no part of this one
    for name, x in stems.items():
        sf.write(out / f"{name}.wav", x, SR, subtype="FLOAT")
    for name, x in (("voice_mixed", voice), ("bed", bed), ("with_voice", voice + bed)):
        sf.write(adir / f"{name}.wav", x * scale, SR, subtype="FLOAT")
    # Follow each effect alone through the mix, independent of what sounds with it.
    level = 20 * np.log10(gain * scale)
    score = json.loads((adir / "score_report.json").read_text(encoding="utf-8"))
    cues = []
    for event in score["events"]:
        if "trace_db" not in event:
            continue
        post = np.array(event["trace_db"]) + level
        peak_i = int(np.argmax(post))
        t = samples(event["start"]) + peak_i * samples(0.02)
        cues.append(
            dict(
                id=event["id"],
                sound=event["sound"],
                time=event["t"] + 0.004,
                strongest_window=round(t / SR, 3),
                post_db=round(float(post.max()), 2),
                voice_db=rms_db(voice[t : t + samples(0.02)] * scale),
            )
        )
    rep = dict(lines=lines, speech=spans, background_gain_db=round(20 * float(np.log10(gain)), 2), scale=scale, peak=peak, cues=cues)
    (adir / "dialogue_report.json").write_text(json.dumps(rep, indent=2, ensure_ascii=False), encoding="utf8")
    return adir / "with_voice.wav"
