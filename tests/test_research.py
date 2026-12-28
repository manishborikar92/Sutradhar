"""The research gate: a film rests on facts copied word for word from its sources."""

import pytest
from conftest import SAMPLE_DIR

from sutradhar.documents import Brief, Dossier, load_all
from sutradhar.gates import gate_research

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
    return Brief(**({"slug": "savitri", "topic": "Savitri", "story_id": "savitri-satyavan"} | kw))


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


def test_the_sample_film_s_dossier_passes():
    d = load_all(SAMPLE_DIR)
    g = gate_research(d["research"], d["brief"])
    assert g.passed, g.failures()
    assert len({f.source for f in d["research"].facts}) >= 2
    tale = " ".join((SAMPLE_DIR / "01_research" / "source.md").read_text(encoding="utf-8").split())
    assert all(" ".join(f.quote.split()) in tale for f in d["research"].facts), "every quote is word for word"
