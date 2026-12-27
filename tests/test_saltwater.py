"""What the salt and the water are told with: the lump that wears away, the pot cut open, the grains that are seen only where they
have been tasted, the same grains inside a figure, and the earth its salt is spread over."""

from __future__ import annotations

import json
import subprocess

from sutradhar.paths import ROOT

HEAD = """
const { setFormat } = await import('./theatre/core/format.mjs'); setFormat({ size: [1080, 1920] });
const { Frame, W, H } = await import('./theatre/core/frame.mjs');
const salt = await import('./theatre/props/saltwater.mjs');
const shot = (draw) => { const fr = new Frame(); fr.begin(); draw(fr, fr.ctx); return fr.ctx.getImageData(0, 0, W, H).data; };
const lit = (a, y0 = 0, y1 = H) => { let n = 0; for (let i = y0 * W * 4; i < y1 * W * 4; i += 4) if (a[i] + a[i + 1] + a[i + 2] > 60) n++; return n; };
const gap = (a, b, i) => [0, 1, 2].reduce((s, k) => s + Math.abs(a[i + k] - b[i + k]), 0);
const apart = (a, b, y0 = 0, y1 = H) => { let n = 0; for (let i = y0 * W * 4; i < y1 * W * 4; i += 4) if (gap(a, b, i) > 30) n++; return n; };
"""


def node(code: str):
    p = subprocess.run(["node", "--input-type=module", "-e", HEAD + code], cwd=ROOT, capture_output=True, encoding="utf-8")
    assert p.returncode == 0, p.stderr[-1500:]
    return json.loads(p.stdout)


def test_the_lump_wears_away_to_nothing():
    left = node("""
      const at = (left) => lit(shot((fr, c) => { c.translate(540, 900); salt.saltLump(fr, c, 400, { left, glow: 0 }); }));
      console.log(JSON.stringify([1, 0.7, 0.35, 0].map(at)));""")
    assert left[0] > left[1] > left[2] > left[3] == 0


def test_the_grains_are_seen_only_at_the_depth_that_was_tasted():
    top, bottom = node("""
      const pot = (seen) => shot((fr, c) => { c.translate(540, 1400); salt.waterPot(fr, c, 2, 1, { cut: true, seen, lit: 0 }); });
      const middle = 1400 - 178 * 2, clear = pot(null), some = pot((y) => (y < -190 ? 1 : 0));
      console.log(JSON.stringify([apart(clear, some, 0, middle), apart(clear, some, middle + 30, H)]));""")
    assert top > 1000 and bottom == 0


def test_the_grains_keep_to_the_shape_they_are_in():
    inside, outside = node("""
      const box = (c) => { c.fillStyle = '#fff'; c.fillRect(300, 600, 400, 500); };
      const a = shot((fr) => salt.within(fr, box, 1, { amt: 1 })), blank = shot(() => {});
      let n = 0, out = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (!gap(a, blank, (y * W + x) * 4)) continue;
        if (x >= 300 && x < 700 && y >= 600 && y < 1100) n++; else out++;
      }
      console.log(JSON.stringify([n, out]));""")
    assert inside == 400 * 500 and outside == 0


def test_the_salt_is_spread_over_the_land_and_not_the_sea():
    land, sea = node("""
      const { globe } = await import('./theatre/props/globe.mjs');
      const at = (white) => shot((fr, c) => { c.translate(540, 960); globe(fr, c, 400, { lon: 20, lat: 0, white }); }), a = at(0), b = at(1);
      const moved = (x, y) => gap(a, b, (y * W + x) * 4);
      console.log(JSON.stringify([moved(540, 900), moved(300, 1100)]));""")
    assert land > 100 and sea < 30
