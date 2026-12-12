"""नचिकेता score: a puppet-theatre band, all synthesized (no samples, no AI audio).

bansuri for the boy, nadaswaram for Yama, santoor and tabla for the riches, damru for their
crowding in, temple bells for the three nights, shruti box drone, and the puppeteer's plank
stamps and leather clacks as foley.

Sa = D. The sacrifice and the leaving sit in Shivaranjani (Sa Ri ga Pa Dha: 0 2 3 7 9), a
sorrowful pentatonic; Death's house in a dark colour (0 1 4 6 7 8 11); the boons, the
refusal and the last call to rise in Mohanam (0 2 4 7 9). Every time comes from
05_timeline.yaml: foley from its events, rhythm on its 80 bpm grid (s.beat), and the hushes
and sound bridges the editor listed.
"""

from sutradhar.audio import instruments as I

SAD = [0, 2, 3, 7, 9]
DARK = [0, 1, 4, 6, 7, 8, 11]
MOHANAM = [0, 2, 4, 7, 9]


def compose(s, cues):
    h, b = s.hz, s.beat
    tl = s.timeline
    sec = {x["id"]: x["t"] for x in tl["sections"]}
    end = s.duration

    def deg(scale, k, octave=1):
        n = len(scale)
        return h(scale[k % n] + 12 * (octave + k // n))

    # ---- foley: one sound per timeline event (the sound gate checks each one)
    s.foley(tl["events"])

    # ---- drone: Sa-Pa-Sa, away for the hushes
    s.shruti(0.0, tl["silences"][0][0] + 0.2, (0, 7, 12), g=0.55)
    s.shruti(sec["leaving"] - 0.2, tl["silences"][1][0] + 0.2, (0, 7, 12), g=0.5)
    s.shruti(sec["refusal"] - 0.1, end, (0, 7, 12), g=0.55)

    # ---- sacrifice (0-6.75): a low bansuri in Shivaranjani over the limping cows
    s.melody(
        [
            (0.4, 1.9, deg(SAD, 0, 0), deg(SAD, -1, 0)),
            (2.4, 0.9, deg(SAD, 2, 0), None),
            (3.3, 1.6, deg(SAD, 1, 0), deg(SAD, 2, 0)),
            (5.0, 1.6, deg(SAD, 0, 0), None),
        ],
        instrument="bansuri",
        g=0.6,
        p=-0.1,
    )
    s.bell(cues["title_in"], 24, 0.22, 0.0, dur=4)

    # ---- question (6.75-12): the boy's bansuri climbs a step with each ask; tabla walks
    q = sec["question"]
    s.theka(q, sec["anger"] - 0.05, step=b(1) - b(0), pattern=("ge", "na", "tin", "na", "ge", "na", "tin", "na"), g=0.7)
    asks = [e["t"] for e in tl["events"] if e["type"] == "clack" and e.get("who") == "nachiketa"]
    for k, a in enumerate(asks):
        s.melody([(a + 0.05, 0.55, deg(SAD, 2 + k), deg(SAD, 1 + k)), (a + 0.4, 0.3, deg(SAD, 3 + k), None)], instrument="bansuri", g=0.55 + 0.05 * k)

    # ---- anger (12-15.75): one low mridangam blow under the stamp, the drone alone, then the hush
    s.music(I.mridangam("gumki", h(-12)), cues["father_turn"], 0.9, send=0.5)
    s.whoosh(cues["father_turn"] - 0.6, 0.6, 0.3, 300, 2200, 0.9)
    for a, z in tl["silences"]:
        s.silence(a, z)

    # ---- leaving (15.75-18): the boy's phrase again, slow, falling
    lv = sec["leaving"]
    s.melody([(lv + 0.1, 0.9, deg(SAD, 2), None), (lv + 1.0, 0.7, deg(SAD, 1), None), (lv + 1.7, 0.8, deg(SAD, 0), deg(SAD, 1))], instrument="bansuri", g=0.55)

    # ---- J cut into the nights: the first night bell rings under his last steps
    s.bridge(18.0, "J", I.bell(h(12), 3.0, 0.8), length=0.75, g=0.4, bus="music", label="bell")

    # ---- nights (18-23.25): one bell a night on the lamp, a low dark shruti, nothing else
    s.shruti(sec["nights"], sec["yama"] + 0.4, (0, 7), g=0.5)
    lamps = [e["t"] for e in tl["events"] if e["type"] == "lamp"]
    for k, a in enumerate(lamps):
        s.bell(a, 19 - k, 0.3 - 0.04 * k, 0.15 * (k - 1), dur=3.5)

    # ---- yama (23.25-27.75): his nadaswaram enters on the press; low mridangam on the beat
    y = sec["yama"]
    s.shruti(y, sec["question3"] + 0.3, (0, 7, 12), g=0.55)
    s.nadaswaram(
        [(y + 0.05, 1.5, deg(DARK, 4, 0), deg(DARK, 3, 0)), (y + 1.6, 0.6, deg(DARK, 5, 0), None), (y + 2.25, 1.6, deg(DARK, 4, 0), deg(DARK, 5, 0))], g=0.5
    )
    s.mridangam_pattern(y, sec["boons"], ["thom", "-", "-", "-", "gumki", "-", "-", "-"], step=(b(1) - b(0)) / 2, g=0.85, f=h(-12))
    s.nadaswaram([(26.25, 1.4, deg(MOHANAM, 2, 0), deg(DARK, 3, 0))], g=0.45)  # the bow turns his colour toward kindness

    # ---- boons (27.75-32.25): nadaswaram offers, bansuri answers; talam; the fire is lit
    bo = sec["boons"]
    s.nadaswaram([(bo + 0.1, 0.7, deg(MOHANAM, 3, 0), None), (bo + 0.8, 1.2, deg(MOHANAM, 4, 0), deg(MOHANAM, 3, 0))], g=0.45)
    s.melody([(29.3, 0.5, deg(MOHANAM, 2), None), (29.75, 0.9, deg(MOHANAM, 3), deg(MOHANAM, 2))], instrument="bansuri", g=0.5)
    s.talam([b(37), b(38), b(39), b(40), b(41), b(42)], g=0.35, damp_every=0)
    s.sparkle(cues["fire_lit"], 0.3, 12, 1.2)
    s.melody([(30.6, 1.2, deg(MOHANAM, 4), None)], instrument="bansuri", g=0.5)

    # ---- L cut into the third question: the fire's bansuri note rings on over his face
    s.bridge(32.25, "L", I.bansuri(deg(MOHANAM, 4), 1.6), length=1.2, g=0.45, bus="music", label="bansuri")

    # ---- question3 (32.25-36.75): drone, one long asking line, nothing else
    q3 = sec["question3"]
    ask3 = [(q3 + 0.9, 1.4, deg(SAD, 2), deg(SAD, 1)), (q3 + 2.4, 0.7, deg(SAD, 3), None), (q3 + 3.1, 1.3, deg(SAD, 4), deg(SAD, 3))]
    s.melody(ask3, instrument="bansuri", g=0.55)

    # ---- temptation (36.75-45.75): santoor glitter, fast tabla, the damru as the riches crowd in
    tp = sec["temptation"]
    s.nadaswaram([(tp + 0.05, 1.0, deg(DARK, 5, 0), deg(DARK, 4, 0)), (tp + 1.1, 0.4, deg(DARK, 4, 0), None)], g=0.5)  # "ask anything else"
    s.arpeggio(b(51), sec["refusal"] - 0.75, [deg(MOHANAM, k) for k in (0, 2, 3, 4, 3, 2)], step=(b(1) - b(0)) / 2, g=0.4)
    s.theka(b(51), tl["silences"][1][0], step=(b(1) - b(0)) / 4, pattern=("ge", "na", "tin", "na", "na", "ge", "tin", "na"), g=0.8)
    s.music(I.damru_roll(2.6), 42.0, 0.35, send=0.3, label="damru")
    s.nadaswaram([(41.2, 0.5, deg(MOHANAM, 4, 0), None), (41.7, 0.5, deg(MOHANAM, 5, 0), None), (42.2, 1.6, deg(MOHANAM, 7, 0), deg(MOHANAM, 6, 0))], g=0.45)
    s.sparkle(38.2, 0.25, 10, 1.0)

    # ---- refusal (45.75-50.25): the stamp, the hush (timeline), then the boy's line, sure now
    rf = sec["refusal"]
    sure = [(rf + 0.3, 1.0, deg(MOHANAM, 0), None), (rf + 1.3, 0.6, deg(MOHANAM, 2), None), (rf + 1.9, 1.4, deg(MOHANAM, 3), deg(MOHANAM, 2))]
    s.melody(sure, instrument="bansuri", g=0.6)
    s.nadaswaram([(47.6, 1.2, deg(MOHANAM, 4, 0), deg(MOHANAM, 2, 0))], g=0.4)  # Yama laughs, pleased
    s.melody([(49.0, 1.2, deg(MOHANAM, 4), None)], instrument="bansuri", g=0.55)

    # ---- arise (50.25-54): veena and bansuri in Mohanam, bells, the fire rising
    ar = sec["arise"]
    s.veena([(ar + 0.1, deg(MOHANAM, 0), 0.0), (ar + 0.85, deg(MOHANAM, 2), 0.0), (ar + 1.6, deg(MOHANAM, 4), 0.6), (ar + 2.6, deg(MOHANAM, 5), 0.0)], g=0.5)
    s.melody([(ar + 1.2, 2.6, deg(MOHANAM, 5), deg(MOHANAM, 4))], instrument="bansuri", g=0.45)
    s.bell(ar, 24, 0.25, -0.2, dur=4)
    s.bell(ar + 1.5, 31, 0.18, 0.2, dur=3.5)
    s.sparkle(ar + 0.3, 0.3, 14, 1.6)
