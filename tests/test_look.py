"""The house look (engine/look): its kit keeps the stage contract, its cast and set are what the
gates read, its puppets stay clothed and jointed, and the pieces each film leans on (motion held
on twos and threes, the seated pose) stay true."""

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
    "backdrop",
    "ground",
    "drawFigure",
    "enter",
    "caption",
    "plate",
    "POSTER",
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


def test_the_look_keeps_the_stage_contract():
    kit = (ENGINE / "look" / "kit.js").as_uri()
    keys = node(f"import('{kit}').then(m => console.log(JSON.stringify(Object.keys(m))))")
    missing = [k for k in CONTRACT if k not in keys]
    assert not missing, f"engine/look/kit.js lacks {missing}"


def test_there_is_one_look():
    """The house look replaced every earlier one: no registry of looks, no second kit, and no
    document or blocking that names a look."""
    assert not (ENGINE / "looks").exists()
    assert sorted(p.name for p in (ENGINE / "look").iterdir()) == ["air.js", "cast.js", "figures.js", "kit.js", "look.js", "set.js", "vista.js"]
    assert not hasattr(E, "look_names")
    from sutradhar.blocking import Blocking
    from sutradhar.documents import Bible

    assert "look" not in Bible.model_fields and "look" not in Blocking.model_fields
    assert "params" not in Blocking.model_fields


def test_motion_is_held_on_the_look_s_step():
    stage = (ENGINE / "kit" / "stage.js").as_uri()
    held = node(
        f"import('{stage}').then(m => console.log(JSON.stringify([0, 1/30, 2/30, 3/30, 4/30].map(t => m.heldTime(t, 3)).concat([m.heldTime(0.05, 1)]))))"
    )
    assert held[:5] == pytest.approx([0, 0, 0, 0.1, 0.1])
    assert held[5] == 0.05  # on ones nothing is held
    assert E.motion_step() == 1  # puppets move on ones: a puppeteer's hand is continuous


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


def test_the_look_s_cast_and_set_are_read_by_the_gates():
    kit = (ENGINE / "look" / "kit.js").as_uri()
    got = node(f"import('{kit}').then(m => console.log(JSON.stringify([Object.keys(m.SET), m.TRANSITIONS, m.MOTION.step])))")
    cast = (ENGINE / "look" / "cast.js").as_uri()
    names = node(f"import('{cast}').then(m => console.log(JSON.stringify(Object.keys(m.ARCHETYPES))))")
    assert set(names) == E.archetypes()
    assert set(got[0]) == E.set_kinds()
    assert got[1] == E.look_transitions() == {"lamp": 0.9, "curtain": 0.8}
    assert got[2] == E.motion_step()
    assert {"child", "brahmin", "deity", "king", "sage", "warrior", "queen"} <= E.archetypes()
    assert {"tree", "hut", "altar", "gate", "cow", "pavilion", "throne"} <= E.set_kinds()
    assert {"cut", "dissolve", "lamp", "curtain"} <= set(E.transitions())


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
    import soundfile as sf

    x, _ = sf.read(str(out))
    assert not G.abrupt_cuts(x, 48000)
    assert np.abs(x[int(3.0 * 48000) : int(3.3 * 48000)]).max() < np.abs(x[int(2.0 * 48000) : int(2.9 * 48000)]).max()


def test_the_look_stages_the_epics_creatures_and_their_world():
    """A vanara, a naga mother and a rakshasi in the cast; a sea to stand on and a fort on the
    far shore; and real sizes for beings who change their size."""
    assert {"vanara", "naga", "rakshasi", "demon"} <= E.archetypes()
    assert {"fort", "flame", "emblem"} <= E.set_kinds()
    from sutradhar.blocking import Ground

    assert Ground(kind="sea", flow=1).kind == "sea"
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


LOOK_MODS = "Promise.all(['figures.js', 'cast.js'].map(f => import(new URL(f, '{look}/').href)).concat([import('{puppet}'), import('{figure}')]))"


def look_mods():
    return LOOK_MODS.format(look=(ENGINE / "look").as_uri(), puppet=(ENGINE / "puppet.js").as_uri(), figure=(ENGINE / "figure.js").as_uri())


def test_a_dhoti_covers_the_legs_in_every_pose():
    """The probe's clothes_cover_legs check reads the dhoti's outline: every point along a clothed
    leg from the hip to the hem must fall inside it, kneeling, sitting and striding included
    (a bent knee once poked out of the cloth)."""
    v = node(
        look_mods() + ".then(([F, C, P, G]) => { const stride = { ...P.STAND, footF: [120, -10], footB: [-110, 0] };"
        " const out = {}; for (const a of ['hero', 'king', 'brahmin', 'child', 'sage', 'warrior', 'demon', 'vanara']) {"
        " const s = C.castOf(a, {}); out[a] = Object.keys(P.POSES).map(n => [n, P.resolve(n)]).concat([['stride', stride]])"
        ".filter(([, p]) => G.bareCount(F.dhotiCloth(P.solve(p, s.bones), s).g) > 0).map(([n]) => n); }"
        " console.log(JSON.stringify(out)); })"
    )
    assert v == {a: [] for a in v}, v


def test_broad_shoulders_move_the_arms_not_the_hands_aim():
    """The house puppets are broad in the chest: their arms hang from shoulders set wide
    (shoulderW), while the hands still aim from the spine, so a namaste meets in the middle
    however broad the figure. The default width leaves every older rig as it was."""
    puppet = (ENGINE / "puppet.js").as_uri()
    v = node(
        f"import('{puppet}').then(P => {{ const p = P.resolve('namaste');"
        " const a = P.solve(p), b = P.solve(p, { shoulderW: 14 }), c = P.solve(p, { shoulderW: 60 });"
        " console.log(JSON.stringify({ a: [a.shF, a.shB, a.aimF], b: [b.shF, b.shB, b.aimF], c: [c.shF, c.shB, c.aimF, c.aimB],"
        " handA: a.armF.end, handC: c.armF.end })); })"
    )
    assert v["a"] == v["b"], "the default shoulder width is the rig as it was"
    (shF, shB, aimF, aimB) = v["c"]
    assert shF[0] - shB[0] > v["a"][0][0] - v["a"][1][0] + 80, "broad shoulders sit further apart"
    assert aimF == v["a"][2], "the hands aim from the same place"
    assert np.hypot(v["handC"][0] - v["handA"][0], v["handC"][1] - v["handA"][1]) < 1.0, "a namaste's hands meet where they did"


def test_every_archetype_gets_its_own_shoulder_width():
    """The body is drawn in profile, so the shoulders sit by the spine: each archetype's rig gets
    the shoulder width its build needs (shoulderOf), never less than the child's."""
    v = node(
        look_mods() + ".then(([F, C]) => console.log(JSON.stringify(Object.keys(C.ARCHETYPES)"
        ".map(a => [a, C.castOf(a, {}).bones.shoulderW, F.shoulderOf(C.castOf(a, {}))]))))"
    )
    for name, got, want in v:
        assert got == want and got >= 16, name


def test_the_torso_is_drawn_in_profile_with_a_waist_between_chest_and_seat():
    v = node(
        look_mods() + ".then(([F, C]) => console.log(JSON.stringify(['king', 'maiden', 'child', 'warrior'].map(a => {"
        " const s = C.castOf(a, {}), w = (u) => F.profileAt(s, u, 1) - F.profileAt(s, u, 2);"
        " return [a, [0, 0.3, 0.6, 0.9].every(u => F.profileAt(s, u, 1) > 0 && F.profileAt(s, u, 2) < 0), w(0.3), w(0.73), w(-0.02)]; }))))"
    )
    for name, sides, waist, chest, seat in v:
        assert sides, f"{name}: the front is ahead of the spine and the back behind it"
        assert waist < chest and waist < seat, name


def test_v1_captions_and_p1_r1_poster_contract():
    kit = (ENGINE / "look" / "kit.js").as_uri()
    data = node(f"import('{kit}').then(m => console.log(JSON.stringify({{ fonts: m.FONTS, poster: m.POSTER }})))")
    fonts_joined = " ".join(data["fonts"])
    assert "Poppins" in fonts_joined and "Noto Sans Devanagari" in fonts_joined and "Rozha One" in fonts_joined
    assert data["poster"]["fontFam"] == "Poppins" and data["poster"]["eyebrowY"] == 294

    film_src = (ENGINE / "film.js").read_text(encoding="utf-8")
    assert film_src.index("look.finish(") < film_src.index("opts.captionPass") < film_src.index("flash(ctx, fade")


def test_the_look_stages_a_lake_its_birds_a_running_deer_and_a_giant():
    """A lake lying on the floor (the ground's pond), a sarus crane in it, a deer running with the
    fire-sticks in its antlers, a volley of arrows, a bow and a mace to carry, and a yaksha tall
    as a palm: each draws without error, and the giant and the deer have real sizes."""
    assert "yaksha" in E.archetypes()
    assert {"crane", "deer", "volley"} <= E.set_kinds()
    kinds = E.world_kinds()
    assert kinds["deer"][0] <= 0.9 <= kinds["deer"][1]
    assert kinds["yaksha"][0] <= 5.2 <= kinds["yaksha"][1]
    from sutradhar.blocking import Ground

    g = Ground(pond=[{"x0": 3.8, "x1": 13.2}])
    assert g.pond[0].x1 == 13.2 and g.pond[0].near == 2.0 and g.pond[0].far == 12.0
    with pytest.raises(ValueError):
        Ground(pond=[{"x0": 1, "x1": 2, "near": 6, "far": 6.5}])
    s = (ENGINE / "look" / "set.js").as_uri()
    kit = (ENGINE / "look" / "kit.js").as_uri()
    cast = (ENGINE / "look" / "cast.js").as_uri()
    got = node(
        f"Promise.all([import('{s}'), import('{kit}'), import('{cast}')]).then(([S, K, C]) => {{"
        " const L = document.createElement('canvas').getContext('2d');"
        " S.crane(L, 0, 0, 1.0, { call: 1 }); S.deer(L, 0, 0, 1.0, { sticks: true });"
        " S.volley(L, [0, 0], 1.2, { times: [1.0] }); S.bowProp(0)(L, { armF: { end: [0, 0] }, B: { headR: 100 } });"
        " S.maceProp()(L, { armF: { end: [0, 0] }, sh: [0, -100], B: { headR: 100 } });"
        " const env = { t: 1, cam: { x: 0, y: 0, zoom: 1, rot: 0 }, light: { dim: 0, warm: 0.5 }, view: [-4000, -4000, 4000, 4000] };"
        " K.ground(L, 0, { ...env, ground: { pond: [{ x0: 1, x1: 4 }] } });"
        " const d = { face: 1, speed: 2, from: 1 };"
        " console.log(JSON.stringify([K.SET.deer.at(d, 0.5), K.SET.deer.at(d, 2) > 0, C.ARCHETYPES.yaksha.height])); })"
    )
    assert got[0] == 0 and got[1] is True and got[2] == 5.2


def test_depth_draws_farther_things_smaller_and_higher_and_depth_zero_is_unchanged():
    world = (ENGINE / "world.js").as_uri()
    v = node(
        f"import('{world}').then(W => {{ const cam = {{ x: 1000, y: -600, zoom: 0.5 }};"
        " console.log(JSON.stringify({ s0: W.depthScale(0), s3: W.depthScale(3), sNear: W.depthScale(-100),"
        " p0: W.project(cam, 1400, 0, 0), p3: W.project(cam, 1400, 0, 3), hz: W.horizonY(),"
        " fd: W.floorDepth(W.project(cam, 0, 0, 5)[1]), up: W.floorDepth(W.horizonY() - 1) })); })"
    )
    assert v["s0"] == 1 and v["s3"] == pytest.approx(7.5 / 10.5)
    assert v["sNear"] == pytest.approx(7.5 / (7.5 - 5.25))
    assert v["p0"] == [1400, 0]
    assert v["p3"][0] == pytest.approx(1000 + 400 * 7.5 / 10.5) and v["hz"] < v["p3"][1] < 0
    assert v["fd"] == pytest.approx(5) and v["up"] is None  # JSON has no Infinity


# a recording context: a 2D affine with save/restore of the matrix only (like a canvas)
RECORDER = (
    "const mk = () => { let m = [1, 0, 0, 1, 0, 0]; const st = [];"
    " return { save() { st.push(m.slice()); }, restore() { m = st.pop(); },"
    " translate(x, y) { m = [m[0], m[1], m[2], m[3], m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; },"
    " scale(x, y) { m = [m[0] * x, m[1] * x, m[2] * y, m[3] * y, m[4], m[5]]; },"
    " getTransform() { return { a: m[0], b: m[1], c: m[2], d: m[3], e: m[4], f: m[5] }; } }; };"
)


def test_withDepth_restores_the_depth_it_found():
    world = (ENGINE / "world.js").as_uri()
    v = node(
        RECORDER + f"import('{world}').then(W => {{ const cam = {{ x: 1000, y: -600, zoom: 0.5 }}; const c = mk();"
        " const before = c.getTransform(); let inside = null;"
        " W.withDepth(c, cam, 2, () => { inside = [c.__depth, c.__ds, c.getTransform().a]; });"
        " const after = [c.__depth, c.__ds, c.getTransform()];"
        " c.__depth = 1; c.__ds = 0.9; let threw = false;"
        " try { W.withDepth(c, cam, 3, () => { throw new Error('x'); }); } catch (e) { threw = true; }"
        " const nested = []; W.withDepth(c, cam, 4, () => { W.withDepth(c, cam, 2, () => {}); nested.push(c.__depth, c.__ds); });"
        " const z = mk(); W.atDepth(z, cam, 0);"
        " console.log(JSON.stringify({ before, inside, after, threw, kept: [c.__depth, c.__ds], nested,"
        " zero: z.getTransform(), want: W.depthScale(2), want4: W.depthScale(4) })); })"
    )
    assert v["inside"][0] == 2 and v["inside"][1] == pytest.approx(v["want"]) and v["inside"][2] == pytest.approx(v["want"])
    assert v["after"][0] is None and v["after"][1] is None and v["after"][2] == v["before"]
    assert v["threw"] and v["kept"] == [1, 0.9]
    assert v["nested"][0] == 4 and v["nested"][1] == pytest.approx(v["want4"])
    assert v["zero"] == v["before"]


def test_a_figure_drawn_through_withDepth_reports_its_depth():
    world = (ENGINE / "world.js").as_uri()
    v = node(
        RECORDER + "globalThis.window = { __probeFrame: { scale: [], subjects: [], joints: {}, contacts: [] } };"
        f"import('{world}').then(W => {{ const cam = {{ x: 1000, y: -600, zoom: 0.5 }}; const c = mk();"
        " W.withDepth(c, cam, 3, () => { W.registerScale(c, 'a', 'human', [0, 0], [0, -400], 1);"
        " W.registerContact(c, 'a', [0, 0], [0, 0]); });"
        " W.registerScale(c, 'b', 'human', [0, 0], [0, -400], 1);"
        " W.registerGround(c, 0); W.registerPlace(c, { id: 'p' }); W.registerSolid(c, { id: 's' });"
        " const f = window.__probeFrame;"
        " console.log(JSON.stringify({ scale: f.scale, contacts: f.contacts, ground: f.ground, places: f.places, solids: f.solids,"
        " ds: W.depthScale(3), hz: W.horizonY() })); })"
    )
    a, b = v["scale"]
    assert a["lane"] == 3 and a["ds"] == pytest.approx(7.5 / 10.5) and a["px"] == pytest.approx(400 * 7.5 / 10.5)
    assert b["lane"] == 0 and b["ds"] == 1
    assert v["contacts"][0]["lane"] == 3 and v["ground"]["hz"] == pytest.approx(v["hz"])
    assert v["places"] == [{"id": "p"}] and v["solids"] == [{"id": "s"}]


def test_things_are_drawn_far_to_near_and_z_only_breaks_ties():
    stage = (ENGINE / "kit" / "stage.js").as_uri()
    v = node(
        f"import('{stage}').then(S => console.log(JSON.stringify(S.byDepth(["
        "{ n: 'a', d: 0, z: 2 }, { n: 'b', d: 3, z: 0 }, { n: 'c', d: 0, z: 1 }, { n: 'fog', d: 3, z: 1000 }]).map(i => i.n))))"
    )
    assert v == ["b", "fog", "c", "a"]


# the least an actor needs for actorTrack: no walks, acts or turns, standing still
BARE_ACTOR = "{ x: 0, face: 1, walks: [], acts: [], feel: [], turns: [], hits: [], tremor: 0, lag: 0.06, life: 0 }"


def test_an_actor_moves_between_lanes_on_its_keys():
    stage, cast = (ENGINE / "kit" / "stage.js").as_uri(), (ENGINE / "look" / "cast.js").as_uri()
    v = node(
        f"Promise.all([import('{stage}'), import('{cast}')]).then(([S, C]) => {{"
        f" const tr = S.actorTrack('a', {{ ...{BARE_ACTOR}, lane: 0.5, lanes: [[2, 1.5, 1]] }}, C.castOf('youth', {{}}));"
        " const bare = S.actorTrack('b', " + BARE_ACTOR + ", C.castOf('youth', {}));"
        " console.log(JSON.stringify([tr(1).lane, tr(2.5).lane, tr(3.5).lane, bare(1).lane])); })"
    )
    assert v[0] == pytest.approx(0.5)
    assert 0.5 < v[1] < 1.5
    assert v[2] == pytest.approx(1.5)
    assert v[3] == 0  # no lane: the front of the stage, where everything stood before


def test_a_blocking_without_depth_stages_as_before(sample):
    """The sample film was blocked before the stage had depth: every actor stays at depth 0 for
    the whole film and every set piece stands at depth 0, so nothing moves in space."""
    from conftest import SAMPLE

    from sutradhar import blocking
    from sutradhar.documents import load_all
    from sutradhar.episode import load_episode

    edir = sample / "episodes" / SAMPLE
    d, ep = load_all(edir), load_episode(sample, SAMPLE)
    staged = blocking.resolve(blocking.load(edir), d["timeline"], d["shots"], ep.duration, ep.cues)
    assert staged["set"] and all(p["d"] == 0 for p in staged["set"])
    stage, kit = (ENGINE / "kit" / "stage.js").as_uri(), (ENGINE / "look" / "kit.js").as_uri()
    lanes = node(
        f"Promise.all([import('{stage}'), import('{kit}')]).then(([S, K]) => {{ const B = {json.dumps(staged)};"
        f" const out = {{}}; for (const [n, a] of Object.entries(B.actors)) {{"
        " const c = B.cast[n], tr = S.actorTrack(n, a, K.castOf(c.archetype, c.dress ?? {}));"
        f" out[n] = []; for (let t = 0; t <= {ep.duration}; t += 1) out[n].push(tr(t).lane); }}"
        " console.log(JSON.stringify(out)); })"
    )
    assert set(lanes) == set(staged["actors"]) and all(len(v) >= int(ep.duration) for v in lanes.values())
    assert all(x == 0 for v in lanes.values() for x in v)


def test_a_set_blocked_without_depth_takes_no_room_on_the_floor(sample):
    """In a blocking written before depth the cast always stood in front of the set (a youth walks
    past a tree, a god stands at his gate): the set registers no solid, so clear_of_set_pieces does
    not read the old flat staging as bodies inside trunks. A blocking with a lane or a d does: one
    actor given a `lane` switches solids on for every piece, each at its default d 0."""
    from conftest import SAMPLE

    from sutradhar import blocking
    from sutradhar.documents import load_all
    from sutradhar.episode import load_episode

    edir = sample / "episodes" / SAMPLE
    d, ep = load_all(edir), load_episode(sample, SAMPLE)
    b = blocking.load(edir)
    flat = blocking.resolve(b, d["timeline"], d["shots"], ep.duration, ep.cues)
    # model_copy(update=...) marks the field as set, as writing it in the YAML would
    deep_b = b.model_copy(update={"set": [p.model_copy(update={"d": 0.0}) for p in b.set]})
    deep = blocking.resolve(deep_b, d["timeline"], d["shots"], ep.duration, ep.cues)
    first = next(iter(b.actors))
    lane_b = b.model_copy(update={"actors": {**b.actors, first: b.actors[first].model_copy(update={"lane": 0.0})}})
    assert not any("d" in p.model_fields_set for p in lane_b.set)
    laned = blocking.resolve(lane_b, d["timeline"], d["shots"], ep.duration, ep.cues)
    assert flat["depth"] is False and deep["depth"] is True and laned["depth"] is True
    stage, kit = (ENGINE / "kit" / "stage.js").as_uri(), (ENGINE / "look" / "kit.js").as_uri()
    v = node(
        f"Promise.all([import('{stage}'), import('{kit}')]).then(([S, K]) => {{"
        f" const flat = {json.dumps(flat)}, deep = {json.dumps(deep)}, laned = {json.dumps(laned)}, t = 1;"
        " console.log(JSON.stringify([S.solidsAt(flat, K.SET, t), S.solidsAt(deep, K.SET, t), S.solidsAt(laned, K.SET, t)])); })"
    )
    assert v[0] == []
    assert v[1] and all(s["d"] == 0 and s["span"][1] > s["span"][0] for s in v[1])
    assert v[2] == v[1]


WALK_JS = (ENGINE / "kit" / "walk.js").as_uri()


def test_a_planted_foot_rolls_heel_to_toe_and_its_toe_does_not_slide():
    """A planted foot lands toe up (turning about its heel), slaps flat and lifts its heel about
    its toe as the body passes over it. The drawn toe tip stays put while the heel lifts and the
    drawn heel stays put while it strikes. The tip and heel are measured from the geometry foot()
    draws (80,4 and -40,6, at 1.15 x the figure's size), not from the walk's own constants."""
    src = (ENGINE / "look" / "figures.js").read_text(encoding="utf-8")
    assert "[78, -8], FOOT_TIP, FOOT_HEEL]" in src and "const FOOT_TIP = [80, 4]" in (ENGINE / "puppet.js").read_text(encoding="utf-8")
    v = node(
        f"Promise.all([import('{WALK_JS}'), import('{(ENGINE / 'look' / 'kit.js').as_uri()}'), import('{(ENGINE / 'world.js').as_uri()}'),"
        f" import('{(ENGINE / 'puppet.js').as_uri()}'), import('{(ENGINE / 'look' / 'figures.js').as_uri()}')]).then(([W, K, Wd, P, F]) => {{"
        " const spec = K.castOf('youth', {}), w = W.stepper(spec, [1, 1.6, 2.2, 2.8], 0, Wd.m(2.4));"
        " const sc = Wd.UNIT / (P.stature(spec.bones) / (spec.height ?? 1.7)), k = 1.15 * Math.max(0.85, F.frame(spec).S);"
        # the drawn point of the planted foot (k = 1 is odd, so footB): ankle + R(roll) * (point * k), in world x
        " const at = (t, [px, py]) => { const s = w(t), a = s.rollB, X = s.footB[0] + (px * Math.cos(a) - py * Math.sin(a)) * k;"
        "   return s.x + X * sc; };"
        " const toe = [], heel = [], rolls = [];"
        " for (let i = 0; i <= 60; i++) { const t = 1.0 + 0.6 * i / 60, a = w(t).rollB; rolls.push(a);"
        "   if (a >= 0) toe.push(at(t, [80, 4])); if (a <= 0) heel.push(at(t, [-40, 6])); }"
        " const spread = (v) => Math.max(...v) - Math.min(...v);"
        " console.log(JSON.stringify({ toe: spread(toe), nToe: toe.length, heel: spread(heel), nHeel: heel.length,"
        "   mid: w(1.0 + 0.9 * 0.6).rollB, land: w(1.03).rollB })); })"
    )
    assert v["nToe"] > 10 and v["nHeel"] > 3, v
    assert v["toe"] < 1, v
    assert v["heel"] < 1, v
    assert v["mid"] > 0.3, v
    assert v["land"] < 0, v


def test_the_stepper_reports_each_footfall():
    v = node(
        f"Promise.all([import('{WALK_JS}'), import('{(ENGINE / 'look' / 'kit.js').as_uri()}'), import('{(ENGINE / 'world.js').as_uri()}')])"
        ".then(([W, K, Wd]) => { const strikes = [1, 1.6, 2.2, 2.8], x1 = Wd.m(2.4);"
        " const w = W.stepper(K.castOf('youth', {}), strikes, 0, x1);"
        " console.log(JSON.stringify({ falls: w.falls, strikes, x1, m02: Wd.m(0.2) })); })"
    )
    falls = v["falls"]
    assert len(falls) == len(v["strikes"])
    assert [f[0] for f in falls] == v["strikes"]
    assert all(b[1] > a[1] for a, b in zip(falls, falls[1:], strict=False)), falls
    assert abs(falls[-1][1] - v["x1"]) <= v["m02"], falls


def test_the_line_is_warm_and_takes_some_of_the_colour_it_edges_and_the_finish_is_muted():
    v = node(
        f"import('{(ENGINE / 'look' / 'look.js').as_uri()}').then(L => {{ const tone = [];"
        " L.look.finish(ctx, 1, { grade: {}, gradePass() {}, bloom() {}, tone: (o) => tone.push(o), vignette() {}, grain() {} });"
        " console.log(JSON.stringify({ line: L.LINE, ink: L.PAL.ink, red: L.lineFor([200, 66, 43]), tone })); })"
    )
    assert v["line"] == [58, 44, 37] and v["ink"] == [44, 35, 30]
    assert v["red"] == pytest.approx([58 + (84 - 58) * 0.42, 44 + (27.72 - 44) * 0.42, 37 + (18.06 - 37) * 0.42])
    assert v["tone"] == [{"contrast": 0.99, "saturate": 0.82}]


VISTA_JS = (ENGINE / "look" / "vista.js").as_uri()
WORLD_JS = (ENGINE / "world.js").as_uri()


def test_a_lake_is_wet_only_between_its_shores():
    v = node(
        f"Promise.all([import('{VISTA_JS}'), import('{WORLD_JS}')]).then(([V, W]) => {{"
        " const env = { t: 0, ground: { pond: [{ x0: 4, x1: 12, near: 2, far: 12 }] } };"
        " console.log(JSON.stringify([V.lakeAt(env, W.m(8), 5), V.lakeAt(env, W.m(8), 1.5), V.lakeAt(env, W.m(2), 5),"
        " V.lakeAt({ t: 0, ground: {} }, W.m(8), 5)])); })"
    )
    assert v == [True, False, False, False]


# a context that records every gradient's colour stops (Chrome throws on a stop outside 0..1)
GRADIENTS = (
    "const grads = []; const grad = () => { const g = []; grads.push(g); return { addColorStop: (o) => g.push(o) }; };"
    " const rec = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? grad"
    " : k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) : () => {}), set: (o, k, v) => ((o[k] = v), true) });"
)


def test_floor_gradient_stops_stay_in_order_whatever_the_camera():
    """A low, close camera once pushed a floor stop to 1.01, which Chrome refuses (it crashed
    the probe): every stop stays inside 0..1 and in order, for any zoom and camera height."""
    v = node(
        GRADIENTS + f"Promise.all([import('{VISTA_JS}'), import('{WORLD_JS}')]).then(([V, W]) => {{ const bad = []; let n = 0;"
        " for (const zoom of [0.3, 1, 2.5, 4]) for (const y of [-3000, -1200, -400, 0]) {"
        "   grads.length = 0; const cam = { x: 0, y, zoom, rot: 0 };"
        "   V.floor(rec, { t: 1, cam, light: { at: [540, 700], dim: 0.2, warm: 0.3 }, view: W.viewOf(cam, 300), ground: {}, backdrop: {} }, {});"
        "   for (const g of grads) { n += g.length;"
        "     if (g.some((o) => !(o >= 0 && o <= 1)) || g.some((o, i) => i && o < g[i - 1])) bad.push({ zoom, y, g }); } }"
        " console.log(JSON.stringify({ bad, n })); })"
    )
    assert v["n"] > 0
    assert v["bad"] == []


def test_the_vista_skyline_stands_above_the_horizon_and_goes_with_the_scenery():
    """The vista's silhouette (for a sun or moon that rises or sets behind it) stands above the
    floor's horizon wherever the scenery is, and is the horizon itself when there is none. A
    body set behind it is hidden; one high in the sky shows whole."""
    v = node(
        "globalThis.window = { __probeFrame: { sky: [] } };"
        f"Promise.all([import('{VISTA_JS}'), import('{WORLD_JS}'), import('{(ENGINE / 'look' / 'kit.js').as_uri()}')]).then(([V, W, K]) => {{"
        " const cam = { x: 0, y: -440, zoom: 0.5, rot: 0 }, hz = 960 + (W.horizonY() - cam.y) * cam.zoom, xs = [];"
        " for (let x = 0; x <= 1080; x += 10) xs.push(x);"
        " const env = (b) => ({ t: 1, cam, light: { at: [540, 700], dim: 0, warm: 0.3 }, view: W.viewOf(cam, 300), ground: { kind: 'earth' }, backdrop: b });"
        " const full = V.skylineAt(env({})), none = V.skylineAt(env({ height: 0, ridge: false, bushes: false }));"
        " const sky = [{ body: 'moon', r: 60, path: [{ t: 0, x: 300, y: 'set' }, { t: 9, x: 300, y: 'set' }] },"
        "   { body: 'sun', r: 60, path: [{ t: 0, x: 700, y: full(700) - 130 }, { t: 9, x: 700, y: full(700) - 130 }] }];"
        " ctx.globalAlpha = 1; K.backdrop(ctx, { ...env({}), sky });"
        " console.log(JSON.stringify({ hz, full: xs.map(full), none: xs.map(none), sky: window.__probeFrame.sky })); })"
    )
    assert all(y < v["hz"] for y in v["full"]), max(v["full"])
    assert v["none"] == [v["hz"]] * len(v["none"])
    vis = {s["id"]: s["vis"] for s in v["sky"]}
    assert vis == {"sun1": 1}  # the moon, set behind the vista, does not show at all


KIT_JS = (ENGINE / "look" / "kit.js").as_uri()
STAGE_JS = (ENGINE / "kit" / "stage.js").as_uri()
# an earth stage's frame for the air: a camera, its view, a dusky lamp
AIR_ENV = (
    "const airEnv = (W, t, o = {}) => { const cam = { x: 0, y: -440, zoom: 0.5, rot: 0 };"
    " return { t, cam, view: W.viewOf(cam, 300), groundY: 0, light: { at: [540, 700], dim: 0.2, warm: 0.3 },"
    " backdrop: {}, ground: { kind: 'earth' }, sky: [], ...o }; };"
)


def test_fog_lies_in_layers_that_thin_toward_the_eye():
    """The ground fog is items in the depth sort: six layers, thickest at the far bank and a breath
    of it at the front; none when the blocking switches the fog off. Each layer draws."""
    v = node(
        GRADIENTS + AIR_ENV + f"Promise.all([import('{KIT_JS}'), import('{WORLD_JS}')]).then(([K, W]) => {{"
        " const env = airEnv(W, 2, { air: { fog: 1, dust: 1, rays: 1, motes: 1 } }), veils = K.veils(env);"
        " const drawn = veils.map((v) => { grads.length = 0; v.draw(rec); return grads.length; });"
        " const first = (k) => { grads.length = 0; K.veils(airEnv(W, 2, { air: { fog: k } }))[0].draw(rec); return Math.max(...grads[0]); };"
        " console.log(JSON.stringify({ d: veils.map((v) => v.d), drawn, off: K.veils(airEnv(W, 2, { air: { fog: 0 } })).length,"
        "   bare: K.veils(airEnv(W, 2)).length })); })"
    )
    assert v["d"] == [34, 20, 11, 5.5, 2.4, -0.9]
    assert all(n > 0 for n in v["drawn"]), v["drawn"]
    assert v["off"] == 0
    assert v["bare"] == 6  # a blocking that says nothing of the air has the house fog


def test_fog_strengths_follow_the_blocking_and_the_light():
    """Each layer's strength is its house value times air.fog times (1 - dim * 0.3): the even
    layer's densest stop is 0.24 of it."""
    v = node(
        "const alphas = []; const grad = () => ({ addColorStop: (o, c) => alphas.push([o, c]) });"
        " const rec = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k.startsWith('create') ? grad : () => {}), set: (o, k, v) => ((o[k] = v), true) });"
        + AIR_ENV
        + f"Promise.all([import('{KIT_JS}'), import('{WORLD_JS}')]).then(([K, W]) => {{"
        " const base = (fog, dim) => K.veils(airEnv(W, 2, { air: { fog }, light: { at: [540, 700], dim, warm: 0 } })).map((v) => {"
        "   alphas.length = 0; v.draw(rec); return +alphas[2][1].match(/([0-9.]+)\\)$/)[1]; });"
        " console.log(JSON.stringify({ one: base(1, 0), two: base(2, 0), dim: base(1, 1) })); })"
    )
    want = [0.34, 0.30, 0.26, 0.22, 0.15, 0.07]
    assert v["one"] == pytest.approx([a * 0.24 for a in want], abs=1e-3)
    assert v["two"] == pytest.approx([a * 0.48 for a in want], abs=1e-3)
    assert v["dim"] == pytest.approx([a * 0.24 * 0.7 for a in want], abs=1e-3)


def test_dust_rises_where_a_foot_lands_and_where_a_body_falls():
    v = node(
        f"Promise.all([import('{STAGE_JS}'), import('{KIT_JS}')]).then(([S, K]) => {{"
        f" const a = {{ ...{BARE_ACTOR}, walks: [{{ strikes: [1, 1.6], to: 1.2 }}], acts: [[3, 'lie', {{}}, 0.55, 'smooth']] }};"
        " const tr = S.actorTrack('a', a, K.castOf('youth', {}));"
        " console.log(JSON.stringify({ early: tr(0.5).dust, first: tr(1.1).dust, later: tr(2.0).dust, fall: tr(3.0 + 0.4675 + 0.2).dust,"
        "   gone: tr(3.0 + 0.4675 + 1.7).dust })); })"
    )
    assert v["early"] == []
    assert len(v["first"]) == 1 and v["first"][0]["size"] == 1 and v["first"][0]["age"] == pytest.approx(0.1)
    # the first strike's dust has settled (0.9 s); the second's (at 1.6) is still rising
    assert [p["age"] for p in v["later"]] == [pytest.approx(0.4)] and v["later"][0]["size"] == 1
    assert len(v["fall"]) == 1 and v["fall"][0]["size"] == 3.2 and v["fall"][0]["age"] == pytest.approx(0.2)
    assert v["gone"] == []


def test_dust_is_drawn_after_a_body_and_follows_the_blocking():
    v = node(
        GRADIENTS + AIR_ENV + f"Promise.all([import('{KIT_JS}'), import('{WORLD_JS}')]).then(([K, W]) => {{"
        " const puffs = [{ age: 0.3, x: 0, size: 1, seed: 0 }, { age: 0.5, x: 0, size: 3.2, seed: 50 }];"
        " const n = (o) => { grads.length = 0; K.dust(rec, puffs, 0, airEnv(W, 2, o), [-200, 200]); return grads.length; };"
        " console.log(JSON.stringify({ on: n({}), off: n({ air: { dust: 0 } }) })); })"
    )
    assert v["on"] == 4 + 9
    assert v["off"] == 0


def test_the_air_is_drawn_the_same_every_time():
    v = node(
        "const calls = []; const grad = () => ({ addColorStop: (...a) => calls.push(['stop', ...a]) });"
        " const rec = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k.startsWith('create') ? grad"
        " : k === 'fillRect' || k === 'arc' ? (...a) => calls.push([k, ...a])"
        " : k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) : () => {}), set: (o, k, v) => ((o[k] = v), true) });"
        + AIR_ENV
        + f"Promise.all([import('{KIT_JS}'), import('{WORLD_JS}')]).then(([K, W]) => {{"
        " const frame = (t) => { calls.length = 0; const env = airEnv(W, t);"
        "   K.backdrop(rec, env); for (const v of K.veils(env)) v.draw(rec);"
        "   K.dust(rec, [{ age: t - 3, x: 0, size: 1, seed: 1 }, { age: t - 2.5, x: 40, size: 3.2, seed: 50 }], 0, env, [-100, 300]);"
        "   K.foreground(rec, env); return JSON.stringify(calls); };"
        " const a = frame(3.3), b = frame(3.3), c = frame(3.4);"
        " console.log(JSON.stringify({ same: a === b, moved: a !== c, n: JSON.parse(a).length })); })"
    )
    assert v["n"] > 100
    assert v["same"] and v["moved"]


def test_the_sea_has_clouds_and_mist_but_no_floor_fog_or_dust():
    v = node(
        "const calls = []; const grad = (kind) => () => { calls.push(kind); return { addColorStop() {} }; };"
        " const rec = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'createLinearGradient' ? grad('linear')"
        " : k === 'createRadialGradient' ? grad('radial')"
        " : k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) : (...a) => calls.push(k)), set: (o, k, v) => ((o[k] = v), true) });"
        + AIR_ENV
        + f"Promise.all([import('{KIT_JS}'), import('{WORLD_JS}')]).then(([K, W]) => {{"
        " const env = airEnv(W, 2, { ground: { kind: 'sea' }, backdrop: { height: 0 } }), count = (fn) => { calls.length = 0; fn(); return calls.slice(); };"
        " const sky = count(() => K.surface(rec, env)), ground = count(() => K.ground(rec, 0, env));"
        " const dust = count(() => K.dust(rec, [{ age: 0.3, x: 0, size: 1, seed: 0 }], 0, env, null));"
        " const shadow = count(() => K.shadow(rec, -100, 100, 0, 0, env, 1));"
        " const calm = count(() => K.ground(rec, 0, { ...env, air: { fog: 0 } }));"
        " console.log(JSON.stringify({ veils: K.veils(env).length, clips: sky.filter((k) => k === 'clip').length,"
        "   linear: ground.filter((k) => k === 'linear').length, radial: ground.filter((k) => k === 'radial').length,"
        "   calm: calm.filter((k) => k === 'linear' || k === 'radial').length, dust: dust.length, shadow: shadow.length })); })"
    )
    assert v["veils"] == 0
    assert v["clips"] > 0  # the cloud banks' flat undersides
    assert v["linear"] >= 1 and v["radial"] > 0  # the haze on the horizon and the mist over the swell
    assert v["calm"] == 0  # fog 0: no haze, no mist
    assert v["dust"] == 0 and v["shadow"] == 0
