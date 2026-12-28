"""The cast: every character recognisable, unlike any other, and the same in every film."""

from __future__ import annotations

import json
import shutil
import subprocess

import pytest
from conftest import SAMPLE

from sutradhar import film
from sutradhar.gates import gate_cast
from sutradhar.paths import ROOT

NODE = pytest.mark.skipif(shutil.which("node") is None or not (ROOT / "node_modules" / "@napi-rs" / "canvas").exists(), reason="node and npm packages needed")

# Daksha and Brahma as they were first drawn: white hair and beard, the same tiered gold crown and
# red plume, a red sash over a saffron dhoti. A viewer could not tell them apart.
FIRST_DAKSHA = {
    "id": "daksha-as-first-drawn",
    "about": "Daksha",
    "marks": ["white hair", "white beard"],
    "skin": "#c99868",
    "hair": {"color": "#e8e2d4"},
    "face": {"moustache": 1.8, "tilak": "lines", "beard": {"color": "#efe8da"}},
    "crown": {"type": "tiered", "tiers": 5, "plume": "#c8402c"},
    "garment": {"color": "#d9822b", "border": "#e2b13a", "pleat": "#e2b13a", "dots": "#8f2f1a"},
    "sash": "#8f2f1a",
    "build": {"chest": 1.1, "waist": 1.24, "limb": 1.04},
}
FIRST_BRAHMA = {
    "id": "brahma-as-first-drawn",
    "about": "Brahma",
    "marks": ["white hair", "white beard"],
    "skin": "#d98a4a",
    "hair": {"color": "#efe8da"},
    "face": {"tilak": "namam", "beard": {"color": "#f3eee0"}},
    "crown": {"type": "tiered", "tiers": 6, "color": "#f0c44c", "plume": "#e86a4a"},
    "garment": {"color": "#efc04a", "border": "#c8402c", "pleat": "#c8402c", "length": 176, "flare": 1.1},
    "sash": "#c8402c",
    "build": {"chest": 1.1, "waist": 1.18},
}


def _report(figures=None, pairs=None, puppets=None) -> dict:
    fig = {"id": "a", "crowd": False, "kin": None, "about": "who", "marks": ["x", "y"], "unknown": [], "undrawn": [], "fingerprint": "f", "locked": "f"}
    rep = {"figures": figures or [fig], "pairs": pairs or []}
    if puppets is not None:
        rep["puppets"] = puppets
    return rep


# ------------------------------------------------------------------ the gate's rules


def test_a_puppet_changed_inside_a_film_is_not_cast_from_the_library():
    g = gate_cast(_report(puppets=[{"id": "a", "canon": False, "why": "a differs from its design (crown)"}]))
    assert not g.passed and "cast_from_library" in g.failures()[0]


def test_a_recurring_character_keeps_its_locked_design():
    fig = {**_report()["figures"][0], "fingerprint": "new"}
    g = gate_cast(_report(figures=[fig]))
    assert [k for k, (ok, _) in g.checks.items() if not ok] == ["designs_locked"]


def test_a_named_character_says_who_it_is_and_carries_its_marks():
    fig = {**_report()["figures"][0], "about": "", "marks": ["four faces"], "undrawn": ["four faces"]}
    g = gate_cast(_report(figures=[fig]))
    assert {k for k, (ok, _) in g.checks.items() if not ok} == {"characters_described", "characters_marked", "marks_drawn"}


def test_an_extra_needs_no_marks():
    fig = {**_report()["figures"][0], "crowd": True, "marks": []}
    assert gate_cast(_report(figures=[fig])).passed


def test_look_alikes_are_named_with_what_they_share():
    pair = {"a": "a", "b": "b", "head": 0.9, "figure": 0.7, "score": 0.82, "shared": ["white beard", "tiered crown"], "kin": False, "ok": False}
    g = gate_cast(_report(pairs=[pair]))
    assert not g.passed
    assert "a and b" in g.failures()[0] and "white beard, tiered crown" in g.failures()[0]


# ------------------------------------------------------------------ the library and the films


@NODE
def test_the_library_has_no_two_characters_alike():
    rep = film.library(ROOT)
    g = gate_cast(rep, "library")
    assert g.passed, g.failures()
    named = [f for f in rep["figures"] if not f["crowd"]]
    assert {"daksha", "brahma", "shiva", "chandra", "rohini", "dharma"} <= {f["id"] for f in named}


@NODE
def test_daksha_and_brahma_as_first_drawn_are_caught():
    rep = film.library(ROOT, [FIRST_DAKSHA, FIRST_BRAHMA])
    pair = next(p for p in rep["pairs"] if {p["a"], p["b"]} == {FIRST_DAKSHA["id"], FIRST_BRAHMA["id"]})
    assert not pair["ok"]
    assert {"white beard", "white hair", "tiered crown"} <= set(pair["shared"])
    # and the redesigned pair is far apart
    now = next(p for p in rep["pairs"] if {p["a"], p["b"]} == {"daksha", "brahma"})
    assert now["ok"] and now["score"] < pair["score"] - 0.1


@NODE
def test_a_mark_the_rig_does_not_draw_is_caught():
    claims = {**FIRST_BRAHMA, "id": "claims-four-faces", "marks": ["four faces", "white beard"]}
    rep = film.library(ROOT, [claims])
    fig = next(f for f in rep["figures"] if f["id"] == "claims-four-faces")
    assert fig["undrawn"] == ["four faces"]


@NODE
def test_only_forms_of_one_person_and_extras_of_one_kin_may_resemble():
    code = (
        "import { mayResemble } from './theatre/cast/likeness.mjs';"
        "const c = (id, kin) => ({ id, ...(kin ? { kin, crowd: true } : {}) });"
        "console.log(JSON.stringify([[c('bhima'), c('bhimaVana')], [c('bhimaVana'), c('bhimaLast')], [c('vanara0', 'vanara'), c('vanara1', 'vanara')],"
        "[c('villager'), c('villager-woman')], [c('nala'), c('nakula')],"
        "[c('vanara0', 'vanara'), c('riksha0', 'riksha')]].map(([a, b]) => mayResemble(a, b))));"
    )
    out = subprocess.run(["node", "--input-type=module", "-e", code], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    assert json.loads(out) == [True, True, True, False, False, False]


@NODE
def test_the_canon_refuses_two_designs_under_one_id():
    code = (
        "import { character } from './theatre/cast/canon.mjs';"
        "character({ id: 'x', skin: '#000000' });"
        "try { character({ id: 'x', skin: '#ffffff' }); console.log('accepted'); } catch (e) { console.log('refused'); }"
    )
    out = subprocess.run(["node", "--input-type=module", "-e", code], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    assert out.strip() == "refused"


@NODE
def test_the_sample_film_casts_from_the_library(sample):
    from sutradhar.pipeline import cast_gate

    g, rep = cast_gate(sample, SAMPLE)
    assert g.passed, g.failures()
    assert {p["id"] for p in rep["puppets"]} == {"yudhishthira", "bhima", "daksha"}


@NODE
def test_a_film_that_redraws_a_character_fails_the_cast_gate(sample):
    from sutradhar.pipeline import cast_gate

    f = sample / "episodes" / SAMPLE / "film.mjs"
    redrawn = "humanoid({ ...CAST.daksha, crown: { type: 'tiered', tiers: 5 } })"
    f.write_text(f.read_text(encoding="utf-8").replace("humanoid(CAST.daksha)", redrawn), encoding="utf-8")
    g, rep = cast_gate(sample, SAMPLE)
    assert not g.passed
    off = next(p for p in rep["puppets"] if p["id"] == "daksha")
    assert not off["canon"] and "crown" in off["why"]
    assert "cast_from_library" in json.dumps(g.as_dict())


@NODE
def test_shivas_serpent_hood_shows_in_every_pose():
    # Vasuki is drawn by the rig from Shiva's design: the coil and tail with the torso, the hood as a
    # part above the head and the far arm, so no pose, either way round, may hide it
    code = (
        "import { createCanvas } from '@napi-rs/canvas';"
        "import { humanoid } from './theatre/rig/humanoid.mjs';"
        "import { POSES } from './theatre/rig/poses.mjs';"
        "import { shiva } from './theatre/cast/puranas.mjs';"
        "const rig = humanoid(shiva), ids = rig.parts.map((p) => p.id), hidden = [];"
        "const px = (pose, hide) => { const cv = createCanvas(600, 900), ctx = cv.getContext('2d');"
        "  rig.draw(ctx, pose, { hide: new Set(hide) }); return ctx.getImageData(0, 0, 600, 900).data; };"
        "for (const [name, p] of Object.entries(POSES)) for (const flip of [false, true]) {"
        "  const pose = rig.plant({ ...p, root: { x: 300, y: 0, scale: 1, flip } }, 860);"
        "  const hood = px(pose, ids.filter((i) => i !== 'hood')), all = px(pose, []);"
        "  let n = 0, seen = 0;"
        "  for (let i = 0; i < hood.length; i += 4) if (hood[i + 3] > 250) { n++;"
        "    if (Math.abs(hood[i] - all[i]) + Math.abs(hood[i + 1] - all[i + 1]) + Math.abs(hood[i + 2] - all[i + 2]) < 12) seen++; }"
        "  if (!n || seen / n < 0.9) hidden.push(`${name}${flip ? ' flipped' : ''}: ${n ? Math.round(100 * seen / n) : 0}% seen`);"
        "}"
        "console.log(JSON.stringify(hidden));"
    )
    out = subprocess.run(["node", "--input-type=module", "-e", code], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    assert json.loads(out) == [], "the serpent's hood is hidden in these poses"


@NODE
def test_the_dog_stands_on_its_paws_standing_sitting_and_trotting():
    # a pose whose near paws are not on one ground makes the animal float when it is planted
    code = """
import { dog, DOG, trot } from './theatre/cast/index.mjs';
const rig = dog(), paws = ['FL', 'FR', 'BL', 'BR'];
console.log(JSON.stringify([DOG.stand, DOG.sit, trot(0), trot(0.5)].map((p) => {
  const q = rig.plant({ ...p, root: { ...(p.root || {}), x: 0, y: 0, scale: 1 } }, 0);
  return paws.map((n) => rig.point(q, `l${n}`, [n[0] === 'B' ? -10 : 1, 75])[1]);
})));
"""
    out = subprocess.run(["node", "--input-type=module", "-e", code], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    for ys in json.loads(out):
        front, back = max(ys[:2]), max(ys[2:])
        assert abs(front - back) < 16, ys
