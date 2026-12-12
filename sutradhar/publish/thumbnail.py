"""The thumbnail (packaging): designed, not grabbed.

07_release.yaml `thumbnail` names a short Devanagari headline and three frames of the film.
`render` has the film draw each frame with its captions off and the headline in the look's
title lettering (engine/kit/poster.js), at 1080x1920 for the Shorts feed and 1280x720 for
search and suggestions, into build/<slug>/thumbnails/:

    option-<n>-9x16.jpg, option-<n>-16x9.jpg   one pair per option
    contact.jpg                                 the options side by side, to choose from
    report.json                                 what the gate reads, and the spec it was drawn from

`gate_thumbnail` checks the report: a headline a phone can read (letter size and contrast),
a main figure that fills a third of the picture with its face in it and clear of the words,
and three different frames to choose from. Packaging copies the picked pair into the release.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

from PIL import Image

from ..config import config
from ..gates.common import GateResult
from ..paths import build_dir
from .release import Release, Thumbnail

SIZES = {"9x16": (1080, 1920), "16x9": (1280, 720)}


class ThumbnailError(RuntimeError):
    pass


def thumbs_dir(root: Path, slug: str) -> Path:
    return build_dir(root, slug) / "thumbnails"


def spec_hash(th: Thumbnail) -> str:
    return hashlib.sha256(json.dumps(th.model_dump(), sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


def items(th: Thumbnail) -> list[dict]:
    """What the browser draws: each option at each size."""
    out = []
    for i, o in enumerate(th.options, 1):
        for tag, (w, h) in SIZES.items():
            out.append({
                "name": f"option-{i}-{tag}", "option": i, "t": o.t, "w": w, "h": h,
                "headline": (o.headline or th.headline).strip(), "kicker": (o.kicker or th.kicker).strip(),
                "place": o.place, "zoom": o.zoom,
            })  # fmt: skip
    return out


def _jpg(png: Path, jpg: Path, max_bytes: int) -> None:
    im = Image.open(png).convert("RGB")
    for q in (92, 88, 84, 78, 70):
        im.save(jpg, "JPEG", quality=q, optimize=True, progressive=True)
        if jpg.stat().st_size <= max_bytes:
            png.unlink()
            return
    raise ThumbnailError(f"{jpg.name} is over {max_bytes} bytes even at low quality")


def _contact(out: Path, n: int, pick: int) -> None:
    """The portrait options in a row, the pick framed, to choose from at a glance."""
    tiles = [Image.open(out / f"option-{i}-9x16.jpg").resize((360, 640)) for i in range(1, n + 1)]
    sheet = Image.new("RGB", (len(tiles) * 380 + 20, 680), (24, 22, 20))
    for i, t in enumerate(tiles):
        x = 20 + i * 380
        if i + 1 == pick:
            sheet.paste((240, 190, 60), (x - 8, 12, x + 368, 668))
        sheet.paste(t, (x, 20))
    sheet.save(out / "contact.jpg", "JPEG", quality=88)


def render(root: Path, slug: str, r: Release) -> dict:
    """Draw every option from the built composition; returns the report."""
    from ..render import probe

    if r.thumbnail is None:
        raise ThumbnailError("07_release.yaml has no thumbnail to draw")
    comp = build_dir(root, slug) / "composition"
    if not (comp / "index.html").exists():
        raise ThumbnailError(f"build/{slug}/composition is missing: run make first")
    out = thumbs_dir(root, slug)
    out.mkdir(parents=True, exist_ok=True)
    for f in out.glob("option-*"):
        f.unlink()
    spec = {"dir": str(out), "items": items(r.thumbnail)}
    (out / "posters.json").write_text(json.dumps(spec, ensure_ascii=False, indent=2), encoding="utf-8")
    data = probe(root, comp, times=[], extra=["--poster", str(out / "posters.json")])
    posters = data.get("posters") or []
    if len(posters) != len(spec["items"]):
        raise ThumbnailError("the film drew no thumbnails: is it built on the stage kit (engine/kit/stage.js)?")
    max_bytes = config(root)["release"]["cover_max_bytes"]
    for p in posters:
        _jpg(out / f"{p['name']}.png", out / f"{p['name']}.jpg", max_bytes)
        p["file"] = f"{p['name']}.jpg"
    _contact(out, len(r.thumbnail.options), r.thumbnail.pick)
    report = {"slug": slug, "spec": spec_hash(r.thumbnail), "pick": r.thumbnail.pick, "posters": posters}
    (out / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    return report


def load_report(root: Path, slug: str) -> dict | None:
    p = thumbs_dir(root, slug) / "report.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def _deva_share(s: str) -> float:
    letters = [c for c in s if c.isalpha()]
    return sum("ऀ" <= c <= "ॿ" for c in letters) / len(letters) if letters else 0.0


def gate_thumbnail(root: Path, slug: str, r: Release | None, duration: float, report: dict | None = None) -> GateResult:
    c = config(root)["thumbnail"]
    g = GateResult("thumbnail")
    th = r.thumbnail if r else None
    if th is None:
        g.add("thumbnail_planned", False, "07_release.yaml needs a thumbnail: a Devanagari headline and three frames")
        return g
    heads = {(o.headline or th.headline).strip() for o in th.options} or {th.headline.strip()}
    long = [h for h in heads if not (1 <= len(h.split()) <= c["headline_max_words"]) or len(h) > c["headline_max_chars"]]
    g.add("headline_short", not long, f"headlines of 1-{c['headline_max_words']} words, at most {c['headline_max_chars']} characters: {long}")
    g.add("headline_devanagari", all(_deva_share(h) >= 0.5 for h in heads), "write the headline in Devanagari, as the film's own lettering is")
    ts = sorted(o.t for o in th.options)
    gaps = all(b - a >= c["min_option_gap"] for a, b in zip(ts, ts[1:], strict=False))
    g.add("options_to_choose", len(ts) >= c["options"] and gaps, f"{c['options']} options at least {c['min_option_gap']} s apart")
    g.add("options_inside_film", all(0 <= t < duration - 0.2 for t in ts), f"every option's frame is inside the {duration:.1f} s film")
    g.add("pick_valid", 1 <= th.pick <= len(th.options), f"pick is an option's number, 1..{len(th.options)}")
    report = report if report is not None else load_report(root, slug)
    fresh = bool(report) and report.get("spec") == spec_hash(th) and len(report.get("posters", [])) == 2 * len(th.options)
    g.add("thumbnails_drawn", fresh, f"draw them from the current 07_release.yaml: `python -m sutradhar thumbnail {slug}`")
    if not fresh:
        return g
    out = thumbs_dir(root, slug)
    g.add("thumbnail_files", all((out / p["file"]).exists() for p in report["posters"]), "a thumbnail file is missing: draw them again")
    small, dim, little, hidden = [], [], [], []
    for p in report["posters"]:
        need = c["min_text_share_portrait"] if p["h"] > p["w"] else c["min_text_share_landscape"]
        if p["px_share"] < need:
            small.append(f"{p['name']} {p['px_share']:.3f} < {need}")
        if p["contrast"] < c["min_contrast"]:
            dim.append(f"{p['name']} {p['contrast']}")
        figs = p.get("figures") or []
        main = figs[0] if figs else None
        if not main or main["h"] < c["min_subject_height"]:
            little.append(f"{p['name']} {main['h'] if main else 0:.2f}")
        if not main or not (main["face_in"] and main["face_clear"]):
            hidden.append(p["name"])
    g.add("headline_legible", not small, f"the headline reads at phone size (letter height share): {small}")
    g.add("headline_contrast", not dim, f"letters at least {c['min_contrast']}:1 against what is behind them: {dim}")
    g.add("subject_big", not little, f"the main figure fills a third of the picture; zoom in or pick a closer frame: {little}")
    g.add("face_clear", not hidden, f"the main figure's face is in the picture and not under the headline: {hidden}")
    return g


def picked(root: Path, slug: str, r: Release) -> tuple[Path, Path]:
    """The chosen option's 9:16 and 16:9 files."""
    out, n = thumbs_dir(root, slug), r.thumbnail.pick
    return out / f"option-{n}-9x16.jpg", out / f"option-{n}-16x9.jpg"
