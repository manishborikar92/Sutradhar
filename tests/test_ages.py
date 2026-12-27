"""What the king who waited is told with: the wheel of the four ages, the beads that count its turns, the hill that changes,
and a plough held high enough to be seen whole."""

from __future__ import annotations

import json
import subprocess

from sutradhar.paths import ROOT

HEAD = """
const { setFormat } = await import('./theatre/core/format.mjs'); setFormat({ size: [1080, 1920] });
const { Frame, W, H } = await import('./theatre/core/frame.mjs');
const shot = (draw) => { const fr = new Frame(); fr.begin(); draw(fr, fr.ctx); return fr.ctx.getImageData(0, 0, W, H).data; };
const apart = (a, b) => { let n = 0;
  for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++; return n; };
"""


def node(code: str):
    p = subprocess.run(["node", "--input-type=module", "-e", HEAD + code], cwd=ROOT, capture_output=True, encoding="utf-8")
    assert p.returncode == 0, p.stderr[-1500:]
    return json.loads(p.stdout)


def test_the_hill_comes_round_to_the_same_age_every_four():
    same = node("""
      const { ageLand } = await import('./theatre/sets/ageland.mjs');
      const at = (age) => shot((fr) => ageLand(fr, 1, { age }));
      const krita = at(0.5); console.log(JSON.stringify([apart(krita, at(4.5)), apart(krita, at(1.5)), apart(krita, at(3.5))]));""")
    assert same[0] == 0 and min(same[1:]) > 200_000


def test_the_beads_are_told_one_for_each_turn():
    lit = node("""
      const { beads } = await import('./theatre/props/yuga.mjs');
      const at = (n) => shot((fr, c) => { c.translate(540, 900); beads(fr, c, [380, 380], n); }), none = at(0);
      console.log(JSON.stringify([1, 9, 27, 40].map((n) => apart(none, at(n)))));""")
    assert 0 < lit[0] < lit[1] < lit[2] == lit[3]


def test_a_plough_held_overhead_is_drawn_to_its_tip_in_the_light():
    """The light works on the part of the frame a figure can reach, and what it holds up is part of that."""
    top = node("""
      const { humanoid } = await import('./theatre/rig/humanoid.mjs');
      const { posed, show } = await import('./theatre/stage/puppet.mjs');
      const { moonlight } = await import('./theatre/stage/light.mjs');
      const CAST = await import('./theatre/cast/index.mjs');
      const rig = humanoid(CAST.balarama), pose = [[0, { j: { armB: 128, foreB: 22, handB: -150 } }]];
      const high = (lit) => {
        const d = shot((fr, c) => {
          fr.cam = { x: W / 2, y: H / 2, zoom: 1 }; const p = posed(rig, pose, 0, 540, 1600, 1);
          if (!lit) return rig.draw(c, p, {});
          moonlight(fr, [900, 300], { rim: '#ffffff', shade: [10, 10, 40], warm: 0.1 }); show(fr, rig, p, { x: 540, ground: 1600, scale: 1 });
        });
        for (let i = 3; i < d.length; i += 4) if (d[i] > 200 && d[i - 3] + d[i - 2] + d[i - 1] > 90) return Math.floor(i / 4 / W); return H; };
      console.log(JSON.stringify([high(false), high(true)]));""")
    assert abs(top[0] - top[1]) < 12, top
