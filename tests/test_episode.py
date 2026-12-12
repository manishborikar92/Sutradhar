"""Episodes on disk, the starter template, the CLI and the composition it mounts."""

import re
import shutil
import subprocess
import sys

import pytest

from sutradhar import cli
from sutradhar.composition import cues_js, mount
from sutradhar.documents import load_all
from sutradhar.episode import EpisodeSpec, load_episode
from sutradhar.gates import load_registry
from sutradhar.paths import ENGINE, ROOT, STARTER

JS = sorted(p for p in ENGINE.rglob("*.js") if "vendor" not in p.parts) + sorted((ROOT / "episodes").rglob("scene.js")) + [STARTER / "scene.js"]


def test_reference_episode_loads():
    spec = load_episode(ROOT, "savitri")
    assert spec.duration == pytest.approx(56.0)
    assert spec.audio.voice is None
    docs = load_all(ROOT / "episodes" / "savitri")
    assert all(docs[k] is not None for k in ("brief", "story", "bible", "shots", "timeline"))
    assert docs["bible"].look == "tholu"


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


def test_starter_is_a_valid_episode_in_the_shipped_look(tmp_path):
    ep = tmp_path / "episodes" / "starter"
    shutil.copytree(STARTER, ep)
    load_episode(tmp_path, "starter")
    docs = load_all(ep)
    assert (ENGINE / "looks" / docs["bible"].look / "look.js").exists()
    assert docs["brief"].duration == pytest.approx(load_episode(tmp_path, "starter").duration)


def test_cli_new_then_check_reports_what_to_fill(monkeypatch, tmp_path, capsys):
    (tmp_path / "episodes").mkdir()
    shutil.copytree(ROOT / "ledger", tmp_path / "ledger")
    monkeypatch.setattr(cli, "ROOT", tmp_path)
    assert cli.main(["new", "dawn-test"]) == 0
    ep = tmp_path / "episodes" / "dawn-test"
    assert (ep / "scene.js").exists() and (ep / "01_story" / "beats.yaml").exists()
    assert "slug: dawn-test" in (ep / "episode.yaml").read_text(encoding="utf-8")
    assert cli.main(["new", "dawn-test"]) == 1, "an existing episode is never overwritten"
    assert cli.main(["check", "dawn-test"]) == 2, "an unfilled episode fails its gates"
    assert "FAIL  story" in capsys.readouterr().out


def test_cues_js_carries_every_document():
    js = cues_js(ROOT, load_episode(ROOT, "savitri"))
    for name in ("CUES", "META", "TIMELINE", "SHOTS", "CAPTIONS", "LIPSYNC"):
        assert f"export const {name} = Object.freeze(" in js


def test_silent_mount_has_engine_scene_and_no_sources(tmp_path):
    root = tmp_path
    shutil.copytree(ROOT / "episodes" / "savitri", root / "episodes" / "savitri", ignore=shutil.ignore_patterns("03_art"))
    comp = mount(root, load_episode(root, "savitri"), audio=False)
    assert (comp / "engine" / "film.js").exists() and (comp / "scene.js").exists()
    assert (comp / "cues.js").exists() and (comp / "index.html").exists()
    assert not list(comp.glob("*.yaml")) and not (comp / "audio").exists()
    assert not list((comp / "engine").glob("*.jinja2"))


def test_registry_comes_from_the_ledger_with_identity_and_fingerprint():
    reg = {e["slug"]: e for e in load_registry(ROOT)}
    assert {"savitri", "nachiketa"} <= set(reg)
    assert not {"gangavataran", "dhruva", "neelkanth", "kakudmi"} & set(reg)
    assert {"look", "music", "structure", "opening", "signature", "ending"} <= set(reg["savitri"]["identity"])
    assert set(reg["savitri"]["fingerprint"]) == {"picture", "sound"}
    assert list(reg) == ["savitri", "nachiketa"]  # oldest approval first


def test_module_runs_as_a_command():
    r = subprocess.run([sys.executable, "-m", "sutradhar", "--help"], capture_output=True, text=True, cwd=ROOT)
    assert r.returncode == 0 and "make" in r.stdout


@pytest.mark.skipif(shutil.which("node") is None, reason="node not installed")
def test_engine_and_scenes_parse():
    for f in JS:
        r = subprocess.run(["node", "--check", str(f)], capture_output=True, text=True)
        assert r.returncode == 0, f"{f}: {r.stderr}"


def test_no_nondeterminism_in_engine():
    """Every frame must be a pure function of time: no Math.random or Date.now anywhere."""
    for f in JS:
        src = re.sub(r"/\*.*?\*/|//[^\n]*", "", f.read_text(encoding="utf-8"), flags=re.S)
        assert "Math.random" not in src, f
        assert "Date.now" not in src, f


def test_an_untouched_starter_script_does_not_fail_a_captioned_film(tmp_path):
    """A run copies the starter's empty script.yaml into every episode; a film without narration
    must not then fail the script gate at make (found when re-running Savitri in auto mode)."""
    from sutradhar.pipeline import check

    shutil.copytree(ROOT / "ledger", tmp_path / "ledger")
    shutil.copy(ROOT / "config.yaml", tmp_path / "config.yaml")
    ep = tmp_path / "episodes" / "savitri"
    shutil.copytree(ROOT / "episodes" / "savitri", ep, ignore=shutil.ignore_patterns("__pycache__"))
    (ep / "01_story" / "script.yaml").write_text((STARTER / "01_story" / "script.yaml").read_text(encoding="utf-8"), encoding="utf-8")
    names = [g.stage for g in check(tmp_path, "savitri", load_episode(ROOT, "savitri").duration)]
    assert "script" not in names
    (ep / "00_brief.yaml").write_text((ep / "00_brief.yaml").read_text(encoding="utf-8").replace("voice: false", "voice: true"), encoding="utf-8")
    gates = {g.stage: g for g in check(tmp_path, "savitri", load_episode(ROOT, "savitri").duration)}
    assert not gates["script"].passed, "a narrated film still needs its script"
