"""Research and script gates: nothing is stated in a film that a source does not say.

The researcher quotes the sources word for word (01_research/dossier.yaml); the writer's every
line names the quoted facts it rests on (01_story/script.yaml). The script gate then fails a
line that states something with no quoted fact behind it, a number the facts do not contain,
or an ending that leaves the story open for a "part 2" (only a season's episode before the last
may lead on to the next).
"""

from __future__ import annotations

import re

from ..config import config
from ..documents import Brief, Dossier, ReadThrough, Script, script_digest
from .common import GateResult
from .preproduction import aksharas

# Words that leave a film unfinished. A story Short ends on its own last beat; it never sends
# the viewer to another video for the ending.
CLIFFHANGERS = (
    "to be continued",
    "next video",
    "next episode",
    "next part",
    "part 2",
    "part two",
    "find out next",
    "stay tuned",
    "जारी रहेगा",
    "जारी है",
    "अगले भाग",
    "अगला भाग",
    "अगली कड़ी",
    "अगले वीडियो",
    "अगले एपिसोड",
    "भाग 2",
    "भाग २",
    "आगे क्या हुआ",
    "जानने के लिए देखें",
)
OPEN_ENDINGS = ("?", "…", "...", "।।?")
_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")


def leads_on(root, story_id: str) -> bool:
    """Is this story an episode of a season on the roadmap, with another to follow?"""
    if not root or not story_id:
        return False
    from ..ledger import Ledger

    r = Ledger.load(root).roadmap
    s = r.season_of(story_id)
    return s is not None and r.entry(story_id).ep < s.episodes


def _numbers(text: str) -> set[str]:
    return set(re.findall(r"\d+", text.translate(_DIGITS)))


def _devanagari_share(text: str) -> float:
    letters = [c for c in text if c.isalpha()]
    return sum("ऀ" <= c <= "ॿ" for c in letters) / len(letters) if letters else 1.0


def _opening_text(s: Script) -> str:
    """First substantive line stripped of any leading Speaker: label, normalized for cliché checks."""
    first = next((ln for ln in s.lines if ln.kind != "framing"), s.lines[0] if s.lines else None)
    if not first:
        return ""
    head, sep, rest = first.text.partition(":")
    body = rest.strip() if sep and len(head) <= 24 and " " not in head.strip() else first.text.strip()
    return " ".join(body.lower().split())


def _spoken_share_ok(s: Script, duration: float, cfg: dict, spoken_end: float | None = None) -> tuple[bool, str]:
    spoken = [ln for ln in s.lines if ln.kind != "caption"]
    if duration <= 0 or not spoken:
        return True, ""
    if spoken_end is not None:
        # once the takes are recorded their measured time replaces the estimate: the film need only
        # hold them (the timeline gate keeps its end close behind the last line)
        return spoken_end <= duration + 1e-6, f"the recorded narration runs to {spoken_end:.1f}s, past the film's {duration:.1f}s"
    aps = float(cfg.get("target_aksharas_per_second", 5.5))
    max_share = float(cfg.get("max_speech_share", 0.85))
    body = []
    for ln in spoken:
        head, sep, rest = ln.text.partition(":")
        body.append(rest.strip() if sep and len(head) <= 24 and " " not in head.strip() else ln.text.strip())
    est = sum(aksharas(t) for t in body) / aps + 0.35 * len(body)
    limit = duration * max_share
    return est <= limit + 1e-6, f"estimated speech {est:.1f}s exceeds {limit:.1f}s ({max_share:.0%} of {duration:.1f}s): narrow the story and cut lines"


def gate_research(d: Dossier, brief: Brief | None, root=None) -> GateResult:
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
    cited = {f.source for f in d.facts if f.source in ids}
    g.add("cross_checked", len(cited) >= min(2, cfg["min_sources"]), f"facts rest on {len(cited)} source(s); check them against a second")
    open_v = [v.what[:40] for v in d.variants if not v.choice.strip()]
    g.add("variants_decided", not open_v, f"say which telling the film follows: {open_v}")
    return g


def gate_script(s: Script, d: Dossier | None, brief: Brief | None, duration: float, root=None, *, spoken_end: float | None = None) -> GateResult:
    cfg = config(root)["script"] if root else config()["script"]
    g = GateResult("script")
    g.add("has_lines", bool(s.lines), "the script has no lines")
    g.add("dossier_exists", d is not None, "01_research/dossier.yaml is missing: every line rests on its quoted facts")
    facts = {f.id: f for f in d.facts} if d else {}
    empty = [ln.id for ln in s.lines if not ln.text.strip()]
    g.add("lines_have_text", not empty, f"empty lines {empty}")
    ids = [ln.id for ln in s.lines]
    g.add("line_ids_unique", len(ids) == len(set(ids)), f"repeated line ids {sorted({i for i in ids if ids.count(i) > 1})}")

    # every line that tells the story rests on quoted facts; only framing lines (a question to
    # the viewer, a title) state nothing
    unquoted = [ln.id for ln in s.lines if ln.kind != "framing" and not ln.facts]
    g.add("every_fact_quoted", not unquoted, f"lines that state something with no dossier fact behind them: {unquoted}")
    unknown = [f"{ln.id}:{f}" for ln in s.lines for f in ln.facts if f not in facts]
    g.add("facts_exist_in_dossier", not unknown, f"fact ids not in the dossier: {unknown}")
    stray = []
    for ln in s.lines:
        backed = set().union(*(_numbers(facts[f].claim + " " + facts[f].quote) for f in ln.facts if f in facts)) if ln.facts else set()
        stray += [f"{ln.id}:{n}" for n in _numbers(ln.text) if n not in backed]
    g.add("numbers_from_sources", not stray, f"numbers no cited fact contains: {stray}")
    used = {f for ln in s.lines for f in ln.facts if f in facts}
    g.add("uses_the_research", len(used) >= min(2, len(facts)) if facts else False, f"{len(used)} dossier facts used")

    # the film is complete: no "part 2", no question or trailing dots as the last word. A season's
    # episode ends its own part of the story, and may then point to the next.
    onward = leads_on(root, brief.story_id if brief else "")
    joined = " ".join(ln.text for ln in s.lines).lower()
    hooks = [c for c in CLIFFHANGERS if c in joined]
    g.add("no_cliffhanger", onward or not hooks, f"the film must end on its own; found {hooks}")
    last = s.lines[-1].text.strip() if s.lines else ""
    g.add("ending_resolves", bool(last) and (onward or not last.endswith(OPEN_ENDINGS)), f"the last line ends open: {last[-30:]!r}")
    g.add("ending_described", len(s.ending.strip()) > 10, "say how the last line closes the story")

    if (s.language or (brief.language if brief else "hi")) == "hi":
        weak = [ln.id for ln in s.lines if _devanagari_share(ln.text) < cfg["min_devanagari_share"]]
        g.add("written_in_devanagari", not weak, f"lines mostly not in Devanagari: {weak}")
    long_ = [f"{ln.id}:{aksharas(ln.text)}" for ln in s.lines if aksharas(ln.text) > cfg["max_segment_aksharas"]]
    g.add("lines_short_enough", not long_, f"split lines over {cfg['max_segment_aksharas']} aksharas: {long_}")
    min_hooks = int(cfg.get("min_hooks", 3))
    hooks_list = [h.strip() for h in s.hooks_considered if h.strip()]
    g.add("hooks_considered", len(hooks_list) >= min_hooks, f"list {min_hooks}+ opening hook candidates in hooks_considered (got {len(hooks_list)})")
    opened = _opening_text(s)
    cliche = next((c for c in cfg.get("cliche_openings", []) if opened.startswith(" ".join(c.lower().split()))), None)
    g.add("no_cliche_opening", cliche is None, f"replace cliché opening ({cliche!r}) with an immediate hook")
    if brief is None or brief.voice:
        fits, fit_msg = _spoken_share_ok(s, duration, cfg, spoken_end)
        g.add("spoken_duration_fits", fits, fit_msg)
    if brief is not None and brief.voice:
        g.add("has_spoken_lines", any(ln.kind != "caption" for ln in s.lines), "a narrated film needs a spoken line")
    return g


def gate_read_through(rt: ReadThrough | None, s: Script, root=None) -> GateResult:
    """The story editor has read this very script through and every question has a yes with
    its reason. The questions are a reader's, not rules: the editor decides, and says why."""
    cfg = (config(root) if root else config())["story_edit"]
    g = GateResult("read_through")
    digest = script_digest(s)
    g.add("read_through_exists", rt is not None, f"read the script through as its editor first: 01_story/read_through.yaml (script: {digest})")
    if rt is None:
        return g
    g.add("read_on_this_script", rt.script == digest, f"the script changed since it was read ({rt.script or 'none'}): read it again and set script: {digest}")
    asked = list(cfg["questions"])
    unanswered = [q for q in asked if q not in rt.answers or rt.answers[q].ok is None]
    g.add("every_question_answered", not unanswered, f"answer: {unanswered}")
    noes = [f"{q}: {a.note[:60]}" for q, a in rt.answers.items() if a.ok is False]
    g.add("nothing_left_open", not noes, f"change the script so these read yes, then read it again: {noes}")
    bare = [q for q, a in rt.answers.items() if a.ok is not None and len(a.note.strip()) < int(cfg["min_note_chars"])]
    g.add("answers_say_why", not bare, f"say what in the script shows it: {bare}")
    g.add(
        "owner_approved",
        rt.approved is True,
        "present 01_story/beats.yaml, 01_story/script.yaml and 01_story/read_through.yaml for owner approval, then set approved: true",
    )
    return g
