"""Export an episode's timing for the theatre renderer, and build its soundtrack from the takes
already in the repository (no ElevenLabs calls: the narration is reused as committed).

    python theatre/tools/export_episode.py yaksha-prashna [--audio]

Writes build/theatre/<slug>/episode.json (cues with word timings, the timeline) and, with
--audio, build/<slug>/audio/master_mix.wav through the existing score and mix.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from sutradhar import captions, pipeline
from sutradhar.composition import _film_words
from sutradhar.documents import load_doc
from sutradhar.episode import load_episode
from sutradhar.paths import build_dir, episode_dir

ROOT = Path(__file__).resolve().parents[2]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("slug")
    ap.add_argument("--audio", action="store_true", help="build the score and the mastered mix")
    a = ap.parse_args()
    spec = load_episode(ROOT, a.slug)
    tl = load_doc(episode_dir(ROOT, a.slug), "timeline")
    words = _film_words(ROOT, a.slug, tl)
    cues = captions.rich_cues(tl, words=words)
    out = ROOT / "build" / "theatre" / a.slug
    out.mkdir(parents=True, exist_ok=True)
    data = {"slug": a.slug, "duration": spec.duration, "fps": spec.fps, "cues": cues, "words": words, "timeline": tl.model_dump()}
    (out / "episode.json").write_text(json.dumps(data, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
    print(out / "episode.json")
    if a.audio:
        pipeline.build_score(ROOT, spec)
        pipeline.build_master(ROOT, spec)
        print(build_dir(ROOT, a.slug) / "audio" / "master_mix.wav")


if __name__ == "__main__":
    main()
