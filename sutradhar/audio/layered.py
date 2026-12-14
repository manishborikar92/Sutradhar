"""Version 2 dialogue and stems. All times refer to the untrimmed film clock."""

from __future__ import annotations

import hashlib
import json

import numpy as np
import soundfile as sf
from scipy.ndimage import gaussian_filter1d

from ..voice.assemble import place
from ..voice.takes import decode, load_manifest, voice_dir
from .dialogue import _fir_band, clarity, clearing_dip, de_ess, place_in_rooms, room_keys
from .dsp import SR, db, hp, samples, seed
from .duck import duck_envelope, speech_spans
from .score import rms_db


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


def ride(n, spans):
    # Compute slow automation at 100 Hz, hold through breaths and interpolate.
    grid = duck_envelope(n // 480 + 2, spans, 100, lead=0.24, release=0.88)
    return np.interp(np.arange(n) / 480, np.arange(len(grid)), grid).astype("float32")


def layered_mix(root, spec, tl, script, adir):
    """Write independent post-automation tracks and the exact pre-master sum."""
    a = spec.audio
    n = samples(spec.duration)
    if script is None:
        voice = np.zeros((n, 2), dtype="float32")
        lines = []
    else:
        voice, lines = dialogue_track(root, spec, script, tl, adir)
    # Key the faders from dry speech so room tails never trigger a new dip.
    spans = speech_spans(sf.read(adir / "voice.wav", dtype="float32")[0], bridge=0.72) if lines else []
    env = ride(n, spans)
    out = adir / "mixed"
    out.mkdir(exist_ok=True)
    music_depth = a.voice_duck_db if "voice_duck_db" in a.model_fields_set else 4.5
    depths = {
        "music": music_depth,
        "music_room": music_depth * 0.6,
        "sfx": music_depth * a.duck_effects,
        "story": 0.45,
        "ambience": a.ambience_duck_db,
        "reverb": 1.0,
    }
    fixed = np.zeros_like(voice)
    music = np.zeros_like(voice)
    for name, depth in depths.items():
        path = adir / "stems" / f"{name}.wav"
        x, sr = sf.read(path, dtype="float32")
        if sr != SR or x.shape != voice.shape:
            raise ValueError(f"duration or format mismatch in {name}")
        x = hp(x, 28, 2).astype("float32")
        x *= db(-depth * env)[:, None]
        if name in ("music", "music_room"):
            music += x
        else:
            sf.write(out / f"{name}.wav", x, SR, subtype="FLOAT")
            fixed += x
    # Remove energy only where accompaniment competes with the voice.
    # Linear phase, delay compensated. The full-band room and Foley stay stable.
    if spans:
        dip = clearing_dip(voice, fixed + music, speech_spans(voice), a.voice_clear_db, a.voice_clear_max_db)
        # Keep the fader smooth at the edges of overlapping spans.
        dip = np.interp(np.arange(n) / 480, np.arange(len(dip[::480])), gaussian_filter1d(dip[::480], 3)).astype("float32")
        gain = db(-dip) - 1
        for c in range(2):
            music[:, c] += _fir_band(music[:, c], 250, 3900) * gain
    else:
        dip = np.zeros_like(env)
    bed = fixed + music
    peak = float(np.max(np.abs(bed + voice)))
    scale = 0.94 / max(0.94, peak)
    sf.write(out / "music.wav", music, SR, subtype="FLOAT")
    for name, x in (("voice_mixed", voice), ("bed", bed), ("with_voice", voice + bed)):
        sf.write(adir / f"{name}.wav", x * scale, SR, subtype="FLOAT")
    # Retain the cue-specific trace through each fader, independent of other simultaneous effects.
    score = json.loads((adir / "score_report.json").read_text())
    cues = []
    for event in score["events"]:
        if "trace_db" not in event:
            continue
        trace = np.array(event["trace_db"])
        starts = samples(event["start"]) + np.arange(len(trace)) * samples(0.02)
        post = trace - depths[event["bus"]] * env[starts] + 20 * np.log10(scale)
        peak_i = int(np.argmax(post))
        t = int(starts[peak_i])
        cues.append(
            dict(
                id=event["id"],
                sound=event["sound"],
                bus=event["bus"],
                time=event["t"] + 0.004,
                strongest_window=round(t / SR, 3),
                post_db=round(float(post.max()), 2),
                voice_db=rms_db(voice[t : t + samples(0.02)] * scale),
                loss_db=round(event["source_db"] - event["rendered_db"], 2),
            )
        )
    rep = dict(
        lines=lines,
        speech=spans,
        depth_db=depths,
        scale=scale,
        peak=peak,
        selective_cut_db=round(float(dip.max()), 2),
        cues=cues,
        automation=[dict(t=i, depth=round(float(env[i * SR]), 3), presence_cut=round(float(dip[i * SR]), 2)) for i in range(0, n // SR)],
    )
    (adir / "dialogue_report.json").write_text(json.dumps(rep, indent=2, ensure_ascii=False), encoding="utf8")
    return adir / "with_voice.wav"
