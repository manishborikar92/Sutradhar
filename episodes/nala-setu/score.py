"""The film's score: every sound is synthesized here (no samples, no AI audio).

Yaman, open like the horizon. A veena walks with the army and stops at the water. One flute keeps the fast. The Ocean
has bowls of water for a voice, and a conch when he rises. The dholak begins as a mallet, a stroke for each stone, and
turns into the march across; veena and water play together only when the name is said.
"""

from sutradhar.audio import instruments as I
from sutradhar.audio.theory import SCALES

MARCH = ("dha", "-", "na", "dha", "-", "na", "dha", "na")
MALLET = ("dha", "-", "dha", "-", "dha", "na", "dha", "-")
CROSS = ("dha", "na", "dha", "na", "dha", "dha", "na", "na")


def compose(s, cues):
    tl, end = s.timeline, s.duration
    at = {e["id"]: e["t"] for e in tl["events"]}
    parts = tl["sections"]
    sec = {x["id"]: x["t"] for x in parts}
    raag, half = SCALES[s.mode], 30 / 88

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

    def bowls(t, ks, step=0.16, g=0.3):
        for i, k in enumerate(ks):
            s.music(I.jaltarang(deg(k)), t + step * i, g, -0.25 + 0.1 * i, send=0.7)

    def climb(t, ks, step=0.14, g=0.26):
        for i, k in enumerate(ks):
            s.music(I.santoor(deg(k)), t + step * i, g, 0.3 - 0.08 * i, send=0.6)

    voices = {
        "fast": "bansuri",
        "ocean": "jaltarang",
        "arrows": "ravanhatta",
        "hands": "ravanhatta",
        "named": "bansuri",
        "float": "jaltarang",
        "trust": "bansuri",
        "shoals": "bansuri",
    }
    last = None
    for n, x in enumerate(parts):
        z = parts[n + 1]["t"] + 0.45 if n + 1 < len(parts) else end - 0.8
        last = s.lead(x["t"] + 0.05, z, x["mood"], deg, seed=47 + n, start=last, instrument=voices.get(x["id"], "veena"))

    # a bridge, and a question
    s.hit(at["bridge-seen"], 0.5)
    climb(at["bridge-seen"], (0, 2, 4, 5, 7, 9), 0.15, 0.24)
    s.bell(at["book-opens"], g=0.22)
    strings(at["whose"], (9, 7, 5, 4), 0.32, up=False)
    s.hit(at["whose"] + 0.75, 0.45)

    # the march, as far as the water
    s.bell(at["sita-waits"], g=0.2)
    drum(at["army-comes"] - 0.4, at["halts"], half / 2, MARCH, 0.5)
    s.hit(at["halts"], 0.6)
    s.shruti(at["halts"], sec["boast"] + 0.3, g=0.5)
    bowls(at["only-water"] - 0.4, (7, 5, 4, 2, 0), 0.22, 0.26)

    # they can jump it; they cannot
    drum(sec["boast"] + 0.1, at["cannot"] - 1.4, half / 2, CROSS, 0.42)
    s.hit(at["leap"], 0.5)
    s.hit(at["boat-sinks"], 0.45)
    drum(at["ships-pass"], sec["fast"] - 0.2, half, MARCH, 0.32)

    # he fasts
    s.shruti(sec["fast"], at["sea-stirs"] + 0.6, g=0.5)
    s.bell(at["lies-down"], g=0.22)

    # the Ocean
    s.build_into(at["ocean-rises"], 1.3, damru=False)
    s.hit(at["ocean-rises"], 0.85)
    s.conch(at["ocean-rises"] + 0.05)
    bowls(at["ocean-rises"] + 0.2, (0, 2, 4, 6, 7, 9, 11, 14), 0.12, 0.34)
    strings(at["ocean-rises"] + 0.3, (0, 4, 7, 11), 0.4)

    # a way, or the arrows
    s.build_into(at["bow-drawn"], 0.8, damru=False)
    s.hit(at["bow-drawn"], 0.55)
    s.music(I.damru_roll(1.4, 6, 11), at["bow-drawn"] + 0.1, 0.2, 0.15, send=0.5)
    s.hit(at["sea-burnt"], 0.9)

    # no enemy
    s.shruti(sec["hands"], sec["named"] + 0.4, g=0.5)
    bowls(at["folds-hands"], (4, 2, 0), 0.24, 0.24)
    s.build_into(at["sea-parts"], 0.7, damru=False)
    s.hit(at["sea-parts"], 0.55)
    s.hit(at["every-bow"], 0.6)

    # a name out of the dark, and three things that float
    climb(at["light-falls"], (0, 2, 4, 6, 7, 9, 11), 0.12, 0.28)
    strings(at["light-falls"] + 0.1, (0, 4, 7, 9), 0.36)
    s.bell(at["craftsman"], g=0.28)
    for e, ks in (("wood-falls", (0, 4)), ("grass-falls", (2, 5)), ("stone-falls", (4, 7, 9))):
        bowls(at[e], ks, 0.12, 0.36)
    strings(at["caught"], (0, 2, 4, 7, 9, 11), 0.4)

    # you build it
    s.shruti(sec["trust"], sec["build"], g=0.4)
    s.bell(at["on-shoulder"], g=0.26)
    drum(at["takes-mallet"], sec["build"], half, MALLET, 0.4)
    s.build_into(at["stones-pour"], 0.6)
    s.hit(at["stones-pour"], 0.8)
    drum(at["stones-pour"], at["all-across"] - 0.1, half / 2, MALLET, 0.55)
    climb(at["reaches"] - 0.7, (0, 2, 4, 6, 7, 9, 11), 0.11, 0.26)
    s.conch(at["all-across"])
    drum(at["all-across"], sec["name"] - 0.1, half / 2, CROSS, 0.6)

    # the name
    s.shruti(sec["name"], sec["shoals"] + 0.4, g=0.5)
    s.bell(at["book-again"], g=0.22)
    s.build_into(at["it-is-nala"], 1.2, damru=False)
    s.hit(at["it-is-nala"], 0.8)
    bowls(at["it-is-nala"], (0, 2, 4, 6, 7, 9, 11, 14), 0.12, 0.34)
    strings(at["it-is-nala"] + 0.15, (0, 4, 7, 11), 0.42)

    # today
    bowls(at["shoals-lit"] - 1.4, (0, 2, 4, 5, 7, 9, 11), 0.24, 0.26)
    s.bell(at["ram-setu"], g=0.26)
    s.bell(at["nal-setu"], g=0.3)

    drum(at["moves-on"] - 0.1, at["stone-laid"] - 0.6, half / 2, CROSS, 0.42)
    s.hit(at["stone-laid"], 0.5)
    strings(at["stone-laid"] + 0.1, (0, 2, 4, 6, 7, 9, 11), 0.42)
    drum(sec["curtain"] + 0.3, end - 1.2, half / 2, MARCH, 0.4)
    s.bell(end - 2.2, g=0.28)

    s.foley(tl["events"])
    s.transitions()
