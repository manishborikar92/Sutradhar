"""Fingerprints and local copies of reviewed release artifacts."""

from __future__ import annotations

import hashlib
import shutil
import tempfile
from pathlib import Path


def _resolve_release_file(base_dir: Path, name: str) -> Path:
    if name == "episode_plan.json":
        return base_dir / name
    if name in ("qa_grid.jpg", "qa_grid_safezones.jpg", "preview_qa_report.json"):
        preview_cand = base_dir / "preview" / name
        if preview_cand.is_file():
            return preview_cand
        return base_dir / name
    output_cand = base_dir / "output" / name
    if output_cand.is_file() or (base_dir / "output").is_dir():
        return output_cand
    return base_dir / name


def release_fingerprints(build_dir: Path) -> dict[str, str]:
    fingerprints = {}
    for name in ("episode_plan.json", "final_short.mp4", "thumbnail.jpg"):
        artifact_path = _resolve_release_file(build_dir, name)
        with artifact_path.open("rb") as artifact:
            fingerprints[name] = hashlib.file_digest(artifact, "sha256").hexdigest()
    return fingerprints


def archive_release(build_dir: Path, destination: Path, approved: dict[str, str]) -> None:
    """Create a complete release package or verify a previous snapshot on retry."""
    if destination.is_dir():
        if release_fingerprints(destination) != approved:
            raise ValueError(f"Archive media differs from the reviewed release at {destination}.")
        return
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=destination.parent) as temp:
        package = Path(temp) / "release"
        package.mkdir()
        for name in (
            *approved, "qa_report.json", "render_report.json", "preview_qa_report.json",
            "thumbnail_2x3_crop.jpg", "qa_grid.jpg", "qa_grid_safezones.jpg",
            "final_qa_grid.jpg", "final_qa_grid_safezones.jpg",
        ):
            source = _resolve_release_file(build_dir, name)
            if source.is_file():
                shutil.copy2(source, package / name)
        for directory in ("audio", "composition"):
            source = build_dir / directory
            if source.is_dir():
                shutil.copytree(source, package / directory, ignore=shutil.ignore_patterns(".hyperframes"))
        if release_fingerprints(package) != approved:
            raise ValueError("Release artifacts changed while creating the archive.")
        package.rename(destination)
