"""The scene kit's blocking (06_blocking.yaml): times, the gate, the starter and cues.js."""

import shutil
from pathlib import Path

import pytest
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


def test_an_actor_watches_another_actor_and_a_look_at_nothing_known_fails_the_gate(demo):
    root, edir, d, ep = demo
    _edit(edir, "    feel: [[0, content], [bless, joy, 0.6]]", "    feel: [[0, content], [bless, joy, 0.6]]\n    looks: [[bow, king], [17.0, '']]")
    assert _gate(edir, d, ep).passed
    staged = blocking.resolve(blocking.load(edir), d["timeline"], d["shots"], ep.duration, ep.cues)
    assert staged["actors"]["sage"]["looks"] == [[pytest.approx(9.0), "king"], [17.0, ""]]
    _edit(edir, "[bow, king]", "[bow, nobody]")
    g = _gate(edir, d, ep)
    assert not g.passed and not g.checks["looks_at_someone"][0], g.failures()


def test_a_carried_piece_names_actors_and_its_times_resolve(demo):
    root, edir, d, ep = demo
    _edit(edir, "seed: 5, fire:", "seed: 5, carried: [[bow, 17.0, [sage, king]]], fire:")
    assert _gate(edir, d, ep).passed
    staged = blocking.resolve(blocking.load(edir), d["timeline"], d["shots"], ep.duration, ep.cues)
    altar = next(p for p in staged["set"] if p["kind"] == "altar")
    assert altar["carried"] == [[pytest.approx(9.0), 17.0, ["sage", "king"]]]
    _edit(edir, "[sage, king]", "[sage, nobody]")
    g = _gate(edir, d, ep)
    assert not g.passed and not g.checks["held_by_actors"][0], g.failures()


def test_a_pulled_piece_names_its_puller_and_its_times_resolve(demo):
    root, edir, d, ep = demo
    _edit(edir, "seed: 5, fire:", "seed: 5, pulled: [[bow, 17.0, sage]], fire:")
    assert _gate(edir, d, ep).passed
    staged = blocking.resolve(blocking.load(edir), d["timeline"], d["shots"], ep.duration, ep.cues)
    altar = next(p for p in staged["set"] if p["kind"] == "altar")
    assert altar["pulled"] == [[pytest.approx(9.0), 17.0, "sage"]]
    _edit(edir, "17.0, sage]", "17.0, nobody]")
    g = _gate(edir, d, ep)
    assert not g.passed and not g.checks["held_by_actors"][0], g.failures()
