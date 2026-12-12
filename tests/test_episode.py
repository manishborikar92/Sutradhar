"""Episodes on disk, the starter template, the CLI and the composition it mounts."""

import re
import shutil
import subprocess
import sys

import pytest
import yaml
from conftest import SAMPLE, SAMPLE_DIR, sample_root

from sutradhar import cli
from sutradhar.composition import cues_js, mount
from sutradhar.documents import load_all
from sutradhar.episode import EpisodeSpec, load_episode
from sutradhar.ledger import load_registry
from sutradhar.paths import ENGINE, ROOT, STARTER

JS = sorted(p for p in ENGINE.rglob("*.js") if "vendor" not in p.parts) + [SAMPLE_DIR / "scene.js", STARTER / "scene.js"]


def test_the_sample_film_loads(sample):
    spec = load_episode(sample, SAMPLE)
    assert spec.duration == pytest.approx(24.0)
    docs = load_all(sample / "episodes" / SAMPLE)
    assert all(docs[k] is not None for k in ("brief", "research", "story", "script", "bible", "shots", "timeline"))
    assert docs["bible"].look == "tholu" and not docs["brief"].voice
    assert (sample / "episodes" / SAMPLE / "06_blocking.yaml").exists()


def test_every_film_in_the_repository_is_one_the_ledger_records():
    """The repository ships only films the pipeline made and recorded: an episode folder with
    no entry in ledger/videos.yaml is a leftover, and a recorded film must have its sources."""
    films = {p.name for p in (ROOT / "episodes").iterdir() if p.is_dir()} if (ROOT / "episodes").exists() else set()
    videos = yaml.safe_load((ROOT / "ledger" / "videos.yaml").read_text(encoding="utf-8")).get("videos") or []
    recorded = {v["slug"] for v in videos if v.get("status") not in (None, "withdrawn")}
    assert films <= recorded, f"films with no ledger record: {sorted(films - recorded)}"
    for slug in films:
        for name in ("episode.yaml", "scene.js", "score.py", "06_blocking.yaml"):
            assert (ROOT / "episodes" / slug / name).exists(), f"{slug} lacks {name}"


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


def test_cues_js_carries_every_document(sample):
    js = cues_js(sample, load_episode(sample, SAMPLE))
    for name in ("CUES", "META", "TIMELINE", "SHOTS", "CAPTIONS", "LIPSYNC"):
        assert f"export const {name} = Object.freeze(" in js


def test_silent_mount_has_engine_scene_and_no_sources(sample):
    comp = mount(sample, load_episode(sample, SAMPLE), audio=False)
    assert (comp / "engine" / "film.js").exists() and (comp / "scene.js").exists()
    assert (comp / "cues.js").exists() and (comp / "index.html").exists()
    assert not list(comp.glob("*.yaml")) and not (comp / "audio").exists()
    assert not (comp / "01_research").exists() and not (comp / "01_story").exists()
    assert not list((comp / "engine").glob("*.jinja2"))


def test_a_probe_mount_leaves_the_films_composition_alone(sample):
    spec = load_episode(sample, SAMPLE)
    film = mount(sample, spec, audio=False)
    (film / "audio").mkdir()
    (film / "audio" / "master_mix.wav").write_bytes(b"RIFF")  # stands for the mounted soundtrack
    probe = mount(sample, spec, audio=False, into="probe")
    assert probe != film and (probe / "scene.js").exists()
    assert (film / "audio" / "master_mix.wav").exists(), "asking the stage questions must not drop the soundtrack"


def test_registry_comes_from_the_ledger_with_identity_and_fingerprint(tmp_path):
    assert load_registry(sample_root(tmp_path / "fresh")) == []
    reg = {e["slug"]: e for e in load_registry(sample_root(tmp_path / "made", made=True))}
    assert list(reg) == [SAMPLE]
    assert {"look", "music", "structure", "opening", "signature", "ending"} <= set(reg[SAMPLE]["identity"])
    assert set(reg[SAMPLE]["fingerprint"]) == {"picture", "sound"}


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


def test_every_planning_gate_passes_on_the_sample_film(sample):
    from sutradhar.pipeline import check

    gates = {g.stage: g for g in check(sample, SAMPLE, load_episode(sample, SAMPLE).duration)}
    assert {"brief", "research", "script", "story", "bible", "shots", "timeline", "blocking"} <= set(gates)
    assert all(g.passed for k, g in gates.items() if k != "art"), [f for g in gates.values() for f in g.failures()]


def test_an_untouched_starter_script_does_not_fail_a_captioned_film(sample):
    """A run copies the starter's empty script.yaml into every episode; a film without narration
    must not then fail the script gate at make."""
    from sutradhar.pipeline import check

    ep = sample / "episodes" / SAMPLE
    (ep / "01_story" / "script.yaml").write_text((STARTER / "01_story" / "script.yaml").read_text(encoding="utf-8"), encoding="utf-8")
    names = [g.stage for g in check(sample, SAMPLE, load_episode(sample, SAMPLE).duration)]
    assert "script" not in names
    (ep / "00_brief.yaml").write_text((ep / "00_brief.yaml").read_text(encoding="utf-8").replace("voice: false", "voice: true"), encoding="utf-8")
    gates = {g.stage: g for g in check(sample, SAMPLE, load_episode(sample, SAMPLE).duration)}
    assert not gates["script"].passed, "a narrated film still needs its script"
