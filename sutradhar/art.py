"""03_art: the colour script, the model sheet, style frames and the storyboard. These are
made from the episode's own documents and scene, never drawn by hand or generated."""

from __future__ import annotations

import math
import shutil
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from .documents import Story, load_all
from .episode import EpisodeSpec
from .paths import ENGINE, episode_dir
from .render import probe

LABEL_FONTS = (ENGINE / "fonts" / "tiro-devanagari-hindi-latin.woff2", Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"))


class ArtError(RuntimeError):
    pass


def font(size: int):
    for p in LABEL_FONTS:
        try:
            return ImageFont.truetype(str(p), size)
        except OSError:
            continue
    return ImageFont.load_default()


def _rgb(c: str) -> tuple[int, int, int]:
    c = c.lstrip("#")
    return tuple(int(c[i : i + 2], 16) for i in (0, 2, 4))


def color_script(story: Story, duration: float, out: Path, w: int = 1800, h: int = 420) -> Path:
    """One band per beat, as wide as its share of the film, filled with its colours, with the
    intensity curve drawn on top: the film's emotional shape at a glance."""
    im = Image.new("RGB", (w, h), (12, 10, 10))
    d = ImageDraw.Draw(im)
    f = font(18)
    for b in story.beats:
        x0, x1 = int(b.t / duration * w), int(b.end / duration * w)
        cols = [_rgb(c) for c in (b.colors or ["#444444"])]
        for i, c in enumerate(cols):
            ya, yb = int(i * (h - 90) / len(cols)), int((i + 1) * (h - 90) / len(cols))
            d.rectangle([x0, ya, x1, yb], fill=c)
        d.line([x1, 0, x1, h], fill=(0, 0, 0), width=2)
        d.text((x0 + 6, h - 84), b.beat[:28], fill=(240, 230, 210), font=f)
        d.text((x0 + 6, h - 58), f"{b.t:.0f}-{b.end:.0f}s", fill=(170, 160, 150), font=f)
    pts = [((b.t + b.end) / 2 / duration * w, (h - 90) * (1 - b.intensity)) for b in story.beats]
    d.line(pts, fill=(255, 255, 255), width=4)
    for x, y in pts:
        d.ellipse([x - 6, y - 6, x + 6, y + 6], fill=(255, 255, 255))
    tx = story.turn_at / duration * w
    d.line([tx, 0, tx, h - 90], fill=(255, 60, 60), width=3)
    d.text((tx + 6, 6), "turn", fill=(255, 90, 90), font=f)
    out.parent.mkdir(parents=True, exist_ok=True)
    im.save(out)
    return out


def make_art(root: Path, spec: EpisodeSpec, comp: Path) -> dict:
    """Colour script from the beat sheet, model sheet from the scene's modelSheet() hook, and
    style frames rendered at the bible's style-frame times."""
    edir = episode_dir(root, spec.slug)
    d = load_all(edir)
    if not (d["story"] and d["bible"]):
        raise ArtError("art needs 01_story/beats.yaml and 02_bible.yaml")
    adir = edir / "03_art"
    adir.mkdir(exist_ok=True)
    color_script(d["story"], spec.duration, adir / "color_script.png")
    tmp = comp.parent / "_art"
    if tmp.exists():
        shutil.rmtree(tmp)
    times = d["bible"].style_frames or [spec.duration * k for k in (0.2, 0.5, 0.8)]
    data = probe(root, comp, times=times, shots_dir=tmp, extra=["--sheet", str(adir / "model_sheet.png")])
    shots = sorted(tmp.glob("f_*.png"))
    for old in adir.glob("style_frame_*.png"):
        old.unlink()
    for i, (t, f) in enumerate(zip(times, shots, strict=True)):
        Image.open(f).convert("RGB").save(adir / f"style_frame_{i + 1}_{t:.1f}s.png")
    shutil.rmtree(tmp)
    if not (adir / "model_sheet.png").exists():
        raise ArtError("the scene has no model sheet: pass modelSheet(ctx) to createFilm")
    return {
        "color_script": str(adir / "color_script.png"),
        "model_sheet": str(adir / "model_sheet.png"),
        "style_frames": len(shots),
        "frames": len(data["frames"]),
    }


def storyboard(root: Path, spec: EpisodeSpec, comp: Path) -> Path:
    """One panel per shot (its middle frame) labelled with framing, angle, move and why."""
    sl = load_all(episode_dir(root, spec.slug))["shots"]
    if not sl:
        raise ArtError("storyboard needs 04_shots.yaml")
    tmp = comp.parent / "_board"
    if tmp.exists():
        shutil.rmtree(tmp)
    probe(root, comp, times=[round((s.start + s.end) / 2, 3) for s in sl.shots], shots_dir=tmp)
    frames = sorted(tmp.glob("f_*.png"))
    cols, w, cap = 4, 300, 120
    h = int(w * 16 / 9)
    rows = math.ceil(len(frames) / cols)
    sheet = Image.new("RGB", (cols * w, rows * (h + cap)), (14, 12, 12))
    dr = ImageDraw.Draw(sheet)
    f1, f2 = font(18), font(14)
    for i, (s, fr) in enumerate(zip(sl.shots, frames, strict=True)):
        x, y = (i % cols) * w, (i // cols) * (h + cap)
        sheet.paste(Image.open(fr).convert("RGB").resize((w, h)), (x, y))
        dr.text((x + 6, y + h + 4), f"{s.id}  {s.start:.1f}-{s.end:.1f}s{'  KEY' if s.key else ''}", fill=(255, 220, 160), font=f1)
        dr.text((x + 6, y + h + 28), f"{s.framing} / {s.angle} / {s.move} / {s.transition}", fill=(220, 220, 220), font=f2)
        line, ly = "", y + h + 50
        for wd in s.why.split():
            if len(line) + len(wd) > 38:
                dr.text((x + 6, ly), line, fill=(170, 170, 170), font=f2)
                ly, line = ly + 18, ""
            line += wd + " "
        dr.text((x + 6, ly), line, fill=(170, 170, 170), font=f2)
    out = episode_dir(root, spec.slug) / "03_art" / "storyboard.png"
    out.parent.mkdir(exist_ok=True)
    sheet.save(out)
    shutil.rmtree(tmp)
    return out
