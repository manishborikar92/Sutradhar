"""The ledger and the duplicate check: known repeats are blocked, known different stories pass."""

import shutil
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from conftest import fresh_ledger

from sutradhar import cli
from sutradhar.ledger import Candidate, Ledger, LedgerError, Story, check, load_registry, rank, resolve
from sutradhar.ledger.text import name_key
from sutradhar.paths import ROOT

EPICS = Path(__file__).parent / "fixtures" / "epics" / "catalog.yaml"


@pytest.fixture
def root(tmp_path):
    """A ledger with Sutradhar's 42 epic and Purana stories: the duplicate check is tested on
    stories that share sources, casts and events, which the Silent Stories catalog rarely does."""
    shutil.copytree(ROOT / "ledger", tmp_path / "ledger")
    fresh_ledger(tmp_path)  # before the catalog swap: the shipped films' stories are not epics
    shutil.copy(EPICS, tmp_path / "ledger" / "catalog.yaml")
    # the epics are not scored for playing without words; that filter is tested on its own below
    cfg = (ROOT / "config.yaml").read_text(encoding="utf-8").replace("min_wordless: 4", "min_wordless: 0")
    (tmp_path / "config.yaml").write_text(cfg, encoding="utf-8")
    return tmp_path


@pytest.fixture
def led(root):
    return Ledger.load(root)


def make(led, *story_ids):
    """Record films made from these stories, as a run does when Manish approves one."""
    for sid in story_ids:
        led.claim(sid, sid, by="run-a", mode="offline")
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
    assert check(Candidate.from_story(made.stories["savitri-satyavan"]), made).verdict == "duplicate"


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
def test_no_available_catalog_story_is_flagged_against_the_made_films(made):
    led = made
    made = {s.id for s in led.made()}
    flagged = {s.id: check(Candidate.from_story(s), led).verdict for s in led.stories.values() if s.id not in made}
    assert set(flagged.values()) == {"distinct"}, {k: v for k, v in flagged.items() if v != "distinct"}


def test_stories_marked_separate_share_a_range_but_pass(led):
    v = check(Candidate.from_story(led.stories["upamanyu"]), led, against=[led.stories["aruni-embankment"]])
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


def test_a_dropped_story_is_reported_and_never_ranked(led):
    led.judge("dropped", "nachiketa", "", "the sources disagree too much on the third boon")
    assert check(Candidate.from_story(led.stories["nachiketa"]), led).verdict == "dropped"
    assert "nachiketa" not in [p.id for p in rank(led, 40)]


# ------------------------------------------------------------------ claims and saving
def test_a_story_has_one_live_production(led):
    led.claim("nachiketa", "nachiketa", by="run-a", mode="offline")
    with pytest.raises(LedgerError):
        led.claim("nachiketa", "nachiketa-2", by="run-b", mode="offline")
    assert led.stories["nachiketa"].status == "claimed"


def test_an_approved_unpublished_film_can_be_made_again(root, led):
    make(led, "nachiketa")
    with pytest.raises(LedgerError, match="--remake"):
        led.claim("nachiketa", "nachiketa-2", by="run-b", mode="offline")
    v = led.claim("nachiketa", "nachiketa-2", by="run-b", mode="offline", remake=True)
    assert v.replaces == "nachiketa" and led.live_video_for("nachiketa").slug == "nachiketa-2"
    with pytest.raises(LedgerError, match="already being made again"):
        led.claim("nachiketa", "nachiketa-3", by="run-c", mode="offline", remake=True)
    led.save()
    led = Ledger.load(root)  # two live productions are valid only as a film and its remake
    led.progress("nachiketa-2", "produced", "approved")
    assert led.video("nachiketa").status == "withdrawn" and "replaced by nachiketa-2" in led.video("nachiketa").history[-1]["why"]
    assert led.stories["nachiketa"].status == "produced"
    assert led.claim("nachiketa", "nachiketa-3", by="run-c", mode="offline", remake=True).replaces == "nachiketa-2"


def test_a_film_being_made_again_keeps_its_story_in_its_brief(led):
    from sutradhar.documents import Brief
    from sutradhar.gates.preproduction import gate_brief

    make(led, "nachiketa")
    led.claim("nachiketa", "nachiketa-2", by="run-b", mode="offline", remake=True)
    own = gate_brief(Brief(slug="nachiketa", topic="Nachiketa", story_id="nachiketa", duration=45.0), [], led)
    assert own.checks["story_free"][0], own.failures()
    other = gate_brief(Brief(slug="nachiketa-x", topic="Nachiketa", story_id="nachiketa", duration=45.0), [], led)
    assert not other.checks["story_free"][0]


def test_a_published_film_is_not_made_again(led):
    make(led, "nachiketa")
    led.progress("nachiketa", "published", "public")
    with pytest.raises(LedgerError, match="not uploaded"):
        led.claim("nachiketa", "nachiketa-2", by="run-b", mode="offline", remake=True)


def test_a_remake_is_not_judged_against_the_film_it_replaces(root, led):
    from sutradhar.identity import rivals
    from sutradhar.ledger import load_registry

    make(led, "nachiketa", "savitri-satyavan")
    for v in led.videos:
        v.identity = {"look": "toon"}
    led.claim("nachiketa", "nachiketa-2", by="run-b", mode="offline", remake=True)
    led.save()
    slugs = {e["slug"] for e in rivals(load_registry(root), "nachiketa-2")}
    assert slugs == {"savitri-satyavan"}


def test_stale_claims_are_released(led):
    led.claim("nachiketa", "nachiketa", by="run-a", mode="offline")
    led.video("nachiketa").claim.at = (datetime.now(UTC) - timedelta(hours=72)).isoformat(timespec="seconds").replace("+00:00", "Z")
    assert led.release_stale(48) == ["nachiketa"]
    assert led.video("nachiketa").status == "failed" and led.stories["nachiketa"].status == "available"
    led.claim("nachiketa", "nachiketa-2", by="run-b", mode="offline")


def test_save_writes_only_what_changed_and_reloads_the_same(root, led):
    assert led.save() == []
    led.claim("nachiketa", "nachiketa", by="run-a", mode="offline")
    assert sorted(led.save()) == ["catalog.yaml", "videos.yaml"]
    again = Ledger.load(root)
    assert again.video("nachiketa").status == "claimed" and again.stories["nachiketa"].status == "claimed"


def test_progress_moves_the_story(led):
    led.claim("nachiketa", "nachiketa", by="run-a", mode="offline")
    led.progress("nachiketa", "produced", "approved")
    assert led.stories["nachiketa"].status == "produced"
    assert "nachiketa" not in [p.id for p in rank(led, 40)]


def test_the_shipped_ledger_agrees_with_itself():
    """Every story a recorded film was made from is marked made, every other story is free,
    and the registry the identity gate compares against holds only recorded films."""
    led = Ledger.load(ROOT)
    made = {v.story_id for v in led.videos if v.status != "withdrawn"}
    for st in led.stories.values():
        assert (st.status != "available") == (st.id in made), st.id
    assert {e["slug"] for e in load_registry(ROOT)} <= {v.slug for v in led.videos}


def test_withdrawing_a_film_frees_its_story(led):
    led.claim("hanuman-ocean-leap", "hanuman", by="run-a", mode="offline")
    led.progress("hanuman", "produced", "approved")
    assert led.stories["hanuman-ocean-leap"].status == "produced"
    led.progress("hanuman", "withdrawn", "never published")
    led.save()
    assert led.stories["hanuman-ocean-leap"].status == "available"
    assert "hanuman" not in {e["slug"] for e in load_registry(led.root)}


# ------------------------------------------------------------------ ideas and commands
def test_ideate_prefers_variety(led):
    picks = rank(led, 10)
    assert picks and all(led.stories[p.id].status == "available" for p in picks)
    assert picks == sorted(picks, key=lambda p: (-p.score, p.id))


def test_ledger_commands(monkeypatch, root, capsys):
    monkeypatch.setattr(cli, "ROOT", root)
    assert cli.main(["ledger", "validate"]) == 0
    make(Ledger.load(root), "nachiketa").save()
    assert cli.main(["ledger", "check", "story of Bhagiratha"]) == 0
    assert cli.main(["ledger", "check", "nachiketa"]) == 2  # made, so it is a repeat
    assert cli.main(["ledger", "check", "hanuman-ocean-leap"]) == 0
    assert cli.main(["ledger", "claim", "hanuman-ocean-leap", "hanuman"]) == 0
    assert cli.main(["ledger", "claim", "hanuman-ocean-leap", "other"]) == 1
    assert cli.main(["ledger", "pause", "--why", "holiday week, nothing goes out"]) == 0
    assert Ledger.load(root).control.paused
    assert cli.main(["ledger", "resume"]) == 0
    assert cli.main(["ideate", "-n", "2"]) == 0
    capsys.readouterr()


# ------------------------------------------------------------------ Silent Stories catalog
@pytest.fixture
def silent(tmp_path):
    """The shipped Silent Stories ledger and config."""
    shutil.copytree(ROOT / "ledger", tmp_path / "ledger")
    shutil.copy(ROOT / "config.yaml", tmp_path / "config.yaml")
    return Ledger.load(tmp_path)


def test_the_silent_catalog_is_scored_for_playing_without_words(silent):
    assert len(silent.stories) >= 12
    for s in silent.stories.values():
        assert s.collection and 1 <= s.wordless <= 5 and s.tone, s.id


def test_ideate_offers_only_stories_that_play_silent(silent):
    picks = rank(silent, 50)
    assert picks and all(silent.stories[p.id].wordless >= 4 for p in picks)
    assert "tenali-wrestler" not in {p.id for p in picks}  # scored 3: it may turn on words


def test_ideate_never_offers_the_same_collection_twice_in_a_row(silent):
    free = next(s.id for s in silent.stories.values() if s.collection == "tenali" and s.status == "available")
    make(silent, free)
    top = rank(silent, 3)
    assert all(silent.stories[p.id].collection != "tenali" for p in top)


def test_a_sacred_story_cannot_be_told_as_comedy():
    with pytest.raises(ValueError, match="never as comedy"):
        story(sacred=True, tone="comedy")
