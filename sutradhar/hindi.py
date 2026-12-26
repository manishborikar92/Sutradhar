"""What the studio reads out of Hindi text: how long it is to say, how much of it is Devanagari, and
the numbers it states, whether they are written as digits or as words."""

from __future__ import annotations

import math
import re
import unicodedata

_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")

# 0 to 99 as they are said, with the spellings in use
_HINDI = """शून्य|एक|दो|तीन|चार|पाँच,पांच|छह,छः,छे,छ|सात|आठ|नौ|दस|ग्यारह|बारह|तेरह|चौदह|पंद्रह,पन्द्रह|सोलह|सत्रह|अठारह,अट्ठारह|उन्नीस|बीस
इक्कीस|बाईस,बाइस|तेईस,तेइस|चौबीस|पच्चीस|छब्बीस|सत्ताईस,सत्ताइस|अट्ठाईस,अट्ठाइस,अठ्ठाईस|उनतीस,उन्तीस|तीस|इकतीस|बत्तीस|तैंतीस,तेंतीस|चौंतीस|पैंतीस|छत्तीस|सैंतीस
अड़तीस|उनतालीस,उनचालीस|चालीस|इकतालीस|बयालीस|तैंतालीस|चवालीस|पैंतालीस|छियालीस|सैंतालीस|अड़तालीस|उनचास|पचास|इक्यावन|बावन|तिरपन|चौवन|पचपन|छप्पन
सत्तावन|अट्ठावन,अठावन|उनसठ|साठ|इकसठ|बासठ|तिरसठ|चौंसठ,चौसठ|पैंसठ|छियासठ|सड़सठ|अड़सठ|उनहत्तर|सत्तर|इकहत्तर|बहत्तर|तिहत्तर|चौहत्तर|पचहत्तर|छिहत्तर|सतहत्तर
अठहत्तर|उन्यासी,उनासी|अस्सी|इक्यासी|बयासी|तिरासी|चौरासी|पचासी|छियासी|सत्तासी|अट्ठासी,अठासी|नवासी|नब्बे|इक्यानवे|बानवे|तिरानवे|चौरानवे|पंचानवे|छियानवे
सत्तानवे|अट्ठानवे|निन्यानवे"""
_ENGLISH = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
_TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split()


def _plain(s: str) -> str:
    """One spelling for letters that can be written two ways (ज़ as one sign or as two)."""
    return unicodedata.normalize("NFD", s)


_UNIT = {_plain(w): n for n, forms in enumerate(re.split(r"[|\n]", _HINDI)) for w in forms.split(",")}
_UNIT |= {w: n for n, w in enumerate(_ENGLISH)} | {w: 20 + 10 * i for i, w in enumerate(_TENS)}
_UNIT |= {"twelfth": 12, "dozen": 12, "score": 20}
_PART = {_plain("डेढ़"): 1.5, _plain("ढाई"): 2.5}
_SCALE = {_plain(w): n for w, n in (("सौ", 100), ("हज़ार", 1000), ("हजार", 1000), ("लाख", 10**5), ("करोड़", 10**7), ("अरब", 10**9))}
_SCALE |= {"hundred": 100, "thousand": 1000, "lakh": 10**5, "lakhs": 10**5, "million": 10**6, "crore": 10**7, "crores": 10**7, "billion": 10**9}
# "one" and "two" are too often other words (a, someone, "give"), so they are never taken for a count
SMALLEST = 3


def numbers(text: str) -> set[str]:
    """Every count the text states, from three up: `सत्ताईस`, `twenty-seven` and `27` are one number."""
    found: set[str] = set()
    whole, part = 0.0, None  # "one lakh | twenty": what is settled, and what the next scale multiplies

    def close():
        nonlocal whole, part
        total = whole + (part or 0)
        if total >= SMALLEST:
            found.add(str(int(total)) if total == int(total) else f"{total:g}")
        whole, part = 0.0, None

    tokens = re.findall(r"\d+(?:\.\d+)?|[\w\u0900-\u0963\u0966-\u097f]+|[^\w\s]", re.sub(r"(?<=\d),(?=\d)", "", _plain(text.translate(_DIGITS)).lower()))
    before = ""
    for w in tokens:
        said = _UNIT.get(w, _PART.get(w))
        n = float(w) if w[0].isdigit() and w[-1].isdigit() else said
        if n is not None:
            joins = before in ("hundred", _plain("सौ")) or (before in _TENS and w in _ENGLISH and 0 < n < 10)
            if part is not None and not joins:
                close()
            part = (part or 0) + n
        elif w in _SCALE and _SCALE[w] == 100:
            part = (part or 1) * 100
        elif w in _SCALE:
            whole, part = (whole + part * _SCALE[w]) if part is not None else (whole or 1) * _SCALE[w], None
        elif w in ("-", "and") and (before in _SCALE or before in _TENS):
            continue  # twenty-seven, a hundred and eight
        else:
            close()
        before = w
    close()
    return found


def aksharas(text: str) -> int:
    """Readable units: Devanagari aksharas (conjuncts count once) plus Latin words."""
    n, prev_virama, latin = 0, False, 0
    for ch in text:
        cat = unicodedata.category(ch)
        if "ऀ" <= ch <= "ॿ":
            if ch == "्":
                prev_virama = True
                continue
            if cat in ("Mn", "Mc"):
                continue
            if cat == "Lo" and not prev_virama:
                n += 1
            prev_virama = False
        elif ch.isalpha():
            latin += 1
        elif ch.isdigit():
            n += 1
    return n + math.ceil(latin / 3)


def devanagari_share(text: str) -> float:
    letters = [c for c in text if c.isalpha()]
    return sum("ऀ" <= c <= "ॿ" for c in letters) / len(letters) if letters else 1.0
