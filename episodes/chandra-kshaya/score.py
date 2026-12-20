"""चंद्रमा का श्राप score, after the reference films' sound: a low drone that carries the whole
film (most of the energy under 200 Hz), a chord pad and a soft tabla pulse that flow on under
every line, and the bansuri leading from the first frame to the last: one through-composed line
whose mood changes with each section and which carries its last note into the next, so the
melody never restarts at a cut. Other instruments join by mood: the santoor for the night sky,
the ravanhatta for the curse and the withering, the shruti box for the penance. The music never
stops; it only dips for a held breath at the curse and before the real sky. Every transition the
director chose in the picture has its sound, from the film's cue sheet. All synthesized (no
samples, no AI audio).

Raag Shivaranjani (Sa Re ga Pa Dha: 0 2 3 7 9) on F#, the raga of longing sung for Shiva:
the tanpura and a low pad hold Sa and Pa; santoor and swarmandal are the night sky and its
stars, the bansuri the moon's love and sorrow, the ravanhatta the curse and the withering,
a low drum Daksha's anger and the gods' plea, the shruti box and temple bell the penance,
and the shankh, damru and swarmandal Shiva. Every time comes from 05_timeline.yaml.
"""

import json
from pathlib import Path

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
        "shiva": ([h(-12), h(0), h(7), h(12)], 1500),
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
    s.theka(sec["shiva"] + 1.6, sec["curtain"] + 1.5, step, soft, g=0.42)
    # santoor stars twinkling over the night-sky sections
    s.arpeggio(sec["palace"] + 0.2, sec["sisters"], [deg(0, 2), deg(2, 2), deg(3, 2), deg(4, 2)], step=beat, g=0.1)
    s.arpeggio(sec["stars"] + 0.2, sec["curtain"], [deg(0, 2), deg(3, 2), deg(4, 2), deg(5, 2)], step=beat, g=0.09)

    # ---- the lead: the bansuri through the whole film, its mood following each section, each
    # line starting where the last one landed and overlapping it a little at the cut
    theme = [(3, 2), (4, 1), (5, 3), (4, 1), (3, 2), (2, 1), (0, 4)]  # the moon's theme
    moods = {
        "question": ("still", "bansuri", 0.2),
        "title": (None, "bansuri", 0.24),
        "palace": ("joy", "bansuri", 0.2),
        "rohini": ("tender", "bansuri", 0.26),
        "sisters": ("sorrow", "bansuri", 0.17),
        "curse": ("tension", "ravanhatta", 0.26),
        "wane": ("sorrow", "bansuri", 0.24),
        "world": ("sorrow", "ravanhatta", 0.22),
        "plea": ("tension", "bansuri", 0.2),
        "prabhasa": ("hope", "bansuri", 0.25),
        "tapas": ("prayer", "bansuri", 0.2),
        "shiva": ("divine", "bansuri", 0.15),
        "somnath": ("calm", "bansuri", 0.23),
        "crescent": ("tender", "bansuri", 0.24),
        "stars": ("joy", "bansuri", 0.21),
        "curtain": (None, "bansuri", 0.24),
    }
    last, busy = None, 0.0
    for i, x in enumerate(tl["sections"]):
        mood, inst, g = moods.get(x["id"], ("calm", "bansuri", 0.22))
        o = 0 if inst == "ravanhatta" else 1
        a, z = max(x["t"] + 0.25, busy), nxt[x["id"]] + 0.5
        if z - a < 1.5:
            continue  # the line before is still sounding through this short section
        if mood is None:  # the theme itself; if it outlasts the section, the next line waits for it
            busy = phrase(inst, theme, a, o=o, g=g)
            last = 0
            continue
        last = s.lead(a, z, mood, lambda k, o=o: deg(k, o), inst, g=g, seed=100 + i, beat=beat, start=last)
        busy = z - 0.25
    # the bansuri doubles the ravanhatta an octave up through the withering, faintly
    s.lead(sec["world"] + 0.25, nxt["world"] + 0.5, "sorrow", lambda k: deg(k, 2), "bansuri", g=0.1, seed=7, beat=beat)

    # ---- the picture's transitions, from the film's cue sheet
    sheet = Path(__file__).resolve().parents[2] / "build" / "theatre" / Path(__file__).parent.name / "picture.json"
    if sheet.exists():
        s.transitions(json.loads(sheet.read_text(encoding="utf-8"))["shots"])

    # ---- the question: the sky shimmers, nothing else
    sweep(0.4, up=True, g=0.22)
    phrase("santoor", [(4, 1), (3, 1), (2, 2), (1, 1), (0, 3)], 4.0, o=2, g=0.2)

    # ---- the title: one bell on the curtain
    bell(sec["title"] + 0.3, g=0.3)

    # ---- the curse: the drum and the ravanhatta over the dark pad
    boom(sec["curse"] + 0.2, g=0.5)
    boom(cues["curse_word"], g=0.75)
    phrase("ravanhatta", [(0, 2), (2, 1), (1, 2), (0, 3)], cues["curse_word"] + 0.4, o=0, g=0.3)

    # ---- the plea: two drum strokes under Daksha's word
    boom(sec["plea"] + 0.1, g=0.4)
    boom(cues["word_cut"] + 0.2, g=0.55)

    # ---- the penance: the shruti box and a bell each few beats, months passing
    s.shruti(sec["tapas"], nxt["tapas"] + 0.5, (0, 7, 12), g=0.32)
    for k in range(3):
        bell(sec["tapas"] + 1.0 + k * 3.0, g=0.18, o=1)

    # ---- Shiva: a damru roll, the shankh, a swarmandal sweep, and the bansuri rising
    s.music(I.damru_roll(1.6), sec["shiva"] + 0.1, 0.35, 0.0, 0.3, label="damru")
    s.music(I.conch(3.4, h(0)), cues["shiva_word"] - 0.2, 0.24, 0.0, 0.5, label="shankh")
    sweep(cues["shiva_word"] + 0.3, up=True, g=0.22)

    # ---- Somnath: the temple bell, and the bansuri at rest
    bell(sec["somnath"] + 0.2, g=0.3, o=0)

    # ---- the crescent: one sweep down
    sweep(sec["crescent"] + 0.2, up=False, g=0.24)

    # ---- the stars: santoor, one note for each few stars lighting
    for i in range(9):
        s.music(I.santoor(deg((i * 2) % 7, 2)), sec["stars"] + 0.6 + i * 1.15, 0.16, (i % 3 - 1) * 0.3, 0.6, label="santoor")

    # ---- the curtain: the bansuri's opening phrase again, and the drone to the end
    sweep(cues["curtain_cut"] + 1.5, up=False, g=0.2)

    # ---- breaths: the editor's hushes
    for t0, t1 in tl["silences"]:
        s.silence(t0, t1)
