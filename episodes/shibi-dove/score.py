"""राजा शिबि score: a bhopa's band from Rajasthan, all synthesized (no samples, no AI audio).

The ravanhatta (a bowed fiddle on a coconut shell) sings the king's line the way a bhopa sings
the phad; the dholak keeps kaharwa (8 beats); the ghungroo shake with the birds' wings and the
king's last steps; the manjira ring only for the gods. Raga Bhairav (Sa re Ga Ma Pa dha Ni:
0 1 4 5 7 8 11) in C at 96 bpm, so a bar is exactly 5 s. At the scale the band falls away to a
held fiddle note and single dholak strokes, and stops altogether while the pan will not rise.
Every time comes from 05_timeline.yaml: foley from its events, rhythm on its grid (s.beat), and
its hushes and bridges.
"""

from sutradhar.audio import instruments as I

BHAIRAV = [0, 1, 4, 5, 7, 8, 11]


def compose(s, cues):
    h, b, tl, end = s.hz, s.beat, s.timeline, s.duration
    sec = {x["id"]: x["t"] for x in tl["sections"]}
    beat = b(1) - b(0)
    bar = 8 * beat
    hush = tl["silences"]

    def deg(k, octave=0):
        return h(BHAIRAV[k % 7] + 12 * (octave + k // 7))

    def fiddle(phrase, t0, o=1, g=0.42, p=-0.1):
        """phrase: [(degree, beats), ...]; a degree of None rests. Each note glides up from the
        one below it, the way a bow slides onto the string."""
        t, prev = t0, None
        for k, du in phrase:
            if k is not None:
                f = deg(k, o)
                s.music(I.ravanhatta(f, du * beat * 0.98, glide_from=prev * 0.97 if prev else None), t, g, p, 0.4, label="ravanhatta")
                prev = f
            t += du * beat
        return t

    def dholak(t0, t1, pattern, step, g=0.5):
        """kaharwa strokes: D dha, G ge, n na, t ta, -: rest"""
        stroke = {"D": "dha", "G": "ge", "n": "na", "t": "ta"}
        n, t = 0, t0
        while t < t1 - 1e-6:
            st = pattern[n % len(pattern)]
            if st != "-":
                s.music(I.dholak(stroke[st]), t, g * (1.1 if n % len(pattern) == 0 else 1.0), 0.1, 0.15, label="dholak")
            n += 1
            t += step

    def bells(t0, t1, step, g=0.35, dur=0.25):
        t = t0
        while t < t1 - 1e-6:
            s.music(I.ghungroo(dur, 1.0), t, g, 0.2, 0.2, label="ghungroo")
            t += step

    def manjira(t0, t1, pattern, step, g=0.4):
        """O open ring, c closed chik, -: rest"""
        n, t = 0, t0
        while t < t1 - 1e-6:
            st = pattern[n % len(pattern)]
            if st != "-":
                s.music(I.manjira(st == "O"), t, g, 0.25, 0.3, label="manjira")
            n += 1
            t += step

    # kaharwa on the dholak: dha ge na ti | na ka dhi na, as strokes on the 8 beats
    KAHARWA = "DGnt-nDn"

    # ---- foley: one sound per timeline event (the sound gate checks each one)
    s.foley(tl["events"])

    # ---- the bhopa's lamp: a low oil flame under the whole night, gone in each hush
    pts = [(0, 0.14), (hush[0][0] - 0.1, 0.14), (hush[0][0], 0.0), (hush[0][1], 0.0), (hush[0][1] + 0.3, 0.14)]
    pts += [(hush[1][0] - 0.1, 0.14), (hush[1][0], 0.0), (hush[1][1], 0.0), (hush[1][1] + 0.3, 0.14), (end, 0.12)]
    s.ambience("fire", pts)

    # ---- the drone under it all: low Sa and Pa bowed long on a second fiddle, one bow a bar
    def drone(t0, t1, g=0.14):
        t = t0
        while t < t1 - 0.5:
            du = min(bar, t1 - t)
            for k, o, p in ((0, -1, -0.25), (4, -1, 0.25)):
                s.music(I.ravanhatta(deg(k, o), du * 0.96), t, g, p, 0.5, label="ravanhatta")
            t += bar

    drone(0.0, hush[0][0] - 0.3)
    drone(hush[0][1] + 0.05, hush[1][0] - 0.3)
    drone(hush[1][1] + 0.05, end - 0.6)

    # ---- the chase (0-4.4): the dholak doubled, the ghungroo shaking with the wings, the
    # fiddle running down Bhairav as the pigeon drops into the king's lap
    dholak(0.0, sec["court"], "DnDnGntn", beat / 2, g=0.48)
    bells(0.0, cues["lap"], beat / 2, g=0.32, dur=0.2)
    fiddle([(7, 0.5), (6, 0.5), (5, 0.5), (4, 0.5), (3, 1), (2, 1)], b(0.5), o=1, g=0.4)
    fiddle([(1, 1), (0, 3)], cues["lap"], o=1, g=0.42)

    # ---- the court (4.4-7.5) and the demand (7.5-12.5): kaharwa, the king's line on the fiddle
    dholak(sec["court"], sec["refuse"], KAHARWA, beat, g=0.46)
    fiddle([(0, 1), (2, 1), (3, 2), (4, 1), (3, 1), (2, 2)], b(8), o=1, g=0.38)
    # the hawk's demand: low, rasping, on komal re against Sa
    fiddle([(1, 2), (0, 1), (1, 1), (0, 4)], cues["demand"] + beat, o=0, g=0.4, p=0.2)

    # ---- the refusal (12.5-15.75): the fiddle alone on the high Sa, steady; no drum
    fiddle([(4, 1), (5, 1), (6, 1), (7, 3)], cues["refuse"], o=1, g=0.45)
    for a, z in hush:
        s.silence(a, z)

    # ---- the price (16.2-20.6): the dholak back, heavy on ge; the fiddle low on komal dha
    dholak(hush[0][1], sec["scale"] - 0.05, "G---n-G-", beat, g=0.5)
    fiddle([(5, 2), (4, 1), (5, 1), (4, 2), (1, 2)], cues["price"] + beat, o=0, g=0.4, p=0.15)

    # ---- L bridge onto the scale: the fiddle's last long Sa rings on as the cloth slides
    s.bridge(cues["scale_cut"], "L", I.ravanhatta(deg(0, 1), 1.6), length=1.0, g=0.42, bus="music", label="ravanhatta")

    # ---- the scale (20.6-25.6): one dholak stroke a bar, a slow fiddle line
    dholak(sec["scale"] + bar / 4, sec["heavier"], "D-------", beat, g=0.42)
    fiddle([(2, 2), (1, 2), (0, 4), (1, 2), (2, 2)], cues["first"] - beat, o=1, g=0.36)

    # ---- heavier (25.6-27.95): the fiddle holds komal re, unresolved; then the hush
    fiddle([(1, 3), (0, 0.6)], cues["heavier"] + beat / 2, o=1, g=0.4)

    # ---- the climb (28.65-32.5): his steps in the ghungroo; the line rises to the high Sa
    bells(cues["climb"], cues["in_pan"] + 0.01, beat / 2, g=0.36, dur=0.3)
    fiddle([(4, 1), (5, 1), (6, 1), (7, 4)], cues["climb"], o=1, g=0.46)
    dholak(cues["level"], sec["gods"] - 0.05, "D---", beat, g=0.42)

    # ---- J bridge into the gods: the manjira's open ring before the new panel unrolls
    s.bridge(cues["reveal_cut"], "J", I.manjira(True), length=0.31, g=0.5, bus="music", label="manjira")

    # ---- the gods (32.5-37.5): the whole band, fast kaharwa, manjira on every beat
    go = sec["gods"]
    dholak(cues["flash"], sec["blessing"], "DnDnGntn", beat / 2, g=0.46)
    manjira(cues["flash"], sec["blessing"], "Oc", beat / 2, g=0.36)
    bells(cues["flash"], sec["blessing"], beat, g=0.3, dur=0.25)
    fiddle([(7, 1), (6, 0.5), (7, 0.5), (8, 1), (7, 1), (6, 1), (4, 1), (5, 2)], go + 2 * beat, o=1, g=0.42)

    # ---- the blessing (37.5-41.25): the king's line again, now resolved on Sa; manjira open
    dholak(sec["blessing"], sec["fame"], KAHARWA, beat, g=0.42)
    manjira(sec["blessing"], sec["fame"], "O-------", beat, g=0.36)
    fiddle([(0, 1), (2, 1), (3, 1), (4, 1), (5, 1), (4, 1), (2, 1), (0, 1)], sec["blessing"] + beat / 2, o=1, g=0.42)

    # ---- fame (41.25-45): the band whole, then one long high Sa to end
    dholak(sec["fame"], end - 1.6, KAHARWA, beat, g=0.44)
    manjira(sec["fame"], end - 1.6, "O---O---", beat, g=0.36)
    bells(sec["fame"], end - 1.6, beat, g=0.28)
    fiddle([(4, 1), (5, 1), (6, 1), (7, 2)], sec["fame"], o=1, g=0.44)
    fiddle([(7, 3)], end - 1.9, o=1, g=0.4)
