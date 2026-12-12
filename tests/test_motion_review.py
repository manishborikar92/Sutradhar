"""The motion review pack: half-speed shots and onion skins through the key actions."""

from __future__ import annotations

import shutil
import subprocess
from types import SimpleNamespace

import numpy as np
import pytest

from sutradhar.review import motion_pack, onion_skin


def test_an_onion_skin_keeps_every_drawing_of_a_move_and_the_last_one_whole():
    frames = []
    for k in range(6):
        f = np.full((60, 120, 3), 200, np.uint8)
        f[20:40, 10 + 18 * k : 25 + 18 * k] = (180, 20, 20)  # a red block crossing the frame
        frames.append(f)
    sk = onion_skin(frames).astype(int)
    reds = [sk[30, 17 + 18 * k] for k in range(6)]
    # each drawing leaves a ghost, the newer ones stronger, the last in its own colour
    assert all(r[0] - r[1] > 30 for r in reds)
    assert [r[1] for r in reds] == sorted((r[1] for r in reds), reverse=True)
    assert abs(reds[-1][1] - 20) <= 2
    # what never moved stays, a little faded
    assert sk[5, 5][0] > 200


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="needs ffmpeg")
def test_the_motion_pack_has_each_shot_at_half_speed_and_an_onion_skin_per_key_action(tmp_path):
    mp4 = tmp_path / "film.mp4"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=size=540x960:rate=30:duration=4", "-pix_fmt", "yuv420p", str(mp4)],
        check=True,
    )
    shots = [SimpleNamespace(id="a", start=0.0, end=2.0), SimpleNamespace(id="b", start=2.0, end=4.0)]
    motion_pack(tmp_path / "motion", mp4, shots, [SimpleNamespace(name="leap", t0=1.0, t1=2.0)])
    names = sorted(p.name for p in (tmp_path / "motion").iterdir())
    assert names == ["onion_leap.jpg", "shot_00_a.mp4", "shot_01_b.mp4"]
    p = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(tmp_path / "motion" / "shot_00_a.mp4")],
        capture_output=True,
        text=True,
        check=True,
    )
    assert abs(float(p.stdout) - 4.0) < 0.2
