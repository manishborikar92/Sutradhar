"""A thumbnail's picture runs to its top edge, also where the frame is moved down to make room for the words."""

from __future__ import annotations

import json
import subprocess

from sutradhar.paths import ROOT

SKY = """
import { createCanvas } from '@napi-rs/canvas';
const { composePoster, POSTER } = await import('./theatre/stage/poster.mjs');
const src = createCanvas(1080, 1920), c = src.getContext('2d');
c.fillStyle = '#7a86b0'; c.fillRect(0, 0, 1080, 1920);
// a standing figure whose crown would be behind the words
const who = { key: true, alpha: 1, headC: [540, 620], headR: 80, box: [330, 480, 750, 1500] };
const { canvas } = composePoster(src, { headline: 'Two Words', eyebrow: 'Tale', kicker: 'Who' }, POSTER, [who]);
const d = canvas.getContext('2d').getImageData(40, 0, 1, 700).data, light = [];
for (let y = 0; y < 700; y++) light.push((d[y * 4] + d[y * 4 + 1] + d[y * 4 + 2]) / 3);
console.log(JSON.stringify(Math.max(...light.slice(1).map((v, y) => Math.abs(v - light[y])))));
"""


def test_no_edge_shows_where_the_picture_was_moved_down():
    p = subprocess.run(["node", "--input-type=module", "-e", SKY], cwd=ROOT, capture_output=True, encoding="utf-8")
    assert p.returncode == 0, p.stderr[-1500:]
    assert json.loads(p.stdout) <= 3  # one even sky: no row differs from the next by more than its shading
