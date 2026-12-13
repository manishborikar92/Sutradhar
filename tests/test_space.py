"""The scene query layer: predicates answered by geometry on stage snapshots.

The snapshots are made up here, in the shape engine/kit/stage.js reports, so the geometry is
tested without a browser. They name no story: a watcher, a target, a wall.
"""

from __future__ import annotations

import shutil

import pytest

from sutradhar.quality.checks import NotMeasured, calls, parse
from sutradhar.quality.space import ProbeFacts


def actor(x, back=0.0, face=1, h=1.7, on=True, eyes=True, box=(400, 900, 600, 1400), v=0.0):
    where = dict(x=x, back=back, lift=0.0, w=0.5, d=0.4, h=h, face=face, eye=h * 0.92)
    return dict(kind="actor", on=on, eyes_open=eyes, v=v, solid=False, box=list(box), solid_box=None, state={}, **where)


def piece(x, back=0.0, w=1.0, h=2.0, d=0.3, solid=True, box=(0, 0, 0, 0), solid_box=None, state=None):
    sb = list(solid_box) if solid_box else None
    return dict(kind="piece", on=True, x=x, back=back, lift=0.0, w=w, d=d, h=h, face=1, solid=solid, box=list(box), solid_box=sb, state=state or {})


def facts(things, light=0.1, binds=None, groups=None, cut=False):
    frame = {"things": things, "light": {"dim": light}, "hearing": 25}
    return ProbeFacts([{**frame, "t": 0.0, "cut": cut}, {**frame, "t": 1 / 30}], binds, groups)


def ask(f, text, t=0.0):
    return f.value(calls(parse(text))[0], t)


def test_sees_in_front_not_behind():
    f = facts({"a": actor(0, face=1), "b": actor(3), "c": actor(-3)})
    assert ask(f, "sees(a, b)") and not ask(f, "sees(a, c)")


def test_wall_blocks_sight_and_low_wall_does_not():
    f = facts({"a": actor(0), "b": actor(4), "wall": piece(2, h=2.5)})
    assert not ask(f, "sees(a, b)") and not ask(f, "line_of_sight(a, b)")
    f = facts({"a": actor(0), "b": actor(4), "wall": piece(2, h=0.6)})
    assert ask(f, "sees(a, b)")


def test_wall_off_to_one_side_in_depth_does_not_block():
    f = facts({"a": actor(0), "b": actor(4), "wall": piece(2, back=3.0, h=2.5)})
    assert ask(f, "sees(a, b)")


def test_closed_eyes_and_dark_hide():
    assert not ask(facts({"a": actor(0, eyes=False), "b": actor(3)}), "sees(a, b)")
    assert not ask(facts({"a": actor(0), "b": actor(3)}, light=0.9), "sees(a, b)")


def test_camera_hides_what_a_nearer_solid_covers():
    things = {"a": actor(0, back=2.0, box=(450, 1000, 550, 1300)), "bush": piece(0, back=0.5, box=(380, 950, 620, 1350), solid_box=(380, 950, 620, 1350))}
    f = facts(things)
    assert ask(f, "in_frame(a)") and not ask(f, "visible(a)")
    things["bush"]["back"] = 3.0  # behind the actor now: it hides nothing
    assert ask(facts(things), "visible(a)")


def test_size_and_screen_position():
    f = facts({"a": actor(0, box=(0, 960, 540, 1920))})
    assert ask(f, "size(a)") == pytest.approx(0.5)
    assert ask(f, "screen_x(a)") == pytest.approx(0.25)


def test_hearing_falls_off_behind_walls():
    assert ask(facts({"a": actor(0), "b": actor(20)}), "hears(a, b)")
    assert not ask(facts({"a": actor(0), "b": actor(20), "w": piece(10), "w2": piece(15)}), "hears(a, b)")


def test_groups_binds_and_audience():
    f = facts({"t1": actor(0, face=-1), "t2": actor(0.5, face=1), "b": actor(3)}, binds={"hero": "b"}, groups={"pair": ["t1", "t2"]})
    assert ask(f, "sees(pair, hero)")
    assert ask(f, "sees(audience, hero)")


def test_unbound_name_is_not_measured():
    with pytest.raises(NotMeasured):
        ask(facts({"a": actor(0)}), "visible(ghost)")


def test_state_and_moving_and_cut():
    f = facts({"lamp": piece(0, solid=False, state={"lit": 1}), "a": actor(0, v=1.2)}, cut=True)
    assert ask(f, "state(lamp, 'lit')") == 1
    assert ask(f, "moving(a)")
    assert ask(f, "cut()")


# ---- on a real stage ---------------------------------------------------------------------

STAGE = """
look: toon
light: {keys: [[0, 0.1, 0.4], [end, 0.1, 0.4]]}
cast:
  watcher: {archetype: guard}
  hider: {archetype: thief}
  walker: {archetype: villager}
set:
  - {kind: house, id: hut, x: 0, w: 4}
  - {kind: bush, id: shrub, x: -2.5, back: [[0, 0], [10, 4]]}
binds: {lookout: watcher}
groups: {pair: [watcher, walker]}
actors:
  watcher: {x: -4, face: right}
  hider: {x: 3, face: left}
  walker:
    x: -6
    face: right
    state: {carrying: [[0, nothing], [3, pot]]}
    walks:
      - {to: -6, back: 6, steps: [1, 1.5, 2, 2.5, 3, 3.5]}
camera:
  takes:
    arrive: [{t: 0, on: [0, 1.5], metres: 24}]
    blessing: [{t: 11, on: [0, 1.5], metres: 24}]
"""


@pytest.mark.skipif(shutil.which("node") is None, reason="node not installed")
def test_stage_reports_depth_and_sight(tmp_path):
    from sutradhar.quality.probe import scene_facts
    from sutradhar.render import chrome_path
    from tests.conftest import SAMPLE, sample_root

    root = sample_root(tmp_path)
    try:
        chrome_path(root)
    except Exception:
        pytest.skip("no headless Chrome")
    (root / "episodes" / SAMPLE / "06_blocking.yaml").write_text(STAGE, encoding="utf-8")
    f = scene_facts(root, SAMPLE, step=0.5)
    assert not ask(f, "sees(lookout, hider)", 1.0), "the house stands between them"
    assert ask(f, "sees(watcher, walker)", 0.0) is False, "the walker stands behind the watcher's back"
    s = f.at(5.0)
    assert s.things["walker"]["back"] == pytest.approx(6, abs=0.01)
    near, far = f.at(0.0).things["walker"]["box"], s.things["walker"]["box"]
    assert (far[3] - far[1]) < (near[3] - near[1]), "further back is smaller on screen"
    assert s.things["shrub"]["back"] > 0 and "back" not in s.things["shrub"]["state"]
    assert ask(f, "visible(pair)", 0.0)
    assert ask(f, "state(walker, 'carrying')", 1.0) == "nothing" and ask(f, "state(walker, 'carrying')", 4.0) == "pot"


CROUCH = """
look: toon
light: {keys: [[0, 0.1, 0.4], [end, 0.1, 0.4]]}
cast:
  watcher: {archetype: guard}
  hider: {archetype: thief}
set:
  - {kind: bush, id: shrub, x: -1.2, w: 1.6, back: 1}
actors:
  watcher: {x: 3, face: left, back: 1}
  hider:
    x: -2.4
    face: right
    back: 1
    acts:
      - {t: 0, pose: kneel, dur: 0.2}
      - {t: 3, pose: stand, dur: 0.2}
camera:
  takes:
    arrive: [{t: 0, on: [0, 1.5], metres: 12}]
    blessing: [{t: 11, on: [0, 1.5], metres: 12}]
"""


@pytest.mark.skipif(shutil.which("node") is None, reason="node not installed")
def test_a_body_crouched_behind_a_bush_is_hidden_and_stands_up_into_view(tmp_path):
    from sutradhar.quality.probe import scene_facts
    from sutradhar.render import chrome_path
    from tests.conftest import SAMPLE, sample_root

    root = sample_root(tmp_path)
    try:
        chrome_path(root)
    except Exception:
        pytest.skip("no headless Chrome")
    (root / "episodes" / SAMPLE / "06_blocking.yaml").write_text(CROUCH, encoding="utf-8")
    f = scene_facts(root, SAMPLE, step=0.5)
    low, tall = f.at(1.0).things["hider"], f.at(4.0).things["hider"]
    assert low["h"] < tall["h"] - 0.25, "a kneeling body is reported lower than a standing one"
    assert not ask(f, "sees(watcher, hider)", 1.0), "the bush hides the kneeling thief"
    assert ask(f, "sees(watcher, hider)", 4.0), "standing, his head shows over the bush"


CARRY = """
look: toon
light: {keys: [[0, 0.1, 0.4], [end, 0.1, 0.4]]}
cast:
  front: {archetype: guard}
  rear: {archetype: thief}
set:
  - {kind: chest, id: box, x: -3, back: 1, carried: [[1, 9, [front, rear]]]}
actors:
  front:
    x: -2.4
    face: right
    back: 1
    walks: [{to: 2.6, steps: [2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6]}]
    acts: [{t: 0.5, pose: carry, dur: 0.3}, {t: 9.2, pose: stand, dur: 0.3}]
  rear:
    x: -3.6
    face: right
    back: 1
    walks: [{to: 1.4, steps: [2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6]}]
    acts: [{t: 0.5, pose: carry, dur: 0.3}, {t: 9.2, pose: stand, dur: 0.3}]
camera:
  takes:
    arrive: [{t: 0, on: [0, 1.5], metres: 14}]
    blessing: [{t: 11, on: [0, 1.5], metres: 14}]
"""


@pytest.mark.skipif(shutil.which("node") is None, reason="node not installed")
def test_a_carried_piece_stays_between_its_carriers_and_rests_where_it_is_put_down(tmp_path):
    from sutradhar.quality.probe import scene_facts
    from sutradhar.render import chrome_path
    from tests.conftest import SAMPLE, sample_root

    root = sample_root(tmp_path)
    try:
        chrome_path(root)
    except Exception:
        pytest.skip("no headless Chrome")
    (root / "episodes" / SAMPLE / "06_blocking.yaml").write_text(CARRY, encoding="utf-8")
    f = scene_facts(root, SAMPLE, step=0.5)
    for t in (2.0, 3.0, 4.0, 5.0, 7.0):
        s = f.at(t).things
        hands = [h[0] for who in ("front", "rear") for h in s[who]["hands"]]
        assert s["box"]["x"] == pytest.approx(sum(hands) / len(hands), abs=0.08), f"the chest is in its carriers' hands at {t} s"
        assert s["box"]["in_hands"] == ["front", "rear"] or sorted(s["box"]["in_hands"]) == ["front", "rear"]
        # held where the hands are (about chest high in the carry pose), not on the ground where the set left it
        assert 0.7 < s["box"]["lift"] < 1.3, f"the chest is at its carriers' hands at {t} s, not at {s['box']['lift']} m"
    assert f.at(10.0).things["box"]["x"] == pytest.approx(-3, abs=0.05), "once put down it is where the set puts it"
    assert f.at(10.0).things["box"]["lift"] == pytest.approx(0, abs=0.02), "and rests on the ground again"
