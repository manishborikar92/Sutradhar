"""चंद्रमा का श्राप score, after the reference films' sound: a low drone that carries the whole
film (most of the energy under 200 Hz), a chord pad and a soft tabla pulse that flow on under
every line, and melody at the turns of the story. The music never stops: as in the reference
films it only dips for a held breath at the curse and before the real sky. All synthesized (no
samples, no AI audio).

Raag Shivaranjani (Sa Re ga Pa Dha: 0 2 3 7 9) on F#, the raga of longing sung for Shiva:
the tanpura and a low pad hold Sa and Pa; santoor and swarmandal are the night sky and its
stars, the bansuri the moon's love and sorrow, the ravanhatta the curse and the withering,
a low drum Daksha's anger and the gods' plea, the shruti box and temple bell the penance,
and the shankh, damru and swarmandal Shiva. Every time comes from 05_timeline.yaml.
"""

from sutradhar.audio import instruments as I

RAAG = [0, 2, 3, 7, 9]  # Sa Re ga Pa Dha


def compose(s, cues):
    h, tl, end = s.hz, s.timeline, s.duration
    sec = {x["id"]: x["t"] for x in tl["sections"]}
    nxt = {x["id"]: (tl["sections"][i + 1]["t"] if i + 1 < len(tl["sections"]) else end) for i, x in enumerate(tl["sections"])}
    beat = s.beat(1) - s.beat(0)

    def deg(k, octave=1):
        return h(RAAG[k % 5] + 12 * (octave + k // 5))

    def phrase(instrument, notes, t0, o=1, g=0.35, p=0.0):
        """notes: [(degree or None, beats), ...]. Returns the end time."""
        t, prev = t0, None
        for k, du in notes:
            if k is not None:
                f = deg(k, o)
                if instrument == "bansuri":
                    x = I.bansuri(f, du * beat * 0.98, glide_from=prev)
                elif instrument == "santoor":
                    x = I.santoor(f)
                elif instrument == "ravanhatta":
                    x = I.ravanhatta(f, du * beat * 0.98, glide_from=prev)
                s.music(x, t, g, p, 0.45, label=instrument)
                prev = f
            t += du * beat
        return t

    def sweep(t, up=True, g=0.3):
        s.music(I.swarmandal([deg(k, 1) for k in range(10)], 3.5, up=up), t, g, 0.1, 0.5, label="swarmandal")

    def bell(t, g=0.28, o=1):
        s.music(I.bell(deg(0, o), 5.0), t, g, -0.1, 0.5, label="temple bell")

    def boom(t, g=0.55):
        s.music(I.drum_low(), t, g, 0.0, 0.25, label="low drum")

    # ---- foley: one sound for every timeline event
    s.levels.update(music=-3.0, ambience=-9.0, sfx=-7.0, reverb=-9.0)
    s.foley(tl["events"])

    # ---- places: each section's bed, crossfaded, kept low under the narration
    for x in tl["sections"]:
        a, z = x["t"], nxt[x["id"]]
        s.ambience(x["environment"], [(max(0, a - 0.6), 0), (a + 0.6, 0.07), (z - 0.6, 0.07), (z + 0.6, 0)])

    # ---- the bed that never stops: the tanpura on Sa and Pa from the first frame to the last,
    # and a chord pad that changes colour with each section, each crossfading into the next
    drone = [h(-5), h(0), h(0), h(-12)]
    s.drone(0.0, end, drone, g=0.46, period=1.3)
    colour = {
        "question": ([h(-12), h(0), h(7)], 1300),
        "title": ([h(-12), h(0), h(7)], 1500),
        "palace": ([h(-12), h(0), h(3), h(7)], 1700),
        "rohini": ([h(-12), h(0), h(3), h(9)], 1700),
        "sisters": ([h(-12), h(-5), h(3)], 1100),
        "curse": ([h(-24), h(-12), h(-11)], 650),
        "wane": ([h(-12), h(-5), h(0)], 700),
        "world": ([h(-12), h(-5), h(-2)], 800),
        "plea": ([h(-24), h(-12), h(-5)], 700),
        "prabhasa": ([h(-12), h(0), h(7)], 1300),
        "tapas": ([h(-12), h(-5), h(0)], 1000),
        "shiva": ([h(-12), h(0), h(7), h(12)], 2200),
        "boon": ([h(-12), h(0), h(4), h(7)], 2000),
        "somnath": ([h(-12), h(0), h(7)], 1600),
        "crescent": ([h(-12), h(0), h(9)], 1600),
        "stars": ([h(-12), h(0), h(7)], 1800),
        "curtain": ([h(-12), h(0), h(7)], 1500),
    }
    for x in tl["sections"]:
        chord, cut = colour.get(x["id"], ([h(-12), h(0), h(7)], 1200))
        a, z = max(0.0, x["t"] - 1.2), min(end, nxt[x["id"]] + 1.2)
        s.music(I.pad_tone(z - a, chord, a=1.4, r=1.6, cutoff=cut), a, 0.2, 0.0, 0.4, label="synth pad")

    # ---- the pulse: a soft keherwa on the tabla once the story starts, heavier through the curse,
    # thinning to the bayan alone through the penance, and full again from Shiva to the curtain
    step = beat / 2
    soft = ("ge", "na", "-", "na", "ge", "-", "na", "-")
    heavy = ("ge", "na", "ge", "na", "ge", "-", "na", "na")
    bare = ("ge", "-", "-", "-", "-", "-", "-", "-")
    s.theka(sec["palace"] + 0.2, sec["curse"], step, soft, g=0.5)
    s.theka(sec["curse"], sec["prabhasa"], step, heavy, g=0.55)
    s.theka(sec["prabhasa"], sec["shiva"], step, bare, g=0.5)
    s.theka(sec["shiva"] + 1.6, sec["curtain"] + 1.5, step, soft, g=0.5)
    # santoor stars twinkling over the night-sky sections
    s.arpeggio(sec["palace"] + 0.2, sec["sisters"], [deg(0, 2), deg(2, 2), deg(3, 2), deg(4, 2)], step=beat, g=0.1)
    s.arpeggio(sec["stars"] + 0.2, sec["curtain"], [deg(0, 2), deg(3, 2), deg(4, 2), deg(5, 2)], step=beat, g=0.09)

    # ---- the question: the sky shimmers, nothing else
    sweep(0.4, up=True, g=0.22)
    phrase("santoor", [(4, 1), (3, 1), (2, 2), (1, 1), (0, 3)], 4.0, o=2, g=0.2)

    # ---- the title: one bell on the curtain
    bell(sec["title"] + 0.3, g=0.3)

    # ---- the palace of stars: santoor twinkles, the bansuri for Rohini
    phrase("santoor", [(0, 1), (2, 1), (3, 1), (4, 2), (5, 1), (4, 2)], sec["palace"] + 0.4, o=1, g=0.22)
    phrase("bansuri", [(3, 2), (4, 1), (5, 3), (4, 1), (3, 3)], sec["rohini"] + 0.5, o=1, g=0.26)

    # ---- the sisters: the bansuri falls
    phrase("bansuri", [(4, 2), (3, 2), (2, 3), (1, 1), (0, 4)], sec["sisters"] + 0.6, o=1, g=0.24)

    # ---- the curse: the drum and the ravanhatta over the dark pad
    boom(sec["curse"] + 0.2, g=0.5)
    boom(cues["curse_word"], g=0.75)
    phrase("ravanhatta", [(0, 2), (2, 1), (1, 2), (0, 3)], cues["curse_word"] + 0.4, o=0, g=0.3)

    # ---- the fading and the withering: the ravanhatta alone, low and slow
    phrase("ravanhatta", [(4, 3), (3, 2), (2, 4)], sec["wane"] + 0.8, o=0, g=0.22)
    phrase("ravanhatta", [(2, 3), (1, 2), (0, 5)], sec["world"] + 1.5, o=0, g=0.24)

    # ---- the plea: two drum strokes under Daksha's word
    boom(sec["plea"] + 0.1, g=0.4)
    boom(cues["word_cut"] + 0.2, g=0.55)

    # ---- Prabhasa: a hopeful bansuri over the sea
    phrase("bansuri", [(0, 2), (1, 1), (2, 2), (3, 2), (4, 3)], sec["prabhasa"] + 1.0, o=1, g=0.26)

    # ---- the penance: the shruti box and a bell each few beats, months passing
    s.shruti(sec["tapas"], nxt["tapas"] + 0.5, (0, 7, 12), g=0.32)
    for k in range(3):
        bell(sec["tapas"] + 1.0 + k * 3.0, g=0.18, o=1)

    # ---- Shiva: a damru roll, the shankh, a swarmandal sweep, and the bansuri rising
    s.music(I.damru_roll(1.6), sec["shiva"] + 0.1, 0.35, 0.0, 0.3, label="damru")
    s.music(I.conch(3.4, h(0)), cues["shiva_word"] - 0.2, 0.32, 0.0, 0.5, label="shankh")
    sweep(cues["shiva_word"] + 0.3, up=True, g=0.3)
    phrase("bansuri", [(0, 1), (2, 1), (3, 1), (4, 2), (5, 2), (7, 4)], cues["boon_cut"] + 0.4, o=1, g=0.28)

    # ---- Somnath: the temple bell, and the bansuri at rest
    bell(sec["somnath"] + 0.2, g=0.3, o=0)
    phrase("bansuri", [(4, 2), (3, 1), (2, 2), (0, 4)], cues["prabhasa_cut"] + 0.5, o=1, g=0.22)

    # ---- the crescent: one sweep down
    sweep(sec["crescent"] + 0.2, up=False, g=0.24)

    # ---- the stars: santoor, one note for each few stars lighting
    for i in range(9):
        s.music(I.santoor(deg((i * 2) % 7, 2)), sec["stars"] + 0.6 + i * 1.15, 0.16, (i % 3 - 1) * 0.3, 0.6, label="santoor")

    # ---- the curtain: the bansuri's opening phrase again, and the drone to the end
    phrase("bansuri", [(3, 2), (4, 1), (5, 3), (4, 1), (3, 4)], sec["curtain"] + 0.6, o=1, g=0.22)
    sweep(cues["curtain_cut"] + 1.5, up=False, g=0.2)

    # ---- breaths: the editor's hushes
    for t0, t1 in tl["silences"]:
        s.silence(t0, t1)
