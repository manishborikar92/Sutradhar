"""The film's score: every sound is synthesized here (no samples, no AI audio).

Khamaj, easy and lovely. The film has one tune, the Gandharvas': a veena, a mridangam and small bells. It is under the first
line, it is played in the hall, and it stops on the word that says it stopped. After that there is a sitar, a bowed string,
the drum of the ages; the tune itself is not heard again until the last lines, going on as if nobody had left.
"""

from sutradhar.audio import instruments as I
from sutradhar.audio.theory import SCALES

BEAT = 60 / 84
# the tune, two bars of eight: (degree, beats)
TUNE = ((4, 1), (5, 0.5), (6, 0.5), (7, 1.5), (6, 0.5), (5, 1), (4, 1), (2, 1), (4, 1), (3, 0.5), (2, 0.5), (1, 1), (2, 0.5), (3, 0.5), (4, 2), (2, 1), (0, 2))
TALA = ("dhin", "-", "nam", "ta", "thom", "nam", "-", "ta")
AGES = ("thom", "ta", "nam", "ta", "thom", "thom", "nam", "ta")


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
                s.music(I.mridangam(pattern[k % len(pattern)], s.hz(7)), t, g * (1.0 if k % 4 == 0 else 0.72), 0.1, send=0.3)
            k, t = k + 1, t + step

    def tune(t0, t1, g=0.5, bells=True, tala=True):
        """The Gandharvas' tune from its first note at t0, for as long as there is until t1."""
        t, k = t0, 0
        while t < t1 - 0.05:
            d, n = TUNE[k % len(TUNE)]
            s.music(I.veena_pluck(deg(d), max(2.2, n * BEAT * 2.2), gamaka=0.3 if n >= 1 else 0.0), t, g, -0.18, send=0.45)
            if n >= 1.5:
                s.music(I.santoor(deg(d + 7)), t + BEAT / 2, g * 0.4, 0.3, send=0.6)
            k, t = k + 1, t + n * BEAT
        if tala:
            drum(t0, t1 - 0.1, BEAT / 2, TALA, g * 0.62)
        b = t0
        while bells and b < t1 - 0.1:
            s.bell(b, semi=36, g=0.1, p=0.3, dur=1.6)
            b += BEAT * 2

    def strings(t, ks, g=0.4, up=True):
        s.music(I.swarmandal([deg(k) for k in ks], 3.5, up), t, g, 0.1, send=0.6)

    def climb(t, ks, step=0.14, g=0.26):
        for i, k in enumerate(ks):
            s.music(I.santoor(deg(k)), t + step * i, g, 0.3 - 0.08 * i, send=0.6)

    # the lead has every section but the ones that are the Gandharvas'
    voices = {"gone": "ravanhatta", "ruin": "ravanhatta", "answer": "bansuri", "people": "bansuri", "wedding": "bansuri"}
    last = None
    for n, x in enumerate(parts):
        z = parts[n + 1]["t"] + 0.45 if n + 1 < len(parts) else end - 0.8
        if x["id"] in ("riddle", "song", "ages", "moral"):
            continue
        a = at["bows"] + 0.4 if x["id"] == "names" else x["t"] + 0.05  # a moment of nothing, after the song
        last = s.lead(a, z, x["mood"], deg, seed=61 + n, start=last, instrument=voices.get(x["id"], "sitar"))

    # one song, and what it cost
    tune(0.15, at["comes-home"] - 0.5, 0.42)
    s.shruti(0.0, sec["home"], g=0.4)
    s.hit(at["ages-roll"], 0.7)
    drum(at["ages-roll"], sec["home"] - 2.4, BEAT / 4, AGES, 0.45)
    s.lead(at["ages-roll"] + 0.8, sec["home"], "wonder", deg, seed=60, instrument="sitar")

    # the city in the sea, the stair
    strings(at["city-seen"] - 0.1, (0, 2, 4, 5, 7, 9), 0.34)
    s.bell(at["daughter"], g=0.22)
    s.lead(sec["home"] + 0.05, sec["climb"], "joy", deg, seed=62, instrument="veena", g=0.36)  # the sitar is not alone at home
    drum(at["city-seen"] + 1.6, at["who"], BEAT / 2, TALA, 0.3)
    drum(at["set-out"], sec["song"], BEAT / 2, TALA, 0.34)
    climb(at["stair-lit"] - 0.1, (0, 2, 4, 5, 7, 9, 11, 14), 0.2, 0.24)

    # the song itself, until it is over
    s.shruti(sec["song"] - 0.4, at["song-ends"] + 0.1, g=0.5)
    tune(sec["song"] - 0.35, at["song-ends"] + 0.05, 0.56)
    s.bell(at["song-ends"], g=0.3)

    # the names, and the laugh
    drum(at["bows"] + 0.8, sec["laugh"], BEAT / 2, TALA, 0.3)
    s.hit(at["laughs"], 0.6)
    climb(at["laughs"], (14, 11, 9, 7, 9, 7, 5, 4), 0.09, 0.3)
    strings(at["laughs"] + 0.1, (0, 4, 7, 11), 0.36)

    # they are gone, each on a word
    s.hit(at["princes-go"], 0.5)
    for e, k in (("sons-go", 4), ("grandsons-go", 2), ("line-goes", 0)):
        s.music(I.veena_pluck(deg(k, 0), 3.4), at[e], 0.5, -0.1, send=0.7)
    s.hit(at["line-goes"] + 0.1, 0.5)

    # the ages
    tune(sec["ages"], at["earth-turns"] - 0.7, 0.36, tala=False)
    drum(at["earth-turns"] - 0.4, at["twenty-seven"], BEAT / 2, AGES, 0.4)
    s.build_into(at["twenty-seven"], 1.2, damru=False)
    s.hit(at["twenty-seven"], 0.95)
    drum(at["twenty-seven"], at["ages-gone"], BEAT / 4, AGES, 0.6)
    s.hit(at["ages-gone"], 0.7)

    # an answer
    strings(at["balarama-seen"], (0, 4, 7, 9, 11), 0.36)
    s.hit(at["mighty"], 0.7)
    s.conch(at["mighty"] + 0.05)

    # nobody home
    s.shruti(sec["ruin"], sec["wedding"], g=0.4)
    s.bell(at["empty"], g=0.2)
    s.hit(at["kin-gone"], 0.4)

    # given
    drum(sec["wedding"] + 0.1, at["walks-away"] - 1.1, BEAT / 2, TALA, 0.44)
    s.conch(at["garland"])
    strings(at["garland"] + 0.1, (0, 2, 4, 5, 7, 9, 11), 0.42)
    s.shruti(at["walks-away"] - 0.8, sec["clocks"] + 0.4, g=0.5)

    # clocks: a tick for the one below, a quicker one for the one above
    t = at["two-clocks"]
    while t < at["set-slow"]:
        s.music(I.santoor(deg(0, 2)), t, 0.14, -0.4, send=0.3)
        t += BEAT
    t = at["two-clocks"]
    while t < at["set-slow"]:
        s.music(I.santoor(deg(4, 2)), t, 0.14, 0.4, send=0.3)
        t += BEAT * 0.93
    s.bell(at["thirty-eight"], g=0.26)
    s.hit(at["set-slow"], 0.35)

    # the tune again, where it always was
    s.shruti(sec["moral"] - 0.3, sec["curtain"] + 0.3, g=0.5)
    tune(sec["moral"] - 0.2, end - 1.6, 0.54)
    s.hit(at["wheel-goes"], 0.5)
    strings(sec["curtain"] + 0.3, (0, 2, 4, 7, 9, 11), 0.38)
    s.bell(end - 2.2, g=0.28)

    s.foley(tl["events"])
    s.transitions()
