"""Tests for the film's own story model and requirements.

Every made-up scene under tests/fixtures/scenes must pass as written. Each mutation below is a
generic kind of fault (it names no scene and no story). It is applied to every scene it can
apply to, and the gate check it names must then fail. This is how we know the checks catch the
fault in stories they were not written for.
"""

from __future__ import annotations

import copy
import shutil
from pathlib import Path

import pytest

from sutradhar.documents import read_yaml
from sutradhar.quality import (
    PREDICATES,
    CheckError,
    Requirements,
    StoryModel,
    TableFacts,
    evaluate,
    gate_model,
    gate_requirements,
    questions,
    risky_events,
    validate,
)

SCENES = Path(__file__).parent / "fixtures" / "scenes"
SCENE_DIRS = sorted(p for p in SCENES.iterdir() if (p / "model.yaml").exists())
NAMES = [p.name for p in SCENE_DIRS]


def _load(d: Path) -> tuple[dict, dict, dict]:
    return (read_yaml((d / "model.yaml").read_text()), read_yaml((d / "requirements.yaml").read_text()), read_yaml((d / "facts.yaml").read_text()))


def _gates(model: dict, req: dict, facts: dict):
    m = StoryModel(**model)
    r = Requirements(**req)
    return gate_model(m, facts["duration"]), gate_requirements(r, m, facts["duration"]), m, r


def _measured(r: Requirements, m: StoryModel, facts: dict) -> dict[str, str]:
    table = TableFacts(values=facts["values"], step=facts.get("step", 0.1))
    out = {}
    for q in r.requirements:
        if q.kind == "measure":
            o = evaluate(q.check.model_dump(), m, table, facts["duration"])
            if not o.passed:
                out[q.id] = o.detail
    return out


def test_at_least_six_scenes_of_different_kinds():
    assert len(SCENE_DIRS) >= 6


@pytest.mark.parametrize("d", SCENE_DIRS, ids=NAMES)
def test_clean_scene_passes(d):
    model, req, facts = _load(d)
    gm, gr, m, r = _gates(model, req, facts)
    assert gm.passed, gm.failures()
    assert gr.passed, gr.failures()
    assert _measured(r, m, facts) == {}


# ---- generic faults ----------------------------------------------------------------------


def _ev(model, pred):
    return [e for e in model["events"] if pred(e)]


def reaction_before_cause(model, req, facts):
    evs = {e["id"]: e for e in model["events"]}
    for e in model["events"]:
        if e.get("reacts_to") in evs:
            e["t"] = max(0.0, evs[e["reacts_to"]]["t"] - 0.5)
            return "model", "reactions_follow_what_was_noticed"
    return None


def secret_noticed(model, req, facts):
    for e in model["events"]:
        if e.get("secret_from"):
            who = e["secret_from"][0]
            e.setdefault("noticed_by", []).append({"who": who, "by": "sight"} if who != "audience" else who)
            return "model", "secrets_kept"
    return None


def _who(n):
    return n if isinstance(n, str) else n["who"]


def belief_source_unseen(model, req, facts):
    """Someone acts on a belief, and nothing they noticed gave it to them."""
    for e in model["events"]:
        for p in e.get("because", {}):
            for src in model["events"]:
                if src["t"] < e["t"] and p in {**src.get("shows", {}), **src.get("makes", {})}:
                    actors = set(e["who"])
                    kept = [n for n in src.get("noticed_by", []) if _who(n) not in actors]
                    if len(kept) != len(src.get("noticed_by", [])) and not (actors & set(src["who"]) and p in src.get("makes", {})):
                        src["noticed_by"] = kept
                        return "model", "actions_follow_beliefs"
    return None


def mind_believes_unshown(model, req, facts):
    props = {p["id"] for p in model["propositions"]}
    for mo in model["moments"]:
        for who, mind in mo.get("minds", {}).items():
            for p in props:
                mind.setdefault("believes", {})
                # a belief opposite to what they could have learned
                m = StoryModel(**model)
                have = m.belief(who, p, mo["end"] - 1e-6)
                mind["believes"][p] = (not have) if have is not None else True
                return "model", "beliefs_come_from_what_was_noticed"
    return None


def gap_between_moments(model, req, facts):
    ms = sorted(model["moments"], key=lambda x: x["t"])
    if len(ms) < 2:
        return None
    ms[1]["t"] = ms[1]["t"] + 0.5
    return "model", "moments_cover_film"


def drop_risky_requirement(model, req, facts):
    risky = risky_events(StoryModel(**model))
    for ev in risky:
        req["requirements"] = [r for r in req["requirements"] if ev not in r["serves"]]
        return "requirements", "risky_events_checked"
    return None


def question_unanswered(model, req, facts):
    k = next(iter(req["questions"]))
    del req["questions"][k]
    return "requirements", "every_question_answered"


def challenge_pending(model, req, facts):
    req["challenge"]["notes"].append({"about": "list", "says": "a second look raised something", "outcome": "pending", "why": ""})
    return "requirements", "challenged"


def no_challenge(model, req, facts):
    req.pop("challenge", None)
    return "requirements", "challenged"


def moment_unchecked(model, req, facts):
    m = StoryModel(**model)
    for mo in m.moments:
        inside = {e.id for e in m.events if mo.t <= e.t < mo.end} | {mo.id}
        if inside & set(risky_events(m)):
            continue
        before = len(req["requirements"])
        req["requirements"] = [r for r in req["requirements"] if not set(r["serves"]) & inside]
        if len(req["requirements"]) < before:
            return "requirements", "every_moment_checked"
        return None
    return None


def applicable_without_requirement(model, req, facts):
    for k, a in req["questions"].items():
        if a["applies"]:
            for r in req["requirements"]:
                r["kinds"] = [x for x in r["kinds"] if x != k] or [next(q for q, b in req["questions"].items() if b["applies"] and q != k)]
            return "requirements", "applicable_questions_have_requirements"
    return None


def check_names_unknown_thing(model, req, facts):
    for r in req["requirements"]:
        if r["kind"] == "measure":
            r["check"]["test"] = "visible(nobody_in_this_story)"
            return "requirements", "checks_are_measurable"
    return None


def requirement_serves_nothing(model, req, facts):
    req["requirements"][0]["serves"] = ["not_in_the_story"]
    return "requirements", "every_requirement_serves_the_story"


def change_unreviewed(model, req, facts):
    req.setdefault("changes", []).append(
        {"requirement": req["requirements"][0]["id"], "change": "dropped", "why": "it was hard to pass", "round": 1, "review": "pending"}
    )
    return "requirements", "changes_reviewed"


def flip_measured_facts(model, req, facts):
    """The picture breaks a measured requirement: the facts it reads turn false inside its span."""
    for r in req["requirements"]:
        if r["kind"] != "measure":
            continue
        test = r["check"]["test"]
        for key, rows in facts["values"].items():
            if key in test and all(isinstance(v, bool) for _, _, v in rows):
                facts["values"][key] = [[a, b, not v] for a, b, v in rows]
                return "measure", r["id"]
    return None


FAULTS = [
    reaction_before_cause,
    secret_noticed,
    belief_source_unseen,
    mind_believes_unshown,
    gap_between_moments,
    drop_risky_requirement,
    question_unanswered,
    challenge_pending,
    no_challenge,
    moment_unchecked,
    applicable_without_requirement,
    check_names_unknown_thing,
    requirement_serves_nothing,
    change_unreviewed,
    flip_measured_facts,
]


@pytest.mark.parametrize("fault", FAULTS, ids=[f.__name__ for f in FAULTS])
@pytest.mark.parametrize("d", SCENE_DIRS, ids=NAMES)
def test_fault_is_caught(d, fault):
    model, req, facts = (copy.deepcopy(x) for x in _load(d))
    hit = fault(model, req, facts)
    if hit is None:
        pytest.skip(f"{fault.__name__} does not apply to {d.name}")
    where, name = hit
    gm, gr, m, r = _gates(model, req, facts)
    if where == "model":
        assert not gm.checks[name][0], f"{name} should fail: {gm.failures()}"
    elif where == "requirements":
        assert not gr.checks[name][0], f"{name} should fail: {gr.failures()}"
    else:
        assert name in _measured(r, m, facts)


@pytest.mark.parametrize("fault", FAULTS, ids=[f.__name__ for f in FAULTS])
def test_each_fault_applies_somewhere(fault):
    used = 0
    for d in SCENE_DIRS:
        model, req, facts = (copy.deepcopy(x) for x in _load(d))
        used += fault(model, req, facts) is not None
    assert used >= 2, f"{fault.__name__} applies to {used} scenes; it needs at least two to show it is not scene-specific"


# ---- the check language ------------------------------------------------------------------


def _tiny_model():
    return StoryModel(
        effect="a test",
        entities=[{"id": "a", "kind": "character", "is": "one"}, {"id": "b", "kind": "object", "is": "two"}],
        places=[{"id": "p", "is": "a place", "contains": ["a", "b"]}],
        propositions=[],
        events=[{"id": "e", "t": 1.0, "who": ["a"], "does": "something"}],
        moments=[{"id": "m", "t": 0, "end": 4, "where": "p", "what": "all of it", "minds": {"a": {"feels": "calm"}}}],
    )


def test_validate_rejects_unknown_ids_and_code():
    m = _tiny_model()
    assert validate({"test": "sees(a, b)", "when": "m"}, m) == []
    assert validate({"test": "sees(a, zed)", "when": "m"}, m)
    assert validate({"test": "__import__('os')", "when": "m"}, m)
    assert validate({"test": "nosuch(a)", "when": "m"}, m)
    assert validate({"test": "sees(a, b)", "when": "nowhere"}, m)


def test_modes():
    m = _tiny_model()
    f = TableFacts(values={"visible(b)": [[0, 2, False], [2, 4, True]]}, step=0.1)
    assert not evaluate({"test": "visible(b)", "when": "m"}, m, f, 4).passed
    assert evaluate({"test": "visible(b)", "when": "m", "mode": "ever"}, m, f, 4).passed
    assert evaluate({"test": "visible(b)", "when": "m", "mode": "end"}, m, f, 4).passed
    assert not evaluate({"test": "visible(b)", "when": "m", "mode": "start"}, m, f, 4).passed
    assert evaluate({"test": "visible(b)", "when": {"from": 2, "to": 4}}, m, f, 4).passed


def test_unmeasured_fails_rather_than_passes():
    m = _tiny_model()
    o = evaluate({"test": "sees(a, b)", "when": "m"}, m, TableFacts(values={}, step=0.1), 4)
    assert not o.passed and "not measured" in o.detail


def test_parse_errors_raise():
    from sutradhar.quality.checks import parse

    with pytest.raises(CheckError):
        parse("sees(a, b) and (")
    assert "sees" in PREDICATES


def test_questions_are_generic():
    qs = questions()
    assert len(qs) >= 10
    for q in qs:
        assert q.ask.strip().endswith("?")


# ---- in the pipeline ---------------------------------------------------------------------


def _wordless(root: Path) -> Path:
    from tests.conftest import SAMPLE

    brief = root / "episodes" / SAMPLE / "00_brief.yaml"
    brief.write_text(brief.read_text(encoding="utf-8").rstrip() + "\nwordless: true\n", encoding="utf-8")
    return root


def _stages(root: Path) -> dict:
    from sutradhar import pipeline as P
    from sutradhar.episode import load_episode
    from tests.conftest import SAMPLE

    return {r.stage: r for r in P.check(root, SAMPLE, load_episode(root, SAMPLE).duration)}


def test_wordless_film_needs_model_and_requirements(tmp_path):
    from tests.conftest import sample_root

    st = _stages(_wordless(sample_root(tmp_path)))
    assert not st["model"].passed and not st["requirements"].passed


def test_narrated_film_has_no_quality_gates(sample):
    st = _stages(sample)
    assert "model" not in st and "requirements" not in st


def test_approved_film_keeps_its_gates(tmp_path):
    from tests.conftest import sample_root

    st = _stages(_wordless(sample_root(tmp_path, made=True)))
    assert "model" not in st


def test_model_is_checked_once_written(tmp_path):
    from tests.conftest import SAMPLE, sample_root

    root = _wordless(sample_root(tmp_path))
    story = root / "episodes" / SAMPLE / "01_story"
    shutil.copy(SCENE_DIRS[0] / "model.yaml", story / "model.yaml")
    st = _stages(root)
    assert "model" in st and "document_exists" not in st["model"].checks
    assert not st["requirements"].passed


# ---- the stage knows every name the requirements measure ---------------------------------


def _stage_for(model: StoryModel, req: Requirements):
    """A blocking that puts every minded entity on stage as an actor and every other entity as a
    named set piece, keying each state a requirement measures."""
    from sutradhar.blocking import Blocking
    from sutradhar.quality.checks import calls, parse

    keys = {}
    for r in req.requirements:
        if r.kind == "measure":
            for c in calls(parse(r.check.test)):
                if c.pred == "state":
                    keys.setdefault(c.args[0], set()).add(c.args[1])
    actors = {e.id: {"x": 0, "state": {k: [[0, "a"]] for k in keys.get(e.id, ())}} for e in model.entities if e.minded and e.kind != "group"}
    groups = {e.id: list(actors)[:1] for e in model.entities if e.kind == "group"}
    cast = {a: {"archetype": "villager"} for a in actors}
    pieces = [{"kind": "pot", "id": e.id, **{k: [[0, 0], [1, 1]] for k in keys.get(e.id, ())}} for e in model.entities if not e.minded]
    return Blocking(look="toon", cast=cast, actors=actors, set=pieces, groups=groups)


@pytest.mark.parametrize("d", SCENE_DIRS, ids=NAMES)
def test_binding_passes_when_everything_is_on_stage(d):
    from sutradhar.quality import gate_binding

    model, req, _ = _load(d)
    m, r = StoryModel(**model), Requirements(**req)
    g = gate_binding(r, m, _stage_for(m, r))
    assert g.passed, g.failures()


@pytest.mark.parametrize("d", SCENE_DIRS, ids=NAMES)
def test_binding_fails_when_a_measured_name_is_missing(d):
    from sutradhar.quality import gate_binding

    model, req, _ = _load(d)
    m, r = StoryModel(**model), Requirements(**req)
    b = _stage_for(m, r)
    gone = next(iter(b.actors))
    b.actors.pop(gone)
    b.groups = {k: [x for x in v if x != gone] for k, v in b.groups.items()}
    used = " ".join(q.check.test for q in r.requirements if q.kind == "measure")
    if gone not in used:
        pytest.skip(f"{gone} is not measured in {d.name}")
    assert not gate_binding(r, m, b).checks["measured_names_on_stage"][0]
