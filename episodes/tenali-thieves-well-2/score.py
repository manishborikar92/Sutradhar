"""Tenali Rama and the Thieves (made again from its story): the score. Everything is synthesized
here (no samples, no AI audio).

A wordless film lives on its sound. Each character has a theme on its own instrument
(sutradhar/audio/themes.py): the thieves' morsing creeps in and drives the hauling, Tenali's
bansuri plays the trick and wins the morning, the wife's veena answers him. Every gag lands on a
foley event from 05_timeline.yaml, placed where its source is on the stage (space: true), the
tempo grid is the timeline's, and the editor's hushes come before the splash and the lid. Sa is D,
the mode khamaj (02_bible.yaml).
"""

from sutradhar.audio import instruments as I

KHAMAJ = [0, 2, 4, 5, 7, 9, 10]


def compose(s, cues):
    h, tl = s.hz, s.timeline
    beat = s.beat(1) - s.beat(0)
    secs = {x["id"]: x["t"] for x in tl["sections"]}

    def deg(k, octave=0):
        return h(KHAMAJ[k % 7] + 12 * (octave + k // 7))

    def bars(t0, t1, every=2):
        return [s.beat(n) for n in range(int(t0 / beat) + 1, int(t1 / beat), every)]

    # every gag and step has its sound (the sound gate checks each one)
    s.foley(tl["events"])

    # the yard: crickets all night, thinning at dawn; a few birds at first light
    s.ambience("crickets", [(0, 0.0), (0.6, 0.7), (31.8, 0.7), (34.6, 0.25), (37, 0.0)], g=0.8)
    s.birds([34.0, 35.4, 38.8, 41.6, 43.9], g=0.6)

    # the creep: the thieves' morsing on tiptoe, the talam ticking like a clock
    s.theme("thief", 0.4, beat, mood="sneak", g=0.9)
    s.talam(bars(0.0, cues["rustle"]), g=0.18)
    # caught: a sly bansuri over the morsing as Tenali spots the head and has his idea
    s.put("music", I.morsing(deg(0, -1), 0.3, 0.6), cues["popup"], 0.6, 0.0, 0.1, label="morsing")
    s.theme("tenali", cues["spot"] + 0.75, beat * 0.75, mood="sneak", g=0.9)
    # the trick behind the house: the wife's veena answers, a tiptoe talam under the stones
    s.theme("wife", cues["beckon"] + 0.6, beat, g=0.7)
    s.talam(bars(secs["trick"], secs["carry"]), g=0.16)
    s.veena([(cues["fill"] + k * beat * 2, deg([0, 2, 4, 5, 4][k % 5]), 0.0) for k in range(5)], g=0.45)
    # the carry: a heavy step-by-step veena walk, the morsing watching from the bush, cut for the splash
    s.veena([(15.9 + k * beat * 2, deg([4, 3, 2, 1, 0, 1, 2, 3][k]), 0.0) for k in range(8)], g=0.55)
    s.put("music", I.morsing(deg(4, -1), 0.4, 0.5), 16.35, 0.5, 0.0, 0.1, label="morsing")
    s.theme("tenali", 21.0, beat * 0.6, g=0.6)
    s.theme("thief", 23.4, beat * 0.5, mood="plain", g=0.7)

    # all night at the well: the morsing and mridangam drive each bucket, slower as they tire
    night, stones = secs["night"], secs["stones"]
    s.mridangam_pattern(night + 1.2, 28.6, ["thom", "-", "ta", "nam", "-", "ta", "dhin", "ta"], step=beat / 2, g=0.8)
    s.mridangam_pattern(28.6, 31.8, ["thom", "-", "-", "ta", "nam", "-", "-", "ta"], step=beat / 2, g=0.65)
    s.mridangam_pattern(31.8, 34.4, ["thom", "-", "-", "-", "ta", "-", "-", "-"], step=beat / 2, g=0.55)
    for k in range(int((34.4 - night - 1.2) / beat)):
        t = night + 1.2 + k * beat
        s.put("music", I.morsing(deg([0, 0, 4, 3][k % 4], -1), 0.3, 0.3 + 0.4 * (k % 2)), t, 0.5 - 0.1 * (t > 31.8), 0.2, 0.1, label="morsing")
    s.talam([night + 1.2 + k * beat * 2 for k in range(int((34.4 - night - 1.2) / (beat * 2)))], g=0.15)
    s.theme("thief", 29.4, beat * 1.2, mood="sad", g=0.6)
    s.theme("thief", 32.4, beat * 1.5, mood="sad", g=0.5)
    # dawn and the chest: a rising veena run on the last pull, then the lid
    s.veena([(stones + 0.4 + k * 0.15, deg(k + 2), 0.0) for k in range(7)], g=0.5)
    s.veena([(cues["open"] + 0.35, deg(0, -1), -1.0)], g=0.8)
    s.veena([(38.4, deg(1, -1), -1.0), (38.6, deg(0, -1), -1.0)], g=0.5)

    # the morning is Tenali's: his theme in triumph, the band in, the wife's veena, the thieves' theme fleeing
    s.theme("tenali", secs["thanks"] + 0.6, beat, mood="triumph", g=1.0)
    s.mridangam_pattern(40.2, 44.6, ["thom", "-", "nam", "ta", "dhin", "-", "nam", "ta"], step=beat / 2, g=0.8)
    s.talam([40.2 + k * beat for k in range(int(4.4 / beat))], g=0.2)
    s.theme("thief", cues["flee"] + 0.1, beat * 0.4, g=0.6)
    s.theme("wife", 43.0, beat * 0.75, g=0.7)
    s.theme("tenali", 44.0, beat * 1.2, g=0.5)

    # the editor's hushes and the sounds that carry across the night's joins
    for t0, t1 in tl["silences"]:
        s.silence(t0, t1)
    for b in tl["bridges"]:
        x = I.bansuri(deg(4, 1), 1.2) if b["sound"] == "bansuri" else I.veena_pluck(deg(0), 1.6, 0.6, 0.0)
        s.bridge(b["t"], b["kind"], x, length=0.8, g=0.4, bus="music", label=b["sound"])
