"""The motion checks of the picture gate, on small made-up probes: a camera at rest (screen px
are world units), a ground line at y 1500 and 100 px to the metre."""

from __future__ import annotations

from sutradhar.documents import KeyAction
from sutradhar.gates.common import FRAME
from sutradhar.gates.motion import foot_slides, jerk_problems, silhouette_problems

CAM = {"x": 540, "y": 960, "zoom": 1, "rot": 0, "metres": 4}
GROUND = {"a": [0, 1500], "b": [1080, 1500], "ppm": 100}


def frame(t, hand=(700, 1250), foot=(500, 1500), hand_b=None, box=(400, 1100, 700, 1500), size=1, air=False, face=1, who="hero"):
    joints = {
        f"{who}.head": [540, 1100],
        f"{who}.hip": [540, 1300],
        f"{who}.footF": list(foot),
        f"{who}.footB": [580, 1500],
        f"{who}.handF": list(hand),
        f"{who}.handB": list(hand_b or hand),
    }
    sub = {"id": who, "box": list(box), "face": face, "size": size, "air": air, "alpha": 1, "key": True}
    return f"{t:.4f}", {"t": t, "subjects": [sub], "joints": joints, "camera": dict(CAM), "ground": GROUND}


def probe_of(fn, n=30, t0=10.0):
    return dict(frame(t0 + i * FRAME, **fn(i)) for i in range(n))


def test_a_move_eased_in_and_out_is_smooth_and_one_started_dead_is_not():
    # body length 400 px: an eased reach of a body length in 0.6 s, and a hand that sets off
    # at five body lengths a second from a dead start
    def eased(i):
        u = min(1.0, max(0.0, (i - 5) / 18))
        return {"hand": (600 + 400 * (3 * u * u - 2 * u * u * u), 1250)}

    def dead(i):
        return {"hand": (600 + 400 * max(0, i - 5) / 6, 1250)}

    assert jerk_problems(probe_of(eased)) == []
    hit = jerk_problems(probe_of(dead))
    assert hit and hit[0].startswith("hero.handF")
    # a contact meant to stop dead, or a cut, excuses it
    assert jerk_problems(probe_of(dead), contacts=[("hero", 10 + 5 * FRAME)]) == []
    assert jerk_problems(probe_of(dead), cuts=[10 + 6 * FRAME]) == []


def test_a_look_on_twos_is_read_drawing_to_drawing():
    # held on twos: each drawing stands for two frames, which reads as a stop and start every
    # frame if judged on ones
    def twos(i):
        u = min(1.0, max(0.0, ((i // 2) * 2 - 4) / 20))
        return {"hand": (600 + 400 * (3 * u * u - 2 * u * u * u), 1250)}

    p = probe_of(twos, n=34)
    assert jerk_problems(p, step=1)
    assert jerk_problems(p, step=2) == []


def test_a_planted_foot_holds_its_place_and_one_that_skates_is_caught():
    still = probe_of(lambda i: {"foot": (500 + 0.05 * i, 1500)})
    skate = probe_of(lambda i: {"foot": (500 + 0.5 * i, 1500)})  # 15 cm over a second
    assert foot_slides(still) == []
    hit = foot_slides(skate)
    assert hit and hit[0].startswith("hero.footF")
    # a foot in the air, a figure lifted off the cloth, or a turn to face the other way is no stance
    assert foot_slides(probe_of(lambda i: {"foot": (500 + 0.5 * i, 1400)})) == []
    assert foot_slides(probe_of(lambda i: {"foot": (500 + 0.5 * i, 1500), "air": True})) == []
    turn = probe_of(lambda i: {"foot": (500 + 0.5 * i, 1500), "face": 1 if i % 8 < 4 else -1})
    assert foot_slides(turn) == []


def test_a_planted_foot_at_depth_is_judged_on_its_own_floor():
    # a figure 1.875 m back (drawn at 0.8): its floor is at y 700 + 800 * 0.8 = 1340, not the
    # ground line, and 0.8 px of screen there is 1 cm of floor. Its front foot drifts 0.8 px a
    # frame for a second: 23 px on screen, 29 cm on its own floor.
    def deep(i):
        key, d = frame(10.0 + i * FRAME, foot=(500 + 0.8 * i, 1340), box=(400, 940, 700, 1340))
        d["subjects"][0].update(ds=0.8, lane=1.875)
        d["joints"]["hero.footB"] = [580, 1340]
        d["ground"] = dict(GROUND, hz=700)
        return key, d

    hit = foot_slides(dict(deep(i) for i in range(30)))
    assert hit and hit[0].startswith("hero.footF") and "29 cm" in hit[0]
    # the same drift on the ground line with no depth is 23 cm, as before
    flat = foot_slides(probe_of(lambda i: {"foot": (500 + 0.8 * i, 1500)}))
    assert flat and "23 cm" in flat[0]


def test_a_key_pose_must_read_as_a_shape_at_phone_size():
    act = [KeyAction(name="reach", t0=10.0, t1=10.5)]
    # arms held flat against the body: the shape says nothing
    flat = probe_of(lambda i: {"hand": (545, 1250), "box": (300, 800, 800, 1500)}, n=16)
    clear = probe_of(lambda i: {"hand": (700, 1180), "box": (300, 800, 800, 1500)}, n=16)
    tiny = probe_of(lambda i: {"hand": (700, 1180), "box": (500, 1400, 560, 1500)}, n=16)
    assert any("silhouette" in x for x in silhouette_problems(flat, act))
    assert silhouette_problems(clear, act) == []
    assert any("too small" in x for x in silhouette_problems(tiny, act))
    # a figure the story shrinks on purpose is left out
    shrunk = probe_of(lambda i: {"hand": (545, 1250), "box": (500, 1400, 560, 1500), "size": 0.2}, n=16)
    assert silhouette_problems(shrunk, act) == []


def test_a_key_action_names_who_plays_it_and_others_may_be_small_around_them():
    p = {}
    for i in range(16):
        t = 10 + i * FRAME
        k, a = frame(t, hand=(700, 1180), box=(100, 300, 900, 1700), who="giant")
        _, b = frame(t, hand=(545, 1250), box=(500, 1400, 560, 1500), who="hero")
        a["subjects"] += b["subjects"]
        a["joints"].update(b["joints"])
        p[k] = a
    # left unnamed, the biggest figure carries the action, so the small one may be small
    assert silhouette_problems(p, [KeyAction(name="loom", t0=10, t1=10.5)]) == []
    named = silhouette_problems(p, [KeyAction(name="loom", t0=10, t1=10.5, who=["hero"])])
    assert any(x.startswith("hero") for x in named)
    assert len(named) == 2
