"""The looks: every kit keeps the stage contract, and the pieces each film leans on (motion held
on twos and threes, the seated pose, the gates' reading of a look) stay true."""

from __future__ import annotations

import json
import shutil
import subprocess

import numpy as np
import pytest

from sutradhar.audio.score import Score
from sutradhar.gates import engine_data as E
from sutradhar.gates.picture import CONTACT_TYPES
from sutradhar.paths import ROOT

ENGINE = ROOT / "engine"
CONTRACT = [
    "look",
    "FONTS",
    "TRANSITIONS",
    "MOTION",
    "SET",
    "castOf",
    "upmOf",
    "surface",
    "layer",
    "backdrop",
    "ground",
    "drawFigure",
    "enter",
    "caption",
    "plate",
]
STUB = (  # just enough of a page for a look to load outside a browser
    "const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {}, data: new Uint8ClampedArray(16) })),"
    " set: (o, k, v) => ((o[k] = v), true) });"
    "const el = () => ({ getContext: () => ctx, width: 1080, height: 1920, style: {} });"
    "globalThis.document = { createElement: el, getElementById: el, fonts: null };"
)


def node(code: str):
    if shutil.which("node") is None:
        pytest.skip("node not installed")
    out = subprocess.run(["node", "--input-type=module", "-e", STUB + code], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0, out.stderr[-800:]
    return json.loads(out.stdout.strip().splitlines()[-1])


def test_every_look_keeps_the_stage_contract():
    looks = (ENGINE / "looks" / "index.js").as_uri()
    got = node(f"import('{looks}').then(m => console.log(JSON.stringify(Object.fromEntries(Object.entries(m.LOOKS).map(([k, v]) => [k, Object.keys(v)])))))")
    assert set(got) == E.look_names() == {"tholu", "ink", "paper", "scroll"}
    for name, keys in got.items():
        missing = [k for k in CONTRACT if k not in keys]
        assert not missing, f"{name} lacks {missing}"


def test_motion_is_held_on_the_look_s_step():
    stage = (ENGINE / "kit" / "stage.js").as_uri()
    held = node(
        f"import('{stage}').then(m => console.log(JSON.stringify([0, 1/30, 2/30, 3/30, 4/30].map(t => m.heldTime(t, 3)).concat([m.heldTime(0.05, 1)]))))"
    )
    assert held[:5] == pytest.approx([0, 0, 0, 0.1, 0.1])
    assert held[5] == 0.05  # on ones nothing is held
    assert E.motion_step("scroll") == 3 and E.motion_step("ink") == 2 and E.motion_step("tholu") == 1 and E.motion_step(None) == 1


def test_keyed_values_ease_between_keys_and_hold_at_the_ends():
    world = (ENGINE / "world.js").as_uri()
    v = node(
        f"import('{world}').then(m => {{ const k = [[1, 0], [2, 1]]; console.log(JSON.stringify("
        "[m.keyed(k, 0, 9), m.keyed(k, 1.5, 9), m.keyed(k, 3, 9), m.keyed(0.4, 7, 9), m.keyed(undefined, 7, 9)])); })"
    )
    assert v[0] == 0 and 0 < v[1] < 1 and v[2] == 1 and v[3] == 0.4 and v[4] == 9


def test_a_seated_figure_sits_lower_than_it_stands_and_the_gates_know_the_pose():
    assert "sit" in E.pose_names()
    puppet = (ENGINE / "puppet.js").as_uri()
    sit = node(f"import('{puppet}').then(m => console.log(JSON.stringify(m.POSES.sit)))")
    assert 0 < sit["y"] < 300 and sit["footF"][1] == 0


def test_each_look_s_cast_and_set_are_read_by_the_gates():
    assert {"king", "deity", "fire"} <= E.archetypes("scroll")
    assert {"monkey-child", "deity"} <= E.archetypes("paper")  # quoted names with a hyphen too
    assert {"pavilion", "throne", "balance", "tree", "divider"} <= E.set_kinds("scroll")
    assert {"unroll", "panel"} <= set(E.transitions("scroll"))


def test_a_thunderbolt_striking_is_a_contact_not_a_pop():
    assert {"chop", "stamp", "impact", "clack", "vajra"} <= set(CONTACT_TYPES)


def test_a_hush_shorter_than_the_effects_fade_still_ends_in_quiet(tmp_path):
    """A 0.3 s hush is shorter than the effects' fade-out: the fade must fit inside the hush
    rather than run past its end into the music coming back."""
    from sutradhar import gates as G

    s = Score(6.0, 7)
    s.drone(0, 6)
    s.hit(2.9)
    s.silence(3.0, 3.3)
    out = tmp_path / "mix.wav"
    s.render(out, tmp_path / "stems")
    import wave

    with wave.open(str(out)) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(float).reshape(-1, 2) / 32767
    assert not G.abrupt_cuts(x, 48000)
    assert np.abs(x[int(3.0 * 48000) : int(3.3 * 48000)]).max() < np.abs(x[int(2.0 * 48000) : int(2.9 * 48000)]).max()


def test_the_scroll_paints_the_epics_creatures_and_their_world():
    """A vanara, a naga mother and a rakshasi in the cast; mountains that rise from a painted sea
    and a fort on the far shore in the set; and real sizes for beings who change their size."""
    assert {"vanara", "naga", "rakshasi"} <= E.archetypes("scroll")
    assert {"mountain", "fort"} <= E.set_kinds("scroll")
    kinds = E.world_kinds()
    assert kinds["shapeshifter"][0] <= 0.05 and kinds["shapeshifter"][1] >= 100
    assert kinds["rakshasa"][0] >= 1.7


def test_a_figure_grown_or_shrunk_is_drawn_and_measured_at_that_size():
    figure = (ENGINE / "figure.js").as_uri()
    v = node(
        f"import('{figure}').then(m => {{ const spec = {{ bones: {{}}, height: 1.7 }};"
        " console.log(JSON.stringify([m.scaleOf(spec, {}), m.scaleOf(spec, { size: 2 }), m.scaleOf(spec, { size: 0.1 }),"
        " m.scaleOf(spec, { sheetScale: 3, size: 2 })])); })"
    )
    assert v[1] == pytest.approx(2 * v[0]) and v[2] == pytest.approx(0.1 * v[0])
    assert v[3] == 3  # a model sheet draws everyone at its own scale


def test_a_vast_mouth_is_part_of_every_pose():
    puppet = (ENGINE / "puppet.js").as_uri()
    stand = node(f"import('{puppet}').then(m => console.log(JSON.stringify(m.STAND)))")
    assert stand["maw"] == 0


def test_a_still_body_breathes_and_a_lifeless_one_does_not():
    puppet = (ENGINE / "puppet.js").as_uri()
    v = node(f"import('{puppet}').then(m => console.log(JSON.stringify([0, 1, 2, 3].map(t => m.life(t, 2, 1)).concat([m.life(1.3, 2, 0)]))))")
    ys = [x["y"] for x in v[:4]]
    assert max(ys) - min(ys) > 1.5 and all(0 <= y <= 5.01 for y in ys)  # the knees only ever give, never lift the feet
    assert v[4] == {"y": 0, "lean": 0, "head": 0, "hand": 0}


def test_a_flying_body_bobs_kicks_and_trails_speed_lines_that_hold_per_drawing():
    tracks = (ENGINE / "kit" / "tracks.js").as_uri()
    v = node(
        f"import('{tracks}').then(m => console.log(JSON.stringify(["
        "[0, 0.15, 0.3].map(t => m.flyCycle(t)),"
        "m.flyCycle(0.2, { speed: 0 }),"
        "m.addCycle({ y: 1, footF: [1, 2] }, { y: 2, footF: [3, 4] }),"
        "m.speedOf(t => [t * 15, 0], 1)"
        "])))"
    )
    kicks = [c["footF"][0] for c in v[0]]
    assert max(kicks) - min(kicks) > 20
    assert all(abs(x) < 1e-9 for x in (v[1]["y"], v[1]["footF"][0], v[1]["handF"][0]))
    assert v[2] == {"y": 3, "footF": [4, 6]}
    assert v[3] == pytest.approx(0.5)


def test_a_camera_following_a_fast_flyer_keeps_it_where_the_keys_frame_it():
    camera = (ENGINE / "camera.js").as_uri()
    v = node(
        f"import('{camera}').then(m => {{ const fly = t => [12 * t, 3]; "
        "const keys = [{ t: 0, on: fly, metres: 7 }, { t: 2, on: fly, metres: 7 }, { t: 4, on: fly, metres: 11 }];"
        "console.log(JSON.stringify([0.5, 1, 1.7, 3].map(t => [m.pathCamera(keys, t, { breathe: 0 }).x, 12 * t]))); })"
    )
    # the subject crosses 12 m a second; the camera stays on it instead of trailing behind
    assert all(abs(cam - subject) < 1e-6 for cam, subject in v)


def test_a_flier_lies_along_its_way_and_stands_up_to_hover():
    tracks = (ENGINE / "kit" / "tracks.js").as_uri()
    v = node(
        f"import('{tracks}').then(m => {{ const pose = {{ rot: 0, turn: 1, lean: 0.2 }};"
        " const level = t => [4 * t, 3], climb = t => [-4 * t, 3 + 4 * t], still = t => [0, 3];"
        " const brake = t => [Math.min(t, 1) * 4 + Math.max(0, t - 1) * 4 - 2 * Math.max(0, t - 1) ** 2, 3];"
        " console.log(JSON.stringify([m.flight(pose, level, 1), m.flight(pose, climb, 1), m.flight(pose, still, 1),"
        " m.flight(pose, level, 1, { cruise: 6 })].map(p => [p.rot, p.turn, p.flying, p.pivot])"
        ".concat([[m.flight(pose, brake, 1.6).rot]]))); })"
    )
    (lr, lt, lk, lp), (cr, ct, ck, _), (sr, _, sk, sp), (wr, _, wk, _), (br,) = v
    assert lk == 1 and lt == 1 and lr == pytest.approx(np.pi / 2, abs=1e-6) and lp < -300, "level flight: lying along the way, turned about the chest"
    assert ct == -1 and ck == 1 and 0 < -cr < np.pi / 2, "a climb to the left: facing left, head tipped up the way"
    assert sk == 0 and sr == 0 and sp == 0, "a hover keeps the pose the blocking gave"
    assert 0 < wk < 1 and 0 < wr < np.pi / 2, "slower than its cruise, a flier is only part way along its way"
    assert br < lr - 0.2, "braking, it swings its body upright"


def test_what_hangs_off_a_body_follows_it_late_and_settles():
    follow = (ENGINE / "kit" / "follow.js").as_uri()
    v = node(
        f"import('{follow}').then(m => {{"
        " const still = t => [100, 200], cruise = t => [300 * t, 0];"
        " const stop = t => [300 * Math.min(t, 1), 0];"  # runs right, stops dead at t = 1
        " const len = (p) => Math.hypot(p[0] - 0, p[1] - 0);"
        " const chain = [[0, 0], [0, 50], [0, 100], [0, 150]];"
        " const bent = m.bendChain(chain, [80, 0], 1);"
        " console.log(JSON.stringify({ still: m.lag(still, 2), cruise: m.lag(cruise, 2), stop: [1.1, 1.3, 1.6, 4].map(t => m.lag(stop, t)),"
        " again: m.lag(stop, 1.3), lens: bent.map(len), tipx: bent[3][0], none: m.bendChain(chain, null, 1),"
        " capped: m.lag(t => [3000 * Math.min(t, 1), 0], 1.05, { maxPx: 40 }) })); })"
    )
    assert v["still"] == [0, 0], "a body that keeps still: everything hangs as posed"
    assert v["cruise"][0] < -10 and abs(v["cruise"][1]) < 1e-6, "moving steadily: parts stream out behind"
    s = [p[0] for p in v["stop"]]
    assert s[0] > 5, "it stops dead: the parts carry on past it"
    assert min(s[1:3]) < s[0], "and swing back"
    assert abs(s[3]) < 0.5, "and settle"
    assert v["again"] == v["stop"][1], "a frame's drag depends on its time alone"
    assert v["lens"] == pytest.approx([0, 50, 100, 150]), "a bent chain keeps its length"
    assert v["tipx"] > 20 and v["none"] == [[0, 0], [0, 50], [0, 100], [0, 150]]
    assert np.hypot(*v["capped"]) <= 40 + 1e-6


def test_a_hem_that_follows_still_covers_the_legs():
    fig, pup = (ENGINE / "figure.js").as_uri(), (ENGINE / "puppet.js").as_uri()
    v = node(
        f"Promise.all([import('{fig}'), import('{pup}')]).then(([F, P]) => {{"
        " const spec = { skirtLong: 0.6, flare: 30, bones: {} }, j = P.solve(P.resolve('stand'), spec.bones);"
        " const out = [null, [-120, -40], [90, 30]].map(d => { const g = F.garment(j, spec, d);"
        " return [F.bareCount(g), Math.min(...g.poly.map(p => p[0]))]; });"
        " console.log(JSON.stringify(out)); })"
    )
    (b0, x0), (b1, x1), (b2, _) = v
    assert b0 == b1 == b2 == 0
    assert x1 < x0 - 10, "dragged back, the hem swings out behind"
