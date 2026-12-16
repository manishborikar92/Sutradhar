"""यक्ष प्रश्न score: jaltarang drops over a tanpura on a still lake, a sitar and a quick tabla
for the chase, the ravanhatta's rasp under the forbidding voice and each fall, the tabla rolling
up as the giant rises, santoor and jaltarang trading calls for question and answer, the
tanpura alone for the choice, the sitar for the reason, the full band for the rising, and
jaltarang and santoor shimmering home for Dharma; all synthesized (no samples, no AI audio).

Raag Marwa (Sa re Ga Ma# Dha Ni: 0 1 4 6 9 11, with Pa only in passing), the restless dusk
raga, on C# at 72 bpm in jhaptaal (10 beats, 2+3+2+3). Marwa never rests on Pa, so the drone is
Dha and Sa. Every time comes from 05_timeline.yaml: foley from its events, sections, cues,
hushes and bridges.
"""

from sutradhar.audio import instruments as I

MARWA = [0, 1, 4, 6, 9, 11]  # Sa re Ga Ma# Dha Ni
JHAPTAAL = ("ge", "na", "ge", "ge", "na", "tin", "na", "ge", "ge", "na")  # dhi na | dhi dhi na | ti na | dhi dhi na


def compose(s, cues):
    h, tl, end = s.hz, s.timeline, s.duration
    sec = {x["id"]: x["t"] for x in tl["sections"]}
    beat = s.beat(1) - s.beat(0)
    hush = {round(p["start"], 2): p for p in tl["pauses"]}
    falls = [e["t"] for e in tl["events"] if e["type"] == "fall"]

    def deg(k, octave=0):
        return h(MARWA[k % 6] + 12 * (octave + k // 6))

    def line(instrument, phrase, t0, o=1, g=0.4, p=0.0):
        """phrase: [(degree, beats), ...]; a degree of None rests. Returns the end time."""
        t, prev = t0, None
        for k, du in phrase:
            if k is not None:
                f = deg(k, o)
                if instrument == "jaltarang":
                    x = I.jaltarang(f, dur=max(1.2, du * beat + 0.8))
                elif instrument == "santoor":
                    x = I.santoor(f)
                elif instrument == "sitar":
                    x = I.sitar_pluck(f, max(1.6, du * beat + 0.6))
                else:
                    x = I.ravanhatta(f, du * beat * 0.98, glide_from=prev)
                s.music(x, t, g, p, 0.4, label=instrument)
                prev = f
            t += du * beat
        return t

    def theka(t0, t1, g=0.7, step=None):
        s.theka(t0, t1, step=step or beat, pattern=JHAPTAAL, g=g)

    # ---- foley: one sound per timeline event (the sound gate checks each one)
    s.levels.update(music=-2.5, ambience=-7.0, sfx=-6.0, reverb=-10.0)
    s.foley(tl["events"])

    # ---- the places: the still lake, the forest breeze of the chase, the lake again
    chase, lake = sec["chase"], sec["warning"]
    s.ambience(
        "lake", [(0, 0.12), (chase - 0.6, 0.11), (chase + 0.6, 0), (lake - 0.8, 0), (lake + 0.8, 0.11), (sec["yaksha"], 0.1), (sec["life"], 0.11), (end, 0.1)]
    )
    s.ambience(
        "breeze",
        [(0, 0), (chase - 0.6, 0), (chase + 0.6, 0.1), (sec["thirst"], 0.085), (lake - 0.8, 0.07), (lake + 0.8, 0.03), (sec["falls"], 0.02), (end, 0.02)],
    )

    # ---- the drone: tanpura on Dha and Sa nearly throughout (out for the chase)
    drone = [h(-3), h(0), h(0), h(-12)]
    s.drone(0.0, chase + 0.3, drone, g=0.55, period=1.2)
    s.drone(sec["thirst"] - beat, end, drone, g=0.5, period=1.2)

    # ---- the omen: jaltarang drops over the still water
    line("jaltarang", [(5, 2), (4, 1), (2, 2), (1, 3)], 0.6, g=0.34)
    line("jaltarang", [(1, 1), (0, 3)], 6.3, g=0.28)

    # ---- the chase: a quick theka and a running sitar
    theka(chase + 0.1, sec["thirst"] - 0.2, g=0.5, step=beat / 2)
    line("sitar", [(0, 1), (1, 0.5), (2, 0.5), (3, 1), (4, 1), (5, 1), (6, 2)], chase + beat, o=1, g=0.36)
    line("sitar", [(6, 1), (5, 0.5), (4, 0.5), (3, 1), (2, 2), (1, 2)], s.beat(17), o=1, g=0.34)

    # ---- the thirst: the sitar alone, slow, falling
    line("sitar", [(4, 2), (3, 1), (2, 2), (1, 3)], sec["thirst"] + 0.4, g=0.32)

    # ---- the warning: the ravanhatta's rasp under the voice
    line("ravanhatta", [(1, 3), (0, 2), (5, 3)], lake + 0.2, o=0, g=0.3, p=-0.1)

    # ---- the falls: a low tabla stroke on each body falling, the ravanhatta climbing a step
    for k, t in enumerate(falls):
        s.music(I.tabla_ge(80 - 4 * k), t, 0.5, 0.0, 0.25, label="tabla")
    line("ravanhatta", [(2, 2), (1, 2), (3, 2), (2, 2), (4, 3), (3, 3)], sec["falls"] + 0.4, o=0, g=0.28, p=-0.1)

    # ---- the grief: the ravanhatta alone
    line("ravanhatta", [(5, 3), (4, 2), (2, 2), (1, 4), (0, 4)], sec["grief"] + 0.6, o=0, g=0.3, p=-0.1)

    # ---- J bridge into the giant: the tabla roll starts under the end of the crane's take
    roll = cues["giant_cut"]
    s.bridge(roll, "J", I.tabla_ge(70), length=0.35, g=0.4, bus="music", label="yaksha drone")
    theka(roll + beat, sec["questions"] - 0.2, g=0.45)
    line("ravanhatta", [(0, 4), (1, 2), (3, 4)], cues["appear"] + 0.2, o=-1, g=0.3)

    # ---- question and answer: santoor asks, jaltarang answers, each after a spoken pair
    q = sec["questions"]
    line("santoor", [(3, 1), (4, 1), (5, 2)], q - 2 * beat, g=0.26)
    line("jaltarang", [(5, 1), (4, 1), (0, 2)], 79.7 - 3 * beat, g=0.26)
    s.theka(q + beat, sec["wonder"] - 0.4, step=beat, pattern=("ge", "-", "na", "-", "-", "tin", "-", "na", "-", "-"), g=0.32)

    # ---- the wonder: jaltarang alone, sparse
    line("jaltarang", [(1, 3), (None, 2), (4, 3), (None, 2), (2, 2), (0, 4)], sec["wonder"] + 0.2, g=0.26)

    # ---- the choice: the tanpura alone (above), and a hush before the name

    # ---- the reason: the sitar, tender
    r = sec["reason"]
    line("sitar", [(0, 2), (1, 1), (2, 2), (3, 1), (4, 3)], r + 0.4, g=0.3)
    line("sitar", [(4, 2), (5, 1), (6, 2), (5, 1), (4, 4)], cues["reason_cut"] + 0.4, g=0.3)
    line("sitar", [(6, 2), (7, 2), (6, 1), (4, 3)], cues["stand_up"], g=0.3)

    # ---- the rising: the full band
    life = sec["life"]
    theka(life + beat, sec["dharma"] - 1.0, g=0.5)
    s.arpeggio(cues["bless"] + 0.4, sec["dharma"] - 1.0, [deg(0, 1), deg(2, 1), deg(4, 1), deg(5, 1)], step=beat / 2, g=0.26)
    line("sitar", [(4, 1), (5, 1), (6, 2), (7, 2), (8, 4)], 129.4, g=0.32)

    # ---- L bridge into Dharma: the flash's jaltarang rings on past the cut
    d = sec["dharma"]
    hush_end = hush.get(136.2, {"end": d})["end"]
    s.bridge(cues["dharma_cut"], "L", I.jaltarang(deg(0, 2), dur=3.0), length=1.6, g=0.34, bus="music", label="true form ring")
    line("jaltarang", [(5, 1), (4, 1), (2, 1), (1, 1), (0, 3)], max(hush_end, cues["flash"]) + 0.6, o=1, g=0.26)
    s.arpeggio(cues["bow"], cues["end_cut"] - 0.4, [deg(0, 1), deg(4, 1), deg(5, 1), deg(0, 2)], step=beat, g=0.18)
    line("sitar", [(0, 2), (1, 1), (2, 2), (4, 2), (3, 1), (2, 2), (1, 1), (0, 4)], cues["end_cut"] + 0.2, g=0.3)
    line("jaltarang", [(4, 1), (2, 1), (1, 1), (0, 4)], cues["cadence"], o=2, g=0.18)
