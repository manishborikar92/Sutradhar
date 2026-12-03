"""1080x1920 English Cover Thumbnail Renderer & 2:3 Shorts Crop Verifier."""

from __future__ import annotations

import base64
import io
import json
import shutil
import tempfile
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from PIL import Image

from sutradhar.audio.whisper_aligner import write_text_atomic
from sutradhar.models import EPISODE_BADGE_RE, ThumbnailSpec
from sutradhar.publishing.thumbnail_verifier import SHORTS_2X3_CROP_BOX, validate_local_thumbnail
from sutradhar.qa.hyperframes_runner import run_node_puppeteer, serve_directory

THUMBNAIL_WIDTH = 1080
THUMBNAIL_HEIGHT = 1920
THUMBNAIL_MAX_BYTES = 2 * 1024 * 1024


class ThumbnailBuildError(RuntimeError):
    """Raised when English cover thumbnail rendering or 2:3 Shorts crop verification fails."""


@dataclass
class ThumbnailBuildResult:
    thumbnail_jpg: Path
    crop_2x3_jpg: Path
    width: int
    height: int
    file_bytes: int
    mean_stddev: float
    loaded_fonts: list[dict[str, Any]] = field(default_factory=list)
    text_bounds: dict[str, Any] = field(default_factory=dict)
    within_2x3_crop: bool = True


def save_shorts_2x3_crop(thumbnail_jpg: Path, crop_output_jpg: Path) -> Path:
    """Save 1080x1620 (2:3 Shorts feed) center crop from the 1080x1920 master thumbnail."""
    thumbnail_jpg = Path(thumbnail_jpg)
    crop_output_jpg = Path(crop_output_jpg)
    if not thumbnail_jpg.is_file():
        raise ThumbnailBuildError(f"Master thumbnail not found for 2:3 crop: {thumbnail_jpg}")
    crop_output_jpg.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(thumbnail_jpg) as img:
        cropped = img.crop(SHORTS_2X3_CROP_BOX).convert("RGB")
        cropped.save(crop_output_jpg, format="JPEG", quality=92, optimize=True)
    return crop_output_jpg


def _coerce_thumbnail_spec(spec: ThumbnailSpec | dict[str, Any]) -> ThumbnailSpec:
    if isinstance(spec, ThumbnailSpec):
        return spec
    if isinstance(spec, dict):
        try:
            return ThumbnailSpec.model_validate(spec)
        except Exception as exc:
            raise ThumbnailBuildError(f"Invalid ThumbnailSpec: {exc}") from exc
    raise ThumbnailBuildError(f"Unsupported thumbnail_spec type: {type(spec).__name__}")


def _encode_png_bytes_to_jpeg(png_bytes: bytes, output_jpg: Path) -> int:
    output_jpg.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(io.BytesIO(png_bytes)) as img:
        rgb = img.convert("RGB")
        if rgb.size != (THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT):
            rgb = rgb.resize((THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT), Image.Resampling.LANCZOS)
        for q in (92, 86, 80, 72):
            rgb.save(output_jpg, format="JPEG", quality=q, optimize=True)
            size = output_jpg.stat().st_size
            if size <= THUMBNAIL_MAX_BYTES:
                return size
    raise ThumbnailBuildError(
        f"Thumbnail JPEG {output_jpg} exceeds 2.0 MB limit ({output_jpg.stat().st_size} bytes)"
    )


def _stage_shared_thumb_assets(root: Path, stage: Path) -> None:
    for sub in ("fonts", "lib", "runtime", "props"):
        (stage / sub).mkdir(parents=True, exist_ok=True)
    shutil.copytree(root / "assets" / "fonts", stage / "fonts", dirs_exist_ok=True)
    shutil.copy2(root / "assets" / "js" / "gsap.min.js", stage / "lib" / "gsap.min.js")
    for mod in ("seek_runtime.js", "canvas_primitives.js", "character_primitives.js"):
        src = root / "templates" / "core" / mod
        if src.is_file():
            shutil.copy2(src, stage / "runtime" / mod)
    props_dir = root / "assets" / "props"
    if props_dir.is_dir():
        for pf in props_dir.iterdir():
            if pf.is_file() and pf.suffix.lower() in {".svg", ".js"}:
                shutil.copy2(pf, stage / "props" / pf.name)
    ep_props = root / "build" / "composition" / "props"
    if ep_props.is_dir():
        for pf in ep_props.iterdir():
            if pf.is_file() and pf.suffix.lower() in {".svg", ".js"}:
                shutil.copy2(pf, stage / "props" / pf.name)


def build_thumbnail(
    root: Path,
    thumbnail_spec: ThumbnailSpec | dict[str, Any],
    output_jpg: Path,
    *,
    crop_output_jpg: Path | None = None,
    cover_config: dict[str, Any] | None = None,
    custom_thumb_dir: Path | None = None,
    footer_text: str = "SUTRADHAR",
    timeout_sec: int = 90,
) -> ThumbnailBuildResult:
    """Render custom build/composition/thumb/index.html or templates/core/cover_shell.html.jinja2."""
    from jinja2 import Environment, FileSystemLoader

    root = Path(root).resolve()
    spec = _coerce_thumbnail_spec(thumbnail_spec)
    for label, text in (
        ("pill", spec.pill),
        ("headline_line1", spec.headline_line1),
        ("headline_line2", spec.headline_line2),
        ("sub_pill", spec.sub_pill),
        ("footer_text", footer_text),
    ):
        if text and EPISODE_BADGE_RE.search(text):
            raise ThumbnailBuildError(
                f"Thumbnail {label} must not contain episode numbering badges like 'EP NN' (got {text!r})"
            )

    output_jpg = Path(output_jpg).resolve()
    crop_jpg = (
        Path(crop_output_jpg).resolve()
        if crop_output_jpg
        else output_jpg.with_name(f"{output_jpg.stem}_2x3_crop.jpg")
    )

    resolved_custom_dir = custom_thumb_dir or (root / "build" / "composition" / "thumb")
    use_custom = (resolved_custom_dir / "index.html").is_file()

    shell_path = root / "templates" / "core" / "cover_shell.html.jinja2"
    if not use_custom and not shell_path.is_file():
        raise ThumbnailBuildError(f"Missing core cover template: {shell_path}")

    resolved_cover: dict[str, Any] = dict(spec.cover_config or {})
    if cover_config:
        resolved_cover.update(cover_config)
    if spec.prop_svg and "prop_svg" not in resolved_cover:
        resolved_cover["prop_svg"] = spec.prop_svg

    with tempfile.TemporaryDirectory(prefix="sutradhar_thumb_", ignore_cleanup_errors=True) as td:
        stage = Path(td)
        _stage_shared_thumb_assets(root, stage)

        if use_custom:
            shutil.copytree(resolved_custom_dir, stage, dirs_exist_ok=True)
            entry_name = "index.html"
        else:
            h1_len = len(spec.headline_line1.strip())
            h2_len = len(spec.headline_line2.strip())
            h1_size_px = 94 if h1_len <= 11 else max(68, int(94 * 11 / h1_len))
            h2_size_px = 102 if h2_len <= 11 else max(72, int(102 * 11.5 / h2_len))

            jenv = Environment(loader=FileSystemLoader(str(shell_path.parent)))
            html_text = jenv.get_template(shell_path.name).render(
                lang="en",
                page_title=f"{spec.headline_line1} {spec.headline_line2}".strip(),
                fonts_css="fonts/fonts.css",
                gsap_src="lib/gsap.min.js",
                runtime_base="./runtime",
                pill_text=spec.pill,
                headline_1=spec.headline_line1,
                headline_2=spec.headline_line2,
                sub_pill=spec.sub_pill or "",
                footer_text=footer_text,
                badge_top_px=resolved_cover.get("badge_top_px", 190),
                foot_bottom_px=resolved_cover.get("foot_bottom_px", 208),
                pill_bg=resolved_cover.get("pill_bg", "#F6C453"),
                pill_color=resolved_cover.get("pill_color", "#14172E"),
                h1_size_px=h1_size_px,
                h2_size_px=h2_size_px,
                heading_font=resolved_cover.get("heading_font", "Cinzel"),
                cover_config_json=json.dumps(resolved_cover, ensure_ascii=False),
            )
            if int(spec.font_weight) != 800:
                html_text = html_text.replace("font-weight: 800;", f"font-weight: {int(spec.font_weight)};")

            entry_name = "cover.html"
            write_text_atomic(stage / entry_name, html_text)

        probe_script = """
  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e && e.message ? e.message : e)));
  page.on("response", (res) => { if (res.status() >= 400) errors.push(`HTTP ${res.status()} ${res.url()}`); });

  await page.goto(payload.coverUrl, { waitUntil: "networkidle0" });
  await page.evaluate(async () => {
    if (window.__sutradharFontsReady) await window.__sutradharFontsReady;
    if (window.__sutradharAssetsReady) await window.__sutradharAssetsReady;
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });

  const telemetry = await page.evaluate(() => {
    const fonts = [];
    if (document.fonts) {
      for (const f of document.fonts) {
        if (f.status === "loaded") fonts.push({ family: f.family, weight: String(f.weight) });
      }
    }
    const measure = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = window.getComputedStyle(el);
      return {
        top: r.top,
        bottom: r.bottom,
        left: r.left,
        right: r.right,
        fontWeight: Number(cs.fontWeight || 400),
      };
    };
    return {
      fonts,
      pill: measure(".pill"),
      h1: measure(".h1"),
      h2: measure(".h2"),
      subPill: measure(".sub-pill"),
      foot: measure(".foot"),
    };
  });

  const pngBuf = await page.screenshot({ type: "png" });
  return {
    errors,
    telemetry,
    pngB64: Buffer.from(pngBuf).toString("base64"),
  };
"""
        with serve_directory(stage) as base_url:
            probe_res = run_node_puppeteer(
                root,
                probe_script,
                {"coverUrl": f"{base_url}/{entry_name}"},
                timeout_sec=timeout_sec,
            )

    if probe_res.get("errors"):
        raise ThumbnailBuildError(f"Thumbnail render errors: {probe_res['errors']}")

    png_bytes = base64.b64decode(probe_res["pngB64"])
    _encode_png_bytes_to_jpeg(png_bytes, output_jpg)

    try:
        val = validate_local_thumbnail(
            output_jpg,
            expected_size=(THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT),
            max_bytes=THUMBNAIL_MAX_BYTES,
            min_stddev=4.0,
            allowed_formats=("JPEG",),
        )
        if int(val["bytes"]) < 10_240:
            raise ThumbnailBuildError(f"Thumbnail JPEG too small ({val['bytes']} < 10240 bytes)")
    except Exception as exc:
        raise ThumbnailBuildError(f"Thumbnail validation failed: {exc}") from exc

    save_shorts_2x3_crop(output_jpg, crop_jpg)

    t_info = probe_res.get("telemetry") or {}
    within_crop = True
    for key in ("pill", "h1", "h2", "subPill"):
        box = t_info.get(key)
        if not box:
            continue
        if float(box["fontWeight"]) > 800.0:
            raise ThumbnailBuildError(
                f"Thumbnail {key} computed font-weight {box['fontWeight']} exceeds 800 ceiling"
            )
        if float(box["top"]) < SHORTS_2X3_CROP_BOX[1] or float(box["bottom"]) > SHORTS_2X3_CROP_BOX[3]:
            within_crop = False
    if not within_crop:
        raise ThumbnailBuildError(
            f"Thumbnail text overflows 2:3 Shorts center-crop y=[150..1770]: {t_info}"
        )

    return ThumbnailBuildResult(
        thumbnail_jpg=output_jpg,
        crop_2x3_jpg=crop_jpg,
        width=int(val["width"]),
        height=int(val["height"]),
        file_bytes=int(val["bytes"]),
        mean_stddev=float(val["mean_stddev"]),
        loaded_fonts=t_info.get("fonts", []),
        text_bounds=t_info,
        within_2x3_crop=within_crop,
    )
