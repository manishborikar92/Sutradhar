"""Shared pieces of the quality gates: the result type, the report, the frame format and
the registry of episodes already made."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import yaml

W, H = 1080, 1920
SAFE = {"top": 288, "left": 48, "right": 888, "bottom": 1700}
FRAME = 1 / 30


@dataclass
class GateResult:
    stage: str
    checks: dict[str, tuple[bool, str]] = field(default_factory=dict)

    def add(self, name: str, ok: bool, detail: str = "") -> None:
        self.checks[name] = (bool(ok), detail)

    @property
    def passed(self) -> bool:
        return all(ok for ok, _ in self.checks.values())

    def failures(self) -> list[str]:
        return [f"{k}: {d}" for k, (ok, d) in self.checks.items() if not ok]

    def as_dict(self) -> dict:
        return {"stage": self.stage, "passed": self.passed, "checks": {k: {"ok": ok, "detail": d} for k, (ok, d) in self.checks.items()}}


def report_text(results: list[GateResult]) -> str:
    lines = []
    for r in results:
        lines.append(f"{'PASS' if r.passed else 'FAIL'}  {r.stage}")
        lines += [f"      - {f}" for f in r.failures()]
    return "\n".join(lines)


def load_registry(root: Path) -> list[dict]:
    """Episodes already made (episodes/_registry.yaml): a new one must differ from them."""
    p = root / "episodes" / "_registry.yaml"
    if not p.exists():
        return []
    return (yaml.safe_load(p.read_text(encoding="utf-8")) or {}).get("episodes", [])
