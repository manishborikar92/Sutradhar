"""बाल हनुमान score: a South Indian percussion trio of water, reed and skin, all synthesized (no
samples, no AI audio).

The jaltarang (porcelain bowls of water struck with a stick) carries the child's tune, the
morsing (the jaw harp) gives his flight its springy bounce, and the kanjira (a small frame drum
with one pair of jingles) is the gods' hand: its slap is the thunderbolt. Raga Yaman (Sa Re Ga
Ma# Pa Dha Ni: 0 2 4 6 7 9 11) in G, misra chapu (7 beats, 3+2+2) at 105 bpm, so a bar is
exactly 4 s. When the wind god takes the breath out of the world the music stops with it; life
comes back as single drops of water, then the whole band. Every time comes from
05_timeline.yaml: foley from its events, rhythm on its grid (s.beat), and its hushes and bridges.
"""

from sutradhar.audio import instruments as I

YAMAN = [0, 2, 4, 6, 7, 9, 11]
CHAPU = (0, 3, 5)  # the strong beats of misra chapu: 3 + 2 + 2


def compose(s, cues):
    h, b, tl, end = s.hz, s.beat, s.timeline, s.duration
    sec = {x["id"]: x["t"] for x in tl["sections"]}
    beat = b(1) - b(0)
    bar = 7 * beat
    hush = tl["silences"]

    def deg(k, octave=0):
        return h(YAMAN[k % 7] + 12 * (octave + k // 7))

    def jal(notes, g=0.5, p=0.1, wobble=1.0):
        """notes: [(time, degree, octave, ring seconds), ...] on the water bowls"""
        for t, k, o, du in notes:
            s.music(I.jaltarang(deg(k, o), du, wobble), t, g, p, 0.35, label="jaltarang")

    def morsing(t0, t1, pattern, step, g=0.4, k=0, o=0):
        """B: a full boing, b: a light one, -: rest"""
        n, t = 0, t0
        while t < t1 - 1e-6:
            st = pattern[n % len(pattern)]
            if st != "-":
                s.music(
                    I.morsing(deg(k, o), 0.32 if st == "B" else 0.22, 0.8 if st == "B" else 0.35),
                    t,
                    g * (1.0 if st == "B" else 0.7),
                    -0.2,
                    0.15,
                    label="morsing",
                )
            n += 1
            t += step

    def kanjira(t0, t1, pattern, step, g=0.55):
        """o: open boom, s: slap, j: jingle shake, -: rest"""
        n, t = 0, t0
        stroke = {"o": "open", "s": "slap", "j": "jingle"}
        while t < t1 - 1e-6:
            st = pattern[n % len(pattern)]
            if st != "-":
                s.music(I.kanjira(stroke[st]), t, g * (1.1 if n % len(pattern) == 0 else 1.0), 0.15, 0.15, label="kanjira")
            n += 1
            t += step

    def bowls(t0, t1, ks=(0, 4), o=0, g=0.34, ring=2.6):
        """the bed the film never loses: low bowls struck on the strong beats of each bar"""
        bt = t0
        while bt < t1 - 0.3:
            for j, a in enumerate(CHAPU):
                t = bt + a * beat
                if t < t1 - 0.3:
                    jal([(t, ks[j % len(ks)], o, ring)], g=g * (1.0 if a == 0 else 0.8), p=-0.1, wobble=1.6)
            bt += bar

    # ---- foley: one sound per timeline event (the sound gate checks each one)
    s.foley(tl["events"])

    # ---- the wind in the paper: blowing all morning, gone when the wind god withdraws it,
    # back when the child wakes
    still, back = cues["still"], cues["wind_back"]
    s.ambience(
        "wind", [(0, 0.3), (2.571, 0.45), (12.0, 0.4), (16.0, 0.45), (18.0, 0.3), (25.6, 0.42), (still, 0.0), (back, 0.0), (back + 0.7, 0.5), (end, 0.32)]
    )

    # ---- the bed: low bowls on Sa and Pa, under everything but the hushes
    bowls(0.0, hush[0][0])
    bowls(hush[0][1] + 0.05, hush[1][0], ks=(0, 4, 2), o=-1, g=0.3, ring=3.0)
    bowls(hush[1][1], end - 1.2, ks=(0, 4), o=0, g=0.3)

    # ---- dawn (0-2.6): the child reaches; the bowls climb Sa Re Ga Ma#
    jal([(b(1), 0, 1, 1.4), (b(2), 1, 1, 1.4), (b(3), 2, 1, 1.4), (b(4), 3, 1, 1.8)], g=0.45)
    morsing(0.0, cues["leap"] - 0.1, "B--b-b-", beat, g=0.3)

    # ---- flight (2.6-12): his tune, quick and high, on the morsing's bounce and the kanjira's chapu
    fl = sec["flight"]
    morsing(fl, sec["indra"] - 0.1, "B-bb-b-b-B-b-b", beat / 2, g=0.36)
    kanjira(b(5), sec["indra"] - 0.1, "o--s-s-", beat, g=0.48)
    tune = [4, 5, 6, 7, 6, 5, 4, 2, 4, 5, 6, 7, 9, 7]
    for r, t0 in enumerate([b(6), b(13)]):
        jal([(t0 + n * beat / 2, k, 1, 1.0) for n, k in enumerate(tune)], g=0.42 + 0.04 * r, p=0.15)
    # nearing the sun: the tune reaches the high Sa and rings
    ns = cues["near_sun"]
    jal([(ns, 7, 1, 2.6), (ns + beat, 6, 1, 1.4), (ns + 2 * beat, 7, 1, 2.6), (ns + 3 * beat, 9, 1, 2.0), (ns + 5 * beat, 7, 1, 3.0)], g=0.5, p=0.2)

    # ---- indra (12-15.4): the god's hand: kanjira slaps, the morsing low and slow, a bowl
    # trembling on Ma# against Pa
    ia = sec["indra"]
    kanjira(ia, sec["strike"] - 0.05, "s--s-s-", beat, g=0.5)
    morsing(ia, sec["strike"] - 0.05, "B------", beat, g=0.42, k=0, o=-1)
    jal([(cues["raise"] + n * beat / 2, 3 if n % 2 == 0 else 4, 1, 0.7) for n in range(8)], g=0.36, wobble=2.0)

    # ---- strike (15.4): a kanjira roll that the hush cuts off; the crack of the bolt lands in
    # the silence after it, with one open boom; then a falling run of bowls as he falls
    kanjira(cues["throw"], hush[0][0] - 0.02, "j", beat / 4, g=0.5)
    s.music(I.kanjira("open"), cues["hit"], 0.75, 0.0, 0.4, label="kanjira")
    run = [(cues["hit"] + 0.15 + n * beat / 3, 7 - n, 1, 1.2) for n in range(8)]
    jal(run, g=0.5, p=-0.15)

    # ---- L bridge onto the mountain: one low bowl rings on as the sky folds shut
    s.bridge(cues["mountain_cut"], "L", I.jaltarang(deg(0, 0), 3.0, 2.0), length=1.2, g=0.5, bus="music", label="jaltarang")

    # ---- fallen (18-26.3): a slow low line on the bowls, wobbling like disturbed water
    fa = sec["fallen"]
    line = [(0, 2), (2, 2), (1, 1), (0, 3), (5, 2), (4, 2), (2, 1), (1, 3)]
    t = fa + 3 * beat
    for k, du in line:
        jal([(t, k, 0, 1.4 * du * beat + 0.8)], g=0.42, p=0.1, wobble=2.6)
        t += du * beat
    # the father's grief: the morsing's low moan, once, as he kneels
    s.music(I.morsing(deg(0, -1), 0.9, 0.1), cues["grieve"], 0.3, -0.2, 0.4, label="morsing")
    kanjira(cues["lift"], cues["still"] - 0.1, "o------", beat, g=0.35)

    # ---- the breath goes: one high bowl as the last thing heard, then the hush
    jal([(cues["still"], 7, 1, 1.6)], g=0.4, p=0.0)
    for a, z in hush:
        s.silence(a, z)

    # ---- J bridge into the revival: a single drop of water before the new sheet slides over
    s.bridge(cues["revive_cut"], "J", I.jaltarang(deg(0, 1), 2.2, 0.5), length=0.19, g=0.45, bus="music", label="jaltarang")

    # ---- revive (29.1-32.6): drops of life, one bowl at a time, closer together as he wakes
    rv = sec["revive"]
    drops = [(rv + 2 * beat, 4, 1), (rv + 4 * beat, 0, 1), (rv + 5 * beat, 2, 1), (rv + 6 * beat, 4, 1), (rv + 6.5 * beat, 5, 1)]
    jal([(t, k, o, 2.2) for t, k, o in drops], g=0.45, p=0.2, wobble=0.6)

    # ---- the wind back (32.6-35.4): the whole band again, the flight tune slower
    wb = sec["windback"]
    morsing(wb, sec["naming"] - 0.05, "B--b-b-", beat, g=0.34)
    kanjira(wb, sec["naming"] - 0.05, "j--s-s-", beat, g=0.42)
    jal([(wb + n * beat, k, 1, 1.4) for n, k in enumerate([4, 5, 6, 7, 6])], g=0.45, p=0.15)

    # ---- naming (35.4-44): the tune whole, unhurried, the kanjira's jingle on each bar
    na = sec["naming"]
    kanjira(na, end - 2.0, "j------", beat, g=0.4)
    morsing(na, end - 2.0, "b------", beat, g=0.26)
    name_line = [(4, 1), (6, 1), (7, 2), (6, 1), (4, 1), (2, 1), (4, 3), (5, 1), (4, 1), (2, 1), (1, 1), (0, 3)]
    t = cues["name"] + beat
    for k, du in name_line:
        jal([(t, k, 1, 1.0 + 0.6 * du)], g=0.46, p=0.1)
        t += du * beat
    jal([(cues["boon"] + 4 * beat, 7, 1, 3.2), (end - 2.3, 0, 1, 2.3)], g=0.48)
