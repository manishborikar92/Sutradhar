"""Text normalization for duplicate checks: one spelling for one name.

A story can arrive as "Savitri", "Sāvitrī" or "सावित्री", and as "Krishna", "Kṛṣṇa" or
"कृष्ण". `name_key` folds all of them to one ASCII key, so names, titles and synopses can be
compared whatever script or romanization they were written in. No external transliteration
package is needed: Devanagari is romanized here, IAST diacritics are folded, and aspirates,
long vowels and the final inherent vowel are dropped, which is where spellings differ.
"""

from __future__ import annotations

import re
import unicodedata

# Devanagari consonants (inherent vowel added after, unless a virama or vowel sign follows)
_CONS = {
    "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "n",
    "च": "c", "छ": "ch", "ज": "j", "झ": "jh", "ञ": "n",
    "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n",
    "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
    "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m",
    "य": "y", "र": "r", "ल": "l", "व": "v", "श": "sh", "ष": "sh", "स": "s", "ह": "h",
    "ळ": "l", "क़": "q", "ख़": "kh", "ग़": "g", "ज़": "z", "ड़": "r", "ढ़": "rh", "फ़": "f",
}  # fmt: skip
_VOWELS = {
    "अ": "a", "आ": "a", "इ": "i", "ई": "i", "उ": "u", "ऊ": "u", "ऋ": "ri", "ॠ": "ri",
    "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au", "ऌ": "li",
}  # fmt: skip
_SIGNS = {
    "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "ृ": "ri", "ॄ": "ri",
    "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॅ": "e", "ॉ": "o",
}  # fmt: skip
_VIRAMA, _NUKTA = "्", "़"
_NASAL = {"ं": "n", "ँ": "n", "ः": ""}
_DIGITS = {chr(0x0966 + i): str(i) for i in range(10)}

# IAST and other diacritic letters folded before the generic accent strip
_IAST = {"ṛ": "ri", "ṝ": "ri", "ḷ": "li", "ś": "sh", "ṣ": "sh", "ṅ": "n", "ñ": "n", "ṇ": "n", "ṃ": "n", "ṁ": "n", "ḥ": ""}

_STOP = {
    "a", "an", "the", "of", "and", "or", "to", "in", "on", "at", "by", "for", "from", "with", "his", "her", "their",
    "is", "was", "who", "how", "when", "back", "into", "as", "that", "this", "its", "be", "are", "were", "after",
    "ka", "ki", "ke", "aur", "se", "ne", "ko", "me", "hai", "tha", "thi", "ek",
}  # fmt: skip


def romanize(text: str) -> str:
    """Devanagari to plain lower-case Latin; other text is passed through lower-cased."""
    text = unicodedata.normalize("NFC", text)
    out: list[str] = []
    i, n = 0, len(text)
    while i < n:
        ch = text[i]
        nxt = text[i + 1] if i + 1 < n else ""
        if nxt == _NUKTA and ch + _NUKTA in _CONS:
            ch, i = ch + _NUKTA, i + 1
            nxt = text[i + 1] if i + 1 < n else ""
        if ch in _CONS:
            out.append(_CONS[ch])
            if nxt == _VIRAMA:
                i += 1
            elif nxt in _SIGNS:
                out.append(_SIGNS[nxt])
                i += 1
            else:
                out.append("a")
        elif ch in _VOWELS:
            out.append(_VOWELS[ch])
        elif ch in _NASAL:
            out.append(_NASAL[ch])
        elif ch in _DIGITS:
            out.append(_DIGITS[ch])
        elif "ऀ" <= ch <= "ॿ":
            pass  # danda, avagraha and other marks
        else:
            out.append(ch.lower())
        i += 1
    return "".join(out)


def fold(text: str) -> str:
    """Romanize, fold IAST diacritics and strip accents: ASCII lower-case with spaces."""
    t = romanize(text).lower()
    t = "".join(_IAST.get(c, c) for c in t)
    t = unicodedata.normalize("NFKD", t)
    t = "".join(c for c in t if not unicodedata.combining(c))
    t = re.sub(r"[^a-z0-9]+", " ", t)
    return " ".join(t.split())


def _key_word(w: str) -> str:
    w = w.replace("sh", "s").replace("w", "v").replace("ph", "f").replace("ee", "i").replace("oo", "u")
    w = re.sub(r"([bcdgjkpt])h", r"\1", w)  # aspirates: bh, dh, kh, th ... -> b, d, k, t
    w = re.sub(r"(.)\1+", r"\1", w)  # doubled letters: aa -> a, tt -> t
    if len(w) > 3 and w.endswith("a"):
        w = w[:-1]  # final inherent vowel: Rama/Ram, Krishna/Krishn
    return w


def name_key(text: str) -> str:
    """One key per spelling of a name: 'Sāvitrī', 'Savitri' and 'सावित्री' all give 'savitri'."""
    return " ".join(_key_word(w) for w in fold(text).split())


def _stem(w: str) -> str:
    for suf in ("ing", "ed", "es", "s"):
        if len(w) > len(suf) + 3 and w.endswith(suf):
            return w[: -len(suf)]
    return w


def tokens(text: str) -> set[str]:
    """Content words of a phrase, keyed and lightly stemmed, without stop words."""
    return {_stem(_key_word(w)) for w in fold(text).split() if w not in _STOP and len(w) > 1}


def jaccard(a: set, b: set) -> float:
    return len(a & b) / len(a | b) if (a or b) else 0.0
