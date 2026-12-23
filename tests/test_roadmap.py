"""The roadmap: what the next command makes, which playlist a film belongs to, and its order
there. Each problem that could spoil the channel's organisation is planted here and must be caught."""

from __future__ import annotations

import shutil

import pytest
from conftest import STORIES, TOPICS, fresh_ledger

from sutradhar import cli
from sutradhar.gates import GateResult
from sutradhar.ledger import Ledger, LedgerError, RoadmapError, next_entry
from sutradhar.ledger import roadmap as RM
from sutradhar.ledger.roadmap import Entry, Roadmap
from sutradhar.paths import ROOT
from sutradhar.run import orchestrator as O

SHIVA = {"id": "shiva", "title": "शिव · Shiva Stories", "about": "Stories of Shiva."}
KINGS = {"id": "kings", "title": "राजा · Kings", "about": "Stories of kings."}


def road(queue, **kw) -> Roadmap:
    return Roadmap(**({"playlists": [SHIVA, KINGS], "queue": queue} | kw))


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
        ([{"story": "aa", "playlist": "nowhere", "place": 10}], "no playlist"),
        ([{"story": "aa", "playlist": "shiva"}], "no place"),
        ([{"story": "aa", "playlist": "shiva", "place": 10}, {"story": "aa", "playlist": "kings", "place": 10}], "listed twice"),
        ([{"story": "aa", "playlist": "shiva", "place": 10}, {"story": "bb", "playlist": "shiva", "place": 10}], "share place 10"),
    ],
)
def test_a_wrong_roadmap_is_caught_before_anything_is_made(led, queue, says):
    led.roadmap = road(queue)
    assert any(says in p for p in led.roadmap.problems()), led.roadmap.problems()
    with pytest.raises(RoadmapError, match=says):
        next_entry(led)


def test_a_finished_roadmap_stops_and_asks_the_owner(led):
    led.roadmap = road([{"story": "aa", "playlist": "shiva", "place": 10}])
    film(led, "aa", "scheduled")
    with pytest.raises(RoadmapError, match="finished.*owner"):
        next_entry(led)


def test_the_next_film_is_the_first_not_yet_on_its_way(led):
    places = (("aa", "shiva", 40), ("bb", "kings", 10), ("cc", "shiva", 10))
    led.roadmap = road([{"story": s, "playlist": p, "place": n} for s, p, n in places])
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
    led.roadmap = road([{"story": "aa", "playlist": "shiva", "place": 10}])
    if how == "failed":
        film(led, "aa", "failed")
    else:
        led.judge("dropped", "aa", "", "the sources do not support it")
    with pytest.raises(RoadmapError, match=how):
        next_entry(led)


# ------------------------------------------------------------------ order in a playlist
def test_a_film_goes_to_its_place_in_the_story_whenever_it_is_made():
    r = road([{"story": s, "playlist": "shiva", "place": p} for s, p in (("dd", 40), ("aa", 10), ("cc", 30), ("bb", 20))])
    there: list[str] = []
    for s in ("dd", "aa", "cc", "bb"):
        at = r.position(s, there)
        there.insert(len(there) if at is None else at, s)
    assert there == ["aa", "bb", "cc", "dd"] and r.in_order("shiva", there)
    assert r.position("bb", ["aa", "", "cc"]) == 2, "a video the ledger does not know stays where it is"
    assert not r.in_order("shiva", ["bb", "", "aa"])


# ------------------------------------------------------------------ the command that makes the next film
def test_the_next_film_carries_on_a_film_already_begun(root, led):
    led.roadmap = road([{"story": "kaliya", "playlist": "shiva", "place": 10}])
    led.save()
    first = O.run(root, topics=TOPICS, pick="kaliya")
    res = O.run(root)
    assert (res["slug"], res["stage"]) == (first["slug"], "research") and "Shiva Stories" in res["roadmap"]


def test_the_next_film_not_yet_researched_asks_for_its_research_only(root, led):
    led.roadmap = road([{"story": "never-seen", "tells": "Nala hears of Damayanti"}])
    led.save()
    res = O.run(root)
    assert res["status"] == "needs_author" and res["stage"] == "ideate" and "Nala hears of Damayanti" in res["message"]
    assert "--pick never-seen" in res["next"] and not Ledger.load(root).videos


def test_the_next_film_is_started_from_research_already_written(root, led):
    led.roadmap = road([{"story": "kaliya", "playlist": "shiva", "place": 10}])
    led.save()
    (root / "research" / "topics").mkdir(parents=True)
    shutil.copy(TOPICS, root / "research" / "topics" / "2026-12-01-x.yaml")
    assert O.run(root)["story_id"] == "kaliya"


def test_with_nothing_left_on_the_roadmap_no_film_is_started(root, led):
    led.roadmap = road([])
    led.save()
    res = O.run(root)
    assert res["status"] == "blocked" and "owner" in res["message"] and not list((root / "episodes").iterdir())


def test_the_channel_is_read_before_the_next_film_is_chosen(root, led, monkeypatch):
    led.roadmap = road([{"story": "aa", "playlist": "shiva", "place": 10}, {"story": "bb", "playlist": "shiva", "place": 20}])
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
    led.roadmap = road([{"story": "kaliya", "playlist": "shiva", "place": 10}])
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


# ------------------------------------------------------------------ the owner chooses the films, the agent their playlist
def put(*args) -> int:
    return cli.main(["roadmap", *args])


NEW = ("--title", "भक्त · Devotees", "--about", "Stories of devotees.", "--why", "no playlist holds devotees")


def test_a_chosen_film_joins_the_queue_at_the_end_or_before_another(root, led):
    led.roadmap = road([{"story": "aa", "playlist": "shiva", "place": 10}])
    led.save()
    assert put("add", "bb", "--tells", "a king's vow") == 0 and put("add", "cc", "--before", "aa") == 0
    q = Ledger.load(root).roadmap.queue
    assert [e.story for e in q] == ["cc", "aa", "bb"] and q[2].tells == "a king's vow" and not q[0].playlist
    assert put("add", "dd", "--before", "gone") == 1 and put("add", "bb", "--before", "cc") == 0
    q = Ledger.load(root).roadmap.queue
    assert [(e.story, e.playlist) for e in q] == [("bb", ""), ("cc", ""), ("aa", "shiva")], "moved, never listed twice"


def test_a_dropped_or_finished_film_is_not_queued(led):
    led.roadmap = road([])
    led.judge("dropped", "aa", "", "the sources do not support it")
    film(led, "bb", "scheduled")
    for s, says in (("aa", "dropped"), ("bb", "already on the channel")):
        with pytest.raises(RoadmapError, match=says):
            RM.add(led, s)


def test_a_film_is_placed_at_the_end_or_at_its_place_in_the_story(root, led):
    led.roadmap = road([{"story": "aa", "playlist": "shiva", "place": 10}, {"story": "bb"}, {"story": "cc"}])
    led.save()
    assert put("place", "bb", "--playlist", "shiva") == 0 and put("place", "cc", "--playlist", "shiva", "--at", "15") == 0
    assert Ledger.load(root).roadmap.order("shiva") == {"aa": 10, "bb": 20, "cc": 15}
    before = (root / "ledger" / "roadmap.yaml").read_bytes()
    assert put("place", "cc", "--playlist", "shiva", "--at", "10") == 1, "the place is taken"
    assert (root / "ledger" / "roadmap.yaml").read_bytes() == before


def test_a_new_playlist_is_made_only_with_a_title_words_and_a_reason(root, led, capsys):
    led.roadmap = road([{"story": "aa"}])
    led.save()
    assert put("place", "aa", "--playlist", "devotees") == 1
    assert "Shiva Stories" in capsys.readouterr().err, "it says which playlists stand"
    assert put("place", "aa", "--playlist", "devotees", *NEW[:4]) == 1, "no reason given"
    assert put("place", "aa", "--playlist", "devotees", *NEW) == 0
    r = Ledger.load(root).roadmap
    assert r.playlist_of("aa").title == "भक्त · Devotees" and r.playlist("devotees").why and r.entry("aa").place == 10
    assert put("place", "aa", "--playlist", "shiva") == 0
    assert Ledger.load(root).roadmap.playlist("devotees") is None, "an empty one made for a film since moved goes"


def test_a_second_playlist_of_the_same_name_is_refused(led):
    led.roadmap = road([{"story": "aa"}])
    with pytest.raises(RoadmapError, match="share the title"):
        RM.place(led, "aa", "shiva-2", title="शिव ·  shiva stories", about="The same again.", why="missed the first")
    assert [p.id for p in led.roadmap.playlists] == ["shiva", "kings"] and not led.roadmap.entry("aa").playlist


def test_placing_never_adds_a_film_nobody_chose(led):
    led.roadmap = road([])
    with pytest.raises(RoadmapError, match="the owner chooses"):
        RM.place(led, "aa", "shiva")
    film(led, "aa", "in_production")  # one the owner asked for by its subject
    RM.place(led, "aa", "shiva")
    assert led.roadmap.order("shiva") == {"aa": 10}


def test_a_film_that_is_out_stays_in_its_playlist(led):
    led.roadmap = road([{"story": "aa", "playlist": "shiva", "place": 10}])
    film(led, "aa", "scheduled")
    with pytest.raises(RoadmapError, match="waits for the owner"):
        RM.place(led, "aa", "kings")


def test_the_playlist_is_chosen_before_the_owner_reads_the_script(root, led):
    led.roadmap = road([{"story": "kaliya"}, {"story": "bb", "playlist": "kings", "place": 10}])
    led.save()
    c = O.Ctx(root, "kaliya", O.RunState(slug="kaliya", story_id="kaliya"))
    out = O._needs_playlist(c)
    assert out.status == "needs_author" and "roadmap place kaliya" in out.message and not out.repair
    assert any("Kings [bb]" in x for x in out.failures), "with the films each playlist holds"
    assert put("place", "kaliya", "--playlist", "kings") == 0 and O._needs_playlist(c) is None


def test_the_shipped_roadmap_agrees_with_itself_and_the_ledger():
    led = Ledger.load(ROOT)
    assert led.roadmap.problems() == []
    assert {v.story_id for v in led.videos} <= {e.story for e in led.roadmap.queue}, "every film is on it"
    assert all(led.roadmap.playlist_of(e.story) for e in led.roadmap.queue)


def test_a_story_cannot_be_placed_by_two_spellings_of_its_id():
    with pytest.raises(ValueError):
        Entry(story="Not An Id", playlist="shiva", place=1)
    assert issubclass(RoadmapError, LedgerError)
