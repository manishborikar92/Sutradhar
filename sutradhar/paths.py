"""Where things live. Every function takes the repository root so tests can point the
studio at a temporary copy; the theatre library always ships with the package's own repository."""

from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
THEATRE = ROOT / "theatre"
STARTER = Path(__file__).resolve().parent / "starter"


def episode_dir(root: Path, slug: str) -> Path:
    return root / "episodes" / slug


def build_dir(root: Path, slug: str) -> Path:
    return root / "build" / slug


def film_dir(root: Path, slug: str) -> Path:
    """build/<slug>/film: the exported episode data, the shot plan and the storyboard."""
    return build_dir(root, slug) / "film"
