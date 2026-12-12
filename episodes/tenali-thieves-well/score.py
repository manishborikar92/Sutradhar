"""Tenali Rama and the Thieves: the score. Everything is synthesized here (no samples, no AI audio).

A wordless film lives on its sound: each character has a theme on its own instrument
(sutradhar/audio/themes.py): the thieves' morsing creeps at night and drives the hauling, the
wife's veena answers, Tenali's bansuri wins the morning. Every gag lands on a foley event from
05_timeline.yaml, the tempo grid is the timeline's, and the editor's hushes come before the drop
and the lid. Sa is D, the mode khamaj (02_bible.yaml).
"""

from sutradhar.audio import instruments as I

KHAMAJ = [0, 2, 4, 5, 7, 9, 10]


def compose(s, cues):
    h, tl = s.hz, s.timeline
    beat = s.beat(1) - s.beat(0)
    secs = {x["id"]: x["t"] for x in tl["sections"]}

    def deg(k, octave=0):
        return h(KHAMAJ[k % 7] + 12 * (octave + k // 7))

    # every gag and step has its sound (the sound gate checks each one)
    s.foley(tl["events"])

    # the yard: crickets all night, fading with the dawn; a few birds at first light
    s.ambience("crickets", [(0, 0.0), (0.6, 0.7), (24, 0.7), (33, 0.25), (36, 0.0)], g=0.8)
    s.birds([33.5, 35.2, 39.5, 43.8, 46.2], g=0.6)

    # night: the thieves creep in on their morsing theme, the talam ticking like a clock
    s.theme("thief", 0.3, beat, mood="sneak", g=0.9)
    s.talam([s.beat(n) for n in range(1, 12, 2)], g=0.18)
    # the idea: Tenali's bansuri, sly, and the wife's veena answering him at the door
    s.theme("tenali", secs["idea"] + 0.1, beat * 0.75, mood="sneak", g=0.9)
    s.theme("wife", 9.4, beat, g=0.7)
    s.talam([s.beat(n) for n in range(int(secs["idea"] / beat) + 1, int(16.6 / beat), 2)], g=0.16)
    # carrying the chest: a tiptoe veena walk in steps, cut off for the drop
    s.veena([(13.0 + k * beat * 2, deg([0, 2, 4, 2, 0, 2, 4, 5][k]), 0.0) for k in range(8)], g=0.55)
    s.theme("tenali", 17.6, beat * 0.6, g=0.7)

    # all night at the well: the morsing and mridangam drive each bucket, slower as they tire
    haul0, stones = secs["haul"], secs["stones"]
    s.mridangam_pattern(haul0 + 1.0, 26.2, ["thom", "-", "ta", "nam", "-", "ta", "dhin", "ta"], step=beat / 2, g=0.8)
    s.mridangam_pattern(26.2, 33.0, ["thom", "-", "-", "ta", "nam", "-", "-", "ta"], step=beat / 2, g=0.65)
    s.mridangam_pattern(33.0, 34.6, ["thom", "ta", "thom", "ta"], step=beat / 4, g=0.9)
    for k in range(int((33.0 - haul0 - 1.0) / beat)):
        t = haul0 + 1.0 + k * beat
        s.put("music", I.morsing(deg([0, 0, 4, 3][k % 4], -1), 0.3, 0.3 + 0.4 * (k % 2)), t, 0.5, 0.2, 0.1, label="morsing")
    s.talam([haul0 + 1.0 + k * beat * 2 for k in range(int((33.0 - haul0) / (beat * 2)))], g=0.15)
    s.theme("thief", 29.6, beat * 1.2, mood="sad", g=0.6)
    # dawn and the chest: a rising veena run under the haul, then the lid
    s.veena([(33.0 + k * 0.2, deg(k + 2), 0.0) for k in range(8)], g=0.5)
    s.veena([(stones + 0.1, deg(4), 0.0), (stones + 0.5, deg(5), 0.0)], g=0.5)
    s.veena([(36.5, deg(0, -1), -1.0)], g=0.8)

    # the morning is Tenali's: his theme in triumph, the band in, the wife's veena, the thieves' theme fleeing
    s.theme("tenali", 38.8, beat, mood="triumph", g=1.0)
    s.mridangam_pattern(39.0, 46.0, ["thom", "-", "nam", "ta", "dhin", "-", "nam", "ta"], step=beat / 2, g=0.8)
    s.talam([39.0 + k * beat for k in range(int(7.0 / beat))], g=0.2)
    s.theme("wife", 44.0, beat * 0.75, g=0.7)
    s.theme("thief", 42.6, beat * 0.4, g=0.6)
    s.theme("tenali", 45.8, beat * 1.5, g=0.6)

    # the editor's hushes and the sounds that carry across cuts
    for t0, t1 in tl["silences"]:
        s.silence(t0, t1)
    for b in tl["bridges"]:
        x = I.bansuri(deg(4, 1), 1.2) if b["sound"] == "bansuri" else I.veena_pluck(deg(0), 1.6, 0.6, 0.0)
        s.bridge(b["t"], b["kind"], x, length=0.8, g=0.4, bus="music", label=b["sound"])
