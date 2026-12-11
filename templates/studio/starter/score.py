"""Starter score: every sound is synthesized here (no samples, no AI audio).

compose(s, cues) gets a Score `s` (tonic Sa = D by default; s.hz(semitones) gives a
pitch) and the cue times from episode.yaml. Put music on the music bus, effects on
the sfx bus and beds on the ambience bus; the pipeline mixes, adds reverb, ducks
under voice and masters to -14 LUFS, -1.5 dBTP.
"""

from sutradhar.studio.audio import sfx as X


def compose(s, cues):
    h = s.hz
    dawn, bless = cues["dawn"], cues["bless"]
    end = s.duration

    # night: low drone, high shimmering pad, two temple bells
    s.drone(0.2, end, g=0.6)
    s.pad(0.0, dawn + 0.8, [h(12), h(19), h(24)], g=0.8, a=1.5, r=1.2, cutoff=4500, send=0.8)
    s.bell(0.6, 24, 0.45, -0.3)
    s.bell(2.4, 31, 0.3, 0.3)
    s.ambience("wind", [(0, 0.0), (1, 0.5), (dawn, 0.5), (dawn + 1, 0.15), (end, 0.1)], g=0.6)

    # the cut: a reverse swell into a soft whoosh
    s.sfx(X.reverse_swell(1.0), dawn - 1.0, 0.5, send=0.3)
    s.whoosh(dawn - 0.3, 0.8, 0.45, 400, 6000, 0.6)

    # dawn: warm major pad, a bansuri line, birds
    s.pad(dawn, end, [h(0), h(4), h(7), h(11)], g=0.75, a=2.0, r=1.5, cutoff=2400, send=0.6)
    s.melody([(dawn + 0.6, 1.4, h(12), None), (dawn + 2.1, 0.8, h(14), None), (dawn + 3.0, 1.8, h(16), h(14))], g=0.7)
    s.birds([dawn + 0.8, dawn + 2.6, dawn + 4.4])

    # the bless cue: a bell and a sparkle on the hands opening, then the final chord
    s.bell(bless, 19, 0.4, 0.0, dur=4)
    s.sparkle(bless + 0.1, 0.3, 14, 1.4)
    s.melody([(bless + 0.9, 2.6, h(19), h(16))], g=0.6)
