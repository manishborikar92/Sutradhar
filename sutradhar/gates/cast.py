"""The cast gate: every character can be told from every other, and looks the same in every film.

It reads a review of characters from the theatre's cast library (theatre/cast/review.mjs), made
either for the whole library (`python -m sutradhar cast`, and the pre-production gates) or for the
puppets one film builds (film.cast, before the storyboard and the render). A character passes when

- its design is the library's own (a film never changes a character inline: a copy with a new
  crown is a different, uncast figure),
- its design is the one locked in theatre/cast/canon.lock.json, so a recurring character keeps its
  look from film to film (a deliberate redesign is locked with `python -m sutradhar cast --lock`
  and committed with it),
- it says who it is (`about`, with the source) and, unless it is an extra, carries at least
  MIN_MARKS marks that the rig really draws (crown, hair, beard, heads, arms, what it holds...),
- no other figure looks like it: the head and the whole figure are compared picture to picture
  (theatre/cast/likeness.mjs) and must stay under config.yaml film.cast's limits. Only extras of
  one kin (the nakshatras, the devas) may resemble each other, and even they must not be the same
  picture.
"""

from __future__ import annotations

from .common import GateResult

MIN_MARKS = 2  # a named character is known by at least two things a viewer can see


def gate_cast(rep: dict, stage: str = "cast") -> GateResult:
    g = GateResult(stage)
    figs = rep["figures"]
    if "puppets" in rep:
        off = [f"{p['id']}: {p.get('why', '')}" for p in rep["puppets"] if not p.get("canon")]
        g.add("cast_from_library", not off, f"every puppet is built from its character in theatre/cast: {off}")
    drift = [f["id"] for f in figs if f["locked"] and f["locked"] != f["fingerprint"]]
    new = [f["id"] for f in figs if not f["locked"]]
    g.add(
        "designs_locked",
        not drift and not new,
        f"changed since locked in theatre/cast/canon.lock.json: {drift}; never locked: {new}. A recurring character keeps "
        "its look: undo the change, or lock a new or deliberately redesigned character with `python -m sutradhar cast --lock` "
        "and commit the lock with it",
    )
    vague = [f["id"] for f in figs if not f["about"].strip()]
    g.add("characters_described", not vague, f"say who each is and from which source (about): {vague}")
    few = [f["id"] for f in figs if not f["crowd"] and len(f["marks"]) < MIN_MARKS]
    g.add("characters_marked", not few, f"name at least {MIN_MARKS} marks that make each recognisable: {few}")
    bad = [f"{f['id']}: unknown {f['unknown']}, not drawn {f['undrawn']}" for f in figs if f["unknown"] or f["undrawn"]]
    g.add("marks_drawn", not bad, f"every mark a character claims is one the rig draws for it (theatre/cast/canon.mjs MARKS): {bad}")
    alike = [
        f"{p['a']} and {p['b']} (head {p['head']}, figure {p['figure']}; both {', '.join(p['shared']) or 'share no marks'})"
        for p in rep["pairs"]
        if not p["ok"]
    ]
    g.add(
        "characters_distinct",
        not alike,
        f"these look alike; give one a different crown, hair, beard, dress or attribute from its tradition: {alike}",
    )
    return g
