"""The forest clearing is painted in layers of depth that fill the picture, whatever its shape."""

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
const { forest, canopy, nearLeaves } = await import('./theatre/sets/forest.mjs');
const shot = (cam, t = 1, opts = {}) => {
  const fr = new Frame(); fr.begin(); fr.cam = { x: W / 2, y: H / 2, zoom: 1, ...cam };
  fr.ctx.fillStyle = '#ff00ff'; fr.ctx.fillRect(0, 0, W, H); view(fr.ctx, fr.cam, 1);
  forest(fr, t, opts); return fr;
};
const pixels = (fr) => fr.ctx.getImageData(0, 0, W, H).data;
"""


def node(size: list[int], code: str):
    p = subprocess.run(["node", "--input-type=module", "-e", FRAME % json.dumps(size) + code], cwd=ROOT, capture_output=True, encoding="utf-8")
    assert p.returncode == 0, p.stderr[-1500:]
    return json.loads(p.stdout)


@pytest.mark.parametrize("size", [[1080, 1920], [1920, 1080]], ids=["tall", "wide"])
def test_the_forest_fills_the_picture_wherever_the_camera_goes(size):
    bare = node(
        size,
        """
      const out = {}, dx = W * 0.17, dy = H * 0.08;
      const cams = { still: {}, left: { x: W / 2 - dx, y: H / 2 - dy }, right: { x: W / 2 + dx, y: H / 2 + dy },
        out: { zoom: 0.9 }, close: { zoom: 1.6 } };
      for (const [name, cam] of Object.entries(cams)) {
        const d = pixels(shot(cam)); let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] > 240 && d[i + 1] < 15 && d[i + 2] > 240) n++;
        out[name] = n;
      }
      console.log(JSON.stringify(out));""",
    )
    assert bare == dict.fromkeys(bare, 0)


def test_near_layers_slide_past_far_ones():
    moved = node(
        [1080, 1920],
        """
      const { DEPTHS } = await import('./theatre/sets/forest.mjs');
      const { toScreen } = await import('./theatre/stage/camera.mjs');
      const cam = { x: W / 2 + 100, y: H / 2, zoom: 1 };
      console.log(JSON.stringify(DEPTHS.map((d) => Math.round(W / 2 - toScreen(cam, [W / 2, H / 2], d)[0]))));""",
    )
    assert moved == sorted(moved) and moved[0] < 10 and moved[-1] > 100 and len(set(moved)) == len(moved) >= 6


def test_a_puppet_in_the_forest_stands_in_its_moonlight():
    at = node([1080, 1920], "console.log(JSON.stringify([shot({}, 1, { moon: [300, 400] }).lit.at, shot({}).facts.light]));")
    assert at[0] == [300, 400] and at[1]


def test_the_same_moment_is_the_same_picture_in_any_order():
    same = node(
        [1080, 1920],
        """
      const { createHash } = await import('node:crypto');
      const h = (fr) => createHash('sha256').update(pixels(fr)).digest('hex');
      const draw = (t, opts) => { const fr = shot({}, t, opts); canopy(fr, t); nearLeaves(fr, t); return h(fr); };
      const a = draw(1, {}); for (let k = 0; k < 6; k++) draw(k, { moon: [200 + 90 * k, 400], cliff: 700 });
      console.log(JSON.stringify([a === draw(1, {}), a !== draw(2, {})]));""",
    )
    assert same == [True, True]
