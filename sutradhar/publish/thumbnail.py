"""Designed Shorts thumbnails (9:16 portrait only): `python -m sutradhar thumbnail <slug>`.

`04_release.yaml` picks three frames from the film (`thumbnail.options`) with a short Hinglish
eyebrow/headline/kicker lockup in the upper sky above the hero. The renderer draws the clean frame
(captions off) at each time and theatre/stage/poster.mjs sets the headline, the gold eyebrow
pill, the kicker pill and the rim halo at 1080x1920.

`gate_thumbnail` checks the report: a short Hinglish headline legible on a phone (letter size
and contrast), safe 2:3/4:5 headline bounds, a prominent hero figure whose face and crown clear
the typography, and distinct candidate frames. Packaging copies the chosen 9:16 image to
`cover.jpg`.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

from PIL import Image

from ..config import config
from ..gates.common import GateResult
from ..paths import build_dir, film_dir
from .release import Release, Thumbnail

SIZES = {"9x16": (1080, 1920)}


class ThumbnailError(RuntimeError):
    pass


def thumbs_dir(root: Path, slug: str) -> Path:
    return build_dir(root, slug) / "thumbnails"


def spec_hash(th: Thumbnail) -> str:
    return hashlib.sha256(json.dumps(th.model_dump(), sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


def drawn_from(root: Path, slug: str) -> str:
    """The film the thumbnails are drawn from: its render's sha256 ("" before any render). Covers
    drawn before the film was made again (a redesigned character, a changed set) are stale."""
    from ..review import file_sha256

    mp4 = build_dir(root, slug) / "output" / f"{slug}.mp4"
    return file_sha256(mp4) if mp4.exists() else ""


def items(th: Thumbnail) -> list[dict]:
    """What the renderer draws: each option as a 9:16 card."""
    out = []
    w, h = SIZES["9x16"]
    for i, o in enumerate(th.options, 1):
        out.append({
            "name": f"option-{i}-9x16", "option": i, "t": o.t, "w": w, "h": h,
            "headline": (o.headline or th.headline).strip(),
            "eyebrow": (o.eyebrow or th.eyebrow).strip(),
            "kicker": (o.kicker or th.kicker).strip(),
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
    """The 9:16 options in a row, the pick framed, to choose from at a glance."""
    tiles = [Image.open(out / f"option-{i}-9x16.jpg").resize((360, 640)) for i in range(1, n + 1)]
    sheet = Image.new("RGB", (len(tiles) * 380 + 20, 680), (24, 22, 20))
    for i, t in enumerate(tiles):
        x = 20 + i * 380
        if i + 1 == pick:
            sheet.paste((240, 190, 60), (x - 8, 12, x + 368, 668))
        sheet.paste(t, (x, 20))
    sheet.save(out / "contact.jpg", "JPEG", quality=88)


def render(root: Path, slug: str, r: Release) -> dict:
    """Draw every 9:16 option from the film; returns the report."""
    from .. import film

    if r.thumbnail is None:
        raise ThumbnailError(f"episodes/{slug}/04_release.yaml has no thumbnail section")
    if not (film_dir(root, slug) / "episode.json").exists():
        raise ThumbnailError(f"the film is not exported: run `python -m sutradhar make {slug}` first")
    out = thumbs_dir(root, slug)
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("option-*"):
        old.unlink()
    posters = film.posters(root, slug, items(r.thumbnail), out)
    (out / "posters.json").unlink(missing_ok=True)
    max_bytes = config(root)["release"]["cover_max_bytes"]
    for p in posters:
        _jpg(out / f"{p['name']}.png", out / f"{p['name']}.jpg", max_bytes)
        p["file"] = f"{p['name']}.jpg"
    _contact(out, len(r.thumbnail.options), r.thumbnail.pick)
    report = {"spec": spec_hash(r.thumbnail), "video": drawn_from(root, slug), "posters": posters}
    (out / "report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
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
        g.add("thumbnail_planned", False, "04_release.yaml needs a thumbnail: a Hinglish headline and three 9:16 frames")
        return g
    heads = {(o.headline or th.headline).strip() for o in th.options} or {th.headline.strip()}
    long = [h for h in heads if not (1 <= len(h.split()) <= c["headline_max_words"]) or len(h) > c["headline_max_chars"]]
    g.add("headline_short", not long, f"headlines of 1-{c['headline_max_words']} words, at most {c['headline_max_chars']} characters: {long}")
    eyes = {(o.eyebrow or th.eyebrow).strip() for o in th.options} | {th.eyebrow.strip()}
    kicks = {(o.kicker or th.kicker).strip() for o in th.options} | {th.kicker.strip()}
    bad_pills = [s for s in eyes if s and len(s) > c["eyebrow_max_chars"]] + [s for s in kicks if s and len(s) > c["kicker_max_chars"]]
    g.add("pills_short", not bad_pills, f"eyebrow/kicker exceed {c['eyebrow_max_chars']}/{c['kicker_max_chars']} chars: {bad_pills}")
    hinglish_texts = [s for s in (*heads, *eyes, *kicks) if s]
    max_deva = c["max_devanagari_share"]
    g.add(
        "headline_hinglish",
        th.allow_devanagari or all(_deva_share(s) <= max_deva for s in hinglish_texts),
        "write thumbnail eyebrow/headline/kicker in Hinglish (Roman script), or set allow_devanagari: true only if the story requires it",
    )
    ts = sorted(o.t for o in th.options)
    gaps = all(b - a >= c["min_option_gap"] for a, b in zip(ts, ts[1:], strict=False))
    g.add("options_to_choose", len(ts) >= c["options"] and gaps, f"{c['options']} options at least {c['min_option_gap']} s apart")
    g.add("options_inside_film", all(0 <= t < duration - 0.2 for t in ts), f"every option's frame is inside the {duration:.1f} s film")
    g.add("pick_valid", 1 <= th.pick <= len(th.options), f"pick is an option's number, 1..{len(th.options)}")
    report = report if report is not None else load_report(root, slug)
    fresh = bool(report) and report.get("spec") == spec_hash(th) and len(report.get("posters", [])) == len(th.options)
    fresh = fresh and report.get("video", "") == drawn_from(root, slug)
    g.add("thumbnails_drawn", fresh, f"draw them from the current 04_release.yaml and film: `python -m sutradhar thumbnail {slug}`")
    if not fresh:
        return g
    out = thumbs_dir(root, slug)
    g.add("thumbnail_files", all((out / p["file"]).exists() for p in report["posters"]), "a thumbnail file is missing: draw them again")
    non_portrait, small, dim, little, hidden, cropped = [], [], [], [], [], []
    for p in report["posters"]:
        if not (p["h"] > p["w"]):
            non_portrait.append(f"{p['name']} ({p['w']}x{p['h']})")
        need = c["min_text_share_portrait"]
        if p["px_share"] < need:
            small.append(f"{p['name']} {p['px_share']:.3f} < {need}")
        if p["contrast"] < c["min_contrast"]:
            dim.append(f"{p['name']} {p['contrast']}")
        if p.get("safe_2_3") is False:
            cropped.append(p["name"])
        figs = p.get("figures") or []
        main = figs[0] if figs else None
        if not main or main["h"] < c["min_subject_height"]:
            little.append(f"{p['name']} {main['h'] if main else 0:.2f}")
        if not main or not (main["face_in"] and main["face_clear"] and p.get("face_crown_clear", True)):
            hidden.append(p["name"])
    g.add("portrait_only", not non_portrait, f"thumbnails must be 9:16 portrait: {non_portrait}")
    g.add("headline_legible", not small, f"headline too small for a phone shelf: {small}")
    g.add("headline_contrast", not dim, f"headline contrast under {c['min_contrast']}: {dim}")
    g.add("headline_safe_crops", not cropped, f"headline falls outside 2:3 mobile crop bounds: {cropped}")
    g.add("subject_big", not little, f"main figure too small (< {c['min_subject_height']}): {little}")
    g.add("face_clear", not hidden, f"main figure's face/crown cut off or behind the words: {hidden}")
    return g


def picked(root: Path, slug: str, r: Release) -> Path:
    """The chosen option's 9:16 cover file."""
    out, n = thumbs_dir(root, slug), r.thumbnail.pick
    return out / f"option-{n}-9x16.jpg"
