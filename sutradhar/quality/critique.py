"""Critics, the blind viewer and the fixing loop (08_review/critique.yaml).

After a film is rendered, agents judge what code cannot measure, and every round of judging is
written down so nothing is passed on trust:

    rounds:
      - round: 1
        video: <sha256 of the MP4 judged>
        critics:            # each with its own role, one entry per agent pass
          - role: story | character | camera
            by: <who judged>
            of: <character id>          # role character only
            findings:
              - about: <moment, event or shot id>
                kind: <question id from questions.yaml>   # optional
                verdict: pass | fail
                evidence: [seconds, ...]                    # frames that show it
                says: <what the critic saw>
        judgments:          # an answer to every judged requirement
          - requirement: <id>
            verdict: pass | fail
            evidence: [seconds, ...]
            says: ...
            by: ...
        blind:              # a viewer who never saw the plan
          by: <who watched>
          saw: [video, frames, contact_sheet, sound_list]
          retelling: <the story as they understood it>
        understood:         # the story's points, looked up in the retelling
          - point: <point id from understanding_points>
            found: true | false
            quote: <words copied from the retelling>
        fixes:              # round 2 on: how each failure of the round before was fixed
          - failure: <failure id>
            level: model | staging | camera | timing | sound | requirement
            change: <what changed>

What has to be covered comes from the film itself: the story critic judges every moment, a
character critic walks every moment of each character in turn, the camera critic judges every
take, and every judged requirement gets an answer. The points the blind viewer must have
understood come from the story model (every moment, every belief of a character that the
audience knows is wrong, and what the audience must end up believing). Nothing here knows any
story.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, model_validator

from ..documents import read_yaml
from ..gates.common import GateResult
from .checks import EVENT_SPAN
from .model import AUDIENCE, StoryModel
from .requirements import Requirements, questions

CRITIQUE_FILE = "08_review/critique.yaml"
MAX_ROUNDS = 3  # rounds of judging and fixing before what still fails goes to a person
EVIDENCE_TOL = 0.5  # seconds an evidence frame may sit outside what it is about
RETELLING_WORDS = 40  # a retelling shorter than this tells too little to check
QUOTE_WORDS = 3  # a quote shorter than this proves nothing
BLIND_SAW = ("video", "frames", "contact_sheet", "sound_list")  # what a blind viewer may see
LEVELS = ("model", "staging", "camera", "timing", "sound", "requirement")
Verdict = Literal["pass", "fail"]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)


class Finding(_Strict):
    about: str
    kind: str = ""
    verdict: Verdict
    evidence: list[float]
    says: str


class Critic(_Strict):
    role: Literal["story", "character", "camera"]
    by: str
    of: str = ""  # the character walked through (role character)
    findings: list[Finding]

    @model_validator(mode="after")
    def _of(self):
        if (self.role == "character") != bool(self.of):
            raise ValueError(f"{self.role} critic: `of` names the character for a character critic only")
        return self


class Judgment(_Strict):
    requirement: str
    verdict: Verdict
    evidence: list[float]
    says: str
    by: str


class Blind(_Strict):
    by: str
    saw: list[Literal[BLIND_SAW]]  # type: ignore[valid-type]
    retelling: str


class Understood(_Strict):
    point: str
    found: bool
    quote: str = ""


class Fix(_Strict):
    failure: str
    level: Literal[LEVELS]  # type: ignore[valid-type]
    change: str


class Round(_Strict):
    round: int
    video: str
    critics: list[Critic] = []
    judgments: list[Judgment] = []
    blind: Blind | None = None
    understood: list[Understood] = []
    fixes: list[Fix] = []


class Grant(_Strict):
    """A person's decision, once a film has used its rounds, to let it be fixed and judged again."""

    by: str
    on: str
    rounds: int = 1
    why: str

    @model_validator(mode="after")
    def _said(self):
        if not self.by.strip() or not self.why.strip() or self.rounds < 1:
            raise ValueError("a grant of more rounds names who decided, why, and at least one round")
        return self


class Critique(_Strict):
    rounds: list[Round]
    granted: list[Grant] = []  # more rounds a person allowed after the limit, with who and why

    @property
    def limit(self) -> int:
        """The rounds this film may take: MAX_ROUNDS, plus what a person granted."""
        return MAX_ROUNDS + sum(g.rounds for g in self.granted)


def load_critique(edir: Path) -> Critique | None:
    p = edir / CRITIQUE_FILE
    if not p.exists():
        return None
    try:
        return Critique(**(read_yaml(p.read_text(encoding="utf-8")) or {}))
    except Exception as e:
        raise ValueError(f"{CRITIQUE_FILE}: {e}") from e


def grant_rounds(edir: Path, by: str, why: str, rounds: int = 1, on: str | None = None) -> Critique:
    """Record a person's decision to let a film that used its rounds be fixed and judged again.
    Only once the film has used every round it was allowed: before then there is nothing to grant."""
    import datetime

    import yaml

    crit = load_critique(edir)
    if crit is None or len(crit.rounds) < crit.limit:
        have = 0 if crit is None else len(crit.rounds)
        raise ValueError(f"{have} of {MAX_ROUNDS if crit is None else crit.limit} rounds used: more rounds are granted only once a film has used them all")
    crit.granted.append(Grant(by=by, on=on or datetime.date.today().isoformat(), rounds=rounds, why=why))
    p = edir / CRITIQUE_FILE
    doc = read_yaml(p.read_text(encoding="utf-8")) or {}
    doc["granted"] = [g.model_dump() for g in crit.granted]
    p.write_text(yaml.safe_dump(doc, sort_keys=False, allow_unicode=True, width=100), encoding="utf-8")
    return crit


# ------------------------------------------------------------------ what must be covered
def characters(m: StoryModel) -> list[str]:
    """The characters a critic walks through: minded entities that feel, act or notice."""
    used = {w for mo in m.moments for w in mo.minds} | {w for e in m.events for w in e.who} | {n.who for e in m.events for n in e.noticed_by}
    return [e.id for e in m.entities if e.minded and e.id in used]


def character_moments(m: StoryModel, who: str) -> list[str]:
    """The moments a character critic judges for `who`: where they feel, act or notice."""
    out = []
    for mo in sorted(m.moments, key=lambda x: x.t):
        busy = any(mo.t - 1e-6 <= e.t < mo.end and (who in e.who or who in {n.who for n in e.noticed_by}) for e in m.events)
        if who in mo.minds or busy:
            out.append(mo.id)
    return out


def understanding_points(m: StoryModel) -> dict[str, str]:
    """What a viewer must take from the film, in plain words, by point id."""
    out = {f"moment:{mo.id}": mo.what for mo in sorted(m.moments, key=lambda x: x.t)}
    says = {p.id: p.says for p in m.propositions}
    seen = set()
    for who, prop, t in m.false_beliefs():
        if who == AUDIENCE or (who, prop) in seen:
            continue
        if m.belief(AUDIENCE, prop, t) == m.truth(prop, t):
            seen.add((who, prop))
            wrong = "true" if m.belief(who, prop, t) else "false"
            out[f"belief:{who}:{prop}"] = f"{who} wrongly takes it as {wrong} that {says[prop]}"
    for prop, v in m.audience_must_end_believing.items():
        out[f"end:{prop}"] = f"by the end the viewer believes it is {'true' if v else 'false'} that {says.get(prop, prop)}"
    return out


def coverage(m: StoryModel, req: Requirements | None, shots: list[str]) -> list[str]:
    """Plain lines saying what a round must cover, for the agents who write it."""
    lines = [f"story critic: every moment ({', '.join(mo.id for mo in m.moments)})"]
    lines += [f"character critic of {w}: moments {', '.join(character_moments(m, w))}" for w in characters(m)]
    lines.append(f"camera critic: every take ({', '.join(shots)})")
    judged = [r.id for r in (req.requirements if req else []) if r.kind == "judge"]
    if judged:
        lines.append(f"judgments: {', '.join(judged)}")
    lines.append("blind viewer (a fresh agent that never saw the documents): retell the film from the video, frames and sound list only")
    lines += [f"point {k}: {v}" for k, v in understanding_points(m).items()]
    return lines


# ------------------------------------------------------------------ the gate
def _norm(s: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s']", " ", s.lower())).strip()


def _spans(m: StoryModel, ids: list[str], shots: dict[str, tuple[float, float]]) -> list[tuple[float, float]]:
    out = []
    for i in ids:
        mo, ev = m.moment(i), m.event(i)
        if mo:
            out.append((mo.t, mo.end))
        elif ev:
            out.append((ev.t, ev.t + EVENT_SPAN))
        elif i in shots:
            out.append(shots[i])
    return out


def _inside(t: float, spans) -> bool:
    return any(a - EVIDENCE_TOL <= t <= b + EVIDENCE_TOL for a, b in spans)


def failures(r: Round, req: Requirements | None) -> list[str]:
    """The ids of everything that failed in a round: findings, must judgments, missed points."""
    must = {x.id for x in (req.requirements if req else []) if x.weight == "must"}
    out = []
    for c in r.critics:
        out += [f"{c.role}{':' + c.of if c.of else ''}:{f.about}" for f in c.findings if f.verdict == "fail"]
    out += [f"judge:{j.requirement}" for j in r.judgments if j.verdict == "fail" and j.requirement in must]
    out += [u.point for u in r.understood if not u.found]
    return out


def gate_critique(
    crit: Critique,
    m: StoryModel,
    req: Requirements | None,
    shots: dict[str, tuple[float, float]],
    duration: float,
    video: str | None = None,
) -> GateResult:
    """Checks the critique is complete and honest (`complete_*`), then whether the film passed
    its latest round (`passes_*`). The orchestrator tells the two apart: an incomplete round is
    written again, a failed film is fixed."""
    g = GateResult("critique")
    rounds = crit.rounds
    nums = [r.round for r in rounds]
    g.add("complete_rounds_in_order", bool(rounds) and nums == list(range(1, len(rounds) + 1)), f"rounds {nums}: number them 1, 2, 3 ...")
    g.add("complete_within_round_limit", len(rounds) <= crit.limit, f"{len(rounds)} rounds: after {crit.limit}, what still fails goes to a person")
    if not rounds:
        return g
    last = rounds[-1]
    if video is not None:
        g.add("complete_judges_this_render", last.video == video, "the latest round judged another render: watch this one and add a round")

    # critics cover the film
    story = [c for c in last.critics if c.role == "story"]
    camera = [c for c in last.critics if c.role == "camera"]
    about = lambda cs: {f.about for c in cs for f in c.findings}  # noqa: E731
    miss = [mo.id for mo in m.moments if mo.id not in about(story)]
    g.add("complete_story_critic", bool(story) and not miss, f"no story finding on {miss or 'any moment'}")
    gaps = []
    for w in characters(m):
        cs = [c for c in last.critics if c.role == "character" and c.of == w]
        left = [x for x in character_moments(m, w) if x not in about(cs)]
        if not cs or left:
            gaps.append(f"{w}: {left or 'no critic'}")
    g.add("complete_character_critics", not gaps, "; ".join(gaps))
    left = [s for s in shots if s not in about(camera)]
    g.add("complete_camera_critic", bool(camera) and not left, f"no camera finding on {left or 'any take'}")
    known = {q.id for q in questions()}
    odd = [f"{c.role}:{f.about} kind {f.kind!r}" for c in last.critics for f in c.findings if f.kind and f.kind not in known]
    g.add("complete_kinds_known", not odd, "; ".join(odd))

    # evidence is real frames of what it is about
    bad = []
    for c in last.critics:
        for f in c.findings:
            # a camera critic judges takes, which may share a name with an event of the story
            sp = [shots[f.about]] if c.role == "camera" and f.about in shots else _spans(m, [f.about], shots)
            if not sp:
                bad.append(f"{c.role}:{f.about}: not a moment, event or take")
            elif not f.evidence or not all(0 <= t <= duration and _inside(t, sp) for t in f.evidence):
                bad.append(f"{c.role}:{f.about}: evidence {f.evidence} is not inside it")
    judged = {r.id: r for r in (req.requirements if req else []) if r.kind == "judge"}
    for j in last.judgments:
        r = judged.get(j.requirement)
        if r is None:
            bad.append(f"judgment {j.requirement}: not a judged requirement")
        elif not j.evidence or not all(0 <= t <= duration and _inside(t, _spans(m, r.serves, shots)) for t in j.evidence):
            bad.append(f"judgment {j.requirement}: evidence {j.evidence} is not inside what it serves")
    g.add("complete_evidence_in_frames", not bad, "; ".join(bad[:6]))
    unanswered = [i for i in judged if i not in {j.requirement for j in last.judgments}]
    g.add("complete_every_judgment", not unanswered, f"no judgment for {unanswered}")

    # the blind viewer
    b = last.blind
    critics_by = {c.by for c in last.critics} | {j.by for j in last.judgments}
    ok_blind = b is not None and b.by not in critics_by and b.by != (req.challenge.by if req and req.challenge else None)
    g.add("complete_blind_viewer_apart", ok_blind, "the blind viewer must be an agent that judged nothing and saw no documents")
    words = len(b.retelling.split()) if b else 0
    g.add("complete_retelling", words >= RETELLING_WORDS, f"retelling of {words} words, at least {RETELLING_WORDS}")
    points = understanding_points(m)
    looked = {u.point: u for u in last.understood}
    g.add("complete_points_looked_up", set(points) <= set(looked), f"not looked up: {sorted(set(points) - set(looked))}")
    tale = _norm(b.retelling) if b else ""
    fake = [u.point for u in last.understood if u.found and (len(u.quote.split()) < QUOTE_WORDS or _norm(u.quote) not in tale)]
    g.add("complete_quotes_from_retelling", not fake, f"quotes not copied from the retelling (at least {QUOTE_WORDS} words): {fake}")

    # each failure of the round before has its fix
    if len(rounds) > 1:
        prev = failures(rounds[-2], req)
        fixed = {f.failure for f in last.fixes}
        unfixed = [x for x in prev if x not in fixed]
        g.add("complete_every_failure_fixed", not unfixed, f"round {last.round} records no fix for {unfixed}")
        accepted = {c.requirement for c in (req.changes if req else []) if c.review == "accepted"}
        quiet = [f.failure for f in last.fixes if f.level == "requirement" and f.failure.split(":")[-1] not in accepted]
        g.add("complete_requirement_changes_reviewed", not quiet, f"a requirement changed without an accepted change in requirements.yaml: {quiet}")

    # the film itself
    fails = failures(last, req)
    crit_fails = [x for x in fails if x.startswith(("story:", "character:", "camera:"))]
    g.add("passes_critics", not crit_fails, "; ".join(crit_fails)[:600])
    g.add("passes_judgments", not [x for x in fails if x.startswith("judge:")], "; ".join(x for x in fails if x.startswith("judge:")))
    g.add(
        "passes_blind_viewer",
        not [x for x in fails if x.startswith(("moment:", "belief:", "end:"))],
        "missed: " + "; ".join(points.get(x, x) for x in fails if x in points),
    )
    return g


def incomplete(g: GateResult) -> list[str]:
    return [f"{k}: {why}" for k, (ok, why) in g.checks.items() if not ok and k.startswith("complete_")]


def failing(g: GateResult) -> list[str]:
    return [f"{k}: {why}" for k, (ok, why) in g.checks.items() if not ok and k.startswith("passes_")]
