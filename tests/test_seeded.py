"""The seeded-fault set and the held-back stories (sutradhar/quality/seeded.py)."""

from __future__ import annotations

import os
import shutil
from pathlib import Path

import pytest

from sutradhar.cli import main
from sutradhar.documents import read_yaml
from sutradhar.quality import gates
from sutradhar.quality.model import StoryModel
from sutradhar.quality.requirements import Requirements
from sutradhar.quality.seeded import FAULTS, run_scene, scene_dirs

FIX = Path(__file__).parent / "fixtures"
SCENES = scene_dirs(FIX / "scenes")
HELD = scene_dirs(FIX / "held-back")


def _load(d: Path):
    m = StoryModel(**read_yaml((d / "model.yaml").read_text(encoding="utf-8")))
    req = Requirements(**read_yaml((d / "requirements.yaml").read_text(encoding="utf-8")))
    dur = read_yaml((d / "facts.yaml").read_text(encoding="utf-8"))["duration"]
    return m, req, dur


def test_the_set_covers_many_kinds_of_story():
    assert len(SCENES) >= 6
    assert len({f.name for f in FAULTS}) == len(FAULTS)


@pytest.mark.parametrize("d", SCENES, ids=lambda d: d.name)
def test_every_planted_fault_is_caught_and_the_clean_scene_passes(d):
    r = run_scene(d)
    assert not r.clean_failures, r.clean_failures
    assert not r.missed, f"{d.name}: nothing caught {r.missed}"
    assert r.caught, "no fault applied at all"


@pytest.mark.parametrize("d", SCENES, ids=lambda d: d.name)
def test_every_scene_passes_its_own_gates(d):
    m, req, dur = _load(d)
    for g in (gates.gate_model(m, dur), gates.gate_requirements(req, m, dur)):
        assert g.passed, {k: v for k, v in g.checks.items() if not v[0]}


def test_a_sense_the_story_rests_on_must_be_measured(tmp_path):
    src = FIX / "scenes" / "borrowed-shawl"
    d = tmp_path / "scene"
    shutil.copytree(src, d)
    text = (d / "requirements.yaml").read_text(encoding="utf-8")
    kept = [ln for ln in text.splitlines() if "id: r8," not in ln]
    (d / "requirements.yaml").write_text("\n".join(kept) + "\n", encoding="utf-8")
    m, req, dur = _load(d)
    ok, why = gates.gate_requirements(req, m, dur).checks["senses_measured"]
    assert not ok and "guard" in why
    assert "notice_missed" in run_scene(d).missed  # and the planted fault now slips through


def test_a_measurable_kind_that_applies_must_be_measured(tmp_path):
    d = tmp_path / "scene"
    shutil.copytree(FIX / "scenes" / "river-calf", d)
    text = (d / "requirements.yaml").read_text(encoding="utf-8")
    kept = [ln for ln in text.splitlines() if "id: r9," not in ln]  # its only measured viewing requirement
    (d / "requirements.yaml").write_text("\n".join(kept) + "\n", encoding="utf-8")
    m, req, dur = _load(d)
    ok, why = gates.gate_requirements(req, m, dur).checks["measurable_kinds_measured"]
    assert not ok and "viewing" in why


def test_selftest_command(capsys):
    assert main(["selftest"]) == 0
    out = capsys.readouterr().out
    assert out.count("PASS") == len(SCENES) and "MISSED" not in out


@pytest.mark.skipif(os.environ.get("SUTRADHAR_HELD_BACK") != "1", reason="held-back stories run only on purpose")
@pytest.mark.parametrize("d", HELD, ids=lambda d: d.name)
def test_held_back_story(d):
    m, req, dur = _load(d)
    for g in (gates.gate_model(m, dur), gates.gate_requirements(req, m, dur)):
        assert g.passed, {k: v for k, v in g.checks.items() if not v[0]}
    r = run_scene(d)
    assert r.passed, (r.clean_failures, r.missed)


def test_held_back_stories_are_kept_apart():
    assert HELD, "no held-back stories"
    assert not {d.name for d in HELD} & {d.name for d in SCENES}


def test_someone_hiding_beside_a_noticed_sound_must_be_measured_unseen(tmp_path):
    d = tmp_path / "scene"
    shutil.copytree(FIX / "scenes" / "hide-and-seek", d)
    text = (d / "requirements.yaml").read_text(encoding="utf-8")
    kept = [ln for ln in text.splitlines() if "id: r5," not in ln]  # Meena unseen while Ravi is caught
    (d / "requirements.yaml").write_text("\n".join(kept) + "\n", encoding="utf-8")
    m, req, dur = _load(d)
    assert gates.kept_hidden(m)[-1] == ("caught", "seeker", "meena")
    ok, why = gates.gate_requirements(req, m, dur).checks["senses_measured"]
    assert not ok and "meena stays hidden from seeker" in why
