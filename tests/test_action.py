"""What the characters do, frame by frame: the library's own actions pass, and every mistake planted in
them is caught. The first film showed most of these (2026-12): arrows that left no bow, a hand that let
go, two shadows, a shadow of someone else."""

import copy
import json
import subprocess
from pathlib import Path

import pytest

from sutradhar import gates as G

ROOT = Path(__file__).resolve().parents[1]
FILM = ROOT / "tests/fixtures/actions"


def node(code: str) -> dict:
    p = subprocess.run(["node", "--input-type=module", "-e", code], cwd=ROOT, capture_output=True, encoding="utf-8")
    assert p.returncode == 0, p.stderr
    return json.loads(p.stdout)


@pytest.fixture(scope="module")
def said(tmp_path_factory) -> dict:
    """What the film of every action says of its frames."""
    out = tmp_path_factory.mktemp("facts") / "facts.json"
    cmd = ["node", "theatre/render.mjs", "--episode", "actions", "--dir", str(FILM), "--data", str(FILM / "episode.json"), "--facts", str(out)]
    p = subprocess.run(cmd, cwd=ROOT, capture_output=True, encoding="utf-8")
    assert p.returncode == 0, p.stderr
    return json.loads(out.read_text(encoding="utf-8"))


def failed(facts: dict) -> set[str]:
    return {k for k, (ok, _) in G.gate_action(facts).checks.items() if not ok}


def test_the_library_does_every_action_right(said):
    g = G.gate_action(said)
    assert all(ok for ok, _ in g.checks.values()), {k: d for k, (ok, d) in g.checks.items() if not ok}
    assert {a["kind"] for f in said["frames"] for a in f["acts"]} == {
        "shoot", "give", "strike", "hurl", "bow", "snatch", "grapple", "embrace", "offer", "aim", "menace", "curse", "haul",
    }  # fmt: skip
    assert {a["where"] for f in said["frames"] for a in f["things"] if a["kind"] == "arrow"} == {"hand", "air"}


DUEL, NEAR, GIFT, BLOW, THROW, FEET, WAITS, RAIN, BREAKS, TAKES, WRESTLE, HUG, LAID, THREAT, ALOFT, CURSED = range(16)


def who(f, name):
    return next((q for q in f["figures"] if q["id"] == name), None)


def things(f, where, kind="arrow"):
    return [a for a in f["things"] if a["where"] == where and a["kind"] == kind]


def stays_in_hand(f):
    for a in things(f, "air"):
        f["things"].append({**a, "id": "extra", "where": "hand", "tail": who(f, "arjuna")["hands"]["B"] if who(f, "arjuna") else a["tail"]})


def move(q, dx=0, dy=0):
    for k in ("head", "chest"):
        q[k] = [q[k][0] + dx, q[k][1] + dy]
    q["hands"] = {s: [x + dx, y + dy] for s, (x, y) in q["hands"].items()}
    q["x"], q["ground"] = q["x"] + dx, q["ground"] + dy


def each(fn, *args, **kw):
    return lambda f: [fn(q, *args, **kw) for q in f["figures"]]


def grow(q):
    q["tall"], q["u"] = q["tall"] * 1.4, q["u"] * 1.4


def on(name, fn):
    return lambda f: [fn(q) for q in f["figures"] if q["id"] == name]


def arrows(fn, where="air"):
    return lambda f: [fn(a) for a in things(f, where)]


def shadows(fn):
    return lambda f: [fn(s) for s in f["shadows"]]


def shift(key, dx=0, dy=0):
    return lambda a: a.update({key: [a[key][0] + dx, a[key][1] + dy]})


def outside(q):
    q["seen"]["head"] = [540, -300]


def in_shot_shadow(f):
    q = f["figures"][0]
    return [{"id": q["id"], "of": q["id"], "foot": [q["x"], q["ground"]], "from": 1, "lean": 0.3, "strength": 0.8}]


# (what goes wrong, the shot it is planted in, how, the check that must say so)
PLANTED = [
    ("the arrow stays in the hand after the shot", DUEL, stays_in_hand, "hand_empty_after"),
    ("the arrow starts off the bow", DUEL, arrows(shift("tip", 420)), "leaves_the_hand"),
    ("the arrow flies sideways", DUEL, arrows(lambda a: a.update(a=a["a"] + 0.6)), "points_where_it_flies"),
    ("the arrow dives into the ground", NEAR, arrows(shift("tip", 0, 330)), "reaches_its_mark"),
    ("the arrow is aimed past him", DUEL, arrows(shift("target", 0, -400)), "reaches_its_mark"),
    ("the arm does not move", DUEL, on("arjuna", lambda q: q["hands"].update(B=[q["hands"]["F"][0] - 90, q["hands"]["F"][1]])), "body_does_the_work"),
    ("a hand over the face", GIFT, on("arjuna", lambda q: q["hands"].update(B=q["head"])), "faces_uncovered"),
    ("an arrow through a face", DUEL, on("bhima", lambda q: move(q, -60, 75)), "faces_uncovered"),
    ("the two stand too close", DUEL, on("bhima", lambda q: move(q, -420)), "room_to_act"),
    ("one is turned away", DUEL, on("bhima", lambda q: q.update(dir=-q["dir"])), "face_each_other"),
    ("the camera leaves one out", DUEL, on("bhima", outside), "action_in_the_frame"),
    ("one of them floats", GIFT, on("daksha", lambda q: move(q, 0, -90)), "one_ground"),
    ("the moon jumps to the other side", NEAR, lambda f: f.update(light=[1000, 420]), "light_keeps_its_side"),
    ("one is drawn too big", GIFT, on("daksha", grow), "size_holds"),
    ("no shadow in one shot", NEAR, lambda f: f.update(shadows=[]), "shadows_belong"),
    ("two shadows", BLOW, lambda f: f.update(shadows=f["shadows"] * 2), "shadows_belong"),
    ("a shadow under one who is in the air", ALOFT, lambda f: f.update(shadows=in_shot_shadow(f)), "shadows_belong"),
    ("no shadow under one who stands", ALOFT, on("daksha", lambda q: q.update(aloft=False)), "shadows_belong"),
    ("one takes aim from too near", WAITS, on("bhima", lambda q: move(q, -420)), "room_to_act"),
    ("the one threatened looks away", THREAT, on("arjuna", lambda q: q.update(dir=-q["dir"])), "face_each_other"),
    ("the shadow of someone else", FEET, shadows(lambda s: s.update(of="shiva")), "shadows_belong"),
    ("the shadow falls towards the moon", GIFT, shadows(lambda s: s.update({"from": -s["from"]})), "shadows_belong"),
    ("the shadow slides off the feet", BLOW, shadows(shift("foot", 300)), "shadows_belong"),
    ("the shadow fades", THROW, shadows(lambda s: s.update(strength=0.4)), "shadows_belong"),
    ("the hand lets go of the arrow it draws", DUEL, arrows(shift("tail", 60), "hand"), "hands_hold"),
    ("the arrow lies off the bow", DUEL, arrows(lambda a: a.update(tip=[a["tip"][0], a["tip"][1] + 60]), "hand"), "hands_hold"),
    ("the gift never reaches the other hand", GIFT, lambda f: [shift("mark", 60)(a) for a in f["acts"] if a["mark"]], "hands_hold"),
    ("the blow falls short", BLOW, lambda f: [shift("touch", 60)(a) for a in f["acts"] if a["mark"]], "hands_hold"),
    ("the discus vanishes on its way", THROW, lambda f: f.update(things=[a for a in f["things"] if f["t"] < 11.9]), "reaches_its_mark"),
]


def test_one_who_fills_the_sky_has_no_size_to_keep(said):
    facts = copy.deepcopy(said)
    for f in facts["frames"]:
        if f["shot"] == GIFT:
            on("daksha", lambda q: (grow(q), q.update(vast=True)))(f)
    assert "size_holds" not in failed(facts)


@pytest.mark.parametrize(("shot", "fault", "check"), [p[1:] for p in PLANTED], ids=[p[0] for p in PLANTED])
def test_a_planted_mistake_is_caught(said, shot, fault, check):
    facts = copy.deepcopy(said)
    if check == "light_keeps_its_side":  # both archery shots are in one place: the reverse view is lit from the other side
        for f in facts["frames"]:
            f["light"] = [100, 420] if f["shot"] == DUEL else f["light"]
        for f in facts["frames"]:
            for q in f["figures"]:
                for s in f["shadows"]:
                    if s["id"] == q["id"] and f["shot"] == DUEL:
                        d = q["x"] - 100
                        s.update({"from": 1 if d < 0 else -1, "lean": max(0.3, min(0.6, abs(d) / 900))})
        assert not failed(facts)
    for f in facts["frames"]:
        if f["shot"] == shot:
            fault(f)
    assert check in failed(facts)


def still_film(figures: list[dict], n: int = 60) -> dict:
    """A film of one shot that never changes."""
    frames = [{"t": i / 30, "shot": 0, "figures": figures, "things": [], "acts": [], "shadows": [], "light": None} for i in range(n)]
    return {"fps": 30, "size": [1080, 1920], "shots": [{"t0": 0, "t1": n / 30, "place": "battle", "size": "medium"}], "frames": frames}


def body(name, x, head, **kw) -> dict:
    hands = {"F": [x + 250, 1190], "B": [x - 90, 1350]}
    seen = {"head": head, "r": 60, "box": [head[0] - 80, head[1] - 60, head[0] + 80, 1600]}
    q = dict(id=name, x=x, ground=1600, u=1.14, tall=566, dir=1, head=[x + 34, 1081], r=45.6, chest=[x + 33, 1187], hands=hands, seen=seen)
    return {**q, "holds": {"F": None, "B": None}, "pose": "stand", "aloft": False, **kw}


def in_shot(said, shot):
    return [f for f in said["frames"] if f["shot"] == shot]


def test_a_blade_held_over_someone_never_touches_them(said):
    held = [f for f in in_shot(said, THREAT) if 34.9 <= f["t"] <= 35.6]
    assert held and all(who(f, "bhima")["holds"]["F"] == "sword" for f in held)
    assert all(who(f, "bhima")["hands"]["F"][1] < who(f, "bhima")["head"][1] for f in held)  # the hand is over his own head
    assert not any(a["mark"] for f in in_shot(said, THREAT) for a in f["acts"])


def test_a_blade_goes_up_by_the_elbow_not_at_arms_length(said):
    """Swung up at full stretch, the fist would pass through what the other one holds before him."""
    rising = [who(f, "bhima") for f in in_shot(said, THREAT) if 34.2 <= f["t"] <= 34.9]
    reach = [abs(q["hands"]["F"][0] - q["chest"][0]) / q["u"] for q in rising]
    assert max(reach) < 192


TALL = """
import { bowTo } from './theatre/actions/bow.mjs';
import { player } from './theatre/actions/common.mjs';
import { humanoid } from './theatre/rig/humanoid.mjs';
import * as CAST from './theatre/cast/index.mjs';
const who = { by: player(humanoid(CAST.vishnu), 840, 1430, 1, { flip: true }), to: player(humanoid(CAST.shiva), 455, 1430, 1, {}) };
const crown = (headLast) => { // the nearest the crown's point comes to his chest, and where the head ends
  const b = bowTo({ ...who, how: 'feet', start: 1, down: 2, headLast });
  const c = who.to.rig.point(who.to.rig.plant({ j: {}, root: { x: 455, y: 0, scale: 1 } }, 1430), 'head');
  let near = Infinity;
  for (let t = 1; t < 1.7; t += 0.02) { const p = who.by.rig.point(b.at(t), 'head', [0, -200]); near = Math.min(near, Math.hypot(p[0] - c[0], p[1] - c[1])); }
  return [near, b.at(2.5).j.head];
};
console.log(JSON.stringify([crown(0), crown(60)]));
"""


def test_a_tall_crown_is_bowed_last():
    p = subprocess.run(["node", "--input-type=module", "-e", TALL], cwd=ROOT, capture_output=True, encoding="utf-8")
    assert p.returncode == 0, p.stderr
    (swept, low), (clear, low_too) = json.loads(p.stdout)
    assert clear > swept + 40 and low == low_too


def test_one_in_the_air_casts_no_shadow(said):
    assert all(f["figures"][0]["aloft"] and not f["shadows"] for f in in_shot(said, ALOFT))


def test_a_bow_may_be_held_drawn_until_the_word_that_looses_it(said):
    drawn = [f for f in in_shot(said, WAITS) if 19.2 <= f["t"] < 19.88]
    assert drawn and all(things(f, "hand") for f in drawn), "the arrow stays on the string"
    gaps = [abs(who(f, "arjuna")["hands"]["F"][0] - who(f, "arjuna")["hands"]["B"][0]) for f in drawn]
    assert min(gaps) > 60 and max(gaps) - min(gaps) < 6, "and the bow stays full"
    assert any(things(f, "air") for f in in_shot(said, WAITS) if f["t"] > 19.9)


def test_arrows_rain_from_an_archer_out_of_the_frame(said):
    rain = in_shot(said, RAIN)
    assert len({a["id"] for f in rain for a in things(f, "air")}) >= 8
    assert not any(who(f, "arjuna") for f in rain)


def test_a_sword_that_breaks_leaves_its_hilt_in_the_hand(said):
    held = [(f["t"], who(f, "arjuna")["holds"]["F"]) for f in in_shot(said, BREAKS)]
    assert {k for t, k in held if t < 24.05} == {"sword"} and {k for t, k in held if t > 24.15} == {"hilt"}


def test_what_is_snatched_changes_hands_once(said):
    owners = [a["by"] for f in in_shot(said, TAKES) for a in f["things"] if a["kind"] == "bow"]
    assert owners[0] == "arjuna" and owners[-1] == "bhima"
    assert sum(a != b for a, b in zip(owners, owners[1:], strict=False)) == 1


def test_an_embrace_brings_two_together(said):
    apart = [abs(who(f, "daksha")["x"] - who(f, "arjuna")["x"]) / who(f, "arjuna")["tall"] for f in in_shot(said, HUG)]
    assert apart[0] > 0.45 and apart[-1] < 0.35


def test_a_curse_throws_back_the_one_it_reaches(said):
    head = [who(f, "arjuna")["head"][0] - who(f, "arjuna")["x"] for f in in_shot(said, CURSED)]
    assert head[-1] > head[0] + 40  # he faces left: thrown back is to the right
    marks = [a["mark"] for f in in_shot(said, CURSED) for a in f["acts"] if a.get("mark")]
    assert len(marks) == 1


def test_a_bow_without_an_arrow_and_an_unseen_target_are_reported():
    """A battle as a film once drew it: Brahma draws a bow with no arrow, and when he aims at Vishnu's chest the picture shows neither
    Vishnu nor the weapon (the numbers are that shot's own)."""
    brahma = body("brahma", 330, [547, 659], r=52, pose="shoot", holds={"F": "bow", "B": "kamandalu"})
    brahma["seen"]["r"] = 158
    vishnu = body("vishnu", 860, [1989, 742], dir=-1)
    g = G.gate_action(still_film([brahma, vishnu]))
    assert "no arrow" in g.checks["drawn_bow_has_an_arrow"][1]
    assert not g.checks["action_in_the_frame"][0] and "outside the frame" in g.checks["action_in_the_frame"][1]
    # with the bow in the picture it is Vishnu who is missed
    brahma["hands"]["F"] = [400, 1190]
    assert "at vishnu, who is outside" in G.gate_action(still_film([brahma, vishnu])).checks["action_in_the_frame"][1]


def test_a_face_cut_by_the_edge_is_advice_a_film_may_answer():
    g = G.gate_action(still_film([body("daksha", 100, [10, 700]), body("chandra", 700, [1500, 700])]))
    assert {k for k, (ok, _) in g.checks.items() if not ok} == {"no_half_faces", "everyone_placed_is_seen"} <= G.ADVICE
    g.reasons = {k: "the crowd runs on past both edges of the hall" for k in g.checks}
    assert g.passed
    assert not G.ADVICE & (set(G.gate_action(still_film([])).checks) - {"no_half_faces", "everyone_placed_is_seen"}), "every other action check is strict"


def test_continuity_counts_only_faces_inside_the_frame():
    from sutradhar.gates.film import _on_screen

    still = {"t": 1.0, "subjects": [{"id": "vishnu", "head": [1989, 742], "r": 158}, {"id": "brahma", "head": [547, 659], "r": 158}]}
    assert _on_screen([still], 0, 2, (1080, 1920)) == {"brahma"}


def test_an_arm_reaches_exactly_whichever_way_the_body_faces():
    got = node("""
      import { humanoid } from './theatre/rig/humanoid.mjs'; import { reach, armLength } from './theatre/rig/reach.mjs';
      import { PALM } from './theatre/stage/facts.mjs'; import { posed } from './theatre/stage/puppet.mjs'; import * as CAST from './theatre/cast/index.mjs';
      const out = [];
      for (const who of ['arjuna', 'bhima', 'daksha']) for (const flip of [false, true]) for (const scale of [0.5, 1.3])
        for (const side of ['F', 'B']) for (const pose of ['stand', 'bow', 'kneel']) {
        const rig = humanoid(CAST[who]), p = posed(rig, pose, 1, 500, 1500, scale, { flip }), s = rig.point(p, 'arm' + side), L = armLength(rig, p, side);
        for (const a of [0, 1.2, 2.5, 4]) {
          const at = [s[0] + Math.cos(a) * L * 0.8, s[1] + Math.sin(a) * L * 0.8];
          const h = rig.point(reach(rig, p, side, at), 'hand' + side, PALM); out.push(Math.hypot(h[0] - at[0], h[1] - at[1]));
        }
      }
      console.log(JSON.stringify({ n: out.length, worst: Math.max(...out) }));""")
    assert got["n"] == 288 and got["worst"] < 0.01


def test_no_one_smiles_unless_the_film_asks():
    got = node("""
      import { POSES } from './theatre/rig/poses.mjs';
      console.log(JSON.stringify(Object.entries(POSES).filter(([, p]) => p.face?.smile).map(([n]) => n)));""")
    assert got == []


def test_what_a_film_says_of_itself_is_what_it_draws(said):
    """The dry run and the real canvas give the same facts, so the check sees the viewer's picture."""
    got = node("""
      import fs from 'node:fs'; import film from './tests/fixtures/actions/film.mjs'; import { Composer } from './theatre/stage/compose.mjs';
      const c = new Composer(film, JSON.parse(fs.readFileSync('tests/fixtures/actions/episode.json', 'utf8')));
      console.log(JSON.stringify([18, 200, 275, 351, 440].map((i) => c.facts(i / 30))));""")
    assert got == [said["frames"][i] for i in (18, 200, 275, 351, 440)]


def test_only_a_story_about_the_shadow_gives_it_another_shape(said):
    facts = copy.deepcopy(said)
    for f in facts["frames"]:
        for s in f["shadows"]:
            s.update(of="shiva", story="the hunter's shadow is Shiva's")
    assert not failed(facts)
    got = node("""
      import { drawLit, moonlight } from './theatre/stage/light.mjs'; import { Frame } from './theatre/core/frame.mjs';
      import { posed } from './theatre/stage/puppet.mjs'; import { humanoid } from './theatre/rig/humanoid.mjs';
      import * as CAST from './theatre/cast/index.mjs';
      const fr = new Frame(), rig = humanoid(CAST.bhima), of = humanoid(CAST.shiva);
      const p = posed(rig, 'stand', 0, 500, 1500, 0.8), at = { x: 500, ground: 1500, scale: 0.8 };
      fr.begin(); moonlight(fr, [800, 400]); let said = null;
      try { drawLit(fr, rig, p, { ...at, shadow: { rig: of } }); } catch (e) { said = e.message; }
      drawLit(fr, rig, p, { ...at, shadow: { rig: of, story: 'who he is' } });
      console.log(JSON.stringify({ said, shadow: fr.facts.shadows[0] }));""")
    assert "needs its story" in got["said"] and got["shadow"]["of"] == "shiva" and got["shadow"]["id"] == "bhima"


def test_a_wrong_action_stops_the_run_and_the_render(tmp_path, monkeypatch):
    """A film whose king draws an empty bow goes back to its author, and is never rendered."""
    from conftest import SAMPLE, sample_root

    from sutradhar import film as F
    from sutradhar import pipeline as P
    from sutradhar.run import orchestrator as O

    root = sample_root(tmp_path)
    f = root / "episodes" / SAMPLE / "film.mjs"
    right = "puppet(fr, S.king, 'stand', t, 380, 1560, 1.0, { seed: 1 }"
    text = f.read_text(encoding="utf-8")
    assert text.count(right) == 1
    f.write_text(text.replace(right, "puppet(fr, S.king, 'shoot', t, 380, 1560, 1.0, { seed: 1, hold: { F: 'bow' } }"), encoding="utf-8")
    out = O._picture(O.Ctx(root, SAMPLE, state=None))
    assert out.status == "needs_author" and out.repair and any("no arrow" in x for x in out.failures)
    monkeypatch.setattr(P, "check", lambda *a, **k: [])
    monkeypatch.setattr(F, "render", lambda *a, **k: pytest.fail("a film with a wrong action was rendered"))
    with pytest.raises(RuntimeError, match="drawn_bow_has_an_arrow"):
        P.make(root, SAMPLE, log=lambda *_: None)


def test_an_action_with_no_end_stays_as_it_is():
    """bowTo without `up` stays down, grapple without `press` goes on: no pose is ever without a place."""
    got = node("""
      import { seg } from './theatre/actions/common.mjs';
      console.log(JSON.stringify([seg(5, Infinity, Infinity), seg(5, 4, 4), seg(5, 6, 6)]));""")
    assert got == [0, 1, 0]


def test_a_blow_lands_on_a_frame_the_viewer_sees():
    """Whatever moment a word asks for, the weapon touches its mark in the frame that shows it."""
    got = node("""
      import { strike } from './theatre/actions/index.mjs'; import { player } from './theatre/actions/common.mjs';
      import { TIPS } from './theatre/actions/strike.mjs';
      import { humanoid } from './theatre/rig/humanoid.mjs'; import * as CAST from './theatre/cast/index.mjs';
      const A = humanoid(CAST.arjuna), mark = [700, 900], off = [];
      for (const hit of [2.004, 2.012, 2.015]) {
        const s = strike({ by: player(A, 400, 1500, 1), mark, weapon: 'sword', start: 1, hit, end: 3 });
        const tip = (f) => A.point(s.at(f / 30), 'handF', TIPS.sword);
        const [x, y] = tip(Math.round(hit * 30)); // the frame that says the blow has landed
        off.push(Math.hypot(x - mark[0], y - mark[1]));
      }
      console.log(JSON.stringify(off));""")
    assert max(got) < 25
