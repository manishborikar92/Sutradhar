"""काकुद्मी score: all synthesized (no samples). Sa = D.

A royal theme on sitar and bansuri in Khamaj (Sa Ga Ma Pa Ni(b) Dha Pa) for the
king. Brahmaloka is a slow, shining Yaman with santoor and a gandharva melody
that seems to stand still. Then a ticking pulse that speeds up as ages race by
on Earth, and an empty, slowed-down echo of the royal theme when he returns.
"""

from sutradhar.studio.audio import instruments as I
from sutradhar.studio.audio import sfx as X


def compose(s, cues):
    h = s.hz
    D2, A2, D3, A3 = h(-12), h(-5), h(0), h(7)
    jour, brahm, mom, ages, ret, real = (cues[k] for k in ("journey", "brahmaloka", "moment", "ages", "ret", "realize"))
    end = s.duration

    # ---- S1 the palace: tanpura, the royal theme, lamp bells, crickets of wind
    s.drone(0.0, jour + 0.4, [A2, D3, D3, D2], g=0.6)
    s.pad(0.0, jour + 0.6, [D2, A2, D3, h(4)], g=0.6, a=1.8, r=0.8, cutoff=900, send=0.4)
    s.melody([(0.9, 0.5, h(12), None), (1.4, 0.5, h(16), None), (1.9, 0.5, h(17), None), (2.4, 1.0, h(19), h(17)),
              (3.5, 0.5, h(22), None), (4.0, 1.2, h(21), h(22))], instrument="sitar", g=0.55, p=-0.1)
    s.bell(0.6, 24, 0.3, 0.3)
    s.music(I.drum_low(110, 44, 0.8, 0.4), 2.4, 0.35, send=0.3)
    s.pad(3.2, jour + 0.4, [h(12), h(16), h(19), h(24)], g=0.4, a=1.6, r=0.6, cutoff=4500, send=0.85)   # the beam
    s.sfx(X.reverse_swell(1.4), jour - 1.4, 0.45)
    s.ambience("wind", [(0, 0.05), (1, 0.12), (jour, 0.1)], g=0.6)

    # ---- S2 the journey: riser, wind rushing, then the warp of stars
    s.whoosh(jour, 2.2, 0.5, 200, 2500, 0.6)
    s.ambience("wind", [(jour, 0.15), (jour + 1.2, 0.45), (jour + 2.4, 0.2), (brahm, 0.0)], g=0.9)
    s.sfx(X.riser(brahm - jour - 0.6, 180, 2600), jour + 0.4, 0.45)
    s.pad(jour, brahm + 0.4, [D3, h(4), A3, h(11), h(14)], g=0.6, a=1.4, r=0.6, cutoff=2400, send=0.7)
    s.arpeggio(jour + 1.6, brahm - 0.2, [h(n + 12) for n in [0, 4, 7, 11, 14, 11, 7, 4]], step=0.2, g=0.3)
    s.sparkle(jour + 2.2, 0.3, 18, 2.0)
    s.melody([(jour + 2.6, 0.6, h(12), None), (jour + 3.2, 0.6, h(16), None), (jour + 3.8, 1.4, h(19), h(16))], g=0.5, send=0.75)

    # ---- S3 Brahmaloka: shining Yaman, santoor, gandharva song that seems to stand still
    s.hit(brahm, 0.6, brass_chord=[D2, A2, D3, h(4), A3])
    s.conch(brahm + 0.2, 0.5)
    s.pad(brahm, mom + 0.6, [D3, h(4), h(6), A3, h(11), h(16)], g=0.7, a=1.6, r=1.0, cutoff=3000, send=0.85)
    s.pad(brahm + 0.6, mom, [h(24), h(31)], g=0.3, a=2.0, r=1.0, cutoff=6000, det=0.3, send=0.9)
    s.arpeggio(brahm + 0.8, mom - 0.2, [h(n + 12) for n in [0, 4, 6, 7, 11, 7, 6, 4]], step=0.35, g=0.34)
    s.melody([(brahm + 1.2, 1.4, h(19), None), (brahm + 2.6, 0.8, h(18), None), (brahm + 3.4, 1.0, h(16), None), (brahm + 4.4, 2.2, h(18), h(16))], g=0.55, p=0.2, send=0.8)
    for k in range(5):
        s.bell(brahm + 0.6 + k * 1.3, [24, 28, 31, 30, 28][k], 0.18, (k % 2 - 0.5) * 0.8, dur=4)
    s.theka(brahm + 1.0, mom - 0.3, 0.42, g=0.45)   # a slow, distant tabla

    # ---- S4 the moment: everything holds still; a low gong under Brahma's words
    s.sfx(X.gong(66, 6.0), mom + 0.1, 0.4, send=0.5)
    s.pad(mom, ages + 0.3, [D2, A2, D3, h(5), h(10)], g=0.6, a=0.8, r=0.4, cutoff=1500, send=0.6)
    s.heartbeat_drum(mom + 0.8, ages - 0.2, 0.85, g=0.3, grow=0.06)
    s.sfx(X.heartbeat(64, 3), mom + 1.2, 0.3)
    s.build_into(ages, 1.4, damru=False, g=0.6)

    # ---- S5 the ages: a ticking pulse that speeds up, rising ostinato, rumble, whooshes per era
    t, step = ages, 0.5
    while t < ret - 0.3:
        s.music(I.tabla_tin(1200), t, 0.22, p=0.3, send=0.2)
        t += step
        step = max(0.09, step * 0.93)
    s.ostinato(ages, ret - 0.2, [D2, h(-9), h(-7), h(-5)], step=0.2, g=0.24)
    s.pad(ages, ret, [D2, A2, D3, h(5), A3, h(10)], g=0.6, a=1.0, r=0.2, cutoff=1800, det=0.25, send=0.5)
    s.sfx(X.riser(ret - ages - 0.4, 120, 3200), ages, 0.4)
    s.sfx(X.rumble(8.0), ages, 0.3, send=0.1)
    for era in range(3):
        e0 = ages + 0.6 + era * 1.9
        s.whoosh(e0, 0.7, 0.3, 300, 2000, 0.7)
        s.music(I.drum_low(100, 40, 0.8, 0.5), e0 + 0.6, 0.35, send=0.3)
        s.sfx(X.impact(0.5), e0 + 1.4, 0.25, send=0.3)
    s.ambience("babble", [(ages, 0), (ages + 1, 0.1), (ret - 1, 0.1), (ret, 0.0)], g=0.6)

    # ---- S6 the return: a hush, wind over ruins, the royal theme slow and broken
    s.hit(ret, 0.5, duck=True)
    s.ambience("wind", [(ret, 0.05), (ret + 1, 0.35), (real, 0.25), (end, 0.1)], g=0.8)
    s.pad(ret, real + 0.6, [D2, A2, D3, h(3), h(10)], g=0.55, a=1.6, r=0.8, cutoff=1000, send=0.6)
    s.melody([(ret + 1.6, 1.0, h(12), None), (ret + 2.6, 1.0, h(15), None), (ret + 3.6, 1.0, h(17), None), (ret + 4.6, 1.8, h(19), h(17))], instrument="sitar", g=0.45, p=0.15)
    s.birds([ret + 2.2, ret + 4.8], g=0.4)

    # ---- S7 understanding: tanpura, the theme whole on bansuri, a last bell
    s.drone(real - 0.2, end - 0.3, [A2, D3, D3, D2], g=0.6)
    s.pad(real, end, [D2, A2, D3, h(4), A3, h(14)], g=0.75, a=1.6, r=2.4, cutoff=2400, send=0.75)
    s.melody([(real + 1.4, 0.6, h(12), None), (real + 2.0, 0.6, h(16), None), (real + 2.6, 0.6, h(17), None), (real + 3.2, 1.4, h(19), h(17)),
              (real + 4.8, 0.8, h(17), None), (real + 5.6, 2.4, h(12), h(14))], g=0.6, p=-0.1, send=0.75)
    s.bell(real + 2.0, 24, 0.4, 0.0, dur=7)
    s.sfx(X.gong(72, 6.0), real + 2.0, 0.25, send=0.5)
    s.pad(real + 2.0, end, [h(24), h(31)], g=0.25, a=2.0, r=1.5, cutoff=6000, det=0.3, send=0.9)
