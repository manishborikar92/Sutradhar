"""The roadmap: collections and seasons, what the next command makes, and the order films stand
in. Each problem that could spoil the channel's organisation is planted here and must be caught."""

from __future__ import annotations

import json
import shutil

import pytest
import yaml
from conftest import STORIES, TOPICS, fresh_ledger

from sutradhar import cli
from sutradhar.gates import GateResult
from sutradhar.gates.research import leads_on
from sutradhar.ledger import Candidate, Ledger, LedgerError, RoadmapError, check, next_entry, select
from sutradhar.ledger import load_research as load_topics
from sutradhar.ledger.roadmap import Entry, Roadmap, may_make
from sutradhar.paths import ROOT
from sutradhar.publish import release as R
from sutradhar.run import orchestrator as O

SHIVA = {"id": "shiva", "title": "शिव · Shiva Stories", "about": "Shiva.", "approved": "2026-12-23"}
KINGS = {"id": "kings", "title": "राजा · Kings", "about": "Kings.", "approved": "2026-12-23"}
NALA = {
    "id": "nala", "title": "नल-दमयंती · Nala Damayanti", "name": "Nala Damayanti", "about": "Nala.",
    "source": "mahabharata", "episodes": 3, "approved": "2026-12-23",
}  # fmt: skip


def road(queue, **kw) -> Roadmap:
    return Roadmap(**({"collections": [SHIVA, KINGS], "seasons": [NALA], "queue": queue} | kw))


@pytest.fixture
def root(tmp_path, monkeypatch):
    shutil.copytree(ROOT / "ledger", tmp_path / "ledger")
    shutil.copy(ROOT / "config.yaml", tmp_path / "config.yaml")
    (tmp_path / "episodes").mkdir()
    fresh_ledger(tmp_path)
    ok = GateResult("preflight")
    ok.add("all", True)
    monkeypatch.setattr(O, "preflight", lambda *a, **k: ok)
    monkeypatch.setattr(cli, "ROOT", tmp_path)
    return tmp_path


@pytest.fixture
def led(root):
    return Ledger.load(root)


def film(led, story, status):
    s = STORIES["kaliya"].model_copy(update={"id": story, "anchors": [], "kind": "folk"})
    led.claim(s, story, by="t")
    led.progress(story, status, "xx").youtube = {"id": f"yt-{story}", "url": f"https://youtu.be/yt-{story}"}


# ------------------------------------------------------------------ planted problems
@pytest.mark.parametrize(
    "queue, says",
    [
        ([{"story": "aa", "home": "nowhere", "place": 10}], "no collection or season"),
        ([{"story": "aa", "home": "shiva"}], "no place"),
        ([{"story": "aa", "home": "shiva", "place": 10}, {"story": "aa", "home": "kings", "place": 10}], "listed twice"),
        ([{"story": "aa", "home": "shiva", "place": 10}, {"story": "bb", "home": "shiva", "place": 10}], "share place 10"),
        ([{"story": "aa", "home": "nala"}], "no episode number"),
        ([{"story": "aa", "home": "nala", "ep": 1}, {"story": "cc", "home": "nala", "ep": 3}], "episode 3 where 2 is due"),
        ([{"story": "bb", "home": "nala", "ep": 2}, {"story": "aa", "home": "nala", "ep": 1}], "episode 2 where 1 is due"),
        ([{"story": f"n{i}", "home": "nala", "ep": i} for i in (1, 2, 3, 4)], "has 3 episodes"),
        ([{"story": "aa", "home": "shiva", "place": 10, "also": {"kings": 10, "nala": 1}}], "two playlists"),
        ([{"story": "aa", "home": "shiva", "place": 10, "also": {"shiva": 20}}], "two playlists"),
        ([{"story": "aa", "home": "shiva", "place": 10, "also": {"gone": 20}}], "no collection or season"),
    ],
)
def test_a_wrong_roadmap_is_caught_before_anything_is_made(led, queue, says):
    led.roadmap = road(queue)
    assert any(says in p for p in led.roadmap.problems()), led.roadmap.problems()
    with pytest.raises(RoadmapError, match=says):
        next_entry(led)


def test_a_finished_roadmap_stops_and_asks_for_proposals(led):
    led.roadmap = road([{"story": "aa", "home": "shiva", "place": 10}])
    film(led, "aa", "scheduled")
    with pytest.raises(RoadmapError, match="finished.*propose"):
        next_entry(led)


def test_a_season_the_owner_has_not_approved_is_refused(led):
    led.roadmap = road([{"story": "aa", "home": "nala", "ep": 1}], seasons=[NALA | {"approved": None}])
    assert led.roadmap.problems() == []
    with pytest.raises(RoadmapError, match="not approved"):
        next_entry(led)


def test_an_episode_waits_for_the_one_before_it_even_when_named(led):
    led.roadmap = road([{"story": s, "home": "nala", "ep": i} for i, s in enumerate(("aa", "bb", "cc"), 1)])
    assert "episode 1" in may_make(led, "bb") and may_make(led, "aa") == ""
    film(led, "aa", "in_production")
    assert "episode 1" in may_make(led, "bb")
    led.progress("aa", "scheduled", "xx")
    assert may_make(led, "bb") == "" and "episode 2" in may_make(led, "cc")


def test_the_next_film_is_the_first_not_yet_on_its_way(led):
    led.roadmap = road(
        [{"story": "aa", "home": "shiva", "place": 40}, {"story": "bb", "home": "kings", "place": 10}, {"story": "cc", "home": "shiva", "place": 10}]
    )
    assert next_entry(led).story == "aa"
    film(led, "aa", "packaged")
    assert next_entry(led).story == "aa", "a film is not done until it is scheduled"
    led.progress("aa", "scheduled", "xx")
    assert next_entry(led).story == "bb"
    film(led, "bb", "published")
    film(led, "cc", "withdrawn")
    assert next_entry(led).story == "cc", "a withdrawn film is made again"
    led.progress("aa", "withdrawn", "taken down")
    assert next_entry(led).story == "aa"


@pytest.mark.parametrize("how", ["failed", "dropped"])
def test_a_parked_or_dropped_film_stops_the_queue_for_the_owner(led, how):
    led.roadmap = road([{"story": "aa", "home": "shiva", "place": 10}])
    if how == "failed":
        film(led, "aa", "failed")
    else:
        led.judge("dropped", "aa", "", "the sources do not support it")
    with pytest.raises(RoadmapError, match=how):
        next_entry(led)


# ------------------------------------------------------------------ order in a playlist
def test_a_film_goes_to_its_place_in_the_story_whenever_it_is_made():
    r = road([{"story": s, "home": "shiva", "place": p} for s, p in (("dd", 40), ("aa", 10), ("cc", 30), ("bb", 20))])
    there: list[str] = []
    for s in ("dd", "aa", "cc", "bb"):
        at = r.position("shiva", s, there)
        there.insert(len(there) if at is None else at, s)
    assert there == ["aa", "bb", "cc", "dd"] and r.in_order("shiva", there)
    assert r.position("shiva", "bb", ["aa", "", "cc"]) == 2, "a video the ledger does not know stays where it is"
    assert not r.in_order("shiva", ["bb", "", "aa"])


def test_a_film_can_stand_in_a_second_playlist_at_its_own_place():
    r = road([{"story": "n1", "home": "nala", "ep": 1, "also": {"kings": 30}}, {"story": "kk", "home": "kings", "place": 40}])
    assert r.problems() == [] and [s.id for s in r.homes("n1")] == ["nala", "kings"]
    assert r.position("kings", "n1", ["kk"]) == 0


# ------------------------------------------------------------------ seasons against the other rules
def test_episodes_of_one_season_are_not_taken_for_repeats_of_each_other(led):
    a = STORIES["savitri-satyavan"]
    b = a.model_copy(update={"id": "savitri-2", "anchors": [], "kind": "folk"})
    led.claim(a, a.id, by="t")
    assert check(Candidate.from_story(b), led).verdict != "distinct"
    led.roadmap = road([{"story": a.id, "home": "nala", "ep": 1}, {"story": b.id, "home": "nala", "ep": 2}])
    assert check(Candidate.from_story(b), led).verdict == "distinct"
    same = a.model_copy(update={"id": "savitri-2"})
    assert check(Candidate.from_story(same), led).verdict == "duplicate", "the same passage is still never told twice"


def test_a_roadmap_story_loses_no_points_for_its_seasons_source_and_hero(led):
    led.claim(STORIES["kaliya"], "kaliya", by="t")
    led.progress("kaliya", "scheduled", "xx")
    res = load_topics(TOPICS)
    p = res.proposals[0].model_copy(deep=True)
    p.story = p.story.model_copy(update={"id": "next-ep", "characters": STORIES["kaliya"].characters[:2]})
    res.proposals = [p]
    assert any("recent film" in w for w in select(led, res)[0].why)
    led.roadmap = road([{"story": "next-ep", "home": "nala", "ep": 1}])
    assert not any("recent film" in w for w in select(led, res)[0].why)


def test_only_a_season_episode_before_the_last_may_lead_on(root, led):
    led.roadmap = road([{"story": s, "home": "nala", "ep": i} for i, s in enumerate(("aa", "bb", "cc"), 1)] + [{"story": "zz", "home": "shiva", "place": 10}])
    led.save()
    assert [leads_on(root, s) for s in ("aa", "bb", "cc", "zz", "unknown", "")] == [True, True, False, False, False, False]


def test_an_episodes_title_and_description_name_its_season_and_the_film_before(root, led):
    led.roadmap = road([{"story": s, "home": "nala", "ep": i} for i, s in enumerate(("aa", "bb", "cc"), 1)])
    film(led, "aa", "scheduled")
    film(led, "bb", "in_production")
    led.save()
    (root / "episodes" / "bb").mkdir()
    rel = {"title": "Hans ne kya kaha tha", "description": "Nala ki katha.", "hashtags": ["#Shorts"]}
    (root / "episodes" / "bb" / R.RELEASE_FILE).write_text(yaml.safe_dump(rel), encoding="utf-8")
    r = R.load_release(root, "bb")
    assert R.full_title(r) == "Hans ne kya kaha tha | Nala Damayanti Ep 2"
    assert "Nala Damayanti, Episode 2 / 3\nPichhla episode: https://youtu.be/yt-aa" in R.full_description(r, {})


# ------------------------------------------------------------------ the command that makes the next film
def test_the_next_film_carries_on_an_episode_already_begun(root, led):
    led.roadmap = road([{"story": "kaliya", "home": "shiva", "place": 10}])
    led.save()
    first = O.run(root, topics=TOPICS, pick="kaliya")
    res = O.run(root)
    assert (res["slug"], res["stage"]) == (first["slug"], "research") and "Shiva Stories" in res["roadmap"]


def test_the_next_film_not_yet_researched_asks_for_its_research_only(root, led):
    led.roadmap = road([{"story": "never-seen", "home": "nala", "ep": 1, "title": "Nala hears of Damayanti"}])
    led.save()
    res = O.run(root)
    assert res["status"] == "needs_author" and res["stage"] == "ideate" and "Nala hears of Damayanti" in res["message"]
    assert "--pick never-seen" in res["next"] and not Ledger.load(root).videos


def test_the_next_film_is_started_from_research_already_written(root, led):
    led.roadmap = road([{"story": "kaliya", "home": "shiva", "place": 10}])
    led.save()
    (root / "research" / "topics").mkdir(parents=True)
    shutil.copy(TOPICS, root / "research" / "topics" / "2026-12-01-x.yaml")
    assert O.run(root)["story_id"] == "kaliya"


def test_with_nothing_left_on_the_roadmap_no_film_is_started(root, led):
    led.roadmap = road([])
    led.save()
    res = O.run(root)
    assert res["status"] == "blocked" and "propose" in res["message"] and not list((root / "episodes").iterdir())


def test_the_channel_is_read_before_the_next_film_is_chosen(root, led, monkeypatch):
    led.roadmap = road([{"story": "aa", "home": "shiva", "place": 10}, {"story": "bb", "home": "shiva", "place": 20}])
    film(led, "aa", "scheduled")
    led.control.publishing = "on"
    led.save()

    def taken_down(r):
        x = Ledger.load(r)
        x.progress("aa", "withdrawn", "private on the channel")
        x.save()
        return {"changes": ["a: scheduled -> withdrawn"], "problems": []}

    monkeypatch.setattr(O, "read_channel", taken_down)
    res = O.run(root)
    assert res["slug"] == "aa" and res["channel"] == ["a: scheduled -> withdrawn"]

    def offline(r):
        raise RuntimeError("no connection")

    monkeypatch.setattr(O, "read_channel", offline)
    assert O.run(root)["status"] == "blocked"


def test_a_withdrawn_film_is_made_again_in_its_own_folder(root, led):
    led.roadmap = road([{"story": "kaliya", "home": "shiva", "place": 10}])
    led.save()
    slug = O.run(root, topics=TOPICS, pick="kaliya")["slug"]
    led = Ledger.load(root)
    led.video(slug).youtube = {"id": "old"}
    led.progress(slug, "withdrawn", "made private")
    led.save()
    st = O.load_state(root / "episodes" / slug, slug)
    for s in ("voice", "make", "package"):
        st.stage(s).status = "done"
    O.save_state(root / "episodes" / slug, st)
    res = O.run(root)
    v = Ledger.load(root).video(slug)
    assert res["slug"] == slug and v.status == "in_production" and v.earlier == [{"id": "old"}] and "id" not in v.youtube
    st = O.load_state(root / "episodes" / slug, slug)
    assert st.stage("voice").status == "done" and st.stage("make").status == st.stage("package").status == "pending"


def test_a_later_episode_named_outright_is_refused_before_it_is_claimed(root, led):
    led.roadmap = road([{"story": "xx", "home": "nala", "ep": 1}, {"story": "kaliya", "home": "nala", "ep": 2}])
    led.save()
    res = O.run(root, topics=TOPICS, pick="kaliya")
    assert res["status"] == "blocked" and "episode 1" in res["message"] and not Ledger.load(root).videos


# ------------------------------------------------------------------ the roadmap commands
def test_a_proposal_changes_nothing_until_it_is_approved(root, led, capsys):
    led.roadmap = road([{"story": "aa", "home": "shiva", "place": 10}], seasons=[])
    led.save()
    f = root / "new.yaml"
    new = {
        "seasons": [NALA | {"approved": None}],
        "queue": [{"story": "n1", "home": "nala", "ep": 1, "before": "aa"}, {"story": "bb", "home": "shiva", "place": 5}],
    }
    f.write_text(yaml.safe_dump(new, allow_unicode=True), encoding="utf-8")
    before = (root / "ledger" / "roadmap.yaml").read_bytes()
    assert cli.main(["roadmap", "propose", str(f)]) == 0
    assert (root / "ledger" / "roadmap.yaml").read_bytes() == before and "n1" in capsys.readouterr().out
    assert cli.main(["roadmap", "approve", "--from", str(f)]) == 0
    r = Ledger.load(root).roadmap
    assert [e.story for e in r.queue] == ["n1", "aa", "bb"] and r.seasons[0].approved


def test_a_proposal_that_breaks_the_roadmap_is_never_approved(root, led):
    led.roadmap = road([{"story": "aa", "home": "shiva", "place": 10}])
    film(led, "aa", "scheduled")
    led.save()
    f = root / "new.yaml"
    f.write_text(yaml.safe_dump({"queue": [{"story": "bb", "home": "shiva", "place": 10}]}), encoding="utf-8")
    assert cli.main(["roadmap", "propose", str(f)]) == 2 and cli.main(["roadmap", "approve", "--from", str(f)]) == 2
    assert [e.story for e in Ledger.load(root).roadmap.queue] == ["aa"]


def test_the_owners_yes_is_kept_with_its_date(root, led, capsys):
    led.roadmap = road([{"story": "aa", "home": "shiva", "place": 10}], collections=[SHIVA | {"approved": None}, KINGS])
    led.save()
    assert cli.main(["roadmap", "approve", "shiva"]) == 0
    assert Ledger.load(root).roadmap.shelves["shiva"].approved.startswith("20")
    assert cli.main(["roadmap", "approve", "nothing"]) == 1
    capsys.readouterr()
    assert cli.main(["roadmap", "show"]) == 0
    out = capsys.readouterr().out
    assert "Shiva Stories" in out and "next" in out


def test_the_shipped_roadmap_agrees_with_itself_and_the_ledger():
    led = Ledger.load(ROOT)
    assert led.roadmap.problems() == []
    assert {v.story_id for v in led.videos} <= {e.story for e in led.roadmap.queue}, "every film has a place"
    json.dumps(led.roadmap.model_dump())


def test_a_story_cannot_be_placed_by_two_spellings_of_its_id():
    with pytest.raises(ValueError):
        Entry(story="Not An Id", home="shiva", place=1)
    assert issubclass(RoadmapError, LedgerError)
