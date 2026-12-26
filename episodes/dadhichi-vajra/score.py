"""The film's score: every sound is synthesized here (no samples, no AI audio).

A sitar over the medal; drums and a conch when heaven is attacked. By the river there is a bansuri, and while Indra
asks only a held note. The damru, soft, for the god the sage thinks of, and then nothing but the drone. The hammer
falls and the sitar comes back with it; the dholak runs the last fight. When we think of who paid, the bansuri is alone.
"""

from sutradhar.audio import instruments as I
from sutradhar.audio.theory import SCALES

ATTACK = ("dha", "-", "na", "dha", "dha", "-", "na", "na")
FIGHT = ("dha", "na", "na", "dha", "-", "na", "dha", "na")
GLAD = ("dha", "-", "na", "-", "na", "-", "dha", "-")


def compose(s, cues):
    tl, end = s.timeline, s.duration
    at = {e["id"]: e["t"] for e in tl["events"]}
    parts = tl["sections"]
    sec = {x["id"]: x["t"] for x in parts}
    raag, half = SCALES[s.mode], 30 / 72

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

    # the line that carries each section, each starting where the last one ended; nobody plays while he dies
    voices = {"brahma": "ravanhatta", "hermitage": "bansuri", "asked": "ravanhatta", "agree": "bansuri", "truly": "bansuri", "today": "bansuri"}
    last = None
    for n, x in enumerate(parts):
        z = parts[n + 1]["t"] + 0.45 if n + 1 < len(parts) else end - 0.8
        if x["id"] == "renounce":
            continue
        last = s.lead(x["t"] + 0.05, z, x["mood"], deg, seed=53 + n, start=last, instrument=voices.get(x["id"], "sitar"))

    # the medal, and what is on it
    s.bell(at["medal-gleams"], g=0.3)
    strings(at["vajra-lights"], (0, 2, 4, 7, 9), 0.36)
    strings(at["bones-seen"] + 0.1, (9, 7, 5, 4, 2), 0.32, up=False)

    # heaven is taken
    s.build_into(at["vritra-rises"], 1.3, damru=False)
    s.hit(at["vritra-rises"], 0.8)
    s.conch(at["vritra-rises"] + 0.1)
    drum(at["vritra-rises"] + 0.2, at["indra-falls"] - 0.2, half / 2, ATTACK, 0.5)
    s.hit(at["indra-falls"], 0.7)

    # Brahma knows a way, and what it is
    s.shruti(sec["brahma"], sec["hermitage"] + 0.4, g=0.45)
    s.bell(at["brahma-points"], g=0.26)
    s.hit(at["bones-asked"], 0.3)
    strings(at["weapon-shown"], (0, 2, 4, 7), 0.3)

    # the river, and the asking
    strings(sec["hermitage"] + 0.2, (4, 5, 7, 9, 11), 0.34)
    s.shruti(sec["asked"], sec["agree"] + 0.3, g=0.5)
    s.bell(at["mala-stops"] + 0.05, g=0.22)

    # yes; and the god he thinks of
    strings(at["rises"], (2, 4, 7, 9), 0.34)
    s.shruti(sec["renounce"], sec["smith"] + 0.5, g=0.55)
    s.music(I.damru_roll(1.7, 4, 7), sec["renounce"] + 0.55, 0.2, -0.15, send=0.6)
    for i, k in enumerate((0, 2, 4, 5, 7, 9, 11)):
        s.music(I.santoor(deg(k)), at["life-leaves"] + 0.17 * i, 0.24 - 0.012 * i, 0.3 - 0.08 * i, send=0.6)

    # the hammer
    s.mridangam_pattern(sec["smith"] + 3.4, at["hammer-3"] - 0.2, ["thom", "-", "ta", "-", "thom", "ta", "-", "ta"], half / 2, 0.55)
    for name, g in (("hammer-1", 0.4), ("hammer-2", 0.5), ("hammer-3", 0.65)):
        s.hit(at[name], g)
    strings(at["vajra-made"], (0, 2, 4, 5, 7, 9, 11), 0.5)
    s.bell(at["vajra-taken"], g=0.32)

    # the last fight
    s.hit(at["vritra-looms"], 0.7)
    drum(at["vritra-looms"] + 0.4, at["hurled"] - 0.3, half / 2, FIGHT, 0.58)
    s.build_into(at["lands"], 1.3, damru=False)
    s.hit(at["lands"], 1.0)
    s.hit(at["vritra-falls"], 0.95)
    s.conch(sec["victory"] + 0.1)
    drum(sec["victory"] + 0.5, sec["truly"] - 0.3, half / 2, GLAD, 0.45)
    strings(at["joy"], (4, 5, 7, 9, 11), 0.4)

    # who paid for it
    s.shruti(sec["truly"], sec["today"] + 0.4, g=0.45)
    s.bell(at["remembered"], g=0.24)
    strings(at["salute"], (0, 2, 4, 7), 0.3)
    strings(at["medal-shines"], (2, 4, 7, 9, 11), 0.4)
    s.bell(at["not-force"], g=0.26)
    drum(sec["curtain"] + 0.3, end - 1.2, half / 2, GLAD, 0.4)
    s.bell(end - 2.2, g=0.28)

    s.foley(tl["events"])
    s.transitions()
