"""Is each quote in the dossier on the page it cites?

A quote written from memory reads like a real one. So every page a fact cites is opened once and the
quote looked for in its text; case, punctuation, accents and a few words the page prints otherwise do
not matter. What was found is kept in episodes/<slug>/01_research/quotes.yaml, for the exact quote and
page, so a page is not opened again until one of them changes.

    found     the quote stands on the page
    missing   the page was read and the quote is not on it: the research gate fails
    unread    the page would not open, holds no text here, or the source gives no address: the owner
              is told, and it is tried again next time
"""

from __future__ import annotations

import hashlib
import html
import re
import unicodedata
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from difflib import SequenceMatcher
from pathlib import Path
from urllib.parse import quote as escape
from urllib.parse import urljoin

import yaml

from . import net
from .config import config
from .documents import Dossier, QuotedFact, read_yaml
from .paths import episode_dir

FILE = "01_research/quotes.yaml"
HEAD = "# Each quote of the dossier looked for on the page it cites, written by `run` (sutradhar/quotes.py).\n"
_REDIRECTS = 5
_LEAST_WORDS = 40  # a page with fewer holds no text to look in: a shell that fills itself with scripts


def words(text: str) -> list[str]:
    """The text's words without case, accents or punctuation."""
    plain = "".join(c for c in unicodedata.normalize("NFKD", text) if not unicodedata.combining(c) or "\u0900" <= c <= "\u0dff")
    return re.findall(r"(?:[^\W_]|[\u0900-\u0963\u0966-\u0dff])+", re.sub(r"['’ʼ]", "", plain.casefold()))


def page_text(body: str) -> str:
    body = re.sub(r"(?is)<(script|style|noscript)\b.*?</\1>", " ", body)
    body = re.sub(r"(?s)<!--.*?-->|<[^>]*>", " ", body)
    return html.unescape(body)


def on_page(quote: str, page: list[str], least: float) -> bool:
    """Every part of the quote (an ellipsis leaves something out) is on the page, in its order there,
    with at least this share of its words."""
    whole = " " + " ".join(page) + " "
    parts = [w for w in (words(p) for p in re.split(r"\.\s*\.\s*\.|…|\[[^\]]*\]", quote)) if w]
    return bool(parts) and all(f" {' '.join(p)} " in whole or _nearly(p, page, least) for p in parts)


def _nearly(part: list[str], page: list[str], least: float) -> bool:
    n, want = len(part), Counter(part)
    have: Counter = Counter()
    shared = 0
    for i, w in enumerate(page):  # slide a window as long as the quote, counting the words they share
        have[w] += 1
        shared += have[w] <= want[w]
        if i >= n:
            old = page[i - n]
            shared -= have[old] <= want[old]
            have[old] -= 1
        if shared >= least * n:
            around = page[max(0, i - n + 1) : i + 1]
            if sum(m.size for m in SequenceMatcher(None, part, around, autojunk=False).get_matching_blocks()) >= least * n:
                return True
    return False


def _open(url: str) -> list[str] | str:
    """The page's words, or why it cannot be read."""
    at = re.sub(r"^(https://github\.com/[^/]+/[^/]+)/blob/", r"\1/raw/", url)  # the file itself, not the viewer around it
    try:
        for _ in range(_REDIRECTS):
            r = net.request(
                "GET",
                escape(at, safe=":/?&=#%~+,;@!$'()*"),
                headers={"User-Agent": "Mozilla/5.0 (compatible; quote check)", "Accept": "text/html,text/plain,*/*"},
            )
            if r.status not in (301, 302, 303, 307, 308):
                break
            at = urljoin(at, r.headers.get("location", ""))
    except (net.NetError, ValueError) as e:
        return str(e)[:120]
    if not r.ok:
        return f"the page answered {r.status}"
    kind = r.headers.get("content-type", "")
    if "pdf" in kind or r.body[:4] == b"%PDF":
        return "the page is a PDF"
    charset = re.search(r"charset=[\"']?([\w-]+)", kind) or re.search(rb"charset=[\"']?([\w-]+)", r.body[:2000])
    name = charset.group(1) if charset else "utf-8"
    try:
        body = r.body.decode(name if isinstance(name, str) else name.decode(), "replace")
    except LookupError:
        body = r.body.decode("utf-8", "replace")
    got = words(body if "plain" in kind else page_text(body))
    return got if len(got) >= _LEAST_WORDS else "the page holds no text without a browser"


def _of(f: QuotedFact, url: str) -> str:
    return hashlib.sha256(f"{url}|{f.quote}".encode()).hexdigest()[:12]


def load(root: Path, slug: str) -> dict[str, dict]:
    p = episode_dir(root, slug) / FILE
    return (read_yaml(p.read_text(encoding="utf-8")) or {}) if p.exists() else {}


def looked_up(d: Dossier, kept: dict[str, dict]) -> dict[str, dict]:
    """What is known of each fact's quote as it stands now."""
    urls = {s.id: s.url for s in d.sources}
    return {f.id: kept[f.id] for f in d.facts if f.id in kept and kept[f.id]["of"] == _of(f, urls.get(f.source, ""))}


def look_up(root: Path, slug: str, d: Dossier) -> dict[str, dict]:
    """Open every page still to be read and look for its quotes; keep and return what was found."""
    urls = {s.id: s.url for s in d.sources}
    known = {k: v for k, v in looked_up(d, load(root, slug)).items() if v["quote"] != "unread"}
    todo = sorted({urls.get(f.source, "") for f in d.facts if f.id not in known} - {""})
    with ThreadPoolExecutor(max_workers=6) as pool:
        pages = dict(zip(todo, pool.map(_open, todo), strict=True))
    least = config(root)["research"]["quote_match"]
    out = {}
    for f in d.facts:
        url = urls.get(f.source, "")
        page = pages.get(url, "the source gives no address")
        if f.id in known:
            out[f.id] = known[f.id]
        elif isinstance(page, str):
            out[f.id] = {"of": _of(f, url), "quote": "unread", "why": page}
        else:
            out[f.id] = {"of": _of(f, url), "quote": "found" if on_page(f.quote, page, least) else "missing"}
    if out:
        (episode_dir(root, slug) / FILE).write_text(HEAD + yaml.safe_dump(out, allow_unicode=True, sort_keys=False), encoding="utf-8")
    return out


def unread(d: Dossier, got: dict[str, dict]) -> list[str]:
    """The quotes nobody has seen on their page, for the owner."""
    where = {s.id: s.url or s.title for s in d.sources}
    return [f"{f.id}: {where.get(f.source, f.source)} ({got[f.id]['why']})" for f in d.facts if got.get(f.id, {}).get("quote") == "unread"]
