"""The moon and the places it lights: the shore, the river's mouth, the terrace, the open sky, the hall and
the fields fill the picture, whatever its shape; the lit side of the disc is the one the sky shows."""

from __future__ import annotations

import json
import subprocess

import pytest

from sutradhar.paths import ROOT

FRAME = """
const { setFormat } = await import('./theatre/core/format.mjs');
setFormat({ size: %s });
const { Frame, W, H } = await import('./theatre/core/frame.mjs');
const { view } = await import('./theatre/stage/camera.mjs');
const { nightSea, riverMouth } = await import('./theatre/sets/nightsea.mjs');
const { starTerrace, openSky } = await import('./theatre/sets/starterrace.mjs');
const { sacrificeHall } = await import('./theatre/sets/sacrificehall.mjs');
const { farmland } = await import('./theatre/sets/farmland.mjs');
const { moonDisc } = await import('./theatre/props/moon.mjs');
const SETS = {
  sea: (fr, t) => nightSea(fr, t, {}), temple: (fr, t) => nightSea(fr, t, { temple: 1 }), river: (fr, t) => riverMouth(fr, t, {}),
  terrace: (fr, t) => starTerrace(fr, t, {}), sky: (fr, t) => openSky(fr, t, { turn: 0.1 * t }), stars: (fr, t) => openSky(fr, t, { ground: null }),
  hall: (fr, t) => sacrificeHall(fr, t, { anger: 0.5 }), green: (fr, t) => farmland(fr, t, {}), dry: (fr, t) => farmland(fr, t, { wilt: 1 }),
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


def test_every_place_says_where_its_light_is():
    lights = node([1080, 1920], "console.log(JSON.stringify(Object.fromEntries(Object.entries(SETS).map(([k, d]) => [k, shot(d).lit?.at ?? null]))));")
    assert all(lights.values()), lights


def test_the_moon_grows_from_the_right_and_wanes_to_the_left():
    lit = node(
        [1080, 1920],
        """
      const moon = (phase) => shot((fr) => { fr.ctx.translate(540, 900); moonDisc(fr, fr.ctx, 200, phase, { glow: 0, beads: false }); });
      const share = (phase) => { const d = pixels(moon(phase)), out = [0, 0];
        for (let y = 700; y < 1100; y += 2) for (let x = 340; x < 740; x += 2) {
          const i = (y * W + x) * 4; if (d[i] > 150 && d[i + 1] > 130) out[x < 540 ? 0 : 1]++; }
        return out.map((n) => n / 15708); };
      console.log(JSON.stringify(Object.fromEntries([0, 0.25, 0.5, 0.75, 1.25].map((p) => [p, share(p)]))));""",
    )
    assert max(lit["0"]) < 0.02 and min(lit["0.5"]) > 0.9
    assert lit["0.25"][0] < 0.05 and lit["0.25"][1] > 0.9 and lit["1.25"] == lit["0.25"]
    assert lit["0.75"][0] > 0.9 and lit["0.75"][1] < 0.05


def test_no_moon_leaves_no_road_on_the_water():
    road = node(
        [1080, 1920],
        """
      const changed = (o) => { const [a, b] = [o, { ...o, road: false }].map((q) => pixels(shot((fr, t) => nightSea(fr, t, q)))); let n = 0;
        for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 8) n++; return n; };
      console.log(JSON.stringify({ full: changed({}), away: changed({ disc: false }), new: changed({ phase: 0 }) }));""",
    )
    assert road["full"] > 5000 and road["away"] == road["new"] == 0
