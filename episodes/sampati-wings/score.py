"""The film's score: every sound is synthesized here (no samples, no AI audio).

A dholak runs whenever the brothers race and comes apart when they fall; one low stroke when the wings open.
The khol creeps in with the hungry bird and stops dead at the name. The ravanhatta is the brother who is gone.
When the wings come back the swarmandal climbs feather by feather, and the race's dholak returns, light.
"""

from sutradhar.audio import instruments as I
from sutradhar.audio.theory import SCALES

RACE = ("dha", "-", "na", "dha", "-", "na", "dha", "na")
LIGHT = ("dha", "-", "na", "-", "na", "-", "dha", "-")
REEL = ("dha", "-", "-", "na", "-", "-", "-", "-")
CREEP = ("dha", "-", "-", "-", "ta", "-", "dha", "-")
HEART = ["thom", "-", "-", "thom", "-", "-", "-", "-"]


def compose(s, cues):
    tl, end = s.timeline, s.duration
    at = {e["id"]: e["t"] for e in tl["events"]}
    sec = {x["id"]: x["t"] for x in tl["sections"]}
    raag, half = SCALES[s.mode], 30 / 76

    def deg(k, octave=1):
        return s.hz(raag[k % len(raag)] + 12 * (octave + k // len(raag)))

    def drum(make, t0, t1, step, pattern, g):
        k, t = 0, t0
        while t < t1:
            if pattern[k % len(pattern)] != "-":
                s.music(make(pattern[k % len(pattern)]), t, g * (1.0 if k % 4 == 0 else 0.75), 0.08, send=0.3)
            k, t = k + 1, t + step

    def strings(t, ks, g=0.42, up=True):
        s.music(I.swarmandal([deg(k) for k in ks], 3.5, up), t, g, 0.1, send=0.6)

    # the line that carries each section, in its mood: each picks up where the last one ended
    last, parts = None, tl["sections"]
    for n, x in enumerate(parts):
        t0, t1 = x["t"] + 0.05, (parts[n + 1]["t"] + 0.45 if n + 1 < len(parts) else end - 0.8)
        last = s.lead(t0, t1, x["mood"], deg, seed=71 + n, start=last, instrument={"race": "sitar", "pledge": "sitar"}.get(x["id"], ""))

    # the opening: they climb, and the wings open
    drum(I.dholak, 0.1, at["wings-open"] - 0.5, half / 2, RACE, 0.5)
    s.build_into(at["wings-open"], 1.1, damru=False)
    s.hit(at["wings-open"], 0.75)
    strings(at["ash"] - 0.2, (9, 7, 5, 4, 2), 0.34, up=False)
    s.bell(sec["title"] + 0.05, g=0.34)

    # they sit down to die; the hungry one comes
    s.shruti(sec["ledge"], sec["cave"] + 0.6, g=0.45)
    s.hit(at["sit-down"], 0.25)
    drum(I.khol, at["drags-out"] - 1.4, at["beak-snaps"] - 0.3, half, CREEP, 0.42)
    s.shruti(sec["praise"], sec["name"] + 0.3, g=0.45)

    # the name: everything stops, then his heart
    s.hit(at["shudder"], 0.5)
    s.mridangam_pattern(at["shudder"] + 0.4, sec["slain"] - 0.4, HEART, half / 2, 0.55)
    s.bell(at["lies-fallen"], g=0.28)
    s.bell(at["named"], g=0.24)

    # the race: the opening's drum again, and it comes apart
    drum(I.dholak, sec["race"] + 0.1, at["sun-fills"] - 0.2, half / 2, RACE, 0.55)
    strings(at["race-on"], (0, 2, 4, 5, 7, 9), 0.44)
    s.hit(at["sun-fills"], 0.55)
    drum(I.dholak, at["dizzy"], at["drops"] - 0.2, half, REEL, 0.42)

    # the shield
    s.mridangam_pattern(sec["shield"], at["spreads"] - 0.5, ["thom", "-", "ta", "ta"], half / 2, 0.75)
    s.build_into(at["spreads"], 1.3, damru=False)
    s.hit(at["spreads"], 0.95)
    s.hit(at["scorch"], 0.45)
    s.hit(at["strikes-rock"], 0.8)

    # the promise, and the far sight
    s.shruti(sec["promise"], sec["sight"] + 0.4, g=0.5)
    s.bell(at["seer-speaks"], g=0.3)
    strings(at["will-return"], (4, 5, 7, 9, 11), 0.36)
    strings(at["looks-out"], (0, 2, 4, 7), 0.32)
    strings(at["lanka-seen"], (2, 4, 7, 9, 11), 0.4)

    # the wings come back, feather by feather
    for i, k in enumerate((0, 2, 4, 5, 7, 9, 11, 12)):
        s.music(I.santoor(deg(k)), at["feathers"] - 1.3 + 0.16 * i, 0.26 + 0.02 * i, 0.3 - 0.08 * i, send=0.55)
    s.build_into(at["feathers"], 1.2, damru=False)
    s.hit(at["feathers"], 0.7)
    strings(at["feathers"], (0, 2, 4, 5, 7, 9, 11, 12), 0.52)
    drum(I.dholak, sec["pledge"] + 0.3, sec["probe"] - 0.2, half / 2, LIGHT, 0.45)
    strings(at["takes-off"], (4, 5, 7, 9, 11), 0.4)

    # the probe, and home
    strings(at["cool-behind"], (7, 9, 11, 12), 0.3)
    strings(at["last-spread"], (0, 2, 4, 7, 9), 0.42)
    s.bell(end - 2.4, g=0.28)

    s.foley(tl["events"])
    s.transitions()
