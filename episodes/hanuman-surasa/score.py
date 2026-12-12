"""हनुमान और सुरसा score: a bansuri over a tanpura drone, a low drum and manjira for the flight
and the contest, the shankh for Surasa and the cry of sadhu, and a swarmandal for her true
form; all synthesized (no samples, no AI audio).

Raag Bilawal (Sa Re Ga Ma Pa Dha Ni: 0 2 4 5 7 9 11), the plain bright scale of morning, in D
at 120 bpm in teental, so a cycle of sixteen beats is exactly 8 s. The bansuri flies with him
over the drum; for the gods' question only the drone and a low, asking bansuri; when Surasa
rises a heavy drum and the shankh; his promise is soft, her refusal is the drum alone; the
contest climbs on drum and manjira to the shankh at ninety yojanas; a hush and the drone while
he understands; the trick is quick and high; her true form is a swarmandal; and the cry of
sadhu brings the whole band back for the flight on toward Lanka. Under it all, the sea.
The narration sits on top: the master ducks all of this under each line. Every time comes from
05_timeline.yaml: foley from its events, rhythm on its grid (s.beat), its hushes and bridges.
"""

from sutradhar.audio import instruments as I

BILAWAL = [0, 2, 4, 5, 7, 9, 11]


def compose(s, cues):
    h, b, tl, end = s.hz, s.beat, s.timeline, s.duration
    sec = {x["id"]: x["t"] for x in tl["sections"]}
    beat = b(1) - b(0)
    hush = tl["silences"]

    def deg(k, octave=0):
        return h(BILAWAL[k % 7] + 12 * (octave + k // 7))

    def flute(phrase, t0, o=1, g=0.36, p=-0.1):
        """phrase: [(degree, beats), ...]; a degree of None rests. Each note glides from the
        last, the bansuri's meend."""
        t, prev = t0, None
        for k, du in phrase:
            if k is not None:
                f = deg(k, o)
                s.music(I.bansuri(f, du * beat * 0.97, glide_from=prev if prev and abs(f / prev - 1) < 0.2 else None), t, g, p, 0.45, label="bansuri")
                prev = f
            t += du * beat
        return t

    def drum(t0, t1, pattern, step, g=0.5, low=1.0):
        """B a big open stroke, b a lighter one, -: rest"""
        n, t = 0, t0
        while t < t1 - 1e-6:
            st = pattern[n % len(pattern)]
            if st != "-":
                big = st == "B"
                stroke = I.drum_low(f0=(120 if big else 160) * low, f1=62 * low, dec=0.5 if big else 0.3, click=0.65 if big else 0.5)
                s.music(stroke, t, 0.3 * g * (1.0 if big else 0.7), 0.0, 0.15, label="low drum")
            n += 1
            t += step

    def manjira(t0, t1, pattern, step, g=0.3):
        """O open ring, c closed chik, -: rest"""
        n, t = 0, t0
        while t < t1 - 1e-6:
            st = pattern[n % len(pattern)]
            if st != "-":
                s.music(I.manjira(st == "O"), t, g, 0.25, 0.3, label="manjira")
            n += 1
            t += step

    def drone(t0, t1, g=0.15):
        """the tanpura: Pa, upper Sa, upper Sa, Sa, plucked round and round"""
        t, i = t0, 0
        strings = [(4, 0), (0, 1), (0, 1), (0, 0)]
        while t < t1 - 0.6:
            k, o = strings[i % 4]
            s.music(I.tanpura_pluck(deg(k, o), dur=min(3.6, t1 - t + 0.4)), t, g, (-0.3, 0.1, 0.25, -0.1)[i % 4], 0.5, label="tanpura")
            t += beat
            i += 1

    def shankh(t, dur=2.6, g=0.42, k=0, o=0):
        s.music(I.conch(dur, deg(k, o)), t, g, 0.0, 0.5, label="shankh")

    def harp(t, up=True, g=0.5):
        s.music(I.swarmandal([deg(k, 1) for k in range(0, 9)], dur=3.4, up=up), t, g, 0.1, 0.6, label="swarmandal")

    # ---- foley: one sound per timeline event (the sound gate checks each one)
    s.foley(tl["events"])

    # ---- the sea under the whole film, breathing out only in each hush
    pts = [(0, 0.16), (sec["charge"], 0.14), (sec["surasa"], 0.2), (hush[0][0] - 0.1, 0.18), (hush[0][0], 0.02), (hush[0][1], 0.02), (hush[0][1] + 0.3, 0.14)]
    pts += [(hush[1][0] - 0.1, 0.16), (hush[1][0], 0.02), (hush[1][1], 0.02), (hush[1][1] + 0.3, 0.15), (end, 0.14)]
    s.ambience("sea", pts)

    # ---- the drone: under all but the contest, the trick and the cry of sadhu
    drone(0.0, sec["contest"] - 0.2)
    drone(hush[0][1] + 0.05, sec["trick"] - 0.2, g=0.16)
    drone(sec["blessing"], sec["sadhu"] - 0.2, g=0.15)

    # ---- the flight (0-13.5): the bansuri flies over a running drum and the manjira
    drum(b(0), sec["charge"] - 0.3, "B-b-B-bbB-b-B-bb", beat / 2, g=0.4)
    manjira(b(0), sec["charge"] - 0.3, "O-c-c-c-", beat / 2, g=0.26)
    flute([(0, 1), (2, 1), (4, 1), (5, 1), (7, 4)], b(0), o=1, g=0.38)
    flute([(7, 1), (8, 1), (9, 2), (8, 1), (7, 1), (5, 2)], b(18), o=1, g=0.32)

    # ---- the gods' question (13.5-24): the drone, and a low bansuri that asks and does not answer
    flute([(-1, 3), (0, 1), (1, 4)], sec["charge"] + beat, o=1, g=0.3, p=0.1)
    flute([(1, 2), (2, 2), (3, 2), (1, 4)], b(36), o=1, g=0.28, p=0.1)

    # ---- J bridge into Surasa: a deep drum stroke lands under the last of the open sea
    s.bridge(cues["surasa_cut"], "J", I.drum_low(f0=80, f1=38, dec=0.8, click=0.2), length=0.5, g=0.26, bus="music", label="low drum")

    # ---- Surasa rises (24-37): a slow heavy drum, the shankh as she breaks the surface
    drum(sec["surasa"] + beat, sec["word"] - 0.3, "B-------b---b---", beat / 2, g=0.46, low=0.85)
    shankh(cues["rise_up"], dur=3.0, g=0.44, k=0, o=-1)
    shankh(cues["maw_open"] - 4 * beat, dur=1.8, g=0.3, k=4, o=-1)

    # ---- the word (37-50.5): his folded hands and his promise, the bansuri gentle
    flute([(4, 2), (2, 1), (1, 1), (0, 2)], cues["fold"], o=1, g=0.32)
    flute([(2, 2), (4, 2), (5, 2), (4, 2), (2, 4)], b(84), o=1, g=0.26)

    # ---- the refusal (50.5-56.5): the drum alone under the drone
    drum(sec["refusal"], sec["contest"] - 0.3, "B---b---", beat / 2, g=0.44, low=0.8)

    # ---- L bridge into the contest: her drum rings on as the lamp steps back
    s.bridge(56.0, "L", I.drum_low(f0=90, f1=48, dec=1.0, click=0.25), length=0.9, g=0.2, bus="music", label="low drum")

    # ---- the contest (56.5-68.5): drum and manjira climbing, the shankh at each growth
    drum(sec["contest"], cues["mouth1"], "B---b-B-", beat / 2, g=0.46)
    drum(cues["mouth1"], hush[0][0] - 0.2, "B-bbB-b-B-bbB-bb", beat / 2, g=0.52)
    manjira(sec["contest"], cues["mouth1"], "c-c-", beat / 2, g=0.26)
    manjira(cues["mouth1"], hush[0][0] - 0.2, "O-c-O-c-", beat / 2, g=0.3)
    shankh(cues["grow1"], dur=1.8, g=0.36, k=0, o=0)
    shankh(cues["grow2"], dur=2.4, g=0.4, k=4, o=0)

    # ---- the hush, and he understands (68.5-75): the drone alone (above)

    # ---- the trick (75-84): quick and high, the manjira bright
    flute([(7, 0.5), (8, 0.5), (9, 0.5), (8, 0.5), (7, 0.5), (8, 0.5), (9, 1)], cues["shrink"], o=1, g=0.34)
    flute([(9, 0.5), (10, 0.5), (11, 0.5), (10, 0.5), (9, 1)], cues["dart"], o=1, g=0.36)
    flute([(9, 0.5), (8, 0.5), (7, 0.5), (5, 0.5), (4, 1), (7, 2)], cues["out"], o=1, g=0.34)
    manjira(sec["trick"], hush[1][0] - 0.2, "OcOc", beat / 2, g=0.26)

    # ---- L bridge into the blessing: the bansuri's last note hangs on across the cut
    s.bridge(85.0, "L", I.bansuri(deg(7, 1), 1.6), length=1.0, g=0.3, bus="music", label="bansuri")

    # ---- the blessing (85-102): her boon kept, her true form a swarmandal, the bansuri home to Sa
    flute([(4, 2), (5, 1), (4, 1), (2, 2), (0, 2)], cues["bow"], o=1, g=0.3)
    harp(cues["gold"], up=True, g=0.55)
    harp(cues["own_form"] + beat, up=False, g=0.4)
    harp(cues["bless"], up=True, g=0.42)
    flute([(2, 2), (4, 2), (5, 1), (4, 1), (2, 2), (0, 4)], cues["bless"] + 2 * beat, o=1, g=0.3)

    # ---- sadhu (102-111): the whole band, the shankh, the opening call brought home to Sa
    shankh(cues["sadhu"], dur=2.8, g=0.44, k=0, o=0)
    drum(sec["sadhu"], end - 0.8, "B-b-B-bbB-b-B-bb", beat / 2, g=0.46)
    manjira(sec["sadhu"], end - 0.8, "O-c-O-c-", beat / 2, g=0.28)
    flute([(0, 1), (2, 1), (4, 1), (5, 1), (7, 3), (5, 1), (4, 2), (2, 2), (0, 4)], cues["fly_on"] - beat, o=1, g=0.38)

    # ---- the editor's hushes, last, so nothing rings into them
    for a, z in hush:
        s.silence(a, z)
