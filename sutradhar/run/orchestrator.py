"""`python -m sutradhar run`: one film from idea to an approved video, stage by stage.

    preflight  tools, disk, ledger, kill switch, branch, voice budget
    ideate     the best available story for variety (skipped when a story is named)
    claim      the story is taken in the ledger; the episode folder is scaffolded
    research   01_research/dossier.yaml passes the research gate
    script     01_story/script.yaml passes the script gate (narrated films, or when written)
    voice      a take per spoken line (ElevenLabs), cached in episodes/<slug>/voice/
    plan       beats, bible, shots and timeline pass their gates
    animate    scene.js and score.py are written
    make       gates, sound, picture, render, QA and the review pack
    review     every line of review/REVIEW.md ticked; approve records the film in the ledger
    package    07_release.yaml passes the release gate; build/<slug>/release is built
    publish    auto: upload privately, scheduled public at the next free daily slot
    sync       auto: the ledger is brought in step with the channel

Stages that need writing (the dossier, the script, the scene) do not write themselves: the run
stops with status "needs_author", names the file to write and the RUNBOOK section, and the
agent or person writes it and runs the same command again. Each stage is kept done for the
inputs it ran on (state.json), so a run stopped or killed anywhere resumes without repeating
paid work. A stage whose gate still fails after run.max_repairs fixes parks the episode as
failed in the ledger.

Modes: offline ends at an approved film. Semi also packages it. Only auto can buy missing
takes during a run. Auto also publishes (when
ledger/control.yaml publishing is on; dry_run rehearses it) and commits and pushes the episode
and the ledger to the configured git branch (`main`).
"""

from __future__ import annotations

import re
import subprocess
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path

from .. import pipeline as P
from ..config import config
from ..documents import load_all
from ..episode import load_episode
from ..gates import report_text
from ..ledger import Ledger, LedgerError, now, rank
from ..ledger.model import LIVE
from ..paths import STARTER, build_dir, episode_dir
from ..review import ReviewError, approve, record_approval
from .preflight import preflight
from .state import STAGES, Lock, RunState, hash_inputs, load_state, save_state

MODES = ("offline", "semi", "auto")
EXIT = {"done": 0, "needs_author": 3, "blocked": 2, "failed": 2}


@dataclass
class Outcome:
    status: str  # done, skipped, needs_author, blocked, failed
    message: str = ""
    write: list[str] = field(default_factory=list)  # files to write or fix, relative to the repository
    failures: list[str] = field(default_factory=list)
    repair: bool = False  # a gate failed on an authored document: counts toward run.max_repairs
    outputs: dict = field(default_factory=dict)


@dataclass
class Ctx:
    root: Path
    slug: str
    state: RunState
    mode: str
    workers: int = 4
    log: object = print

    @property
    def edir(self) -> Path:
        return episode_dir(self.root, self.slug)

    def rel(self, name: str) -> str:
        return f"episodes/{self.slug}/{name}"


# ------------------------------------------------------------------ stages
def _preflight(c: Ctx) -> Outcome:
    brief = _docs(c).get("brief")
    voice_chars = config(c.root)["voice"]["default_chars_per_video"] if c.mode == "auto" and brief and brief.voice else 0
    g = preflight(c.root, mode=c.mode, voice_chars=voice_chars)
    if g.passed:
        return Outcome("done", "ready")
    return Outcome("blocked", "pre-flight checks failed", failures=g.failures())


def _claim(c: Ctx) -> Outcome:
    led = Ledger.load(c.root)
    v = led.video(c.slug)
    if not (v and v.story_id == c.state.story_id and v.status in LIVE):
        try:
            led.claim(c.state.story_id, c.slug, by=c.state.run_id, mode=c.mode)
        except LedgerError as e:
            return Outcome("blocked", str(e))
    v = led.video(c.slug)
    if v.status == "claimed":
        led.progress(c.slug, "in_production", f"run {c.state.run_id}")
    led.save()
    fresh = not (c.edir / "00_brief.yaml").exists()
    _scaffold(c, led.stories[c.state.story_id].title_en)
    msg = f"{c.state.story_id} claimed as {c.slug}"
    if fresh:
        narrated, why = _choose_voice(c)
        msg += f"; {'narrated' if narrated else 'captioned'} ({why})"
    return Outcome("done", msg, outputs={"story": c.state.story_id})


def _choose_voice(c: Ctx) -> tuple[bool, str]:
    """A new film is narrated when the run may spend and the voice account can pay for it and is
    licensed for the channel; otherwise it is a captioned film. Reads the account, spends nothing."""
    if c.mode != "auto":
        return False, f"{c.mode} runs spend nothing"
    from .. import voice as V

    r = V.status(c.root, needed_chars=config(c.root)["voice"]["default_chars_per_video"])
    if r.ok:
        f = c.edir / "00_brief.yaml"
        f.write_text(re.sub(r"^voice: false", "voice: true", f.read_text(encoding="utf-8"), count=1, flags=re.M), encoding="utf-8")
    return r.ok, r.reason


def _scaffold(c: Ctx, title: str) -> None:
    """Copy the starter's files that the episode does not have yet; never overwrite."""
    for src in STARTER.rglob("*"):
        if src.is_dir() or "__pycache__" in src.parts:
            continue
        dst = c.edir / src.relative_to(STARTER)
        if dst.exists():
            continue
        dst.parent.mkdir(parents=True, exist_ok=True)
        text = src.read_text(encoding="utf-8")
        if src.suffix == ".yaml":
            text = text.replace("starter", c.slug)
        if src.name == "00_brief.yaml":
            text = re.sub(r'^story_id: ""', f"story_id: {c.state.story_id}", text, flags=re.M)
            text = re.sub(r'^topic: ""', f"topic: {_yaml_str(title)}", text, flags=re.M)
        if src.name == "dossier.yaml":
            text = re.sub(r'^story_id: ""', f"story_id: {c.state.story_id}", text, flags=re.M)
        dst.write_text(text, encoding="utf-8")


def _yaml_str(s: str) -> str:
    return '"' + s.replace("\\", "\\\\").replace('"', '\\"') + '"'


def _research(c: Ctx) -> Outcome:
    d = _docs(c)
    f = c.rel("01_research/dossier.yaml")
    dos = d.get("research")
    if dos is None or not dos.facts:
        return Outcome("needs_author", "research the story and quote the sources", write=[f])
    if dos.verdict == "drop":
        led = Ledger.load(c.root)
        led.progress(c.slug, "failed", f"research dropped the story: {dos.why}")
        led.judge("dropped", c.state.story_id, "", dos.why or "the sources do not support a film", by=c.state.run_id)
        led.save()
        return Outcome("failed", f"research dropped {c.state.story_id}: {dos.why}")
    from ..gates import gate_research

    g = gate_research(dos, d.get("brief"), c.root)
    return Outcome("done", "research gate passed") if g.passed else Outcome("needs_author", "fix the dossier", [f], g.failures(), repair=True)


def _script(c: Ctx) -> Outcome:
    d = _docs(c)
    f = c.rel("01_story/script.yaml")
    brief, sc = d.get("brief"), d.get("script")
    written = sc is not None and bool(sc.lines)
    if not written and not (brief and brief.voice):
        return Outcome("skipped", "no narration: the script is optional")
    if not written:
        return Outcome("needs_author", "write every line the film says, each resting on dossier facts", write=[f])
    from ..gates import gate_script

    g = gate_script(sc, d.get("research"), brief, brief.duration if brief else 0, c.root)
    if not g.passed:
        return Outcome("needs_author", "fix the script", [f], g.failures(), repair=True)
    if not (brief and brief.voice):
        return Outcome("done", "script gate passed")
    from ..gates import gate_read_through

    rt = c.rel("01_story/read_through.yaml")
    r = gate_read_through(d.get("read_through"), sc, c.root)
    if r.passed:
        return Outcome("done", "script gate and read-through passed")
    why = "read the script through as its story editor, as a newcomer would hear it, before any voice is recorded; change the script where a question reads no"
    return Outcome("needs_author", why, [rt, f], r.failures(), repair=d.get("read_through") is not None)


def _voice(c: Ctx) -> Outcome:
    """Make or reuse a take for every spoken line. Offline runs never spend: they pass only
    when every take already exists (made earlier, or imported)."""
    from .. import voice as V
    from ..voice import takes as T

    d = _docs(c)
    brief, sc = d.get("brief"), d.get("script")
    if not (brief and brief.voice):
        return Outcome("skipped", "no narration")
    if sc is None:
        return Outcome("needs_author", "a narrated film needs its script", write=[c.rel("01_story/script.yaml")])
    p = T.plan(c.root, c.slug, sc)
    if p.make:
        cost, cap = T.credits(p.chars, c.root), int(config(c.root)["elevenlabs"].get("film_credit_budget", 0))
        if cap and cost > cap:
            why = f"the takes would cost about {cost} credits, over the film's {cap}: narrow the story to one incident and cut lines, never speed them up"
            return Outcome("needs_author", why, [c.rel("01_story/script.yaml")], [why], repair=True)
        if c.mode != "auto":
            return Outcome(
                "blocked",
                f"{len(p.make)} lines need takes ({p.chars} characters, about {cost} credits). {c.mode} runs spend nothing. "
                f"Import existing recordings or, with spending approval, run `python -m sutradhar voice make {c.slug} --spend`. "
                "For a captioned film set voice: false in 00_brief.yaml.",
            )
        ready = V.status(c.root, needed_chars=p.chars)
        if not ready.ok:
            return Outcome("blocked", f"narration cannot be made: {ready.reason}; set voice: false in 00_brief.yaml for a captioned film")
        try:
            res = T.synthesize(c.root, c.slug, sc, V.ElevenLabs.from_env(c.root), budget=ready.usage.left, log=c.log)
        except V.VoiceError as e:
            return Outcome("blocked", f"narration failed: {e}")
        c.state.add_cost("voice_chars", res.chars_spent)
        save_state(c.edir, c.state)
        if res.problems:
            why = "takes fail the voice check after retakes: rewrite the lines or change the voice settings"
            return Outcome("needs_author", why, [c.rel("01_story/script.yaml")], res.problems, repair=True)
        takes = res.takes
    else:
        takes = T.load_manifest(c.root, c.slug)
        bad = [x for t in takes.values() for x in T.check(t, c.root)]
        if bad:
            return Outcome("needs_author", "a take fails the voice check: replace it or rewrite the line", [c.rel("voice/manifest.json")], bad, repair=True)
    speech = sum(t.speech for t in takes.values())
    return Outcome("done", f"{len(takes)} takes, {speech:.1f} s of speech", outputs={"lines": len(takes), "speech_s": round(speech, 2)})


PLAN_DOCS = ("00_brief.yaml", "01_story/beats.yaml", "02_bible.yaml", "04_shots.yaml", "05_timeline.yaml")


def _plan(c: Ctx) -> Outcome:
    spec = load_episode(c.root, c.slug)
    rs = [r for r in P.check(c.root, c.slug, spec.duration) if r.stage in ("brief", "story", "bible", "shots", "timeline", "voice")]
    if all(r.passed for r in rs):
        return Outcome("done", "brief, story, bible, shots and timeline pass")
    bad = [r for r in rs if not r.passed]
    files = {"brief": PLAN_DOCS[0], "story": PLAN_DOCS[1], "bible": PLAN_DOCS[2], "shots": PLAN_DOCS[3], "timeline": PLAN_DOCS[4], "voice": PLAN_DOCS[4]}
    write = [c.rel(files[r.stage]) for r in bad]
    authored = any(not _is_starter(c, files[r.stage]) for r in bad)
    return Outcome("needs_author", "write or fix the pre-production documents", write, report_text(bad).splitlines(), repair=authored)


def _animate(c: Ctx) -> Outcome:
    # a film is blocked in 06_blocking.yaml and drawn by the scene kit (the starter scene.js);
    # a film whose scene.js draws everything itself needs no blocking
    todo = [n for n in ("06_blocking.yaml", "score.py") if _is_starter(c, n)]
    if "06_blocking.yaml" in todo and not _is_starter(c, "scene.js"):
        todo.remove("06_blocking.yaml")
    if todo:
        return Outcome("needs_author", "block the scene (06_blocking.yaml) and write the score for this film", write=[c.rel(n) for n in todo])
    bad = [r for r in P.check(c.root, c.slug, load_episode(c.root, c.slug).duration) if r.stage == "blocking" and not r.passed]
    if bad:
        return Outcome("needs_author", "fix the blocking", [c.rel("06_blocking.yaml")], report_text(bad).splitlines(), repair=True)
    return Outcome("done", "the blocking, scene and score are written")


def _make(c: Ctx) -> Outcome:
    t0 = time.monotonic()
    try:
        res = P.make(c.root, c.slug, workers=c.workers, log=lambda *a: None)
    except P.GateFailed as e:
        return Outcome(
            "needs_author", "a production gate failed", [c.rel("06_blocking.yaml"), c.rel("scene.js"), c.rel("score.py")], str(e).splitlines()[1:], repair=True
        )
    c.state.add_cost("renders", 1)
    c.state.add_cost("render_seconds", time.monotonic() - t0)
    qa = res.get("qa", {})
    if not qa.get("passed"):
        fails = [k for k, ok in qa.get("checks", {}).items() if not ok]
        return Outcome("needs_author", "QA failed on the render", [c.rel("06_blocking.yaml"), c.rel("scene.js")], fails, repair=True)
    return Outcome("done", "rendered, QA passed, review pack built", outputs={"video": str(_mp4(c).relative_to(c.root))})


def _review(c: Ctx) -> Outcome:
    mp4, rdir = _mp4(c), build_dir(c.root, c.slug) / "review"
    try:
        rec = approve(rdir, mp4)
    except ReviewError as e:
        return Outcome(
            "needs_author",
            "watch the film and the review sheets, fix what fails, tick every line",
            write=[str((rdir / "REVIEW.md").relative_to(c.root))],
            failures=[str(e)],
        )
    entry = record_approval(c.root, c.slug, rec)
    return Outcome("done", "approved and recorded in the ledger", outputs={"sha256": rec["sha256"], "ledger": entry})


def _package(c: Ctx) -> Outcome:
    """Check 07_release.yaml and build the release folder (no network, nothing spent)."""
    if c.mode == "offline":
        return Outcome("skipped", "offline runs end at an approved film")
    from ..publish import release as R

    f = c.rel(R.RELEASE_FILE)
    if not (c.edir / R.RELEASE_FILE).exists():
        src = STARTER / R.RELEASE_FILE
        (c.edir / R.RELEASE_FILE).write_text(src.read_text(encoding="utf-8"), encoding="utf-8")
    try:
        from ..publish import thumbnail as TH

        r = R.load_release(c.root, c.slug)
        if r is not None and r.thumbnail is not None:
            rep = TH.load_report(c.root, c.slug)
            if not rep or rep.get("spec") != TH.spec_hash(r.thumbnail):
                TH.render(c.root, c.slug, r)
        man = R.build(c.root, c.slug, load_episode(c.root, c.slug).duration)
    except R.ReleaseError as e:
        lines = str(e).splitlines()
        fresh = _is_starter(c, R.RELEASE_FILE)
        why = "write the release text (Hinglish titles, description, keywords, pinned comment, tags, hashtags, thumbnail)"
        return Outcome("needs_author", why, [f], lines[1:] or lines, repair=not fresh)
    except TH.ThumbnailError as e:
        return Outcome("needs_author", "fix the thumbnail plan", [f], [str(e)], repair=True)
    except ValueError as e:
        return Outcome("needs_author", "fix the release text", [f], [str(e)], repair=True)
    return Outcome("done", "release folder built", outputs={"marker": man["marker"]})


def _publish(c: Ctx) -> Outcome:
    """auto runs upload privately and schedule at the next free daily slot; a dry run (control
    publishing: dry_run) checks everything that needs no upload and says what it would send."""
    if c.mode != "auto":
        return Outcome("skipped", f"{c.mode} runs stop before publishing: `python -m sutradhar youtube publish {c.slug}` publishes it")
    from ..publish import publisher as PB
    from ..publish.youtube import AuthError, QuotaError, YouTube, YouTubeError

    led = Ledger.load(c.root)
    mode = PB.publishing_mode(led)
    if mode == "off":
        return Outcome("skipped", "publishing is off in ledger/control.yaml")
    try:
        if mode == "dry_run":
            p = PB.plan(c.root, c.slug)
            return Outcome("done", f"dry run: would upload {p['title']!r} privately, public at {p['publish_at']}", outputs={"dry_run": p})
        rec = PB.publish(c.root, c.slug, YouTube.from_env(c.root), log=c.log)
    except (AuthError, QuotaError) as e:
        return Outcome("blocked", str(e))
    except (PB.PublishError, YouTubeError) as e:
        return Outcome("blocked", f"publishing stopped: {e}")
    return Outcome("done", f"scheduled: {rec.get('url')} goes public at {rec.get('publish_at')}", outputs={"youtube": rec})


def _sync(c: Ctx) -> Outcome:
    """Bring the ledger in step with the channel (reads only). A failure here never fails the film."""
    if c.mode != "auto":
        return Outcome("skipped", "only auto runs read the channel")
    from ..publish import publisher as PB
    from ..publish.youtube import YouTube, YouTubeError

    if PB.publishing_mode(Ledger.load(c.root)) != "on":
        return Outcome("skipped", "publishing is not on")
    try:
        rep = PB.sync(c.root, YouTube.from_env(c.root))
    except (PB.PublishError, YouTubeError) as e:
        return Outcome("done", f"channel not checked: {e}")
    return Outcome("done", "; ".join(rep["changes"]) or "the ledger matches the channel", outputs=rep)


STAGE_FUNCS = {
    "preflight": _preflight,
    "claim": _claim,
    "research": _research,
    "script": _script,
    "voice": _voice,
    "plan": _plan,
    "animate": _animate,
    "make": _make,
    "review": _review,
    "package": _package,
    "publish": _publish,
    "sync": _sync,
}


# ------------------------------------------------------------------ inputs
def stage_inputs(c: Ctx, name: str) -> str | None:
    """The hash a done stage is kept for; None for stages that run once (ideate, claim) or
    every time (preflight)."""
    e = c.edir
    files = {
        "research": [e / "01_research/dossier.yaml", e / "00_brief.yaml"],
        "script": [e / "01_story/script.yaml", e / "01_research/dossier.yaml", e / "00_brief.yaml"],
        "voice": [e / "01_story/script.yaml", e / "episode.yaml", e / "00_brief.yaml", e / "voice"],
        "plan": [e / f for f in PLAN_DOCS] + [e / "01_research/dossier.yaml", e / "01_story/script.yaml"],
        "animate": [e / "06_blocking.yaml", e / "scene.js", e / "score.py"],
        "make": _episode_files(c) + [c.root / "engine", c.root / "config.yaml", *sorted((c.root / "sutradhar").rglob("*.py"))],
        "review": [_mp4(c), build_dir(c.root, c.slug) / "review" / "REVIEW.md"],
        "package": [e / "07_release.yaml", e / "01_research/dossier.yaml", e / "01_story/script.yaml", e / "00_brief.yaml", _mp4(c)],
        "publish": [c.root / "ledger" / "control.yaml", build_dir(c.root, c.slug) / "release" / "manifest.json"],
    }.get(name)
    if files is None:
        return None
    h = hash_inputs(files)
    return _voice_keys(c, h) if name == "voice" else h


def _voice_keys(c: Ctx, h: str) -> str:
    """The voice stage also depends on the voice settings in config.yaml, through each line's
    request key: a changed voice or model makes the stage run again (and only the changed
    takes are paid for)."""
    import hashlib

    from ..voice.takes import requests

    sc = _docs(c).get("script")
    keys = ",".join(r.key for r in requests(sc, c.root)) if sc else ""
    return hashlib.sha256(f"{h}|{keys}".encode()).hexdigest()[:16]


def _episode_files(c: Ctx) -> list[Path]:
    skip = {"state.json", ".run.lock", "03_art", "__pycache__", "07_release.yaml", "metadata.md", "metadata.json"}
    return sorted(p for p in c.edir.iterdir() if p.name not in skip and not p.name.startswith(".state.")) if c.edir.exists() else []


# ------------------------------------------------------------------ helpers
def _docs(c: Ctx) -> dict:
    try:
        return load_all(c.edir) if c.edir.exists() else {}
    except ValueError:
        return {}


def _mp4(c: Ctx) -> Path:
    return build_dir(c.root, c.slug) / "output" / f"{c.slug}.mp4"


def _is_starter(c: Ctx, name: str) -> bool:
    """Is the episode's file still the starter's (or missing)?"""
    f, s = c.edir / name, STARTER / name
    if not f.exists():
        return True
    if not s.exists():
        return False
    want = s.read_text(encoding="utf-8").replace("starter", c.slug)
    return f.read_text(encoding="utf-8") == want


def _free_slug(led: Ledger, story_id: str, root: Path) -> str:
    base, n = story_id[:50], 2
    slug = base
    while led.video(slug) or episode_dir(root, slug).exists():
        slug, n = f"{base}-{n}", n + 1
    return slug


def _result(c: Ctx, stage: str, out: Outcome) -> dict:
    st = c.state.stages.get(stage)
    nxt = f"python -m sutradhar run {c.slug} --mode {c.mode}"
    return {
        "run_id": c.state.run_id,
        "slug": c.slug,
        "story_id": c.state.story_id,
        "mode": c.mode,
        "status": out.status,
        "stage": stage,
        "message": out.message,
        "write": out.write,
        "failures": out.failures,
        "attempts": st.attempts if st else 0,
        "runbook": f"docs/RUNBOOK.md#{stage}",
        "costs": c.state.costs,
        "next": "" if out.status == "done" else nxt,
    }


# ------------------------------------------------------------------ the run
def run(root: Path, slug: str | None = None, *, story: str | None = None, mode: str = "offline", workers: int = 4, commit: bool = False, log=print) -> dict:
    """Start a film (no slug: pick or take `story`, claim it, scaffold it) or carry one on."""
    if mode not in MODES:
        raise ValueError(f"mode must be one of {MODES}")
    if slug and (episode_dir(root, slug) / "state.json").exists():
        st = load_state(episode_dir(root, slug), slug)
        st.mode = mode
    else:
        if slug and not story:  # an existing episode without run state keeps its own story
            brief = _docs(Ctx(root, slug, RunState(slug=slug), mode)).get("brief")
            story = brief.story_id if brief and brief.story_id else None
        st = _start(root, slug, story, mode)
        if isinstance(st, dict):
            return st
    c = Ctx(root, st.slug, st, mode, workers, log)
    c.edir.mkdir(parents=True, exist_ok=True)
    with Lock(c.edir):
        res = _loop(c)
        if res["status"] == "done":
            _finish(c)
        keep = res["status"] in ("done", "failed") or res["stage"] in ("publish", "sync")
        if (commit and res["status"] == "done") or (mode == "auto" and keep and _ledger_touched(c)):
            res.update(_save_to_git(c, res, push_too=mode == "auto"))
        return res


def _ledger_touched(c: Ctx) -> bool:
    """Did this run change the ledger or the episode since the last commit?"""
    return bool(_git(c.root, "status", "--porcelain", "--", "ledger", f"episodes/{c.slug}").stdout.strip())


def _save_to_git(c: Ctx, res: dict, push_too: bool) -> dict:
    """auto runs keep the channel's memory in git: commit the episode and the ledger, then push."""
    what = {
        "done": f"feat(episode): add {c.slug} ({c.state.story_id})",
        "failed": f"chore(ledger): park {c.slug} after {res['stage']} failed",
    }.get(res["status"], f"chore(ledger): record {c.slug} upload state")
    if res["status"] == "done" and (res.get("stage") == "sync" and c.state.stages.get("publish") and c.state.stages["publish"].status == "done"):
        yt = (c.state.stages["publish"].outputs or {}).get("youtube")
        if yt:
            what = f"feat(episode): publish {c.slug} ({c.state.story_id})"
    lib, left = library_to_commit(c) if res["status"] == "done" else ([], {})
    try:
        h = commit_episode(c.root, c.slug, c.state.story_id, what, library=lib)
    except RuntimeError as e:
        return {"git": f"not saved to git: {e}"}
    out = {"commit": h}
    if lib and h:
        out["library"] = lib
    if left:
        out["library_left"] = left
    if push_too and h:
        try:
            out["push"] = push(c.root)
        except RuntimeError as e:
            out["git"] = f"committed {h} but not pushed: {e}"
    return out


def _stop(stage: str, message: str, failures: list[str] | None = None) -> dict:
    return {"status": "blocked", "stage": stage, "message": message, "failures": failures or [], "runbook": f"docs/RUNBOOK.md#{stage}"}


def _start(root: Path, slug: str | None, story: str | None, mode: str) -> RunState | dict:
    pf = preflight(root, mode=mode)
    if not pf.passed:
        return _stop("preflight", "pre-flight checks failed", pf.failures())
    led = Ledger.load(root)
    if story:
        if story not in led.stories:
            return _stop("ideate", f"no story {story!r} in ledger/catalog.yaml")
        why, score = "named by the person who started the run", None
    else:
        picks = rank(led, 1)
        if not picks:
            return _stop("ideate", "no available story: add stories to ledger/catalog.yaml")
        story, why, score = picks[0].id, "; ".join(picks[0].why), picks[0].score
    slug = slug or _free_slug(led, story, root)
    st = RunState(slug=slug, story_id=story, mode=mode, run_id=f"{mode}-{now().replace(':', '').replace('-', '')[:15]}", started_at=now())
    st.library_base = library_changes(root)
    ide = st.stage("ideate")
    ide.status, ide.at, ide.detail, ide.outputs = "done", now(), why, {"story": story, "score": score}
    st.note("ideate", "done", f"{story}: {why}")
    return st


def _loop(c: Ctx) -> dict:
    st, max_repairs = c.state, config(c.root)["run"]["max_repairs"]
    out = Outcome("done", "the film is approved")
    for name in STAGES:
        s = st.stage(name)
        if name == "ideate":
            continue
        before = stage_inputs(c, name)
        if name != "preflight" and s.status in ("done", "skipped") and (before is None or s.inputs == before):
            continue
        rerun = s.status in ("done", "skipped") and before is not None  # its inputs changed since it was done
        out = STAGE_FUNCS[name](c)
        st.note(name, out.status, out.message)
        if out.status in ("done", "skipped"):
            if rerun:
                st.reset_after(name)
            s.status, s.at, s.detail, s.outputs = out.status, now(), out.message, out.outputs
            s.inputs = stage_inputs(c, name) or ""
            save_state(c.edir, st)
            continue
        if out.repair:
            s.attempts += 1
        if s.attempts > max_repairs:
            out = Outcome("failed", f"{name} still fails after {max_repairs} fixes; the episode is parked", out.write, out.failures)
            _park(c, name)
        s.status, s.at, s.detail = out.status, now(), out.message
        save_state(c.edir, st)
        return _result(c, name, out)
    return _result(c, "sync", Outcome("done", "the film is approved and recorded in the ledger"))


def _park(c: Ctx, stage: str) -> None:
    try:
        led = Ledger.load(c.root)
        if led.video(c.slug) and led.video(c.slug).status in LIVE:
            led.progress(c.slug, "failed", f"parked: {stage} failed {config(c.root)['run']['max_repairs']} fixes in run {c.state.run_id}")
            led.save()
    except LedgerError:
        pass


def _finish(c: Ctx) -> None:
    """Copy the run's costs into the ledger entry."""
    led = Ledger.load(c.root)
    v = led.video(c.slug)
    if v is not None and v.costs != c.state.costs:
        v.costs = dict(c.state.costs)
        led.save()


# ------------------------------------------------------------------ commit and push
def _git(root: Path, *a: str) -> subprocess.CompletedProcess:
    return subprocess.run(["git", "-C", str(root), *a], capture_output=True, encoding="utf-8", errors="replace")


def check_git_identity(root: Path) -> str:
    """The branch a run may commit on, after checking it is not master, matches config.yaml
    git.branch, and the identity is the configured author's. Returns the branch; raises
    RuntimeError otherwise."""
    cfg = config(root)["git"]
    branch = _git(root, "rev-parse", "--abbrev-ref", "HEAD").stdout.strip()
    want = cfg["branch"] or "main"
    if branch == "master":
        raise RuntimeError(f"refusing to commit on {branch}")
    if branch != want:
        raise RuntimeError(f"on branch {branch}, but runs commit only to {want} (config.yaml git.branch)")
    name, email = _git(root, "config", "user.name").stdout.strip(), _git(root, "config", "user.email").stdout.strip()
    if not (name and email):
        raise RuntimeError("git user.name and user.email are not set for this repository")
    if cfg["author_name"] and name != cfg["author_name"]:
        raise RuntimeError(f"git user.name is {name!r}, but commits are made as {cfg['author_name']!r} (config.yaml git.author_name)")
    return branch


LOCAL_FILES = ("state.json", ".run.lock", ".state.*.tmp", "03_art", "__pycache__")
# the shared libraries a film adds to when it needs a character, set piece, effect or sound they
# do not have yet (docs/PRODUCTION.md, "Making what the film needs"), and the tests that cover them
LIBRARIES = ("engine", "sutradhar/audio", "tests")


def library_changes(root: Path) -> list[str]:
    """Files in the shared libraries that differ from the last commit, new files included."""
    r = _git(root, "status", "--porcelain", "--untracked-files=all", "--", *LIBRARIES)
    if r.returncode != 0:
        return []
    return sorted({ln[3:].split(" -> ")[-1].strip('"') for ln in r.stdout.splitlines() if len(ln) > 3})


def library_checks(root: Path, files: list[str]) -> list[str]:
    """The checks shared code must pass before a run commits it: ruff, node --check on every
    JavaScript file it changed, and the whole test suite. Returns what failed."""
    py = sys.executable
    cmds = [[py, "-m", "ruff", "check", "."], [py, "-m", "ruff", "format", "--check", "."]]
    cmds += [["node", "--check", f] for f in files if f.endswith((".js", ".mjs")) and (root / f).exists()]
    cmds.append([py, "-m", "pytest", "-q", "-p", "no:cacheprovider"])
    for cmd in cmds:
        r = subprocess.run(cmd, cwd=root, capture_output=True, encoding="utf-8", errors="replace")
        if r.returncode != 0:
            name = " ".join(cmd[2:] if cmd[0] == py else cmd)
            return [f"{name} failed: {(r.stdout + r.stderr).strip()[-400:]}"]
    return []


def library_to_commit(c: Ctx) -> tuple[list[str], dict]:
    """The library files this run changed, to commit with its film once the checks pass, and
    what it leaves for the owner (with why): files already changed before the run started, or
    everything when the start was not recorded or a check fails."""
    changed = library_changes(c.root)
    if not changed:
        return [], {}
    base = c.state.library_base
    if base is None:
        return [], {"files": changed, "why": "this run did not record the libraries when it started"}
    mine, theirs = [f for f in changed if f not in base], [f for f in changed if f in base]
    left = {"files": theirs, "why": "already changed before this run started"} if theirs else {}
    if not mine:
        return [], left
    bad = library_checks(c.root, mine)
    if bad:
        return [], {"files": sorted(changed), "why": "; ".join(bad)}
    return mine, left


def commit_episode(root: Path, slug: str, story_id: str, message: str = "", library: list[str] | tuple = ()) -> str:
    """Commit the episode folder and the ledger on the configured git branch, under the
    configured git identity, with the shared library files the film added (`library`, already
    checked). Refuses master, another branch and another identity; returns the short hash, or
    "" when there was nothing to commit."""
    check_git_identity(root)
    paths = [p for p in (f"episodes/{slug}", "ledger") if (root / p).exists()]
    local = [f":(exclude)episodes/{slug}/{n}" for n in LOCAL_FILES]  # a run's own bookkeeping stays on the PC
    r = _git(root, "add", "-A", "--", *paths, *library, *local) if paths or library else None
    if r is not None and r.returncode != 0:
        raise RuntimeError(f"git add failed: {r.stderr.strip()[-300:]}")
    if _git(root, "diff", "--cached", "--quiet").returncode == 0:
        return ""
    message = message or f"feat(episode): add {slug} ({story_id})"
    if library:
        message += "\n\nAdds to the shared libraries what the film needed:\n" + "\n".join(f"- {f}" for f in library)
    r = _git(root, "commit", "-m", message)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip() or r.stdout.strip())
    return _git(root, "rev-parse", "--short", "HEAD").stdout.strip()


def push(root: Path) -> str:
    """Push the configured git branch; when the remote moved on, rebase on it once and push
    again. Never forces. Returns a short note."""
    branch = check_git_identity(root)
    remote = config(root)["git"]["remote"]
    if _git(root, "remote", "get-url", remote).returncode != 0:
        raise RuntimeError(f"this repository has no remote named {remote!r} (config.yaml git.remote)")
    r = _git(root, "push", remote, f"HEAD:refs/heads/{branch}")
    if r.returncode == 0:
        return f"pushed to {remote}/{branch}"
    if _git(root, "pull", "--rebase", remote, branch).returncode != 0:
        _git(root, "rebase", "--abort")
        raise RuntimeError(f"push to {remote}/{branch} was refused and the rebase on it failed: resolve it by hand")
    r = _git(root, "push", remote, f"HEAD:refs/heads/{branch}")
    if r.returncode != 0:
        raise RuntimeError(f"push to {remote}/{branch} failed: {r.stderr.strip()[-300:]}")
    return f"rebased on {remote}/{branch} and pushed"
