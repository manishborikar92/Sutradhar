"""Before a film is drawn, its key scenes are staged two or three ways and tried as quick stills;
the best is picked by looking, with the reason."""

from __future__ import annotations

import shutil

import pytest
import yaml
from conftest import SAMPLE
from PIL import Image

from sutradhar import staging as ST
from sutradhar import timing
from sutradhar.paths import episode_dir

ONE = """import {{ humanoid }} from '../../../theatre/rig/humanoid.mjs';
import {{ film, chain }} from '../../../theatre/film.mjs';
import {{ shoot }} from '../../../theatre/stage/direct.mjs';
import {{ puppet }} from '../../../theatre/stage/puppet.mjs';
import {{ farmland }} from '../../../theatre/sets/farmland.mjs';
import * as CAST from '../../../theatre/cast/index.mjs';
const {{ plates, plate }} = chain();
plate(0, {{ place: 'forest', on: [540, 1500, {k}] }}, (fr, t, S, sh) => {{
  shoot(fr, sh, t);
  farmland(fr, t, {{ ground: 1500 }});
  puppet(fr, S.king, 'stand', t, {x}, 1500, {k}, {{ seed: 1 }});
}});
export default film({{ seed: 7, plates, cast: () => ({{ king: humanoid(CAST.yudhishthira) }}) }});
"""


def option(i, idea, at=(1.0, 2.0)):
    return {"id": i, "idea": idea, "file": f"staging/{i}.mjs", "at": list(at)}


def plan(root, scenes, **more):
    e = episode_dir(root, SAMPLE)
    (e / "02_staging.yaml").write_text(yaml.safe_dump({"scenes": scenes} | more, allow_unicode=True), encoding="utf-8")


@pytest.fixture
def tried(sample):
    d = episode_dir(sample, SAMPLE) / "staging"
    d.mkdir()
    for name, x, k in (("far", 300, 0.5), ("near", 540, 1.1), ("left", 200, 0.9), ("right", 800, 0.9)):
        (d / f"{name}.mjs").write_text(ONE.format(x=x, k=k), encoding="utf-8")
    beats = timing.beats(episode_dir(sample, SAMPLE))
    a, b = beats[0], beats[-1]
    plan(sample, [
        {"beat": a.beat, "options": [option("far", "he is tiny under the sky, so the road ahead looks endless"),
            option("near", "his face fills the frame, so we meet him before his errand"),
        ], "pick": "", "why": ""},
        {"beat": b.beat, "options": [
            option("left", "he stands at the edge, about to walk out of the story", (b.t + 0.5,)),
            option("right", "he has crossed the frame, so the journey reads as done", (b.t + 0.5,)),
        ], "pick": "", "why": ""},
    ])  # fmt: skip
    return sample


def test_the_options_are_drawn_side_by_side_from_their_own_files(tried):
    g = ST.gate(tried, SAMPLE)
    assert g.passed, g.failures()
    sheet = ST.draw(tried, SAMPLE)
    assert Image.open(sheet).width > 400 and ST.drawn(tried, SAMPLE)
    f = episode_dir(tried, SAMPLE) / "staging" / "near.mjs"
    f.write_text(f.read_text(encoding="utf-8").replace("540, 1500, 1.1", "600, 1500, 1.1"), encoding="utf-8")
    assert not ST.drawn(tried, SAMPLE), "a changed option is drawn again"


def test_a_pick_is_made_by_looking_and_says_why(tried):
    ST.draw(tried, SAMPLE)
    assert "far" in ST.undecided(tried, SAMPLE)[0]
    s = ST.load(tried, SAMPLE)
    scenes = [x.model_dump() for x in s.scenes]
    for x, pick in zip(scenes, ("near", "left"), strict=True):
        x["pick"], x["why"] = pick, "his eyes are readable on a phone and the far one is not"
    scenes[1]["why"] = "nicer"
    plan(tried, scenes)
    assert len(ST.undecided(tried, SAMPLE)) == 1
    scenes[1]["why"], scenes[1]["pick"] = "it leaves room for the sage to enter from the right", "middle"
    plan(tried, scenes)
    assert "middle" in ST.undecided(tried, SAMPLE)[0]
    scenes[1]["pick"] = "right"
    plan(tried, scenes)
    assert ST.undecided(tried, SAMPLE) == [] and ST.drawn(tried, SAMPLE), "picking does not ask for new stills"


def change(root, f):
    s = [x.model_dump() for x in ST.load(root, SAMPLE).scenes]
    f(s)
    plan(root, s)
    return ST.gate(root, SAMPLE)


@pytest.mark.parametrize(
    "f, check",
    [
        (lambda s: s.pop(), "key_scenes_tried"),
        (lambda s: s[0]["options"].pop(), "two_or_three_ways"),
        (lambda s: s[0].update(beat="no such beat"), "scenes_are_beats"),
        (lambda s: s[0]["options"][0].update(file="staging/none.mjs"), "options_written"),
        (lambda s: s[0]["options"][0].update(at=[23.9]), "tried_inside_the_beat"),
        (lambda s: s[0]["options"][1].update(idea=s[0]["options"][0]["idea"]), "ideas_differ"),
        (lambda s: s[0]["options"][1].update(file=s[0]["options"][0]["file"]), "ideas_differ"),
    ],
)
def test_a_trial_that_tries_nothing_is_refused(tried, f, check):
    g = change(tried, f)
    assert not g.checks[check][0], g.failures()


def test_two_options_that_draw_the_same_picture_are_no_choice(tried):
    d = episode_dir(tried, SAMPLE) / "staging"
    shutil.copy(d / "far.mjs", d / "near.mjs")
    (d / "near.mjs").write_text((d / "near.mjs").read_text(encoding="utf-8") + "// the same again\n", encoding="utf-8")
    ST.draw(tried, SAMPLE)
    assert "same picture" in ST.undecided(tried, SAMPLE)[0]
