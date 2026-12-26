"""The film's score: every sound is synthesized here (no samples, no AI audio).

A ravanhatta for the turning cities, in Marwa, which never comes to rest. Drums and a conch when heaven is emptied; a
bansuri on Kailasa; the santoor climbs as the world becomes a chariot. Then the bow is drawn and almost everything stops:
one held note, and a damru far off that counts the years. After the arrow, bells over the river.
"""

from sutradhar.audio import instruments as I
from sutradhar.audio.theory import SCALES

ATTACK = ("dha", "-", "na", "dha", "dha", "-", "na", "na")
ROLL = ("dha", "na", "na", "dha", "-", "na", "dha", "na")
GLAD = ("dha", "-", "na", "-", "na", "-", "dha", "-")


def compose(s, cues):
    tl, end = s.timeline, s.duration
    at = {e["id"]: e["t"] for e in tl["events"]}
    parts = tl["sections"]
    sec = {x["id"]: x["t"] for x in parts}
    raag, half = SCALES[s.mode], 30 / 76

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

    # the line that carries each section, each starting where the last one ended; nobody plays while he waits
    voices = {
        "refuge": "bansuri",
        "given": "bansuri",
        "chariot": "sitar",
        "reins": "sitar",
        "quenched": "bansuri",
        "lamps": "bansuri",
        "moral": "bansuri",
        "curtain": "sitar",
    }
    last = None
    for n, x in enumerate(parts):
        z = parts[n + 1]["t"] + 0.45 if n + 1 < len(parts) else end - 0.8
        if x["id"] in ("waits", "falls"):
            continue
        last = s.lead(x["t"] + 0.05, z, x["mood"], deg, seed=61 + n, start=last, instrument=voices.get(x["id"], "ravanhatta"))

    # three cities, one arrow; the boon that joins them
    strings(at["arrow-gleams"], (0, 2, 4, 6, 7), 0.34)
    s.shruti(sec["boon"], sec["built"] + 0.4, g=0.45)
    s.bell(at["boon-given"], g=0.28)
    s.hit(at["pierced-plan"], 0.45)
    climb(at["cities-rise"], (0, 2, 3, 4, 5, 7))
    s.bell(at["cities-rise"] + 1.4, g=0.22)

    # heaven is emptied
    s.build_into(at["march"], 0.9, damru=False)
    s.conch(at["march"] + 0.1)
    drum(at["march"], at["vajra-breaks"] - 0.1, half / 2, ATTACK, 0.55)
    s.hit(at["vajra-breaks"], 0.85)

    # Kailasa: half of his, then half of everyone's
    s.shruti(sec["refuge"], sec["given"] + 0.3, g=0.5)
    s.music(I.damru_roll(1.5, 4, 7), at["at-his-feet"] - 1.9, 0.18, -0.15, send=0.6)
    s.bell(at["held-out"], g=0.26)
    s.hit(at["too-heavy"], 0.4)
    climb(at["light-leaves"] - 0.3, (0, 2, 3, 4, 5, 7, 9, 11), 0.2)
    s.hit(at["named"], 0.8)
    s.conch(at["named"] + 0.05)

    # the world becomes a chariot
    s.build_into(at["earth-is-car"], 1.6, damru=False)
    s.hit(at["earth-is-car"], 0.7)
    s.mridangam_pattern(at["earth-is-car"] + 0.4, at["horses-come"], ["thom", "-", "ta", "-", "thom", "ta", "-", "ta"], half / 2, 0.55)
    s.hit(at["wheels-on"], 0.5)
    drum(at["horses-come"], sec["reins"] - 0.2, half / 2, GLAD, 0.42)
    strings(at["vishnu-enters"], (0, 2, 4, 7), 0.34)
    strings(at["agni-enters"], (4, 6, 7, 9, 11), 0.38)
    drum(sec["reins"] + 0.4, sec["sinks"] - 0.3, half / 2, GLAD, 0.4)
    strings(at["reins-taken"], (2, 4, 6, 7), 0.32)

    # it sinks, and is lifted
    s.hit(at["wheels-sink"], 0.6)
    s.shruti(sec["sinks"], sec["waits"] + 0.3, g=0.5)
    s.build_into(at["lifted"], 1.2, damru=False)
    s.hit(at["lifted"], 0.75)

    # the wait: a held note, and the years
    s.shruti(sec["waits"], sec["meets"] + 0.4, g=0.6)
    s.music(I.damru_roll(2.2, 3, 6), sec["waits"] + 4.6, 0.16, 0.2, send=0.7)
    s.bell(at["bird-lands"], g=0.16)

    # they meet, and the arrow
    drum(sec["meets"] + 0.8, at["they-meet"], half / 2, ROLL, 0.5)
    s.build_into(at["they-meet"], 1.4)
    s.hit(at["they-meet"], 0.9)
    s.build_into(at["loosed"], 0.8, damru=False)
    s.hit(at["pierced"], 1.0)
    s.conch(at["pierced"] + 0.15)
    drum(at["pierced"] + 0.3, at["in-the-sea"] - 0.1, half / 2, ATTACK, 0.6)
    s.hit(at["in-the-sea"], 0.85)

    # his own fire, and the lamps
    s.shruti(sec["quenched"], sec["lamps"] + 0.4, g=0.5)
    climb(at["fire-put-out"], (11, 9, 7, 5, 4, 2), 0.18, 0.22)
    s.bell(sec["lamps"] + 0.2, g=0.3)
    s.bell(at["lamp-set-down"], g=0.22)
    strings(at["lamps-lit"] - 0.5, (0, 2, 4, 5, 7, 9, 11), 0.42)
    s.bell(at["lamps-lit"], g=0.32)

    s.hit(at["flies-again"], 0.35)
    s.bell(sec["curtain"] - 0.7, g=0.2)
    drum(sec["curtain"] + 0.3, end - 1.2, half / 2, GLAD, 0.4)
    s.bell(end - 2.2, g=0.28)

    s.foley(tl["events"])
    s.transitions()
