"""The scene kit's blocking (06_blocking.yaml): times, the gate, the starter and cues.js."""

import shutil
from pathlib import Path

import pytest
import yaml
from conftest import SAMPLE, SAMPLE_DIR

from sutradhar import blocking
from sutradhar import pipeline as P
from sutradhar.composition import cues_js
from sutradhar.documents import load_all, read_yaml
from sutradhar.episode import load_episode
from sutradhar.gates import gate_blocking
from sutradhar.gates.engine_data import archetypes, pose_fields, pose_names
from sutradhar.paths import ROOT, STARTER


def _root(tmp_path: Path, src: Path, slug: str) -> Path:
    shutil.copytree(src, tmp_path / "episodes" / slug)
    shutil.copytree(ROOT / "ledger", tmp_path / "ledger")
    return tmp_path


@pytest.fixture
def demo(tmp_path):
    root = _root(tmp_path, SAMPLE_DIR, SAMPLE)
    edir = root / "episodes" / SAMPLE
    d = load_all(edir)
    ep = load_episode(root, SAMPLE)
    return root, edir, d, ep


def _gate(edir, d, ep):
    return gate_blocking(blocking.load(edir), d["timeline"], d["shots"], ep.duration, ep.cues)


def _edit(edir: Path, old: str, new: str) -> None:
    f = edir / blocking.FILE
    s = f.read_text(encoding="utf-8")
    assert old in s, old
    f.write_text(s.replace(old, new, 1), encoding="utf-8")


def test_yaml_keeps_on_as_a_key():
    """YAML 1.1 reads `on:` as true; the camera's `on` and a set piece's `on` must stay keys."""
    assert read_yaml("on: sage\nyes: 1\nok: true\n") == {"on": "sage", "yes": 1, "ok": True}


def test_engine_vocabulary_is_read_from_the_engine():
    assert {"child", "brahmin", "sage", "king", "queen", "warrior", "deity", "demon"} <= archetypes()
    assert {"stand", "namaste", "bless", "bow", "kneel", "stride"} <= pose_names()
    assert {"look", "lean", "point"} & pose_fields()


def test_times_resolve_from_the_timeline(demo):
    _, edir, d, ep = demo
    T = blocking.Times(d["timeline"], d["shots"], ep.duration, ep.cues)
    steps = T.select("step", "king")
    assert steps and steps == sorted(steps)
    assert T("step:king#0") == pytest.approx(steps[0])
    assert T("step:king#-1") == pytest.approx(steps[-1])
    assert T("bow") == pytest.approx(9.0) and T("bow+0.5") == pytest.approx(9.5) and T("bless-0.25") == pytest.approx(12.5)
    assert T("shot:blessing") == pytest.approx(11.0) and T("end") == pytest.approx(ep.duration) and T(3) == 3
    for bad in ("nowhere", "step:nobody#0", "shot:missing", "step:king#99"):
        with pytest.raises(ValueError):
            T(bad)


def test_a_blocked_story_passes_its_gate_and_reaches_the_scene(demo):
    root, edir, d, ep = demo
    g = _gate(edir, d, ep)
    assert g.passed, g.failures()
    staged = blocking.resolve(blocking.load(edir), d["timeline"], d["shots"], ep.duration, ep.cues)
    king = staged["actors"]["king"]
    assert king["walks"][0]["strikes"] and all(isinstance(t, float) for t in king["walks"][0]["strikes"])
    assert all(isinstance(k[0], float) for k in king["acts"])
    js = cues_js(root, ep)
    assert "export const BLOCKING = Object.freeze(" in js or "export const BLOCKING = {" in js
    assert '"archetype": "king"' in js


@pytest.mark.parametrize(
    "old, new, check",
    [
        ("archetype: king", "archetype: emperor", "cast_from_library"),
        ("pose: bless", "pose: moonwalk", "moves_in_vocabulary"),
        ("t: bow", "t: 30", "times_inside_film"),
        ("t: bow", "t: nowhere", "times_resolve"),
        ("    blessing:", "    finale:", "camera_takes_in_shot_list"),
    ],
)
def test_the_gate_catches_a_bad_blocking(demo, old, new, check):
    _, edir, d, ep = demo
    _edit(edir, old, new)
    g = _gate(edir, d, ep)
    assert not g.passed and not g.checks[check][0], g.failures()


def test_a_film_without_blocking_has_no_blocking_gate_and_a_null_blocking(sample):
    (sample / "episodes" / SAMPLE / blocking.FILE).unlink()
    ep = load_episode(sample, SAMPLE)
    assert not [g for g in P.check(sample, SAMPLE, ep.duration) if g.stage == "blocking"]
    assert "export const BLOCKING = null;" in cues_js(sample, ep)


def test_a_broken_blocking_is_a_failed_gate_not_a_crash(demo):
    root, edir, _, ep = demo
    (edir / blocking.FILE).write_text("cast: [not, a, mapping]\n", encoding="utf-8")
    gs = [g for g in P.check(root, SAMPLE, ep.duration) if g.stage == "blocking"]
    assert gs and not gs[0].passed and "document_valid" in gs[0].checks


def test_the_starter_is_blocked_on_the_kit(tmp_path):
    root = _root(tmp_path, STARTER, "starter")
    ep = load_episode(root, "starter")
    gs = [g for g in P.check(root, "starter", ep.duration) if g.stage == "blocking"]
    assert gs and gs[0].passed, gs[0].failures()
    scene = (STARTER / "scene.js").read_text(encoding="utf-8")
    assert "engine/kit/stage.js" in scene and "stage(CUES" in scene


def test_a_new_film_is_staged_in_depth_so_its_set_takes_room(tmp_path):
    """The starter names its depths (the sage's lane, the tree's d), so a film begun from it has
    solids on the floor and clear_of_set_pieces judges it. Films blocked before depth stay flat."""
    root = _root(tmp_path, STARTER, "starter")
    edir, ep = root / "episodes" / "starter", load_episode(root, "starter")
    d, b = load_all(edir), blocking.load(edir)
    assert blocking.staged_in_depth(b)
    assert blocking.resolve(b, d["timeline"], d["shots"], ep.duration, ep.cues)["depth"] is True
    for slug in ("hanuman-surasa", "nachiketa"):
        assert not blocking.staged_in_depth(blocking.load(ROOT / "episodes" / slug)), slug
    assert not blocking.staged_in_depth(blocking.load(SAMPLE_DIR))


def test_a_film_sets_its_own_drawing_step_and_draws_fast_action_on_ones(demo):
    _, edir, d, ep = demo
    raw = blocking.read_yaml((edir / blocking.FILE).read_text(encoding="utf-8"))
    raw["motion"] = {"step": 2, "ones": [["bow", "bow+1"]]}
    raw["actors"][next(iter(raw["actors"]))]["life"] = 0
    b = blocking.Blocking(**raw)
    out = blocking.resolve(b, d["timeline"], d["shots"], ep.duration, ep.cues)
    assert out["motion"] == {"step": 2, "ones": [[pytest.approx(9.0), pytest.approx(10.0)]]}
    assert next(iter(out["actors"].values()))["life"] == 0


def _raw(edir):
    return blocking.read_yaml((edir / blocking.FILE).read_text(encoding="utf-8"))


def test_lanes_and_touching_resolve_on_the_timeline(demo):
    root, edir, d, ep = demo
    raw = _raw(edir)
    first, other = list(raw["actors"])[:2]
    raw["actors"][first].update(lane=0.5, lanes=[["bow", 1.8, 1.0]], touching=[["bow", "bow+2", other]])
    raw["set"][0]["d"] = 3.0
    b = blocking.Blocking(**raw)
    r = blocking.resolve(b, d["timeline"], d["shots"], ep.duration, ep.cues)
    cue_t = pytest.approx(9.0)
    a = r["actors"][first]
    assert a["lane"] == 0.5 and a["lanes"] == [[cue_t, 1.8, 1.0]] and a["wade"] is False
    assert a["touching"] == [[cue_t, pytest.approx(11.0), other]]
    assert r["air"] == {"fog": 1.0, "dust": 1.0, "rays": 1.0, "motes": 1.0}
    assert r["set"][0]["d"] == 3.0
    plain = r["actors"][other]
    assert plain["lane"] == 0.0 and plain["lanes"] == [] and plain["touching"] == [] and plain["wade"] is False
    assert all(p["d"] == 3.0 or p["d"] == 0.0 for p in r["set"])


def test_a_pond_lies_between_its_near_and_far_shores():
    assert blocking.Pond(x0=1, x1=5).near == 2.0 and blocking.Pond(x0=1, x1=5).far == 12.0
    with pytest.raises(ValueError):
        blocking.Pond(x0=1, x1=5, near=6, far=6.5)
    with pytest.raises(ValueError):
        blocking.Pond(x0=1, x1=5, deep=1.0)


def test_a_lane_move_at_an_unknown_time_or_a_touch_with_a_stranger_fails_the_gate(demo):
    _, edir, d, ep = demo
    raw = _raw(edir)
    first = next(iter(raw["actors"]))
    raw["actors"][first]["lanes"] = [["nowhere", 1, 1]]
    (edir / blocking.FILE).write_text(yaml.safe_dump(raw), encoding="utf-8")
    g = _gate(edir, d, ep)
    assert not g.passed and not g.checks["times_resolve"][0], g.failures()

    raw["actors"][first]["lanes"] = []
    raw["actors"][first]["touching"] = [[0, 1, "nobody"]]
    (edir / blocking.FILE).write_text(yaml.safe_dump(raw), encoding="utf-8")
    g = _gate(edir, d, ep)
    assert not g.passed and not g.checks["touching_names_the_cast"][0], g.failures()
