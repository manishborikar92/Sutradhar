"""The research gate: a fact is only a fact when a source says it, quoted word for word."""

from __future__ import annotations

from ..config import config
from ..documents import Brief, Dossier
from .common import GateResult


def gate_research(d: Dossier, brief: Brief | None, root=None, looked: dict[str, dict] | None = None) -> GateResult:
    """`looked`: what was found when each quote was looked for on its page (quotes.py)."""
    cfg = config(root)["research"] if root else config()["research"]
    g = GateResult("research")
    want = brief.story_id if brief else ""
    g.add("story_matches_brief", not want or d.story_id == want, f"dossier is for {d.story_id!r}, brief is {want!r}")
    g.add("verdict_go", d.verdict == "go", f"research verdict is {d.verdict}: {d.why or 'say why'}")
    ids = [s.id for s in d.sources]
    g.add("source_ids_unique", len(ids) == len(set(ids)), f"repeated source ids {sorted({i for i in ids if ids.count(i) > 1})}")
    g.add("enough_sources", len(d.sources) >= cfg["min_sources"], f"{len(d.sources)} sources, want {cfg['min_sources']}+")
    g.add("has_primary_text", any(s.kind in ("primary", "translation") for s in d.sources), "cite the text itself or a translation of it, not only retellings")
    findable = [s.id for s in d.sources if not (s.url.strip() or s.edition.strip())]
    g.add("sources_findable", not findable, f"give a url or an edition for {findable}")
    g.add("enough_facts", len(d.facts) >= 3, f"{len(d.facts)} facts, want 3+")
    fids = [f.id for f in d.facts]
    g.add("fact_ids_unique", len(fids) == len(set(fids)), f"repeated fact ids {sorted({i for i in fids if fids.count(i) > 1})}")
    unknown = [f.id for f in d.facts if f.source not in ids]
    g.add("facts_cite_known_sources", not unknown, f"facts citing a source not listed: {unknown}")
    noref = [f.id for f in d.facts if not f.ref.strip()]
    g.add("facts_have_refs", not noref, f"say where in the source: {noref}")
    short = [f.id for f in d.facts if len(f.quote.strip()) < cfg["min_quote_chars"]]
    g.add("facts_quoted", not short, f"quote at least {cfg['min_quote_chars']} characters word for word: {short}")
    same = [f.id for f in d.facts if " ".join(f.quote.split()).lower() == " ".join(f.claim.split()).lower()]
    g.add("claims_in_own_words", not same, f"the claim repeats the quote: {same}")
    quotes = [" ".join(f.quote.split()).lower() for f in d.facts]
    g.add("quotes_distinct", len(quotes) == len(set(quotes)), "two facts give the same quote")
    absent = [f.id for f in d.facts if (looked or {}).get(f.id, {}).get("quote") == "missing"]
    g.add("quotes_on_their_page", not absent, f"not on the page they cite; open it and copy the words again, or drop the fact: {absent}")
    cited = {f.source for f in d.facts if f.source in ids}
    g.add("cross_checked", len(cited) >= min(2, cfg["min_sources"]), f"facts rest on {len(cited)} source(s); check them against a second")
    open_v = [v.what[:40] for v in d.variants if not v.choice.strip()]
    g.add("variants_decided", not open_v, f"say which telling the film follows: {open_v}")
    return g
