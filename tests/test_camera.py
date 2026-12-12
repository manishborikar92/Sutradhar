"""The continuous camera, the joins it carries in the world, and sound placed in space.

Made-up shot lists, camera tracks and stage snapshots test the rules without a browser; a few
tests build a small stage on the sample film and ask the real engine. Nothing here names a story.
"""

from __future__ import annotations

import math
import shutil

import pytest
import yaml

from sutradhar.documents import ShotList
from sutradhar.gates.engine_data import base_transitions, whip_max
from sutradhar.gates.picture import camera_problems, lapse_problems, whip_problems
from sutradhar.gates.preproduction import gate_shots
from sutradhar.quality.joins import cover_problems, cover_times
from sutradhar.quality.placing import place_events, to_place
from sutradhar.quality.space import COVER_SHARE, PAN_WIDTH, Snapshot
from tests.test_space import actor, piece


def shots(*joins, lengths=None):
    """Takes of 6 s (or `lengths`) joined by `joins`: (transition, cut_reason, cover_by)."""
    lengths = lengths or [6.0] * (len(joins) + 1)
    out, t = [], 0.0
    for i, d in enumerate(lengths):
        s = {"id": f"t{i}", "start": t, "end": t + d, "framing": ["ws", "ms", "cu"][i % 3], "why": "what this take shows"}
        if i:
            tr, reason, cover = joins[i - 1]
            s.update(transition=tr, cut_reason=reason, cover_by=cover)
        out.append(s)
        t += d
    return ShotList.model_validate({"shots": out}), t


def failed(g):
    return {k for k, (ok, _) in g.checks.items() if not ok}


# ---- the shot list -------------------------------------------------------------------------


def test_every_look_has_the_world_joins():
    assert {"through", "cover", "lapse"} <= set(base_transitions())


def test_through_joins_are_not_cuts_and_need_no_reason():
    sl, d = shots(*[("through", "", "")] * 6, lengths=[2.0] * 7)
    bad = failed(gate_shots(sl, d))
    assert not bad & {"cut_budget", "every_cut_has_reason", "take_lengths", "transitions_known"}


def test_short_takes_count_by_the_camera_path_they_share():
    sl, d = shots(("cut", "the scene moves to another place", ""), lengths=[6.0, 2.0])
    assert "take_lengths" in failed(gate_shots(sl, d))
    sl, d = shots(("through", "", ""), ("cut", "the scene moves to another place", ""), lengths=[2.0, 2.0, 6.0])
    assert "take_lengths" not in failed(gate_shots(sl, d)), "two through-joined takes make one 4 s run"


def test_breaks_still_need_reasons_and_cover_names_its_cover():
    sl, d = shots(("dissolve", "", ""), ("cover", "the camera passes into another room", ""))
    bad = failed(gate_shots(sl, d))
    assert {"every_cut_has_reason", "covers_name_their_cover"} <= bad
    sl, d = shots(("cover", "the camera passes into another room", "door"))
    assert not failed(gate_shots(sl, d)) & {"covers_name_their_cover", "cut_budget"}


def test_hidden_jumps_do_not_spend_the_cut_budget():
    sl, d = shots(*[("cover", "the camera passes into another place", "wall")] * 5, lengths=[4.0] * 6)
    assert "cut_budget" not in failed(gate_shots(sl, d))
    sl, d = shots(*[("cut", "the camera moves to another place", "")] * 5, lengths=[4.0] * 6)
    assert "cut_budget" in failed(gate_shots(sl, d))


# ---- the camera track ----------------------------------------------------------------------


def track(xs, whip=()):
    return [{"t": i / 30, "x": x, "y": 0.0, "zoom": 1.0, "rot": 0.0, **({"whip": 1} if i in whip else {})} for i, x in enumerate(xs)]


def test_a_whip_may_outrun_the_camera_limits_for_a_moment():
    xs = [0.0] * 10 + [i * 300.0 for i in range(1, 11)] + [3000.0] * 10
    assert camera_problems(track(xs), cuts=[]), "a fast slide is a problem"
    assert not camera_problems(track(xs, whip=range(10, 20)), cuts=[]), "the same slide marked as a whip is not"


def test_a_whip_that_runs_long_is_a_problem():
    n = int(whip_max() * 30) + 6
    assert whip_problems(track([0.0] * (n + 4), whip=range(2, 2 + n)))
    assert not whip_problems(track([0.0] * 20, whip=range(2, 8)))


def test_a_lapse_holds_the_frame():
    held = track([0.0] * 30 + [1.0] * 30)
    moved = track([0.0] * 30 + [400.0] * 30)
    assert not lapse_problems(held, [1.0])
    assert lapse_problems(moved, [1.0])


# ---- joins hidden in the world ------------------------------------------------------------


def frame(t, **things):
    return {"t": t, "things": things, "light": {"dim": 0.1}, "hearing": 25}


def test_a_cover_must_fill_the_frame_just_before_the_jump():
    sl, _ = shots(("cover", "the camera passes behind a pillar into the next room", "pillar"))
    t = cover_times(sl.shots)[0]
    assert t == pytest.approx(6.0 - 1 / 30, abs=1e-3)
    full = piece(0, back=-4, solid_box=(-200, -100, 1300, 2100))
    part = piece(0, back=-4, solid_box=(0, 0, 540, 1920))
    assert not cover_problems(sl.shots, [frame(t, pillar=full)])
    bad = cover_problems(sl.shots, [frame(t, pillar=part)])
    assert bad and "fills" in bad[0]
    assert "not on the stage" in cover_problems(sl.shots, [frame(t, wall=full)])[0]
    assert not cover_problems(sl.shots, [frame(t, column=full)], binds={"pillar": "column"})
    assert Snapshot(frame(t, pillar=part)).frame_share(part) < COVER_SHARE


# ---- sound in space ------------------------------------------------------------------------


def snap(**things):
    return Snapshot(frame(0.0, **things))


def test_a_sound_pans_to_where_its_source_is():
    centre = snap(a=actor(0, box=(490, 900, 590, 1500)))
    right = snap(a=actor(0, box=(980, 900, 1080, 1500)))
    assert centre.sound_from(centre.thing("a"))[1] == pytest.approx(0, abs=0.01)
    assert right.sound_from(right.thing("a"))[1] == pytest.approx(PAN_WIDTH * 0.907, abs=0.01)


def test_nearer_is_louder_and_off_frame_fades():
    big, small = actor(0, box=(400, 300, 680, 1500)), actor(0, back=8, box=(520, 900, 560, 1000))
    s = snap(big=big, small=small)
    assert s.sound_from(big)[0] > s.sound_from(small)[0]
    gone = actor(0, box=(2200, 900, 2300, 1500))
    s2 = snap(gone=gone, seen=actor(0, box=(400, 900, 500, 1500)))
    assert s2.sound_from(gone)[0] < s2.sound_from(s2.thing("seen"))[0]
    assert s2.sound_from(gone)[1] == pytest.approx(PAN_WIDTH)


def test_a_wall_in_frame_muffles_what_is_behind_it():
    behind = actor(0, back=3, box=(500, 900, 600, 1500))
    wall = piece(0, back=1, solid_box=(0, 0, 1080, 1920))
    open_ = snap(src=behind)
    walled = snap(src=behind, wall=wall)
    assert walled.sound_from(behind)[0] < open_.sound_from(behind)[0]


def test_placing_events_uses_at_then_who_and_keeps_a_set_pan():
    events = [
        {"t": 1.0, "type": "step", "who": "a", "gain": 1.0, "pan": 0.0},
        {"t": 1.0, "type": "knock", "at": "door", "gain": 0.5, "pan": 0.0},
        {"t": 2.0, "type": "bell", "gain": 1.0, "pan": -0.5, "at": "a"},
        {"t": 3.0, "type": "wind", "gain": 1.0, "pan": 0.0},
    ]
    assert to_place(events, space=False) == [1.0, 2.0]
    assert to_place(events, space=True) == [1.0, 2.0]
    frames = [frame(1.0, a=actor(0, box=(900, 900, 1000, 1500)), door=piece(0, box=(0, 600, 200, 1600))), frame(2.0, a=actor(0, box=(100, 900, 200, 1500)))]
    placed, report = place_events(events, True, frames)
    assert placed[0]["pan"] > 0.5 and placed[1]["pan"] < -0.5
    assert placed[2]["pan"] == -0.5, "an event that sets its own pan keeps it"
    assert placed[3] == events[3]
    assert all(r["placed"] for r in report) and len(report) == 3
    unplaced, _ = place_events(events, False, frames)
    assert unplaced[0] == events[0], "without space: true, who alone is no source"


# ---- on a real stage -----------------------------------------------------------------------

JOIN_STAGE = """
look: toon
light: {keys: [[0, 0.1, 0.4], [end, 0.1, 0.4]]}
cast:
  watcher: {archetype: guard}
  walker: {archetype: villager}
set:
  - {kind: house, id: hut, x: 6, w: 4}
  - {kind: house, id: veil, x: -3, w: 6, back: -5}
actors:
  watcher: {x: -4, face: right}
  walker: {x: 5, face: left}
camera:
  takes:
    arrive:
      - {t: 0, on: [-6, 1.5], metres: 8}
      - {t: 8, on: [-3, 1.6], metres: 6}
      - {t: 11, on: [-3, 2.0], metres: 1.5}
    blessing:
      - {t: 11, on: [5, 1.5], metres: 5}
      - {t: 15, on: [5, 1.5], metres: 5, hold: true}
      - {t: 15.4, on: [-4, 1.5], metres: 5, whip: true}
      - {t: 24, on: [0, 1.5], metres: 9}
"""


def stage_root(tmp_path, transition, cover_by=""):
    from sutradhar.render import chrome_path
    from tests.conftest import SAMPLE, sample_root

    if shutil.which("node") is None:
        pytest.skip("node not installed")
    root = sample_root(tmp_path)
    try:
        chrome_path(root)
    except Exception:
        pytest.skip("no headless Chrome")
    ep = root / "episodes" / SAMPLE
    (ep / "06_blocking.yaml").write_text(JOIN_STAGE, encoding="utf-8")
    sl = yaml.safe_load((ep / "04_shots.yaml").read_text(encoding="utf-8"))
    sl["shots"][1].update(transition=transition, cover_by=cover_by)
    (ep / "04_shots.yaml").write_text(yaml.safe_dump(sl, sort_keys=False), encoding="utf-8")
    return root


def camera_track(root):
    from sutradhar.composition import mount
    from sutradhar.episode import load_episode
    from sutradhar.render import probe
    from tests.conftest import SAMPLE

    return probe(root, mount(root, load_episode(root, SAMPLE), audio=False), times=[0.0])["cameraTrack"]


def biggest_step_near(tr, t0, t1):
    return max(math.hypot(b["x"] - a["x"], b["y"] - a["y"]) * b["zoom"] for a, b in zip(tr, tr[1:], strict=False) if t0 <= b["t"] <= t1)


def test_a_through_join_keeps_one_camera_path(tmp_path):
    cut = camera_track(stage_root(tmp_path / "cut", "cut"))
    through = camera_track(stage_root(tmp_path / "through", "through"))
    assert biggest_step_near(cut, 10.9, 11.1) > 500, "a cut jumps the camera"
    assert biggest_step_near(through, 10.9, 11.1) < 60, "a through join does not"


def test_a_whip_key_marks_the_frames_of_its_pan(tmp_path):
    tr = camera_track(stage_root(tmp_path, "cut"))
    whips = [f["t"] for f in tr if f.get("whip")]
    assert whips and min(whips) > 15.0 and max(whips) <= 15.4 + 1e-6
    assert not whip_problems(tr)
    assert not camera_problems(tr, cuts=[11.0]), "the whip is let through, the rest stays smooth"


def test_a_cover_join_is_measured_on_the_stage(tmp_path):
    from sutradhar.episode import load_episode
    from sutradhar.pipeline import joins_gate
    from tests.conftest import SAMPLE

    ok = stage_root(tmp_path / "ok", "cover", cover_by="veil")
    g = joins_gate(ok, load_episode(ok, SAMPLE))
    assert g is not None and g.passed, g.as_dict()
    bad = stage_root(tmp_path / "bad", "cover", cover_by="hut")
    g = joins_gate(bad, load_episode(bad, SAMPLE))
    assert not g.passed


def test_sounds_are_placed_from_the_stage(tmp_path):
    from sutradhar.documents import load_doc
    from sutradhar.episode import load_episode
    from sutradhar.pipeline import place_sounds
    from sutradhar.render import chrome_path
    from tests.conftest import SAMPLE, sample_root

    if shutil.which("node") is None:
        pytest.skip("node not installed")
    root = sample_root(tmp_path)
    try:
        chrome_path(root)
    except Exception:
        pytest.skip("no headless Chrome")
    ep = root / "episodes" / SAMPLE
    tl = yaml.safe_load((ep / "05_timeline.yaml").read_text(encoding="utf-8"))
    tl["space"] = True
    (ep / "05_timeline.yaml").write_text(yaml.safe_dump(tl, sort_keys=False, allow_unicode=True), encoding="utf-8")
    adir = tmp_path / "audio"
    events = place_sounds(root, load_episode(root, SAMPLE), load_doc(ep, "timeline"), adir)
    steps = [e for e in events if e["type"] == "step" and e.get("who")]
    assert steps and all(-PAN_WIDTH - 1e-6 <= e["pan"] <= PAN_WIDTH + 1e-6 for e in steps)
    assert len({round(e["gain"], 3) for e in steps}) > 1, "the walkers' steps change as they cross the frame"
    assert (adir / "placement.json").exists()


def test_a_lapse_dissolves_from_the_moment_before_it_while_a_dissolve_plays_on():
    import json
    import subprocess

    from sutradhar.paths import ROOT

    if shutil.which("node") is None:
        pytest.skip("node not installed")
    film = (ROOT / "engine" / "film.js").as_uri()
    stub = "globalThis.document = { createElement: () => ({ getContext: () => ({}) }) };"
    pair = "[F.outgoingTime({ kind: 'lapse' }, 10, 10.6), F.outgoingTime({ kind: 'dissolve' }, 10, 10.6)]"
    code = f"{stub} import('{film}').then(F => console.log(JSON.stringify({pair})))"
    out = subprocess.run(["node", "--input-type=module", "-e", code], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0, out.stderr[-600:]
    held, played = json.loads(out.stdout.strip().splitlines()[-1])
    assert held < 10 and held > 9.99  # the lapse's outgoing picture is the world just before the join
    assert played == 10.6  # a dissolve's outgoing take plays on
