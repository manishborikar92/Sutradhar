"""Sutradhar: make a finished, reviewed Short from an episode folder.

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

Exit code 0 when the command succeeds, 2 when a gate or QA check fails, 1 on an error.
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
from .paths import ROOT, STARTER, build_dir, episode_dir
from .qa import qa
from .render import preview
from .review import approve, registry_entry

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
        print(json.dumps(approve(bd / "review", bd / "output" / f"{slug}.mp4"), indent=2))
        print("\nAdd this to episodes/_registry.yaml:")
        print(json.dumps(registry_entry(ROOT, slug), indent=2, ensure_ascii=False))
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


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m sutradhar", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("command", choices=COMMANDS)
    ap.add_argument("slug")
    ap.add_argument("--workers", type=int, default=4, help="render workers (make)")
    a = ap.parse_args(argv)
    try:
        return run(a.command, a.slug, a.workers)
    except P.GateFailed as e:
        print(f"sutradhar: {e}", file=sys.stderr)
        return 2
    except (FileNotFoundError, ValueError, RuntimeError) as e:
        print(f"sutradhar: {e}", file=sys.stderr)
        return 1
