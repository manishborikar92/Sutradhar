"""Where things live. Every function takes the repository root so tests can point the
studio at a temporary copy; the engine always ships with the package's own repository."""

from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ENGINE = ROOT / "engine"
LOOKS = ENGINE / "looks"
STARTER = Path(__file__).resolve().parent / "starter"
PROBE = Path(__file__).resolve().parent / "probe.mjs"


def episode_dir(root: Path, slug: str) -> Path:
    return root / "episodes" / slug


def build_dir(root: Path, slug: str) -> Path:
    return root / "build" / slug
