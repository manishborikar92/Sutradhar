"""The film's score: every sound is synthesized here (no samples, no AI audio).

Khamaj, light and a little teasing. A dholak struts with Bhima; the flute belongs to the old monkey, who will not be
hurried. When the tail does not move the drum stops, and does not dare to start again until he has bowed. Santoor and
swarmandal for the name; a conch and drums for the mountain and the banner; then the flute alone, on the way.
"""

from sutradhar.audio import instruments as I
from sutradhar.audio.theory import SCALES

STRUT = ("dha", "-", "na", "na", "dha", "na", "dha", "na")
TEASE = ("dha", "-", "-", "na", "-", "na", "dha", "-")
CHARGE = ("dha", "na", "dha", "dha", "-", "na", "dha", "na")


def compose(s, cues):
    tl, end = s.timeline, s.duration
    at = {e["id"]: e["t"] for e in tl["events"]}
    parts = tl["sections"]
    sec = {x["id"]: x["t"] for x in parts}
    raag, half = SCALES[s.mode], 30 / 84

    def deg(k, octave=1):
        return s.hz(raag[k % len(raag)] + 12 * (octave + k // len(raag)))

    def drum(t0, t1, step, pattern, g):
        k, t = 0, t0
        while t < t1:
            if pattern[k % len(pattern)] != "-":
                s.music(I.dholak(pattern[k % len(pattern)]), t, g * (1.0 if k % 4 == 0 else 0.75), 0.08, send=0.3)
            k, t = k + 1, t + step

    def strings(t, ks, g=0.4, up=True):
        s.music(I.swarmandal([deg(k) for k in ks], 3.5, up), t, g, 0.1, send=0.6)

    def climb(t, ks, step=0.15, g=0.26):
        for i, k in enumerate(ks):
            s.music(I.santoor(deg(k)), t + step * i, g, 0.3 - 0.08 * i, send=0.6)

    # who carries each section: the sitar walks with Bhima, the flute is the monkey's; nobody plays while he strains
    voices = {
        "strength": "sitar",
        "march": "sitar",
        "demand": "sitar",
        "boast": "sitar",
        "bows": "ravanhatta",
        "form": "ravanhatta",
        "gita": "ravanhatta",
        "curtain": "sitar",
    }
    last = None
    for n, x in enumerate(parts):
        z = parts[n + 1]["t"] + 0.45 if n + 1 < len(parts) else end - 0.8
        if x["id"] == "tail":
            z = at["left-hand"] - 0.1
        last = s.lead(x["t"] + 0.05, z, x["mood"], deg, seed=31 + n, start=last, instrument=voices.get(x["id"], "bansuri"))

    # elephants on a rope; then a tail
    s.hit(at["elephants-pull"], 0.5)
    drum(at["elephants-pull"], at["will-not-lift"] - 3.0, half / 2, CHARGE, 0.45)
    s.hit(at["will-not-lift"], 0.6)
    s.bell(at["will-not-lift"] + 0.9, g=0.2)

    # the flower
    s.shruti(sec["lotus"], sec["march"] + 0.3, g=0.45)
    climb(at["lotus-shines"] - 0.5, (0, 2, 4, 5, 7, 9), 0.14, 0.24)
    strings(at["lotus-lands"], (4, 5, 7, 9, 11), 0.34)

    # he sets out, and the forest knows it
    drum(sec["march"] + 0.2, sec["asleep"] - 0.1, half / 2, STRUT, 0.55)
    s.build_into(at["tree-torn"], 0.7, damru=False)
    s.hit(at["tree-torn"], 0.75)
    s.hit(at["roars"], 0.6)

    # an old monkey asleep
    s.shruti(sec["asleep"], sec["demand"] + 0.3, g=0.45)
    s.hit(at["shouts"], 0.6)
    s.bell(at["gods-road"], g=0.24)

    # make way; no; then leap over me
    drum(sec["demand"] + 0.1, at["sinks-back"] - 1.4, half / 2, STRUT, 0.42)
    drum(at["leap-over"], sec["boast"] - 0.1, half, TEASE, 0.34)
    s.shruti(at["one-soul"] - 1.2, at["one-soul"] + 3.0, g=0.5)
    strings(at["one-soul"], (0, 4, 7, 9, 11), 0.38)
    s.build_into(at["leaps-sea"], 0.8, damru=False)
    s.hit(at["leaps-sea"], 0.5)

    # and who might he be?
    drum(sec["who"] + 0.2, at["for-rama"] - 0.3, half, TEASE, 0.32)
    s.bell(at["for-rama"], g=0.28)
    climb(at["across"] - 0.9, (0, 2, 4, 5, 7, 9, 11), 0.13, 0.24)
    s.hit(at["across"], 0.45)
    drum(at["across"] + 1.2, at["left-hand"] - 0.2, half, TEASE, 0.32)

    # the tail: the drum stops
    s.hit(at["left-hand"], 0.5)
    s.shruti(at["left-hand"], sec["bows"] + 0.6, g=0.55)
    s.build_into(at["both-hands"], 0.7, damru=False)
    s.hit(at["both-hands"], 0.7)
    s.music(I.damru_roll(2.4, 5, 9), at["both-hands"] + 0.5, 0.22, 0.15, send=0.5)
    s.hit(at["still-there"], 0.65)

    # he bows; the name
    s.shruti(sec["bows"], sec["brother"] + 0.3, g=0.5)
    s.bell(at["kneels"], g=0.24)
    s.build_into(at["is-hanuman"], 1.2, damru=False)
    s.hit(at["is-hanuman"], 0.8)
    climb(at["is-hanuman"], (0, 2, 4, 5, 7, 9, 11, 14), 0.12, 0.28)
    strings(at["is-hanuman"] + 0.2, (0, 4, 7, 11), 0.42)
    strings(at["big-brother"], (2, 4, 7, 9), 0.36)
    s.hit(at["cursed"], 0.35)

    # as high as a mountain
    s.build_into(at["grows"], 1.6)
    s.hit(at["grows"], 0.95)
    s.conch(at["grows"] + 0.2)
    drum(at["grows"] + 0.3, at["eyes-shut"], half / 2, CHARGE, 0.55)
    s.hit(at["eyes-shut"], 0.5)

    # brothers, and a banner
    strings(at["embraced"], (0, 2, 4, 7, 9), 0.42)
    s.bell(at["embraced"], g=0.26)
    s.build_into(at["war-comes"], 0.7, damru=False)
    drum(at["war-comes"], sec["gita"] - 0.1, half / 2, CHARGE, 0.5)
    s.hit(at["banner-roars"], 0.85)
    s.conch(at["banner-roars"] + 0.05)

    # one word in a book
    s.shruti(sec["gita"], sec["moral"] + 0.4, g=0.5)
    s.bell(at["book-opens"], g=0.24)
    climb(at["the-word"] - 0.3, (4, 5, 7, 9, 11), 0.14, 0.24)
    s.hit(at["banner-cracks"], 0.35)

    s.hit(at["gives-out"], 0.3)
    strings(at["way-opens"], (0, 2, 4, 5, 7, 9, 11), 0.42)
    s.bell(at["way-opens"], g=0.28)
    drum(sec["curtain"] + 0.3, end - 1.2, half / 2, STRUT, 0.4)
    s.bell(end - 2.2, g=0.28)

    s.foley(tl["events"])
    s.transitions()
