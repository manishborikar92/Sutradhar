"""हनुमान की छलांग score: a bansuri over a tanpura drone, a big low drum and manjira for the
flight, and the shankh for the leap and the fight; all synthesized (no samples, no AI audio).

Raag Bilawal (Sa Re Ga Ma Pa Dha Ni: 0 2 4 5 7 9 11), the plain bright scale of morning, in D
at 120 bpm in teental, so a cycle of sixteen beats is exactly 8 s. The bansuri calls on the
mountain; the shankh blows as he leaps and the drum and manjira drive the flight; for Surasa the
band falls back to the drone and a slow drum under her hiss; the bansuri plays the trick quick
and high; for Simhika only the drum and the drone; the shankh again when he tears free; and at
Lanka the bansuri and the drone come home to Sa. Under it all, the sea. Every time comes from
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

    def flute(phrase, t0, o=1, g=0.4, p=-0.1):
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
                stroke = I.drum_low(f0=(110 if big else 150) * low, f1=52 * low, dec=0.5 if big else 0.3, click=0.65 if big else 0.5)
                s.music(stroke, t, 0.62 * g * (1.0 if big else 0.7), 0.0, 0.15, label="low drum")
            n += 1
            t += step

    def manjira(t0, t1, pattern, step, g=0.35):
        """O open ring, c closed chik, -: rest"""
        n, t = 0, t0
        while t < t1 - 1e-6:
            st = pattern[n % len(pattern)]
            if st != "-":
                s.music(I.manjira(st == "O"), t, g, 0.25, 0.3, label="manjira")
            n += 1
            t += step

    def drone(t0, t1, g=0.16):
        """the tanpura: Pa, Sa, Sa, low Sa, plucked round and round, one round a bar of four"""
        t, i = t0, 0
        strings = [(4, -1), (0, 0), (0, 0), (0, -1)]
        while t < t1 - 0.6:
            k, o = strings[i % 4]
            s.music(I.tanpura_pluck(deg(k, o), dur=min(3.6, t1 - t + 0.4)), t, g, (-0.3, 0.1, 0.25, -0.1)[i % 4], 0.5, label="tanpura")
            t += beat
            i += 1

    def shankh(t, dur=2.6, g=0.42, k=0, o=0):
        s.music(I.conch(dur, deg(k, o)), t, g, 0.0, 0.5, label="shankh")

    # ---- foley: one sound per timeline event (the sound gate checks each one)
    s.foley(tl["events"])

    # ---- the sea under the whole film, breathing out only in each hush
    pts = [(0, 0.16), (hush[0][0] - 0.1, 0.16), (hush[0][0], 0.02), (hush[0][1], 0.02), (hush[0][1] + 0.3, 0.2)]
    pts += [(sec["simhika"], 0.18), (hush[1][0] - 0.1, 0.18), (hush[1][0], 0.02), (hush[1][1], 0.02), (hush[1][1] + 0.3, 0.18), (end, 0.14)]
    s.ambience("sea", pts)

    # ---- the drone: under everything but the flight, the fight and the hushes
    drone(0.0, hush[0][0] - 0.3)
    drone(sec["mainaka"], sec["trick"] - 0.2, g=0.15)
    drone(sec["blessing"], hush[1][0] - 0.3, g=0.15)
    drone(hush[1][1] + 0.05, sec["fight"] - 0.2, g=0.13)
    drone(sec["lanka"], end - 0.6, g=0.16)

    # ---- the peak (0-7): the bansuri calls up the scale as he grows; the drum enters with the title
    flute([(0, 2), (1, 1), (2, 1), (4, 2), (5, 1), (4, 1), (7, 4)], b(1), o=1, g=0.4)
    drum(sec["title"], sec["press"], "B-------b-------", beat / 2, g=0.42)
    flute([(7, 1), (6, 1), (4, 2), (5, 2)], sec["title"] + 4 * beat, o=1, g=0.36)

    # ---- the press (7-9.8): the mountain under his feet; heavy strokes, the manjira choked
    drum(sec["press"], hush[0][0], "B---b-B-", beat / 2, g=0.5)
    manjira(sec["press"], hush[0][0], "c-c-", beat / 2, g=0.3)
    for a, z in hush:
        s.silence(a, z)

    # ---- the leap (10.5-12.5): the shankh, and the flight takes off
    shankh(cues["leap"], dur=2.6, g=0.42)
    drum(cues["leap"], sec["mainaka"], "B-b-B-bbB-b-B-bb", beat / 2, g=0.5)
    manjira(cues["leap"], sec["mainaka"], "O-c-c-c-", beat / 2, g=0.32)

    # ---- L bridge onto the sea: the shankh's long note rings on across the panel border
    s.bridge(cues["mainaka_cut"], "L", I.conch(1.8, deg(4, 0)), length=1.1, g=0.36, bus="music", label="shankh")
    flute([(4, 1), (5, 1), (7, 2), (8, 1), (7, 1), (5, 2)], sec["flight"] + beat, o=1, g=0.38)

    # ---- Mainaka (15.5-23): the drum gives way; the bansuri warm and slow, an open manjira ring
    manjira(sec["mainaka"], sec["surasa"] - 0.6, "O-------", beat, g=0.3)
    flute([(2, 2), (4, 2), (5, 1), (4, 1), (2, 2), (1, 2), (2, 4)], cues["rise"] + beat, o=1, g=0.36)
    flute([(4, 1), (5, 1), (7, 2), (5, 1), (4, 1), (7, 2)], cues["hurry"], o=1, g=0.38)

    # ---- J bridge into Surasa: her hiss starts under the last of the Mainaka panel (the
    # foley at 24.5 is the hiss itself; the bridge carries a low drum stroke in early)
    s.bridge(cues["surasa_cut"], "J", I.drum_low(f0=80, f1=38, dec=0.8, click=0.2), length=0.5, g=0.4, bus="music", label="low drum")

    # ---- Surasa (23-30): the drone, a slow heavy drum, the bansuri low on Ni and Re
    drum(sec["surasa"], sec["trick"], "B-------b---b---", beat / 2, g=0.46, low=0.85)
    flute([(-1, 3), (0, 1), (1, 4)], cues["maw"] + beat, o=1, g=0.32, p=0.1)
    flute([(1, 2), (2, 2), (3, 4)], cues["grow2"] + beat, o=1, g=0.34, p=0.1)

    # ---- the trick (30-34): quick and high, the manjira bright
    flute([(7, 0.5), (8, 0.5), (9, 0.5), (8, 0.5), (7, 0.5), (8, 0.5), (9, 1)], cues["thumb"], o=1, g=0.36)
    flute([(9, 0.5), (8, 0.5), (7, 0.5), (5, 0.5), (4, 1), (7, 2)], cues["out"], o=1, g=0.36)
    manjira(sec["trick"], sec["blessing"], "OcOc", beat / 2, g=0.3)

    # ---- the blessing (34-38): the bansuri resolves gently to Sa
    flute([(4, 2), (2, 1), (1, 1), (0, 4)], cues["bless"], o=1, g=0.36)

    # ---- L bridge into the dark sea: the last tanpura string hangs on across the border
    s.bridge(cues["simhika_cut"], "L", I.tanpura_pluck(deg(0, -1), dur=2.4), length=1.2, g=0.3, bus="music", label="tanpura")

    # ---- Simhika (38-42.5): the drum alone, low and slow; then the hush as she seizes him
    drum(sec["simhika"] + beat, hush[1][0], "B---b---", beat / 2, g=0.46, low=0.8)
    drum(hush[1][1] + 0.05, sec["fight"], "B-b-B-b-", beat / 2, g=0.48, low=0.8)

    # ---- the fight (42.5-47.5): the shankh as he tears free, the drum and manjira at full
    shankh(cues["burst"], dur=2.8, g=0.46, k=4, o=0)
    drum(sec["fight"], sec["lanka"] - 0.3, "B-bbB-b-B-bbB-bb", beat / 2, g=0.5)
    manjira(cues["burst"], sec["lanka"] - 0.3, "O-c-O-c-", beat / 2, g=0.32)
    flute([(7, 1), (8, 1), (9, 2), (8, 1), (7, 1), (5, 2)], cues["burst"] + 2 * beat, o=1, g=0.36)

    # ---- Lanka (47.5-54): the bansuri's opening call answered and brought home to Sa
    manjira(sec["lanka"], end - 1.5, "O-------", beat, g=0.28)
    flute([(0, 2), (2, 1), (4, 1), (5, 2), (4, 2), (7, 4)], cues["lamba"], o=1, g=0.38)
    flute([(5, 1), (4, 1), (2, 2), (0, 4)], end - 4.2, o=1, g=0.36)
