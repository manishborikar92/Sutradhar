"""Sound continuity evidence: levels across transitions and bridges, every cue heard, and
the delivered video's sync with its mix, in film seconds and stereo RMS dBFS."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import correlate

from ..audio.dsp import SR, samples
from ..audio.score import rms_db
from .sound import breaks


def transition_levels(x, at):
    def level(start, end):
        return rms_db(x[max(0, samples(at + start)) : samples(at + end)])

    return dict(
        before=level(-0.3, 0),
        after=level(0, 0.3),
        floor=min(level(i / 10, (i + 1) / 10) for i in range(-10, 15) if 0 <= at + i / 10 and at + (i + 1) / 10 <= len(x) / SR),
    )


def bridge_errors(tl, score):
    """Each sound the timeline carries across a cut is placed there, and heard on both sides of it."""
    return [
        f"{b.t}: {b.kind} {b.sound}"
        for b in tl.bridges
        if not any(
            k["kind"] == b.kind and abs(k["t"] - b.t) < 0.001 and k["sound"] == b.sound and k["start"] < b.t < k["end"] and min(k["before"], k["after"]) > -65
            for k in score["bridges"]
        )
    ]


def heard(tl, score):
    """The timeline's events whose sound the channel keeps: (id, sound, time)."""
    silent = set(score["unheard"])
    every = [(e.id or f"{e.type}-{i}", e.material or e.type, e.t) for i, e in enumerate(tl.events)]
    return [e for e in every if f"{e[1]}@{round(e[2], 3)}" not in silent]


def check_score(g, tl, score):
    errors = bridge_errors(tl, score)
    g.add("bridges_audible", not errors, str(errors))
    want, actual = heard(tl, score), [k for k in score["events"] if k["what"].startswith("foley:")]
    bad = [
        k["id"]
        for k, (ident, sound, t) in zip(actual, want, strict=False)
        if (k["id"], k["sound"]) != (ident, sound)
        # The first 4 ms are the attack leading into the intended contact.
        or abs(k["t"] + 0.004 - t) > 0.0155
        or k["source_db"] - k["rendered_db"] > 15
        or max(k["trace_db"], default=-120) < -70
    ]
    g.add("cue_transients_survive", not bad and len(actual) == len(want), f"missing or suppressed cues {bad or [w[0] for w in want]}")


def check_mix(g, tl, score, adir, mix):
    dialogue = json.loads((adir / "dialogue_report.json").read_text(encoding="utf8"))

    def read(name):
        return sf.read(adir / "mixed" / f"{name}.wav", dtype="float32")[0]

    failures = []
    warnings = []
    x = read("effects")
    for cue in dialogue["cues"]:
        start = samples(cue["strongest_window"])
        cue["bus_db"] = rms_db(x[start : start + samples(0.02)] * dialogue["scale"])
        if min(cue["bus_db"], cue["post_db"]) < -68:
            failures.append(cue["id"])
        if cue["voice_db"] - cue["post_db"] > 24:
            warnings.append(f"{cue['id']} under speech")
    g.add("post_mix_effects", not failures and len(dialogue["cues"]) >= len(heard(tl, score)), str(failures))
    bed = sf.read(adir / "bed.wav", dtype="float32")[0]
    cuts = [dict(**b.model_dump(), mix=transition_levels(mix, b.t), bed=transition_levels(bed, b.t)) for b in tl.bridges]
    lines = dialogue["lines"]
    for line in lines:
        if abs(line["adjusted_db"] + 19) > 5:
            warnings.append(f"{line['id']} expressive level {line['adjusted_db']} dBFS")
    report = dict(
        cuts=cuts,
        cues=dialogue["cues"],
        lines=lines,
        warnings=warnings,
        checks=g.as_dict(),
        pauses=score["pauses"],
        unheard=score["unheard"],
    )
    (adir / "continuity.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf8")


def alignment(ref, x, at):
    start = max(0, samples(at - 1.5))
    stop = min(len(ref), len(x), samples(at + 1.5))
    a, b = [y[start:stop].mean(axis=1) for y in (ref, x)]
    c = correlate(b, a, mode="full")
    return dict(t=at, offset_samples=int(np.argmax(c)) - len(a) + 1, correlation=round(float(c.max() / max(1e-10, np.linalg.norm(a) * np.linalg.norm(b))), 5))


def delivery(mp4: Path, adir, score):
    """Test the delivered AAC independently, including complete 100 ms windows."""
    ref = sf.read(adir / "master_mix.wav", dtype="float32")[0]
    pcm = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(mp4), "-map", "0:a:0", "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"])
    x = np.frombuffer(pcm, dtype="<f4").reshape(-1, 2)
    n = min(len(x), len(ref))
    if n < SR:
        return {"encoded_audio_present": False}, {}
    if abs(len(x) - len(ref)) > 1024:
        # A truncated stream may have no samples at the later alignment probes.
        return {"aac_length": False}, {"frames": len(x), "expected_frames": len(ref)}
    w = samples(0.1)
    a, b = [y[: n // w * w].reshape(n // w, -1) for y in (ref, x)]
    delta = 10 * np.log10((np.mean(a * a, 1) + 1e-12) / (np.mean(b * b, 1) + 1e-12))
    missing = [i / 10 for i in np.flatnonzero((abs(delta) > 6) & (np.maximum(np.mean(a * a, 1), np.mean(b * b, 1)) > 1e-7))]
    checks = [alignment(ref, x, t) for t in [1.0, *[k["t"] for k in score["cuts"]], len(ref) / SR - 1]]
    mono_loss = rms_db(x) - rms_db(x.mean(axis=1))
    fails = breaks(x, SR, stay_s=0.2)
    return {
        "aac_length": True,
        "aac_sync": all(abs(k["offset_samples"]) <= 48 and k["correlation"] > 0.95 for k in checks),
        "aac_envelope": not missing,
        "aac_continuity": not fails,
        "mono_compatible": mono_loss <= 4.5,
        "aac_unclipped": bool(np.max(abs(x)) < 1),
    }, dict(
        alignment=checks,
        mono_loss_db=round(mono_loss, 2),
        mismatches=missing,
        failures=fails,
        frames=len(x),
        cuts=[dict(**c, levels=transition_levels(x, c["t"])) for c in score["cuts"]],
    )
