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
    assert set(got) == E.look_names() == {"tholu", "ink", "paper", "scroll", "toon"}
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


def test_the_toon_look_s_cast_set_and_comedy_acting_are_read_by_the_gates():
    assert {"tenali", "king", "wife", "thief", "courtier", "guard", "villager", "child"} <= E.archetypes("toon")
    assert {"house", "well", "garden", "tree", "chest", "throne"} <= E.set_kinds("toon")
    assert {"iris", "pop"} <= set(E.transitions("toon"))
    assert {"smug", "shocked", "realise", "innocent", "furious", "terrified", "triumph", "confused", "sneaky", "tired"} <= set(E.emotion_faces())
    assert {"tiptoe", "sneak", "run", "leap", "recoil", "point", "shrug", "cower", "haulUp", "haulDown", "carry", "yawn"} <= E.pose_names()
    assert {"squash", "blush", "sweat", "mark"} <= E.pose_fields()
    assert E.world_kinds()["well"] == (0.5, 1.3)


def test_every_toon_character_draws_in_every_emotion_pose_and_symbol():
    looks = (ENGINE / "looks" / "index.js").as_uri()
    puppet = (ENGINE / "puppet.js").as_uri()
    figures = (ENGINE / "looks" / "toon" / "figures.js").as_uri()
    got = node(
        f"Promise.all([import('{looks}'), import('{puppet}'), import('{figures}')]).then(([{{ LOOKS }}, P, F]) => {{"
        " const L = LOOKS.toon, c = document.createElement('canvas').getContext('2d'); let n = 0;"
        " for (const who of Object.keys(L.ARCHETYPES)) { const sp = L.castOf(who);"
        "  for (const e of Object.keys(P.EMOTIONS)) { L.drawFigure(c, P.feel(P.resolve('stand'), e, 1), sp, { x: 0, y: 0, t: 1 }); n++; }"
        "  for (const p of Object.keys(P.POSES)) { L.drawFigure(c, P.resolve(p), sp, { x: 0, y: 0, t: 1 }); n++; } }"
        " const tenali = L.castOf('tenali');"
        " for (const mk of Object.keys(F.MARKS)) { L.drawFigure(c, { ...P.resolve('stand'), mark: mk, squash: 0.5 }, tenali, { x: 0, y: 0, t: 2 }); n++; }"
        " console.log(JSON.stringify(n)); })"
    )
    assert got >= 8 * (25 + 35) + 10


def test_the_toon_set_s_rustling_bush_filling_chest_and_stone_heap_follow_their_keys():
    kit = (ENGINE / "looks" / "toon" / "kit.js").as_uri()
    sets = (ENGINE / "looks" / "toon" / "set.js").as_uri()
    got = node(
        f"Promise.all([import('{kit}'), import('{sets}')]).then(([K, S]) => {{"
        " const c = document.createElement('canvas').getContext('2d');"
        " const bush = { w: 2, rustle: [[0, 0], [1, 1], [2, 0]] };"
        " const chest = { stones: true, open: [[0, 1]], fill: [[0, 0], [4, 1]] };"
        " const heap = { left: [[0, 1], [4, 0]] };"
        " for (const t of [0, 1, 2, 4]) { K.SET.bush.draw(c, bush, 0, 0, t); K.SET.chest.draw(c, chest, 0, 0, t); K.SET.rocks.draw(c, heap, 0, 0, t); }"
        " const still = S.shake(bush, 0), shaking = [0.9, 0.95, 1.0, 1.05].map((t) => S.shake(bush, t));"
        " console.log(JSON.stringify({ still, moves: Math.max(...shaking.map(([x]) => Math.abs(x))),"
        "  front: K.SET.house.front({}), depth: K.SET.house.box({}).d,"
        "  full: K.SET.rocks.box(heap, 0).h, empty: K.SET.rocks.box(heap, 4).h, solid: K.SET.rocks.box(heap, 0).solid })); })"
    )
    assert got["still"] == [0, 0]  # a still bush does not move
    assert got["moves"] > 0.03  # a rustle shakes it by centimetres
    assert got["full"] > got["empty"] == 0  # the heap shrinks as stones are taken
    assert got["solid"] is False  # a low heap hides nothing
    assert got["front"] == got["depth"] / 2  # a house is drawn at its front wall, where its door is
