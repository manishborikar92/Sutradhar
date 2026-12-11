"""सावित्री और यम score: a puppet-theatre band, all synthesized (no samples).

veena (plucked, with gamakas), nadaswaram for Yama, mridangam and talam on adi talam,
shruti box drone, and the puppeteer's plank stamps and leather clacks as foley.

Sa = D. Night and death use a dark raga colour (Sa ri ga# Ma Pa dha ni: 0 1 4 6 7 8 11,
close to Shubhapantuvarali); the morning, the boons and the dawn use Mohanam
(Sa Ri Ga Pa Dha: 0 2 4 7 9). Every time comes from 05_timeline.yaml: the foley is laid
straight from its events, rhythm sits on its 80 bpm grid (s.beat), and the silences and
sound bridges are the ones the editor listed.
"""

from sutradhar.studio.audio import instruments as I
from sutradhar.studio.audio import sfx as X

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

    # ---- drone under almost everything, Sa-Pa-Sa
    # (the drone holds through the collapse, as the timeline's instruments say; the hush after
    # his fall is what takes it away, so the music never just stops two seconds early)
    s.shruti(0.0, tl["silences"][0][0] + 0.3, (0, 7, 12), g=0.55)
    s.shruti(sec["vigil"] - 0.3, sec["boons"] + 0.2, (0, 7, 12), g=0.6)
    s.shruti(sec["realisation"], end, (0, 7, 12), g=0.5)

    # ---- dread (0-4.5): a low nadaswaram call, held and bent, Yama's colour from the first second
    s.nadaswaram([(0.3, 2.2, deg(DARK, 0, 0), deg(DARK, -1, 0)), (2.4, 0.55, deg(DARK, 1, 0), None)], g=0.5, p=0.2)
    s.whoosh(cues["yama_stamp"] - 0.9, 0.9, 0.35, 200, 2500, 0.85)

    # ---- morning (4.5-9.75): veena in Mohanam on the walk, mridangam steps the beat
    m = sec["morning"]
    phrase = [0, 1, 2, 3, 4, 3, 2, 4, 5, 4]
    s.veena([(b(7 + k * 0.5), deg(MOHANAM, n), 0.6 if k in (3, 8) else 0.0) for k, n in enumerate(phrase)], g=0.7)
    s.mridangam_pattern(b(7), sec["memory"], ["thom", "-", "nam", "ta", "dhin", "-", "nam", "ta"], step=60 / 160)

    # ---- memory (9.75-15): the tune slows; talam on the chops; a dark note creeps in (Narada's year)
    mem = [(b(13), deg(MOHANAM, 4), 0.0), (b(15), deg(MOHANAM, 3), 0.8), (b(17), deg(DARK, 3), 0.0), (b(19), deg(DARK, 2), 1.0)]
    s.veena(mem, g=0.6)
    s.talam([b(14), b(16), b(18)], g=0.4, damp_every=0)

    # ---- collapse (15-18.75): the drone alone under the falls; then the hush (timeline)
    s.music(I.mridangam("gumki", h(0)), cues["collapse"] - 0.75, 0.5)
    for a, z in tl["silences"]:
        s.silence(a, z)

    # ---- vigil (18.75-24): sparse veena in the dark raga, slow
    v = sec["vigil"]
    s.veena([(v + 0.6, deg(DARK, 0), 0.0), (v + 2.1, deg(DARK, 2), 1.0), (v + 3.7, deg(DARK, 1), 0.0)], g=0.55)

    # ---- J cut into Yama: his nadaswaram starts under the end of the vigil
    s.bridge(24.0, "J", I.nadaswaram(deg(DARK, 4, 0), 2.6, 1.0, deg(DARK, 3, 0)), length=1.0, g=0.55, bus="music", label="nadaswaram")

    # ---- yama (24-31.5): low mridangam thoms on the beat, nadaswaram phrases, rope and soul
    y = sec["yama"]
    s.mridangam_pattern(b(32), sec["pursuit"], ["thom", "-", "-", "-", "gumki", "-", "-", "-"], step=60 / 160, g=0.9, f=h(-12))
    s.nadaswaram([(b(37), 1.6, deg(DARK, 5, 0), deg(DARK, 4, 0)), (b(39.5), 1.2, deg(DARK, 4, 0), None), (b(41), 1.6, deg(DARK, 3, 0), deg(DARK, 4, 0))], g=0.5)
    s.bell(cues["soul_out"], 31, 0.25, 0.1, dur=3)

    # ---- pursuit (31.5-36.75): nadaswaram leads, veena answers (Yama and Savitri), talam
    s.nadaswaram([(b(42), 0.7, deg(DARK, 4), None), (b(43), 0.7, deg(DARK, 5), None), (b(44), 1.3, deg(DARK, 4), deg(DARK, 5))], g=0.45)
    s.veena([(b(46.5), deg(DARK, 2), 0.0), (b(47), deg(DARK, 3), 0.0), (b(47.5), deg(DARK, 4), 1.0)], g=0.6)
    s.mridangam_pattern(b(42), b(45), ["thom", "ta", "nam", "ta"], step=60 / 160, g=0.8)
    s.talam([b(42), b(43), b(44)], g=0.35)
    # L cut out of the pursuit: Yama's held note rings on over Savitri's close-up
    s.bridge(36.75, "L", I.nadaswaram(deg(DARK, 4), 1.8, 1.0, None), length=1.5, g=0.4, bus="music", label="nadaswaram")

    # ---- Savitri's answer: veena alone, brightening toward Mohanam
    s.veena([(b(49.5), deg(MOHANAM, 0), 0.0), (b(50.5), deg(MOHANAM, 2), 0.6), (b(52), deg(MOHANAM, 3), 0.0), (b(53), deg(MOHANAM, 4), 1.0)], g=0.65)

    # ---- boons (40.5-45): quick, bright; a veena run on each boon, mridangam doubles up
    s.mridangam_pattern(sec["boons"], b(60) - 0.05, ["thom", "ta", "nam", "ta", "dhin", "ta", "nam", "chapu"], step=60 / 320, g=0.85)
    for k, a in enumerate([b(55), b(56), b(57)]):
        s.veena([(a, deg(MOHANAM, 2 + k), 0.0), (a + 0.19, deg(MOHANAM, 3 + k), 0.0)], g=0.55)
    s.talam([b(55), b(56), b(57), b(58)], g=0.4, damp_every=0)
    s.veena([(b(58), deg(MOHANAM, 7), 1.0)], g=0.7)

    # ---- realisation (45-48): one stamp, silence (timeline), then the drone and a slow low pluck
    s.veena([(46.2, deg(MOHANAM, 0, 0), 0.0)], g=0.5)

    # ---- release (48-51): everything together in Mohanam, fast
    r = sec["release"]
    s.nadaswaram([(r + 0.1, 0.6, deg(MOHANAM, 4), deg(MOHANAM, 3)), (r + 0.75, 0.75, deg(MOHANAM, 5), None), (r + 1.5, 1.4, deg(MOHANAM, 7), deg(MOHANAM, 6))], g=0.5)
    s.veena([(r + 0.375 * k, deg(MOHANAM, n), 0.0) for k, n in enumerate([2, 3, 4, 5, 4, 5, 6, 7])], g=0.5)
    s.mridangam_pattern(r, sec["dawn"], ["thom", "ta", "nam", "ta", "dhin", "ta", "nam", "chapu"], step=60 / 320, g=0.9)
    s.talam([b(64), b(65), b(66), b(67)], g=0.45, damp_every=0)
    s.sparkle(cues["release"], 0.3, 14, 1.4)

    # ---- J cut into dawn: the dawn veena starts under the release
    s.bridge(51.0, "J", I.veena_pluck(deg(MOHANAM, 5), 3.0, 0.5, 0.6), length=0.75, g=0.55, bus="music", label="veena")
    d = sec["dawn"]
    s.veena([(d + 1.1, deg(MOHANAM, 4), 0.0), (d + 2.0, deg(MOHANAM, 3), 0.6), (d + 3.0, deg(MOHANAM, 2), 0.0), (d + 3.6, deg(MOHANAM, 0), 0.0)], g=0.55)
    s.birds([d + 0.8, d + 2.4], g=0.5)
