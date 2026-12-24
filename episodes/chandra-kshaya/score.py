"""The film's score: every sound is synthesized here (no samples, no AI audio).

The santoor is the moon: it falls as he wanes and climbs as he fills, first over the sea, then in the
fortnights Shiva gives him, last for the twenty-seven stars. One bowl of water sounds for each night he
loses. The mridangam belongs to the father's anger and stops dead when the curse lands. In the six months
by the sea no drum plays and no tune, only the reeds; the damru and the conch are kept for Shiva.
"""

from sutradhar.audio import instruments as I
from sutradhar.audio.theory import SCALES

WED = ("ge", "-", "na", "na", "-", "na", "ge", "na")  # the wedding: keherwa, light on its feet
PLEA = ("ge", "-", "-", "na", "-", "-", "na", "-")
RAGE = ["thom", "-", "ta", "-", "thom", "-", "ta", "ta"]
WANING, WAXING = (11, 9, 8, 7, 5, 4, 2), (2, 4, 5, 7, 8, 9, 11)


def compose(s, cues):
    tl, end = s.timeline, s.duration
    at = {e["id"]: e["t"] for e in tl["events"]}
    raag, half = SCALES[s.mode], 30 / 64

    def deg(k, octave=1):
        return s.hz(raag[k % len(raag)] + 12 * (octave + k // len(raag)))

    def strings(t, ks, g=0.45, up=True):
        s.music(I.swarmandal([deg(k) for k in ks], 3.5, up), t, g, 0.1, send=0.6)

    def moon(t0, t1, ks, g=0.4, swell=0.0):
        """The moon's own run on the santoor, spread from t0 to t1."""
        for i, k in enumerate(ks):
            u = i / (len(ks) - 1)
            s.music(I.santoor(deg(k)), t0 + (t1 - t0) * u, g * (1 + swell * (u - 0.5)), 0.25 - 0.5 * u, send=0.55)

    # the line that carries each section, in its mood: each picks up where the last one ended. None in the
    # penance: it is left to the reeds.
    last, parts = None, tl["sections"]
    for n, sec in enumerate(parts):
        t0, t1 = sec["t"] + 0.05, (parts[n + 1]["t"] + 0.45 if n + 1 < len(parts) else end - 0.8)
        if sec["id"] == "penance":
            last = None
            continue
        last = s.lead(t0, t1, sec["mood"], deg, seed=53 + n, start=last)

    # the moon goes and comes back
    moon(0.95, 2.35, WANING, 0.42, -0.8)
    moon(2.6, 3.6, WAXING, 0.42, 0.8)
    s.bell(7.9, g=0.34)

    # the wedding, and the lotus
    s.veena([(9.6 + k * 2 * half, deg(d, 0), 0.4 * (k % 2)) for k, d in enumerate((0, 2, 4, 5, 4, 7))], g=0.5)
    s.theka(12.3, 14.8, half / 2, WED, 0.6)
    strings(at["wed"], (0, 2, 4, 5, 7, 9), 0.5)
    strings(at["rohini-seen"], (5, 7, 9, 11), 0.4)
    moon(at["lotus-given"] - 0.1, at["lotus-given"] + 0.6, (7, 9, 11), 0.3)

    # the lamps go out one by one
    for k, d in enumerate((9, 7, 5, 4)):
        s.music(I.jaltarang(deg(d, 0)), at["lamps-dim"] - 0.3 + 0.32 * k, 0.3 - 0.03 * k, 0.4 - 0.25 * k, send=0.6)

    # asked once; the anger; the curse, and the drum stops dead
    s.veena([(32.7, deg(0, 0), 0.6), (34.55, deg(2, 0), 0), (36.6, deg(1, 0), 0.8)], g=0.5)
    s.mridangam_pattern(37.8, at["curse-strikes"] - 0.5, RAGE, half / 2, 0.75)
    s.build_into(at["curse-strikes"], 1.3, damru=False)
    s.hit(at["curse-strikes"], 0.85)

    # a night, and a night, and a night
    for t, d in ((at["night-1"], 8), (at["night-2"], 6), (47.05, 4)):
        s.music(I.jaltarang(deg(d, 0)), t, 0.42, 0.0, send=0.65)
    s.hit(at["sprout-falls"], 0.22)

    # the gods plead; the word cannot be taken back
    s.theka(56.0, at["word-seals"] - 0.4, half, PLEA, 0.5)
    s.hit(at["word-seals"], 0.5)

    # the way; the two waters
    strings(at["way-shown"], (0, 2, 4, 7), 0.36)
    moon(67.4, at["waters-meet"], (9, 7, 5, 4, 5, 7), 0.28)
    strings(at["waters-meet"], (2, 4, 7, 9, 11), 0.42)

    # six months: the reeds breathe alone, and a far bell
    s.shruti(72.0, at["shiva-comes"] + 0.8, g=0.5)
    s.bell(at["sits"], g=0.26)
    s.bell(at["mantra"], g=0.26)

    # Shiva
    s.build_into(at["shiva-comes"], 1.2)
    s.hit(at["shiva-comes"], 0.75)
    s.conch(at["shiva-comes"] + 0.05, 0.7)
    s.hit(at["curse-holds"], 0.3)
    strings(at["curse-turns"], (0, 2, 4, 5, 7, 9, 11), 0.5)

    # a fortnight down, a fortnight up
    moon(86.3, 88.1, WANING, 0.4, -0.7)
    moon(88.4, 90.3, WAXING, 0.4, 0.7)

    # he stays; the first of the twelve; the light comes back
    s.bell(at["stays"], g=0.4)
    s.bell(at["first-lamp"], g=0.36)
    moon(100.2, at["light-back"], WAXING, 0.36, 0.9)
    strings(at["light-back"], (0, 4, 5, 7, 9, 11), 0.45)

    # the crescent is set
    s.bell(at["crescent-set"], g=0.44)
    strings(at["crescent-set"] + 0.1, (4, 5, 7, 9, 11, 12), 0.42)

    # twenty-seven stars, one note each, once round
    ladder = (0, 2, 4, 5, 7, 5, 4, 2, 4)
    for k in range(27):
        s.music(I.santoor(deg(ladder[k % 9] + (k // 9) * 2)), 110.9 + k * 0.158, 0.17 + 0.05 * (k % 3 == 0), 0.6 - 1.2 * k / 26, send=0.5)
    strings(at["wives-ring"], (0, 2, 4, 7, 9, 11), 0.42)

    # tonight: down, or up?
    moon(123.45, 124.0, (7, 5, 4), 0.32)
    moon(124.5, 125.05, (4, 5, 7), 0.32)
    s.bell(end - 2.4, g=0.3)

    s.foley(tl["events"])
    s.transitions()
