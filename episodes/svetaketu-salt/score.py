"""The film's score: every sound is synthesized here (no samples, no AI audio).

Bhairav, the raag of first light. The water has a voice of its own, the jaltarang, which is bowls of water struck. One note is
the lump of salt; falling notes are the lump melting; at each taste the same Sa answers, high, middle and low, as deep in its
range as he has gone in the pot. On "tat tvam asi" the three of them sound at once, for the first time.
"""

from sutradhar.audio import instruments as I
from sutradhar.audio.theory import SCALES

BEAT = 60 / 72
KEHERWA = ("ge", "na", "-", "tin", "na", "-", "ge", "na")
STROKE = {"ge": I.tabla_ge, "na": I.tabla_na, "tin": I.tabla_tin}
SALT = {"salty-1": 14, "salty-2": 7, "salty-3": 0}  # the same Sa from the top, the middle and the bottom


def compose(s, cues):
    tl, end = s.timeline, s.duration
    at = {e["id"]: e["t"] for e in tl["events"]}
    parts = tl["sections"]
    sec = {x["id"]: x["t"] for x in parts}
    raag = SCALES[s.mode]

    def deg(k, octave=1):
        return s.hz(raag[k % len(raag)] + 12 * (octave + k // len(raag)))

    def water(t, k, g=0.4, p=0.0, dur=2.4, wobble=1.0):
        s.music(I.jaltarang(deg(k), dur, wobble), t, g, p, send=0.6, label="jaltarang")

    def tabla(t0, t1, step, g):
        k, t = 0, t0
        while t < t1:
            n = KEHERWA[k % len(KEHERWA)]
            if n != "-":
                s.music(STROKE[n](), t, g * (1.0 if k % 4 == 0 else 0.7), 0.08, send=0.25, label="tabla")
            k, t = k + 1, t + step

    def strings(t, ks, g=0.36, up=True):
        s.music(I.swarmandal([deg(k) for k in ks], 3.5, up), t, g, 0.1, send=0.6)

    def melt(t, ks, step=0.2, g=0.3):
        """The lump going: notes falling closer together and softer, like the last of it."""
        for i, k in enumerate(ks):
            water(t, k, g * (1 - 0.6 * i / len(ks)), 0.3 - 0.6 * (i % 2), 1.8)
            t += step * (1 - 0.5 * i / len(ks))

    # the line that carries the film; the taste and the last words are the water's
    voices = {
        "riddle": "bansuri", "home": "veena", "proud": "veena", "silent": "bansuri", "morning": "bansuri", "there": "bansuri",
        "sea": "santoor", "layer": "santoor", "curtain": "veena",
    }  # fmt: skip
    last = None
    for n, x in enumerate(parts):
        z = parts[n + 1]["t"] + 0.45 if n + 1 < len(parts) else end - 0.8
        if x["id"] in ("taste", "tattvam"):
            continue
        mood = "wonder" if x["id"] == "layer" else x["mood"]
        last = s.lead(x["t"] + 0.1, z, mood, deg, seed=71 + n, start=last, instrument=voices.get(x["id"], "bansuri"))

    # the riddle: a note for the lump, and the lump going
    s.shruti(0.0, sec["home"], g=0.4)
    water(0.25, 7, 0.34)
    water(at["lump-in"], 0, 0.6)
    melt(at["melts"] + 0.1, (11, 9, 7, 6, 4, 2, 1, 0), 0.24, 0.32)
    for k in (0, 7, 14):
        water(at["really"], k, 0.2, dur=3.0)
    strings(sec["home"] - 1.9, (0, 2, 4, 5, 7), 0.32)

    # home, and very pleased with himself
    tabla(at["boy-goes"], at["comes-back"] - 0.2, BEAT / 2, 0.3)
    tabla(at["comes-back"], sec["question"] - 0.3, BEAT / 2, 0.42)
    strings(at["books"] - 0.1, (0, 2, 4, 7, 9, 11), 0.34)
    s.hit(at["knows-all"], 0.6)
    s.conch(at["knows-all"] + 0.05, g=0.5)

    # one question; the drum has nothing to say to it
    s.shruti(sec["question"], sec["salt"], g=0.45)
    s.bell(at["asks"], g=0.2)
    strings(at["books-open"], (7, 9, 11, 14), 0.26)
    s.hit(at["books-shut"], 0.5)
    for i, k in enumerate((4, 2, 1, 0)):
        s.music(I.veena_pluck(deg(k, 0), 2.6), at["books-shut"] + 0.24 * i, 0.4, -0.15, send=0.6)
    s.hit(at["falls-quiet"], 0.35)

    # the salt again, the same note
    s.shruti(sec["salt"], sec["taste"], g=0.42)
    water(at["given"], 7, 0.36)
    water(at["dropped"], 0, 0.62)
    water(at["dropped"] + 0.5, 4, 0.24, 0.3)
    melt(at["melted"] - 0.3, (11, 9, 7, 6, 4, 2, 1, 0), 0.2, 0.34)

    # tasted three times
    tabla(sec["taste"], at["salty-3"], BEAT / 2, 0.3)
    s.shruti(sec["taste"], sec["there"], g=0.4)
    for e, k in SALT.items():
        water(at[e] - 0.02, k, 0.62, dur=3.2)
        s.bell(at[e], semi=raag[0] + 12 * (k // 7) + 12, g=0.12)
    for e, k in (("from-top", 11), ("from-middle", 5), ("from-bottom", 1)):
        water(at[e] + 0.1, k, 0.26, -0.3, 1.4)
    strings(at["everywhere"] - 0.3, (0, 2, 4, 5, 7, 9, 11, 14), 0.44)

    # just so
    s.shruti(sec["unseen"], sec["tattvam"], g=0.5)
    water(at["in-body"], 7, 0.36, dur=3.4)
    water(at["it-is"], 14, 0.3, dur=3.0)
    strings(at["world-lit"] - 0.5, (0, 4, 7, 11, 14), 0.42)

    # tat tvam asi: the three together, and room round them
    s.shruti(sec["tattvam"], sec["sea"] + 0.3, g=0.6)
    s.lead(sec["tattvam"] + 0.05, at["thou-art"] - 0.2, "calm", deg, seed=95, start=last, instrument="bansuri", g=0.2)
    s.hit(at["thou-art"], 0.7)
    for k, p in ((0, -0.2), (7, 0.0), (14, 0.2)):
        water(at["thou-art"], k, 0.5, p, 4.0)
    s.bell(at["thou-art"] + 0.02, g=0.34)
    strings(at["thou-art"] + 0.15, (0, 4, 7, 11, 14), 0.36)

    # the sea is the same pot
    tabla(at["under"], at["five-hundred"] - 0.4, BEAT / 2, 0.32)
    water(at["share"], 7, 0.4)
    melt(at["settles"], (14, 11, 9, 7, 4, 2, 0), 0.14, 0.3)
    s.build_into(at["five-hundred"], 1.2, damru=False)
    s.hit(at["five-hundred"], 0.85)

    # and home
    s.shruti(sec["moral"] - 0.3, end - 1.2, g=0.45)
    for k in (0, 7, 14):
        water(at["all-about"], k, 0.4, dur=3.6)
    strings(at["all-about"] + 0.1, (0, 2, 4, 7, 9, 11, 14), 0.36)
    tabla(sec["curtain"] + 0.1, end - 1.8, BEAT / 2, 0.34)
    water(end - 2.1, 0, 0.4, dur=2.0)
    s.bell(end - 2.1, g=0.24)

    s.foley(tl["events"])
    s.transitions()
