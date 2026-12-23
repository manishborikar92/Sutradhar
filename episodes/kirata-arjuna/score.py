"""The film's score: every sound is synthesized here (no samples, no AI audio).

A hard drum drives the opening and the fight, and loses a stroke each time Arjuna loses a weapon, until
there is none. The clay Shiva has a bansuri and a far bell. The garland brings a chime, the god the conch
and the damru. The opening's drum comes back, gentle, when Arjuna stands again.
"""

from sutradhar.audio.theory import SCALES

FULL = ["thom", "-", "ta", "-", "thom", "ta", "-", "ta"]  # both hands: the bow
LESS = ["thom", "-", "-", "ta", "thom", "-", "-", "-"]  # the bow is gone
LEAST = ["thom", "-", "-", "-", "-", "-", "-", "-"]  # so is the sword


def compose(s, cues):
    tl, end = s.timeline, s.duration
    at = {e["id"]: e["t"] for e in tl["events"]}
    raag = SCALES[s.mode]

    def deg(k, octave=1):
        return s.hz(raag[k % len(raag)] + 12 * (octave + k // len(raag)))

    # the line that carries each section, in its mood, each picking up where the last one ended
    last, parts = None, tl["sections"]
    for n, sec in enumerate(parts):
        t0, t1 = sec["t"] + 0.2, (parts[n + 1]["t"] if n + 1 < len(parts) else end - 0.8)
        last = s.lead(t0, t1, sec["mood"], deg, seed=11 + n, start=last)

    # the drum of the fight
    s.mridangam_pattern(0.4, 8.3, FULL, 0.3, 0.9)
    s.mridangam_pattern(at["bow-drawn"], at["both-loose"], LEAST, 0.3, 0.7)
    s.mridangam_pattern(55.4, 60.4, FULL, 0.3, 0.9)
    s.mridangam_pattern(68.0, at["bow-snatched"], FULL, 0.3, 0.85)
    s.mridangam_pattern(at["bow-snatched"] + 0.6, at["sword-breaks"], LESS, 0.3, 0.85)
    s.mridangam_pattern(at["sword-breaks"] + 1.2, at["crushed"], LEAST, 0.3, 0.85)

    # its great moments
    s.build_into(8.54, 1.4, damru=False)
    s.bell(8.6, g=0.3)
    s.build_into(at["both-hit"], 1.2, damru=False)
    s.hit(at["both-hit"], 0.7)
    s.hit(at["sword-breaks"], 0.8)
    s.bell(at["garland-laid"], g=0.28)
    s.bell(at["garland-seen"], g=0.42)
    s.build_into(at["revealed"], 1.3)
    s.conch(at["revealed"], 0.75)
    s.bell(at["astra-given"], g=0.35)

    # he stands again: the opening's drum, softly
    s.mridangam_pattern(at["stands-again"], 132.6, FULL, 0.3, 0.45)
    s.mridangam_pattern(132.9, 137.0, LESS, 0.3, 0.5)
    s.bell(end - 2.2, g=0.3)

    s.foley(tl["events"])
    s.transitions()
