"""The first shore, the inside of the earth, the sky above the clouds and the temple courtyard are painted
in layers of depth that fill the picture, whatever its shape; the column of fire is the light in them."""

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
const P = await import('./theatre/sets/pillar.mjs');
const { courtyard } = await import('./theatre/sets/courtyard.mjs');
const { fireColumn } = await import('./theatre/props/column.mjs');
const SETS = {
  dark: (fr, t) => P.firstNight(fr, t, {}), lit: (fr, t) => P.firstNight(fr, t, { fire: 1 }),
  earth: (fr, t) => P.underEarth(fr, t, { down: 5000 * t }), sky: (fr, t) => P.highSky(fr, t, { up: 5000 * t }),
  falling: (fr, t) => P.highSky(fr, t, { up: -5000 * t }), court: (fr, t) => courtyard(fr, t, {}),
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
      for (const [place, draw] of Object.entries(SETS)) for (const [name, cam] of Object.entries(cams)) for (const t of [0.07, 1.31]) {
        const d = pixels(shot(draw, cam, t)); let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] > 240 && d[i + 1] < 15 && d[i + 2] > 240) n++;
        out[`${place} ${name} ${t}`] = n;
      }
      console.log(JSON.stringify(out));""",
    )
    assert bare == dict.fromkeys(bare, 0)


def test_the_column_is_the_light_once_it_stands():
    lights = node(
        [1080, 1920],
        "console.log(JSON.stringify(Object.fromEntries(Object.entries(SETS).map(([k, d]) => [k, shot(d).lit?.at ?? shot(d).facts?.light ?? null]))));",
    )
    assert all(lights.values()), lights


def test_the_rising_column_comes_to_a_point_and_stands_on_its_foot():
    ends = node(
        [1080, 1920],
        """
      const lit = (rise) => { // the fire alone, how many of its pixels lie in each row
        const fr = shot((f, t) => fireColumn(f, f.ctx, 540, t, { w: 160, foot: 1300, rise, glow: 0 })), d = pixels(fr), rows = [];
        for (let y = 0; y < H; y += 10) { let n = 0; for (let x = 0; x < W; x++) { const i = (y * W + x) * 4;
          if (d[i] > 200 && d[i + 2] < 200) n++; } rows.push(n); }
        const top = rows.findIndex((n) => n > 0); return { top: top * 10, atTop: rows[top], below: rows[top + 45] ?? 0, under: rows[145] };
      };
      console.log(JSON.stringify({ none: lit(0).top, half: lit(0.5), whole: lit(1).top }));""",
    )
    assert ends["none"] < 0 and ends["whole"] == 0
    half = ends["half"]
    assert 200 < half["top"] < 900 and half["atTop"] < 40 < half["below"] and half["under"] == 0


def test_a_figure_seen_dark_keeps_its_own_outline():
    """What it wears is in the dark shape too: nothing appears round it when the light comes on it."""
    out = node(
        [1080, 1920],
        """
      const { humanoid } = await import('./theatre/rig/humanoid.mjs');
      const { drawDark } = await import('./theatre/stage/light.mjs');
      const { player, put, poseOf } = await import('./theatre/actions/common.mjs');
      const CAST = await import('./theatre/cast/index.mjs');
      const rig = humanoid(CAST.shiva), p = player(rig, 540, 1500, 1, { aloft: true }), pose = poseOf(p, 1);
      const dark = (amount) => pixels(shot((fr) => {
        fr.lit = { at: [80, 200], shade: [20, 10, 40], warm: 0, rim: '#ffffff' };
        put(fr, p, pose); drawDark(fr, rig, pose, '#00ff00', amount); }));
      const all = dark(1), lit = dark(0), bare = pixels(shot((fr) => { rig.draw(fr.ctx, pose, {}); }));
      let shape = 0, missed = 0, green = 0;
      for (let i = 0; i < bare.length; i += 4) {
        const own = !(bare[i] === 255 && bare[i + 1] === 0 && bare[i + 2] === 255), g = all[i] < 40 && all[i + 1] > 215 && all[i + 2] < 40;
        if (own) { shape++; if (!g) missed++; }
        if (lit[i] < 10 && lit[i + 1] > 245 && lit[i + 2] < 10) green++;
      }
      console.log(JSON.stringify({ shape, missed: missed / shape, green }));""",
    )
    assert out["shape"] > 50_000 and out["missed"] < 0.05 and out["green"] == 0
