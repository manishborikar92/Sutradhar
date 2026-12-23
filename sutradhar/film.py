"""The bridge to the theatre renderer (theatre/render.mjs, Node with @napi-rs/canvas).

An episode's picture is episodes/<slug>/film.mjs, written with the theatre library. Python owns
every time the picture is anchored to (the narration's words, the timeline, the story's beats);
it exports them once and the renderer reads them:

    build/<slug>/film/episode.json     cues with word timings, the timeline, the beats, the duration
    build/<slug>/film/plan.json        the director's shots (place, size, angle, move, transition)
    build/<slug>/film/cast.json        the film's puppets reviewed: their designs, marks and likeness
    build/<slug>/film/storyboard/      a frame per shot and per narration line, stills.json (who is
                                       on screen in each), storyboard.jpg (the contact sheet),
                                       cast.png (the model sheet), approved.json (the sign-off)
    build/<slug>/output/<slug>.mp4     the rendered film, muxed with the mastered mix
"""

from __future__ import annotations

import hashlib
import json
import subprocess
from pathlib import Path

from PIL import Image

from . import captions
from .config import config, film_config, format_of
from .documents import load_doc
from .episode import load_episode
from .paths import THEATRE, build_dir, episode_dir, film_dir
from .qa import contact_sheet

RENDER = THEATRE / "render.mjs"


class FilmError(RuntimeError):
    pass


def words(root: Path, slug: str, tl=None) -> dict[str, list]:
    """{line id: [[word, start, end], ...]} in film time, from the narration takes (empty when the
    film has no takes yet)."""
    edir = episode_dir(root, slug)
    if not (edir / "voice" / "manifest.json").exists() or not (edir / "01_story" / "script.yaml").exists():
        return {}
    from .voice.assemble import film_words
    from .voice.takes import load_manifest

    tl = tl if tl is not None else load_doc(edir, "timeline")
    return film_words(load_doc(edir, "script"), tl, load_manifest(root, slug))


def recorded_end(root: Path, slug: str, script, tl=None) -> float | None:
    """When the narration's last word ends, from its takes: where the timeline places them, or laid end
    to end before it does. None while a line still has to be recorded and nothing is placed."""
    from .voice.assemble import place, suggest_times
    from .voice.takes import load_manifest, plan

    takes = load_manifest(root, slug)
    placed = place(script, tl, takes)[0] if tl else []
    if placed:
        return max(p.end for p in placed)
    if plan(root, slug, script).make:
        return None
    return max((end for _, end in suggest_times(script, takes).values()), default=None)


def anchored_timeline(root: Path, slug: str, w: dict | None = None):
    """The timeline with every word-synced event placed at its word."""
    from .voice.assemble import word_anchor

    tl = load_doc(episode_dir(root, slug), "timeline")
    w = words(root, slug, tl) if w is None else w
    for event in tl.events:
        if event.sync == "word" and w:
            event.t = word_anchor(event, w)
    return tl


def export(root: Path, slug: str) -> Path:
    """Write build/<slug>/film/episode.json, everything film.mjs is timed against."""
    spec, fmt = load_episode(root, slug), format_of(root, slug)
    edir = episode_dir(root, slug)
    w = words(root, slug)
    tl = anchored_timeline(root, slug, w)
    story = load_doc(edir, "story")
    data = {
        "slug": slug,
        "format": {"name": fmt.name, "size": fmt.size, "captions": fmt.captions},
        "duration": spec.duration,
        "fps": spec.fps,
        "cues": captions.rich_cues(tl, words=w),
        "words": w,
        "timeline": tl.model_dump(),
        "beats": [b.model_dump() for b in story.beats] if story else [],
    }
    out = film_dir(root, slug) / "episode.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(data, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
    return out


def _node(root: Path, slug: str, *args: str) -> None:
    cmd = ["node", str(RENDER), "--episode", slug, "--dir", str(episode_dir(root, slug)), "--data", str(film_dir(root, slug) / "episode.json"), *args]
    p = subprocess.run(cmd, cwd=THEATRE.parent, capture_output=True, encoding="utf-8", errors="replace")
    if p.returncode:
        raise FilmError(f"{' '.join(args[:1])} failed:\n{(p.stderr or p.stdout)[-2000:]}")


def plan(root: Path, slug: str) -> dict:
    """The director's plan: every shot film.mjs will show. Exports the data first."""
    export(root, slug)
    out = film_dir(root, slug) / "plan.json"
    _node(root, slug, "--plan", str(out))
    return json.loads(out.read_text(encoding="utf-8"))


def facts(root: Path, slug: str) -> dict:
    """What every frame of the film shows, said by the code that draws it (gates.gate_action reads it)."""
    export(root, slug)
    out = film_dir(root, slug) / "facts.json"
    _node(root, slug, "--facts", str(out))
    return json.loads(out.read_text(encoding="utf-8"))


def _limits(root: Path) -> str:
    c = config(root)["film"]["cast"]
    return json.dumps({"likeness": c["likeness"], "head": c["head"], "same": c["same"]})


def cast(root: Path, slug: str) -> dict:
    """The film's cast reviewed: every puppet film.mjs builds, whether it is the library's own
    design, and how alike any two look (gates.gate_cast reads it)."""
    export(root, slug)
    out = film_dir(root, slug) / "cast.json"
    _node(root, slug, "--cast", str(out), "--limits", _limits(root))
    return json.loads(out.read_text(encoding="utf-8"))


_reviews: dict[str, dict] = {}


def library(root: Path, designs: list[dict] | None = None) -> dict:
    """The whole cast library reviewed (with `designs` not yet in it, to try a new character).
    The review is kept while the library, its lock and the limits stay the same."""
    key = hashlib.sha256(_limits(root).encode() + json.dumps(designs or []).encode())
    for f in sorted((THEATRE / "cast").glob("*")) + sorted((THEATRE / "rig").glob("*.mjs")):
        key.update(f.read_bytes())
    key = key.hexdigest()
    if key in _reviews:
        return _reviews[key]
    cmd = ["node", str(THEATRE / "tools" / "likeness.mjs"), "--limits", _limits(root)]
    tmp = None
    if designs:
        tmp = build_dir(root, "_cast") / "designs.json"
        tmp.parent.mkdir(parents=True, exist_ok=True)
        tmp.write_text(json.dumps(designs), encoding="utf-8")
        cmd += ["--designs", str(tmp)]
    p = subprocess.run(cmd, cwd=root, capture_output=True, encoding="utf-8", errors="replace")
    if p.returncode:
        raise FilmError(f"cast review failed:\n{(p.stderr or p.stdout)[-2000:]}")
    _reviews[key] = json.loads(p.stdout)
    return _reviews[key]


def lock_library(root: Path) -> str:
    """Lock the library's designs as they are (after a deliberate redesign)."""
    p = subprocess.run(["node", str(THEATRE / "tools" / "likeness.mjs"), "--lock"], cwd=root, capture_output=True, encoding="utf-8")
    if p.returncode:
        raise FilmError(p.stderr)
    return p.stdout.strip()


def script_lines(root: Path, slug: str, w: dict | None = None) -> list[tuple[str, float, float, list[str]]]:
    """(text, start, end, offscreen) of each narration line in film time: from the takes' words
    when the film is recorded, else from the timeline's texts."""
    edir = episode_dir(root, slug)
    w = words(root, slug) if w is None else w
    script = load_doc(edir, "script")
    if w and script:
        return [(ln.text, w[ln.id][0][1], w[ln.id][-1][2], ln.offscreen) for ln in script.lines if w.get(ln.id)]
    tl = load_doc(edir, "timeline")
    off = {ln.id: ln.offscreen for ln in script.lines} if script else {}
    return [(x.text, x.t0, x.t1, off.get(x.id, [])) for x in tl.texts] if tl else []


def stills(root: Path, slug: str, times: list[float], out: Path, *, file: str = "film.mjs") -> list[Path]:
    """The film's frames at these times, or another film file's of the episode (a staging trial)."""
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.png"):
        old.unlink()
    _node(root, slug, "--film", file, "--stills", ",".join(f"{t:.2f}" for t in times), "--out", str(out))
    return [out / x["file"] for x in json.loads((out / "stills.json").read_text(encoding="utf-8"))]


def storyboard(root: Path, slug: str, shots: list[dict] | None = None) -> dict:
    """A frame from each shot (at film.storyboard_at of its length) and from the middle of each
    narration line, with who is on screen in each. Writes the contact sheet of the shots."""
    shots = shots if shots is not None else plan(root, slug)["shots"]
    at = film_config(root, slug)["film"]["storyboard_at"]
    shot_t = [round(s["t0"] + at * (s["t1"] - s["t0"]), 2) for s in shots]
    line_t = [round((a + b) / 2, 2) for _, a, b, _ in script_lines(root, slug)]
    times = sorted(set(shot_t) | set(line_t))
    out = film_dir(root, slug) / "storyboard"
    stills(root, slug, times, out)
    seen = json.loads((out / "stills.json").read_text(encoding="utf-8"))
    by_t = {round(x["t"], 2): x for x in seen}
    ims = [Image.open(out / by_t[t]["file"]) for t in shot_t]
    labels = [f"{t:.1f}s {s['size'] or ''}" for t, s in zip(shot_t, shots, strict=True)]
    sheet = out / "storyboard.jpg"
    contact_sheet(ims, labels, cols=8, w=200).save(sheet, quality=85)
    from .review import cast_sheet

    bible = load_doc(episode_dir(root, slug), "bible")
    cast = cast_sheet([c.identity for c in bible.cast], out / "cast.png") if bible else None
    return {"sheet": str(sheet), "cast": str(cast) if cast else None, "stills": seen, "shots": len(shot_t)}


def render(root: Path, slug: str, *, workers: int = 4) -> Path:
    """The whole film, split across workers and muxed with build/<slug>/audio/master_mix.wav."""
    mix = build_dir(root, slug) / "audio" / "master_mix.wav"
    if not mix.exists():
        raise FilmError("master_mix.wav is missing: make the score and master it first")
    out = build_dir(root, slug) / "output" / f"{slug}.mp4"
    out.parent.mkdir(parents=True, exist_ok=True)
    _node(root, slug, "--video", str(out), "--audio", str(mix), "--workers", str(workers))
    return out


def posters(root: Path, slug: str, items: list[dict], out_dir: Path) -> list[dict]:
    """Thumbnail options: each item {name, t, eyebrow, headline, kicker, ...} is the clean frame at
    t (no captions), framed and lettered in the channel's poster style."""
    out_dir.mkdir(parents=True, exist_ok=True)
    spec = out_dir / "posters_spec.json"
    spec.write_text(json.dumps({"dir": str(out_dir), "items": items}, ensure_ascii=False), encoding="utf-8")
    _node(root, slug, "--posters", str(spec))
    spec.unlink()
    return json.loads((out_dir / "posters.json").read_text(encoding="utf-8"))["posters"]


# ---------------------------------------------------------------- the storyboard's sign-off
def _fingerprint(root: Path, slug: str) -> str:
    """What the storyboard shows: film.mjs and the files beside it, the documents it is timed and cast from, and the
    theatre library."""
    h = hashlib.sha256()
    e = episode_dir(root, slug)
    files = [*sorted(e.glob("*.mjs")), e / "02_bible.yaml", e / "03_timeline.yaml", e / "voice" / "manifest.json"]
    files += [e / "01_story" / "beats.yaml", e / "01_story" / "script.yaml"]
    files += sorted(p for p in THEATRE.rglob("*.mjs") if "node_modules" not in p.parts)
    for p in files:
        h.update(p.name.encode())
        h.update(p.read_bytes() if p.exists() else b"")
    return h.hexdigest()


def approve_storyboard(root: Path, slug: str) -> dict:
    """Sign off the storyboard once it has been looked at (storyboard.jpg and cast.png): the run
    moves on to make only with this. Refuses a storyboard older than the film it shows."""
    board = film_dir(root, slug) / "storyboard"
    if not (board / "storyboard.jpg").exists():
        raise FilmError(f"no storyboard: run `python -m sutradhar storyboard {slug}` first")
    rec = {"slug": slug, "fingerprint": _fingerprint(root, slug)}
    (board / "approved.json").write_text(json.dumps(rec, indent=2), encoding="utf-8")
    return rec


def storyboard_approved(root: Path, slug: str) -> bool:
    p = film_dir(root, slug) / "storyboard" / "approved.json"
    if not p.exists():
        return False
    return json.loads(p.read_text(encoding="utf-8")).get("fingerprint") == _fingerprint(root, slug)
