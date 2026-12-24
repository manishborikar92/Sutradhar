"""Some checks hold a film to facts and craftsmanship; others are advice, which a film may go
against with a written reason. The owner sees those reasons before the film is scheduled."""

from __future__ import annotations

import ast

import pytest
import yaml
from conftest import SAMPLE

from sutradhar import gates as G
from sutradhar import pipeline as P
from sutradhar.episode import load_episode
from sutradhar.gates.common import ADVICE, GateResult
from sutradhar.ledger import Ledger
from sutradhar.paths import ROOT, episode_dir

WHY = "the whole chase plays as one unbroken look, so the viewer runs with him"


def gate(name, ok=False):
    g = GateResult("plan")
    g.add(name, ok, "what was measured")
    return g


def because(root, slug=SAMPLE, **reasons):
    f = episode_dir(root, slug) / "choices.yaml"
    f.write_text(yaml.safe_dump({"because": reasons}, allow_unicode=True), encoding="utf-8")


def test_advice_passes_only_with_a_reason_and_a_strict_check_never_does():
    g = gate("shot_pace")
    assert not g.passed and "choices.yaml" in g.failures()[0]
    g.reasons = {"shot_pace": WHY}
    assert g.passed and not g.failures()
    assert g.departures() == [{"check": "shot_pace", "found": "what was measured", "because": WHY}]
    strict = gate("facts_quoted")
    strict.reasons = {"facts_quoted": WHY}
    assert not strict.passed and "choices.yaml" not in strict.failures()[0]
    kept = gate("shot_pace", ok=True)
    kept.reasons = {"shot_pace": WHY}
    assert kept.departures() == [], "a rule that was kept is not reported as broken"


def test_every_advice_name_is_a_check_that_exists():
    names = set()
    for f in (ROOT / "sutradhar").rglob("*.py"):
        for n in ast.walk(ast.parse(f.read_text(encoding="utf-8"))):
            if isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute) and n.func.attr == "add" and n.args and isinstance(n.args[0], ast.Constant):
                names.add(n.args[0].value)
    assert ADVICE <= names, ADVICE - names


def test_facts_words_and_technical_faults_are_never_advice():
    firm = {"facts_quoted", "every_fact_quoted", "numbers_from_sources", "captions_in_safe_zone", "captions_clear_faces", "voices_clear_of_the_bed"}
    assert not ADVICE & (firm | {"no_dead_air", "no_abrupt_cuts", "characters_distinct", "story_on_screen", "story_not_made_before"})


def test_the_reason_is_read_from_the_films_own_choices(sample):
    e = episode_dir(sample, SAMPLE)
    beats = yaml.safe_load((e / "01_story/beats.yaml").read_text(encoding="utf-8")) | {"turn_at": 4.0}
    (e / "01_story/beats.yaml").write_text(yaml.safe_dump(beats, allow_unicode=True), encoding="utf-8")
    find = lambda: next(g for g in P.check(sample, SAMPLE, load_episode(sample, SAMPLE).duration) if g.stage == "story")  # noqa: E731
    assert not find().passed
    because(sample, turn_in_film="the king turns back in the first seconds, and the film is what it cost him")
    assert find().passed and find().departures()[0]["check"] == "turn_in_film"


@pytest.mark.parametrize(
    "reasons, says",
    [({"facts_quoted": WHY}, "not advice"), ({"shot_pace": "looks better"}, "say why"), ({"shot_length": WHY}, "not advice")],
)
def test_a_reason_that_does_not_count_is_refused(sample, reasons, says):
    because(sample, **reasons)
    g = P.weigh(sample, SAMPLE, gate("palette_size", ok=True))
    assert not g.passed and says in " ".join(g.failures())


def test_a_rule_three_films_broke_is_proposed_for_dropping(sample):
    for slug in ("one", "two"):
        episode_dir(sample, slug).mkdir()
        because(sample, slug, shot_pace=WHY, hook_in_film=WHY)
    assert P.worn_rules(sample) == []
    because(sample, shot_pace=WHY)
    assert P.worn_rules(sample) == ["shot_pace"]


# ------------------------------------------------------------------ unlike the films before it
def like(opening="राजा वन में चला।", closing="और राजा लौट आया।", place="farmland", palette=("#2A1608", "#F4E6C8", "#D69646")):
    return {"slug": "before", "opening": opening, "closing": closing, "place": place, "palette": list(palette)}


def test_a_film_that_repeats_the_ones_before_it_is_told_what_repeats():
    here = like() | {"slug": "now"}
    fresh = like("समुद्र के बीच एक पर्वत उठा।", "पर्वत आज भी वहीं है।", "shore", ("#0A1E3C", "#9FD7FF", "#FFE6A0"))
    assert G.gate_fresh(here, [fresh]).passed
    for part, value in (("opening", here["opening"]), ("closing", here["closing"]), ("place", "farmland"), ("palette", ["#2C180A", "#F0E4C6", "#D09040"])):
        g = G.gate_fresh(here, [fresh | {part: value}])
        assert not g.passed and part in g.failures()[0] and "before" in g.failures()[0]
        g.reasons = {"unlike_recent_films": WHY}
        assert g.passed
    assert G.gate_fresh(here, []).passed


def test_a_film_is_compared_with_the_written_films_of_the_channel(sample):
    look = P.look(sample, SAMPLE)
    assert look["opening"] and look["place"] == "farmland" and len(look["palette"]) == 6
    assert P.fresh_gate(sample, SAMPLE).passed, "nothing else is made yet"
    import shutil

    shutil.copytree(episode_dir(sample, SAMPLE), episode_dir(sample, "twin"))
    led = Ledger.load(sample)
    other = led.video(SAMPLE).story.model_copy(update={"id": "another-tale", "anchors": []})
    v = led.video(SAMPLE).model_copy(update={"slug": "twin", "status": "scheduled", "story_id": other.id, "story": other})
    led.videos.append(v)
    led.save()
    g = P.fresh_gate(sample, SAMPLE)
    assert not g.passed and "twin" in g.failures()[0]
