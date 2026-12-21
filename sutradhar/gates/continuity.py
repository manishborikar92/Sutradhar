"""Sound continuity evidence: levels across transitions and bridges, holes in the programme and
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
from .sound import abrupt_cuts, dead_air, fast_falls, sound_settings, stops_while_ringing


def transition_levels(x, at):
    def level(start, end):
        return rms_db(x[max(0, samples(at + start)) : samples(at + end)])

    return dict(
        before=level(-0.3, 0),
        after=level(0, 0.3),
        floor=min(level(i / 10, (i + 1) / 10) for i in range(-10, 15) if 0 <= at + i / 10 and at + (i + 1) / 10 <= len(x) / SR),
    )


def holes(x, exceptions=(), threshold=35):
    """Deep sustained dips relative to the local programme. Ignore leading and final fades."""
    n = samples(0.1)
    power = np.mean(x[: len(x) // n * n].reshape(len(x) // n, -1) ** 2, axis=1)
    levels = 10 * np.log10(power + 1e-12)
    out = []
    for i in range(10, len(levels) - 20):
        peak = min(max(levels[max(0, i - 20) : i]), max(levels[i + 4 : i + 20]))
        if peak - max(levels[i : i + 4]) > threshold and not any(a - 0.1 <= i / 10 <= b for a, b in exceptions):
            if not out or i / 10 - out[-1] > 0.4:
                out.append(i / 10)
    return out


def bridge_errors(tl, score):
    actual = score["bridges"]
    errors = []
    beds = {k["name"] for k in score["environments"]}

    def strength(name, t):
        if name not in beds:
            return 0
        total = 0.0
        for layer in score["environments"]:
            if layer["name"] == name:
                times, values = zip(*layer["points"], strict=True)
                total += layer["gain"] * np.interp(t, times, values)
        return total

    for section in tl.sections:
        if section.environment not in beds:
            errors.append(f"{section.id}: missing {section.environment}")
    for b in tl.bridges:
        if b.kind == "carry":
            ok = min(strength(b.sound, b.t + dt) for dt in (-0.1, 0, 0.1)) > 0
        elif b.kind == "crossfade":
            parts = b.sound.split(" to ")
            ok = len(parts) == 2 and strength(parts[0], b.t - 0.1) > strength(parts[0], b.t) > 0 and strength(parts[1], b.t + 0.1) > strength(parts[1], b.t) > 0
        else:
            ok = any(
                k["kind"] == b.kind
                and abs(k["t"] - b.t) < 0.001
                and k["sound"] == b.sound
                and k["start"] < b.t < k["end"]
                and min(k["before"], k["after"]) > -65
                for k in actual
            )
        if not ok:
            errors.append(f"{b.t}: {b.kind} {b.sound}")
    return errors


def check_score(g, tl, score, adir):
    errors = bridge_errors(tl, score)
    g.add("bridges_audible", not errors, str(errors))
    g.add("no_hard_stops", not any(k["cut"] for k in score["hushes"]) and list(map(tuple, score["silences"])) == tl.silences, "unexpected or hard silence")
    x = sf.read(adir / "stems/story.wav", dtype="float32")[0]
    stops = stops_while_ringing(x, SR)
    g.add("story_effects_ring_out", not stops, str(stops))
    actual = [k for k in score["events"] if "id" in k]
    bad = [
        k["id"]
        for i, k in enumerate(actual)
        if i >= len(tl.events)
        or (k["id"], k["sound"]) != (tl.events[i].id or f"{tl.events[i].type}-{i}", tl.events[i].material or tl.events[i].type)
        # The first 4 ms are the attack leading into the intended contact.
        or abs(k["t"] + 0.004 - tl.events[i].t) > 0.0155
        or k["source_db"] - k["rendered_db"] > 15
        or max(k["trace_db"], default=-120) < -70
    ]
    g.add("cue_transients_survive", not bad and len(actual) == len(tl.events), f"missing or suppressed cues {bad}")


def check_mix(g, tl, score, adir, mix):
    dialogue = json.loads((adir / "dialogue_report.json").read_text(encoding="utf8"))

    def read(name):
        return sf.read(adir / "mixed" / f"{name}.wav", dtype="float32")[0]

    failures = []
    warnings = []
    for bus in ("sfx", "story"):
        x = read(bus)
        for cue in dialogue["cues"]:
            if cue["bus"] != bus:
                continue
            start = samples(cue["strongest_window"])
            level = rms_db(x[start : start + samples(0.02)] * dialogue["scale"])
            cue["bus_db"] = level
            if min(level, cue["post_db"]) < -68 or cue["loss_db"] > 15:
                failures.append(cue["id"])
            if cue["voice_db"] - cue["post_db"] > 18:
                warnings.append(f"{cue['id']} under speech")
    g.add("post_mix_effects", not failures and len(dialogue["cues"]) == len(tl.events), str(failures))
    bed = sf.read(adir / "bed.wav", dtype="float32")[0]
    amb = read("ambience")
    dips = holes(bed, tl.silences)
    g.add("no_background_holes", not dips, str(dips))
    cuts = [
        dict(**b.model_dump(), mix=transition_levels(mix, b.t), bed=transition_levels(bed, b.t), environment=transition_levels(amb, b.t)) for b in tl.bridges
    ]
    losses = [c["t"] for c in cuts if c["environment"]["floor"] < -65 and not any(a <= c["t"] <= b for a, b in tl.silences)]
    g.add("environment_continuous", not losses, str(losses))
    lines = dialogue["lines"]
    for line in lines:
        if abs(line["adjusted_db"] + 19) > 5:
            warnings.append(f"{line['id']} expressive level {line['adjusted_db']} dBFS")
    depths = dialogue["depth_db"]
    g.add("bounded_ducking", depths["music"] <= 6 and depths["sfx"] <= 3 and depths["ambience"] <= 2, str(depths))
    report = dict(
        cuts=cuts,
        cues=dialogue["cues"],
        lines=lines,
        warnings=warnings,
        exceptions=tl.silence_reasons,
        checks=g.as_dict(),
        pauses=score["pauses"],
        depth_db=depths,
        selective_cut_db=dialogue["selective_cut_db"],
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
    holes_at = holes(x, score["silences"])
    fails = dead_air(x, SR) + abrupt_cuts(x, SR, stay_s=0.2) + fast_falls(x, SR, sound_settings().get("max_fall_db_per_s", 90))
    return {
        "aac_length": True,
        "aac_sync": all(abs(k["offset_samples"]) <= 48 and k["correlation"] > 0.95 for k in checks),
        "aac_envelope": not missing,
        "aac_continuity": not fails and not holes_at,
        "mono_compatible": mono_loss <= 4.5,
        "aac_unclipped": bool(np.max(abs(x)) < 1),
    }, dict(
        alignment=checks,
        mono_loss_db=round(mono_loss, 2),
        mismatches=missing,
        dropouts=holes_at,
        failures=fails,
        frames=len(x),
        cuts=[dict(**c, levels=transition_levels(x, c["t"])) for c in score["cuts"]],
    )
