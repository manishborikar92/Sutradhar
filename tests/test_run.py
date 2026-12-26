"""The run: it picks and claims a story, stops where a document must be written, and resumes
after a stop or a kill without repeating paid work."""

import json
import shutil
from collections import Counter

import pytest
import yaml
from conftest import SAMPLE, SAMPLE_DIR, STORIES, TOPICS, link_dir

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
    monkeypatch.setattr(O.reader, "order_topics", lambda root, path, able: [p.story.id for p in able])  # as they were written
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

    def start_silent(c):
        out = begin(c)
        bf = c.edir / "00_brief.yaml"
        if bf.exists():
            bf.write_text(bf.read_text(encoding="utf-8").replace("voice: true", "voice: false"), encoding="utf-8")
        return out

    begin = O.STAGE_FUNCS["start"]
    for name in ("research", "tell", "go_ahead", "plan", "film", "look", "review"):
        monkeypatch.setitem(O.STAGE_FUNCS, name, stage(name))
    monkeypatch.setitem(O.STAGE_FUNCS, "make", stage("make", paid=True))
    monkeypatch.setitem(O.STAGE_FUNCS, "start", stage("start", real=start_silent))
    for name in ("voice", "release"):
        monkeypatch.setitem(O.STAGE_FUNCS, name, stage(name, real=O.STAGE_FUNCS[name]))
    return calls, kill


def test_a_run_needs_topic_research_to_start(root):
    assert O.run(root, story="never-researched")["stage"] == "start"
    assert O.run(root, "no-such-episode")["status"] == "blocked"
    assert not list((root / "episodes").iterdir())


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
    monkeypatch.setitem(O.STAGE_FUNCS, "release", lambda c: O.Outcome("done", "scheduled"))
    O.run(root, topics=TOPICS)
    (root / "episodes" / "kaliya" / "state.json").unlink()
    res = O.run(root, "kaliya")
    assert res["story_id"] == "kaliya" and res["status"] == "done"


def test_a_picked_proposal_is_used_and_a_made_story_refused(root):
    assert O.run(root, topics=TOPICS, pick="gajendra-moksha")["slug"] == "gajendra-moksha"
    bare = yaml.safe_load(TOPICS.read_text(encoding="utf-8"))
    next(p for p in bare["proposals"] if p["story"]["id"] == "ekalavya")["sources"][0]["primary"] = False
    (root / "bare.yaml").write_text(yaml.safe_dump(bare, allow_unicode=True), encoding="utf-8")
    assert O.run(root, topics=root / "bare.yaml", pick="ekalavya")["stage"] == "start"  # its own text is not quoted
    led = Ledger.load(root)
    led.claim(STORIES["savitri-satyavan"], "savitri", by="run-a")
    led.progress("savitri", "produced", "approved")
    led.save()
    res = O.run(root, story="savitri-satyavan")
    assert res["status"] == "blocked" and res["stage"] == "start"


def test_a_run_packages_a_film_once_and_never_commits(root, fake, monkeypatch):
    calls, _ = fake
    res = O.run(root, topics=TOPICS)
    assert res["status"] == "needs_author" and res["stage"] == "release"
    assert res["write"] == ["episodes/kaliya/04_release.yaml"] and (root / "episodes/kaliya/04_release.yaml").exists()
    monkeypatch.setitem(O.STAGE_FUNCS, "release", lambda c: O.Outcome("done", "scheduled"))
    res = O.run(root, "kaliya")
    assert res["status"] == "done", res
    assert "commit" not in res and "push" not in res and "youtube" not in res
    st = load_state(root / "episodes" / "kaliya", "kaliya")
    assert st.stages["voice"].status == "skipped"
    assert Ledger.load(root).video("kaliya").costs == {"renders": 1}
    assert not (root / "episodes" / "kaliya" / LOCK_FILE).exists()
    O.run(root, "kaliya")
    assert calls["make"] == 1, "a finished film is not rendered again"


@pytest.mark.parametrize("stage", ["start", "research", "tell", "go_ahead", "plan", "film", "look", "make", "review"])
def test_a_run_killed_at_any_stage_resumes_without_repeating_paid_work(root, fake, monkeypatch, stage):
    monkeypatch.setitem(O.STAGE_FUNCS, "release", lambda c: O.Outcome("done", "scheduled"))
    calls, kill = fake
    kill["at"] = stage
    with pytest.raises(KeyboardInterrupt):
        O.run(root, topics=TOPICS)
    edir = root / "episodes" / "kaliya"
    first = Counter(calls)
    res = O.run(root, "kaliya") if (edir / "state.json").exists() else O.run(root, topics=TOPICS)
    assert res["status"] == "done", res
    assert calls["make"] == 1 + (stage == "make"), "the render is paid for once (twice only if killed during it)"
    before = STAGES[1 : STAGES.index(stage)]  # the start checks the machine on every call
    for name in before:
        if name in first:
            assert calls[name] == first[name], f"{name} ran again after the kill at {stage}"
    assert load_state(edir, "kaliya").costs["renders"] == 1


def test_a_changed_input_reruns_only_from_that_stage(root, fake, monkeypatch):
    monkeypatch.setitem(O.STAGE_FUNCS, "release", lambda c: O.Outcome("done", "scheduled"))
    calls, _ = fake
    O.run(root, topics=TOPICS)
    picture = root / "episodes" / "kaliya" / "film.mjs"
    picture.write_text(picture.read_text(encoding="utf-8") + "\n// tightened the leap\n", encoding="utf-8")
    O.run(root, "kaliya")
    assert calls["research"] == 1 and calls["plan"] == 1
    assert calls["film"] == 2 and calls["look"] == 2 and calls["make"] == 2 and calls["review"] == 2


def test_a_stale_lock_is_taken_over_and_a_live_one_refused(root, fake, monkeypatch):
    monkeypatch.setitem(O.STAGE_FUNCS, "release", lambda c: O.Outcome("done", "scheduled"))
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


def test_a_stage_that_gets_further_each_time_is_not_parked(root, monkeypatch):
    faults = iter(["name a second source", "quote the text", "say which telling it follows", "copy the quote again", "give a reference"])
    monkeypatch.setitem(O.STAGE_FUNCS, "research", lambda c: O.Outcome("needs_author", next(faults), repair=True))
    O.run(root, topics=TOPICS)
    assert [O.run(root, "kaliya")["status"] for _ in range(4)] == ["needs_author"] * 4


def test_the_run_keeps_how_many_tries_and_minutes_a_stage_took(root, monkeypatch):
    clock = {"at": 0}

    def now():
        return f"2026-12-26T{clock['at'] // 60:02d}:{clock['at'] % 60:02d}:00Z"

    monkeypatch.setattr(O, "now", now)
    said = iter([("needs_author", 0), ("needs_author", 10), ("ask_owner", 5), ("needs_author", 40), ("needs_author", 300), ("done", 2)])
    monkeypatch.setitem(O.STAGE_FUNCS, "research", lambda c: O.Outcome(step[0], "x"))
    monkeypatch.setitem(O.STAGE_FUNCS, "tell", lambda c: O.Outcome("needs_author", "write it"))
    for n, step in enumerate(said):
        clock["at"] += step[1]
        res = O.run(root, "kaliya") if n else O.run(root, topics=TOPICS)
    got = load_state(root / "episodes" / "kaliya", "kaliya").effort()
    assert res["stage"] == "tell" and got["research"] == {"tries": 6, "minutes": 17}, "not the owner's 40 minutes, nor the 5 hours away"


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
    assert out["skills"] == [".claude/skills/story/SKILL.md"], "a stage names the craft it needs, and only that"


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


def _film_episode(tmp_path):
    """The sample film in a project of its own, with the theatre library beside it."""
    (tmp_path / "episodes").mkdir()
    shutil.copytree(ROOT / "ledger", tmp_path / "ledger")
    shutil.copy(ROOT / "config.yaml", tmp_path / "config.yaml")
    link_dir(tmp_path / "theatre", ROOT / "theatre")
    return tmp_path / "episodes" / SAMPLE


def test_the_film_stage_waits_for_the_film_and_the_score(tmp_path):
    """The run waits until film.mjs and score.py differ from the starter, then runs the plan gate."""
    from sutradhar.paths import STARTER

    edir = _film_episode(tmp_path)
    shutil.copytree(STARTER, edir)
    for f in ("episode.yaml", "02_bible.yaml", "03_timeline.yaml", "01_story/story.yaml"):
        shutil.copy(SAMPLE_DIR / f, edir / f)
    c = O.Ctx(tmp_path, SAMPLE, state=None)
    out = O._picture(c)
    assert out.status == "needs_author" and out.write == ["episodes/sample/film.mjs", "episodes/sample/score.py"]
    shutil.copy(SAMPLE_DIR / "film.mjs", edir / "film.mjs")
    shutil.copy(SAMPLE_DIR / "score.py", edir / "score.py")
    assert O._picture(c).status == "done"
    f = edir / "film.mjs"
    f.write_text(f.read_text(encoding="utf-8").replace("place: 'hut'", "place: 'palace'"), encoding="utf-8")
    out = O._picture(c)
    assert out.status == "needs_author" and out.repair and any("places_in_bible" in x for x in out.failures)
    f.write_text("export default {};\n// not a film\n", encoding="utf-8")
    out = O._picture(c)
    assert out.status == "needs_author" and "does not run" in out.message


def test_the_story_is_told_first_and_the_storyboard_is_signed_off_before_make(tmp_path, monkeypatch):
    from sutradhar import film
    from sutradhar.paths import STARTER

    assert STAGES.index("research") < STAGES.index("tell") < STAGES.index("film") < STAGES.index("look") < STAGES.index("make")
    edir = _film_episode(tmp_path)
    shutil.copytree(STARTER, edir)
    shutil.copy(SAMPLE_DIR / "00_brief.yaml", edir / "00_brief.yaml")
    shutil.copy(SAMPLE_DIR / "01_research/dossier.yaml", edir / "01_research/dossier.yaml")
    c = O.Ctx(tmp_path, SAMPLE, state=load_state(edir, SAMPLE))
    out_story = O._tell(c)
    assert out_story.status == "needs_author" and out_story.write == ["episodes/sample/01_story/story.yaml"]

    shutil.copytree(SAMPLE_DIR, edir, dirs_exist_ok=True)
    monkeypatch.setattr(cli, "ROOT", tmp_path)
    out = O._look(c)
    assert out.status == "needs_author" and not out.repair and "--approve" in out.message
    assert out.outputs["storyboard"].endswith("storyboard.jpg")
    assert cli.main(["storyboard", SAMPLE, "--approve"]) == 0
    assert film.storyboard_approved(tmp_path, SAMPLE) and O._look(c).status == "done"
    tl = edir / "03_timeline.yaml"
    tl.write_text(tl.read_text(encoding="utf-8") + "\n# retimed\n", encoding="utf-8")
    assert not film.storyboard_approved(tmp_path, SAMPLE), "a retimed film is looked at again"


# ------------------------------------------------------------------ the owner's yes
def stop_at(c, stage, shown):
    return O._owner(c, stage, shown, "look at this", {"what": shown})


def test_a_yes_covers_one_stop_and_exactly_what_was_shown(tmp_path):
    c = O.Ctx(tmp_path, "film", load_state(tmp_path, "film"))
    assert stop_at(c, "go_ahead", "v1").status == "ask_owner"
    assert stop_at(c, "go_ahead", "v1").show == {"what": "v1"}, "asked again, it shows the same"
    c.approved = "yes"
    changed = stop_at(c, "go_ahead", "v2")
    assert changed.status == "ask_owner" and "changed since" in changed.message
    assert stop_at(c, "go_ahead", "v2") is None, "now v2 is what they were shown"
    assert O._yes(c) == "yes" and not c.approved and not c.state.asked
    assert stop_at(c, "schedule", "film").status == "ask_owner", "one yes never passes two stops"


def test_a_yes_goes_with_a_film_that_is_waiting(root, fake, monkeypatch):
    assert "slug" in O.run(root, approved="yes")["message"]
    assert not list((root / "episodes").glob("*/state.json")), "a stray yes starts nothing"
    O.run(root, topics=TOPICS)
    res = O.run(root, "kaliya", approved="yes")
    assert res["status"] == "blocked" and "not waiting for the owner" in res["message"]
    assert O.run(root, "kaliya", approved="  ")["status"] == "blocked"


def test_the_owners_yes_is_kept_for_the_words_they_read(tmp_path):
    from sutradhar.run import approval as A

    e = tmp_path / "episodes" / "film" / "01_story"
    e.mkdir(parents=True)
    shutil.copytree(ROOT / "ledger", tmp_path / "ledger")
    story = "scenes:\n- beat: b\n  moments:\n  - {{ id: a, say: {text}, direction: {how}, facts: [f] }}\n"
    (e / "story.yaml").write_text(story.format(text="नमस्ते", how="warmly"), encoding="utf-8")
    A.give(tmp_path, "film", "go_ahead", A.script_shown(tmp_path, "film"), "haan", 100)
    A.spend(tmp_path, "film", 30)
    assert A.chars_left(tmp_path, "film") == 70 and A.load(tmp_path, "film")["go_ahead"].words == "haan"
    (e / "story.yaml").write_text(story.format(text="नमस्ते", how="awed"), encoding="utf-8")
    assert A.chars_left(tmp_path, "film") == 70, "a direction is not a word they read"
    (e / "story.yaml").write_text(story.format(text="प्रणाम", how="awed"), encoding="utf-8")
    assert A.chars_left(tmp_path, "film") == 0
