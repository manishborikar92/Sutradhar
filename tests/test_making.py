"""What the vajra's story is told with: lightning that goes where it is sent, bones that become the
weapon, and a sage who sits with his legs folded under one cloth."""

from __future__ import annotations

import json
import subprocess

from sutradhar.paths import ROOT


def node(code: str):
    p = subprocess.run(["node", "--input-type=module", "-e", code], cwd=ROOT, capture_output=True, encoding="utf-8")
    assert p.returncode == 0, p.stderr[-1500:]
    return json.loads(p.stdout)


def test_a_bolt_starts_and_ends_where_it_is_sent():
    way = node("""
      const { jag } = await import('./theatre/props/lightning.mjs');
      console.log(JSON.stringify([3, 4].map((seed) => jag([10, 0], [400, 900], seed))));""")
    for path in way:
        assert path[0] == [10, 0] and path[-1] == [400, 900] and len(path) > 20
    assert way[0] != way[1], "each bolt has its own way"


def test_the_bones_become_the_vajra_and_nothing_else_is_left():
    same = node("""
      const { Frame } = await import('./theatre/core/frame.mjs');
      const { spine } = await import('./theatre/props/spine.mjs');
      const { weapon } = await import('./theatre/rig/humanoid.mjs');
      const shot = (draw) => { const fr = new Frame(); fr.begin(); fr.ctx.translate(540, 900); draw(fr, fr.ctx);
        return fr.ctx.getImageData(0, 0, 1080, 1920).data; };
      const alone = shot((fr, c) => { c.rotate(Math.PI / 2); weapon(c, 'vajra', {}); }), at = (made) => shot((fr, c) => spine(fr, c, 216, { made, glow: 0 }));
      const apart = (a, b) => { let n = 0;
        for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) > 24) n++; return n; };
      console.log(JSON.stringify({ made: apart(at(1), alone), bones: apart(at(0), alone) }));""")
    assert same["made"] == 0 and same["bones"] > 2000


def test_one_who_sits_is_covered_to_both_knees_and_no_lower():
    """Seated, the cloth is one piece over the folded legs: no fall hangs under them like a third leg."""
    row = node("""
      const { canvas } = await import('./theatre/core/frame.mjs');
      const { humanoid } = await import('./theatre/rig/humanoid.mjs');
      const { posed } = await import('./theatre/stage/puppet.mjs');
      const CAST = await import('./theatre/cast/index.mjs');
      const wide = (who) => {
        const rig = humanoid(who), v = canvas(1000, 1000), c = v.getContext('2d'); rig.draw(c, posed(rig, 'sit', 0, 500, 900, 1), { mono: '#000' });
        const d = c.getImageData(0, 0, 1000, 1000).data, rows = [];
        for (let y = 999; y >= 0 && rows.length < 14; y--) {
          let a = null, b = null;
          for (let x = 0; x < 1000; x++) if (d[(y * 1000 + x) * 4 + 3] > 128) { a ??= x; b = x; }
          if (a != null) rows.push(b - a);
        }
        return rows[13];
      };
      console.log(JSON.stringify([wide(CAST.dadhichi), wide(CAST.brahma)]));""")
    assert min(row) > 120, "the lowest part of a seated figure is as wide as its lap"
