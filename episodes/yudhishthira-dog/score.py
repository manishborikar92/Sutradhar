"""The film's score: every sound is synthesized here (no samples, no AI audio).

A bansuri takes them out of the city and comes back, alone, over the prints. On the snow there is a ravanhatta and one
low stroke for each who falls, each stroke a little softer, as if from further off. The argument hangs on a held note.
When his hand is on the dog there is only a heart; when it changes, the swarmandal climbs out of that beat.
"""

from sutradhar.audio import instruments as I
from sutradhar.audio.theory import SCALES

BEAT = 60 / 66


def compose(s, cues):
    tl, end = s.timeline, s.duration
    at = {e["id"]: e["t"] for e in tl["events"]}
    parts = tl["sections"]
    sec = {x["id"]: x["t"] for x in parts}
    raag = SCALES[s.mode]

    def deg(k, octave=1):
        return s.hz(raag[k % len(raag)] + 12 * (octave + k // len(raag)))

    def strings(t, ks, g=0.4, up=True):
        s.music(I.swarmandal([deg(k) for k in ks], 3.5, up), t, g, 0.1, send=0.6)

    # the line that carries each section, each starting where the last one ended
    last = None
    voices = {
        "road": "bansuri",
        "falls": "ravanhatta",
        "bhima": "ravanhatta",
        "alone": "ravanhatta",
        "refusal": "ravanhatta",
        "alive": "ravanhatta",
        "ascent": "bansuri",
        "prints": "bansuri",
    }
    for n, x in enumerate(parts):
        z = parts[n + 1]["t"] + 0.45 if n + 1 < len(parts) else end - 0.8
        last = s.lead(x["t"] + 0.05, z, x["mood"], deg, seed=41 + n, start=last, instrument=voices.get(x["id"], ""))

    # heaven stands there, and there is a condition
    strings(0.1, (0, 2, 4, 7), 0.34)
    s.bell(at["one-condition"], g=0.26)
    s.shruti(sec["road"], sec["falls"] + 0.4, g=0.45)

    # one stroke for each of them
    for name, g in (("draupadi-falls", 0.62), ("sahadeva-falls", 0.5), ("nakula-falls", 0.44), ("arjuna-falls", 0.5), ("bhima-falls", 0.85)):
        s.hit(at[name], g)
    s.bell(at["hand-sinks"] + 0.4, g=0.24)

    # the king of the gods
    s.build_into(at["chariot-lands"], 1.2, damru=False)
    s.conch(at["chariot-comes"] - 0.2)
    strings(at["chariot-lands"], (0, 2, 4, 7, 9), 0.42)
    s.shruti(sec["refusal"], sec["question"] + 0.3, g=0.5)
    s.hit(at["no-place"], 0.35)
    s.bell(at["asks"], g=0.22)

    # a living thing under his hand
    heart = at["hand-on-side"] - 0.2
    s.mridangam_pattern(heart, at["dog-changes"] - 0.3, ["thom", "-", "thom", "-", "-", "-", "-", "-"], BEAT / 4, 0.5)
    for i, k in enumerate((0, 2, 4, 5, 7, 9, 11, 12)):
        s.music(I.santoor(deg(k)), at["dog-changes"] + 0.18 * i, 0.24 + 0.02 * i, 0.3 - 0.08 * i, send=0.55)
    s.build_into(at["dharma-stands"], 1.4, damru=False)
    s.hit(at["dharma-stands"], 0.7)
    strings(at["dharma-stands"], (0, 2, 4, 5, 7, 9, 11), 0.5)
    s.bell(at["father"], g=0.3)

    # up, and what is left on the snow
    s.conch(at["rises"] - 0.1)
    strings(at["rises"], (2, 4, 7, 9, 11), 0.38)
    s.bell(at["that-was-dharma"], g=0.32)
    strings(at["that-was-dharma"] + 0.3, (7, 9, 11), 0.26)

    s.foley(tl["events"])
    s.transitions()
