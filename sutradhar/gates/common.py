"""Shared pieces of the quality gates: the result type, the report, and which checks are advice.

A check is strict unless it is named here. A strict check guards what a viewer is owed: true facts,
readable words, a clear voice, recognisable characters, no faults. An advice check guards taste. A
film may go against advice when it says why in its choices.yaml, and the owner reads the reason
before the film is scheduled.
"""

from __future__ import annotations

from dataclasses import dataclass, field

FRAME = 1 / 30

ADVICE = frozenset({
    # how the story is laid out
    "first_thought_lands", "a_silence", "no_line_said_twice", "ends_with_the_story", "scenes_have_colors",
    # how it is shot
    "shot_pace", "no_long_holds", "cuts_lead", "camera_moves_vary", "named_on_screen",
    "always_moving", "rarely_still", "frame_never_walled", "no_half_faces", "everyone_placed_is_seen",
    # how it looks and sounds
    "palette_size", "sound_world", "lead_in_ensemble", "cue_sync_within_one_frame",
    # how it sits beside the others
    "unlike_recent_stories", "unlike_recent_pictures",
})  # fmt: skip
# advice on how it is told, which has nothing more to say once the owner's script is recorded
OF_THE_TELLING = ("first_thought_lands", "a_silence", "no_line_said_twice")
MIN_REASON = 30  # characters: a reason says what the choice gives this film


@dataclass
class GateResult:
    stage: str
    checks: dict[str, tuple[bool, str]] = field(default_factory=dict)
    reasons: dict[str, str] = field(default_factory=dict)  # the film's own, for the advice it goes against

    def add(self, name: str, ok: bool, detail: str = "") -> None:
        self.checks[name] = (bool(ok), detail)

    def _stands(self, name: str) -> bool:
        return self.checks[name][0] or (name in ADVICE and bool(self.reasons.get(name)))

    @property
    def passed(self) -> bool:
        return all(self._stands(k) for k in self.checks)

    def failures(self) -> list[str]:
        how = " (advice: change it, or say in choices.yaml what this film gains)"
        return [f"{k}: {d}{how if k in ADVICE else ''}" for k, (_, d) in self.checks.items() if not self._stands(k)]

    def departures(self) -> list[dict]:
        """The advice this film goes against, what was found, and why it does so."""
        return [{"check": k, "found": d, "because": self.reasons[k]} for k, (ok, d) in self.checks.items() if not ok and self._stands(k)]

    def as_dict(self) -> dict:
        checks = {k: {"ok": ok, "detail": d} for k, (ok, d) in self.checks.items()}
        return {"stage": self.stage, "passed": self.passed, "checks": checks, "departures": self.departures()}


def report_text(results: list[GateResult]) -> str:
    lines = []
    for r in results:
        lines.append(f"{'PASS' if r.passed else 'FAIL'}  {r.stage}")
        lines += [f"      - {f}" for f in r.failures()]
        lines += [f"      ~ {x['check']}: {x['found']}; because {x['because']}" for x in r.departures()]
    return "\n".join(lines)
