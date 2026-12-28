"""Only what changed is drawn again, and the film is the one a full render makes."""

from __future__ import annotations

import json
import subprocess

import numpy as np
import pytest
import soundfile as sf

from sutradhar.paths import ROOT

MARKS = """
const F = await import('./theatre/core/frame.mjs');
F.runTraced();
const mark = (draw) => { const cv = F.canvas(200, 300); draw(cv.getContext('2d')); return cv.mark.join(' '); };
const base = (c) => {
  c.fillStyle = '#a33'; c.save(); c.translate(20, 30); c.beginPath();
  c.moveTo(0, 0); c.lineTo(50, 10); c.lineTo(9, 60); c.fill(); c.restore();
};
const tile = (hue) => { const cv = F.canvas(8, 8), c = cv.getContext('2d'); c.fillStyle = hue; c.fillRect(0, 0, 8, 8); return cv; };
const glow = (stop) => (c) => {
  const g = c.createLinearGradient(0, 0, 0, 90); g.addColorStop(0, stop); g.addColorStop(1, '#000');
  c.fillStyle = g; c.fillRect(0, 0, 99, 99);
};
"""
PEN = "c.fillStyle='#a33'; "
SHAPE = "c.beginPath(); c.moveTo(0,0); c.lineTo(50,10); c.lineTo(9,60); c.fill();"


def marks(*draws: str) -> list[str]:
    code = f"{MARKS}\nconsole.log(JSON.stringify([{', '.join(draws)}].map(mark)));"
    p = subprocess.run(["node", "--input-type=module", "-e", code], cwd=ROOT, capture_output=True, encoding="utf-8")
    assert p.returncode == 0, p.stderr[-1500:]
    return json.loads(p.stdout)


def test_the_same_picture_has_the_same_mark_however_it_was_drawn():
    a, *same = marks(
        "base",
        f"(c) => {{ {PEN} c.setTransform(1,0,0,1,20,30); {SHAPE} }}",  # the same place, reached another way
        "(c) => { c.fillRect(0,0,200,300); c.clearRect(0,0,200,300); base(c); }",  # wiped clean first
        "(c) => { c.lineWidth = 9; c.lineWidth = 1; c.globalAlpha = 0.5; c.globalAlpha = 1; base(c); }",  # settings put back
    )
    assert same == [a] * 3


def test_whatever_changes_the_picture_changes_its_mark():
    got = marks(
        "base",
        f"(c) => {{ c.fillStyle='#a34'; c.translate(20,30); {SHAPE} }}",
        f"(c) => {{ {PEN} c.translate(20.01,30); {SHAPE} }}",
        f"(c) => {{ {PEN} c.translate(20,30); {SHAPE.replace('9,60', '9,61')} }}",
        f"(c) => {{ {PEN} c.globalAlpha=0.9; c.translate(20,30); {SHAPE} }}",
        f"(c) => {{ {PEN} c.filter='blur(2px)'; c.translate(20,30); {SHAPE} }}",
        f"(c) => {{ {PEN} c.globalCompositeOperation='screen'; c.translate(20,30); {SHAPE} }}",
        f"(c) => {{ {PEN} c.beginPath(); c.rect(0,0,40,40); c.clip(); c.translate(20,30); {SHAPE} }}",
        "(c) => { base(c); base(c); }",
        f"(c) => {{ c.strokeStyle='#a33'; c.translate(20,30); {SHAPE.replace('fill', 'stroke')} }}",
        f"(c) => {{ c.setLineDash([4,2]); c.strokeStyle='#a33'; c.translate(20,30); {SHAPE.replace('fill', 'stroke')} }}",
        "(c) => { c.fillText('राम', 9, 9); }",
        "(c) => { c.fillText('राजा', 9, 9); }",
        "(c) => { c.font = '30px Poppins'; c.fillText('राजा', 9, 9); }",
        "glow('#fff')",
        "glow('#ffe')",
        "(c) => c.drawImage(tile('#111'), 3, 3)",
        "(c) => c.drawImage(tile('#112'), 3, 3)",
        "(c) => { c.fillStyle = c.createPattern(tile('#111'), 'repeat'); c.fillRect(0, 0, 50, 50); }",
        "(c) => { c.fillStyle = c.createPattern(tile('#112'), 'repeat'); c.fillRect(0, 0, 50, 50); }",
        "(c) => { const d = c.createImageData(4, 4); c.putImageData(d, 0, 0); }",
        "(c) => { const d = c.createImageData(4, 4); d.data[5] = 9; c.putImageData(d, 0, 0); }",
    )
    assert len(set(got)) == len(got), [i for i, m in enumerate(got) if got.count(m) > 1]


# three plates of half a second, the second joined to the third by a dissolve
FILM = """
import { film, chain } from '%s/theatre/film.mjs';
import { hue } from './hue.mjs';
const { plates, plate } = chain();
const ball = (color, y) => (fr, t) => { fr.ctx.fillStyle = color; fr.ctx.beginPath(); fr.ctx.arc(200 + t * 90, y, 150, 0, 7); fr.ctx.fill(); };
plate(0, { place: 'a' }, ball(hue, 500), { kind: 'cut', dur: 0 });
plate(0.5, { place: 'a' }, ball('#8a4', 900), { kind: 'cut', dur: 0 });
plate(1, { place: 'b' }, ball('#48a', 1300), { kind: 'dissolve', dur: 0.2 });
export default film({ seed: 7, plates });
"""


@pytest.fixture
def small(tmp_path):
    (tmp_path / "film.mjs").write_text(FILM % ROOT.as_uri(), encoding="utf-8")
    (tmp_path / "hue.mjs").write_text("export const hue = '#c33'; // red\n", encoding="utf-8")
    data = {"format": {"size": [1080, 1920]}, "duration": 1.5, "cues": [], "beats": [], "timeline": {"texts": [], "events": []}}
    (tmp_path / "data.json").write_text(json.dumps(data), encoding="utf-8")
    sf.write(tmp_path / "quiet.wav", np.zeros((72000, 2)), 48000)

    def render(name="film", pieces="pieces", *more):
        cmd = ["node", str(ROOT / "theatre/render.mjs"), "--episode", "small", "--dir", str(tmp_path), "--data", str(tmp_path / "data.json")]
        cmd += ["--video", str(tmp_path / f"{name}.mp4"), "--audio", str(tmp_path / "quiet.wav"), "--pieces", str(tmp_path / pieces), "--workers", "3", *more]
        p = subprocess.run(cmd, capture_output=True, encoding="utf-8")
        assert p.returncode == 0, p.stderr[-1500:]
        return json.loads(p.stdout), (tmp_path / f"{name}.mp4").read_bytes()

    return tmp_path, render


def test_a_change_draws_only_the_plates_it_shows_in(small):
    folder, render = small
    said, first = render()
    assert said == {"plates": 3, "drawn": 3}
    said, again = render()
    assert said["drawn"] == 0 and again == first
    (folder / "hue.mjs").write_text("export const hue = '#' + 'c33'; // the same red\n", encoding="utf-8")
    assert render()[0]["drawn"] == 0, "code that draws the same picture is no change"
    (folder / "hue.mjs").write_text("export const hue = '#3c3';\n", encoding="utf-8")
    said, green = render()
    assert said["drawn"] == 1 and green != first
    assert green == render("whole", "elsewhere")[1], "what was put together is what a full render makes"
    assert len(list((folder / "pieces").iterdir())) == 3, "pieces no film uses any more are gone"
    assert render("film", "pieces", "--fresh")[0]["drawn"] == 3


def test_the_picture_lasts_as_long_as_the_sound(small):
    """A film that ends inside a frame keeps that frame, so the end of the sound is not cut with the picture."""
    folder, render = small
    data = json.loads((folder / "data.json").read_text(encoding="utf-8"))
    (folder / "data.json").write_text(json.dumps(data | {"duration": 1.512}), encoding="utf-8")
    sf.write(folder / "quiet.wav", np.zeros((72576, 2)), 48000)
    render()
    cmd = ["ffmpeg", "-v", "error", "-i", str(folder / "film.mp4"), "-map", "0:a", "-ac", "2", "-f", "f32le", "-"]
    assert len(subprocess.check_output(cmd)) / 8 >= 72576, "every sample of the sound is there"
