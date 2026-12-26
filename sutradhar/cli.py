"""Sutradhar: make a finished, reviewed film from an episode folder.

Episodes
    python -m sutradhar new <slug>       scaffold episodes/<slug>/ from the starter
    python -m sutradhar status <slug>    which documents exist and whether each gate passes
    python -m sutradhar check <slug>     run every pre-production gate (brief .. timeline, takes)
    python -m sutradhar plan <slug>      the director's shots for film.mjs, and the plan gate
    python -m sutradhar storyboard <slug> [--approve]
                                         a frame per shot, the cast sheet and the continuity gate;
                                         --approve signs it off once looked at
    python -m sutradhar score <slug>     make and master the sound only (after plan)
    python -m sutradhar make <slug>      the whole film: gates, plan, sound, storyboard, render, QA, review
                                         only the plates that changed are drawn; --fresh draws them all
    python -m sutradhar qa <slug>        re-run QA on build/<slug>/output/<slug>.mp4
    python -m sutradhar approve <slug>   sign off once every line of review/REVIEW.md is ticked

Characters (theatre/cast; .claude/skills/stage/characters.md)
    python -m sutradhar cast             review the cast library: described, marked, locked, no look-alikes
    python -m sutradhar cast --try F     measure designs in F (a JSON list) against the library first
    python -m sutradhar cast --lock      lock the library's designs after a deliberate redesign

Runs (docs/RUNBOOK.md)
    python -m sutradhar run              make the roadmap's next film, or carry it on; prints the next step
    python -m sutradhar run <slug> | --topics FILE [--pick ID] | --story ID
                                         a film named by the owner: carry it on, start it from topic
                                         research, or make a recorded story again
    python -m sutradhar preflight [--voice-left N] [--voice-chars N]
    python -m sutradhar topics <file>    check topic research and rank its proposals as a fresh reader does

    python -m sutradhar quotes [<slug>...]
                                         look for each dossier's quotes on the pages they cite (every film when none is named)

Narration (ElevenLabs; docs/INTEGRATIONS.md)
    python -m sutradhar voice status | plan <slug> | make <slug>
    python -m sutradhar voice requests <slug> | import <slug> <line> <file> [--made made.json] [--words words.json]
    python -m sutradhar voice times <slug> | restore <slug> | retime <slug> --tempo T

Release and YouTube (docs/INTEGRATIONS.md)
    python -m sutradhar thumbnail <slug> draw the three thumbnail options and check them
    python -m sutradhar metadata <slug>  check the release text, write episodes/<slug>/metadata.md
    python -m sutradhar package <slug>   check 04_release.yaml, build build/<slug>/release
    python -m sutradhar youtube auth | check [--enable] | plan <slug> | publish <slug> | verify <slug> | sync
    python -m sutradhar youtube place <slug> | move <slug> --to <day> [--yes] | hide <video or playlist id>... [--yes]

The roadmap (ledger/roadmap.yaml: the playlists, and the films made next)
    python -m sutradhar roadmap show
    python -m sutradhar roadmap add <story> [--tells "..."] [--before <story>]
                                         queue a film the owner has chosen
    python -m sutradhar roadmap place <story> --playlist <id> [--at <place>] [--title "..." --about "..." --why "..."]
                                         put a film in the playlist it belongs to, or in a new one

Making a film again (docs/RUNBOOK.md, "Making a film again")
    python -m sutradhar repro check <slug>          is everything the film is made from committed?
    python -m sutradhar repro compare <a.mp4> <b.mp4>   is a re-render the same film?
    python -m sutradhar repro tools                 the tool versions renders are made with

The ledger (ledger/*.yaml: stories, films, judgments, the kill switch)
    python -m sutradhar ledger validate | list [--status S] | show <id>
    python -m sutradhar ledger check "<idea or story id>"
    python -m sutradhar ledger judge same|different|dropped <story> [<other>] --why "..."
    python -m sutradhar ledger claim <story> <slug> | release <slug> | release --stale
    python -m sutradhar ledger remove <slug> --why "..." [--yes]
                                         take an entry out; shows the change, --yes makes it
    python -m sutradhar ledger pause --why "..." | resume

Exit code 0 when the command succeeds, 2 when a gate, QA check or duplicate check fails, 3
when a run waits for a document to be written, 1 on an error.
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
from pathlib import Path

from . import film, quotes
from . import pipeline as P
from .documents import load_all
from .episode import load_episode
from .gates import report_text
from .ledger import Candidate, Ledger, LedgerError, check, load_research, resolve, select
from .ledger.model import LIVE
from .paths import ROOT, STARTER, build_dir, episode_dir
from .qa import qa
from .reader import order_topics

COMMANDS = ("new", "status", "check", "plan", "storyboard", "score", "make", "qa")


def new(slug: str) -> int:
    dst = episode_dir(ROOT, slug)
    if dst.exists():
        print(f"episodes/{slug} already exists", file=sys.stderr)
        return 1
    shutil.copytree(STARTER, dst, ignore=shutil.ignore_patterns("__pycache__"))
    for f in dst.rglob("*.yaml"):
        f.write_text(f.read_text(encoding="utf-8").replace("starter", slug), encoding="utf-8")
    load_episode(ROOT, slug)
    print(f"created episodes/{slug}/. Fill in the documents, then: python -m sutradhar check {slug}")
    return 0


def run(cmd: str, slug: str, workers: int, approve_flag: bool = False, fresh: bool = False) -> int:
    if cmd == "new":
        return new(slug)
    if cmd == "make":
        res = P.make(ROOT, slug, workers=workers, fresh=fresh)
        return 0 if res["qa"]["passed"] else 2
    if cmd == "storyboard" and approve_flag:
        print(json.dumps(film.approve_storyboard(ROOT, slug), indent=2))
        return 0
    spec = load_episode(ROOT, slug)
    if cmd == "status":
        print(json.dumps(P.status(ROOT, slug, spec.duration), indent=2, ensure_ascii=False))
        return 0
    if cmd == "check":
        rs = P.check(ROOT, slug, spec.duration)
        print(report_text(rs))
        return 0 if all(r.passed for r in rs) else 2
    if cmd in ("plan", "storyboard"):
        cg, _ = P.cast_gate(ROOT, slug)
        g, plan = P.plan_gate(ROOT, slug)
        gates = [cg, g, P.action_gate(ROOT, slug)]
        if cmd == "storyboard":
            cont, board = P.continuity_gate(ROOT, slug, plan["shots"])
            gates.append(cont)
            print(json.dumps({k: board[k] for k in ("sheet", "cast", "shots")}, indent=2))
        else:
            print(json.dumps({"shots": len(plan["shots"]), "plan": str(build_dir(ROOT, slug) / "film" / "plan.json")}, indent=2))
        print(report_text(gates))
        return 0 if all(x.passed for x in gates) else 2
    if cmd == "score":
        film.plan(ROOT, slug)
        P.build_score(ROOT, spec)
        print(json.dumps(P.build_master(ROOT, spec)))
        return 0
    rep = qa(spec, build_dir(ROOT, slug) / "output" / f"{slug}.mp4")
    print(json.dumps(rep, indent=2))
    return 0 if rep["passed"] else 2


def ledger_cmd(a) -> int:
    led = Ledger.load(ROOT)
    out: object
    code = 0
    if a.action == "validate":
        problems = []
        for v in led.videos:
            if v.status not in LIVE:
                continue
            r = check(Candidate.from_story(v.story), led, own_slug=v.slug)
            if r.verdict in ("duplicate", "review"):
                problems.append({"slug": v.slug, **r.as_dict()})
        out = {"stories": len(led.stories), "videos": len(led.videos), "judgments": len(led.judgments), "paused": led.control.paused, "near_made": problems}
        code = 2 if any(p["verdict"] == "duplicate" for p in problems) else 0
    elif a.action == "list":
        out = [f"{v.status:13} {v.slug:28} {v.story_id:28} {v.story.title_en}" for v in led.videos if not a.status or v.status == a.status]
        print("\n".join(out))
        return 0
    elif a.action == "show":
        key = a.args[0] if a.args else ""
        s = led.stories.get(key) or (led.video(key).story if led.video(key) else None)
        if s is None:
            raise ValueError(f"no recorded story or production {key!r}")
        films = [v.model_dump(exclude={"story"}, exclude_defaults=True) for v in led.videos if v.story_id == s.id]
        out = {"story": s.model_dump(exclude_defaults=True), "videos": films}
    elif a.action == "check":
        text = " ".join(a.args)
        c = Candidate.from_story(led.stories[text]) if text in led.stories else Candidate.from_text(text)
        v = check(c, led)
        out = v.as_dict() | ({} if text in led.stories else {"closest_made_stories": resolve(text, led)})
        code = 0 if v.verdict == "distinct" else 2
    elif a.action == "judge":
        if not a.args or a.args[0] not in ("same", "different", "dropped") or len(a.args) < 2:
            raise ValueError("ledger judge same|different|dropped <story> [<other>] --why ...")
        j = led.judge(a.args[0], a.args[1], a.args[2] if len(a.args) > 2 else "", a.why or "", by=a.by)
        led.save()
        out = j.model_dump()
    elif a.action == "claim":
        if len(a.args) != 2:
            raise ValueError("ledger claim <story> <slug> [--topics FILE]")
        if a.topics:
            hit = next((p for p in load_research(Path(a.topics)).proposals if p.story.id == a.args[0]), None)
            if hit is None:
                raise ValueError(f"no proposal {a.args[0]!r} in {a.topics}")
            story = hit.story
        elif a.args[0] in led.stories:
            story = led.stories[a.args[0]]
        else:
            raise ValueError(f"{a.args[0]!r} is not a recorded story: name the topic research it comes from with --topics")
        out = led.claim(story, a.args[1], by=a.by or "manual").model_dump(exclude_defaults=True)
        led.save()
    elif a.action == "release":
        if a.stale:
            out = {"released": led.release_stale()}
        elif a.args:
            out = led.progress(a.args[0], "failed", a.why or "released by hand").model_dump(exclude_defaults=True)
        else:
            raise ValueError("ledger release <slug> | --stale")
        led.save()
    elif a.action == "remove":
        if len(a.args) != 1:
            raise ValueError('ledger remove <slug> --why "..." [--yes]')
        v = led.video(a.args[0])
        j = led.remove(a.args[0], a.why or "")
        out = {
            "removed": bool(a.yes),
            "entry": {"slug": v.slug, "story": v.story_id, "status": v.status, "video": v.youtube.get("url", ""), "privacy": v.youtube.get("privacy", "")},
            "recorded": j.model_dump(exclude={"at"}),
            "kept": "the episode's files and the video on YouTube are not touched; the story may be made again",
        }
        if a.yes:
            led.save()
        else:
            out["next"] = "nothing changed yet: run it again with --yes"
    elif a.action in ("pause", "resume"):
        led.control.paused, led.control.paused_reason = a.action == "pause", (a.why or "") if a.action == "pause" else ""
        led.save()
        out = led.control.model_dump()
    print(json.dumps(out, indent=2, ensure_ascii=False))
    return code


def roadmap_cmd(a) -> int:
    from .ledger import roadmap as RM

    led = Ledger.load(ROOT)
    if a.action != "show" and not a.story:
        raise ValueError("roadmap show | add <story> | place <story> --playlist <id>")
    if a.action == "add":
        RM.add(led, a.story, tells=a.tells, before=a.before)
        led.save()
    elif a.action == "place":
        if not a.playlist:
            raise ValueError("roadmap place <story> --playlist <id>: `roadmap show` lists them")
        RM.place(led, a.story, a.playlist, at=a.at, title=a.title, about=a.about, why=a.why)
        led.save()
    print(RM.text(led))
    bad = led.roadmap.problems()
    for p in bad:
        print(f"  PROBLEM {p}")
    return 2 if bad else 0


def run_cmd(a) -> int:
    from .run import run as run_film
    from .run.orchestrator import EXIT

    res = run_film(ROOT, a.slug, story=a.story, topics=Path(a.topics) if a.topics else None, pick=a.pick, workers=a.workers, approved=a.approved)
    print(json.dumps(res, indent=2, ensure_ascii=False))
    return EXIT.get(res["status"], 1)


def preflight_cmd(a) -> int:
    from .run import preflight, record_voice_usage

    if a.voice_left is not None:
        print(json.dumps({"recorded": record_voice_usage(ROOT, a.voice_left)}))
    g = preflight(ROOT, voice_chars=a.voice_chars)
    print(report_text([g]))
    return 0 if g.passed else 2


def repro_cmd(a) -> int:
    from . import repro

    if a.action == "tools":
        print(json.dumps(repro.toolchain(ROOT), indent=2))
        return 0
    if a.action == "check":
        if len(a.args) != 1:
            raise ValueError("usage: python -m sutradhar repro check <slug>")
        r = repro.check(ROOT, a.args[0])
        print(f"{a.args[0]}: {'can be made again from git' if r.passed else 'cannot be made again from git yet'}")
        for p in r.problems:
            print(f"  PROBLEM {p}")
        for n in r.notes:
            print(f"  {n}")
        return 0 if r.passed else 2
    if len(a.args) != 2:
        raise ValueError("usage: python -m sutradhar repro compare <original.mp4> <re-render.mp4>")
    out = repro.compare(Path(a.args[0]), Path(a.args[1]))
    print(json.dumps(out, indent=2))
    return 0 if out["same"] else 2


def build_parser() -> argparse.ArgumentParser:
    ap = argparse.ArgumentParser(prog="python -m sutradhar", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="command", required=True, metavar="command")
    for cmd in COMMANDS:
        p = sub.add_parser(cmd)
        p.add_argument("slug")
        p.add_argument("--workers", type=int, default=4, help="render workers (make)")
        if cmd == "make":
            p.add_argument("--fresh", action="store_true", help="draw every plate again, also those that have not changed")
        if cmd == "storyboard":
            p.add_argument("--approve", action="store_true", help="sign off the storyboard before make")
    r = sub.add_parser("run", help="start the next film or carry one on")
    r.add_argument("slug", nargs="?")
    r.add_argument("--topics", help="the topic research file to choose the story from (research/topics/)")
    r.add_argument("--pick", help="with --topics: this proposal instead of the top-ranked one")
    r.add_argument("--story", help="a recorded story to make again (its earlier film withdrawn)")
    r.add_argument("--approved", metavar="WORDS", help="the owner said yes to what this film last stopped to show them: their own words")
    r.add_argument("--workers", type=int, default=4)
    ca = sub.add_parser("cast", help="review the cast library: no two characters alike")
    ca.add_argument("--try", dest="try_file", help="a JSON list of designs to measure against the library")
    ca.add_argument("--lock", action="store_true", help="lock the library's designs as they are")
    f = sub.add_parser("preflight", help="check tools, disk, ledger and voice budget")
    f.add_argument("--voice-left", type=int, help="record the voice characters left, read from the provider's usage page")
    f.add_argument("--voice-chars", type=int, default=0, help="check the budget for a film needing this many characters")
    i = sub.add_parser("topics", help="check topic research and rank its proposals")
    i.add_argument("file")
    qt = sub.add_parser("quotes", help="look for each dossier's quotes on the pages they cite")
    qt.add_argument("slugs", nargs="*")
    pk = sub.add_parser("package", help="check the release text and build the release folder")
    pk.add_argument("slug")
    tn = sub.add_parser("thumbnail", help="draw the thumbnail options from the built film and check them")
    tn.add_argument("slug")
    md = sub.add_parser("metadata", help="check the release text and write the metadata sheet")
    md.add_argument("slug")
    yt = sub.add_parser("youtube", help="sign in, check the channel, publish, sync")
    yt.add_argument("action", choices=("auth", "check", "plan", "publish", "verify", "sync", "place", "move", "hide"))
    yt.add_argument("args", nargs="*")
    yt.add_argument("--enable", action="store_true", help="check: turn publishing on")
    yt.add_argument("--yes", action="store_true", help="move, hide: make the change it showed")
    yt.add_argument("--to", default="", help="move: the day it goes public, YYYY-MM-DD")
    rm = sub.add_parser("roadmap", help="the playlists, and what is made next")
    rm.add_argument("action", choices=("show", "add", "place"))
    rm.add_argument("story", nargs="?", default="")
    rm.add_argument("--tells", default="", help="add: what it tells, for a story not yet researched")
    rm.add_argument("--before", default="", help="add: the film in the queue it goes ahead of")
    rm.add_argument("--playlist", default="", help="place: the playlist's id")
    rm.add_argument("--at", type=int, default=0, help="place: its place in the larger story (the end when left out)")
    rm.add_argument("--title", default="", help="place: a new playlist's title")
    rm.add_argument("--about", default="", help="place: a new playlist's description")
    rm.add_argument("--why", default="", help="place: why none of the playlists that stand suits")
    vc = sub.add_parser("voice", help="narration takes (ElevenLabs)")
    vc.add_argument("action", choices=("status", "plan", "requests", "make", "import", "times", "restore", "retime"))
    vc.add_argument("args", nargs="*")
    vc.add_argument("--made", help="import: a JSON file saying how the take was made (voice_id, model_id, settings, seed, history_item_id, note)")
    vc.add_argument("--words", help="import: a JSON file of the take's word timings from the provider")
    vc.add_argument("--tempo", type=float, default=1.0, help="retime: narration speed against the recording (1.08 = 8%% quicker)")
    rp = sub.add_parser("repro", help="check a film can be made again; compare a re-render")
    rp.add_argument("action", choices=("check", "compare", "tools"))
    rp.add_argument("args", nargs="*")
    lg = sub.add_parser("ledger", help="the channel's history")
    lg.add_argument("action", choices=("validate", "list", "show", "check", "judge", "claim", "release", "remove", "pause", "resume"))
    lg.add_argument("args", nargs="*")
    lg.add_argument("--status")
    lg.add_argument("--why")
    lg.add_argument("--by", default="")
    lg.add_argument("--stale", action="store_true")
    lg.add_argument("--yes", action="store_true", help="remove: make the change it showed")
    lg.add_argument("--topics", help="claim: the topic research the story comes from")
    return ap


def quotes_cmd(slugs: list[str]) -> int:
    missing = 0
    for slug in slugs or sorted(p.parent.parent.name for p in (ROOT / "episodes").glob("*/01_research/dossier.yaml")):
        d = load_all(episode_dir(ROOT, slug))["research"]
        if d is None:
            raise FileNotFoundError(f"{slug} has no 01_research/dossier.yaml")
        got = quotes.look_up(ROOT, slug, d)
        absent = [k for k, v in got.items() if v["quote"] == "missing"]
        missing += len(absent)
        print(f"{slug}: {sum(v['quote'] == 'found' for v in got.values())} of {len(got)} found on their page")
        for k in absent:
            print(f"  not on its page: {k}")
        for line in quotes.unread(d, got):
            print(f"  not read: {line}")
    return 2 if missing else 0


def cast_cmd(a) -> int:
    if a.lock:
        print(film.lock_library(ROOT))
        return 0
    designs = json.loads(Path(a.try_file).read_text(encoding="utf-8")) if a.try_file else None
    rep = film.library(ROOT, designs)
    g = P.G.gate_cast(rep, "library")
    for p in [p for p in rep["pairs"] if not p["kin"]][:5]:
        print(f"  {p['score']:.3f} (head {p['head']:.3f})  {p['a']} ~ {p['b']}{'' if p['ok'] else '  TOO ALIKE'}")
    print(report_text([g]))
    return 0 if g.passed else 2


def main(argv=None) -> int:
    a = build_parser().parse_args(argv)
    try:
        if a.command == "ledger":
            return ledger_cmd(a)
        if a.command == "topics":
            picks = select(Ledger.load(ROOT), load_research(Path(a.file)), lambda able: order_topics(ROOT, Path(a.file), able))
            print(json.dumps([p.as_dict() for p in picks], indent=2, ensure_ascii=False))
            return 0 if any(p.ok for p in picks) else 2
        if a.command == "run":
            return run_cmd(a)
        if a.command == "preflight":
            return preflight_cmd(a)
        if a.command == "cast":
            return cast_cmd(a)
        if a.command == "quotes":
            return quotes_cmd(a.slugs)
        if a.command == "package":
            from .publish.cli import package

            return package(ROOT, a.slug)
        if a.command in ("thumbnail", "metadata"):
            from .publish import cli as pc

            return getattr(pc, a.command)(ROOT, a.slug)
        if a.command == "youtube":
            from .publish.cli import youtube

            if a.action in ("plan", "publish") and not a.args:
                raise ValueError(f"usage: python -m sutradhar youtube {a.action} <slug>")
            if a.action == "move" and not (a.args and a.to):
                raise ValueError("usage: python -m sutradhar youtube move <slug> --to YYYY-MM-DD [--yes]")
            return youtube(ROOT, a.action, a.args, enable=a.enable, yes=a.yes, to=a.to)
        if a.command == "roadmap":
            return roadmap_cmd(a)
        if a.command == "repro":
            return repro_cmd(a)
        if a.command == "voice":
            from .voice.cli import main as voice_main

            return voice_main(ROOT, a.action, a.args, made=a.made, words=a.words, tempo=a.tempo)
        return run(a.command, a.slug, a.workers, approve_flag=getattr(a, "approve", False), fresh=getattr(a, "fresh", False))
    except P.GateFailed as e:
        print(f"sutradhar: {e}", file=sys.stderr)
        return 2
    except (FileNotFoundError, ValueError, RuntimeError, LedgerError) as e:  # VoiceError is a RuntimeError
        print(f"sutradhar: {e}", file=sys.stderr)
        return 1
