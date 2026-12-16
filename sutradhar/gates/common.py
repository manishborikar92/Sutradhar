"""Shared pieces of the quality gates: the result type, the report, the frame format and
the films already made (read from the ledger)."""

from __future__ import annotations

from dataclasses import dataclass, field

W, H = 1080, 1920
SAFE = {"top": 288, "left": 48, "right": 935, "bottom": 1530}  # above YouTube Shorts bottom UI (y >= 1540) and left of right-rail icons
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
