"""A frame is a pure function of time: what the same process drew before it never shows in it."""

from __future__ import annotations

import json
import subprocess

import pytest

from sutradhar.paths import ROOT

# A film of four one-second shots: two that leave something behind, two that would show it.
FILM = """
import { createHash } from 'node:crypto';
const { setFormat } = await import('./theatre/core/format.mjs');
setFormat({ size: [1080, 1920] });
const { Composer } = await import('./theatre/stage/compose.mjs');
const { moonlight, drawLit } = await import('./theatre/stage/light.mjs');
const { humanoid } = await import('./theatre/rig/humanoid.mjs');
const CAST = await import('./theatre/cast/index.mjs');

const figure = (scale, ground) => (fr, t, S) => {
  moonlight(fr, [200, 300]);
  fr.ctx.fillStyle = '#5a6a90'; fr.ctx.fillRect(0, 0, 1080, 1920);
  const x = 540;
  drawLit(fr, S.rig, S.rig.plant({ t, j: {}, root: { x, y: 0, scale } }, ground), { x, ground, scale });
};
const each = (fr, draw) => { draw(fr.ctx); fr.emissive(draw); fr.halo(draw); };
const careless = (fr) => each(fr, (c) => {
  Object.assign(c, { lineCap: 'round', lineJoin: 'bevel', lineWidth: 30, miterLimit: 1, fillStyle: '#f00', strokeStyle: '#0f0' });
  Object.assign(c, { font: '90px Poppins', textAlign: 'right', textBaseline: 'top', imageSmoothingEnabled: false });
  c.setLineDash([40, 20]);
});
const trusting = (fr) => each(fr, (c) => {
  c.scale(9, 9); c.beginPath(); c.moveTo(20, 60); c.lineTo(60, 90); c.lineTo(24, 100); c.stroke(); c.fillText('राम', 60, 150);
  c.drawImage(fr.light, 10, 10, 40, 40);
});
// the box worked on around the small one ends on the large one's body, 2 pixels past a multiple of 4: made
// a quarter of its size, the picture there is half what lies outside the box
const draws = { large: figure(2.4, 1500), small: figure(0.7, 903), careless, trusting };
const at = Object.fromEntries(Object.keys(draws).map((k, i) => [k, i + 0.5]));
const film = {
  setup() { this.shots = Object.values(draws).map((draw, i) => ({ t0: i, t1: i + 1, draw })); return { rig: humanoid(CAST.arjuna) }; },
};
const after = (earlier, shot) => {
  const comp = new Composer(film, {}), frame = (k) => comp.frame(at[k], Math.round(at[k] * 30));
  for (const k of earlier) frame(k);
  const cv = frame(shot);
  return createHash('sha256').update(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data).digest('hex');
};
"""


@pytest.mark.parametrize(
    ("shot", "earlier"),
    [
        ("small", ["large"]),  # a larger figure was drawn on the canvases figures share
        ("trusting", ["careless"]),  # a shot left its pen, font and dashes set
        ("small", ["careless", "large", "trusting"]),
        ("trusting", ["large", "careless", "small"]),
    ],
)
def test_a_frame_is_the_same_whatever_was_drawn_before_it(shot, earlier):
    code = f"{FILM}\nconsole.log(JSON.stringify([after([], {json.dumps(shot)}), after({json.dumps(earlier)}, {json.dumps(shot)})]));"
    p = subprocess.run(["node", "--input-type=module", "-e", code], cwd=ROOT, capture_output=True, encoding="utf-8")
    assert p.returncode == 0, p.stderr[-1500:]
    alone, later = json.loads(p.stdout)
    assert later == alone
