"""The production line. Any failed gate stops the run with its reasons.

    check     every pre-production gate: brief, research, story, script, read-through, bible,
              timeline and (for a narrated film) the takes against the timeline
    make      check -> plan (the director's shots) and its gate -> score and the sound gate ->
              master and the mix gate -> storyboard and the continuity gate -> render ->
              the film measured against the reference films -> QA -> review pack

Outputs (gitignored) go to build/<slug>/:

    film/       episode.json (what film.mjs is timed against), plan.json, storyboard/
    audio/      score_pre.wav, stems/*.wav, master_mix.wav, score and master reports
    output/     <slug>.mp4, captions.srt, captions.json, qa_report.json, contact_sheet.jpg
    review/     REVIEW.md, gates, shots.jpg, beats.jpg, timeline.jpg, cast.png, measures.json

Needs Python (pyproject.toml), Node 22 with the repository's packages (@napi-rs/canvas) and
FFmpeg. A narrated film (00_brief.yaml voice: true) uses the takes in episodes/<slug>/voice/
(the run's voice stage, sutradhar/voice), laid at their timeline texts and ducked under the score.
"""

from __future__ import annotations

import importlib.util
import json
import re
from collections import Counter
from pathlib import Path

import soundfile as sf
import yaml

from . import captions, film
from . import gates as G
from .audio.dsp import SR
from .audio.layered import layered_mix
from .audio.master import master as master_audio
from .audio.score import Score
from .audio.theory import tonic_hz
from .config import config, film_config, format_of
from .documents import load_all, load_doc
from .episode import EpisodeSpec, load_episode
from .ledger import load_registry
from .ledger.model import OUT
from .paths import build_dir, episode_dir, film_dir
from .qa import qa
from .review import review

FINISHED = ("produced", "packaged", *OUT)  # films that exist: a new one is compared with them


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
    fmt = format_of(root, slug).name
    out = [G.gate_brief(b, reg, led, root) if b else missing("brief", "00_brief.yaml")]
    if d["research"] or (b and b.story_id):  # a claimed story is researched before it is written
        out.append(G.gate_research(d["research"], b, root) if d["research"] else missing("research", "01_research/dossier.yaml"))
    out.append(G.gate_story(d["story"], duration, root, fmt) if d["story"] else missing("story", "01_story/beats.yaml"))
    written = d["script"] is not None and bool(d["script"].lines)  # the untouched starter is no script
    words = film.words(root, slug, d["timeline"]) if (b and b.voice and written and d["timeline"]) else {}
    if written or (b and b.voice):  # a narrated film needs its script; a written one is checked anyway
        measured = film.recorded_end(root, slug, d["script"], d["timeline"]) if written and b and b.voice else None
        script_gate = G.gate_script(d["script"], d["research"], b, duration, root, spoken_end=measured) if written else None
        out.append(script_gate or missing("script", "01_story/script.yaml"))
    if written and b and b.voice:  # read through before any voice is recorded
        out.append(G.gate_read_through(d["read_through"], d["script"], root))
    out.append(G.gate_bible(d["bible"], d["story"], root) if d["bible"] else missing("bible", "02_bible.yaml"))
    out.append(library_gate(root)[0])  # the characters the bible casts, before anything is animated
    out.append(G.gate_timeline(d["timeline"], duration, words=words, root=root, fmt=fmt) if d["timeline"] else missing("timeline", "03_timeline.yaml"))
    if narrated(root, slug, d):
        out.append(voice_gate(root, slug, d, duration))
    return [weigh(root, slug, g) for g in out]


def choices(root: Path, slug: str) -> dict[str, str]:
    """The advice this film goes against, and why: `because` in episodes/<slug>/choices.yaml."""
    p = episode_dir(root, slug) / "choices.yaml"
    d = (yaml.safe_load(p.read_text(encoding="utf-8")) or {}) if p.exists() else {}
    return {str(k): str(v or "").strip() for k, v in (d.get("because") or {}).items()}


def weigh(root: Path, slug: str, g: G.GateResult) -> G.GateResult:
    """The gate with the film's own reasons laid beside it. A reason that cannot count fails it."""
    why = choices(root, slug)
    bad = [f"{k} is not advice, so no reason sets it aside: fix the film" for k in why if k not in G.ADVICE]
    bad += [f"{k}: say why in a sentence, what this film gains by it" for k, v in why.items() if k in G.ADVICE and len(v) < G.MIN_REASON]
    if bad:
        g.add("choices_say_why", False, "; ".join(bad))
    g.reasons = {k: v for k, v in why.items() if len(v) >= G.MIN_REASON}
    return g


def worn_rules(root: Path) -> list[str]:
    """Advice that three films or more went against: the rule may be wrong, and is put to the owner."""
    n = Counter(k for f in (root / "episodes").glob("*/choices.yaml") for k in choices(root, f.parent.name) if k in G.ADVICE)
    return sorted(k for k, films in n.items() if films >= 3)


def look(root: Path, slug: str) -> dict:
    """What a viewer would know a film by: its first and last line, where it opens, its colours."""
    d = load_all(episode_dir(root, slug))
    lines = [ln for ln in d["script"].lines if ln.text.strip()] if d["script"] else []
    told = [ln.text for ln in lines if ln.kind != "framing"] or [ln.text for ln in lines]
    f = episode_dir(root, slug) / "film.mjs"
    first = re.search(r"place:\s*['\"](\w+)", f.read_text(encoding="utf-8")) if f.exists() else None
    sets = {p.id: p.set for p in d["bible"].places} if d["bible"] else {}
    return {
        "slug": slug,
        "opening": told[0] if told else "",
        "closing": lines[-1].text if lines else "",
        "place": sets.get(first.group(1), "") if first else "",
        "palette": d["bible"].palette if d["bible"] else [],
    }


def fresh_gate(root: Path, slug: str) -> G.GateResult:
    """This film beside the last few the channel made (topics.recent_window)."""
    led = _ledger(root)
    films = [v for v in led.videos if v.slug != slug and v.status in FINISHED and (episode_dir(root, v.slug) / "film.mjs").exists()] if led else []
    films.sort(key=lambda v: v.approved_at)
    recent = films[-config(root)["topics"]["recent_window"] :]
    return weigh(root, slug, G.gate_fresh(look(root, slug), [look(root, v.slug) for v in recent]))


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
        g.add("documents_exist", False, "a narrated film needs 01_story/script.yaml and 03_timeline.yaml")
        return g
    return gate_voice_fit(d["script"], d["timeline"], load_manifest(root, slug), duration, root)


def _ledger(root: Path):
    """The ledger if this tree has one; a broken ledger stops the check rather than passing it."""
    from .ledger import Ledger

    return Ledger.load(root) if (root / "ledger" / "videos.yaml").exists() else None


def status(root: Path, slug: str, duration: float) -> dict:
    return {"slug": slug, "stages": {r.stage: {"passed": r.passed, "failures": r.failures()} for r in check(root, slug, duration)}}


# ------------------------------------------------------------------ sound
def build_score(root: Path, spec: EpisodeSpec) -> dict:
    """Run the episode's score.py compose(s, cues) and render the pre-master WAV and stems. The
    score hears the director's plan (s.shots), so make the plan first."""
    edir = episode_dir(root, spec.slug)
    adir = build_dir(root, spec.slug) / "audio"
    mod_spec = importlib.util.spec_from_file_location(f"episode_score_{spec.slug}", edir / "score.py")
    mod = importlib.util.module_from_spec(mod_spec)
    mod_spec.loader.exec_module(mod)
    if not hasattr(mod, "compose"):
        raise GateFailed(f"{edir / 'score.py'} must define compose(s, cues)")
    tl = film.anchored_timeline(root, spec.slug)
    bible = load_doc(edir, "bible")
    s = Score(spec.duration, spec.seed, tonic=tonic_hz(bible.music.tonic))
    s.timeline = tl.model_dump()
    s.mode = bible.music.mode
    plan = film_dir(root, spec.slug) / "plan.json"
    s.shots = json.loads(plan.read_text(encoding="utf-8"))["shots"] if plan.exists() else []
    mod.compose(s, {**tl.cues, **spec.cues})
    report = s.render(adir / "score_pre.wav", adir / "stems")
    report["cuts"] = [b.model_dump() for b in tl.bridges]
    (adir / "score_report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    return report


def sound_gate(root: Path, spec: EpisodeSpec, score_report: dict) -> G.GateResult:
    adir = build_dir(root, spec.slug) / "audio"
    pre, _ = sf.read(str(adir / "score_pre.wav"))
    bed, music, effects = (sf.read(str(adir / "stems" / f"{k}.wav"))[0] for k in ("bed", "music", "effects"))
    edir = episode_dir(root, spec.slug)
    ensemble = load_doc(edir, "bible").music.ensemble
    tl = load_doc(edir, "timeline")
    g = G.gate_sound(score_report, pre, SR, background=bed + music, effects=effects, ensemble=ensemble)
    from .gates.continuity import check_score

    check_score(g, tl, score_report)
    return weigh(root, spec.slug, g)


def mix_gate(root: Path, spec: EpisodeSpec, score_report: dict) -> G.GateResult:
    """The cut checks on the finished, mastered mix with its voices, and whether each line
    stands clear of the score under it."""
    adir = build_dir(root, spec.slug) / "audio"
    mix, sr = sf.read(str(adir / "master_mix.wav"))
    bed, _ = sf.read(str(adir / "bed.wav"))
    voice = sf.read(str(adir / "voice_mixed.wav"))[0] if narrated(root, spec.slug) else None
    g = G.gate_mix(mix, sr, voice=voice, bed=bed)
    from .gates.continuity import check_mix

    check_mix(g, load_doc(episode_dir(root, spec.slug), "timeline"), score_report, adir, mix)
    return weigh(root, spec.slug, g)


def build_master(root: Path, spec: EpisodeSpec) -> dict:
    adir = build_dir(root, spec.slug) / "audio"
    tl = load_doc(episode_dir(root, spec.slug), "timeline")
    script = load_doc(episode_dir(root, spec.slug), "script") if narrated(root, spec.slug) else None
    src = layered_mix(root, spec, script, adir, tl)
    res = master_audio(src, adir / "master_mix.wav", spec.master.lufs, spec.master.true_peak)
    (adir / "master_report.json").write_text(json.dumps(res, indent=2), encoding="utf-8")
    return res


# ------------------------------------------------------------------ picture
def library_gate(root: Path) -> tuple[G.GateResult, dict]:
    """The whole cast library: every character described, marked, locked and unlike the others."""
    rep = film.library(root)
    return G.gate_cast(rep, "library"), rep


def cast_gate(root: Path, slug: str) -> tuple[G.GateResult, dict]:
    """The film's own cast: every puppet the library's design, recognisable, unlike the others."""
    rep = film.cast(root, slug)
    return weigh(root, slug, G.gate_cast(rep, "cast")), rep


def plan_gate(root: Path, slug: str) -> tuple[G.GateResult, dict]:
    """The director's plan for film.mjs, and whether it is paced and varied like the references."""
    p = film.plan(root, slug)
    bible = load_doc(episode_dir(root, slug), "bible")
    return weigh(root, slug, G.gate_plan(p, film_config(root, slug)["film"], {x.id for x in bible.places} if bible else None)), p


def action_gate(root: Path, slug: str) -> G.GateResult:
    """What the characters do, checked on every frame without drawing one."""
    return weigh(root, slug, G.gate_action(film.facts(root, slug)))


def continuity_gate(root: Path, slug: str, shots: list[dict]) -> tuple[G.GateResult, dict]:
    """The storyboard, and whether everyone the story and the narration put in a moment is seen."""
    d = load_all(episode_dir(root, slug))
    board = film.storyboard(root, slug, shots)
    g = G.gate_continuity(
        board["stills"], d["story"], d["bible"], film.script_lines(root, slug), format_of(root, slug), film_config(root, slug)["film"]["max_frame_ms"]
    )
    return weigh(root, slug, g), board


def render_gate(root: Path, slug: str, mp4: Path) -> tuple[G.GateResult, dict]:
    """The finished film measured the way a viewer feels it, against the reference films."""
    m = G.measure(str(mp4), format_of(root, slug).size)
    return weigh(root, slug, G.gate_render(m, film_config(root, slug)["film"]["reference"])), m


# ------------------------------------------------------------------ the whole film
def _stop(name: str, results: list[G.GateResult]) -> None:
    failed = [r for r in results if not r.passed]
    if failed:
        raise GateFailed(f"{name} failed:\n" + G.report_text(failed))


def make(root: Path, slug: str, *, skip_render: bool = False, workers: int = 4, log=print) -> dict:
    spec = load_episode(root, slug)
    log(f"[1/8] pre-production gates  {slug}")
    pre = check(root, slug, spec.duration)
    _stop("pre-production gates", pre)
    log("[2/8] the cast and the director's plan")
    cast_g, cast = cast_gate(root, slug)
    log(f"      {len(cast['figures'])} characters; cast gate {'PASS' if cast_g.passed else 'FAIL'}")
    _stop("cast gate", [cast_g])
    plan_g, plan = plan_gate(root, slug)
    log(f"      {len(plan['shots'])} shots; plan gate {'PASS' if plan_g.passed else 'FAIL'}")
    fresh = fresh_gate(root, slug)
    _stop("plan gate", [plan_g, fresh])
    action = action_gate(root, slug)
    log(f"      every frame's actions; action gate {'PASS' if action.passed else 'FAIL'}")
    _stop("action gate", [action])
    log("[3/8] score")
    sr = build_score(root, spec)
    sound = sound_gate(root, spec, sr)
    log(f"      {len(sr['events'])} labelled events; sound gate {'PASS' if sound.passed else 'FAIL'}")
    _stop("sound gate", [sound])
    log("[4/8] master")
    mr = build_master(root, spec)
    mixed = mix_gate(root, spec, sr)
    log(f"      {mr['lufs']} LUFS, {mr['true_peak_dbtp']} dBTP; mix gate {'PASS' if mixed.passed else 'FAIL'}")
    _stop("mix gate", [mixed])
    log("[5/8] storyboard")
    cont, board = continuity_gate(root, slug, plan["shots"])
    log(f"      {board['sheet']}; continuity gate {'PASS' if cont.passed else 'FAIL'}")
    _stop("continuity gate", [cont])
    tl = film.anchored_timeline(root, slug)
    captions.write(tl, build_dir(root, slug) / "output", words=film.words(root, slug, tl))
    results = [*pre, cast_g, plan_g, fresh, action, sound, mixed, cont]
    result = {"score": sr, "master": mr, "storyboard": board["sheet"], "gates": [r.as_dict() for r in results]}
    if skip_render:
        return result
    log("[6/8] render")
    mp4 = film.render(root, slug, workers=workers)
    log(f"      {mp4}")
    log("[7/8] the film against the reference films")
    rend, measures = render_gate(root, slug, mp4)
    log(f"      motion {measures['motion_median']}, still {measures['still_share']}; render gate {'PASS' if rend.passed else 'FAIL'}")
    results.append(rend)
    log("[8/8] QA and review pack")
    rep = qa(spec, mp4)
    for k, ok in rep["checks"].items():
        log(f"      {'PASS' if ok else 'FAIL'}  {k}")
    rv = review(root, spec, mp4, results, measures)
    log(f"      review pack: {rv}")
    result.update(mp4=str(mp4), qa=rep, review=str(rv), measures=measures, gates=[r.as_dict() for r in results])
    _stop("render gate", [rend])
    return result
