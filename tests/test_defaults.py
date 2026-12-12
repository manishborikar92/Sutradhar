"""Every gate check is hard, a default a film may depart from, or decided by the film's own
requirements (sutradhar/quality/defaults.py)."""

from __future__ import annotations

import re
import shutil
from pathlib import Path

import pytest

from sutradhar.documents import read_yaml
from sutradhar.gates.common import GateResult
from sutradhar.quality import Requirements, StoryModel, gate_requirements
from sutradhar.quality import defaults as D

ROOT = Path(__file__).resolve().parents[1]
SCENES = Path(__file__).parent / "fixtures" / "scenes"
SCENE = sorted(p for p in SCENES.iterdir() if (p / "model.yaml").exists())[0]


def _checks_in_code() -> set[str]:
    text = "\n".join(p.read_text(encoding="utf-8") for p in [*(ROOT / "sutradhar" / "gates").glob("*.py"), ROOT / "sutradhar" / "pipeline.py"])
    return set(re.findall(r'add\(\s*"([a-z0-9_]+)"', text))


def test_every_default_and_film_check_is_a_real_check():
    real = _checks_in_code()
    named = [d.check for d in D.DEFAULTS] + [c for _, c in D.FILM]
    assert not [c for c in named if c not in real]
    assert len(D.names()) == len(set(D.names())), "default names are unique"


def test_groups():
    assert D.group("shots", "cut_budget") == "default"
    assert D.group("picture", "no_character_overlap") == "film"
    assert D.group("picture", "no_pose_pops") == "hard"
    assert D.group("sound", "low_end_balanced") == "hard"


def test_hard_limits_stay_hard():
    """The plan's universal limits are never defaults or film checks."""
    hard = [
        ("picture", "no_pose_pops"),
        ("picture", "feet_on_the_ground"),
        ("blocking", "walks_have_steps"),
        ("picture", "text_inside_safe_zone"),
        ("sound", "low_end_balanced"),
        ("sound", "silences_are_silent"),
        ("timeline", "no_words_on_screen"),
        ("brief", "wordless_has_no_voice"),
        ("story", "facts_sourced"),
        ("brief", "story_not_made_before"),
        ("shots", "every_cut_has_reason"),
        ("joins", "covers_fill_the_frame"),
    ]
    assert all(D.group(*h) == "hard" for h in hard)


def _req(review: str = "accepted", name: str = "take-length") -> Requirements:
    data = read_yaml((SCENE / "requirements.yaml").read_text())
    data["departures"] = [{"default": name, "why": "one long take holds the whole chase", "review": review, "reviewer": "challenger"}]
    return Requirements(**data)


def _results() -> list[GateResult]:
    shots, pic = GateResult("shots"), GateResult("picture")
    shots.add("take_lengths", False, "shorter than 3 s: [a]")
    shots.add("framing_range", False, "['wide']")
    pic.add("no_character_overlap", False, "heads overlapping: [x]")
    pic.add("no_pose_pops", False, "joint jumps: [y]")
    return [shots, pic]


def test_without_a_model_nothing_changes():
    res = D.apply(_results(), _req(), model=False)
    assert not any(ok for g in res for ok, _ in g.checks.values())


def test_with_a_model_departures_and_film_checks_pass_and_hard_checks_stay():
    shots, pic = D.apply(_results(), _req(), model=True)
    ok, why = shots.checks["take_lengths"]
    assert ok and "departs from take-length" in why and "one long take" in why and "measured" in why
    assert not shots.checks["framing_range"][0], "a default the film does not depart from still holds"
    assert pic.checks["no_character_overlap"][0] and "own requirements" in pic.checks["no_character_overlap"][1]
    assert not pic.checks["no_pose_pops"][0], "a hard check never moves"


@pytest.mark.parametrize("review", ["pending", "rejected"])
def test_a_departure_counts_only_once_accepted(review):
    shots, _ = D.apply(_results(), _req(review), model=True)
    assert not shots.checks["take_lengths"][0]


def test_a_departure_from_a_hard_check_does_nothing():
    g = GateResult("picture")
    g.add("no_pose_pops", False, "joint jumps")
    (g,) = D.apply([g], _req(name="no_pose_pops"), model=True)
    assert not g.passed


def test_requirements_gate_names_unknown_defaults():
    m = StoryModel(**read_yaml((SCENE / "model.yaml").read_text()))
    dur = read_yaml((SCENE / "facts.yaml").read_text())["duration"]
    assert gate_requirements(_req(), m, dur).checks["departures_name_defaults"][0]
    g = gate_requirements(_req(name="no-cuts-ever"), m, dur)
    assert not g.checks["departures_name_defaults"][0]


# ---- through the pipeline ----------------------------------------------------------------------


def _film(tmp_path, departures: list[dict]) -> tuple[Path, dict]:
    from sutradhar import pipeline as P
    from sutradhar.episode import load_episode
    from tests.conftest import SAMPLE, sample_root

    root = sample_root(tmp_path)
    edir = root / "episodes" / SAMPLE
    brief = edir / "00_brief.yaml"
    brief.write_text(brief.read_text(encoding="utf-8").rstrip() + "\nwordless: true\n", encoding="utf-8")
    shutil.copy(SCENE / "model.yaml", edir / "01_story" / "model.yaml")
    req = read_yaml((SCENE / "requirements.yaml").read_text())
    req["departures"] = departures
    import yaml

    (edir / "01_story" / "requirements.yaml").write_text(yaml.safe_dump(req, sort_keys=False), encoding="utf-8")
    beats = edir / "01_story" / "beats.yaml"
    beats.write_text(beats.read_text(encoding="utf-8").replace("  t: 0.6\n", "  t: 5.0\n"), encoding="utf-8")
    return root, {r.stage: r for r in P.check(root, SAMPLE, load_episode(root, SAMPLE).duration)}


def test_a_late_hook_fails_until_the_film_departs_from_it(tmp_path):
    _, st = _film(tmp_path / "a", [])
    assert not st["story"].checks["hook_by_3s"][0]
    dep = {"default": "hook-early", "why": "the film opens on a held stillness the story needs", "review": "accepted", "reviewer": "challenger"}
    _, st = _film(tmp_path / "b", [dep])
    ok, why = st["story"].checks["hook_by_3s"]
    assert ok and "departs from hook-early" in why
