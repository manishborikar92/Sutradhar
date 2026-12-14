"""नचिकेता score: a veena over a shruti box drone, the mridangam and talam for the questions, the
road and the temptation, and a temple bell for Death's word, each night and the morning; all
synthesized (no samples, no AI audio).

Raag Bhairav (Sa re Ga Ma Pa dha Ni: 0 1 4 5 7 8 11), the grave dawn raga, in D at 80 bpm in
misra chapu (7 beats, 3+2+2). The sacrifice is a calm veena over the drone and the crackle of the
fire; the cows go off to a slow veena; the boy's questions bring the mridangam in, louder each
time; one bell when the father says Death; the road walks on mridangam and talam; the nights are
the drone alone with a bell for each; the boons are the veena; the temptation climbs on the full
band; a hush when Death understands; and morning is the veena coming home to Sa with bells.
The voices sit on top: the master ducks all of this under each line. Every time comes from
05_timeline.yaml: foley from its events, rhythm on its grid (s.beat), its hushes and bridges.
"""

from sutradhar.audio import instruments as I

BHAIRAV = [0, 1, 4, 5, 7, 8, 11]
CHAPU = ["thom", "-", "ta", "nam", "-", "dhin", "-"]  # 3+2+2


def compose(s, cues):
    h, b, tl, end = s.hz, s.beat, s.timeline, s.duration
    sec = {x["id"]: x["t"] for x in tl["sections"]}
    beat = b(1) - b(0)
    pauses = tl["pauses"]

    def deg(k, octave=0):
        return h(BHAIRAV[k % 7] + 12 * (octave + k // 7))

    def veena(phrase, t0, o=1, g=0.5, p=-0.15):
        """phrase: [(degree, beats, gamaka), ...]; a degree of None rests."""
        t, notes = t0, []
        for k, du, gam in phrase:
            if k is not None:
                notes.append((t, deg(k, o), gam))
            t += du * beat
        s.veena(notes, g=g, p=p)
        return t

    def drums(t0, t1, g=0.7, pattern=CHAPU, step=None):
        s.mridangam_pattern(t0, t1, pattern, step=step or beat, g=g)

    def talam(t0, t1, every=1.0, g=0.32):
        times, t = [], t0
        while t < t1 - 1e-6:
            times.append(t)
            t += every * beat
        s.talam(times, g=g)

    def bell(t, k=0, o=2, g=0.32, dur=5.0):
        s.bell(t, semi=BHAIRAV[k % 7] + 12 * o, g=g, dur=dur)

    # ---- foley: one sound per timeline event (the sound gate checks each one)
    s.levels.update(music=-2.0, ambience=-7.0, sfx=-6.5, reverb=-10.0)
    s.foley(tl["events"])

    # ---- the places: the sacrifice fire, the wind on the road, the night insects at the door
    road = cues["road_cut"]
    s.ambience(
        "hearth",
        [(0, 0.115), (sec["cows"] - beat, 0.11), (sec["cows"] + beat, 0.065), (sec["question"], 0.1), (sec["curse"], 0.14), (road - 1, 0.11), (road + 1, 0)],
    )
    s.ambience("breeze", [(0, 0), (road - 1, 0), (road + 1, 0.098), (sec["night"], 0.075), (sec["boons"], 0.052), (cues["morning"], 0.067), (end, 0.054)])
    s.ambience(
        "crickets",
        [(0, 0), (sec["night"] - 1, 0), (sec["night"] + 1, 0.105), (sec["boons"], 0.07), (cues["morning"] - beat, 0.055), (cues["morning"] + beat, 0)],
    )

    # A child's rising question returns as a settled cadence at the end.
    def answer(start, notes, g):
        prev = None
        for k, beats in notes:
            freq = deg(k, 1)
            s.music(I.bansuri(freq, beats * beat, glide_from=prev), start, g, -0.16, 0.32, label="bansuri")
            start += beats * beat
            prev = freq

    answer(b(10), [(0, 1), (1, 1), (4, 2)], 0.19)
    answer(cues["ask2"] - 2 * beat, [(0, 1), (1, 1)], 0.16)
    answer(cues["ask3"] + beat, [(1, 1), (4, 1)], 0.19)
    answer(cues["ask_third"] + 2 * beat, [(0, 1), (1, 1), (4, 3)], 0.13)
    answer(cues["palm2"] + 2 * beat, [(4, 1), (2, 1), (1, 2)], 0.15)
    answer(cues["morning"] + 4 * beat, [(4, 2), (2, 1), (1, 1), (0, 4)], 0.18)

    # ---- the drone: the shruti box under nearly everything, out for the curse and the road
    s.shruti(0.0, sec["curse"] + 0.4, (0, 7, 12), g=0.39)
    s.shruti(road - beat, end, (0, 7, 12), g=0.36)

    # ---- the sacrifice (0-18): a calm veena, talam on the first of each cycle
    veena([(0, 2, 0), (1, 1, 0.5), (2, 2, 0), (3, 1, 0), (4, 3, 0.5)], b(1), g=0.46)
    veena([(4, 2, 0), (5, 1, 0.5), (4, 2, 0), (2, 1, 0), (1, 1, 0.5), (0, 4, 0)], b(14), g=0.42)
    talam(b(0), sec["cows"] - 0.3, every=7, g=0.26)

    # ---- the cows (18-33): a slow veena that falls
    veena([(4, 3, 0.5), (3, 2, 0), (2, 2, 0), (1, 4, 0.5)], sec["cows"] + beat, g=0.4)
    veena([(2, 3, 0), (1, 2, 0.5), (0, 2, 0), (-1, 4, 0.5)], b(35), g=0.38)

    # ---- the questions (33-42): the mridangam comes in, a little louder with each asking
    drums(sec["question"], cues["ask2"], g=0.45)
    drums(cues["ask2"], cues["ask3"], g=0.6)
    drums(cues["ask3"], sec["curse"] - 0.05, g=0.75, pattern=["thom", "ta", "ta", "nam", "ta", "dhin", "ta"])

    # ---- the curse (42-46.5): one deep bell, the mridangam's last strokes
    bell(cues["shout"], k=0, o=0, g=0.32, dur=7.0)
    s.mridangam_pattern(sec["curse"] + beat, pauses[0]["start"] - 0.2, ["thom", "-", "-", "gumki", "-", "-", "-"], step=beat, g=0.6)

    # ---- the road (46.5-57.75): walking on mridangam and talam, a veena line over it
    drums(cues["walk"] + beat, sec["night"] - 0.4, g=0.55, pattern=["thom", "ta", "-", "nam", "-", "dhin", "-"])
    talam(cues["walk"] + beat, sec["night"] - 0.4, every=2, g=0.24)
    veena([(0, 2, 0), (2, 2, 0.5), (4, 3, 0), (5, 2, 0), (4, 2, 0.5), (2, 3, 0)], cues["walk"] + beat, g=0.4)

    # ---- J bridge into the door: the first night's bell rings under the end of the road
    s.bridge(cues["door_cut"], "J", I.bell(deg(4, 1), 4.0), length=0.6, g=0.18, bus="music", label="night bell")

    # ---- the nights (57.75-69.75): the drone, a bell for each night
    for n, c in enumerate(("night1", "night2", "night3")):
        bell(cues[c], k=(0, 4, 0)[n], o=1, g=(0.2, 0.17, 0.15)[n], dur=4.5)

    # ---- L bridge into the boons: a low bell struck with the wooden contact rings on as the camera comes level
    s.bridge(cues["boon_cut"], "L", I.bell(deg(0), 4.0), length=cues["yama_stop"] + 4 - cues["boon_cut"], g=0.22, bus="music", label="arrival resonance")

    # ---- the boons (69.75-96.75): the veena, gentle, rising to the third question
    veena([(4, 2, 0), (5, 1, 0.5), (6, 1, 0), (7, 4, 0.5)], cues["rise"], g=0.38)
    veena([(7, 2, 0), (6, 1, 0), (5, 1, 0.5), (4, 2, 0), (2, 2, 0), (4, 4, 0)], b(103), g=0.34)
    veena([(4, 2, 0.5), (5, 2, 0), (6, 2, 0.5), (7, 3, 0)], cues["ask_third"], g=0.36)
    veena([(1, 3, 0.5), (0, 4, 0)], cues["refuse"] + 2 * beat, o=0, g=0.36)

    # ---- J bridge into the temptation: the mridangam starts under the refusal
    s.bridge(cues["offer_cut"], "J", I.mridangam("thom", h(12)), length=0.32, g=0.25, bus="music", label="temptation drum")

    # ---- the temptation (96.75-122): the full band climbing, a bell on each gift
    drums(sec["temptation"], cues["palm"] - 0.2, g=0.55)
    drums(cues["palm"], cues["palm2"] - beat, g=0.42, pattern=["thom", "ta", "ta", "nam", "ta", "dhin", "ta"])
    talam(sec["temptation"], cues["palm"] - beat, every=1, g=0.145)
    # The aligned word cues now carry the offers. Leave the quieter reply clear.
    bell(cues["lean_in"], k=4, o=1, g=0.16, dur=3.25)
    bell(cues["realization_cut"] - 2 * beat, k=0, o=1, g=0.13, dur=5)
    veena([(4, 1, 0), (5, 1, 0), (7, 2, 0.5), (8, 1, 0), (7, 1, 0), (5, 2, 0.5)], cues["lean_in"], g=0.36)
    veena([(7, 1, 0), (8, 1, 0.5), (9, 2, 0), (8, 1, 0), (7, 3, 0.5)], cues["music"], g=0.34)
    veena([(7, 2, 0.5), (6, 2, 0), (4, 3, 0)], cues["palm"] + beat, g=0.36)

    # ---- the hush, and Death understands (122-129.75): the drone alone (above)

    # ---- morning and the teacher (129.75-end): the veena home to Sa, bells as Death sits
    veena([(0, 2, 0), (2, 2, 0.5), (4, 2, 0), (5, 1, 0), (4, 1, 0), (2, 4, 0.5)], sec["teacher"], g=0.4)
    bell(cues["yama_sit"], k=0, o=1, g=0.3, dur=5.0)
    bell(cues["morning"], k=4, o=1, g=0.26, dur=5.0)
    veena([(4, 2, 0), (5, 1, 0.5), (4, 1, 0), (2, 2, 0), (1, 1, 0.5), (0, 6, 0)], cues["morning"] + beat, g=0.4)
    bell(end - 6.0, k=0, o=2, g=0.2, dur=5.0)
