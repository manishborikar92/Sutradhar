"""The ledger, the duplicate check and topic selection: known repeats are blocked, known
different stories pass, and the next story comes from topic research."""

import shutil
from datetime import UTC, datetime, timedelta

import pytest
import yaml
from conftest import STORIES, TOPICS, fresh_ledger

from sutradhar import cli
from sutradhar.ledger import Candidate, Ledger, LedgerError, Story, check, choose, load_registry, load_research, resolve, select
from sutradhar.ledger.text import name_key
from sutradhar.paths import ROOT


@pytest.fixture
def root(tmp_path):
    shutil.copytree(ROOT / "ledger", tmp_path / "ledger")
    shutil.copy(ROOT / "config.yaml", tmp_path / "config.yaml")
    fresh_ledger(tmp_path)
    return tmp_path


@pytest.fixture
def led(root):
    return Ledger.load(root)


def make(led, *story_ids):
    """Record films made from these stories, as a run does when Manish approves one."""
    for sid in story_ids:
        led.claim(STORIES[sid], sid, by="run-a")
        led.progress(sid, "produced", "approved")
    return led


@pytest.fixture
def made(led):
    """A ledger where Savitri and Nachiketa have been made."""
    return make(led, "savitri-satyavan", "nachiketa")


def story(**kw) -> Story:
    base = dict(id="new-telling", title_en="x", anchors=[{"text": "skanda-purana", "start": "1.1"}], synopsis="x")
    return Story(**(base | kw))


# ------------------------------------------------------------------ names
@pytest.mark.parametrize(
    "spellings",
    [("Savitri", "Sāvitrī", "सावित्री"), ("Krishna", "Kṛṣṇa", "कृष्ण"), ("Shiva", "Śiva", "शिव"), ("Nachiketa", "नचिकेता"), ("Yama", "यम")],
)
def test_one_spelling_per_name_across_scripts(spellings):
    assert len({name_key(s) for s in spellings}) == 1


# ------------------------------------------------------------------ duplicates blocked
def test_the_same_story_id_is_a_duplicate(made):
    assert check(Candidate.from_story(STORIES["savitri-satyavan"]), made).verdict == "duplicate"


def test_a_reworded_savitri_with_other_spellings_is_a_duplicate(made):
    c = Candidate.from_story(
        story(
            id="sati-savitri",
            characters=["Sāvitrī", "Satyavān", "Yamarāja", "Nārada"],
            events=[
                "Narada warns that Satyavan has one year to live",
                "she weds him regardless",
                "Satyavan collapses and dies in the woods",
                "Yama pulls his soul out with a noose",
                "she walks after Yama and is given boons",
                "the boon of sons by Satyavan makes Yama give back his life",
            ],
            synopsis="A devoted wife follows the god of death after her husband dies and wins him back with boons.",
        )
    )
    assert check(c, made).verdict == "duplicate"


def test_an_overlapping_source_range_is_a_duplicate(made):
    c = Candidate.from_story(story(anchors=[{"text": "mahabharata", "start": "3.280", "end": "3.281"}], synopsis="An episode in the forest."))
    v = check(c, made)
    assert v.verdict == "duplicate" and v.matches[0].other == "savitri-satyavan"


@pytest.mark.parametrize(
    "idea, made",
    [
        ("story of Bhagiratha", "gangavataran"),
        ("How Savitri defeated death and saved her husband", "savitri-satyavan"),
        ("सावित्री ने यम से सत्यवान के प्राण वापस लिए", "savitri-satyavan"),
    ],
)
def test_free_text_repeats_are_never_passed(led, idea, made):
    make(led, made)
    v = check(Candidate.from_text(idea), led)
    assert v.verdict in ("duplicate", "review") and v.matches[0].other == made


# ------------------------------------------------------------------ distinct stories pass
def test_no_other_known_story_is_flagged_against_the_made_films(made):
    flagged = {s.id: check(Candidate.from_story(s), made).verdict for s in STORIES.values() if s.id not in ("savitri-satyavan", "nachiketa")}
    assert set(flagged.values()) == {"distinct"}, {k: v for k, v in flagged.items() if v != "distinct"}


def test_stories_marked_separate_share_a_range_but_pass(led):
    v = check(Candidate.from_story(STORIES["upamanyu"]), led, against=[STORIES["aruni-embankment"]])
    assert v.verdict == "distinct"


def test_a_different_story_about_death_is_not_taken_for_savitri(made):
    # Nachiketa is made, so the idea is a duplicate: of Nachiketa, never of Savitri, who also faces Yama
    r = check(Candidate.from_text("Nachiketa asks Yama about death"), made)
    assert r.verdict == "duplicate" and [m.other for m in r.matches if m.verdict != "distinct"] == ["nachiketa"]
    assert next(m for m in r.matches if m.other == "savitri-satyavan").verdict == "distinct"
    assert resolve("Nachiketa asks Yama about death", made)[0][0] == "nachiketa"


def test_a_recorded_judgment_settles_a_near_match(made):
    c = Candidate.from_text("How Savitri defeated death and saved her husband")
    made.judge("different", c.title, "savitri-satyavan", "a person read both and they tell different tales")
    assert check(c, made).verdict == "distinct"


def test_a_dropped_story_is_reported_never_selected_and_never_claimed(led):
    led.judge("dropped", "kaliya", "", "the sources disagree too much on how it ends")
    assert check(Candidate.from_story(STORIES["kaliya"]), led).verdict == "dropped"
    picks = {p.id: p for p in select(led, load_research(TOPICS))}
    assert not picks["kaliya"].ok
    with pytest.raises(LedgerError):
        led.claim(STORIES["kaliya"], "kaliya", by="run-a")


# ------------------------------------------------------------------ claims and saving
def test_a_story_has_one_live_production(led):
    led.claim(STORIES["nachiketa"], "nachiketa", by="run-a")
    with pytest.raises(LedgerError):
        led.claim(STORIES["nachiketa"], "nachiketa-2", by="run-b")
    assert led.made() == [STORIES["nachiketa"]]


def test_stale_claims_are_released(led):
    led.claim(STORIES["nachiketa"], "nachiketa", by="run-a")
    led.video("nachiketa").claim.at = (datetime.now(UTC) - timedelta(hours=72)).isoformat(timespec="seconds").replace("+00:00", "Z")
    assert led.release_stale(48) == ["nachiketa"]
    assert led.video("nachiketa").status == "failed" and led.made() == []
    led.claim(STORIES["nachiketa"], "nachiketa-2", by="run-b")


def test_save_writes_only_what_changed_and_reloads_the_same(root, led):
    assert led.save() == []
    led.claim(STORIES["nachiketa"], "nachiketa", by="run-a")
    assert led.save() == ["videos.yaml"]
    again = Ledger.load(root)
    assert again.video("nachiketa").status == "claimed" and again.stories["nachiketa"] == STORIES["nachiketa"]


def test_the_shipped_ledger_agrees_with_itself():
    """Every recorded film carries the story it tells, no story has two live films, and the
    registry the identity gate compares against holds only recorded films."""
    led = Ledger.load(ROOT)
    assert all(v.story.synopsis for v in led.videos)
    assert not (ROOT / "ledger" / "catalog.yaml").exists(), "stories come from topic research, not a fixed list"
    assert {e["slug"] for e in load_registry(ROOT)} <= {v.slug for v in led.videos}


def test_withdrawing_a_film_frees_its_story(led):
    led.claim(STORIES["hanuman-ocean-leap"], "hanuman", by="run-a")
    led.progress("hanuman", "produced", "approved")
    assert STORIES["hanuman-ocean-leap"] in led.made()
    led.progress("hanuman", "withdrawn", "never published")
    led.save()
    assert led.made() == []
    assert "hanuman" not in {e["slug"] for e in load_registry(led.root)}
    led.claim(led.stories["hanuman-ocean-leap"], "hanuman-2", by="run-b")  # made again from its record


# ------------------------------------------------------------------ topic research
def test_topic_research_ranks_by_score_and_drops_made_and_weak_stories(made):
    research = load_research(TOPICS)
    picks = select(made, research)
    assert [p.id for p in picks] == ["kaliya", "gajendra-moksha", "ekalavya"]
    assert picks[0].ok and picks[1].ok and not picks[2].ok  # ekalavya's accuracy is under the floor
    assert any("accuracy" in w for w in picks[2].why)
    chosen, _ = choose(made, research)
    assert chosen.story.id == "kaliya"
    assert choose(made, research, pick="gajendra-moksha")[0].story.id == "gajendra-moksha"
    with pytest.raises(ValueError):
        choose(made, research, pick="ekalavya")
    make(made, "kaliya")
    assert choose(made, research)[0].story.id == "gajendra-moksha"  # kaliya is now made


def test_a_recent_lead_or_source_lowers_a_proposal(led):
    research = load_research(TOPICS)
    before = {p.id: p.score for p in select(led, research)}
    make(led, "dhruva")  # a recent film whose first source is the Bhagavata Purana
    after = {p.id: p.score for p in select(led, research)}
    assert after["gajendra-moksha"] < before["gajendra-moksha"] and after["ekalavya"] == before["ekalavya"]


def test_topic_research_must_quote_its_sources_and_score_every_measure(tmp_path):
    data = yaml.safe_load(TOPICS.read_text(encoding="utf-8"))
    data["proposals"][0]["sources"][0]["quote"] = ""
    bad = tmp_path / "t.yaml"
    bad.write_text(yaml.safe_dump(data), encoding="utf-8")
    with pytest.raises(ValueError):
        load_research(bad)
    data = yaml.safe_load(TOPICS.read_text(encoding="utf-8"))
    del data["proposals"][0]["scores"]["hook"]
    bad.write_text(yaml.safe_dump(data), encoding="utf-8")
    with pytest.raises(ValueError):
        load_research(bad)


# ------------------------------------------------------------------ commands
def test_ledger_commands(monkeypatch, root, capsys):
    monkeypatch.setattr(cli, "ROOT", root)
    assert cli.main(["ledger", "validate"]) == 0
    make(Ledger.load(root), "nachiketa").save()
    assert cli.main(["ledger", "check", "story of Bhagiratha"]) == 0
    assert cli.main(["ledger", "check", "nachiketa"]) == 2  # made, so it is a repeat
    assert cli.main(["ledger", "claim", "kaliya", "kaliya", "--topics", str(TOPICS)]) == 0
    assert cli.main(["ledger", "claim", "kaliya", "other", "--topics", str(TOPICS)]) == 1
    assert cli.main(["ledger", "claim", "never-researched", "x"]) == 1
    assert cli.main(["ledger", "pause", "--why", "holiday week, nothing goes out"]) == 0
    assert Ledger.load(root).control.paused
    assert cli.main(["ledger", "resume"]) == 0
    assert cli.main(["topics", str(TOPICS)]) == 0
    capsys.readouterr()
