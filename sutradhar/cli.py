"""Sutradhar: make a finished, reviewed Short from an episode folder.

Episodes
    python -m sutradhar new <slug>       scaffold episodes/<slug>/ from the starter
    python -m sutradhar status <slug>    which documents exist and whether each gate passes
    python -m sutradhar check <slug>     run every pre-production gate (brief .. timeline)
    python -m sutradhar score <slug>     make and master the sound only
    python -m sutradhar art <slug>       03_art: colour script, model sheet, style frames
    python -m sutradhar board <slug>     03_art/storyboard.png, one panel per shot
    python -m sutradhar preview <slug>   sound, composition and a contact sheet
    python -m sutradhar make <slug>      the whole film: gates, sound, picture, render, QA, review
    python -m sutradhar qa <slug>        re-run QA on build/<slug>/output/<slug>.mp4
    python -m sutradhar approve <slug>   sign off once every line of review/REVIEW.md is ticked

Runs (docs/RUNBOOK.md)
    python -m sutradhar run [<slug>] [--story ID] [--mode offline|semi|auto]
                                         start the next film, or carry one on; prints the next step
    python -m sutradhar preflight [--mode M] [--voice-left N]
    python -m sutradhar ideate [-n 5]    the best available stories for variety

Narration (ElevenLabs; docs/INTEGRATIONS.md)
    python -m sutradhar voice status | plan <slug> | make <slug> --spend
    python -m sutradhar voice import <slug> <line> <file> [--made made.json] | times <slug> | restore <slug>

Release and YouTube (docs/INTEGRATIONS.md)
    python -m sutradhar package <slug>   check 07_release.yaml, build build/<slug>/release
    python -m sutradhar youtube auth | check [--enable] | plan <slug> | publish <slug> | sync

Making a film again (docs/RUNBOOK.md, "Making a film again")
    python -m sutradhar repro check <slug>          is everything the film is made from committed?
    python -m sutradhar repro compare <a.mp4> <b.mp4>   is a re-render the same film?
    python -m sutradhar repro tools                 the tool versions renders are made with

The ledger (ledger/*.yaml: stories, films, judgments, the kill switch)
    python -m sutradhar ledger validate | list [--status S] | show <id>
    python -m sutradhar ledger check "<idea or story id>"
    python -m sutradhar ledger judge same|different|dropped <story> [<other>] --why "..."
    python -m sutradhar ledger claim <story> <slug> | release <slug> | release --stale
    python -m sutradhar ledger pause --why "..." | resume

Exit code 0 when the command succeeds, 2 when a gate, QA check or duplicate check fails, 3
when a run waits for a document to be written, 1 on an error.
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys

from . import pipeline as P
from .art import make_art, storyboard
from .composition import mount
from .episode import load_episode
from .gates import report_text
from .ledger import Candidate, Ledger, LedgerError, check, rank, resolve
from .paths import ROOT, STARTER, build_dir, episode_dir
from .qa import qa
from .render import preview
from .review import approve, record_approval

COMMANDS = ("new", "status", "check", "score", "art", "board", "preview", "make", "qa", "approve")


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


def run(cmd: str, slug: str, workers: int) -> int:
    if cmd == "new":
        return new(slug)
    if cmd == "approve":
        bd = build_dir(ROOT, slug)
        rec = approve(bd / "review", bd / "output" / f"{slug}.mp4")
        print(json.dumps({"approved": rec, "ledger": record_approval(ROOT, slug, rec)}, indent=2, ensure_ascii=False))
        return 0
    if cmd == "make":
        res = P.make(ROOT, slug, workers=workers)
        return 0 if res["qa"]["passed"] else 2
    spec = load_episode(ROOT, slug)
    if cmd == "status":
        print(json.dumps(P.status(ROOT, slug, spec.duration), indent=2, ensure_ascii=False))
        return 0
    if cmd == "check":
        rs = P.check(ROOT, slug, spec.duration)
        print(report_text(rs))
        return 0 if all(r.passed for r in rs if r.stage != "art") else 2
    if cmd in ("art", "board"):
        comp = mount(ROOT, spec, audio=False)
        out = make_art(ROOT, spec, comp) if cmd == "art" else str(storyboard(ROOT, spec, comp))
        print(json.dumps(out, indent=2) if isinstance(out, dict) else out)
        return 0
    if cmd in ("score", "preview"):
        P.build_score(ROOT, spec)
        print(json.dumps(P.build_master(ROOT, spec)))
        if cmd == "preview":
            mount(ROOT, spec)
            print(preview(ROOT, spec))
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
        made = {s.id for s in led.made()}
        for s in led.stories.values():
            if s.id in made or s.status != "available":
                continue
            v = check(Candidate.from_story(s), led)
            if v.verdict in ("duplicate", "review"):
                problems.append({"story": s.id, **v.as_dict()})
        out = {"stories": len(led.stories), "videos": len(led.videos), "judgments": len(led.judgments), "paused": led.control.paused, "near_made": problems}
        code = 2 if any(p["verdict"] == "duplicate" for p in problems) else 0
    elif a.action == "list":
        out = [f"{s.status:9} {s.id:28} {s.title_en}" for s in led.stories.values() if not a.status or s.status == a.status]
        print("\n".join(out))
        return 0
    elif a.action == "show":
        if a.args[0] not in led.stories:
            raise ValueError(f"no story {a.args[0]!r}")
        s = led.stories[a.args[0]]
        out = {"story": s.model_dump(exclude_defaults=True), "videos": [v.model_dump(exclude_defaults=True) for v in led.videos if v.story_id == s.id]}
    elif a.action == "check":
        text = " ".join(a.args)
        c = Candidate.from_story(led.stories[text]) if text in led.stories else Candidate.from_text(text)
        v = check(c, led)
        out = v.as_dict() | ({} if text in led.stories else {"closest_catalog_stories": resolve(text, led)})
        code = 0 if v.verdict == "distinct" else 2
    elif a.action == "judge":
        if not a.args or a.args[0] not in ("same", "different", "dropped") or len(a.args) < 2:
            raise ValueError("ledger judge same|different|dropped <story> [<other>] --why ...")
        j = led.judge(a.args[0], a.args[1], a.args[2] if len(a.args) > 2 else "", a.why or "", by=a.by)
        led.save()
        out = j.model_dump()
    elif a.action == "claim":
        if len(a.args) != 2:
            raise ValueError("ledger claim <story> <slug>")
        out = led.claim(a.args[0], a.args[1], by=a.by or "manual", mode="manual").model_dump(exclude_defaults=True)
        led.save()
    elif a.action == "release":
        if a.stale:
            out = {"released": led.release_stale()}
        elif a.args:
            out = led.progress(a.args[0], "failed", a.why or "released by hand").model_dump(exclude_defaults=True)
        else:
            raise ValueError("ledger release <slug> | --stale")
        led.save()
    elif a.action in ("pause", "resume"):
        led.control.paused, led.control.paused_reason = a.action == "pause", (a.why or "") if a.action == "pause" else ""
        led.save()
        out = led.control.model_dump()
    print(json.dumps(out, indent=2, ensure_ascii=False))
    return code


def run_cmd(a) -> int:
    from .run import run as run_film
    from .run.orchestrator import EXIT

    res = run_film(ROOT, a.slug, story=a.story, mode=a.mode, workers=a.workers, commit=a.commit, remake=a.remake)
    print(json.dumps(res, indent=2, ensure_ascii=False))
    return EXIT.get(res["status"], 1)


def preflight_cmd(a) -> int:
    from .run import preflight, record_voice_usage

    if a.voice_left is not None:
        print(json.dumps({"recorded": record_voice_usage(ROOT, a.voice_left)}))
    g = preflight(ROOT, mode=a.mode, voice_chars=a.voice_chars)
    print(report_text([g]))
    return 0 if g.passed else 2


def repro_cmd(a) -> int:
    from pathlib import Path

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


def sheets_cmd(a) -> int:
    """Render a look's model sheets (cast lineup, turnarounds, faces, moves, symbols) to PNG."""
    import os
    import subprocess
    from pathlib import Path

    from .render import _node, chrome_path

    out = Path(a.out or ROOT / "build" / "sheets" / a.look)
    who = a.who or []
    jobs = ["cast", "marks:" + (who[0] if who else "")] + [f"{s}:{w}" for w in who for s in ("model", "faces", "moves")]
    if not who:
        raise ValueError("usage: python -m sutradhar sheets <look> <character> [<character> ...]")
    env = {**os.environ, "STUDIO_CHROME": chrome_path(ROOT)}
    r = subprocess.run([_node(), str(ROOT / "sutradhar" / "sheets.mjs"), a.look, str(out), *jobs], env=env, cwd=ROOT)
    return r.returncode


def selftest_cmd(a) -> int:
    """Plant every kind of fault in each test scene and check that the scene's own requirements
    catch it (sutradhar/quality/seeded.py). With --held-back, run only the held-back stories."""
    from .quality.seeded import report, run_scene, scene_dirs

    root = ROOT / "tests" / "fixtures" / ("held-back" if a.held_back else "scenes")
    results = [run_scene(d) for d in scene_dirs(root)]
    print(report(results))
    return 0 if results and all(r.passed for r in results) else 2


def critique_cmd(a) -> int:
    """`pack`: write the critics' viewing pack (sutradhar/quality/pack.py). `allow`: record a
    person's decision to let a film that used its critique rounds be fixed and judged again
    (08_review/critique.yaml, `granted`)."""
    from pathlib import Path

    from .paths import build_dir, episode_dir
    from .quality.critique import grant_rounds

    if a.action == "pack":
        from .quality.pack import build

        out = build(ROOT, a.slug, Path(a.out) if a.out else build_dir(ROOT, a.slug) / "critique")
        print(f"{a.slug}: critique pack in {out}")
        return 0
    if not (a.by and a.why):
        raise SystemExit("critique allow needs --by and --why")

    crit = grant_rounds(episode_dir(ROOT, a.slug), a.by, a.why, a.rounds)
    print(f"{a.slug}: {a.by} allowed {a.rounds} more round(s); the film may now take {crit.limit}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    ap = argparse.ArgumentParser(prog="python -m sutradhar", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="command", required=True, metavar="command")
    for cmd in COMMANDS:
        p = sub.add_parser(cmd)
        p.add_argument("slug")
        p.add_argument("--workers", type=int, default=4, help="render workers (make)")
    r = sub.add_parser("run", help="start the next film or carry one on")
    r.add_argument("slug", nargs="?")
    r.add_argument("--story", help="a catalog story id instead of the top pick")
    r.add_argument("--mode", choices=("offline", "semi", "auto"), default="offline")
    r.add_argument("--workers", type=int, default=4)
    r.add_argument("--commit", action="store_true", help="commit the episode and ledger when the film is approved (never on main)")
    r.add_argument("--remake", action="store_true", help="make --story again; the new film replaces its approved, unpublished one when approved")
    f = sub.add_parser("preflight", help="check tools, disk, ledger and voice budget")
    f.add_argument("--mode", choices=("offline", "semi", "auto"), default="offline")
    f.add_argument("--voice-left", type=int, help="record the voice characters left, read from the provider's usage page")
    f.add_argument("--voice-chars", type=int, default=0, help="check the budget for a film needing this many characters")
    i = sub.add_parser("ideate", help="rank available stories")
    i.add_argument("-n", type=int, default=0)
    pk = sub.add_parser("package", help="check the release text and build the release folder")
    pk.add_argument("slug")
    yt = sub.add_parser("youtube", help="sign in, check the channel, publish, sync")
    yt.add_argument("action", choices=("auth", "check", "plan", "publish", "sync"))
    yt.add_argument("args", nargs="*")
    yt.add_argument("--enable", action="store_true", help="check: turn publishing on for auto runs")
    vc = sub.add_parser("voice", help="narration takes (ElevenLabs)")
    vc.add_argument("action", choices=("status", "plan", "make", "import", "times", "restore"))
    vc.add_argument("args", nargs="*")
    vc.add_argument("--spend", action="store_true", help="allow `voice make` to spend characters")
    vc.add_argument("--made", help="import: a JSON file saying how the take was made (voice_id, model_id, settings, seed, history_item_id, note)")
    rp = sub.add_parser("repro", help="check a film can be made again; compare a re-render")
    rp.add_argument("action", choices=("check", "compare", "tools"))
    rp.add_argument("args", nargs="*")
    sh = sub.add_parser("sheets", help="render a look's model sheets (cast, turnarounds, faces, moves, symbols)")
    sh.add_argument("look")
    sh.add_argument("who", nargs="*", help="characters to draw sheets for")
    sh.add_argument("--out", help="folder for the PNGs (default build/sheets/<look>)")
    st = sub.add_parser("selftest", help="plant faults in the test scenes and check each one is caught")
    st.add_argument("--held-back", action="store_true", help="run the held-back stories instead (never tune against them)")
    cr = sub.add_parser("critique", help="the critics' viewing pack, or a person's decision on a film that used its critique rounds")
    cr.add_argument("action", choices=("pack", "allow"))
    cr.add_argument("slug")
    cr.add_argument("--out", help="pack: the folder to write (build/<slug>/critique)")
    cr.add_argument("--by", help="allow: who decided")
    cr.add_argument("--why", help="allow: what the extra round is for")
    cr.add_argument("--rounds", type=int, default=1)
    lg = sub.add_parser("ledger", help="the channel's history")
    lg.add_argument("action", choices=("validate", "list", "show", "check", "judge", "claim", "release", "pause", "resume"))
    lg.add_argument("args", nargs="*")
    lg.add_argument("--status")
    lg.add_argument("--why")
    lg.add_argument("--by", default="")
    lg.add_argument("--stale", action="store_true")
    return ap


def main(argv=None) -> int:
    a = build_parser().parse_args(argv)
    try:
        if a.command == "ledger":
            return ledger_cmd(a)
        if a.command == "ideate":
            picks = rank(Ledger.load(ROOT), a.n or None)
            print(json.dumps([p.__dict__ for p in picks], indent=2, ensure_ascii=False))
            return 0
        if a.command == "run":
            return run_cmd(a)
        if a.command == "preflight":
            return preflight_cmd(a)
        if a.command == "package":
            from .publish.cli import package

            return package(ROOT, a.slug)
        if a.command == "youtube":
            from .publish.cli import youtube

            if a.action in ("plan", "publish") and not a.args:
                raise ValueError(f"usage: python -m sutradhar youtube {a.action} <slug>")
            return youtube(ROOT, a.action, a.args, enable=a.enable)
        if a.command == "repro":
            return repro_cmd(a)
        if a.command == "sheets":
            return sheets_cmd(a)
        if a.command == "selftest":
            return selftest_cmd(a)
        if a.command == "critique":
            return critique_cmd(a)
        if a.command == "voice":
            from .voice.cli import main as voice_main

            return voice_main(ROOT, a.action, a.args, spend=a.spend, made=a.made)
        return run(a.command, a.slug, a.workers)
    except P.GateFailed as e:
        print(f"sutradhar: {e}", file=sys.stderr)
        return 2
    except (FileNotFoundError, ValueError, RuntimeError, LedgerError) as e:  # VoiceError is a RuntimeError
        print(f"sutradhar: {e}", file=sys.stderr)
        return 1
