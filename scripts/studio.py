#!/usr/bin/env python3
"""Sutradhar Studio CLI: make a finished Short from an episode folder.

    python scripts/studio.py new <slug>          scaffold episodes/<slug>/ from the starter
    python scripts/studio.py make <slug>         score, master, mount, preview, render, QA
    python scripts/studio.py preview <slug>      score + master + mount + contact sheet only
    python scripts/studio.py score <slug>        render and master the audio only
    python scripts/studio.py qa <slug>           re-run QA on build/studio/<slug>/output/<slug>.mp4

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


def cmd_new(slug: str) -> int:
    dst = ROOT / "episodes" / slug
    if dst.exists():
        print(f"episodes/{slug} already exists", file=sys.stderr)
        return 1
    shutil.copytree(ROOT / "templates" / "studio" / "starter", dst)
    y = dst / "episode.yaml"
    y.write_text(y.read_text(encoding="utf-8").replace("slug: starter", f"slug: {slug}"), encoding="utf-8")
    print(f"created episodes/{slug}/ (episode.yaml, scene.js, score.py). Next: python scripts/studio.py preview {slug}")
    return 0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("command", choices=["new", "make", "preview", "score", "qa"])
    ap.add_argument("slug")
    ap.add_argument("--workers", type=int, default=4)
    a = ap.parse_args(argv)
    if a.command == "new":
        return cmd_new(a.slug)
    try:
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
    except (P.StudioError, FileNotFoundError, ValueError) as e:
        print(f"studio: {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
