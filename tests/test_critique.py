"""The critique gate: critics, the blind viewer and the fixing loop.

A passing critique is built for every made-up scene from what the scene itself says must be
covered (no scene is named here). Each fault below breaks it in one generic way, and the gate has
to catch it under the check it belongs to.
"""

from __future__ import annotations

import copy
import shutil
from pathlib import Path

import pytest
import yaml

from sutradhar.documents import read_yaml
from sutradhar.quality import Requirements, StoryModel
from sutradhar.quality.critique import (
    MAX_ROUNDS,
    RETELLING_WORDS,
    Critique,
    character_moments,
    characters,
    coverage,
    failures,
    gate_critique,
    understanding_points,
)

SCENES = Path(__file__).parent / "fixtures" / "scenes"
SCENE_DIRS = sorted(p for p in SCENES.iterdir() if (p / "model.yaml").exists())
NAMES = [p.name for p in SCENE_DIRS]
SHA = "a" * 64


def _scene(d: Path):
    m = StoryModel(**read_yaml((d / "model.yaml").read_text()))
    r = Requirements(**read_yaml((d / "requirements.yaml").read_text()))
    dur = read_yaml((d / "facts.yaml").read_text())["duration"]
    return m, r, dur


def _takes(dur: float, n: int = 3) -> dict[str, tuple[float, float]]:
    step = dur / n
    return {f"take{i + 1}": (round(i * step, 3), round((i + 1) * step, 3)) for i in range(n)}


def _mid(a: float, b: float) -> float:
    return round((a + b) / 2, 3)


def _span(m: StoryModel, i: str, shots) -> tuple[float, float]:
    mo, ev = m.moment(i), m.event(i)
    if mo:
        return mo.t, mo.end
    if ev:
        return ev.t, ev.t
    return shots[i]


def build(m: StoryModel, r: Requirements, shots: dict, *, video: str = SHA, rnd: int = 1) -> dict:
    """A complete round that passes, written only from what the scene says must be covered."""

    def finding(i):
        return {"about": i, "verdict": "pass", "evidence": [_mid(*_span(m, i, shots))], "says": "reads clearly"}

    critics = [{"role": "story", "by": "story-critic", "findings": [finding(mo.id) for mo in m.moments]}]
    for w in characters(m):
        critics.append({"role": "character", "by": f"critic-{w}", "of": w, "findings": [finding(x) for x in character_moments(m, w)]})
    critics.append({"role": "camera", "by": "camera-critic", "findings": [finding(s) for s in shots]})
    judgments = [
        {"requirement": q.id, "verdict": "pass", "evidence": [_mid(*_span(m, q.serves[0], shots))], "says": "holds", "by": "judge"}
        for q in r.requirements
        if q.kind == "judge"
    ]
    points = understanding_points(m)
    sentences = [f"I saw {v}." for v in points.values()]
    retelling = " ".join(sentences)
    while len(retelling.split()) < RETELLING_WORDS:
        retelling += " Then the film ends quietly on that picture."
    understood = [{"point": k, "found": True, "quote": "I saw " + " ".join(v.split()[:5])} for k, v in points.items()]
    return {
        "round": rnd,
        "video": video,
        "critics": critics,
        "judgments": judgments,
        "blind": {"by": "blind-viewer", "saw": ["video", "frames", "contact_sheet", "sound_list"], "retelling": retelling},
        "understood": understood,
        "fixes": [],
    }


def _gate(doc: dict, m, r, shots, dur, video=SHA):
    return gate_critique(Critique(**doc), m, r, shots, dur, video)


def _failed(g) -> set[str]:
    return {k for k, (ok, _) in g.checks.items() if not ok}


@pytest.mark.parametrize("d", SCENE_DIRS, ids=NAMES)
def test_complete_critique_passes(d):
    m, r, dur = _scene(d)
    shots = _takes(dur)
    g = _gate({"rounds": [build(m, r, shots)]}, m, r, shots, dur)
    assert g.passed, _failed(g)


@pytest.mark.parametrize("d", SCENE_DIRS, ids=NAMES)
def test_coverage_names_every_part(d):
    m, r, dur = _scene(d)
    lines = "\n".join(coverage(m, r, list(_takes(dur))))
    assert "story critic" in lines and "camera critic" in lines and "blind viewer" in lines
    for w in characters(m):
        assert f"character critic of {w}" in lines
    for k in understanding_points(m):
        assert f"point {k}" in lines


# ---- faults: each one generic, each caught under its own check ---------------------------------


def _round(doc):
    return doc["rounds"][-1]


def drop_character_critic(doc, m, r):
    rd = _round(doc)
    i = next((i for i, c in enumerate(rd["critics"]) if c["role"] == "character"), None)
    if i is None:
        return None
    del rd["critics"][i]
    return "complete_character_critics"


def drop_a_story_finding(doc, m, r):
    _round(doc)["critics"][0]["findings"].pop()
    return "complete_story_critic"


def drop_camera_take(doc, m, r):
    cam = next(c for c in _round(doc)["critics"] if c["role"] == "camera")
    cam["findings"].pop()
    return "complete_camera_critic"


def drop_judgment(doc, m, r):
    if not _round(doc)["judgments"]:
        return None
    _round(doc)["judgments"].pop()
    return "complete_every_judgment"


def evidence_outside(doc, m, r):
    f = _round(doc)["critics"][0]["findings"][0]
    mo = m.moment(f["about"])
    f["evidence"] = [mo.end + 3]
    return "complete_evidence_in_frames"


def unknown_kind(doc, m, r):
    _round(doc)["critics"][0]["findings"][0]["kind"] = "not_a_question_id"
    return "complete_kinds_known"


def quote_not_in_retelling(doc, m, r):
    _round(doc)["understood"][0]["quote"] = "words the viewer never wrote down"
    return "complete_quotes_from_retelling"


def point_not_looked_up(doc, m, r):
    _round(doc)["understood"].pop()
    return "complete_points_looked_up"


def blind_viewer_is_a_critic(doc, m, r):
    _round(doc)["blind"]["by"] = "story-critic"
    return "complete_blind_viewer_apart"


def retelling_too_short(doc, m, r):
    rd = _round(doc)
    rd["blind"]["retelling"] = "Something happened."
    rd["understood"] = [{"point": u["point"], "found": False} for u in rd["understood"]]
    return "complete_retelling"


def stale_render(doc, m, r):
    _round(doc)["video"] = "b" * 64
    return "complete_judges_this_render"


def failure_left_unfixed(doc, m, r):
    first = copy.deepcopy(_round(doc))
    first["critics"][0]["findings"][0]["verdict"] = "fail"
    second = copy.deepcopy(_round(doc))
    second["round"] = 2
    doc["rounds"] = [first, second]
    return "complete_every_failure_fixed"


def requirement_changed_quietly(doc, m, r):
    first = copy.deepcopy(_round(doc))
    if not first["judgments"]:
        return None
    first["judgments"][0]["verdict"] = "fail"
    must = {q.id for q in r.requirements if q.weight == "must"}
    if first["judgments"][0]["requirement"] not in must:
        return None
    second = copy.deepcopy(_round(doc))
    second["round"] = 2
    second["fixes"] = [{"failure": f, "level": "requirement", "change": "dropped it"} for f in failures(Critique(rounds=[first]).rounds[0], r)]
    doc["rounds"] = [first, second]
    return "complete_requirement_changes_reviewed"


def too_many_rounds(doc, m, r):
    rd = _round(doc)
    doc["rounds"] = [dict(copy.deepcopy(rd), round=i + 1) for i in range(MAX_ROUNDS + 1)]
    return "complete_within_round_limit"


def rounds_out_of_order(doc, m, r):
    _round(doc)["round"] = 2
    return "complete_rounds_in_order"


def critic_finds_a_fault(doc, m, r):
    _round(doc)["critics"][0]["findings"][0]["verdict"] = "fail"
    return "passes_critics"


def must_judgment_fails(doc, m, r):
    must = {q.id for q in r.requirements if q.weight == "must"}
    j = next((j for j in _round(doc)["judgments"] if j["requirement"] in must), None)
    if j is None:
        return None
    j["verdict"] = "fail"
    return "passes_judgments"


def viewer_misses_a_point(doc, m, r):
    u = _round(doc)["understood"][0]
    u["found"], u["quote"] = False, ""
    return "passes_blind_viewer"


FAULTS = [
    drop_character_critic,
    drop_a_story_finding,
    drop_camera_take,
    drop_judgment,
    evidence_outside,
    unknown_kind,
    quote_not_in_retelling,
    point_not_looked_up,
    blind_viewer_is_a_critic,
    retelling_too_short,
    stale_render,
    failure_left_unfixed,
    requirement_changed_quietly,
    too_many_rounds,
    rounds_out_of_order,
    critic_finds_a_fault,
    must_judgment_fails,
    viewer_misses_a_point,
]


@pytest.mark.parametrize("fault", FAULTS, ids=[f.__name__ for f in FAULTS])
@pytest.mark.parametrize("d", SCENE_DIRS, ids=NAMES)
def test_fault_is_caught(d, fault):
    m, r, dur = _scene(d)
    shots = _takes(dur)
    doc = {"rounds": [build(m, r, shots)]}
    want = fault(doc, m, r)
    if want is None:
        pytest.skip("the fault does not apply to this scene")
    g = _gate(doc, m, r, shots, dur)
    assert want in _failed(g), (want, _failed(g))


@pytest.mark.parametrize("fault", FAULTS, ids=[f.__name__ for f in FAULTS])
def test_each_fault_applies_somewhere(fault):
    for d in SCENE_DIRS:
        m, r, dur = _scene(d)
        if fault({"rounds": [build(m, r, _takes(dur))]}, m, r) is not None:
            return
    pytest.fail(f"{fault.__name__} applies to no scene")


def test_a_fixed_round_passes():
    m, r, dur = _scene(SCENE_DIRS[0])
    shots = _takes(dur)
    first = build(m, r, shots, video="c" * 64)
    first["critics"][0]["findings"][0]["verdict"] = "fail"
    second = build(m, r, shots, rnd=2)
    fails = failures(Critique(rounds=[first]).rounds[0], r)
    second["fixes"] = [{"failure": f, "level": "staging", "change": "moved the watcher behind the wall"} for f in fails]
    g = _gate({"rounds": [first, second]}, m, r, shots, dur)
    assert g.passed, _failed(g)


def test_requirement_change_passes_once_accepted():
    for d in SCENE_DIRS:
        m, r, dur = _scene(d)
        shots = _takes(dur)
        doc = {"rounds": [build(m, r, shots)]}
        if requirement_changed_quietly(doc, m, r) is None:
            continue
        req = r.model_dump()
        rid = doc["rounds"][0]["judgments"][0]["requirement"]
        change = {"requirement": rid, "change": "edited", "why": "asked more than the story needs", "round": 2, "review": "accepted"}
        req["changes"] = [*req.get("changes", []), change]
        r2 = Requirements(**req)
        g = _gate(doc, m, r2, shots, dur)
        assert "complete_requirement_changes_reviewed" not in _failed(g)
        return
    pytest.fail("no scene has a must judgment")


def test_blind_viewer_sees_only_the_film():
    m, r, dur = _scene(SCENE_DIRS[0])
    doc = build(m, r, _takes(dur))
    doc["blind"]["saw"].append("story_model")
    with pytest.raises(ValueError):
        Critique(rounds=[doc])


def test_character_critic_names_its_character():
    m, r, dur = _scene(SCENE_DIRS[0])
    doc = build(m, r, _takes(dur))
    doc["critics"][0]["of"] = "someone"
    with pytest.raises(ValueError):
        Critique(rounds=[doc])


# ---- the run stage ---------------------------------------------------------------------------


def _ctx(root: Path):
    from sutradhar.run import orchestrator as O
    from tests.conftest import SAMPLE

    return O.Ctx(root, SAMPLE, state=None, mode="offline")


def _with_scene(tmp_path) -> tuple[Path, Path, StoryModel, Requirements]:
    from tests.conftest import SAMPLE, sample_root

    root = sample_root(tmp_path)
    edir = root / "episodes" / SAMPLE
    d = SCENE_DIRS[0]
    for f in ("model.yaml", "requirements.yaml"):
        shutil.copy(d / f, edir / "01_story" / f)
    m, r, _ = _scene(d)
    return root, edir, m, r


def _sample_shots(edir: Path) -> dict:
    from sutradhar.documents import load_doc

    return {s.id: (s.start, s.end) for s in load_doc(edir, "shots").shots}


def _write(edir: Path, rounds: list[dict]):
    (edir / "08_review").mkdir(exist_ok=True)
    (edir / "08_review" / "critique.yaml").write_text(yaml.safe_dump({"rounds": rounds}, sort_keys=False), encoding="utf-8")


def test_stage_skips_a_film_without_a_story_model(sample):
    from sutradhar.run import orchestrator as O

    assert O._critique(_ctx(sample)).status == "skipped"


def test_stage_asks_for_round_one(tmp_path):
    from sutradhar.run import orchestrator as O

    root, edir, m, r = _with_scene(tmp_path)
    out = O._critique(_ctx(root))
    assert out.status == "needs_author" and out.write == ["episodes/sample/08_review/critique.yaml"]
    assert any(x.startswith("blind viewer") for x in out.failures)


def test_stage_passes_finishes_fixes_and_stops(tmp_path):
    from sutradhar.run import orchestrator as O

    root, edir, m, r = _with_scene(tmp_path)
    shots = _sample_shots(edir)
    c = _ctx(root)
    # no MP4 in the build: the stage judges the critique as written
    good = build(m, r, shots)
    _write(edir, [good])
    assert O._critique(c).status == "done"

    half = copy.deepcopy(good)
    half["understood"].pop()
    _write(edir, [half])
    out = O._critique(c)
    assert out.status == "needs_author" and not out.repair and "finish round 1" in out.message

    bad = copy.deepcopy(good)
    bad["critics"][0]["findings"][0]["verdict"] = "fail"
    _write(edir, [bad])
    out = O._critique(c)
    assert out.status == "needs_author" and out.repair and any(x.startswith("passes_critics") for x in out.failures)

    rounds = []
    for i in range(MAX_ROUNDS):
        rd = copy.deepcopy(bad)
        rd["round"] = i + 1
        if i:
            rd["fixes"] = [{"failure": f, "level": "staging", "change": "tried again"} for f in failures(Critique(rounds=[rounds[-1]]).rounds[0], r)]
        rounds.append(rd)
    _write(edir, rounds)
    out = O._critique(c)
    assert out.status == "blocked" and "critique allow" in out.message


def test_a_person_may_allow_one_more_round_once_the_rounds_are_used(tmp_path):
    from sutradhar.quality.critique import grant_rounds, load_critique
    from sutradhar.run import orchestrator as O

    root, edir, m, r = _with_scene(tmp_path)
    c = _ctx(root)
    bad = build(m, r, _sample_shots(edir))
    bad["critics"][0]["findings"][0]["verdict"] = "fail"
    rounds = []
    for i in range(MAX_ROUNDS):
        rd = copy.deepcopy(bad)
        rd["round"] = i + 1
        if i:
            rd["fixes"] = [{"failure": f, "level": "staging", "change": "tried again"} for f in failures(Critique(rounds=[rounds[-1]]).rounds[0], r)]
        rounds.append(rd)
    # before the rounds are used there is nothing to grant
    _write(edir, rounds[:1])
    with pytest.raises(ValueError, match="only once a film has used them all"):
        grant_rounds(edir, "a person", "one more try")
    _write(edir, rounds)
    assert O._critique(c).status == "blocked"
    # a grant names who decided and why
    with pytest.raises(ValueError):
        grant_rounds(edir, "", "one more try")
    crit = grant_rounds(edir, "a person", "fix what is left, then judge it again", on="2026-01-01")
    assert crit.limit == MAX_ROUNDS + 1 and load_critique(edir).granted[0].by == "a person"
    out = O._critique(c)
    assert out.status == "needs_author" and out.repair and f"round {MAX_ROUNDS + 1}" in out.message
    # the extra round is judged like any other, and the film stops again if it still fails
    extra = copy.deepcopy(bad)
    extra["round"] = MAX_ROUNDS + 1
    extra["fixes"] = [{"failure": f, "level": "staging", "change": "tried again"} for f in failures(Critique(rounds=[rounds[-1]]).rounds[0], r)]
    doc = yaml.safe_load((edir / "08_review" / "critique.yaml").read_text())
    doc["rounds"].append(extra)
    (edir / "08_review" / "critique.yaml").write_text(yaml.safe_dump(doc, sort_keys=False), encoding="utf-8")
    assert O._critique(c).status == "blocked"


def test_stage_asks_for_a_new_round_after_a_new_render(tmp_path):
    from sutradhar.paths import build_dir
    from sutradhar.run import orchestrator as O
    from tests.conftest import SAMPLE

    root, edir, m, r = _with_scene(tmp_path)
    mp4 = build_dir(root, SAMPLE) / "output" / f"{SAMPLE}.mp4"
    mp4.parent.mkdir(parents=True, exist_ok=True)
    mp4.write_bytes(b"not really a film")
    _write(edir, [build(m, r, _sample_shots(edir))])
    out = O._critique(_ctx(root))
    assert out.status == "needs_author" and "round 2" in out.message


@pytest.mark.parametrize("d", SCENE_DIRS, ids=NAMES)
def test_a_take_may_share_its_name_with_an_event(d):
    """A camera critic judges the take, so its evidence may fall anywhere in the take, even when
    an event of the story has the same name and lasts only a moment."""
    m, r, dur = _scene(d)
    if not m.events:
        pytest.skip("no events")
    ev = m.events[0]
    shots = {ev.id: (0.0, dur)}
    if ev.t + 1.5 >= dur - 0.1:
        pytest.skip("the event lasts to the end")
    doc = {"rounds": [build(m, r, shots)]}
    cam = next(c for c in _round(doc)["critics"] if c["role"] == "camera")
    cam["findings"][0]["evidence"] = [round(dur - 0.1, 3)]
    g = _gate(doc, m, r, shots, dur)
    assert "complete_evidence_in_frames" not in _failed(g), g.checks["complete_evidence_in_frames"]
