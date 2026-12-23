"""`python -m sutradhar run`: one film from idea to a packaged deliverable, stage by stage.

    preflight  tools, disk, ledger, kill switch, main branch, optional voice budget
    ideate     the roadmap's next film (nothing named), after reading the channel; or a story
               named by the owner: a proposal in topic research (`--topics`), checked against
               made films, or a recorded story made again (`--story`); 01_research/topic.yaml
    claim      the story is taken in the ledger; the episode folder is scaffolded
    research   01_research/dossier.yaml passes the research gate
    story      01_story/beats.yaml passes the story gate (<=3s hook, arc, bounded turn, beats)
    script     01_story/script.yaml and owner-approved read_through pass the script & editor gates;
               the film's playlist is chosen before the owner is asked
    voice      a take per spoken line (ElevenLabs), cached in episodes/<slug>/voice/
    plan       the bible (cast and places from the theatre library, the music) and the timeline
               pass their gates, with the takes laid on the timeline
    film       film.mjs (the picture, written with the theatre library) and score.py are written
               and the director's plan passes the plan gate
    storyboard a frame per shot, the cast sheet and the continuity gate; signed off with
               `python -m sutradhar storyboard <slug> --approve` once looked at
    make       gates, sound, picture, render, the film against the references, QA, review pack
    review     every line of review/REVIEW.md ticked; approve records the film in the ledger
    package    04_release.yaml passes the release gate; build/<slug>/release is built

Stages that need writing (the dossier, the script, the film) do not write themselves: the run
stops with status "needs_author", names the file to write and the RUNBOOK section, and the
agent or person writes it and runs the same command again. Each stage is kept done for the
inputs it ran on (state.json), so a run stopped or killed anywhere resumes without repeating
paid work. A stage whose gate still fails after run.max_repairs fixes parks the episode as
failed in the ledger. `run` never buys ElevenLabs credits directly; missing takes pause
for explicit owner confirmation before `voice make <slug>`. YouTube
publishing and Git commits remain explicit separate actions under user approval.
"""

from __future__ import annotations

import re
import time
from dataclasses import dataclass, field
from pathlib import Path

from .. import pipeline as P
from ..config import config, film_config, format_of
from ..documents import load_all
from ..episode import load_episode
from ..gates import report_text
from ..ledger import Ledger, LedgerError, Story, choose, load_research, next_entry, now
from ..ledger.model import LIVE
from ..ledger.roadmap import film_of, shelf_line
from ..paths import STARTER, build_dir, episode_dir
from ..review import ReviewError, approve, record_approval
from .preflight import preflight
from .state import STAGES, Lock, RunState, hash_inputs, load_state, save_state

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
    workers: int = 4
    log: object = print

    @property
    def edir(self) -> Path:
        return episode_dir(self.root, self.slug)

    def rel(self, name: str) -> str:
        return f"episodes/{self.slug}/{name}"


# ------------------------------------------------------------------ stages
def _preflight(c: Ctx) -> Outcome:
    g = preflight(c.root)
    if g.passed:
        return Outcome("done", "ready")
    return Outcome("blocked", "pre-flight checks failed", failures=g.failures())


TOPIC = "01_research/topic.yaml"


def _chosen_story(c: Ctx, led: Ledger) -> Story | None:
    """The story the ideate stage chose: from the episode's topic record, else the ledger's."""
    f = c.edir / TOPIC
    if f.exists():
        import yaml

        return Story(**yaml.safe_load(f.read_text(encoding="utf-8"))["chosen"]["story"])
    return led.stories.get(c.state.story_id)


def _claim(c: Ctx) -> Outcome:
    led = Ledger.load(c.root)
    v = led.video(c.slug)
    story = v.story if v and v.story_id == c.state.story_id else _chosen_story(c, led)
    if story is None:
        return Outcome("blocked", f"no story {c.state.story_id!r}: research topics and start with `run --topics <file>`")
    if not (v and v.story_id == story.id and v.status in LIVE):
        try:
            led.claim(story, c.slug, by=c.state.run_id)
        except LedgerError as e:
            return Outcome("blocked", str(e))
    v = led.video(c.slug)
    if v.status == "claimed":
        led.progress(c.slug, "in_production", f"run {c.state.run_id}")
    led.save()
    _scaffold(c, story.title_en)
    return Outcome("done", f"{c.state.story_id} claimed as {c.slug}", outputs={"story": c.state.story_id})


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


def _story(c: Ctx) -> Outcome:
    d = _docs(c)
    f = c.rel("01_story/beats.yaml")
    if _is_starter(c, "01_story/beats.yaml") or d.get("story") is None:
        return Outcome("needs_author", "shape the story beat sheet first (hook <= 3s, arc, bounded turn, beats)", write=[f])
    from ..gates import gate_story

    brief = d.get("brief")
    duration = brief.duration if brief else load_episode(c.root, c.slug).duration
    g = gate_story(d["story"], duration, c.root, format_of(c.root, c.slug).name)
    return Outcome("done", "story beat sheet passed") if g.passed else Outcome("needs_author", "fix the story beat sheet", [f], g.failures(), repair=True)


def _script(c: Ctx) -> Outcome:
    d = _docs(c)
    f = c.rel("01_story/script.yaml")
    brief, sc = d.get("brief"), d.get("script")
    written = sc is not None and bool(sc.lines)
    if not written and not (brief and brief.voice):
        return Outcome("skipped", "no narration: the script is optional")
    if not written:
        return Outcome("needs_author", "write every line the film says, comparing 3+ hooks and citing dossier facts", write=[f])
    from ..film import words
    from ..gates import gate_script

    measured = P.spoken_end(words(c.root, c.slug, d.get("timeline"))) if brief and brief.voice and d.get("timeline") else None
    g = gate_script(sc, d.get("research"), brief, brief.duration if brief else 0, c.root, spoken_end=measured)
    if not g.passed:
        return Outcome("needs_author", "fix the script", [f], g.failures(), repair=True)
    if not (brief and brief.voice):
        return Outcome("done", "script gate passed")
    from ..gates import gate_read_through

    rt = c.rel("01_story/read_through.yaml")
    r = gate_read_through(d.get("read_through"), sc, c.root)
    if r.passed:
        return Outcome("done", "script gate and approved read-through passed")
    waiting_approval = r.checks.get("owner_approved", (True,))[0] is False and all(ok for k, (ok, _) in r.checks.items() if k != "owner_approved")
    if waiting_approval:
        unplaced = _needs_playlist(c)
        if unplaced:
            return unplaced
        why = (
            "read-through answered; present 01_story/beats.yaml, 01_story/script.yaml and "
            f"01_story/read_through.yaml for owner approval, with its playlist, {shelf_line(Ledger.load(c.root), c.state.story_id)}; then set approved: true"
        )
        return Outcome("needs_author", why, [rt], r.failures(), repair=False)
    why = "read the script through as its story editor, as a newcomer would hear it, before any voice is recorded; change the script where a question reads no"
    return Outcome("needs_author", why, [rt, f], r.failures(), repair=d.get("read_through") is not None)


def _needs_playlist(c: Ctx) -> Outcome | None:
    """The agent chooses where the film belongs; the choice is shown to the owner with the script."""
    led = Ledger.load(c.root)
    story, r = c.state.story_id, led.roadmap
    if r.playlist_of(story) is not None:
        return None
    have = [f"{p.id}: {p.title} [" + ", ".join(sorted(r.order(p.id), key=r.order(p.id).get)) + "]" for p in r.playlists]
    how = f"python -m sutradhar roadmap place {story} --playlist <id> [--at <place>]"
    why = f"choose the playlist this film belongs to: `{how}`; make a new one (--title, --about, --why) only when none of these suits"
    return Outcome("needs_author", why, ["ledger/roadmap.yaml"], have, repair=False)


def _voice(c: Ctx) -> Outcome:
    """Reuse valid cached/imported takes at zero cost; pause cleanly when new generation is needed."""
    from ..env import secret
    from ..voice import KEY_NAME
    from ..voice import takes as T

    d = _docs(c)
    brief, sc = d.get("brief"), d.get("script")
    if not (brief and brief.voice):
        return Outcome("skipped", "no narration")
    if sc is None:
        return Outcome("needs_author", "a narrated film needs its script", write=[c.rel("01_story/script.yaml")])
    p = T.plan(c.root, c.slug, sc)
    if p.make:
        cfg_el = film_config(c.root, c.slug)["elevenlabs"]
        cost, cap = T.credits(p.chars, c.root), int(cfg_el.get("film_credit_budget", 0))
        model_id = cfg_el["model_id"]
        if cap and cost > cap:
            why = (
                f"the takes would cost about {cost} credits on {model_id}, over the film's {cap}: "
                "narrow the story to one incident and cut lines, never speed them up"
            )
            return Outcome("needs_author", why, [c.rel("01_story/script.yaml")], [why], repair=True)
        lines_preview = ", ".join(r.id for r in p.make)
        has_key = bool(secret(c.root, KEY_NAME))
        provider = "rest_api" if has_key else "connector_import"
        how = f"`python -m sutradhar voice make {c.slug}`" if has_key else f"`python -m sutradhar voice requests {c.slug}` + connector + `voice import`"
        return Outcome(
            "blocked",
            f"{len(p.make)} lines need takes on {model_id} ({lines_preview}: {p.chars} prompt chars, "
            f"~{cost} credits at verified rate / {p.chars} list max, budget {cap or 'unlimited'}; "
            f"provider: {provider}). Run `python -m sutradhar voice plan {c.slug}` and "
            f"`python -m sutradhar voice status`, present options, and confirm before {how}. "
            "If declined, pause production without changing voice: true.",
            failures=[f"{r.id}: {len(r.prompt)} chars" for r in p.make],
            outputs={
                "make": [r.id for r in p.make],
                "chars": p.chars,
                "estimated_credits": cost,
                "list_credits": p.chars,
                "model_id": model_id,
                "provider": provider,
                "film_credit_budget": cap,
            },
        )
    takes = T.load_manifest(c.root, c.slug)
    bad = [x for t in takes.values() for x in T.check(t, c.root)]
    if bad:
        return Outcome("needs_author", "a take fails the voice check: replace it or rewrite the line", [c.rel("voice/manifest.json")], bad, repair=True)
    speech = sum(t.speech for t in takes.values())
    return Outcome("done", f"{len(takes)} takes, {speech:.1f} s of speech", outputs={"lines": len(takes), "speech_s": round(speech, 2)})


PLAN_DOCS = ("00_brief.yaml", "01_story/beats.yaml", "02_bible.yaml", "03_timeline.yaml")
FILM_FILES = ("film.mjs", "score.py")


def _plan(c: Ctx) -> Outcome:
    spec = load_episode(c.root, c.slug)
    rs = [r for r in P.check(c.root, c.slug, spec.duration) if r.stage in ("brief", "story", "bible", "timeline", "voice")]
    if all(r.passed for r in rs):
        return Outcome("done", "brief, story, bible and timeline pass")
    bad = [r for r in rs if not r.passed]
    files = {"brief": PLAN_DOCS[0], "story": PLAN_DOCS[1], "bible": PLAN_DOCS[2], "timeline": PLAN_DOCS[3], "voice": PLAN_DOCS[3]}
    write = [c.rel(files[r.stage]) for r in bad]
    authored = any(not _is_starter(c, files[r.stage]) for r in bad)
    return Outcome("needs_author", "write or fix the pre-production documents", write, report_text(bad).splitlines(), repair=authored)


def _film(c: Ctx) -> Outcome:
    todo = [n for n in FILM_FILES if _is_starter(c, n)]
    if todo:
        return Outcome("needs_author", "write the film (film.mjs with the theatre library) and its score (score.py)", write=[c.rel(n) for n in todo])
    try:
        cg, _ = P.cast_gate(c.root, c.slug)
        g, plan = P.plan_gate(c.root, c.slug)
    except (RuntimeError, ValueError) as e:
        return Outcome("needs_author", "film.mjs does not run", [c.rel("film.mjs")], str(e).splitlines()[-12:], repair=True)
    if not cg.passed:
        return Outcome(
            "needs_author",
            "cast every puppet from its character in theatre/cast, and make the look-alikes distinct there (docs/PRODUCTION.md, Characters)",
            [c.rel("film.mjs"), "theatre/cast/"],
            cg.failures(),
            repair=True,
        )
    if not g.passed:
        return Outcome("needs_author", "fix the director's plan in film.mjs", [c.rel("film.mjs")], g.failures(), repair=True)
    return Outcome("done", f"film and score written; {len(plan['shots'])} shots planned", outputs={"shots": len(plan["shots"])})


def _storyboard(c: Ctx) -> Outcome:
    from .. import film

    if film.storyboard_approved(c.root, c.slug):
        return Outcome("done", "storyboard looked at and approved")
    try:
        g, plan = P.plan_gate(c.root, c.slug)
        cont, board = P.continuity_gate(c.root, c.slug, plan["shots"])
    except (RuntimeError, ValueError) as e:
        return Outcome("needs_author", "film.mjs does not run", [c.rel("film.mjs")], str(e).splitlines()[-12:], repair=True)
    if not cont.passed:
        return Outcome("needs_author", "put on screen who the story and the narration speak of", [c.rel("film.mjs")], cont.failures(), repair=True)
    sheet = str(Path(board["sheet"]).relative_to(c.root))
    cast = str(Path(board["cast"]).relative_to(c.root)) if board["cast"] else ""
    return Outcome(
        "needs_author",
        f"look at {sheet} (every shot) and {cast or 'the cast sheet'} against docs/PRODUCTION.md's picture standard, fix film.mjs where a "
        f"frame falls short, then run `python -m sutradhar storyboard {c.slug} --approve`",
        outputs={"storyboard": sheet, "cast": cast},
    )


def _make(c: Ctx) -> Outcome:
    t0 = time.monotonic()
    try:
        res = P.make(c.root, c.slug, workers=c.workers, log=lambda *a: None)
    except P.GateFailed as e:
        return Outcome("needs_author", "a production gate failed", [c.rel("film.mjs"), c.rel("score.py")], str(e).splitlines()[1:], repair=True)
    c.state.add_cost("renders", 1)
    c.state.add_cost("render_seconds", time.monotonic() - t0)
    qa = res.get("qa", {})
    if not qa.get("passed"):
        fails = [k for k, ok in qa.get("checks", {}).items() if not ok]
        return Outcome("needs_author", "QA failed on the render", [c.rel("film.mjs"), c.rel("score.py")], fails, repair=True)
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
    """Check 04_release.yaml and build the release folder (no network, nothing spent)."""
    from ..publish import release as R

    unplaced = _needs_playlist(c)
    if unplaced:
        return unplaced
    f = c.rel(R.RELEASE_FILE)
    if not (c.edir / R.RELEASE_FILE).exists():
        src = STARTER / R.RELEASE_FILE
        (c.edir / R.RELEASE_FILE).write_text(src.read_text(encoding="utf-8"), encoding="utf-8")
    try:
        from ..publish import thumbnail as TH

        r = R.load_release(c.root, c.slug)
        if r is not None and r.thumbnail is not None:
            rep = TH.load_report(c.root, c.slug)
            if not rep or rep.get("spec") != TH.spec_hash(r.thumbnail) or rep.get("video", "") != TH.drawn_from(c.root, c.slug):
                TH.render(c.root, c.slug, r)
        man = R.build(c.root, c.slug, load_episode(c.root, c.slug).duration)
    except R.ReleaseError as e:
        lines = str(e).splitlines()
        fresh = _is_starter(c, R.RELEASE_FILE)
        why = (
            "write the release text for the viewer (Hinglish titles, description, keywords, the channel's comment, tags, hashtags, "
            "thumbnail), then read metadata.md as a viewer and answer `read`"
        )
        return Outcome("needs_author", why, [f], lines[1:] or lines, repair=not fresh)
    except TH.ThumbnailError as e:
        return Outcome("needs_author", "fix the thumbnail plan", [f], [str(e)], repair=True)
    except ValueError as e:
        return Outcome("needs_author", "fix the release text", [f], [str(e)], repair=True)
    return Outcome("done", "release folder built", outputs={"marker": man["marker"]})


STAGE_FUNCS = {
    "preflight": _preflight,
    "claim": _claim,
    "research": _research,
    "story": _story,
    "script": _script,
    "voice": _voice,
    "plan": _plan,
    "film": _film,
    "storyboard": _storyboard,
    "make": _make,
    "review": _review,
    "package": _package,
}


# ------------------------------------------------------------------ inputs
def stage_inputs(c: Ctx, name: str) -> str | None:
    """The hash a done stage is kept for; None for stages that run once (ideate, claim) or
    every time (preflight)."""
    e = c.edir
    library = sorted(p for p in (c.root / "theatre").rglob("*.mjs") if "node_modules" not in p.parts)
    scene = _episode_files(c) + [*library, c.root / "config.yaml", *sorted((c.root / "sutradhar").rglob("*.py"))]
    files = {
        "research": [e / "01_research/dossier.yaml", e / "00_brief.yaml"],
        "story": [e / "01_story/beats.yaml", e / "00_brief.yaml", e / "01_research/dossier.yaml"],
        "script": [
            e / "01_story/script.yaml",
            e / "01_story/read_through.yaml",
            e / "01_story/beats.yaml",
            e / "01_research/dossier.yaml",
            e / "00_brief.yaml",
        ],
        "voice": [e / "01_story/script.yaml", e / "episode.yaml", e / "00_brief.yaml", e / "voice"],
        "plan": [e / f for f in PLAN_DOCS] + [e / "01_research/dossier.yaml", e / "01_story/script.yaml"],
        "film": [e / "film.mjs", e / "score.py", *library],
        "storyboard": scene + [build_dir(c.root, c.slug) / "film" / "storyboard" / "approved.json"],
        "make": scene,
        "review": [_mp4(c), build_dir(c.root, c.slug) / "review" / "REVIEW.md"],
        "package": [e / "04_release.yaml", e / "01_research/dossier.yaml", e / "01_story/script.yaml", e / "00_brief.yaml", _mp4(c)],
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
    skip = {"state.json", ".run.lock", "__pycache__", "04_release.yaml", "metadata.md", "metadata.json"}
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
    nxt = f"python -m sutradhar run {c.slug}"
    return {
        "run_id": c.state.run_id,
        "slug": c.slug,
        "story_id": c.state.story_id,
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
def run(
    root: Path, slug: str | None = None, *, story: str | None = None, topics: Path | None = None, pick: str | None = None, workers: int = 4, log=print
) -> dict:
    """Start a film or carry one on. With nothing named it is the roadmap's next film."""
    if not (slug or story or topics):
        nxt = _next(root)
        if "status" in nxt:
            return nxt
        return run(root, nxt["slug"], topics=nxt["topics"], pick=nxt["pick"], workers=workers, log=log) | nxt["say"]
    if slug and (episode_dir(root, slug) / "state.json").exists():
        st = load_state(episode_dir(root, slug), slug)
        _made_again(root, slug, st)
    else:
        if slug and not story:  # an existing episode without run state keeps its own story
            brief = _docs(Ctx(root, slug, RunState(slug=slug))).get("brief")
            v = Ledger.load(root).video(slug)
            story = brief.story_id if brief and brief.story_id else v.story_id if v else None
        st = _start(root, slug, story, topics, pick)
        if isinstance(st, dict):
            return st
    c = Ctx(root, st.slug, st, workers, log)
    c.edir.mkdir(parents=True, exist_ok=True)
    with Lock(c.edir):
        res = _loop(c)
        if res["status"] == "done":
            _finish(c)
        return res


def read_channel(root: Path) -> dict:
    """Bring the records in step with YouTube before choosing what to make (reads the channel only)."""
    from ..publish.publisher import sync
    from ..publish.youtube import YouTube

    return sync(root, YouTube.from_env(root))


def _next(root: Path) -> dict:
    """The roadmap's next film: how to run it, or why no film can be started."""
    say: dict = {}
    try:
        if Ledger.load(root).control.publishing == "on":
            rep = read_channel(root)
            say = {"channel": rep["changes"], "channel_problems": rep["problems"]}
        led = Ledger.load(root)
        e = next_entry(led)
    except LedgerError as err:
        return _stop("ideate", str(err)) | say
    except RuntimeError as err:  # no sign-in or no connection
        return _stop("ideate", f"the channel could not be read, so the next film is not chosen: {err}")
    say["roadmap"] = f"{e.story}: {shelf_line(led, e.story) or 'no playlist chosen yet'}"
    v = film_of(led, e.story)
    if v is not None:
        return {"slug": v.slug, "topics": None, "pick": None, "say": say}
    for f in sorted((root / "research" / "topics").glob("*.yaml"), reverse=True):
        try:
            if any(p.story.id == e.story for p in load_research(f).proposals):
                return {"slug": None, "topics": f, "pick": e.story, "say": say}
        except ValueError:
            continue
    f = f"research/topics/{now()[:10]}-{e.story}.yaml"
    what = f"{e.story} ({e.tells})" if e.tells else e.story
    why = f"the roadmap's next film is {what}: research that story and write it as a proposal with the id {e.story}"
    return _stop("ideate", why) | {"status": "needs_author", "write": [f], "next": f"python -m sutradhar run --topics {f} --pick {e.story}"} | say


def _made_again(root: Path, slug: str, st: RunState) -> None:
    """A film taken off the channel is made again in its own folder: its research, script and
    recorded voice stand, and everything from the plan on is done anew."""
    v = Ledger.load(root).video(slug)
    if v is not None and v.status == "withdrawn" and st.stage("claim").status == "done":
        st.stage("claim").status, st.run_id = "pending", _run_id()
        st.reset_after("voice")
        st.note("claim", "pending", "withdrawn from the channel: made again")


def _run_id() -> str:
    return f"run-{now().replace(':', '').replace('-', '')[:15]}"


def _stop(stage: str, message: str, failures: list[str] | None = None) -> dict:
    return {"status": "blocked", "stage": stage, "message": message, "failures": failures or [], "runbook": f"docs/RUNBOOK.md#{stage}"}


def _start(root: Path, slug: str | None, story: str | None, topics: Path | None = None, pick: str | None = None) -> RunState | dict:
    pf = preflight(root)
    if not pf.passed:
        return _stop("preflight", "pre-flight checks failed", pf.failures())
    led = Ledger.load(root)
    record = None
    if topics:
        try:
            chosen, ranked = choose(led, load_research(Path(topics)), pick)
        except (ValueError, OSError) as e:
            return _stop("ideate", str(e))
        story = chosen.story.id
        top = next(r for r in ranked if r.id == story)
        why, score = ("picked by the person who started the run; " if pick else "") + "; ".join(top.why), top.score
        record = {"from": str(topics), "chosen": chosen.model_dump(exclude_defaults=True), "ranking": [r.as_dict() for r in ranked]}
    elif story:
        if story not in led.stories:
            return _stop("ideate", f"no recorded story {story!r}: research topics and start with `run --topics <file>`")
        why, score = "a recorded story, named by the person who started the run", None
    else:
        return _stop("ideate", f"episodes/{slug} names no story in its brief: start it with `run --topics <file>`")
    old = film_of(led, story)
    slug = slug or (old.slug if old is not None and old.status == "withdrawn" else _free_slug(led, story, root))
    if record:
        import yaml

        f = episode_dir(root, slug) / TOPIC
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(yaml.safe_dump(record, allow_unicode=True, sort_keys=False, width=110), encoding="utf-8")
    st = RunState(slug=slug, story_id=story, run_id=_run_id(), started_at=now())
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
    return _result(c, "package", Outcome("done", "the film is approved, packaged and recorded in the ledger"))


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
