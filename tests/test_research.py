"""Research and script gates: a line with no quoted fact behind it, or an ending that leaves
the story open, fails."""

import pytest
from conftest import SAMPLE_DIR

from sutradhar.documents import Brief, Dossier, Script, load_all
from sutradhar.gates import gate_research, gate_script

SONS = "Your sire, O auspicious lady, shall obtain a hundred illustrious sons,"
YEAR = "Satyavan was destined to die one year from that day"
Q = "Whither my husband is being carried, or whither he goes of his own accord, I will follow him thither."


def dossier(**kw) -> Dossier:
    d = dict(
        story_id="savitri-satyavan",
        sources=[
            {"id": "text", "title": "Mahabharata", "kind": "translation", "edition": "Ganguli"},
            {"id": "wiki", "title": "Savitri and Satyavan", "kind": "secondary", "url": "https://en.wikipedia.org/wiki/Satyavan"},
        ],
        facts=[
            {"id": "follow", "claim": "Savitri says she will follow her husband.", "source": "text", "ref": "3.281", "quote": Q},
            {
                "id": "sons",
                "claim": "Yama grants her 100 sons.",
                "source": "text",
                "ref": "3.281",
                "quote": "Your sire, O auspicious lady, shall obtain a hundred illustrious sons,",
            },
            {
                "id": "year",
                "claim": "Narada says he will die in one year.",
                "source": "wiki",
                "ref": "Plot",
                "quote": "Satyavan was destined to die one year from that day",
            },
        ],
    )
    return Dossier(**(d | kw))


def brief(**kw) -> Brief:
    return Brief(**({"slug": "savitri", "topic": "Savitri", "story_id": "savitri-satyavan", "duration": 30} | kw))


def script(lines, **kw) -> Script:
    return Script(**({"lines": lines, "ending": "she walks home beside him at dawn"} | kw))


GOOD = [
    {"id": "l1", "kind": "framing", "text": "क्या कोई मृत्यु से जीत सकता है"},
    {"id": "l2", "text": "सावित्री ने कहा, जहाँ मेरे पति जाएँगे, मैं भी वहीं जाऊँगी।", "facts": ["follow"]},
    {"id": "l3", "text": "नारद ने कहा था, एक वर्ष में सत्यवान की मृत्यु होगी।", "facts": ["year"]},
    {"id": "l4", "text": "यम ने सौ पुत्रों का वरदान दिया, और सत्यवान लौट आए।", "facts": ["sons"]},
]


def test_a_sourced_dossier_passes():
    g = gate_research(dossier(), brief())
    assert g.passed, g.failures()


@pytest.mark.parametrize(
    "change, check",
    [
        ({"sources": [{"id": "text", "title": "Mahabharata", "kind": "translation", "edition": "Ganguli"}]}, "enough_sources"),
        ({"story_id": "nachiketa"}, "story_matches_brief"),
        ({"verdict": "drop", "why": "the sources disagree"}, "verdict_go"),
    ],
)
def test_dossier_failures(change, check):
    assert not gate_research(dossier(**change), brief()).checks[check][0]


def test_a_paraphrase_is_not_a_quote():
    d = dossier()
    d.facts[0].quote = "she follows him"
    assert not gate_research(d, brief()).checks["facts_quoted"][0]


def test_only_retellings_fail():
    d = dossier()
    d.sources[0].kind = "secondary"
    assert not gate_research(d, brief()).checks["has_primary_text"][0]


def test_a_script_resting_on_quoted_facts_passes():
    g = gate_script(script(GOOD), dossier(), brief(), 30)
    assert g.passed, g.failures()


def test_a_line_with_no_quoted_fact_fails():
    bad = [*GOOD[:3], {"id": "l4", "text": "यम ने हार मान ली और सत्यवान लौट आए।"}]
    g = gate_script(script(bad), dossier(), brief(), 30)
    assert not g.checks["every_fact_quoted"][0]


def test_an_unknown_fact_id_fails():
    bad = [*GOOD[:3], {"id": "l4", "text": "सत्यवान लौट आए।", "facts": ["made-up"]}]
    assert not gate_script(script(bad), dossier(), brief(), 30).checks["facts_exist_in_dossier"][0]


def test_a_number_no_fact_contains_fails():
    bad = [*GOOD[:3], {"id": "l4", "text": "यम ने 7 वरदान दिए।", "facts": ["sons"]}]
    assert not gate_script(script(bad), dossier(), brief(), 30).checks["numbers_from_sources"][0]


@pytest.mark.parametrize(
    "last",
    ["आगे क्या हुआ, जानिए अगले भाग में।", "क्या यम मान जाएँगे?", "और फिर…", "To be continued in part 2"],
)
def test_a_cliffhanger_fails(last):
    lines = [*GOOD[:3], {"id": "l4", "text": last, "facts": ["sons"]}]
    g = gate_script(script(lines), dossier(), brief(), 30)
    assert not g.passed
    assert not (g.checks["no_cliffhanger"][0] and g.checks["ending_resolves"][0])


def test_a_script_without_a_dossier_fails():
    assert not gate_script(script(GOOD), None, brief(), 30).checks["dossier_exists"][0]


def test_narration_must_fit_the_length():
    g = gate_script(script(GOOD), dossier(), brief(voice=True), 90)
    assert not g.checks["speech_fits_length"][0], "four short lines cannot fill 90 s of narration"


def test_the_sample_film_s_dossier_and_script_pass():
    d = load_all(SAMPLE_DIR)
    g = gate_research(d["research"], d["brief"])
    assert g.passed, g.failures()
    assert len({f.source for f in d["research"].facts}) >= 2
    tale = " ".join((SAMPLE_DIR / "01_research" / "source.md").read_text(encoding="utf-8").split())
    assert all(" ".join(f.quote.split()) in tale for f in d["research"].facts), "every quote is word for word"
    assert gate_script(d["script"], d["research"], d["brief"], d["brief"].duration).passed


ACTION = [
    {"id": "a1", "kind": "action", "text": "Savitri walks after Yama as he carries Satyavan away.", "facts": ["follow"]},
    {"id": "a2", "kind": "action", "text": "Yama turns, sighs, and grants her the boon of sons.", "facts": ["sons"]},
    {"id": "a3", "kind": "action", "text": "Satyavan wakes in her lap at dawn.", "facts": ["year"]},
]


def test_a_wordless_script_of_action_lines_passes():
    g = gate_script(script(ACTION), dossier(), brief(wordless=True), 30)
    assert g.passed, g.failures()


def test_a_wordless_film_says_nothing():
    g = gate_script(script(GOOD), dossier(), brief(wordless=True), 30)
    assert not g.checks["wordless_only_action"][0]


def test_action_lines_still_rest_on_facts():
    bad = [ACTION[0] | {"facts": []}, *ACTION[1:]]
    assert not gate_script(script(bad), dossier(), brief(wordless=True), 30).checks["every_fact_quoted"][0]


def test_an_oral_tale_rests_on_three_retellings():
    told = [{"id": f"r{i}", "title": f"Telling {i}", "kind": "secondary", "url": f"https://site{i}.example/tale"} for i in range(3)]
    facts = [f | {"source": "r0" if i % 2 else "r1"} for i, f in enumerate(dossier().model_dump()["facts"])]
    assert gate_research(dossier(sources=told, facts=facts, oral=True), brief()).checks["has_primary_text"][0]
    assert not gate_research(dossier(sources=told, facts=facts), brief()).checks["has_primary_text"][0]
    two = told[:2] + [told[2] | {"url": "https://site0.example/other"}]
    assert not gate_research(dossier(sources=two, facts=facts, oral=True), brief()).checks["has_primary_text"][0]
