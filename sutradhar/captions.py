"""Captions for Shorts (9:16 portrait): Backgroundless Hindi phrases with ElevenLabs word
synchronisation, plus captions.srt for accessibility / YouTube CC upload.

On-screen captions strip speaker prefixes ("Name:") and render centred at bottom-center
above the Shorts UI overlay (y <= 1506 px). They break strictly along Hindi clause,
postposition, genitive, and compound-verb boundaries.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

from .documents import Timeline
from .gates.preproduction import aksharas

KINDS = ("caption", "subtitle", "title")
PHRASE_AKSHARAS = 21  # natural 1-2 line Hindi clause (~15 aksharas per line)
LINE_AKSHARAS = 15
MAX_DRIFT = 0.55  # protect the word anchor when borrowing time from a neighbouring phrase

_PUNCT_STRIP = " ।,!?…:;.-—–\"'“”‘’"
_GLUE_POSTPOSITIONS = {
    "का",
    "के",
    "की",
    "को",
    "में",
    "पर",
    "से",
    "ने",
    "तक",
    "लिए",
    "बारे",
    "बिना",
    "द्वारा",
    "भी",
    "ही",
}
_GLUE_GENITIVES = {"का", "के", "की", "अपना", "अपनी", "अपने", "मेरे", "तेरे", "उसके", "हमारे", "कोई"}
_GLUE_PHRASE_PAIRS = {
    ("के", "लिए"),
    ("के", "बाद"),
    ("के", "द्वार"),
    ("के", "बारे"),
    ("के", "मन"),
    ("की", "अग्नि"),
    ("की", "गायें"),
    ("कल", "तक"),
}
_GLUE_AUX = {
    "हूँ",
    "हैं",
    "है",
    "था",
    "थे",
    "थी",
    "थीं",
    "गया",
    "गए",
    "गई",
    "गईं",
    "दिया",
    "दिए",
    "दी",
    "सकता",
    "सकती",
    "सकते",
    "जाना",
    "चाहिए",
    "रहा",
    "रहे",
    "रही",
    "रखिए",
    "लो",
    "बनो",
    "माँगो",
    "पूछो",
    "होता",
    "करेंगे",
}
_COMPOUND_VERBS = {
    ("दान", "कर"),
    ("कर", "दिया"),
    ("दे", "दिया"),
    ("चला", "गया"),
    ("बैठा", "रहा"),
    ("पूछ", "लिया"),
    ("समझ", "गए"),
    ("खोल", "दो"),
    ("खींच", "सकता"),
    ("दे", "सकती"),
    ("सकती", "थीं"),
    ("माँग", "लो"),
    ("मत", "पूछो"),
    ("नहीं", "होता"),
    ("नहीं", "थे"),
    ("नहीं", "दे"),
    ("नहीं", "खींच"),
    ("यही", "जानना"),
    ("जानना", "है"),
    ("दान", "करेंगे"),
    ("जीने", "वाले"),
    ("वर", "माँगो"),
    ("वर", "चाहिए"),
    ("भला", "चुना"),
    ("बने", "स्वयं"),
    ("दिया", "था"),
    ("लिया", "था"),
    ("संदेह", "था"),
    ("शायद", "था"),
    ("कह", "दिया"),
    ("जा", "रहा"),
    ("ही", "रखिए"),
    ("तक", "के"),
    ("सब", "कुछ"),
    ("यह", "देख"),
    ("दूसरी", "बार"),
    ("तीसरी", "बार"),
    ("अन्न-जल",),
    ("यज्ञ", "में"),
}
_CONJUNCTION_STARTS = {"और", "पर", "लेकिन", "इसलिए", "तो", "या", "फिर", "बस", "जिसे", "जो", "दूसरे"}


def _norm(w: str) -> str:
    return w.strip(_PUNCT_STRIP).replace("-", "")


def strip_speaker(text: str) -> tuple[str, str]:
    """Split an optional 'Speaker: body' prefix without disturbing Hindi colons inside sentences."""
    s = str(text or "").strip()
    if ":" in s:
        sp, rest = s.split(":", 1)
        sp_clean = sp.strip()
        if sp_clean and len(sp_clean) < 28 and not any(ch in sp_clean for ch in "।!?"):
            return sp_clean, rest.strip()
    return "", s


def minimum_display(text: str) -> float:
    """Spoken phrases have audible context; hold at least 0.85 s or 1/8 s per akshara."""
    return max(0.85, aksharas(text) / 8)


def timed_phrases(x, words: list | None, caption_timing: str) -> list[list]:
    """Keep every word in its cue. Only move an internal boundary if a phrase needs time."""
    original = phrases(x, words)
    if caption_timing == "legacy" or not words or len(original) < 2:
        return original
    durations = [minimum_display(p[0]) for p in original]
    latest = [x.t1] * (len(original) + 1)
    for i in reversed(range(len(original))):
        latest[i] = latest[i + 1] - durations[i]
    starts = [x.t0]
    for i in range(1, len(original)):
        floor = starts[-1] + durations[i - 1]
        starts.append(round(max(floor, min(original[i][1], latest[i])), 3))
    return [[original[i][0], starts[i], x.t1 if i + 1 == len(original) else starts[i + 1]] for i in range(len(original))]


def _best_clause_split(cl: str, limit: int) -> tuple[str, str] | None:
    words = cl.split()
    if len(words) < 2:
        return None
    best = None
    best_score = -1e9
    for i in range(1, len(words)):
        lw, rw = words[:i], words[i:]
        ls, rs = " ".join(lw), " ".join(rw)
        la, ra = aksharas(ls), aksharas(rs)
        if la < 3 or ra < 3:
            continue
        prev_c, next_c = _norm(lw[-1]), _norm(rw[0])
        if next_c in _GLUE_POSTPOSITIONS or next_c in _GLUE_AUX:
            continue
        if (prev_c, next_c) in _GLUE_PHRASE_PAIRS or (prev_c, next_c) in _COMPOUND_VERBS:
            continue
        score = -abs(la - ra) * 1.4
        if la <= limit and ra <= limit:
            score += 45
        if prev_c in _GLUE_POSTPOSITIONS and prev_c not in _GLUE_GENITIVES:
            score += 22
        if prev_c in _GLUE_GENITIVES:
            score -= 28
        if next_c in _CONJUNCTION_STARTS:
            score += 24
        if score > best_score:
            best_score = score
            best = (ls, rs)
    if best is None and aksharas(cl) > limit:
        # Emergency geometric split if no grammatical boundary meets both-sides length guard
        for i in range(1, len(words)):
            ls, rs = " ".join(words[:i]), " ".join(words[i:])
            score = -abs(aksharas(ls) - aksharas(rs))
            if score > best_score:
                best_score = score
                best = (ls, rs)
    return best


def _split_long_clause(cl: str, limit: int) -> list[str]:
    if aksharas(cl) <= limit or " " not in cl:
        return [cl]
    pair = _best_clause_split(cl, limit)
    if not pair:
        return [cl]
    return [*_split_long_clause(pair[0], limit), *_split_long_clause(pair[1], limit)]


def split_phrases(text: str, limit: int = PHRASE_AKSHARAS) -> list[str]:
    """Split a Hindi line at sentence/clause boundaries into natural display phrases
    (<= `limit` aksharas each when separable), respecting Hindi postpositions, genitives
    and compound verbs. Leading speaker labels ('Name:') are omitted for on-screen."""
    _, body = strip_speaker(text)
    if not body:
        return [""]

    sents = [s.strip() for s in re.split(r"(?<=[।!?])\s+", body) if s.strip()]
    out: list[str] = []
    for s in sents:
        if aksharas(s) <= limit:
            out.append(s)
            continue
        clauses = [p.strip() for p in re.split(r"(?<=[,;—])\s+", s) if p.strip()]
        refined: list[str] = []
        for cl in clauses:
            refined.extend(_split_long_clause(cl, limit))
        # Merge adjacent short fragments only within the same sentence
        packed: list[str] = []
        for cl in refined:
            prev = packed[-1] if packed else ""
            if prev and not prev.endswith(("।", "!", "?")) and (aksharas(prev) + aksharas(cl) <= min(20, limit)):
                packed[-1] = f"{prev} {cl}"
            else:
                packed.append(cl)
        out.extend(packed)
    return out or [body]


def wrap_lines(text: str, max_line_aksh: int = LINE_AKSHARAS) -> list[str]:
    """Wrap one display phrase into 1-2 balanced lines preserving Hindi postpositions,
    genitives and compound verbs."""
    if aksharas(text) <= max_line_aksh + 2:
        return [text]
    words = text.split()
    if len(words) < 2:
        return [text]
    best = None
    best_cost = 1e9
    for i in range(1, len(words)):
        lw, rw = words[:i], words[i:]
        ls, rs = " ".join(lw), " ".join(rw)
        if not ls.endswith((",", "।", "?", "!")):
            if len(words) >= 4 and len(lw) == 1:
                continue
            if len(words) >= 4 and len(lw) == 1 and aksharas(lw[0]) < 4:
                continue
        la, ra = aksharas(ls), aksharas(rs)
        prev_c, next_c = _norm(lw[-1]), _norm(rw[0])
        cost = abs(la - ra) * 1.4 + max(0, la - max_line_aksh) * 6 + max(0, ra - max_line_aksh) * 6
        if next_c in _GLUE_POSTPOSITIONS or next_c in _GLUE_AUX:
            cost += 120
        if (prev_c, next_c) in _GLUE_PHRASE_PAIRS or (prev_c, next_c) in _COMPOUND_VERBS:
            cost += 120
        if ls.endswith((",", "।", "?", "!")):
            cost -= 42
        if prev_c in _GLUE_GENITIVES:
            cost += 22
        elif prev_c in _GLUE_POSTPOSITIONS:
            cost -= 10
        if next_c in _CONJUNCTION_STARTS:
            cost -= 12
        if cost < best_cost:
            best_cost = cost
            best = [ls, rs]
    return best or [text]


def align_words(display_words: list[str], spoken: list, t0: float, t1: float) -> list[list]:
    """Map recorded word timestamps [word, start, end] monotonically onto display words."""
    if not display_words:
        return []
    if not spoken:
        step = (t1 - t0) / len(display_words)
        return [[dw, round(t0 + i * step, 3), round(t0 + (i + 1) * step, 3)] for i, dw in enumerate(display_words)]

    out: list[list] = []
    si = 0
    for dw in display_words:
        sub_parts = [p for p in dw.split("-") if _norm(p)] or [dw]
        start_si = si
        for sp in sub_parts:
            target = _norm(sp)
            matched = si
            for j in range(si, min(len(spoken), si + 3)):
                sw = _norm(str(spoken[j][0]))
                if sw == target or (target and sw and (target in sw or sw in target)):
                    matched = j
                    break
            si = min(len(spoken), matched + 1)
        s0 = spoken[min(start_si, len(spoken) - 1)][1]
        s1 = spoken[max(0, min(si - 1, len(spoken) - 1))][2]
        out.append([dw, round(float(s0), 3), round(float(s1), 3)])
    for i in range(len(out)):
        if i == 0:
            out[i][1] = round(min(out[i][1], max(t0, out[i][1])), 3)
        else:
            out[i][1] = round(max(out[i][1], out[i - 1][1]), 3)
        out[i][2] = round(min(t1, max(out[i][1] + 0.05, out[i][2])), 3)
    return out


def _match_phrase_starts(parts: list[str], words: list | None, t0: float, t1: float) -> list[float]:
    if not words:
        total = max(sum(len(p) for p in parts), 1)
        starts = [t0]
        acc = 0
        for p in parts[:-1]:
            acc += len(p)
            starts.append(round(t0 + (t1 - t0) * acc / total, 3))
        return starts

    starts = [t0]
    wi = len(parts[0].split())
    for p in parts[1:]:
        target = _norm(p.split()[0])
        found = wi
        for j in range(max(0, wi - 2), min(len(words), wi + 3)):
            if _norm(str(words[j][0])) == target:
                found = j
                break
        pos = min(found, len(words) - 1)
        starts.append(round(max(t0, min(t1, float(words[pos][1]) - 0.08)), 3))
        wi = found + len(p.split())
    for i in range(1, len(starts)):
        starts[i] = max(starts[i], starts[i - 1])
    return starts


def phrases(x, words: list | None = None) -> list[list]:
    """[[text, t0, t1], ...] for one timeline text across [t0, t1], starting on each
    phrase's spoken onset when take word timings are available."""
    parts = split_phrases(x.text)
    if len(parts) == 1:
        return [[parts[0], x.t0, x.t1]]
    starts = _match_phrase_starts(parts, words, x.t0, x.t1)
    return [[parts[i], starts[i], x.t1 if i + 1 == len(parts) else starts[i + 1]] for i in range(len(parts))]


def _ts(t: float) -> str:
    ms = round(t * 1000)
    s, ms = divmod(ms, 1000)
    m, s = divmod(s, 60)
    h, m = divmod(m, 60)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"


def cues(tl: Timeline, kinds=KINDS, words: dict | None = None) -> list[dict]:
    """Phrase cues for SRT/QA; long spoken lines carry 'phrases': [[text, t0, t1], ...]."""
    words = words or {}
    out = []
    for x in sorted((t for t in tl.texts if t.kind in kinds), key=lambda t: t.t0):
        cue = {"id": x.id, "t0": x.t0, "t1": x.t1, "text": x.text, "kind": x.kind}
        if x.kind in ("caption", "subtitle"):
            ph = timed_phrases(x, words.get(x.id), tl.caption_timing)
            if len(ph) > 1:
                cue["phrases"] = ph
        out.append(cue)
    return out


def rich_cues(tl: Timeline, kinds=KINDS, words: dict | None = None) -> list[dict]:
    """Full display cues with wrapped Hindi lines and aligned word timestamps."""
    words = words or {}
    out = []
    for x in sorted((t for t in tl.texts if t.kind in kinds), key=lambda t: t.t0):
        if x.kind == "title":
            out.append(
                {
                    "id": x.id,
                    "t0": x.t0,
                    "t1": x.t1,
                    "text": x.text,
                    "kind": "title",
                    "phrases": [{"text": x.text, "lines": [x.text], "t0": x.t0, "t1": x.t1, "words": []}],
                }
            )
            continue
        _, body = strip_speaker(x.text)
        ph = timed_phrases(x, words.get(x.id), tl.caption_timing)
        spoken = words.get(x.id) or []
        word_timings = align_words(body.split(), spoken, x.t0, x.t1)
        cursor = 0
        rich_ph = []
        for p_text, p_t0, p_t1 in ph:
            n = len(p_text.split())
            sl = word_timings[cursor : cursor + n]
            cursor += n
            rich_ph.append(
                {
                    "text": p_text,
                    "lines": wrap_lines(p_text),
                    "t0": round(float(p_t0), 3),
                    "t1": round(float(p_t1), 3),
                    "words": sl,
                }
            )
        out.append({"id": x.id, "t0": x.t0, "t1": x.t1, "text": x.text, "body": body, "kind": x.kind, "phrases": rich_ph})
    return out


def srt(tl: Timeline, kinds=("caption", "subtitle"), words: dict | None = None) -> str:
    """SubRip accessibility file preserving speaker prefixes for CC tracks."""
    words = words or {}
    rows = []
    for c in cues(tl, kinds, words):
        speaker, _ = strip_speaker(c["text"])
        ph_list = c.get("phrases") or [[strip_speaker(c["text"])[1], c["t0"], c["t1"]]]
        for idx, (text, a, b) in enumerate(ph_list):
            label = f"{speaker}: {text}" if speaker and idx == 0 else text
            rows.append((a, b, label))
    blocks = [f"{i}\n{_ts(a)} --> {_ts(b)}\n{text}" for i, (a, b, text) in enumerate(rows, 1)]
    return "\n\n".join(blocks) + ("\n" if blocks else "")


def write(tl: Timeline, out_dir: Path, words: dict | None = None) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "captions.srt").write_text(srt(tl, words=words), encoding="utf-8")
    (out_dir / "captions.json").write_text(json.dumps(rich_cues(tl, words=words), ensure_ascii=False, indent=1), encoding="utf-8")
    return {"srt": str(out_dir / "captions.srt"), "count": len(cues(tl))}
