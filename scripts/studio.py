#!/usr/bin/env python3
"""Sutradhar Studio CLI: make a finished Short from an episode folder.

    python scripts/studio.py new <slug>          scaffold episodes/<slug>/ from the starter
    python scripts/studio.py make <slug>         score, master, mount, preview, render, QA
    python scripts/studio.py preview <slug>      score + master + mount + contact sheet only
    python scripts/studio.py score <slug>        render and master the audio only
    python scripts/studio.py qa <slug>           re-run QA on build/studio/<slug>/output/<slug>.mp4

Studio v2 (episodes with a production folder: 00_brief.yaml .. 05_timeline.yaml):
    python scripts/studio.py new <slug> --v2     scaffold the production documents too
    python scripts/studio.py status <slug>       which stage documents exist and pass
    python scripts/studio.py check <slug>        run every pre-production gate (story .. timeline)
    python scripts/studio.py art <slug>          03_art: colour script, model sheet, style frames
    python scripts/studio.py board <slug>        03_art/storyboard.png, one panel per shot
    python scripts/studio.py approve <slug>      sign off after watching it: every REVIEW.md line ticked
    make on a v2 episode runs the gates first and stops on the first failed one.

Exit code 0 only when every step (and every QA check, for make/qa) passes.
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from sutradhar.studio import pipeline as P  # noqa: E402
from sutradhar.studio.episode import load_episode  # noqa: E402


def cmd_new(slug: str, v2: bool = False) -> int:
    dst = ROOT / "episodes" / slug
    if dst.exists():
        print(f"episodes/{slug} already exists", file=sys.stderr)
        return 1
    shutil.copytree(ROOT / "templates" / "studio" / "starter", dst)
    if v2:
        shutil.copytree(ROOT / "templates" / "studio" / "starter_v2", dst, dirs_exist_ok=True)
        for f in dst.rglob("*.yaml"):
            f.write_text(f.read_text(encoding="utf-8").replace("starter", slug), encoding="utf-8")
    y = dst / "episode.yaml"
    y.write_text(y.read_text(encoding="utf-8").replace("slug: starter", f"slug: {slug}"), encoding="utf-8")
    if v2:
        print(f"created episodes/{slug}/ with the production documents. Fill them in, then: python scripts/studio.py check {slug}")
    else:
        print(f"created episodes/{slug}/ (episode.yaml, scene.js, score.py). Next: python scripts/studio.py preview {slug}")
    return 0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("command", choices=["new", "make", "preview", "score", "qa", "status", "check", "art", "board", "approve"])
    ap.add_argument("slug")
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--v2", action="store_true", help="with new: scaffold the v2 production documents")
    a = ap.parse_args(argv)
    if a.command == "new":
        return cmd_new(a.slug, a.v2)
    try:
        if a.command in ("status", "check", "art", "board"):
            from sutradhar.studio import stages as S

            spec = load_episode(ROOT, a.slug)
            if a.command == "status":
                print(json.dumps(S.status(ROOT, a.slug, spec.duration), indent=2, ensure_ascii=False))
                return 0
            if a.command == "check":
                rs = S.check(ROOT, a.slug, spec.duration)
                print(S.report_text(rs))
                return 0 if all(r.passed for r in rs if r.stage != "art") else 2
            comp = P.mount(ROOT, spec, audio=False)
            out = S.art(ROOT, spec, comp) if a.command == "art" else str(S.storyboard(ROOT, spec, comp))
            print(json.dumps(out, indent=2) if isinstance(out, dict) else out)
            return 0
        if a.command == "approve":
            from sutradhar.studio import stages as S

            bd = P.build_dir(ROOT, a.slug)
            print(json.dumps(S.approve(bd / "review", bd / "output" / f"{a.slug}.mp4"), indent=2))
            return 0
        if a.command == "make":
            res = P.make(ROOT, a.slug, workers=a.workers)
            return 0 if res["qa"]["passed"] else 2
        spec = load_episode(ROOT, a.slug)
        if a.command in ("score", "preview"):
            P.build_score(ROOT, spec)
            print(json.dumps(P.build_master(ROOT, spec)))
            if a.command == "preview":
                P.mount(ROOT, spec)
                print(P.preview(ROOT, spec))
            return 0
        if a.command == "qa":
            rep = P.qa(ROOT, spec, P.build_dir(ROOT, a.slug) / "output" / f"{a.slug}.mp4")
            print(json.dumps(rep, indent=2))
            return 0 if rep["passed"] else 2
    except (P.StudioError, FileNotFoundError, ValueError, RuntimeError) as e:
        print(f"studio: {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
