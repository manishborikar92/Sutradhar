"""आरुणि score: a Baul field band, all synthesized (no samples, no AI audio).

The band is the one a Bengal village would have: a dotara (the two-string lute) for Aruni, the
khol (the clay drum) for the work and the teacher's footfall, and a swarmandal strum for the
moments that hang in the air. Raga Kafi (Sa Re ga ma Pa Dha ni: 0 2 3 5 7 9 10) in E, dadra
time (6 beats) at 84 bpm. The water through the bank is the loudest thing in the film until
the boy lies down; then the frogs take over. Every time comes from 05_timeline.yaml: foley
from its events, rhythm on its grid (s.beat), and the hushes and bridges the editor listed.
"""

from sutradhar.audio import instruments as I

KAFI = [0, 2, 3, 5, 7, 9, 10]


def compose(s, cues):
    h, b, tl, end = s.hz, s.beat, s.timeline, s.duration
    sec = {x["id"]: x["t"] for x in tl["sections"]}
    beat = b(1) - b(0)
    hush = tl["silences"]

    def deg(k, octave=0):
        return h(KAFI[k % 7] + 12 * (octave + k // 7))

    def dotara(notes, g=0.6, p=-0.15):
        """notes: [(time, degree, octave, dur, slide), ...]"""
        for t, k, o, du, sl in notes:
            s.music(I.dotara(deg(k, o), du, sl), t, g, p, 0.3, label="dotara")

    def khol(t0, t1, pattern, step, g=0.8):
        k, t = 0, t0
        while t < t1 - 1e-6:
            st = pattern[k % len(pattern)]
            if st != "-":
                s.music(I.khol(st), t, g * (1.12 if k % len(pattern) == 0 else 1.0), 0.12, 0.15, label="khol")
            k += 1
            t += step

    def strum(t, ks, o=1, up=True, g=0.55, dur=3.5):
        s.music(I.swarmandal([deg(k, o) for k in ks], dur, up), t, g, 0.25, 0.6, label="swarmandal")

    def ground(t0, t1, every=3, g=0.42, o=-1):
        """the dotara's open string thrummed once a half-bar: the bed the film never loses"""
        t = t0
        while t < t1 - 0.2:
            s.music(I.dotara(deg(0, o), 2.4), t, g, -0.2, 0.25, label="dotara")
            t += every * beat

    # ---- foley: one sound per timeline event (the sound gate checks each one)
    s.foley(tl["events"])

    # ---- ambience: the channel pours until the boy lies in the gap, frogs take the stillness,
    # and the water bursts back when he rises
    lie, rise = cues["lie"], cues["rise"]
    s.ambience(
        "channel",
        [(0, 0.9), (4.0, 0.9), (4.5, 0.35), (10.0, 0.45), (15.0, 0.7), (lie, 0.75), (cues["still"], 0.04), (rise - 0.05, 0.04), (rise + 0.2, 0.85), (end, 0.6)],
    )
    s.ambience(
        "frogs",
        [(0, 0.0), (sec["hut"], 0.25), (sec["errand"], 0.05), (cues["still"], 0.0), (cues["still"] + 0.6, 0.55), (rise, 0.5), (rise + 0.6, 0.15), (end, 0.2)],
    )

    # ---- the bed: the dotara's low open string, under everything but the hushes
    ground(0.0, hush[0][0], every=3)
    ground(hush[0][1], hush[1][0], every=3)
    ground(hush[1][1], end - 1.0, every=6, g=0.36)

    # ---- pour (0-4.3): a falling dotara run, quick like the water
    dotara(
        [(0.35, 4, 1, 1.2, 0), (0.7, 3, 1, 1.0, 0), (1.05, 2, 1, 1.0, 0), (1.4, 0, 1, 1.8, 1), (2.5, 2, 1, 0.8, 0), (2.85, 1, 1, 0.8, 0), (3.2, 0, 1, 1.6, 0)],
        g=0.55,
    )
    khol(b(1), sec["hut"] - 0.1, ["dha", "-", "-", "ta", "-", "-"], beat, g=0.55)

    # ---- L bridge into the ashram: the swarmandal strum rings over the cut; the title lands on it
    s.bridge(cues["breach_cut"], "L", I.swarmandal([deg(k, 1) for k in (0, 2, 3, 4, 5, 7)], 3.0), length=1.0, g=0.5, bus="music", label="swarmandal")

    # ---- hut (4.3-10): the teacher's slow line, low, with the slide of a Baul thumb
    hu = sec["hut"]
    dotara([(hu + 1.3, 0, 0, 1.6, 2), (hu + 2.0, 2, 0, 1.0, 0), (hu + 2.7, 3, 0, 1.8, 1)], g=0.5)
    dotara([(cues["order"] + 0.05, 4, 0, 1.4, 1), (cues["order"] + 0.75, 3, 0, 1.0, 0), (cues["order"] + 1.45, 2, 0, 2.0, 0)], g=0.55)
    khol(cues["order"], cues["order"] + 0.1, ["ghe"], beat, g=0.6)

    # ---- J bridge into the field: the khol's walking stroke starts before the cut
    s.bridge(cues["field_cut"], "J", I.khol("ghe"), length=0.6, g=0.55, bus="music", label="khol")

    # ---- errand (10-15): the boy's tune walking out, khol in dadra under his steps
    er = sec["errand"]
    khol(er, sec["struggle"] - 0.05, ["dha", "-", "ta", "ta", "-", "ta"], beat, g=0.6)
    tune = [0, 2, 3, 4, 3, 2, 3, 4, 5, 4]
    dotara([(er + 0.1 + k * beat, n, 1, 0.9, 0) for k, n in enumerate(tune[:6])], g=0.5)
    dotara([(er + 0.1 + (6 + k) * beat, n, 1, 0.9, 0) for k, n in enumerate(tune[6:])], g=0.5)

    # ---- struggle (15-22.1): khol doubles, the dotara hammers the tonic, climbing a step
    # each time the bank gives way again
    st = sec["struggle"]
    khol(st, sec["lie"] - 0.3, ["dha", "ta", "kat", "dha", "ta", "kat"], beat / 2, g=0.62)
    for k, t0 in enumerate([st, b(25), b(28)]):
        dotara([(t0 + j * beat / 2, 0 + k, 1, 0.5, 0) for j in range(10)], g=0.42 + 0.04 * k)
    s.music(I.khol("ghe"), cues["kneel"], 0.8, -0.1, 0.4, label="khol")
    dotara([(19.65, 2, 1, 1.6, -1), (20.2, 1, 1, 1.8, 0)], g=0.5)  # the grief: a bend down

    # ---- lie (22.1): one khol stroke as he lies down, a falling strum, then the water stops
    s.music(I.khol("dha"), lie, 0.9, 0.0, 0.5, label="khol")
    strum(lie + 0.05, (7, 5, 4, 3, 2, 0), o=1, up=False, g=0.6, dur=4.0)
    for a, z in hush:
        s.silence(a, z)

    # ---- waiting (25.4-29.3): the frogs, the low string, and the teacher's khol footfall
    wa = sec["waiting"]
    dotara([(wa + 0.2, 0, 0, 2.2, 1), (wa + 2.3, 3, 0, 2.0, 0)], g=0.42)
    for e in tl["events"]:
        if e["type"] == "step" and e.get("who") == "dhaumya":
            s.music(I.khol("ghe"), e["t"], 0.35, -0.3, 0.3, label="khol")

    # ---- call (29.3-35): the teacher's call answered by the boy's tune, slow and from below
    ca = sec["call"]
    dotara([(ca + 0.05, 4, 1, 1.0, 2), (ca + 0.5, 4, 1, 1.4, 0), (ca + 1.4, 2, 1, 1.6, 0)], g=0.5)
    dotara([(cues["call"] + 2.85, 0, 1, 1.2, 0), (cues["call"] + 3.4, 2, 1, 1.0, 0), (cues["call"] + 3.9, 3, 1, 2.2, 1)], g=0.5)
    khol(ca, hush[1][0] - 0.5, ["dha", "-", "-", "-", "-", "-"], beat, g=0.45)

    # ---- rise (35-36.4): out of the hush, khol flourish and an upward strum; the water returns
    khol(rise, sec["blessing"] - 0.05, ["dha", "ta", "ta", "dha", "ta", "ta", "kat", "dha"], beat / 4, g=0.72)
    strum(rise, (0, 2, 3, 4, 5, 6, 7, 9), o=1, up=True, g=0.6, dur=3.0)

    # ---- blessing (36.4-44): the tune whole at last, an octave up, swarmandal on each line
    bl = sec["blessing"]
    line = [(0, 1), (2, 1), (3, 1), (4, 1.5), (5, 1), (4, 1), (3, 1), (4, 2)]
    t = bl + 0.2
    for k, du in line:
        dotara([(t, k, 1, 1.4 * du, 0)], g=0.55)
        t += du * beat
    strum(cues["bless"] + 0.05, (0, 2, 4, 7, 9, 11), o=1, g=0.5)
    strum(cues["vedas"], (0, 3, 4, 7, 9, 14), o=1, g=0.6, dur=4.5)
    khol(bl, end - 2.4, ["dha", "-", "ta", "-", "ta", "-"], beat, g=0.45)
    dotara([(cues["vedas"] + 0.7, 4, 1, 1.0, 0), (cues["vedas"] + 1.4, 3, 1, 1.0, 0), (cues["vedas"] + 2.1, 0, 1, 3.0, 1)], g=0.55)
    s.music(I.khol("ghe"), end - 2.3, 0.6, 0.0, 0.5, label="khol")
