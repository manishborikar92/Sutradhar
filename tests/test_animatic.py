"""The animatic's frame times and the ffmpeg script that holds each frame (no browser needed)."""

from pathlib import Path

from sutradhar.animatic import concat_list, frame_times


def test_frames_every_step_and_inside_every_shot():
    ts = frame_times(10.0, [0.0, 3.3, 7.0], step=0.5)
    assert ts[0] == 0.0 and ts[-1] < 10.0
    assert 3.4 in ts and 7.1 in ts
    assert ts == sorted(set(ts))
    assert all(b - a <= 0.5 + 1e-9 for a, b in zip(ts, ts[1:], strict=False))


def test_each_frame_is_held_until_the_next_and_the_last_until_the_end(tmp_path):
    frames = [tmp_path / f"at-{t}s.png" for t in (0, 0.5, 1)]
    script = concat_list(frames, [0.0, 0.5, 1.0], 2.0)
    holds = [float(x.split()[1]) for x in script.splitlines() if x.startswith("duration")]
    assert holds == [0.5, 0.5, 1.0]
    assert script.splitlines()[-1] == f"file '{Path(frames[-1]).resolve().as_posix()}'"


def test_rapid_inserts_are_sampled_before_the_next_cut():
    ts = frame_times(4, [0, 1.05, 1.12, 3.95])
    assert any(1.05 <= t < 1.12 for t in ts)
    assert any(3.95 <= t < 4 for t in ts)
