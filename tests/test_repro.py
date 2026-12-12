"""Making a film again: everything it is made from must be in git, its voice takes must be
the approved files, and a re-render is compared with the original frame by frame and sample
by sample."""

import json
import shutil
import subprocess

import pytest

from sutradhar import repro
from sutradhar.paths import ROOT
from sutradhar.voice import takes as T


def git(cwd, *a):
    return subprocess.run(["git", "-C", str(cwd), *a], capture_output=True, text=True, check=True).stdout.strip()


@pytest.fixture
def repo(tmp_path):
    """A committed copy of Savitri with its engine fonts, config and ledger."""
    r = tmp_path / "repo"
    r.mkdir()
    for f in ("config.yaml", ".gitignore"):
        shutil.copy(ROOT / f, r / f)
    shutil.copytree(ROOT / "ledger", r / "ledger")
    shutil.copytree(ROOT / "engine" / "fonts", r / "engine" / "fonts")
    shutil.copytree(ROOT / "episodes" / "savitri", r / "episodes" / "savitri", ignore=shutil.ignore_patterns("state.json", "03_art", "__pycache__"))
    git(r, "init", "-b", "studio-pipeline")
    git(r, "config", "user.name", "Test")
    git(r, "config", "user.email", "test@example.invalid")
    git(r, "config", "commit.gpgsign", "false")
    git(r, "add", "-A")
    git(r, "commit", "-m", "chore: start")
    return r


def test_a_committed_episode_can_be_made_again(repo):
    r = repro.check(repo, "savitri")
    assert r.passed, r.problems
    assert any(n.startswith("sources last committed in") for n in r.notes)


def test_a_run_s_own_files_and_the_art_pack_do_not_count(repo):
    ep = repo / "episodes" / "savitri"
    (ep / "state.json").write_text("{}", encoding="utf-8")
    (ep / "03_art").mkdir()
    (ep / "03_art" / "frame.png").write_bytes(b"png")
    assert repro.check(repo, "savitri").passed


def test_an_uncommitted_or_changed_source_fails(repo):
    ep = repo / "episodes" / "savitri"
    (ep / "props.js").write_text("// new\n", encoding="utf-8")
    r = repro.check(repo, "savitri")
    assert not r.passed and "not committed: episodes/savitri/props.js" in r.problems[0]
    (ep / "props.js").unlink()
    with open(ep / "scene.js", "a", encoding="utf-8") as f:
        f.write("\n// tweak\n")
    assert "changed since the last commit: episodes/savitri/scene.js" in repro.check(repo, "savitri").problems[0]


def test_a_change_to_the_engine_or_config_fails_every_film(repo):
    with open(repo / "config.yaml", "a", encoding="utf-8") as f:
        f.write("\n# tweak\n")
    assert "config.yaml" in repro.check(repo, "savitri").problems[0]


def test_a_voice_file_kept_out_of_git_fails(repo):
    ep = repo / "episodes" / "savitri"
    text = (ep / "episode.yaml").read_text(encoding="utf-8")
    (ep / "episode.yaml").write_text(text + "\naudio:\n  voice: voice_take.wav\n", encoding="utf-8")
    (ep / "voice_take.wav").write_bytes(b"RIFF")
    git(repo, "add", "-A")
    git(repo, "commit", "-m", "voice")
    r = repro.check(repo, "savitri")
    assert any("audio.voice is voice_take.wav, which is not in git" in p for p in r.problems)


def test_voice_takes_must_be_committed_and_be_the_approved_files(repo, tmp_path):
    vdir = T.voice_dir(repo, "savitri")
    vdir.mkdir()
    (vdir / "a-1.mp3").write_bytes(b"take")
    info = {"id": "a", "file": "a-1.mp3", "key": "k", "text": "t", "chars": 1, "duration": 1, "lead": 0, "tail": 0, "peak_dbfs": -3, "rate": 5}
    (vdir / "manifest.json").write_text(json.dumps({"version": 1, "lines": {"a": {**info, "sha256": T.file_sha256(vdir / "a-1.mp3")}}}), encoding="utf-8")
    assert any("not committed" in p for p in repro.check(repo, "savitri").problems)
    git(repo, "add", "-A")
    git(repo, "commit", "-m", "take")
    r = repro.check(repo, "savitri")
    assert r.passed and any("git is its only copy" in n for n in r.notes)
    (vdir / "a-1.mp3").write_bytes(b"other")
    assert any("not the approved file" in p for p in repro.check(repo, "savitri").problems)
    (vdir / "a-1.mp3").unlink()
    assert any("voice restore savitri" in p for p in repro.check(repo, "savitri").problems)


def test_a_folder_that_is_not_a_repository_says_so(tmp_path):
    (tmp_path / "episodes" / "x").mkdir(parents=True)
    assert "not a git repository" in repro.check(tmp_path, "x").problems[0]


def test_the_toolchain_names_the_tools_that_decide_a_render():
    t = repro.toolchain(ROOT)
    assert {"python", "numpy", "scipy", "ffmpeg"} <= set(t)


# ------------------------------------------------------------------ comparing a re-render
def clip(path, colour="0x336699", tone=440, box=False):
    vf = f"color=c={colour}:s=160x284:r=30:d=2" + (",drawbox=x=20:y=20:w=60:h=60:color=white:t=fill" if box else "")
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", vf, "-f", "lavfi", "-i", f"sine=frequency={tone}:duration=2:sample_rate=48000"]
    cmd += ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", str(path)]
    subprocess.run(cmd, check=True)
    return path


def test_the_same_film_compares_the_same(tmp_path):
    a = clip(tmp_path / "a.mp4")
    out = repro.compare(a, a)
    assert out["same"] and out["ssim"] == 1.0 and out["audio_difference_db"] <= -100


def test_a_different_picture_or_sound_does_not(tmp_path):
    a = clip(tmp_path / "a.mp4")
    assert not repro.compare(a, clip(tmp_path / "b.mp4", box=True))["same"]
    assert not repro.compare(a, clip(tmp_path / "c.mp4", tone=660))["same"]
