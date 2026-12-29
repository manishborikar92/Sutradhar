"""The mail a man was born in: it comes off plate by plate, takes the ear-rings with it, and nobody else's design is touched by it."""

from __future__ import annotations

import json
import subprocess

from sutradhar.paths import ROOT

HEAD = """
const { setFormat } = await import('./theatre/core/format.mjs'); setFormat({ size: [1080, 1920] });
const { Frame, W, H } = await import('./theatre/core/frame.mjs');
const { humanoid } = await import('./theatre/rig/humanoid.mjs');
const { posed } = await import('./theatre/stage/puppet.mjs');
const CAST = await import('./theatre/cast/index.mjs');
const shot = (who, o = {}) => {
  const fr = new Frame(), rig = humanoid(CAST[who]); fr.begin();
  rig.draw(fr.ctx, posed(rig, [[0, 'stand']], 1, 540, 1500, 1.6, o), {});
  return fr.ctx.getImageData(0, 0, W, H).data;
};
const count = (a, is) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (is(i)) n++; return n; };
const gold = (a) => count(a, (i) => a[i] > 190 && a[i + 1] > 130 && a[i + 2] < 120 && a[i] - a[i + 2] > 100);
const apart = (a, b) => count(a, (i) => [0, 1, 2].reduce((s, k) => s + Math.abs(a[i + k] - b[i + k]), 0) > 30);
"""


def node(code: str):
    p = subprocess.run(["node", "--input-type=module", "-e", HEAD + code], cwd=ROOT, capture_output=True, encoding="utf-8")
    assert p.returncode == 0, p.stderr[-1500:]
    return json.loads(p.stdout)


def test_the_mail_comes_away_until_none_is_left():
    left = node("console.log(JSON.stringify([1, 0.6, 0.3, 0].map((mail) => gold(shot('karna', { mail })))));")
    assert left[0] > left[1] > left[2] > left[3]
    assert left[3] < left[0] * 0.5


def test_it_is_whole_unless_a_shot_says_otherwise():
    assert node("console.log(JSON.stringify(apart(shot('karna'), shot('karna', { mail: 1 }))));") == 0


def test_no_one_else_has_any_to_lose():
    assert node("console.log(JSON.stringify(['arjuna', 'indra'].map((who) => apart(shot(who), shot(who, { mail: 0 })))));") == [0, 0]
