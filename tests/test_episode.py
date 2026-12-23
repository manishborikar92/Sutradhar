"""Episodes on disk, the starter template, the CLI, and the film the theatre renderer plays."""

import json
import re
import shutil
import subprocess
import sys

import pytest
import yaml
from conftest import SAMPLE, SAMPLE_DIR, sample_root

from sutradhar import cli, film
from sutradhar.documents import load_all
from sutradhar.episode import EpisodeSpec, load_episode
from sutradhar.ledger import load_registry
from sutradhar.paths import ROOT, STARTER, THEATRE, film_dir

MJS = sorted(p for p in THEATRE.rglob("*.mjs") if "node_modules" not in p.parts)
FILMS = MJS + [SAMPLE_DIR / "film.mjs", STARTER / "film.mjs", *sorted((ROOT / "episodes").glob("*/film.mjs"))]
NODE = pytest.mark.skipif(shutil.which("node") is None or not (ROOT / "node_modules" / "@napi-rs" / "canvas").exists(), reason="node and npm packages needed")


def test_the_sample_film_loads(sample):
    spec = load_episode(sample, SAMPLE)
    assert spec.duration == pytest.approx(24.0)
    docs = load_all(sample / "episodes" / SAMPLE)
    assert all(docs[k] is not None for k in ("brief", "research", "story", "script", "bible", "timeline"))
    assert not docs["brief"].voice
    assert (sample / "episodes" / SAMPLE / "film.mjs").exists()


def test_every_film_in_the_repository_is_one_the_ledger_records():
    """The repository ships only films the pipeline made and recorded: an episode folder with
    no entry in ledger/videos.yaml is a leftover, and a recorded film must have its sources. A
    withdrawn film keeps its folder only while the roadmap has it to be made again."""
    films = {p.name for p in (ROOT / "episodes").iterdir() if p.is_dir()} if (ROOT / "episodes").exists() else set()
    videos = yaml.safe_load((ROOT / "ledger" / "videos.yaml").read_text(encoding="utf-8")).get("videos") or []
    # a record written without a status is a claim (the ledger leaves defaults out)
    roadmap = yaml.safe_load((ROOT / "ledger" / "roadmap.yaml").read_text(encoding="utf-8"))
    to_make = {e["story"] for e in roadmap.get("queue") or []}
    recorded = {v["slug"] for v in videos if v.get("status", "claimed") != "withdrawn" or v["story"]["id"] in to_make}
    assert films <= recorded, f"films with no ledger record: {sorted(films - recorded)}"
    for slug in films:
        for name in ("episode.yaml", "score.py", "film.mjs"):
            assert (ROOT / "episodes" / slug / name).exists(), f"{slug} lacks {name}"


def test_a_recorded_film_without_sources_here_names_the_commit_that_has_them():
    """A film made before the current library keeps its sources in git history: the ledger names
    the commit to check out and `make` there, so it can always be made again."""
    videos = yaml.safe_load((ROOT / "ledger" / "videos.yaml").read_text(encoding="utf-8")).get("videos") or []
    for v in videos:
        if v.get("approved_at") and not (ROOT / "episodes" / v["slug"]).exists():
            assert re.fullmatch(r"[0-9a-f]{40}", v.get("source_commit", "")), f"{v['slug']} has no source_commit"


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


def test_starter_is_a_valid_episode(tmp_path):
    ep = tmp_path / "episodes" / "starter"
    shutil.copytree(STARTER, ep)
    load_episode(tmp_path, "starter")
    docs = load_all(ep)
    assert docs["bible"] is not None and docs["timeline"] is not None
    assert docs["brief"].duration == pytest.approx(load_episode(tmp_path, "starter").duration)


def test_cli_new_then_check_reports_what_to_fill(monkeypatch, tmp_path, capsys):
    (tmp_path / "episodes").mkdir()
    shutil.copytree(ROOT / "ledger", tmp_path / "ledger")
    monkeypatch.setattr(cli, "ROOT", tmp_path)
    assert cli.main(["new", "dawn-test"]) == 0
    ep = tmp_path / "episodes" / "dawn-test"
    assert (ep / "film.mjs").exists() and (ep / "01_story" / "beats.yaml").exists()
    assert "slug: dawn-test" in (ep / "episode.yaml").read_text(encoding="utf-8")
    assert cli.main(["new", "dawn-test"]) == 1, "an existing episode is never overwritten"
    assert cli.main(["check", "dawn-test"]) == 2, "an unfilled episode fails its gates"
    assert "FAIL  story" in capsys.readouterr().out


def test_registry_lists_the_approved_films(tmp_path):
    assert load_registry(sample_root(tmp_path / "fresh")) == []
    reg = load_registry(sample_root(tmp_path / "made", made=True))
    assert [e["slug"] for e in reg] == [SAMPLE] and reg[0]["topic"]


def test_module_runs_as_a_command():
    r = subprocess.run([sys.executable, "-m", "sutradhar", "--help"], capture_output=True, text=True, cwd=ROOT)
    assert r.returncode == 0 and "make" in r.stdout and "storyboard" in r.stdout


@pytest.mark.skipif(shutil.which("node") is None, reason="node not installed")
def test_library_and_films_parse():
    for f in FILMS:
        r = subprocess.run(["node", "--check", str(f)], capture_output=True, text=True)
        assert r.returncode == 0, f"{f}: {r.stderr}"


def test_no_nondeterminism_in_the_picture():
    """Every frame must be a pure function of time: no Math.random or Date.now anywhere a frame
    is drawn (the renderer's own progress log is not a frame)."""
    for f in FILMS:
        if f.name == "render.mjs":
            continue
        src = re.sub(r"/\*.*?\*/|//[^\n]*", "", f.read_text(encoding="utf-8"), flags=re.S)
        assert "Math.random" not in src, f
        assert "Date.now" not in src, f


def test_every_planning_gate_passes_on_the_sample_film(sample):
    from sutradhar.pipeline import check

    gates = {g.stage: g for g in check(sample, SAMPLE, load_episode(sample, SAMPLE).duration)}
    assert {"brief", "research", "script", "story", "bible", "timeline"} <= set(gates)
    assert all(g.passed for g in gates.values()), [f for g in gates.values() for f in g.failures()]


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


def test_export_carries_what_the_film_is_timed_against(sample):
    data = json.loads(film.export(sample, SAMPLE).read_text(encoding="utf-8"))
    assert data["duration"] == pytest.approx(24.0) and data["fps"] == 30
    assert {c["id"] for c in data["cues"]} >= {"blessed"}
    assert len(data["beats"]) == 5 and data["timeline"]["sections"]


@NODE
def test_the_director_plans_every_plate_and_the_plan_gate_passes(sample):
    from sutradhar.pipeline import plan_gate

    g, plan = plan_gate(sample, SAMPLE)
    assert [s["place"] for s in plan["shots"]] == ["forest", "forest", "hut", "hut", "forest"]
    assert plan["shots"][0]["t0"] == 0 and plan["shots"][-1]["t1"] == pytest.approx(24.0)
    assert all(s["size"] and s["move"] for s in plan["shots"])
    assert g.passed, g.failures()


@NODE
def test_the_storyboard_sees_who_is_on_screen_and_can_be_signed_off(sample):
    from sutradhar.pipeline import continuity_gate, plan_gate

    _, plan = plan_gate(sample, SAMPLE)
    g, board = continuity_gate(sample, SAMPLE, plan["shots"])
    assert g.passed, g.failures()
    seen = {s["id"] for x in board["stills"] for s in x["subjects"]}
    assert {"yudhishthira", "bhima", "daksha"} <= seen  # puppets carry their library ids
    assert (film_dir(sample, SAMPLE) / "storyboard" / "storyboard.jpg").exists()
    assert not film.storyboard_approved(sample, SAMPLE)
    film.approve_storyboard(sample, SAMPLE)
    assert film.storyboard_approved(sample, SAMPLE)
    f = sample / "episodes" / SAMPLE / "film.mjs"
    f.write_text(f.read_text(encoding="utf-8") + "\n// changed\n", encoding="utf-8")
    assert not film.storyboard_approved(sample, SAMPLE), "a changed film needs its storyboard looked at again"
