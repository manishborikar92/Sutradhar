"""Sutradhar Studio: episode spec validation and the reference episodes on disk."""

from pathlib import Path
import re
import shutil
import subprocess
import sys

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from sutradhar.studio.episode import EpisodeSpec, load_episode  # noqa: E402


def test_reference_episode_loads():
    spec = load_episode(ROOT, "gangavataran")
    assert spec.duration == 48.0
    assert spec.cues["impact"] == pytest.approx(19.3)
    assert spec.audio.voice is None


def test_cue_outside_duration_rejected():
    with pytest.raises(ValueError):
        EpisodeSpec(slug="x-test", duration=10, cues={"late": 12})


def test_cue_name_must_be_identifier():
    with pytest.raises(ValueError):
        EpisodeSpec(slug="x-test", duration=10, cues={"bad-name": 2})


def test_fps_and_slug_validated():
    with pytest.raises(ValueError):
        EpisodeSpec(slug="x-test", duration=10, fps=29)
    with pytest.raises(ValueError):
        EpisodeSpec(slug="Bad Slug", duration=10)


def test_starter_template_is_a_valid_episode(tmp_path):
    ep = tmp_path / "episodes" / "starter"
    shutil.copytree(ROOT / "templates" / "studio" / "starter", ep)
    spec = load_episode(tmp_path, "starter")
    assert set(spec.cues) == {"dawn", "bless"}


@pytest.mark.skipif(shutil.which("node") is None, reason="node not installed")
def test_engine_and_scenes_parse():
    files = sorted((ROOT / "templates" / "studio").rglob("*.js")) + sorted((ROOT / "episodes").rglob("scene.js"))
    assert files
    for f in files:
        r = subprocess.run(["node", "--check", str(f)], capture_output=True, text=True)
        assert r.returncode == 0, f"{f}: {r.stderr}"


def test_no_nondeterminism_in_engine():
    """Every frame must be a pure function of time: no Math.random or Date.now in studio code."""
    files = list((ROOT / "templates" / "studio").rglob("*.js")) + list((ROOT / "episodes").rglob("scene.js"))
    for f in files:
        src = re.sub(r"/\*.*?\*/|//[^\n]*", "", f.read_text(encoding="utf-8"), flags=re.S)
        assert "Math.random" not in src, f
        assert "Date.now" not in src, f
