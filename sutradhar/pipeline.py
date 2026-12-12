"""The production line: gates -> score -> sound gate -> master -> composition -> art and
storyboard -> picture gate -> preview -> render -> QA -> review pack. Any failed gate stops
the run with its reasons. Outputs (gitignored) go to build/<slug>/:

    audio/          score_pre.wav, stems/*.wav, master_mix.wav, score and master reports
    composition/    the mounted HyperFrames project
    preview/        contact sheet of the snapshot frames
    output/         <slug>.mp4, captions.srt, qa_report.json, contact_sheet.jpg
    review/         REVIEW.md, gates, shot sheet, action strips, faces, timeline

Needs Python (see pyproject.toml), Node 22 with the repo's HyperFrames and its headless
Chrome, and FFmpeg. No database. Narration is optional: a narrated film (00_brief.yaml voice:
true) uses the takes in episodes/<slug>/voice/ (made by the run's voice stage, see
sutradhar/voice), laid at their timeline texts and ducked under the score. A captioned film
with one spoken line names its committed take in episode.yaml audio.voice_from, and the
pipeline places it; audio.voice can still point at one finished WAV.
"""

from __future__ import annotations

import importlib.util
import json
import shutil
import subprocess
from pathlib import Path

import soundfile as sf
from PIL import Image

from . import captions
from . import gates as G
from .art import make_art, storyboard
from .audio.dsp import SR
from .audio.master import master as master_audio
from .audio.master import premix_voice
from .audio.score import Score
from .audio.theory import tonic_hz
from .composition import mount
from .documents import load_all, load_doc
from .episode import EpisodeSpec, load_episode
from .gates.picture import visible
from .identity import fingerprint, measured_clashes
from .paths import LOOKS, build_dir, episode_dir
from .qa import qa
from .render import preview, probe, render
from .review import review

FRAME = 1 / 30


class GateFailed(RuntimeError):
    pass


# ------------------------------------------------------------------ pre-production
def check(root: Path, slug: str, duration: float) -> list[G.GateResult]:
    """Every pre-production gate in order. A missing document is a failed gate."""
    edir = episode_dir(root, slug)
    d = load_all(edir)
    reg = G.load_registry(root)
    led = _ledger(root)

    def missing(stage: str, f: str) -> G.GateResult:
        g = G.GateResult(stage)
        g.add("document_exists", False, f"{f} is missing")
        return g

    b = d["brief"]
    extra = []
    if d["research"] or (b and b.story_id):  # a catalog story is researched before it is written
        extra.append(G.gate_research(d["research"], b, root) if d["research"] else missing("research", "01_research/dossier.yaml"))
    written = d["script"] is not None and bool(d["script"].lines)  # the untouched starter is no script
    if written or (b and b.voice):  # a narrated film needs its script; a written one is checked anyway
        extra.append(G.gate_script(d["script"], d["research"], b, duration, root) if written else missing("script", "01_story/script.yaml"))
    return [
        G.gate_brief(d["brief"], reg, led) if d["brief"] else missing("brief", "00_brief.yaml"),
        *extra,
        G.gate_story(d["story"], duration) if d["story"] else missing("story", "01_story/beats.yaml"),
        G.gate_bible(d["bible"], reg, slug, LOOKS, d["shots"]) if d["bible"] else missing("bible", "02_bible.yaml"),
        G.gate_art(edir / "03_art", d["bible"]) if d["bible"] else missing("art", "02_bible.yaml"),
        G.gate_shots(d["shots"], duration, d["bible"]) if d["shots"] else missing("shots", "04_shots.yaml"),
        G.gate_timeline(d["timeline"], duration, d["shots"]) if d["timeline"] else missing("timeline", "05_timeline.yaml"),
        *([voice_gate(root, slug, d, duration)] if narrated(root, slug, d) else []),
        *_blocking_gate(root, slug, edir, d, duration),
    ]


def _blocking_gate(root: Path, slug: str, edir: Path, d: dict, duration: float) -> list:
    """The blocking gate, for a film built on the scene kit (one with 06_blocking.yaml)."""
    from . import blocking

    try:
        b = blocking.load(edir)
    except ValueError as e:
        g = G.GateResult("blocking")
        g.add("document_valid", False, str(e))
        return [g]
    if b is None:
        return []
    if not d["timeline"]:
        return []  # the timeline gate already fails
    bible = d.get("bible")
    return [G.gate_blocking(b, d["timeline"], d["shots"], duration, load_episode(root, slug).cues, bible.look if bible else None)]


def narrated(root: Path, slug: str, d: dict | None = None) -> bool:
    """Does this film speak from takes (brief voice: true and no single WAV in episode.yaml)?"""
    d = d if d is not None else load_all(episode_dir(root, slug))
    b = d.get("brief")
    if not (b and b.voice):
        return False
    try:
        a = load_episode(root, slug).audio
        return not (a.voice or a.voice_from)
    except FileNotFoundError:
        return True


def voice_gate(root: Path, slug: str, d: dict, duration: float) -> G.GateResult:
    from .voice.assemble import gate_voice_fit
    from .voice.takes import load_manifest

    if not (d.get("script") and d.get("timeline")):
        g = G.GateResult("voice")
        g.add("documents_exist", False, "a narrated film needs 01_story/script.yaml and 05_timeline.yaml")
        return g
    return gate_voice_fit(d["script"], d["timeline"], load_manifest(root, slug), duration, root)


def _ledger(root: Path):
    """The ledger if this tree has one; a broken ledger stops the check rather than passing it."""
    from .ledger import Ledger

    return Ledger.load(root) if (root / "ledger" / "catalog.yaml").exists() else None


def status(root: Path, slug: str, duration: float) -> dict:
    return {"slug": slug, "stages": {r.stage: {"passed": r.passed, "failures": r.failures()} for r in check(root, slug, duration)}}


# ------------------------------------------------------------------ sound
def build_score(root: Path, spec: EpisodeSpec) -> dict:
    """Run the episode's score.py compose(s, cues) and render the pre-master WAV and stems."""
    edir = episode_dir(root, spec.slug)
    adir = build_dir(root, spec.slug) / "audio"
    mod_spec = importlib.util.spec_from_file_location(f"episode_score_{spec.slug}", edir / "score.py")
    mod = importlib.util.module_from_spec(mod_spec)
    mod_spec.loader.exec_module(mod)
    if not hasattr(mod, "compose"):
        raise GateFailed(f"{edir / 'score.py'} must define compose(s, cues)")
    tl = load_doc(edir, "timeline")
    bible = load_doc(edir, "bible")
    s = Score(spec.duration, spec.seed, tonic=tonic_hz(bible.identity.music.tonic))
    s.timeline = tl.model_dump()
    mod.compose(s, {**tl.cues, **spec.cues})
    report = s.render(adir / "score_pre.wav", adir / "stems")
    (adir / "score_report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    return report


def sound_gate(root: Path, spec: EpisodeSpec, score_report: dict) -> G.GateResult:
    adir = build_dir(root, spec.slug) / "audio"
    pre, _ = sf.read(str(adir / "score_pre.wav"))
    music, _ = sf.read(str(adir / "stems" / "music.wav"))
    edir = episode_dir(root, spec.slug)
    ensemble = load_doc(edir, "bible").identity.music.ensemble
    return G.gate_sound(load_doc(edir, "timeline"), score_report, pre, SR, music=music, ensemble=ensemble)


def place_take(root: Path, spec: EpisodeSpec, out: Path) -> Path:
    """episode.yaml audio.voice_from: the committed take, paced and placed on the film's
    timeline as a 48 kHz stereo WAV as long as the film. The same FFmpeg step every time."""
    from .voice.takes import file_sha256, load_manifest, voice_dir

    vf = spec.audio.voice_from
    t = load_manifest(root, spec.slug).get(vf.take)
    if t is None:
        raise FileNotFoundError(f"audio.voice_from names take {vf.take!r}, which is not in voice/manifest.json")
    src = voice_dir(root, spec.slug) / t.file
    if not src.exists():
        raise FileNotFoundError(f"take {src.name} is missing: `python -m sutradhar voice restore {spec.slug}` fetches it again")
    if t.sha256 and file_sha256(src) != t.sha256:
        raise RuntimeError(f"take {src.name} is not the approved file: `python -m sutradhar voice restore {spec.slug}` fetches it again")
    ms = round(vf.at * 1000)
    chain = ([f"atempo={vf.tempo:g}"] if vf.tempo != 1.0 else []) + [f"adelay={ms}|{ms}", "apad"]
    out.parent.mkdir(parents=True, exist_ok=True)
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(src), "-af", ",".join(chain)]
    cmd += ["-t", f"{spec.duration:g}", "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(out)]
    r = subprocess.run(cmd, capture_output=True, encoding="utf-8", errors="replace")
    if r.returncode != 0:
        raise RuntimeError(f"placing take {vf.take} failed: {r.stderr.strip()[-300:]}")
    return out


def build_master(root: Path, spec: EpisodeSpec) -> dict:
    adir = build_dir(root, spec.slug) / "audio"
    src = adir / "score_pre.wav"
    if not spec.audio.voice and narrated(root, spec.slug):
        from .voice.assemble import render_track

        d = load_all(episode_dir(root, spec.slug))
        track = render_track(root, spec.slug, d["script"], d["timeline"], spec.duration, adir / "voice.wav")
        premix_voice(src, track, adir / "with_voice.wav", spec.audio.voice_duck_ratio)
        src = adir / "with_voice.wav"
    elif spec.audio.voice_from:
        voice = place_take(root, spec, adir / "voice_from.wav")
        premix_voice(src, voice, adir / "with_voice.wav", spec.audio.voice_duck_ratio)
        src = adir / "with_voice.wav"
    elif spec.audio.voice:
        voice = (episode_dir(root, spec.slug) / spec.audio.voice).resolve()
        if not voice.exists():
            raise FileNotFoundError(f"voice file not found: {voice}")
        premix_voice(src, voice, adir / "with_voice.wav", spec.audio.voice_duck_ratio)
        src = adir / "with_voice.wav"
    res = master_audio(src, adir / "master_mix.wav", spec.master.lufs, spec.master.true_peak)
    (adir / "master_report.json").write_text(json.dumps(res, indent=2), encoding="utf-8")
    return res


# ------------------------------------------------------------------ picture
def picture_gate(root: Path, spec: EpisodeSpec, comp: Path, step: float = 0.2) -> tuple[G.GateResult, dict]:
    """Probe every `step` s, with frames through the key takes (for visibility), plus every
    frame through each key action (for pose pops) and every contact frame, then judge."""
    d = load_all(episode_dir(root, spec.slug))
    sl, tl = d["shots"], d["timeline"]
    tmp = comp.parent / "_probe"
    if tmp.exists():
        shutil.rmtree(tmp)
    coarse = [round(k * step, 4) for k in range(int(spec.duration / step))]
    key_ids = {s.id for s in sl.shots if s.key}
    key_times = [t for t in coarse if any(s.id in key_ids and s.start <= t < s.end for s in sl.shots)]
    data_k = probe(root, comp, times=key_times, shots_dir=tmp)
    fine = {round(a.t0 + i * FRAME, 4) for a in tl.key_actions for i in range(int((a.t1 - a.t0) / FRAME) + 1)} | set(coarse)
    fine = sorted(fine | {round(e.t, 4) for e in tl.events if e.target})
    data_f = probe(root, comp, times=fine)
    pr = {f"{fr['t']:.4f}": fr for fr in data_f["frames"]}
    frames = {}
    for fr, png in zip(data_k["frames"], sorted(tmp.glob("f_*.png")), strict=True):
        frames[f"{fr['t']:.4f}"] = Image.open(png).convert("RGB")
        pr.setdefault(f"{fr['t']:.4f}", fr)
    g = G.gate_picture(pr, frames, sl, tl, camera_track=data_f.get("cameraTrack") or [], story=d.get("story"), look=d["bible"].look if d.get("bible") else None)
    shutil.rmtree(tmp)
    # where every visible face is, so the review pack can show the acting up close
    faces = {
        k: [{"id": s["id"], "head": s["headC"], "r": s["headR"]} for s in fr.get("subjects", []) if visible(s) and s.get("face", 1)] for k, fr in pr.items()
    }
    (comp.parent / "faces.json").write_text(json.dumps(faces), encoding="utf-8")
    return g, {"probed_frames": len(pr), "visibility_frames": len(frames)}


# ------------------------------------------------------------------ the whole film
def make(root: Path, slug: str, *, skip_render: bool = False, workers: int = 4, log=print) -> dict:
    spec = load_episode(root, slug)
    edir = episode_dir(root, slug)
    log(f"[1/9] pre-production gates  {slug}")
    pre = [r for r in check(root, slug, spec.duration) if r.stage != "art"]  # art is judged once it is made (step 5)
    if not all(r.passed for r in pre):
        raise GateFailed("pre-production gates failed:\n" + G.report_text(pre))
    log("[2/9] score")
    sr = build_score(root, spec)
    sound = sound_gate(root, spec, sr)
    log(f"      {len(sr['events'])} labelled events; sound gate {'PASS' if sound.passed else 'FAIL'}")
    if not sound.passed:
        raise GateFailed("sound gate failed:\n" + G.report_text([sound]))
    log("[3/9] master")
    mr = build_master(root, spec)
    log(f"      {mr['lufs']} LUFS, {mr['true_peak_dbtp']} dBTP")
    log("[4/9] composition")
    comp = mount(root, spec)
    captions.write(load_doc(edir, "timeline"), build_dir(root, slug) / "output")
    log("[5/9] art (colour script, model sheet, style frames) and storyboard")
    art = make_art(root, spec, comp)
    board = storyboard(root, spec, comp)
    art_gate = G.gate_art(edir / "03_art", load_doc(edir, "bible"))
    log(f"      {art['style_frames']} style frames, {board.name}; art gate {'PASS' if art_gate.passed else 'FAIL'}")
    log("[6/9] picture gate (probe)")
    pic, pinfo = picture_gate(root, spec, comp)
    log(f"      {pinfo['probed_frames']} frames probed; picture gate {'PASS' if pic.passed else 'FAIL'}")
    results = [*pre, art_gate, sound, pic]
    if not (pic.passed and art_gate.passed):
        raise GateFailed("picture gates failed:\n" + G.report_text([art_gate, pic]))
    log("[7/9] preview")
    sheet = preview(root, spec)
    result = {"score": sr, "master": mr, "preview": str(sheet), "gates": [r.as_dict() for r in results]}
    if skip_render:
        return result
    log("[8/9] render")
    mp4 = render(root, spec, workers=workers)
    log(f"      {mp4}")
    log("[9/9] QA and review pack")
    rep = qa(spec, mp4)
    for k, ok in rep["checks"].items():
        log(f"      {'PASS' if ok else 'FAIL'}  {k}")
    ident, fp = identity_gate(root, spec, mp4)
    log(f"      identity gate {'PASS' if ident.passed else 'FAIL'}")
    results.append(ident)
    rv = review(root, spec, mp4, results)
    log(f"      review pack: {rv}")
    result.update(mp4=str(mp4), qa=rep, review=str(rv), fingerprint=fp)
    if not ident.passed:
        raise GateFailed("identity gate failed: the film looks or sounds like one already made:\n" + G.report_text([ident]))
    return result


def identity_gate(root: Path, spec: EpisodeSpec, mp4: Path) -> tuple[G.GateResult, dict]:
    """Measure the finished film (picture from the video, sound from the score before any voice)
    and compare it with every film already made. Writes output/fingerprint.json, which
    `approve` records in the ledger."""
    fp = fingerprint(mp4, build_dir(root, spec.slug) / "audio" / "score_pre.wav")
    (mp4.parent / "fingerprint.json").write_text(json.dumps(fp), encoding="utf-8")
    g = G.GateResult("identity")
    clashes = measured_clashes(fp, G.load_registry(root), spec.slug)
    g.add("looks_and_sounds_its_own", not clashes, "; ".join(clashes)[:600])
    return g, fp
