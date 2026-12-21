"""केतकी का झूठ score, after the reference films' sound: a low tanpura drone that carries the whole
film, a chord pad that changes colour with each place, and one through-composed bansuri line whose
mood follows each section and carries its last note into the next, so the melody never restarts at
a cut. The battle and the wrath are carried by the mridangam and a low drum, the lie by a sly sitar,
the sanctum by the shruti box and the temple bell, and the opening of the column by the shankh, a
damru roll and a swarmandal sweep. The music never stops; it only dips for the breaths the timeline
asks for. Every transition the director chose in the picture has its sound. All synthesized (no
samples, no AI audio).

Raag Bhairav (Sa re Ga ma Pa dha Ni: 0 1 4 5 7 8 11) on C#, the dawn raag of Shiva: grave, devout
and lit from within. Every time comes from 03_timeline.yaml.
"""

from sutradhar.audio import instruments as I

RAAG = [0, 1, 4, 5, 7, 8, 11]  # Sa re Ga ma Pa dha Ni
N = len(RAAG)


def compose(s, cues):
    h, tl, end = s.hz, s.timeline, s.duration
    secs = tl["sections"]
    sec = {x["id"]: x["t"] for x in secs}
    nxt = {x["id"]: (secs[i + 1]["t"] if i + 1 < len(secs) else end) for i, x in enumerate(secs)}
    beat = s.beat(1) - s.beat(0)

    def deg(k, octave=1):
        return h(RAAG[k % N] + 12 * (octave + k // N))

    def phrase(instrument, notes, t0, o=1, g=0.35, p=0.0):
        """notes: [(degree or None, beats), ...]. Returns the end time."""
        t, prev = t0, None
        for k, du in notes:
            if k is not None:
                f = deg(k, o)
                if instrument == "bansuri":
                    x = I.bansuri(f, du * beat * 0.98, glide_from=prev)
                elif instrument == "sitar":
                    x = I.sitar_pluck(f, max(1.2, du * beat * 1.4))
                else:
                    x = I.santoor(f)
                s.music(x, t, g, p, 0.45, label=instrument)
                prev = f
            t += du * beat
        return t

    def sweep(t, up=True, g=0.3):
        s.music(I.swarmandal([deg(k, 1) for k in range(10)], 3.5, up=up), t, g, 0.1, 0.5, label="swarmandal")

    def bell(t, g=0.28, o=1):
        s.music(I.bell(deg(0, o), 5.0), t, g, -0.1, 0.5, label="temple bell")

    def boom(t, g=0.55):
        s.music(I.drum_low(), t, g * 0.7, 0.0, 0.25, label="low drum")

    # ---- foley: one sound for every timeline event
    s.levels.update(music=-3.0, ambience=-9.0, sfx=-7.0, reverb=-9.0)
    s.foley(tl["events"])

    # ---- places: each section's bed, crossfaded, kept low under the narration
    for x in secs:
        a, z = x["t"], nxt[x["id"]]
        s.ambience(x["environment"], [(max(0, a - 0.6), 0), (a + 0.6, 0.07), (z - 0.6, 0.07), (z + 0.6, 0)])

    # ---- the bed that never stops: the tanpura on Sa and Pa, and a pad coloured by each place
    s.drone(0.0, end, [h(-5), h(0), h(0), h(-12)], g=0.38, period=1.3)
    colour = {
        "question": ([h(-12), h(0), h(7)], 1300),
        "title": ([h(-12), h(0), h(4)], 1500),
        "quarrel": ([h(-12), h(-5), h(-11)], 700),
        "column": ([h(-12), h(0), h(7), h(11)], 1600),
        "wonder": ([h(-12), h(0), h(7)], 1200),
        "search": ([h(-12), h(-5), h(0)], 1100),
        "depths": ([h(-12), h(-5), h(-7)], 600),
        "heights": ([h(-12), h(0), h(7), h(12)], 2000),
        "lie": ([h(-12), h(1), h(5)], 1000),
        "shiva": ([h(-12), h(0), h(4), h(7)], 2000),
        "wrath": ([h(-12), h(-5), h(-11)], 650),
        "plead": ([h(-12), h(-4), h(1)], 900),
        "spare": ([h(-12), h(-5), h(0)], 1000),
        "ban": ([h(-12), h(-5), h(-7)], 700),
        "plea": ([h(-12), h(-4), h(1)], 900),
        "canopy": ([h(-12), h(0), h(4), h(7)], 1700),
        "truly": ([h(-12), h(0), h(7)], 1500),
        "moral": ([h(-12), h(0), h(7), h(12)], 1800),
        "curtain": ([h(-12), h(0), h(7)], 1500),
    }
    for x in secs:
        chord, cut = colour.get(x["id"], ([h(-12), h(0), h(7)], 1200))
        a, z = max(0.0, x["t"] - 1.2), min(end, nxt[x["id"]] + 1.2)
        s.music(I.pad_tone(z - a, chord, a=1.4, r=1.6, cutoff=cut), a, 0.2, 0.0, 0.4, label="synth pad")

    # ---- the pulse: the mridangam through the quarrel and the battle, a soft keherwa on the
    # tabla through the search and the lie, the mridangam again for the wrath, and the tabla thinned
    # to the bayan alone through the sanctum
    step = beat / 2
    battle = ("thom", "-", "ta", "nam", "thom", "ta", "dhin", "-")
    wrath = ("thom", "ta", "thom", "ta", "dhin", "ta", "thom", "chapu")
    soft = ("ge", "na", "-", "na", "ge", "-", "na", "-")
    bare = ("ge", "-", "-", "-", "-", "-", "-", "-")
    s.mridangam_pattern(sec["quarrel"] + 0.2, sec["wonder"], battle, step, g=0.55)
    s.theka(sec["search"] + 0.2, sec["shiva"] - 0.3, step, soft, g=0.45)
    s.mridangam_pattern(sec["wrath"] + 0.1, sec["plead"], wrath, step, g=0.6)
    s.theka(sec["plead"], sec["canopy"], step, bare, g=0.4)
    s.theka(sec["canopy"] + 0.2, sec["curtain"], step, soft, g=0.38)

    # ---- the lead: the bansuri through the whole film, its mood following each section, each line
    # starting where the last one landed; the sitar takes the lie
    moods = {
        "question": ("still", "bansuri", 0.2),
        "title": ("calm", "bansuri", 0.24),
        "quarrel": ("tension", "bansuri", 0.18),
        "column": ("divine", "bansuri", 0.16),
        "wonder": ("still", "bansuri", 0.2),
        "search": ("hope", "bansuri", 0.22),
        "depths": ("sorrow", "bansuri", 0.2),
        "heights": ("tender", "bansuri", 0.24),
        "lie": ("tension", "sitar", 0.22),
        "shiva": ("divine", "bansuri", 0.15),
        "wrath": ("tension", "bansuri", 0.16),
        "plead": ("sorrow", "bansuri", 0.24),
        "spare": ("calm", "bansuri", 0.2),
        "ban": ("tension", "bansuri", 0.18),
        "plea": ("sorrow", "bansuri", 0.26),
        "canopy": ("tender", "bansuri", 0.24),
        "truly": ("prayer", "bansuri", 0.22),
        "moral": ("calm", "bansuri", 0.24),
        "curtain": ("calm", "bansuri", 0.24),
    }
    last = None
    for i, x in enumerate(secs):
        mood, inst, g = moods.get(x["id"], ("calm", "bansuri", 0.22))
        a, z = x["t"] + 0.25, nxt[x["id"]] + 0.5
        if z - a < 1.5:
            continue
        if inst == "sitar":
            # the lie: a sly sitar figure under the claim, while the bansuri holds back
            t = a
            while t < z - 2.0:
                t = phrase("sitar", [(4, 1), (3, 1), (5, 2), (4, 1), (1, 2)], t, o=1, g=g)
            continue
        last = s.lead(a, z, mood, lambda k: deg(k, 1), inst, g=g, seed=200 + i, beat=beat, start=last, n=N)

    # ---- the picture's transitions, from the director's plan
    s.transitions()

    # ---- the question: a bell in the sanctum, the sky shimmering
    bell(0.5, g=0.26, o=0)
    sweep(4.0, up=True, g=0.18)

    # ---- the title: one bell
    bell(sec["title"] + 0.3, g=0.3)

    # ---- the battle: drum strokes on the weapon drawn
    boom(sec["quarrel"] + 0.2, g=0.45)
    boom(cues["battle_cut"] + 0.2, g=0.55)
    s.build_into(tl_event(tl, "weapon-raised"), dur=1.4, damru=False, g=0.5)

    # ---- the column: a deep swell and a sweep up as it rises
    boom(tl_event(tl, "column-rise"), g=0.7)
    sweep(tl_event(tl, "column-rise") + 0.4, up=True, g=0.24)

    # ---- the flower: santoor drops as it falls
    phrase("santoor", [(9, 1), (8, 1), (7, 1), (5, 2)], tl_event(tl, "flower-falls"), o=1, g=0.16)

    # ---- Shiva: a damru roll, the shankh, a swarmandal sweep
    s.music(I.damru_roll(1.6), sec["shiva"] + 0.1, 0.35, 0.0, 0.3, label="damru")
    s.music(I.conch(3.4, h(0)), tl_event(tl, "shiva-appears") - 0.3, 0.24, 0.0, 0.5, label="shankh")
    sweep(tl_event(tl, "shiva-appears") + 0.3, up=True, g=0.22)

    # ---- the wrath: drum hits on the sword
    boom(sec["wrath"] + 0.1, g=0.55)
    boom(tl_event(tl, "sword-raised"), g=0.7)

    # ---- the ban: one heavy stroke
    boom(tl_event(tl, "flower-barred"), g=0.5)

    # ---- the canopy and the sanctum: the shruti box and the bell
    s.shruti(sec["canopy"], nxt["truly"] + 0.5, (0, 7, 12), g=0.3)
    bell(sec["canopy"] + 0.3, g=0.24, o=0)
    bell(sec["truly"] + 0.3, g=0.26, o=1)

    # ---- the curtain: a sweep down, and the drone to the end
    sweep(cues["curtain_cut"] + 1.5, up=False, g=0.2)

    # ---- breaths: the editor's hushes
    for t0, t1 in tl["silences"]:
        s.silence(t0, t1)


def tl_event(tl, eid):
    """When a timeline event happens (placed on its word)."""
    return next(e["t"] for e in tl["events"] if e["id"] == eid)
