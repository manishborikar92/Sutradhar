"""Where things live. Every function takes the repository root so tests can point the
studio at a temporary copy; the theatre library always ships with the package's own repository."""

from __future__ import annotations

import ast
import re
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


def imported(files: list[Path]) -> set[Path]:
    """These source files and every file of ours they import, near or far (.mjs or .py): what has to stay
    the same for what they do to stay the same."""
    seen: set[Path] = set()
    todo = [f.resolve() for f in files if f.exists()]
    while todo:
        f = todo.pop()
        if f in seen:
            continue
        seen.add(f)
        todo += [p for p in (_of_python(f) if f.suffix == ".py" else _of_script(f)) if p.is_file()]
    return seen


def _of_script(f: Path) -> list[Path]:
    text = f.read_text(encoding="utf-8")
    return [(f.parent / m).resolve() for m in re.findall(r"""\b(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]""", text)]


def _of_python(f: Path) -> list[Path]:
    out = []
    for n in ast.walk(ast.parse(f.read_text(encoding="utf-8"))):
        if isinstance(n, ast.ImportFrom) and n.level:
            at = f.parents[n.level - 1].joinpath(*(n.module.split(".") if n.module else []))
            out += [
                at.with_suffix(".py"),
                at / "__init__.py",
                *((at / a.name).with_suffix(".py") for a in n.names),
                *(at / a.name / "__init__.py" for a in n.names),
            ]
    return out
