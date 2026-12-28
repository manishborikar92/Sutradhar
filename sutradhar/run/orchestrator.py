"""`python -m sutradhar run`: one film from idea to a scheduled upload, stage by stage.

    start      tools, disk, ledger, kill switch, main branch; the roadmap's next film (nothing named),
               after reading the channel, or a story named by the owner: a proposal in topic research
               (`--topics`), checked against made films, or a recorded story made again (`--story`);
               the story is taken in the ledger and the episode folder is scaffolded
    research   01_research/dossier.yaml passes the research gate, each quote looked up on its page
    tell       01_story: three tellings weighed by a fresh reader, then the story written as scenes,
               passing its gate and read by someone who has never met it (reader.py)
    go_ahead   STOP 1: the owner approves the story, what the reader made of it, its playlist and
               the narration's cost together
    voice      a take per spoken line (ElevenLabs), cached in episodes/<slug>/voice/
    plan       the bible (cast and places from the theatre library, the music) and the timeline
               pass their gates, with the takes laid on the timeline
    film       02_staging.yaml: the key scenes tried two or three ways as stills, one picked; then
               film.mjs (the picture, written with the theatre library) and score.py are written,
               the director's plan passes its gate and the film does not repeat the last ones
    look       a frame per shot, the cast sheet and the continuity gate; signed off with
               `python -m sutradhar storyboard <slug> --approve` once looked at
    make       gates, sound, picture, render, the film against the references, QA, review pack
    review     every line of review/REVIEW.md ticked by whoever watched the film
    release    04_release.yaml passes the release gate and build/<slug>/release is built; then
               STOP 2: the owner approves the film, its title and its time, and it is uploaded
               private, scheduled, put in its playlist and read back, and the run ends

Stages that need writing (the dossier, the script, the film) do not write themselves: the run
stops with status "needs_author", names the file to write and the RUNBOOK section, and the
agent or person writes it and runs the same command again. At the two stops the status is
"ask_owner", and only `--approved` with the owner's own words carries on (approval.py). Each stage
is kept done for the inputs it ran on (state.json), so a run stopped or killed anywhere resumes
without repeating paid work. A stage whose gate still fails after run.max_repairs fixes parks the
episode as failed in the ledger. The run commits nothing, and nothing in it runs on a timer.
"""

from __future__ import annotations

import json
import re
import time
from dataclasses import dataclass, field
from pathlib import Path

from .. import pipeline as P
from .. import quotes, reader, timing
from ..config import config, film_config, format_of
from ..documents import load_all, script_digest
from ..episode import load_episode
from ..gates import gate_tellings, measures, points, report_text
from ..ledger import Ledger, LedgerError, Story, choose, load_research, next_entry, now
from ..ledger.model import LIVE
from ..ledger.roadmap import film_of, shelf_line
from ..paths import STARTER, build_dir, episode_dir, imported
from ..review import ReviewError, record_review, sign_off
from . import approval as A
from .preflight import preflight
from .state import STAGES, Lock, RunState, hash_inputs, load_state, save_state

EXIT = {"done": 0, "needs_author": 3, "ask_owner": 4, "blocked": 2, "failed": 2}


@dataclass
class Outcome:
    status: str  # done, skipped, needs_author, ask_owner, blocked, failed
    message: str = ""
    write: list[str] = field(default_factory=list)  # files to write or fix, relative to the repository
    failures: list[str] = field(default_factory=list)
    show: dict = field(default_factory=dict)  # what the owner decides on
    repair: bool = False  # a gate failed on an authored document: counts toward run.max_repairs
    outputs: dict = field(default_factory=dict)


@dataclass
class Ctx:
    root: Path
    slug: str
    state: RunState
    workers: int = 4
    log: object = print
    approved: str = ""  # the owner's words, for the stop this film waits at; a yes counts once

    @property
    def edir(self) -> Path:
        return episode_dir(self.root, self.slug)

    def rel(self, name: str) -> str:
        return f"episodes/{self.slug}/{name}"


def _owner(c: Ctx, stage: str, shown: str, message: str, show: dict) -> Outcome | None:
    """Stop for the owner, or None once they have said yes to exactly this."""
    if c.approved and c.state.asked == {stage: shown}:
        return None
    c.state.asked = {stage: shown}
    first = "what was shown has changed since, so the earlier yes does not cover it. " if c.approved else ""
    return Outcome("ask_owner", f"{first}{message}. Carry on only with their yes: --approved with their own words", show=show)


def _yes(c: Ctx) -> str:
    """The owner's words, used up."""
    words, c.approved, c.state.asked = c.approved, "", {}
    return words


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


def _begin(c: Ctx) -> Outcome:
    """Every call checks that the machine and the channel are ready; the first takes the story."""
    ready, start = _preflight(c), c.state.stage("start")
    if ready.status != "done" or start.outputs.get("claimed"):
        return ready if ready.status != "done" else Outcome("done", start.detail, outputs=start.outputs)
    save_state(c.edir, c.state)  # so a run killed while it takes the story is found again
    return _claim(c)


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
    return Outcome("done", f"{c.state.story_id} claimed as {c.slug}", outputs=c.state.stage("start").outputs | {"claimed": c.state.story_id})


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

    looked = quotes.look_up(c.root, c.slug, dos)
    g = gate_research(dos, d.get("brief"), c.root, looked)
    if not g.passed:
        return Outcome("needs_author", "fix the dossier", [f], g.failures(), repair=True)
    return Outcome("done", "research gate passed", outputs={"quotes_unread": quotes.unread(dos, looked)})


TELLINGS, STORY = "01_story/tellings.yaml", "01_story/story.yaml"


def _tell(c: Ctx) -> Outcome:
    """From three tellings to a script a stranger would keep watching. Words already recorded are
    settled: they are checked against their sources and not weighed again."""
    try:
        d = load_all(c.edir)
    except ValueError as e:
        return Outcome("needs_author", "a document cannot be read", [c.rel(str(e).split(":")[0])], [str(e)], repair=True)
    f, brief, story = c.rel(STORY), d["brief"], d["story"]
    written, voiced = story is not None and bool(story.scenes), bool(brief and brief.voice)
    settled = written and P.settled(c.root, c.slug, d["script"])
    cfg = film_config(c.root, c.slug)
    try:
        if voiced and not settled:
            out = _weigh_tellings(c, d["tellings"], cfg["story"])
            if out:
                return out
        if not written:
            return Outcome("needs_author", "write the chosen telling as scenes: what is said, what is shown, what is left silent", write=[f])
        g = P.weigh(c.root, c.slug, P.story_gate(c.root, c.slug, d))
        if not g.passed:
            return Outcome("needs_author", "fix the story", [f], g.failures(), repair=True)
        slots = timing.story_slots(c.edir)
        clock = measures(story, slots)
        if settled or not voiced:
            return Outcome("done", "story gate passed", outputs=clock)
        r = reader.read_script(c.root, c.slug, story, d["research"], slots)
    except reader.NoReader as e:
        return _no_reader(c, e)
    g = P.weigh(c.root, c.slug, P.reading_gate(c.root, c.slug, d))
    if g.passed:
        return Outcome("done", f"read by {r.by} (script {r.round}): {r.whole.verdict}", outputs=clock)
    why = "a fresh reader has read the script; change the story where they are right, and answer the points you leave standing"
    return Outcome("needs_author", why, [f, c.rel(reader.FILE)], g.failures())


def _weigh_tellings(c: Ctx, t, cfg: dict) -> Outcome | None:
    f = c.rel(TELLINGS)
    if t is None or not t.tellings:
        return Outcome("needs_author", f"write {cfg['tellings']} tellings of it, each under {cfg['pitch_words']} words, before any script", write=[f])
    g = gate_tellings(t, cfg)
    if g.passed:
        k = reader.read_tellings(c.root, c.slug, t)
        g = gate_tellings(t, cfg, k.keep)
    return None if g.passed else Outcome("needs_author", "weigh the tellings", [f], g.failures())


def _no_reader(c: Ctx, e: reader.NoReader) -> Outcome:
    waiting = [str(p.relative_to(c.root)) for p in e.waiting]
    why = (
        "no fresh reader answered. Sign one in (config.yaml reader.with), or give each question below, alone, to a new helper that has "
        "seen nothing of this film, and save its JSON answer beside it under the same name ending in .json. Never answer one yourself"
    )
    return Outcome("needs_author", why, [str(Path(p).with_suffix(".json")) for p in waiting], e.tried, outputs={"questions": waiting})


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


def _go_ahead(c: Ctx) -> Outcome:
    """The first stop: the story, the script, its playlist and what the narration costs, together."""
    unplaced = _needs_playlist(c)
    if unplaced:
        return unplaced
    d = _docs(c)
    brief, sc = d.get("brief"), d.get("script")
    cost, voice = 0, {}
    if brief and brief.voice and sc:
        voice = _voice_cost(c, sc)
        cost, cap = voice["credits"], voice["film_credit_budget"]
        if cap and cost > cap:
            why = f"the takes would cost about {cost} credits, over the film's {cap}: narrow the story to one incident and cut lines, never speed them up"
            return Outcome("needs_author", why, [c.rel(STORY)], [why], repair=True)
    shown = A.script_shown(c.root, c.slug)
    have = A.load(c.root, c.slug).get("go_ahead")
    if have and have.shown == shown and voice.get("chars", 0) <= have.chars - have.spent:
        return Outcome("done", f"the owner said yes: {have.words}")
    show = {
        "story": c.rel(STORY),
        "clock": measures(d["story"], timing.story_slots(c.edir)) if d.get("story") else {},
        "reading": _reading(c, d),
        "quotes_unread": c.state.stage("research").outputs.get("quotes_unread", []),
        "playlist": shelf_line(Ledger.load(c.root), c.state.story_id),
        "voice": voice,
    }
    stop = _owner(
        c, "go_ahead", A.digest(shown, cost), "show the owner the story, what the fresh reader made of it, the playlist and the narration's cost together", show
    )
    if stop:
        return stop
    words = _yes(c)
    A.give(c.root, c.slug, "go_ahead", shown, words, voice.get("chars", 0))
    return Outcome("done", f"the owner said yes: {words}", outputs={"credits": cost})


def _reading(c: Ctx, d: dict) -> dict:
    """What the fresh reader made of this script, for the owner: its verdict, its points left standing
    with the writer's reasons, and the advice the story goes against."""
    r = reader.load(c.root, c.slug)
    if r is None or r.whole is None or r.script != script_digest(d["script"]):
        return {}
    gates = [P.weigh(c.root, c.slug, g(c.root, c.slug, d)) for g in (P.story_gate, P.reading_gate)]
    return {
        "by": r.by,
        "scripts_read": r.round,
        "verdict": r.whole.verdict,
        "why": r.whole.why,
        "retold": r.whole.retell,
        "who_chooses": r.whole.chooser,
        "left_standing": [{"point": v, "because": r.answers.get(k, "")} for k, v in points(r).items()],
        "advice_not_taken": [x for g in gates for x in g.departures()],
    }


def _voice_cost(c: Ctx, sc) -> dict:
    from ..voice import takes as T

    p, el = T.plan(c.root, c.slug, sc), film_config(c.root, c.slug)["elevenlabs"]
    return {
        "make": [r.id for r in p.make],
        "reuse": [r.id for r in p.reuse],
        "chars": p.chars,
        "credits": T.credits(p.chars, c.root),
        "list_credits": p.chars,
        "model_id": el["model_id"],
        "film_credit_budget": int(el.get("film_credit_budget", 0)),
    }


def _voice(c: Ctx) -> Outcome:
    """Reuse valid cached or imported takes at no cost; ask for the approved ones to be recorded."""
    from ..env import secret
    from ..voice import KEY_NAME
    from ..voice import takes as T

    d = _docs(c)
    brief, sc = d.get("brief"), d.get("script")
    if not (brief and brief.voice):
        return Outcome("skipped", "no narration")
    if sc is None:
        return Outcome("needs_author", "a narrated film needs its script", write=[c.rel(STORY)])
    p = T.plan(c.root, c.slug, sc)
    if p.make:
        v = _voice_cost(c, sc)
        cost, left = v["credits"], A.chars_left(c.root, c.slug)
        if p.chars > left:  # a line read again, or a longer direction, costs more than was agreed
            why = f"{len(p.make)} lines would cost about {cost} credits, more than the owner has agreed to"
            stop = _owner(c, "voice", A.digest(A.script_shown(c.root, c.slug), p.chars, left), why, {"voice": v})
            if stop:
                return stop
            A.allow_more(c.root, c.slug, p.chars, _yes(c))
        by_key = bool(secret(c.root, KEY_NAME))
        how = f"`python -m sutradhar voice make {c.slug}`" if by_key else f"`python -m sutradhar voice requests {c.slug}`, the connector and `voice import`"
        why = f"record the lines the owner approved ({', '.join(v['make'])}; about {cost} credits on {v['model_id']}) with {how}"
        return Outcome("needs_author", why, [c.rel("voice/")], outputs=v | {"provider": "rest_api" if by_key else "connector_import"})
    takes = T.load_manifest(c.root, c.slug)
    bad = [x for t in takes.values() for x in T.check(t, c.root)]
    if bad:
        return Outcome("needs_author", "a take fails the voice check: replace it or rewrite the line", [c.rel("voice/manifest.json")], bad, repair=True)
    speech = sum(t.speech for t in takes.values())
    return Outcome("done", f"{len(takes)} takes, {speech:.1f} s of speech", outputs={"lines": len(takes), "speech_s": round(speech, 2)})


PLAN_DOCS = ("00_brief.yaml", STORY, "02_bible.yaml", "03_timeline.yaml")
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


def _staging(c: Ctx) -> Outcome:
    from .. import staging as ST

    f = c.rel(ST.FILE)
    if _is_starter(c, ST.FILE):
        return Outcome("needs_author", "stage the key scenes two or three ways each, every way a small film file of its own, to be tried as stills", write=[f])
    try:
        g = ST.gate(c.root, c.slug)
        if not g.passed:
            return Outcome("needs_author", "fix the staging trials", [f], g.failures(), repair=True)
        sheet = ST.folder(c.root, c.slug) / "staging.jpg"
        if not ST.drawn(c.root, c.slug):
            ST.draw(c.root, c.slug)
        todo = ST.undecided(c.root, c.slug)
    except (RuntimeError, ValueError) as e:
        return Outcome("needs_author", "a staging trial does not run", [f], str(e).splitlines()[-12:], repair=True)
    shown = str(sheet.relative_to(c.root))
    if todo:
        why = f"look at {shown}, the options side by side, and set each scene's pick with what makes it the better picture"
        return Outcome("needs_author", why, [f], todo, outputs={"staging": shown})
    return Outcome("done", f"{len(ST.load(c.root, c.slug).scenes)} key scenes tried and picked", outputs={"staging": shown})


def _film(c: Ctx) -> Outcome:
    """The key scenes tried as stills, then the film built from the picks."""
    tried = _staging(c)
    return tried if tried.status != "done" else _picture(c)


def _picture(c: Ctx) -> Outcome:
    todo = [n for n in FILM_FILES if _is_starter(c, n)]
    if todo:
        return Outcome("needs_author", "write the film (film.mjs with the theatre library) and its score (score.py)", write=[c.rel(n) for n in todo])
    try:
        cg, _ = P.cast_gate(c.root, c.slug)
        g, plan = P.plan_gate(c.root, c.slug)
        fresh, action = P.fresh_gate(c.root, c.slug), P.action_gate(c.root, c.slug)
    except (RuntimeError, ValueError) as e:
        return Outcome("needs_author", "film.mjs does not run", [c.rel("film.mjs")], str(e).splitlines()[-12:], repair=True)
    if not cg.passed:
        return Outcome(
            "needs_author",
            "cast every puppet from its character in theatre/cast, and make the look-alikes distinct there (the stage skill, characters.md)",
            [c.rel("film.mjs"), "theatre/cast/"],
            cg.failures(),
            repair=True,
        )
    if not g.passed:
        return Outcome("needs_author", "fix the director's plan in film.mjs", [c.rel("film.mjs")], g.failures(), repair=True)
    if not action.passed:
        return Outcome(
            "needs_author", "set right what the characters do (theatre/actions has each action ready)", [c.rel("film.mjs")], action.failures(), repair=True
        )
    if not fresh.passed:
        return Outcome("needs_author", "make this film its own", [c.rel("film.mjs"), c.rel("choices.yaml")], fresh.failures(), repair=True)
    return Outcome("done", f"film and score written; {len(plan['shots'])} shots planned", outputs={"shots": len(plan["shots"])})


def _look(c: Ctx) -> Outcome:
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
        f"look at {sheet} (every shot) and {cast or 'the cast sheet'} against the stage skill's picture standard, fix film.mjs where a "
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
    c.state.add_cost("plates_drawn", res["plates"]["drawn"])
    c.state.add_cost("render_seconds", time.monotonic() - t0)
    qa = res.get("qa", {})
    if not qa.get("passed"):
        fails = [k for k, ok in qa.get("checks", {}).items() if not ok]
        return Outcome("needs_author", "QA failed on the render", [c.rel("film.mjs"), c.rel("score.py")], fails, repair=True)
    return Outcome("done", "rendered, QA passed, review pack built", outputs={"video": str(_mp4(c).relative_to(c.root))})


def _review(c: Ctx) -> Outcome:
    mp4, rdir = _mp4(c), build_dir(c.root, c.slug) / "review"
    try:
        rec = sign_off(rdir, mp4)
    except ReviewError as e:
        return Outcome(
            "needs_author",
            "watch the film and the review sheets, fix what fails, tick every line",
            write=[str((rdir / "REVIEW.md").relative_to(c.root))],
            failures=[str(e)],
        )
    entry = record_review(c.root, c.slug, rec)
    return Outcome("done", "watched, passed and recorded in the ledger", outputs={"sha256": rec["sha256"], "ledger": entry})


def _release(c: Ctx) -> Outcome:
    """The release folder, then the owner's yes and the upload."""
    v = Ledger.load(c.root).video(c.slug)
    if v is not None and v.status in ("scheduled", "published", "verified"):
        return Outcome("done", f"{v.status}: {v.youtube.get('url', '')}")
    built = _package(c)
    return built if built.status != "done" else _schedule(c)


def _package(c: Ctx) -> Outcome:
    """Check 04_release.yaml and build the release folder (no network, nothing spent)."""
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


def _schedule(c: Ctx) -> Outcome:
    """The second stop, then the last step: the finished film, its title and its time are the
    owner's yes; the upload is private, scheduled, put in its playlist and read back."""
    from ..publish import publisher as PB
    from ..publish.release import ReleaseError

    led = Ledger.load(c.root)
    v = led.video(c.slug)
    try:
        p = PB.plan(c.root, c.slug, slot=_slot_asked(c))
    except (PB.PublishError, ReleaseError) as e:
        return Outcome("blocked", str(e))
    on = p["mode"] == "on"
    shown = A.digest(v.sha256, p["title"], p["playlist"], p["publish_at"])
    have = A.load(c.root, c.slug).get("schedule")
    if not (have and have.shown == shown and v.approved_at):
        show = {
            "film": str(_mp4(c).relative_to(c.root)),
            "title": p["title"],
            "goes_public": p["publish_at"] if on else "not scheduled: publishing is off",
            "playlist": p["playlist"],
            "metadata": c.rel("metadata.md"),
            "advice_not_taken": _departures(c),
            "rules_to_drop": P.worn_rules(c.root),
            "costs": c.state.costs,
            "effort": c.state.effort(),
        }
        stop = _owner(c, "schedule", shown, "show the owner the finished film, its title and when it goes public", show)
        if stop:
            stop.outputs = {"publish_at": p["publish_at"]}
            return stop
        words = _yes(c)
        A.give(c.root, c.slug, "schedule", shown, words)
        v.approved_at = now()
        v.history.append({"at": v.approved_at, "status": v.status, "why": "the owner approved the film, its title and its time"})
        led.save()
    if not on:
        return Outcome("done", "approved; publishing is off, so nothing was uploaded")
    try:
        rec = PB.publish(c.root, c.slug, _youtube(c.root), slot=p["publish_at"], log=lambda *a: None)
    except RuntimeError as e:  # no sign-in, no connection, still processing: the same yes stands
        return Outcome("blocked", f"not scheduled yet: {e}", outputs={"publish_at": p["publish_at"]})
    return Outcome("done", f"scheduled, private until {rec['publish_at']}: {rec['url']}", outputs={"url": rec["url"], "publish_at": rec["publish_at"]})


def _slot_asked(c: Ctx) -> str:
    """The time the owner was last shown, while it is free and there is time to upload for it."""
    from ..publish.publisher import taken
    from ..publish.schedule import parse

    at = c.state.stage("release").outputs.get("publish_at", "")
    lead = config(c.root)["publish"]["lead_minutes"] * 60
    free = at not in taken(Ledger.load(c.root), c.slug)
    return at if at and free and (parse(at) - parse(now())).total_seconds() > lead else ""


def _youtube(root: Path):
    from ..publish.youtube import YouTube

    return YouTube.from_env(root)


def _departures(c: Ctx) -> list[dict]:
    f = build_dir(c.root, c.slug) / "review" / "gates.json"
    return [x for g in json.loads(f.read_text(encoding="utf-8")) for x in g.get("departures", [])] if f.exists() else []


STAGE_FUNCS = {
    "start": _begin,
    "research": _research,
    "tell": _tell,
    "go_ahead": _go_ahead,
    "voice": _voice,
    "plan": _plan,
    "film": _film,
    "look": _look,
    "make": _make,
    "review": _review,
    "release": _release,
}


# ------------------------------------------------------------------ inputs
def stage_inputs(c: Ctx, name: str) -> str | None:
    """The hash a done stage is kept for; None for the start, which is checked on
    every call, and for the owner's yes, which is kept with what they were shown (approval.py)."""
    e = c.edir
    drawn = [e / "film.mjs", *sorted((e / "staging").glob("*.mjs"))]
    library = sorted(imported(drawn) - set(drawn))  # the theatre's files this film is drawn with, and no others
    scene = _episode_files(c) + [*library, c.root / "config.yaml", *sorted(imported([c.root / "sutradhar/pipeline.py"]))]
    files = {
        "research": [e / "01_research/dossier.yaml", e / "00_brief.yaml"],
        "tell": [e / "01_story", e / "01_research/dossier.yaml", e / "00_brief.yaml", e / "choices.yaml"],
        "voice": [e / STORY, e / "episode.yaml", e / "00_brief.yaml", e / "voice"],
        "plan": [e / f for f in PLAN_DOCS] + [e / "01_research/dossier.yaml", e / "choices.yaml"],
        "film": [e / "02_staging.yaml", e / "staging", e / "film.mjs", e / "score.py", e / "choices.yaml", *library],
        "look": scene + [build_dir(c.root, c.slug) / "film" / "storyboard" / "approved.json"],
        "make": scene,
        "review": [_mp4(c), build_dir(c.root, c.slug) / "review" / "REVIEW.md"],
        "release": [e / "04_release.yaml", e / "01_research/dossier.yaml", e / STORY, e / "00_brief.yaml", _mp4(c)],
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
    skip = {"state.json", ".run.lock", "__pycache__", "04_release.yaml", "metadata.md", "metadata.json", A.FILE}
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


def _format_guide(c: Ctx) -> str:
    """What is particular to this film's format; "" while its brief names one that does not exist."""
    try:
        return format_of(c.root, c.slug).guide
    except ValueError:
        return ""


SKILLS = {"research": ("story",), "tell": ("story",), "plan": ("stage", "sound"), "film": ("stage", "sound"), "look": ("stage",)}
SKILLS |= {"make": ("stage", "sound"), "review": ("stage", "sound"), "release": ("release",)}


def skills(stage: str) -> list[str]:
    """The craft a stage needs, and nothing else of it."""
    return [f".claude/skills/{k}/SKILL.md" for k in SKILLS.get(stage, ())]


def _result(c: Ctx, stage: str, out: Outcome) -> dict:
    st = c.state.stages.get(stage)
    nxt = f"python -m sutradhar run {c.slug}" + (' --approved "<their words>"' if out.status == "ask_owner" else "")
    return {
        "run_id": c.state.run_id,
        "slug": c.slug,
        "story_id": c.state.story_id,
        "status": out.status,
        "stage": stage,
        "message": out.message,
        "write": out.write,
        "failures": out.failures,
        "show": out.show,
        "attempts": st.attempts if st else 0,
        "skills": skills(stage),
        "runbook": f"docs/RUNBOOK.md#{stage}",
        "format_guide": _format_guide(c),
        "costs": c.state.costs,
        "next": "" if out.status == "done" else nxt,
    }


# ------------------------------------------------------------------ the run
def run(
    root: Path,
    slug: str | None = None,
    *,
    story: str | None = None,
    topics: Path | None = None,
    pick: str | None = None,
    workers: int = 4,
    log=print,
    approved: str | None = None,
) -> dict:
    """Start a film or carry one on. With nothing named it is the roadmap's next film. `approved`
    is the owner's yes, in their words, to what this film last stopped to show them."""
    if approved is not None and not (slug and approved.strip()):
        return _stop("go_ahead", "--approved goes with the film's slug and the owner's own words")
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
    if approved and not st.asked:
        return _stop("go_ahead", f"{st.slug} is not waiting for the owner: run it without --approved")
    c = Ctx(root, st.slug, st, workers, log, (approved or "").strip())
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
        return _stop("start", str(err)) | say
    except RuntimeError as err:  # no sign-in or no connection
        return _stop("start", f"the channel could not be read, so the next film is not chosen: {err}")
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
    return _stop("start", why) | {"status": "needs_author", "write": [f], "next": f"python -m sutradhar run --topics {f} --pick {e.story}"} | say


def _made_again(root: Path, slug: str, st: RunState) -> None:
    """A film taken off the channel is made again in its own folder: its research, script and
    recorded voice stand, and everything from the plan on is done anew."""
    v = Ledger.load(root).video(slug)
    if v is not None and v.status == "withdrawn" and st.stage("start").outputs.pop("claimed", ""):
        st.run_id = _run_id()
        st.reset_after("voice")
        st.note("start", "pending", "withdrawn from the channel: made again")


def _run_id() -> str:
    return f"run-{now().replace(':', '').replace('-', '')[:15]}"


def _stop(stage: str, message: str, failures: list[str] | None = None) -> dict:
    return {"status": "blocked", "stage": stage, "message": message, "failures": failures or [], "runbook": f"docs/RUNBOOK.md#{stage}"}


def _start(root: Path, slug: str | None, story: str | None, topics: Path | None = None, pick: str | None = None) -> RunState | dict:
    pf = preflight(root)
    if not pf.passed:
        return _stop("start", "pre-flight checks failed", pf.failures())
    led = Ledger.load(root)
    record = None
    if topics:
        try:
            chosen, ranked = choose(led, load_research(Path(topics)), pick, lambda able: reader.order_topics(root, Path(topics), able))
        except reader.NoReader as e:
            c = Ctx(root, "", RunState(slug=""))
            out = _no_reader(c, e)
            again = f"python -m sutradhar run --topics {topics}"
            return _stop("start", out.message, out.failures) | {"status": out.status, "write": out.write, "next": again}
        except (ValueError, OSError) as e:
            return _stop("start", str(e))
        story = chosen.story.id
        top = next(r for r in ranked if r.id == story)
        why, place = ("picked by the person who started the run; " if pick else "") + "; ".join(top.why), top.place
        record = {"from": str(topics), "chosen": chosen.model_dump(exclude_defaults=True), "ranking": [r.as_dict() for r in ranked]}
    elif story:
        if story not in led.stories:
            return _stop("start", f"no recorded story {story!r}: research topics and start with `run --topics <file>`")
        why, place = "a recorded story, named by the person who started the run", None
    else:
        return _stop("start", f"episodes/{slug} names no story in its brief: start it with `run --topics <file>`")
    old = film_of(led, story)
    slug = slug or (old.slug if old is not None and old.status == "withdrawn" else _free_slug(led, story, root))
    if record:
        import yaml

        f = episode_dir(root, slug) / TOPIC
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(yaml.safe_dump(record, allow_unicode=True, sort_keys=False, width=110), encoding="utf-8")
    st = RunState(slug=slug, story_id=story, run_id=_run_id(), started_at=now())
    st.stage("start").outputs = {"story": story, "place": place}
    st.note("start", "pending", f"{story}: {why}")
    return st


def _loop(c: Ctx) -> dict:
    st, max_repairs = c.state, config(c.root)["run"]["max_repairs"]
    out = Outcome("done", "the film is finished")
    for name in STAGES:
        s = st.stage(name)
        before = stage_inputs(c, name)
        if name != "start" and s.status in ("done", "skipped") and (before is None or s.inputs == before):
            continue
        rerun = s.status in ("done", "skipped") and before is not None  # its inputs changed since it was done
        fresh = name != "start" or s.status != "done"
        out = STAGE_FUNCS[name](c)
        st.note(name, out.status, out.message)
        if fresh:
            _spent(c, s)
        if out.status in ("done", "skipped"):
            if rerun:
                st.reset_after(name)
            s.status, s.at, s.detail, s.outputs = out.status, now(), out.message, out.outputs
            s.inputs = stage_inputs(c, name) or ""
            save_state(c.edir, st)
            continue
        if out.repair:  # a new fault is a step forward; the same one again and again is not
            s.attempts = s.attempts + 1 if s.detail == out.message else 1
        if s.attempts > max_repairs:
            out = Outcome("failed", f"{name} still fails after {max_repairs} fixes; the episode is parked", out.write, out.failures)
            _park(c, name)
        s.status, s.at, s.detail, s.outputs = out.status, now(), out.message, s.outputs | out.outputs
        save_state(c.edir, st)
        return _result(c, name, out)
    return _result(c, "release", Outcome("done", st.stage("release").detail))


def _seconds(at: str) -> float:
    from ..publish.schedule import parse

    return parse(at).timestamp()


def _spent(c: Ctx, s) -> None:
    """Count this try and the time since the last one, unless the owner was thinking or the agent was away."""
    at, last = _seconds(now()), c.state.seen_at
    gap = at - _seconds(last) if last and s.status != "ask_owner" else 0.0
    s.tries += 1
    s.minutes += gap / 60 if gap <= config(c.root)["run"]["break_minutes"] * 60 else 0.0
    c.state.seen_at = now()


def _park(c: Ctx, stage: str) -> None:
    try:
        led = Ledger.load(c.root)
        if led.video(c.slug) and led.video(c.slug).status in LIVE:
            led.progress(c.slug, "failed", f"parked: {stage} failed {config(c.root)['run']['max_repairs']} fixes in run {c.state.run_id}")
            led.save()
    except LedgerError:
        pass


def _finish(c: Ctx) -> None:
    """Copy what the run spent and what each stage took into the ledger entry."""
    led = Ledger.load(c.root)
    v = led.video(c.slug)
    if v is not None and (v.costs, v.effort) != (c.state.costs, c.state.effort()):
        v.costs, v.effort = dict(c.state.costs), c.state.effort()
        led.save()
