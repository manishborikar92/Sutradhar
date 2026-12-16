"""Mount an episode as a HyperFrames project: the engine, the episode's scene, the generated
cues.js and the mastered audio, in build/<slug>/composition/.

    composition/
      index.html        from engine/index.html.jinja2
      engine/           a copy of engine/ (scene.js imports "./engine/film.js" and so on)
      scene.js          and anything else in the episode folder the scene uses
      cues.js           CUES, META, TIMELINE, SHOTS, CAPTIONS, LIPSYNC (generated)
      audio/master_mix.wav
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path

from jinja2 import Template

from . import blocking, captions, lipsync
from .documents import load_doc
from .episode import EpisodeSpec
from .paths import ENGINE, build_dir, episode_dir

# episode files that are inputs to the pipeline, not to the page
NOT_MOUNTED = {"metadata.json", "episode.yaml", "score.py", "__pycache__", "01_research", "01_story", "03_art"}


class CompositionError(RuntimeError):
    pass


def lip_tracks(tl, words: dict[str, list] | None = None) -> dict[str, list]:
    """Mouth tracks per speaking character, from the timeline's spoken lines. `words` gives
    {text id: [[word, start, end], ...]} in film time from the narration takes; a line
    without them is timed to its caption span by reading speed."""
    lips: dict[str, list] = {}
    words = words or {}
    for x in tl.texts:
        if x.who:
            line = x.text.split(":", 1)[-1]
            w = words.get(x.id)
            lips.setdefault(x.who, []).extend(lipsync.track(line, w[0][1], words=[tuple(a) for a in w]) if w else lipsync.track(line, x.t0 + 0.15, x.t1 - 0.3))
    for k in lips:
        lips[k].sort(key=lambda p: p[0])
    return lips


def _film_words(root: Path, slug: str, tl) -> dict[str, list]:
    """Word times of the narration takes, when the film has them."""
    edir = episode_dir(root, slug)
    if not (edir / "voice" / "manifest.json").exists() or not (edir / "01_story" / "script.yaml").exists():
        return {}
    from .voice.assemble import film_words
    from .voice.takes import load_manifest

    return film_words(load_doc(edir, "script"), tl, load_manifest(root, slug))


def cues_js(root: Path, spec: EpisodeSpec) -> str:
    edir = episode_dir(root, spec.slug)
    tl = load_doc(edir, "timeline")
    sl = load_doc(edir, "shots")
    meta = {"slug": spec.slug, "duration": spec.duration, "fps": spec.fps, "title": spec.title.model_dump(), "seed": spec.seed}
    dump = lambda x: json.dumps(x, ensure_ascii=False)  # noqa: E731
    b = blocking.load(edir)
    staged = blocking.resolve(b, tl, sl, spec.duration, spec.cues) if b else None
    words = _film_words(root, spec.slug, tl)
    cue_list = captions.rich_cues(tl, words=words)
    timeline = tl.model_dump()
    # Each spoken caption carries Hindi-grammar-aware phrase splits, balanced lines, and word timestamps for sync
    by_id = {c["id"]: c for c in cue_list}
    for x in timeline["texts"]:
        rc = by_id.get(x["id"])
        if rc and rc.get("phrases"):
            x["phrases"] = rc["phrases"]
            if rc.get("body"):
                x["text"] = rc["body"]
    return (
        "// Generated from the episode's documents by `python -m sutradhar`. Do not edit.\n"
        f"export const CUES = Object.freeze({json.dumps(spec.cues)});\n"
        f"export const META = Object.freeze({dump(meta)});\n"
        f"export const TIMELINE = Object.freeze({dump(timeline)});\n"
        f"export const SHOTS = Object.freeze({dump([x.model_dump() for x in sl.shots])});\n"
        f"export const CAPTIONS = Object.freeze({dump(cue_list)});\n"
        f"export const LIPSYNC = Object.freeze({json.dumps(lip_tracks(tl, words))});\n"
        f"export const BLOCKING = {dump(staged) if staged else 'null'};\n"
    )


def mount(root: Path, spec: EpisodeSpec, audio: bool = True) -> Path:
    """Assemble the composition. With audio=False it is silent (enough for probing frames)."""
    edir = episode_dir(root, spec.slug)
    comp = build_dir(root, spec.slug) / "composition"
    if comp.exists():
        shutil.rmtree(comp)
    shutil.copytree(ENGINE, comp / "engine", ignore=shutil.ignore_patterns("*.jinja2"))
    for p in edir.iterdir():
        if p.name in NOT_MOUNTED or p.suffix in (".md", ".pyc", ".yaml"):
            continue
        (shutil.copytree if p.is_dir() else shutil.copy2)(p, comp / p.name)
    (comp / "cues.js").write_text(cues_js(root, spec), encoding="utf-8")
    tpl = Template((ENGINE / "index.html.jinja2").read_text(encoding="utf-8"))
    (comp / "index.html").write_text(tpl.render(spec=spec, has_audio=audio), encoding="utf-8")
    if audio:
        mix = build_dir(root, spec.slug) / "audio" / "master_mix.wav"
        if not mix.exists():
            raise CompositionError("master_mix.wav is missing: make the score and master it first")
        (comp / "audio").mkdir()
        shutil.copy2(mix, comp / "audio" / "master_mix.wav")
    return comp
