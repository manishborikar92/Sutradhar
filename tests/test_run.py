"""The run: it picks and claims a story, stops where a document must be written, and resumes
after a stop or a kill without repeating paid work."""

import json
import shutil
from collections import Counter
from types import SimpleNamespace

import pytest
from conftest import SAMPLE, SAMPLE_DIR

from sutradhar import cli
from sutradhar.gates import GateResult
from sutradhar.ledger import Ledger, rank
from sutradhar.paths import ROOT
from sutradhar.run import orchestrator as O
from sutradhar.run.preflight import preflight, record_voice_usage, voice_budget
from sutradhar.run.state import LOCK_FILE, STAGES, load_state


@pytest.fixture
def root(tmp_path, monkeypatch):
    shutil.copytree(ROOT / "ledger", tmp_path / "ledger")
    shutil.copy(ROOT / "config.yaml", tmp_path / "config.yaml")
    led = Ledger.load(tmp_path)
    led.control.publishing = "dry_run"  # whatever the studio's own switch says, no test publishes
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

    for name in ("research", "plan", "animate", "review"):
        monkeypatch.setitem(O.STAGE_FUNCS, name, stage(name))
    monkeypatch.setitem(O.STAGE_FUNCS, "make", stage("make", paid=True))
    for name in ("preflight", "claim", "script", "voice"):
        monkeypatch.setitem(O.STAGE_FUNCS, name, stage(name, real=O.STAGE_FUNCS[name]))
    return calls, kill


def test_a_new_run_claims_the_top_story_and_waits_for_research(root):
    top = rank(Ledger.load(root), 1)[0].id
    res = O.run(root, mode="offline")
    assert res["status"] == "needs_author" and res["stage"] == "research"
    assert res["write"] == [f"episodes/{res['slug']}/01_research/dossier.yaml"]
    led = Ledger.load(root)
    v = led.video(res["slug"])
    assert v.story_id == res["story_id"] == top and v.status == "in_production"
    assert led.stories[top].status == "claimed"
    brief = (root / "episodes" / res["slug"] / "00_brief.yaml").read_text(encoding="utf-8")
    assert f"story_id: {top}" in brief and led.stories[top].title_en.split()[0] in brief
    assert O.EXIT[res["status"]] == 3
    again = O.run(root, res["slug"], mode="offline")
    assert again["stage"] == "research" and Ledger.load(root).video(res["slug"]).status == "in_production"


def test_an_episode_started_over_keeps_its_story(root, fake):
    O.run(root, story="kaliya", mode="offline")
    (root / "episodes" / "kaliya" / "state.json").unlink()
    res = O.run(root, "kaliya", mode="offline")
    assert res["story_id"] == "kaliya" and res["status"] == "done"


def test_a_named_story_is_used_and_a_made_one_refused(root):
    assert O.run(root, story="kaliya", mode="offline")["slug"] == "kaliya"
    led = Ledger.load(root)
    led.claim("savitri-satyavan", "savitri", by="run-a", mode="offline")
    led.progress("savitri", "produced", "approved")
    led.save()
    res = O.run(root, story="savitri-satyavan", mode="offline")
    assert res["status"] == "blocked" and res["stage"] == "claim"


def test_an_offline_run_ends_at_an_approved_film(root, fake):
    calls, _ = fake
    res = O.run(root, story="kaliya", mode="offline")
    assert res["status"] == "done", res
    st = load_state(root / "episodes" / "kaliya", "kaliya")
    assert {n: st.stages[n].status for n in ("package", "publish", "sync")} == dict.fromkeys(("package", "publish", "sync"), "skipped")
    assert st.stages["script"].status == "skipped" and st.stages["voice"].status == "skipped"
    assert Ledger.load(root).video("kaliya").costs == {"renders": 1}
    assert not (root / "episodes" / "kaliya" / LOCK_FILE).exists()
    O.run(root, "kaliya", mode="offline")
    assert calls["make"] == 1, "a finished film is not rendered again"


def test_a_semi_run_packages_and_stops_before_publishing(root, fake, monkeypatch):
    res = O.run(root, story="kaliya", mode="semi")
    assert res["status"] == "needs_author" and res["stage"] == "package"
    assert res["write"] == ["episodes/kaliya/07_release.yaml"] and (root / "episodes/kaliya/07_release.yaml").exists()
    monkeypatch.setitem(O.STAGE_FUNCS, "package", lambda c: O.Outcome("done", "release folder built"))
    res = O.run(root, "kaliya", mode="semi")
    st = load_state(root / "episodes" / "kaliya", "kaliya")
    assert res["status"] == "done" and st.stages["publish"].status == "skipped"
    assert "semi runs stop before publishing" in st.stages["publish"].detail


def test_an_auto_run_in_dry_run_publishing_completes_without_uploading(root, fake, monkeypatch):
    from sutradhar.publish import publisher as PB

    monkeypatch.setitem(O.STAGE_FUNCS, "package", lambda c: O.Outcome("done", "release folder built"))
    monkeypatch.setattr(PB, "plan", lambda root, slug, at=None: {"title": "Kaliya Daman", "publish_at": "2026-12-13T13:00:00Z"})

    def no_upload(*a, **k):
        raise AssertionError("a dry run must not upload")

    monkeypatch.setattr(PB, "publish", no_upload)
    assert Ledger.load(root).control.publishing == "dry_run"
    res = O.run(root, story="kaliya", mode="auto")
    st = load_state(root / "episodes" / "kaliya", "kaliya")
    assert res["status"] == "done", res
    assert st.stages["publish"].status == "done" and "dry run" in st.stages["publish"].detail
    assert st.stages["sync"].status == "skipped"


@pytest.mark.parametrize("stage", ["claim", "research", "plan", "animate", "make", "review"])
def test_a_run_killed_at_any_stage_resumes_without_repeating_paid_work(root, fake, stage):
    calls, kill = fake
    kill["at"] = stage
    with pytest.raises(KeyboardInterrupt):
        O.run(root, story="kaliya", mode="offline")
    edir = root / "episodes" / "kaliya"
    first = Counter(calls)
    res = O.run(root, "kaliya", mode="offline") if (edir / "state.json").exists() else O.run(root, story="kaliya", mode="offline")
    assert res["status"] == "done", res
    assert calls["make"] == 1 + (stage == "make"), "the render is paid for once (twice only if killed during it)"
    before = STAGES[STAGES.index("claim") : STAGES.index(stage)]
    for name in before:
        if name in first:
            assert calls[name] == first[name], f"{name} ran again after the kill at {stage}"
    assert load_state(edir, "kaliya").costs["renders"] == 1


def test_a_changed_input_reruns_only_from_that_stage(root, fake):
    calls, _ = fake
    O.run(root, story="kaliya", mode="offline")
    scene = root / "episodes" / "kaliya" / "scene.js"
    scene.write_text(scene.read_text(encoding="utf-8") + "\n// tightened the leap\n", encoding="utf-8")
    O.run(root, "kaliya", mode="offline")
    assert calls["research"] == 1 and calls["plan"] == 1
    assert calls["animate"] == 2 and calls["make"] == 2 and calls["review"] == 2


def test_a_stale_lock_is_taken_over_and_a_live_one_refused(root, fake):
    O.run(root, story="kaliya", mode="offline")
    lock = root / "episodes" / "kaliya" / LOCK_FILE
    lock.write_text(json.dumps({"pid": 999999999}), encoding="utf-8")
    assert O.run(root, "kaliya", mode="offline")["status"] == "done"
    import os

    lock.write_text(json.dumps({"pid": os.getppid()}), encoding="utf-8")
    with pytest.raises(RuntimeError, match="another run"):
        O.run(root, "kaliya", mode="offline")


def test_a_stage_that_keeps_failing_parks_the_episode(root, monkeypatch):
    monkeypatch.setitem(O.STAGE_FUNCS, "research", lambda c: O.Outcome("needs_author", "fix the dossier", failures=["facts_quoted"], repair=True))
    res = O.run(root, story="kaliya", mode="offline")
    for _ in range(3):
        res = O.run(root, "kaliya", mode="offline")
    assert res["status"] == "failed" and "parked" in res["message"]
    led = Ledger.load(root)
    assert led.video("kaliya").status == "failed" and led.stories["kaliya"].status == "available"


def test_a_dropped_story_is_recorded(root):
    res = O.run(root, story="kaliya", mode="offline")
    p = root / "episodes" / "kaliya" / "01_research" / "dossier.yaml"
    p.write_text(
        "story_id: kaliya\nsources: []\nfacts:\n  - {id: a, claim: x, source: s, ref: '1', quote: y}\n"
        "verdict: drop\nwhy: the tellings disagree on every key event\n",
        encoding="utf-8",
    )
    res = O.run(root, "kaliya", mode="offline")
    assert res["status"] == "failed"
    led = Ledger.load(root)
    assert led.dropped("kaliya") and led.stories["kaliya"].status == "rejected"


def test_the_run_command_prints_the_next_step(root, monkeypatch, capsys):
    monkeypatch.setattr(cli, "ROOT", root)
    assert cli.main(["run", "--story", "kaliya"]) == 3
    out = json.loads(capsys.readouterr().out)
    assert out["next"] == "python -m sutradhar run kaliya --mode offline" and out["runbook"] == "docs/RUNBOOK.md#research"


# ------------------------------------------------------------------ preflight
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
    assert not preflight(tmp_path, mode="semi", needs_render=False, voice_chars=900).checks["voice_budget"][0]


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


# ------------------------------------------------------------------ commit and push
def _git(cwd, *a):
    import subprocess

    return subprocess.run(["git", "-C", str(cwd), *a], capture_output=True, text=True, check=True).stdout.strip()


@pytest.fixture
def repo(root, tmp_path_factory):
    """The test root as a clone of a bare 'origin', on main, as Manish Borikar."""
    origin = tmp_path_factory.mktemp("origin") / "sutradhar.git"
    _git(tmp_path_factory.getbasetemp(), "init", "--bare", "-b", "main", str(origin))
    _git(root, "init", "-b", "main")
    _git(root, "config", "user.name", "Manish Borikar")
    _git(root, "config", "user.email", "manish@example.com")
    _git(root, "config", "commit.gpgsign", "false")
    _git(root, "remote", "add", "origin", str(origin))
    _git(root, "add", "-A")
    _git(root, "commit", "-m", "chore: start")
    _git(root, "push", "origin", "HEAD:refs/heads/main")
    return root, origin


def test_a_run_commits_its_episode_and_ledger_as_the_configured_author(repo):
    root, origin = repo
    (root / "episodes" / "kaliya").mkdir()
    (root / "episodes" / "kaliya" / "00_brief.yaml").write_text("slug: kaliya\n", encoding="utf-8")
    (root / "episodes" / "kaliya" / "state.json").write_text("{}\n", encoding="utf-8")
    (root / "notes.txt").write_text("not part of the episode\n", encoding="utf-8")
    h = O.commit_episode(root, "kaliya", "kaliya")
    assert h and _git(root, "log", "-1", "--format=%an|%s") == "Manish Borikar|feat(episode): add kaliya (kaliya)"
    assert "Co-Authored-By" not in _git(root, "log", "-1", "--format=%B")
    assert "state.json" not in _git(root, "show", "--stat", "HEAD")  # the run's bookkeeping stays local
    assert _git(root, "status", "--porcelain") == "?? episodes/kaliya/state.json\n?? notes.txt"
    assert O.commit_episode(root, "kaliya", "kaliya") == ""  # nothing new
    assert O.push(root) == "pushed to origin/main"
    assert _git(origin, "rev-parse", "--short", "main") == h


def test_a_run_never_commits_on_wrong_branch_or_as_someone_else(repo):
    root, _ = repo
    _git(root, "config", "user.name", "Claude")
    with pytest.raises(RuntimeError, match="Manish Borikar"):
        O.check_git_identity(root)
    _git(root, "config", "user.name", "Manish Borikar")
    _git(root, "checkout", "-b", "master")
    with pytest.raises(RuntimeError, match="refusing to commit on master"):
        O.commit_episode(root, "kaliya", "kaliya")
    _git(root, "checkout", "-b", "feature")
    with pytest.raises(RuntimeError, match="main"):
        O.check_git_identity(root)


def test_a_push_after_the_remote_moved_on_rebases_and_never_forces(repo, tmp_path_factory):
    root, origin = repo
    other = tmp_path_factory.mktemp("other") / "clone"
    _git(tmp_path_factory.getbasetemp(), "clone", "-b", "main", str(origin), str(other))
    _git(other, "config", "user.name", "Manish Borikar")
    _git(other, "config", "user.email", "manish@example.com")
    (other / "README-other.md").write_text("from another computer\n", encoding="utf-8")
    _git(other, "add", "-A")
    _git(other, "commit", "-m", "docs: note")
    _git(other, "push", "origin", "main")
    (root / "ledger" / "control.yaml").write_text((root / "ledger" / "control.yaml").read_text(encoding="utf-8") + "\n", encoding="utf-8")
    assert O.commit_episode(root, "kaliya", "kaliya", "chore(ledger): record kaliya upload state")
    assert O.push(root) == "rebased on origin/main and pushed"
    log = _git(origin, "log", "--format=%s", "main").splitlines()
    assert log[:3] == ["chore(ledger): record kaliya upload state", "docs: note", "chore: start"]


def test_a_push_with_no_remote_keeps_the_commit_and_says_so(repo):
    root, _ = repo
    _git(root, "remote", "remove", "origin")
    with pytest.raises(RuntimeError, match="no remote named 'origin'"):
        O.push(root)


def test_a_refused_push_still_reports_the_commit(repo):
    root, _ = repo
    _git(root, "remote", "remove", "origin")
    (root / "episodes" / "kaliya").mkdir()
    (root / "episodes" / "kaliya" / "00_brief.yaml").write_text("slug: kaliya\n", encoding="utf-8")
    c = SimpleNamespace(root=root, slug="kaliya", state=SimpleNamespace(story_id="kaliya", stages={}))
    out = O._save_to_git(c, {"status": "done", "stage": "sync"}, push_too=True)
    assert out["commit"] and out["git"].startswith(f"committed {out['commit']} but not pushed: ")


def _library_repo(root):
    """Shared library files committed with the repository, before the run starts."""
    for f in ("engine/look/cast.js", "sutradhar/audio/sfx.py"):
        (root / f).parent.mkdir(parents=True, exist_ok=True)
        (root / f).write_text("// v1\n" if f.endswith(".js") else "# v1\n", encoding="utf-8")
    _git(root, "add", "-A")
    _git(root, "commit", "-m", "feat: libraries")


def test_a_run_commits_the_library_pieces_its_film_added_and_leaves_the_rest(repo, monkeypatch):
    root, _ = repo
    _library_repo(root)
    (root / "engine/look/cast.js").write_text("// the owner's own work in progress\n", encoding="utf-8")
    st = O._start(root, None, "kaliya", "auto")
    assert st.library_base == ["engine/look/cast.js"]  # changed before the run: not the run's
    # the film needs a chariot and the creak of its wheels
    (root / "engine/look/chariot.js").write_text("export const chariot = 1;\n", encoding="utf-8")
    (root / "sutradhar/audio/sfx.py").write_text("# v1\n# wheel_creak\n", encoding="utf-8")
    (root / "episodes" / "kaliya").mkdir()
    (root / "episodes" / "kaliya" / "00_brief.yaml").write_text("slug: kaliya\n", encoding="utf-8")
    checked = []
    monkeypatch.setattr(O, "library_checks", lambda r, files: checked.append(files) or [])
    c = SimpleNamespace(root=root, slug="kaliya", state=st)
    out = O._save_to_git(c, {"status": "done", "stage": "sync"}, push_too=False)
    mine = ["engine/look/chariot.js", "sutradhar/audio/sfx.py"]
    assert checked == [mine] and out["library"] == mine
    assert out["library_left"] == {"files": ["engine/look/cast.js"], "why": "already changed before this run started"}
    shown = _git(root, "show", "--name-only", "--format=%B", "HEAD")
    assert "engine/look/chariot.js" in shown and "sutradhar/audio/sfx.py" in shown and "episodes/kaliya/00_brief.yaml" in shown
    assert "- engine/look/chariot.js" in shown  # the message lists what the film added
    assert _git(root, "status", "--porcelain", "--", "engine", "sutradhar") == "M engine/look/cast.js"


def test_a_run_leaves_library_changes_uncommitted_when_a_check_fails(repo, monkeypatch):
    root, _ = repo
    _library_repo(root)
    st = O._start(root, None, "kaliya", "auto")
    (root / "engine/look/chariot.js").write_text("export const chariot = ;\n", encoding="utf-8")
    (root / "episodes" / "kaliya").mkdir()
    (root / "episodes" / "kaliya" / "00_brief.yaml").write_text("slug: kaliya\n", encoding="utf-8")
    monkeypatch.setattr(O, "library_checks", lambda r, files: ["node --check engine/look/chariot.js failed: SyntaxError"])
    out = O._save_to_git(SimpleNamespace(root=root, slug="kaliya", state=st), {"status": "done", "stage": "sync"}, push_too=False)
    assert out["commit"] and "library" not in out
    assert out["library_left"]["files"] == ["engine/look/chariot.js"] and "SyntaxError" in out["library_left"]["why"]
    assert "chariot" not in _git(root, "show", "--name-only", "HEAD")
    # a run whose start recorded nothing commits no library file either, and a failed run none
    st.library_base = None
    assert O.library_to_commit(SimpleNamespace(root=root, state=st))[0] == []
    st.library_base = []
    (root / "ledger" / "control.yaml").write_text((root / "ledger" / "control.yaml").read_text(encoding="utf-8") + "\n", encoding="utf-8")
    out = O._save_to_git(SimpleNamespace(root=root, slug="kaliya", state=st), {"status": "failed", "stage": "make"}, push_too=False)
    assert out["commit"] and "library" not in out and "library_left" not in out


def test_the_library_checks_run_ruff_node_and_the_tests(tmp_path, monkeypatch):
    ran = []

    def fake(cmd, **k):
        ran.append(cmd[2:] if cmd[0] == O.sys.executable else cmd)
        return SimpleNamespace(returncode=1 if cmd[-1] == "no:cacheprovider" else 0, stdout="1 failed", stderr="")

    monkeypatch.setattr(O.subprocess, "run", fake)
    (tmp_path / "engine").mkdir()
    (tmp_path / "engine" / "a.js").write_text("1\n", encoding="utf-8")
    bad = O.library_checks(tmp_path, ["engine/a.js", "engine/gone.js", "sutradhar/audio/sfx.py"])
    assert ran[:3] == [["ruff", "check", "."], ["ruff", "format", "--check", "."], ["node", "--check", "engine/a.js"]]
    assert ran[3][:2] == ["pytest", "-q"] and len(bad) == 1 and bad[0].startswith("pytest -q")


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
    c = O.Ctx(tmp_path, SAMPLE, state=None, mode="offline")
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
