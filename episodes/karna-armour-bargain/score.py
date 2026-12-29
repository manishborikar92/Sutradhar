"""The film's score: every sound is synthesized here (no samples, no AI audio).

Asavari, sorrow that keeps its back straight. The gold has a voice, a santoor and a bell struck together; it is heard whenever
the armour is seen, and once more, coming apart into single notes, as it is cut. The Sun is a bansuri. A drum walks with the
beggar and stops when he is named. After the gold has gone the bell is not heard again: a ravanhatta, and one low string.
"""

from sutradhar.audio import instruments as I
from sutradhar.audio.theory import SCALES

BEAT = 60 / 69
WAR = ("dha", "-", "na", "dha", "-", "na")
WALK = ("thom", "-", "-", "ta", "-", "-")


def compose(s, cues):
    tl, end = s.timeline, s.duration
    at = {e["id"]: e["t"] for e in tl["events"]}
    parts = tl["sections"]
    sec = {x["id"]: x["t"] for x in parts}
    raag = SCALES[s.mode]

    def deg(k, octave=1):
        return s.hz(raag[k % len(raag)] + 12 * (octave + k // len(raag)))

    def drum(t0, t1, step, pattern, g):
        k, t = 0, t0
        while t < t1:
            if pattern[k % len(pattern)] != "-":
                s.music(I.dholak(pattern[k % len(pattern)]), t, g * (1.0 if k % 3 == 0 else 0.7), 0.08, send=0.3)
            k, t = k + 1, t + step

    def strings(t, ks, g=0.36, up=True):
        s.music(I.swarmandal([deg(k) for k in ks], 3.5, up), t, g, 0.1, send=0.6)

    def gold(t, g=0.4):
        """The armour: Sa, Pa and the Sa above, struck as one, and the bell in them."""
        for k, p in ((7, -0.2), (11, 0.0), (14, 0.2)):
            s.music(I.santoor(deg(k), 3.0), t, g, p, send=0.6, label="santoor")
        s.bell(t + 0.01, semi=24, g=g * 0.6)

    def low(t, k=0, g=0.5):
        s.music(I.veena_pluck(deg(k, 0), 3.0), t, g, -0.12, send=0.6)

    # the line that carries the film; nobody plays while he is known, says "even so", and cuts
    voices = {"born": "santoor", "dream": "bansuri", "warned": "bansuri", "word": "ravanhatta", "noon": "bansuri", "offers": "santoor"}
    last = None
    for n, x in enumerate(parts):
        z = parts[n + 1]["t"] + 0.45 if n + 1 < len(parts) else end - 1.3
        if x["id"] in ("known", "evenso", "cutting"):
            continue
        last = s.lead(x["t"] + 0.1, z, x["mood"], deg, seed=83 + n, start=last, instrument=voices.get(x["id"], "ravanhatta"))

    # the price
    s.shruti(0.0, sec["dream"], g=0.4)
    gold(0.2, 0.3)
    gold(at["gold"], 0.5)
    drum(at["sword-breaks"] - 1.5, at["sword-breaks"] - 0.1, BEAT / 3, WAR, 0.42)
    s.hit(at["sword-breaks"], 0.7)
    low(at["blade"] - 0.6)
    gold(at["on-palm"], 0.4)
    s.build_into(at["what-price"], 0.9, damru=False)
    s.hit(at["what-price"], 0.65)

    # born in it
    drum(sec["born"] + 0.1, at["newborn"] - 0.5, BEAT / 3, WAR, 0.4)
    gold(at["newborn"], 0.44)

    # the Sun, in a dream
    s.shruti(sec["dream"], sec["noon"], g=0.45)
    strings(at["sun-comes"] - 0.2, (0, 2, 4, 7, 9, 11), 0.42)
    s.bell(at["sun-comes"], semi=19, g=0.2)
    strings(at["disguise"], (9, 7, 5, 4, 2), 0.28, up=False)
    gold(at["asked-for"], 0.26)
    low(at["enemy"], 4, 0.4)
    s.hit(at["refuse"], 0.5)
    low(at["dims"], 1, 0.4)
    low(at["his-word"], 0, 0.5)
    low(at["his-word"] + BEAT, 4, 0.34)
    s.hit(at["worse"], 0.45)

    # one noon: a drum walks with him
    s.shruti(sec["noon"], sec["known"], g=0.4)
    s.bell(sec["noon"] + 0.1, semi=12, g=0.2)
    s.mridangam_pattern(at["comes"], at["cut-it"] - 0.2, WALK, BEAT / 3, 0.42)
    gold(at["points"], 0.28)
    s.hit(at["cut-it"], 0.55)
    strings(at["land"] - 0.1, (0, 2, 4, 5, 7), 0.32)
    strings(at["realm"] - 0.1, (0, 2, 4, 7, 9, 11, 14), 0.42)
    s.mridangam_pattern(at["land"], at["will-not"] - 0.3, ("thom", "-", "ta", "-", "ta", "-"), BEAT / 3, 0.38)
    low(at["will-not"], 1, 0.44)

    # known: everything stops but the drone, and then who he is
    s.shruti(sec["known"], sec["bargain"] + 0.4, g=0.55)
    s.bell(at["recognised"], semi=12, g=0.16)
    s.hit(at["named"], 0.75)
    strings(at["revealed"] - 0.1, (0, 4, 7, 11, 14), 0.4)
    s.conch(at["revealed"] + 0.05, g=0.5)

    # the bargain
    gold(at["take-it"], 0.3)
    s.build_into(at["weapon"], 1.2)
    s.thunder(at["weapon"], 0.6)
    drum(at["weapon"] + 0.4, at["never-misses"] - 0.1, BEAT / 6, WAR, 0.4)
    s.hit(at["never-misses"], 0.95)
    s.shruti(sec["terms"], sec["evenso"], g=0.5)
    s.hit(at["agreed"], 0.55)
    s.mridangam_pattern(at["agreed"] + 0.5, at["only-one"] - 0.2, WALK, BEAT / 3, 0.36)
    s.hit(at["only-one"], 0.7)
    low(at["the-man"], 2, 0.36)
    strings(at["guard"] - 0.1, (0, 4, 7, 11), 0.32)

    # even so
    s.shruti(sec["evenso"], sec["gone"], (0, 7), g=0.55)
    low(at["even-so"], 0, 0.56)

    # the gold comes apart: the same three notes, one by one, lower and lower
    s.hit(at["taken"], 0.5)
    low(at["begins"], 0, 0.4)
    s.hit(at["cuts"], 0.6)
    fall = (14, 11, 9, 7, 5, 4, 2, 0)
    span = at["last-plate"] - at["cuts"]
    for i, k in enumerate(fall):
        t = at["cuts"] + 0.25 + (span - 0.25) * (i / (len(fall) - 1)) ** 0.9
        s.music(I.santoor(deg(k), 3.0), t, 0.42 - 0.02 * i, 0.3 - 0.08 * i, send=0.7, label="santoor")
    s.bell(at["last-plate"], semi=12, g=0.34)

    # gone, and one throw
    s.shruti(sec["gone"], end - 1.4, g=0.45)
    s.build_into(at["one-throw"], 1.0, damru=False)
    s.hit(at["one-throw"], 0.8)
    low(sec["man"] + 0.1, 0, 0.44)
    low(at["last-word"], 0, 0.5)

    s.foley(tl["events"])
    s.transitions()
