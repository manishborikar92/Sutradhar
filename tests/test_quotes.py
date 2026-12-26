"""Every quote is looked for on the page it cites: one written from memory does not pass."""

from __future__ import annotations

import shutil

import pytest
import yaml
from test_research import YEAR, Q, brief, dossier

from sutradhar import cli, net, quotes
from sutradhar.gates import gate_research
from sutradhar.paths import ROOT

TEXT, WIKI = "https://texts.example/3-281", "https://wiki.example/satyavan"
FILLER = "The forest was silent and the king of the dead walked ahead with the noose in his hand while the princess followed him step by step. " * 3
QUOTED = "<p>“Whither my husband is being <i>carried</i>, or whither he goes of&nbsp;his own accord, I will follow him thither.”</p>"
PAGE = f"<html><head><style>p {{ color: red }}</style></head><body><p>{FILLER}</p>{QUOTED}</body></html>"


@pytest.fixture
def web(tmp_path, monkeypatch):
    """Two pages, one of them without the quote it is cited for, and a count of how often each was opened."""
    shutil.copy(ROOT / "config.yaml", tmp_path / "config.yaml")
    (tmp_path / "episodes/savitri/01_research").mkdir(parents=True)
    pages = {TEXT: net.Response(200, PAGE.encode(), {"content-type": "text/html"}), WIKI: net.Response(200, f"<p>{FILLER}</p>".encode(), {})}
    opened = []

    def transport(method, url, headers, data, timeout):
        opened.append(url)
        if isinstance(pages[url], Exception):
            raise pages[url]
        return pages[url]

    monkeypatch.setattr(net, "transport", transport)
    return tmp_path, pages, opened


def cited():
    d = dossier()
    d.sources[0].url, d.sources[1].url = TEXT, WIKI
    d.facts = [d.facts[0], d.facts[2]]
    return d


def test_a_quote_that_is_not_on_its_page_fails_the_gate(web):
    root, pages, opened = web
    d = cited()
    got = quotes.look_up(root, "savitri", d)
    assert {k: v["quote"] for k, v in got.items()} == {"follow": "found", "year": "missing"}
    ok, why = gate_research(d, brief(), root, got).checks["quotes_on_their_page"]
    assert not ok and "year" in why
    quotes.look_up(root, "savitri", d)
    assert sorted(opened) == [TEXT, WIKI], "a page is opened once for the quotes it was read for"
    d.facts[1].quote = "the king of the dead walked ahead with the noose in his hand"
    assert quotes.look_up(root, "savitri", d)["year"]["quote"] == "found" and opened.count(WIKI) == 2


def test_a_page_that_will_not_open_is_named_for_the_owner_and_tried_again(web):
    root, pages, opened = web
    d = cited()
    pages[WIKI] = net.NetError("no route")
    got = quotes.look_up(root, "savitri", d)
    assert got["year"]["quote"] == "unread" and gate_research(d, brief(), root, got).checks["quotes_on_their_page"][0]
    assert quotes.unread(d, got) == [f"year: {WIKI} (no route)"]
    pages[WIKI] = net.Response(200, f"{FILLER} {YEAR}".encode(), {"content-type": "text/plain"})
    assert quotes.look_up(root, "savitri", d)["year"]["quote"] == "found"


def test_a_moved_page_is_followed(web):
    root, pages, _ = web
    pages[TEXT + "/new"] = pages[TEXT]
    pages[TEXT] = net.Response(301, b"", {"location": "/3-281/new"})
    assert quotes.look_up(root, "savitri", cited())["follow"]["quote"] == "found"


@pytest.mark.parametrize(
    "quote, there",
    [
        (Q, True),
        ("whither my husband is being carried ... I will follow him thither", True),  # something left out
        ("Whither my husband is being carried, or whither he goes of his own accord, I shall follow him thither.", True),  # one word printed otherwise
        ("Whither he goes I will follow, for I am his wife and that is my eternal duty.", False),  # what one would remember
        ("I will follow him thither, or whither he goes of his own accord, whither my husband is being carried.", False),  # its words, shuffled
    ],
)
def test_what_counts_as_the_same_words(quote, there):
    assert quotes.on_page(quote, quotes.words(quotes.page_text(PAGE)), 0.9) is there


def test_accents_and_devanagari_are_read_as_words():
    assert quotes.words("Śiva’s Kuśasthalī") == ["sivas", "kusasthali"]
    assert quotes.words("धर्मक्षेत्रे कुरुक्षेत्रे।") == quotes.words("धर्मक्षेत्रे, कुरुक्षेत्रे")
    assert len(quotes.words("धर्मक्षेत्रे कुरुक्षेत्रे")) == 2


def test_every_film_can_be_looked_up_at_once(web, monkeypatch, capsys):
    root, _, _ = web
    monkeypatch.setattr(cli, "ROOT", root)
    (root / "episodes/savitri/01_research/dossier.yaml").write_text(yaml.safe_dump(cited().model_dump(mode="json"), allow_unicode=True), encoding="utf-8")
    assert cli.main(["quotes"]) == 2
    assert capsys.readouterr().out == "savitri: 1 of 2 found on their page\n  not on its page: year\n"
