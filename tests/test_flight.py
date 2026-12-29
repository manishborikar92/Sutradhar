"""The sky up to the sun, the cliff over the sea, the island and the grove, and those who fly there: each
place fills the picture, a wing cut by the frame gets no light along the cut, and no caption is too wide."""

from __future__ import annotations

import json
import subprocess

import pytest

from sutradhar.paths import ROOT

FRAME = """
const { setFormat, FORMAT } = await import('./theatre/core/format.mjs');
setFormat({ size: %s });
const { Frame, W, H } = await import('./theatre/core/frame.mjs');
const { view } = await import('./theatre/stage/camera.mjs');
const { seaCliff } = await import('./theatre/sets/seacliff.mjs');
const { sunSky } = await import('./theatre/sets/sunsky.mjs');
const { lankaIsle, ashokaGrove } = await import('./theatre/sets/lanka.mjs');
const { nearSun } = await import('./theatre/sets/nearsun.mjs');
const { hermitage } = await import('./theatre/sets/hermitage.mjs');
const { heavenWar } = await import('./theatre/sets/heavenwar.mjs');
const { forge } = await import('./theatre/sets/forge.mjs');
const { wideSky } = await import('./theatre/sets/widesky.mjs');
const { ghats } = await import('./theatre/sets/ghats.mjs');
const { seaShore, underSea, dryBed, shoals } = await import('./theatre/sets/seashore.mjs');
const { seaCity, seaPalace } = await import('./theatre/sets/seacity.mjs');
const { brahmaHall, brahmaEdge } = await import('./theatre/sets/brahmaloka.mjs');
const { ageLand } = await import('./theatre/sets/ageland.mjs');
const { riverTerrace } = await import('./theatre/sets/riverterrace.mjs');
const { bedChamber } = await import('./theatre/sets/bedchamber.mjs');
const SETS = {
  cliff: (fr, t) => seaCliff(fr, t, { ground: H * 0.75 }), cave: (fr, t) => seaCliff(fr, t, { ground: H * 0.75, cave: W * 0.4, gold: 1 }),
  sky: (fr, t) => sunSky(fr, t, {}), falling: (fr, t) => sunSky(fr, t, { heat: 0.4, rise: -0.4 }), fire: (fr, t) => sunSky(fr, t, { heat: 1, bank: null }),
  isle: (fr, t) => lankaIsle(fr, t, {}), grove: (fr, t) => ashokaGrove(fr, t, { ground: H * 0.75 }), sun: (fr, t) => nearSun(fr, t, {}),
  hermitage: (fr, t) => hermitage(fr, t, {}), river: (fr, t) => hermitage(fr, t, { hour: 'evening', home: null }),
  waiting: (fr, t) => hermitage(fr, t, { hour: 'night' }), firstlight: (fr, t) => hermitage(fr, t, { hour: 'dawn' }), war: (fr, t) => heavenWar(fr, t, {}),
  heaven: (fr, t) => heavenWar(fr, t, { mood: 'peace', ground: null }), forge: (fr, t) => forge(fr, t, {}),
  dusk: (fr, t) => wideSky(fr, t, {}), earth: (fr, t) => wideSky(fr, t, { hour: 'dawn', ground: null, earth: H * 0.5 }),
  sea: (fr, t) => wideSky(fr, t, { hour: 'fire', ground: null, sea: H * 0.62 }),
  ghats: (fr, t) => ghats(fr, t, {}), step: (fr, t) => ghats(fr, t, { step: H * 0.8 }),
  shore: (fr, t) => seaShore(fr, t, {}), under: (fr, t) => underSea(fr, t, {}), deep: (fr, t) => underSea(fr, t, { top: null }),
  city: (fr, t) => seaCity(fr, t, {}), drowned: (fr, t) => seaCity(fr, t, { hour: 'night', lost: true }),
  palace: (fr, t) => seaPalace(fr, t, {}), ruin: (fr, t) => seaPalace(fr, t, { hour: 'night', lost: true }),
  lotus: (fr, t) => brahmaHall(fr, t, {}), rim: (fr, t) => brahmaEdge(fr, t, { days: 0.3 }),
  krita: (fr, t) => ageLand(fr, t, { age: 0.5 }), kali: (fr, t) => ageLand(fr, t, { age: 3.5 }), turning: (fr, t) => ageLand(fr, t, { age: 1.95 }),
  terrace: (fr, t) => riverTerrace(fr, t, {}), dimmed: (fr, t) => riverTerrace(fr, t, { dim: 1, pillar: null }),
  chamber: (fr, t) => bedChamber(fr, t, {}), visited: (fr, t) => bedChamber(fr, t, { light: 1 }),
  dry: (fr, t) => dryBed(fr, t, {}), shoals: (fr, t) => shoals(fr, t, {}),
};
const shot = (draw, cam = {}, t = 1) => {
  const fr = new Frame(); fr.begin(); fr.cam = { x: W / 2, y: H / 2, zoom: 1, ...cam };
  fr.ctx.fillStyle = '#ff00ff'; fr.ctx.fillRect(0, 0, W, H); view(fr.ctx, fr.cam, 1);
  draw(fr, t); return fr;
};
const pixels = (fr) => fr.ctx.getImageData(0, 0, W, H).data;
"""


def node(size: list[int], code: str):
    p = subprocess.run(["node", "--input-type=module", "-e", FRAME % json.dumps(size) + code], cwd=ROOT, capture_output=True, encoding="utf-8")
    assert p.returncode == 0, p.stderr[-1500:]
    return json.loads(p.stdout)


@pytest.mark.parametrize("size", [[1080, 1920], [1920, 1080]], ids=["tall", "wide"])
def test_each_place_fills_the_picture_wherever_the_camera_goes(size):
    bare = node(
        size,
        """
      const out = {}, dx = W * 0.17, dy = H * 0.08;
      const cams = { still: {}, left: { x: W / 2 - dx, y: H / 2 - dy }, right: { x: W / 2 + dx, y: H / 2 + dy }, out: { zoom: 0.9 } };
      for (const [place, draw] of Object.entries(SETS)) for (const [name, cam] of Object.entries(cams)) {
        const d = pixels(shot(draw, cam)); let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] > 240 && d[i + 1] < 15 && d[i + 2] > 240) n++;
        out[`${place} ${name}`] = n;
      }
      console.log(JSON.stringify(out));""",
    )
    assert bare == dict.fromkeys(bare, 0)


def test_a_wing_cut_by_the_frame_is_not_lit_along_the_cut():
    """Where the frame cuts a wide wing is not an edge of it: the last columns look like those beside them."""
    edge = node(
        [1080, 1920],
        """
      const { creature } = await import('./theatre/stage/puppet.mjs');
      const { jatayuFlies } = await import('./theatre/cast/index.mjs');
      const fr = shot((f) => { f.lit = { at: [1000, 200], rim: '#ffffff', shade: [0, 0, 0], warm: 0 }; f.ctx.fillStyle = '#000'; f.ctx.fillRect(0, 0, W, H);
        creature(f, jatayuFlies(), { t: 0 }, { x: 500, ground: 960, scale: 1.75, aloft: true }); });
      const d = pixels(fr), pale = (x) => {
        let n = 0; for (let y = 0; y < H; y++) { const i = (y * W + x) * 4; if (Math.min(d[i], d[i + 1], d[i + 2]) > 235) n++; }
        return n; };
      let inside = 0; for (let x = 960; x < 1060; x++) inside = Math.max(inside, pale(x));
      let body = 0; for (let y = 0; y < H; y++) { const i = (y * W + W - 1) * 4; if (d[i] + d[i + 1] + d[i + 2] > 60) body++; }
      console.log(JSON.stringify({ last: pale(W - 3), inside, body }));""",
    )
    assert edge["body"] > 50, "the wing must reach the frame's edge for this to say anything"
    assert edge["last"] <= edge["inside"] + 5, edge


def test_a_caption_too_wide_for_one_line_is_set_in_two():
    row = "और ये गिद्ध था सम्पाति, जटायु का बड़ा भाई।"
    ink = node(
        [1080, 1920],
        """
      const { caption } = await import('./theatre/stage/captions.mjs');
      const fr = shot((f) => { f.ctx.setTransform(1, 0, 0, 1, 0, 0); f.ctx.fillStyle = '#000'; f.ctx.fillRect(0, 0, W, H);
        caption(f.ctx, { lines: [ROW] }, 1); });
      const d = pixels(fr); let x0 = W, x1 = 0, y0 = H, y1 = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4] > 200) {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      console.log(JSON.stringify({ w: x1 - x0, h: y1 - y0, max: FORMAT.captions.max_line_width }));""".replace("ROW", json.dumps(row)),
    )
    assert ink["w"] <= ink["max"]
    assert ink["h"] > 100, "one line only"


def test_a_bird_is_a_subject_a_thumbnail_can_frame():
    birds = node(
        [1080, 1920],
        """
      const { creature } = await import('./theatre/stage/puppet.mjs');
      const { sampatiStands, jatayuFlies } = await import('./theatre/cast/index.mjs');
      const fr = shot((f) => { f.lit = { at: [1000, 200], rim: '#ffffff', shade: [0, 0, 0], warm: 0 };
        creature(f, sampatiStands(), { t: 0 }, { x: 300, ground: 1400, scale: 1 });
        creature(f, jatayuFlies(), { t: 0 }, { x: 760, ground: 700, scale: 1, aloft: true }); });
      console.log(JSON.stringify(fr.subjects));""",
    )
    assert [b["id"] for b in birds] == ["sampati", "jatayu"]
    for b in birds:
        x0, y0, x1, y1 = b["box"]
        assert b["key"] and x0 < b["headC"][0] < x1 and y0 < b["headC"][1] - b["headR"]
        assert 380 < y1 - y0 < 800, b
    assert abs(birds[0]["box"][3] - 1400) < 40, "a standing bird reaches the ground"


def test_the_bull_is_seen_to_be_vishnu_and_the_three_cities_can_become_one():
    """The bull says whose shape it is, all of it in the frame; joined, the cities stand on one another, each lord on his own."""
    seen = node(
        [1080, 1920],
        """
      const { creature } = await import('./theatre/stage/puppet.mjs');
      const { vishnuBull } = await import('./theatre/cast/index.mjs');
      const { threeAsOne, round } = await import('./theatre/props/cities.mjs');
      const fr = shot((f) => { wideSky(f, 1, {}); creature(f, vishnuBull(), { t: 0 }, { x: 460, ground: 1500, scale: 1.4 }); });
      const at = (join) => { const y = {}; shot((f) => {
          f.ctx.setTransform(1, 0, 0, 1, 540, 1200);
          const from = round(0.1, { at: [0, 0], rx: 200, ry: 100, s: 0.4 });
          const lords = (k) => { const m = f.ctx.getTransform(); y[k] = [Math.round(m.e), Math.round(m.f)]; };
          threeAsOne(f, f.ctx, 0.8, 1, { join, from, lords });
        });
        return y; };
      console.log(JSON.stringify({ who: fr.subjects.map((q) => q.id), apart: at(0), one: at(1) }));""",
    )
    assert seen["who"] == ["vishnu"]
    apart, one = (list(seen[k].values()) for k in ("apart", "one"))
    assert len({x for x, _ in one}) == 1 and one[0][1] < one[1][1] < one[2][1], "gold over silver over iron, in one line"
    assert len({x for x, _ in apart}) == 3
