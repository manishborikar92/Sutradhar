"""The film's score: every sound is synthesized here (no samples, no AI audio).

A bansuri and a far bell at the linga. The ravanhatta takes the quarrel and the lie, with a drum that
runs up to the drawn weapon and stops dead at the column. The damru belongs to Shiva: it is heard when his
column rises and again when it opens, never between. No drum plays from the bow that believes the lie to
the opening. The flower's plea has only a jaltarang, falling like its tears; the last bells are the first.
"""

from sutradhar.audio import instruments as I
from sutradhar.audio.theory import SCALES

ARMS = ["thom", "-", "-", "ta", "thom", "-", "ta", "-"]  # the weapons come up
WRATH = ["thom", "-", "-", "-", "thom", "-", "ta", "-"]
WALK = ("ge", "-", "na", "-", "na", "ge", "na", "-")  # keherwa, thinned: the quarrel, the search
SLY = ("ge", "-", "-", "na", "-", "-", "na", "-")  # the same, limping: the lie


def compose(s, cues):
    tl, end = s.timeline, s.duration
    at = {e["id"]: e["t"] for e in tl["events"]}
    raag, half = SCALES[s.mode], 30 / tl["tempo"]["bpm"] if "tempo" in tl else 30 / 72

    def deg(k, octave=1):
        return s.hz(raag[k % len(raag)] + 12 * (octave + k // len(raag)))

    # the line that carries each section, in its mood: each picks up where the last one ended, and the
    # last one still sounds when it does
    last, parts = None, tl["sections"]
    for n, sec in enumerate(parts):
        t0, t1 = sec["t"] + 0.05, (parts[n + 1]["t"] + 0.45 if n + 1 < len(parts) else end - 0.8)
        last = s.lead(t0, t1, sec["mood"], deg, seed=31 + n, start=last)

    s.bell(0.25, g=0.34)
    s.bell(7.05, g=0.26)

    # the quarrel and the weapons
    s.theka(9.0, 14.0, half, WALK, 0.6)
    s.mridangam_pattern(14.2, at["column-rises"] - 1.3, ARMS, half / 2, 0.75)

    # the column
    s.build_into(at["column-rises"], 1.4)
    s.hit(at["column-rises"], 0.85)

    # struck dumb under it: light on many strings, and nothing else moves
    def strings(t, ks, g=0.5, up=True):
        s.music(I.swarmandal([deg(k) for k in ks], 3.5, up), t, g, 0.1, send=0.6)

    strings(26.35, (0, 2, 4, 5, 7, 9))
    strings(28.0, (4, 5, 7, 9), 0.36)
    strings(29.25, (0, 4, 7, 9, 11), 0.45, up=False)
    strings(43.0, (0, 2, 4, 7, 9), 0.42)

    # the search, and the drum that gives up with the boar
    s.theka(30.7, 37.9, half, WALK, 0.65)
    s.theka(38.1, at["boar-returns"], half * 2, ("ge", "na"), 0.45)

    # the lie
    s.theka(54.4, at["vishnu-bows"] - 0.4, half, SLY, 0.55)

    # the lie is believed: the drums hold still, and only the reeds breathe until the fire parts
    s.shruti(at["vishnu-bows"] - 0.6, at["column-opens"] + 0.6, g=0.4)

    # the column opens
    s.build_into(at["column-opens"], 1.5)
    s.hit(at["column-opens"], 0.7)
    s.conch(at["shiva-comes"] - 0.1, 0.75)

    # the wrath, cut off as he falls
    s.mridangam_pattern(76.2, at["brahma-falls"], WRATH, half / 2, 0.8)
    s.hit(at["sword-raised"], 0.5)
    s.bell(at["forgiven"], g=0.34)

    # the flower's tears
    for k, (t, d) in enumerate([(99.6, 11), (100.5, 9), (101.0, 8), (101.9, 7), (102.8, 5)]):
        s.music(I.jaltarang(deg(d, 0)), t, 0.34 - 0.03 * k, 0.15, send=0.6)

    # above him, and to this day
    s.bell(at["canopy-hung"], g=0.4)
    strings(at["canopy-hung"] + 0.15, (0, 4, 5, 7, 9, 11), 0.4)
    s.bell(110.75, g=0.3)
    strings(122.8, (0, 2, 4, 7, 9), 0.42)
    s.bell(end - 2.4, g=0.3)

    s.foley(tl["events"])
    s.transitions()
