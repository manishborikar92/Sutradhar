"""The run: it picks and claims a story, stops where a document must be written, and resumes
after a stop or a kill without repeating paid work."""

import json
import shutil
from collections import Counter

import pytest

from sutradhar import cli
from sutradhar.gates import GateResult
from sutradhar.ledger import Ledger
from sutradhar.paths import ROOT
from sutradhar.run import orchestrator as O
from sutradhar.run.preflight import preflight, record_voice_usage, voice_budget
from sutradhar.run.state import LOCK_FILE, STAGES, load_state


@pytest.fixture
def root(tmp_path, monkeypatch):
    shutil.copytree(ROOT / "ledger", tmp_path / "ledger")
    shutil.copy(ROOT / "config.yaml", tmp_path / "config.yaml")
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
    res = O.run(root, mode="offline")
    assert res["status"] == "needs_author" and res["stage"] == "research"
    assert res["write"] == [f"episodes/{res['slug']}/01_research/dossier.yaml"]
    led = Ledger.load(root)
    v = led.video(res["slug"])
    assert v.story_id == res["story_id"] == "nachiketa" and v.status == "in_production"
    assert led.stories["nachiketa"].status == "claimed"
    brief = (root / "episodes" / res["slug"] / "00_brief.yaml").read_text(encoding="utf-8")
    assert "story_id: nachiketa" in brief and "Nachiketa" in brief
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


def test_a_semi_run_stops_before_publishing(root, fake):
    res = O.run(root, story="kaliya", mode="semi")
    assert res["status"] == "blocked" and res["stage"] == "package" and "phase 6" in res["message"]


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
