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
sutradhar/voice), laid at their timeline texts and ducked under the score.
"""

from __future__ import annotations

import importlib.util
import json
import shutil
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
from .documents import load_all, load_doc, read_yaml
from .episode import EpisodeSpec, load_episode
from .gates.picture import visible
from .identity import fingerprint, measured_clashes
from .ledger import load_registry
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
    reg = load_registry(root)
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
    if written or (b and (b.voice or b.wordless)):  # a narrated or wordless film needs its script; a written one is checked anyway
        extra.append(G.gate_script(d["script"], d["research"], b, duration, root) if written else missing("script", "01_story/script.yaml"))
    return _sorted(
        edir,
        b,
        [
            G.gate_brief(d["brief"], reg, led) if d["brief"] else missing("brief", "00_brief.yaml"),
            *extra,
            G.gate_story(d["story"], duration) if d["story"] else missing("story", "01_story/beats.yaml"),
            *_quality_gates(slug, edir, b, duration, led, missing),
            G.gate_bible(d["bible"], reg, slug, LOOKS, d["shots"]) if d["bible"] else missing("bible", "02_bible.yaml"),
            G.gate_art(edir / "03_art", d["bible"]) if d["bible"] else missing("art", "02_bible.yaml"),
            G.gate_shots(d["shots"], duration, d["bible"]) if d["shots"] else missing("shots", "04_shots.yaml"),
            G.gate_timeline(d["timeline"], duration, d["shots"], wordless=bool(b and b.wordless)) if d["timeline"] else missing("timeline", "05_timeline.yaml"),
            *([voice_gate(root, slug, d, duration)] if narrated(root, slug, d) else []),
            *_blocking_gate(root, slug, edir, d, duration),
        ],
    )


def _sorted(edir: Path, b, results: list[G.GateResult]) -> list[G.GateResult]:
    """Sort the checks of a film with a story model into hard checks, defaults it may depart from
    and checks its own requirements decide (sutradhar/quality/defaults.py). A narrated film, or one
    whose model or requirements do not load, keeps every check as it is."""
    from .quality import defaults, load_model, load_requirements

    if not (b and b.wordless):
        return results
    try:
        m, r = load_model(edir), load_requirements(edir)
    except ValueError:
        return results  # the model and requirements gates report it
    return defaults.apply(results, r, model=m is not None and r is not None)


# a film past approval keeps the gates it was approved under
APPROVED = ("produced", "packaged", "uploading", "uploaded", "scheduled", "published", "verified")


def _quality_gates(slug: str, edir: Path, b, duration: float, led, missing) -> list[G.GateResult]:
    """A wordless film's story model (01_story/model.yaml) and its own requirements
    (01_story/requirements.yaml), written by agents from the film's story. A film approved before
    these existed, and still without a model, keeps the gates it was approved under."""
    from .quality import gate_model, gate_requirements, load_model, load_requirements

    if not (b and b.wordless):
        return []
    v = led.video(slug) if led else None
    if v and v.status in APPROVED and not (edir / "01_story" / "model.yaml").exists():
        return []
    out = []
    try:
        m = load_model(edir)
    except ValueError as e:
        g = G.GateResult("model")
        g.add("document_valid", False, str(e))
        return [g, missing("requirements", "01_story/model.yaml (fix it first)")]
    out.append(gate_model(m, duration) if m else missing("model", "01_story/model.yaml"))
    try:
        r = load_requirements(edir)
    except ValueError as e:
        g = G.GateResult("requirements")
        g.add("document_valid", False, str(e))
        return [*out, g]
    if r is None:
        out.append(missing("requirements", "01_story/requirements.yaml"))
    elif m is None:
        out.append(missing("requirements", "01_story/model.yaml (write the model first)"))
    else:
        out.append(gate_requirements(r, m, duration))
    return out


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
    out = _binding_gate(edir, d, b)
    if not d["timeline"]:
        return out  # the timeline gate already fails
    bible = d.get("bible")
    return [G.gate_blocking(b, d["timeline"], d["shots"], duration, load_episode(root, slug).cues, bible.look if bible else None), *out]


def _binding_gate(edir: Path, d: dict, b) -> list[G.GateResult]:
    """For a film with its own requirements: every name they measure is on the stage."""
    from .quality import gate_binding, load_model, load_requirements

    if not (d["brief"] and d["brief"].wordless):
        return []
    try:
        m, r = load_model(edir), load_requirements(edir)
    except ValueError:
        return []  # the model and requirements gates already fail
    return [gate_binding(r, m, b)] if m and r else []


def narrated(root: Path, slug: str, d: dict | None = None) -> bool:
    """Does this film speak (00_brief.yaml voice: true)?"""
    d = d if d is not None else load_all(episode_dir(root, slug))
    b = d.get("brief")
    return bool(b and b.voice)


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
    s.timeline = {**tl.model_dump(), "events": place_sounds(root, spec, tl, adir)}
    mod.compose(s, {**tl.cues, **spec.cues})
    report = s.render(adir / "score_pre.wav", adir / "stems")
    (adir / "score_report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    return report


def place_sounds(root: Path, spec: EpisodeSpec, tl, adir: Path) -> list[dict]:
    """The timeline's events with each sourced sound's gain and pan set from where its source is on
    the stage (sutradhar/quality/placing.py); writes audio/placement.json when any is placed."""
    from . import blocking
    from .quality.placing import place_events, to_place
    from .quality.probe import scene_at

    events = [e.model_dump() for e in tl.events]
    times = to_place(events, tl.space)
    if not times:
        return events
    b = blocking.load(episode_dir(root, spec.slug))
    placed, report = place_events(events, tl.space, scene_at(root, spec.slug, times), b.binds if b else {}, b.groups if b else {})
    adir.mkdir(parents=True, exist_ok=True)
    (adir / "placement.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    return placed


def sound_gate(root: Path, spec: EpisodeSpec, score_report: dict) -> G.GateResult:
    adir = build_dir(root, spec.slug) / "audio"
    pre, _ = sf.read(str(adir / "score_pre.wav"))
    music, _ = sf.read(str(adir / "stems" / "music.wav"))
    edir = episode_dir(root, spec.slug)
    ensemble = load_doc(edir, "bible").identity.music.ensemble
    return G.gate_sound(load_doc(edir, "timeline"), score_report, pre, SR, music=music, ensemble=ensemble)


def build_master(root: Path, spec: EpisodeSpec) -> dict:
    adir = build_dir(root, spec.slug) / "audio"
    src = adir / "score_pre.wav"
    if narrated(root, spec.slug):
        from .voice.assemble import render_track

        d = load_all(episode_dir(root, spec.slug))
        track = render_track(root, spec.slug, d["script"], d["timeline"], spec.duration, adir / "voice.wav")
        premix_voice(src, track, adir / "with_voice.wav", spec.audio.voice_duck_ratio)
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
    brief = load_doc(edir, "brief")
    (sound,) = _sorted(edir, brief, [sound_gate(root, spec, sr)])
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
    _sorted(edir, brief, [pic])
    log(f"      {pinfo['probed_frames']} frames probed; picture gate {'PASS' if pic.passed else 'FAIL'}")
    measured = measured_gate(root, spec)
    if measured:
        log(f"      the film's own requirements: {'PASS' if measured.passed else 'FAIL'}")
    joins = joins_gate(root, spec)
    if joins:
        log(f"      hidden joins: {'PASS' if joins.passed else 'FAIL'}")
    extra = [x for x in (measured, joins) if x]
    results = [*pre, art_gate, sound, pic, *extra]
    if not (pic.passed and art_gate.passed and all(x.passed for x in extra)):
        raise GateFailed("picture gates failed:\n" + G.report_text([art_gate, pic, *extra]))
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


def measured_gate(root: Path, spec: EpisodeSpec) -> G.GateResult | None:
    """The film's own measured requirements (01_story/requirements.yaml), on its stage. None for a
    film without them."""
    from .quality import load_model, load_requirements
    from .quality.probe import handled, measure, scene_facts

    edir = episode_dir(root, spec.slug)
    m, r = load_model(edir), load_requirements(edir)
    if not (m and r) or not any(q.kind == "measure" for q in r.requirements):
        return None
    facts = scene_facts(root, spec.slug)
    out = measure(r, m, facts, spec.duration)
    handled(out.gate, [{"t": s.t, "things": s.things} for s in facts.frames])
    from .quality.quiet import loud_secrets

    tl = read_yaml((edir / "05_timeline.yaml").read_text(encoding="utf-8")) if (edir / "05_timeline.yaml").exists() else {}
    loud = loud_secrets(m, tl.get("events") or [], build_dir(root, spec.slug) / "audio" / "stems", facts)
    out.gate.add("secret_acts_stay_soft", not loud, "; ".join(loud[:4]))
    (build_dir(root, spec.slug) / "measured.json").write_text(json.dumps(out.gate.as_dict(), indent=2, ensure_ascii=False), encoding="utf-8")
    return out.gate


def joins_gate(root: Path, spec: EpisodeSpec) -> G.GateResult | None:
    """Joins the camera hides in the world (`cover`): the thing named must fill the frame in the
    last frame before the jump. None for a film without one."""
    from . import blocking
    from .quality.joins import cover_problems, cover_times
    from .quality.probe import scene_at

    edir = episode_dir(root, spec.slug)
    shots = sorted(load_doc(edir, "shots").shots, key=lambda s: s.start)
    times = cover_times(shots)
    if not times:
        return None
    b = blocking.load(edir)
    bad = cover_problems(shots, scene_at(root, spec.slug, times), b.binds if b else {}, b.groups if b else {})
    g = G.GateResult("joins")
    g.add("covers_fill_the_frame", not bad, "; ".join(bad[:4]))
    return g


def identity_gate(root: Path, spec: EpisodeSpec, mp4: Path) -> tuple[G.GateResult, dict]:
    """Measure the finished film (picture from the video, sound from the score before any voice)
    and compare it with every film already made. Writes output/fingerprint.json, which
    `approve` records in the ledger."""
    fp = fingerprint(mp4, build_dir(root, spec.slug) / "audio" / "score_pre.wav")
    (mp4.parent / "fingerprint.json").write_text(json.dumps(fp), encoding="utf-8")
    g = G.GateResult("identity")
    clashes = measured_clashes(fp, load_registry(root), spec.slug)
    g.add("looks_and_sounds_its_own", not clashes, "; ".join(clashes)[:600])
    return g, fp
