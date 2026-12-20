"""The run: it picks and claims a story, stops where a document must be written, and resumes
after a stop or a kill without repeating paid work."""

import json
import shutil
from collections import Counter

import pytest
from conftest import SAMPLE, SAMPLE_DIR, STORIES, TOPICS

from sutradhar import cli
from sutradhar.gates import GateResult
from sutradhar.ledger import Ledger, choose, load_research
from sutradhar.paths import ROOT
from sutradhar.run import orchestrator as O
from sutradhar.run.preflight import preflight, record_voice_usage, voice_budget
from sutradhar.run.state import LOCK_FILE, STAGES, load_state


@pytest.fixture
def root(tmp_path, monkeypatch):
    shutil.copytree(ROOT / "ledger", tmp_path / "ledger")
    shutil.copy(ROOT / "config.yaml", tmp_path / "config.yaml")
    led = Ledger.load(tmp_path)
    led.control.publishing = "off"  # whatever the studio's own switch says, no test publishes
    led.save()
    (tmp_path / "episodes").mkdir()
    ok = GateResult("preflight")
    ok.add("all", True)
    monkeypatch.setattr(O, "preflight", lambda *a, **k: ok)
    return tmp_path


@pytest.fixture
def fake(monkeypatch):
    """Authored stages pass at once; make counts as paid work; review passes."""
    calls = Counter()
    kill = {"at": None}

    def stage(name, real=None, paid=False):
        def f(c):
            calls[name] += 1
            if kill["at"] == name:
                kill["at"] = None
                if real is not None:
                    real(c)  # killed after the stage did its work but before it was recorded
                raise KeyboardInterrupt("killed")
            if real is not None:
                return real(c)
            if paid:
                c.state.add_cost("renders", 1)
            return O.Outcome("done", f"{name} ok")

        return f

    def claim_non_narrated(c):
        out = orig_claim(c)
        bf = c.edir / "00_brief.yaml"
        if bf.exists():
            bf.write_text(bf.read_text(encoding="utf-8").replace("voice: true", "voice: false"), encoding="utf-8")
        return out

    orig_claim = O.STAGE_FUNCS["claim"]
    for name in ("research", "story", "plan", "animate", "animatic", "review"):
        monkeypatch.setitem(O.STAGE_FUNCS, name, stage(name))
    monkeypatch.setitem(O.STAGE_FUNCS, "make", stage("make", paid=True))
    monkeypatch.setitem(O.STAGE_FUNCS, "claim", stage("claim", real=claim_non_narrated))
    for name in ("preflight", "script", "voice"):
        monkeypatch.setitem(O.STAGE_FUNCS, name, stage(name, real=O.STAGE_FUNCS[name]))
    return calls, kill


def test_a_run_needs_topic_research_to_start(root):
    res = O.run(root)
    assert res["status"] == "blocked" and res["stage"] == "ideate" and "research topics" in res["message"]
    assert O.run(root, story="never-researched")["stage"] == "ideate"


def test_a_new_run_claims_the_top_researched_story_and_waits_for_research(root):
    top = choose(Ledger.load(root), load_research(TOPICS))[0].story.id
    res = O.run(root, topics=TOPICS)
    assert res["status"] == "needs_author" and res["stage"] == "research"
    assert res["write"] == [f"episodes/{res['slug']}/01_research/dossier.yaml"]
    led = Ledger.load(root)
    v = led.video(res["slug"])
    assert v.story_id == res["story_id"] == top and v.status == "in_production"
    topic = (root / "episodes" / res["slug"] / "01_research" / "topic.yaml").read_text(encoding="utf-8")
    assert f"id: {top}" in topic and "ranking:" in topic
    brief = (root / "episodes" / res["slug"] / "00_brief.yaml").read_text(encoding="utf-8")
    assert f"story_id: {top}" in brief and "voice: true" in brief and led.stories[top].title_en.split()[0] in brief
    assert O.EXIT[res["status"]] == 3
    again = O.run(root, res["slug"])
    assert again["stage"] == "research" and Ledger.load(root).video(res["slug"]).status == "in_production"


def test_an_episode_started_over_keeps_its_story(root, fake, monkeypatch):
    monkeypatch.setitem(O.STAGE_FUNCS, "package", lambda c: O.Outcome("done", "release folder built"))
    O.run(root, topics=TOPICS)
    (root / "episodes" / "kaliya" / "state.json").unlink()
    res = O.run(root, "kaliya")
    assert res["story_id"] == "kaliya" and res["status"] == "done"


def test_a_picked_proposal_is_used_and_a_made_story_refused(root):
    assert O.run(root, topics=TOPICS, pick="gajendra-moksha")["slug"] == "gajendra-moksha"
    assert O.run(root, topics=TOPICS, pick="ekalavya")["stage"] == "ideate"  # under the accuracy floor
    led = Ledger.load(root)
    led.claim(STORIES["savitri-satyavan"], "savitri", by="run-a")
    led.progress("savitri", "produced", "approved")
    led.save()
    res = O.run(root, story="savitri-satyavan")
    assert res["status"] == "blocked" and res["stage"] == "claim"


def test_unified_run_packages_and_never_publishes_or_commits(root, fake, monkeypatch):
    calls, _ = fake
    res = O.run(root, topics=TOPICS)
    assert res["status"] == "needs_author" and res["stage"] == "package"
    assert res["write"] == ["episodes/kaliya/07_release.yaml"] and (root / "episodes/kaliya/07_release.yaml").exists()
    monkeypatch.setitem(O.STAGE_FUNCS, "package", lambda c: O.Outcome("done", "release folder built"))
    res = O.run(root, "kaliya")
    assert res["status"] == "done", res
    assert "commit" not in res and "push" not in res and "youtube" not in res
    st = load_state(root / "episodes" / "kaliya", "kaliya")
    assert st.stages["script"].status == "skipped" and st.stages["voice"].status == "skipped"
    assert Ledger.load(root).video("kaliya").costs == {"renders": 1}
    assert not (root / "episodes" / "kaliya" / LOCK_FILE).exists()
    O.run(root, "kaliya")
    assert calls["make"] == 1, "a finished film is not rendered again"


@pytest.mark.parametrize("stage", ["claim", "research", "story", "plan", "animate", "animatic", "make", "review"])
def test_a_run_killed_at_any_stage_resumes_without_repeating_paid_work(root, fake, monkeypatch, stage):
    monkeypatch.setitem(O.STAGE_FUNCS, "package", lambda c: O.Outcome("done", "release folder built"))
    calls, kill = fake
    kill["at"] = stage
    with pytest.raises(KeyboardInterrupt):
        O.run(root, topics=TOPICS)
    edir = root / "episodes" / "kaliya"
    first = Counter(calls)
    res = O.run(root, "kaliya") if (edir / "state.json").exists() else O.run(root, topics=TOPICS)
    assert res["status"] == "done", res
    assert calls["make"] == 1 + (stage == "make"), "the render is paid for once (twice only if killed during it)"
    before = STAGES[STAGES.index("claim") : STAGES.index(stage)]
    for name in before:
        if name in first:
            assert calls[name] == first[name], f"{name} ran again after the kill at {stage}"
    assert load_state(edir, "kaliya").costs["renders"] == 1


def test_a_changed_input_reruns_only_from_that_stage(root, fake, monkeypatch):
    monkeypatch.setitem(O.STAGE_FUNCS, "package", lambda c: O.Outcome("done", "release folder built"))
    calls, _ = fake
    O.run(root, topics=TOPICS)
    scene = root / "episodes" / "kaliya" / "scene.js"
    scene.write_text(scene.read_text(encoding="utf-8") + "\n// tightened the leap\n", encoding="utf-8")
    O.run(root, "kaliya")
    assert calls["research"] == 1 and calls["plan"] == 1
    assert calls["animate"] == 2 and calls["make"] == 2 and calls["review"] == 2


def test_a_stale_lock_is_taken_over_and_a_live_one_refused(root, fake, monkeypatch):
    monkeypatch.setitem(O.STAGE_FUNCS, "package", lambda c: O.Outcome("done", "release folder built"))
    O.run(root, topics=TOPICS)
    lock = root / "episodes" / "kaliya" / LOCK_FILE
    lock.write_text(json.dumps({"pid": 999999999}), encoding="utf-8")
    assert O.run(root, "kaliya")["status"] == "done"
    import os

    lock.write_text(json.dumps({"pid": os.getppid()}), encoding="utf-8")
    with pytest.raises(RuntimeError, match="another run"):
        O.run(root, "kaliya")


def test_a_stage_that_keeps_failing_parks_the_episode(root, monkeypatch):
    monkeypatch.setitem(O.STAGE_FUNCS, "research", lambda c: O.Outcome("needs_author", "fix the dossier", failures=["facts_quoted"], repair=True))
    res = O.run(root, topics=TOPICS)
    for _ in range(3):
        res = O.run(root, "kaliya")
    assert res["status"] == "failed" and "parked" in res["message"]
    led = Ledger.load(root)
    assert led.video("kaliya").status == "failed" and "kaliya" not in {s.id for s in led.made()}


def test_a_dropped_story_is_recorded(root):
    res = O.run(root, topics=TOPICS)
    p = root / "episodes" / "kaliya" / "01_research" / "dossier.yaml"
    p.write_text(
        "story_id: kaliya\nsources: []\nfacts:\n  - {id: a, claim: x, source: s, ref: '1', quote: y}\n"
        "verdict: drop\nwhy: the tellings disagree on every key event\n",
        encoding="utf-8",
    )
    res = O.run(root, "kaliya")
    assert res["status"] == "failed"
    led = Ledger.load(root)
    assert led.dropped("kaliya") and O.run(root, topics=TOPICS)["slug"] == "gajendra-moksha"


def test_the_run_command_prints_the_next_step(root, monkeypatch, capsys):
    monkeypatch.setattr(cli, "ROOT", root)
    assert cli.main(["run", "--topics", str(TOPICS)]) == 3
    out = json.loads(capsys.readouterr().out)
    assert out["next"] == "python -m sutradhar run kaliya" and out["runbook"] == "docs/RUNBOOK.md#research"


def test_cli_drops_mode_commit_and_spend_flags(tmp_path):
    for bad in (
        ["run", "--mode", "auto"],
        ["run", "--commit"],
        ["run", "--spend"],
        ["voice", "make", "kaliya", "--spend"],
        ["preflight", "--mode", "semi"],
        ["preflight", "--commit"],
    ):
        with pytest.raises(SystemExit):
            cli.build_parser().parse_args(bad)


# ------------------------------------------------------------------ preflight
def _git(cwd, *a):
    import subprocess

    return subprocess.run(["git", "-C", str(cwd), *a], capture_output=True, text=True, check=True).stdout.strip()


def test_preflight_reads_a_fresh_voice_budget(tmp_path):
    shutil.copytree(ROOT / "ledger", tmp_path / "ledger")
    ok, why = voice_budget(tmp_path, 900)
    assert not ok and "no voice usage record" in why
    record_voice_usage(tmp_path, 47)
    assert not voice_budget(tmp_path, 900)[0]
    record_voice_usage(tmp_path, 5000)
    assert voice_budget(tmp_path, 900)[0]


def test_preflight_stops_a_paused_channel(tmp_path):
    shutil.copytree(ROOT / "ledger", tmp_path / "ledger")
    led = Ledger.load(tmp_path)
    led.control.paused, led.control.paused_reason = True, "exams this week"
    led.save()
    g = preflight(tmp_path, needs_render=False)
    assert not g.checks["not_paused"][0] and "exams" in g.checks["not_paused"][1]
    assert not preflight(tmp_path, needs_render=False, voice_chars=900).checks["voice_budget"][0]


def test_preflight_requires_main_in_git_repo_and_allows_non_git_dir(tmp_path):
    shutil.copytree(ROOT / "ledger", tmp_path / "ledger")
    shutil.copy(ROOT / "config.yaml", tmp_path / "config.yaml")
    assert preflight(tmp_path, needs_render=False).checks["on_branch"][0]
    _git(tmp_path, "init", "-b", "main")
    assert preflight(tmp_path, needs_render=False).checks["on_branch"][0]
    _git(tmp_path, "checkout", "-b", "feature")
    assert not preflight(tmp_path, needs_render=False).checks["on_branch"][0]
    _git(tmp_path, "checkout", "-b", "master")
    assert not preflight(tmp_path, needs_render=False).checks["on_branch"][0]


def test_animate_waits_for_the_blocking_and_the_score(tmp_path):
    """A film is blocked for the scene kit: the run waits for 06_blocking.yaml and score.py to
    differ from the starter, then runs the blocking gate. A film with its own scene.js needs no
    blocking."""
    from sutradhar.paths import STARTER

    (tmp_path / "episodes").mkdir()
    shutil.copytree(ROOT / "ledger", tmp_path / "ledger")
    edir = tmp_path / "episodes" / SAMPLE
    shutil.copytree(STARTER, edir)
    for f in ("episode.yaml", "04_shots.yaml", "05_timeline.yaml"):
        shutil.copy(SAMPLE_DIR / f, edir / f)
    c = O.Ctx(tmp_path, SAMPLE, state=None)
    out = O._animate(c)
    assert out.status == "needs_author" and out.write == ["episodes/sample/06_blocking.yaml", "episodes/sample/score.py"]

    shutil.copy(SAMPLE_DIR / "06_blocking.yaml", edir / "06_blocking.yaml")
    (edir / "score.py").write_text((edir / "score.py").read_text(encoding="utf-8") + "\n# the film's own score\n", encoding="utf-8")
    assert O._animate(c).status == "done"

    b = edir / "06_blocking.yaml"
    b.write_text(b.read_text(encoding="utf-8").replace("archetype: king", "archetype: emperor"), encoding="utf-8")
    out = O._animate(c)
    assert out.status == "needs_author" and out.repair and any("cast_from_library" in f for f in out.failures)

    b.unlink()
    (edir / "scene.js").write_text("// this film draws itself\n", encoding="utf-8")
    assert O._animate(c).status == "done"


def test_story_runs_before_script_and_animatic_requires_approve_before_make(tmp_path, monkeypatch, capsys):
    from sutradhar import animatic as A
    from sutradhar.paths import STARTER, build_dir

    assert STAGES.index("story") < STAGES.index("script") < STAGES.index("animatic") < STAGES.index("make")

    (tmp_path / "episodes").mkdir()
    shutil.copytree(ROOT / "ledger", tmp_path / "ledger")
    shutil.copy(ROOT / "config.yaml", tmp_path / "config.yaml")
    edir = tmp_path / "episodes" / SAMPLE
    shutil.copytree(STARTER, edir)
    shutil.copy(SAMPLE_DIR / "00_brief.yaml", edir / "00_brief.yaml")
    shutil.copy(SAMPLE_DIR / "01_research/dossier.yaml", edir / "01_research/dossier.yaml")

    c = O.Ctx(tmp_path, SAMPLE, state=load_state(edir, SAMPLE))
    # Untouched starter beats.yaml blocks at story before script
    out_story = O._story(c)
    assert out_story.status == "needs_author" and out_story.write == ["episodes/sample/01_story/beats.yaml"]

    # Mock heavy score/render for animatic stage flow
    shutil.copytree(SAMPLE_DIR, edir, dirs_exist_ok=True)
    monkeypatch.setattr(O.P, "build_score", lambda root, spec: None)
    monkeypatch.setattr(O.P, "build_master", lambda root, spec: None)

    def fake_anim(root, spec):
        adir = build_dir(root, spec.slug) / "animatic"
        adir.mkdir(parents=True, exist_ok=True)
        mp4 = adir / "animatic.mp4"
        mp4.write_bytes(b"fake-animatic-mp4")
        (adir / "contact_sheet.jpg").write_bytes(b"fake-jpg")
        cur = A.scene_inputs(root, spec.slug)
        import hashlib

        (adir / "meta.json").write_text(
            json.dumps({"slug": spec.slug, "inputs": cur, "sha256": hashlib.sha256(mp4.read_bytes()).hexdigest()}),
            encoding="utf-8",
        )
        return {"animatic": str(mp4), "contact_sheet": str(adir / "contact_sheet.jpg")}

    monkeypatch.setattr(A, "animatic", fake_anim)
    monkeypatch.setattr(cli, "ROOT", tmp_path)

    # First animatic run builds animatic and waits cleanly (repair=False)
    out = O._animatic(c)
    assert out.status == "needs_author" and not out.repair and "--approve" in out.message
    assert not A.animatic_approved(tmp_path, SAMPLE)

    # Approving via CLI signs off and unblocks stage
    assert cli.main(["animatic", SAMPLE, "--approve"]) == 0
    assert A.animatic_approved(tmp_path, SAMPLE)
    assert O._animatic(c).status == "done"

    # Editing timeline invalidates prior animatic approval
    tl = edir / "05_timeline.yaml"
    tl.write_text(tl.read_text(encoding="utf-8") + "\n# retimed\n", encoding="utf-8")
    assert not A.animatic_approved(tmp_path, SAMPLE)
    capsys.readouterr()
    assert cli.main(["animatic", SAMPLE, "--approve"]) == 1
    assert "re-run" in capsys.readouterr().err
