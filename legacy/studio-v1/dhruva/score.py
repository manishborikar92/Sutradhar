"""ध्रुव score: all synthesized (no samples). Sa = D.

Dhruva's theme is a rising bansuri phrase (Sa Re Ga Pa Ga). It is heard tender at
night, broken in Bhairavi at the palace, repeated like a mantra through the
penance, then whole and in full D major when he becomes the Pole Star.
"""

from sutradhar.studio.audio import instruments as I
from sutradhar.studio.audio import sfx as X


def compose(s, cues):
    h = s.hz
    D2, A2, D3, A3 = h(-12), h(-5), h(0), h(7)
    pal, res, tap, snow, sun, trem, dar, touch, star, pole = (cues[k] for k in ("palace", "resolve", "tapasya", "snow", "sun", "tremble", "darshan", "touch", "star", "pole"))
    end = s.duration

    # ---- S1 night: high Yaman shimmer over a low drone, the theme on bansuri, bells
    s.pad(0.0, pal + 0.8, [h(12), h(16), h(18), h(23)], g=0.75, a=1.8, r=1.2, cutoff=4200, send=0.85)
    s.pad(0.0, pal + 0.5, [D2, A2], g=0.8, a=2.0, r=1.2, cutoff=500, send=0.3)
    s.bell(0.5, 24, 0.45, -0.3)
    s.bell(2.2, 31, 0.28, 0.35)
    s.melody([(1.4, 0.7, h(12), None), (2.1, 0.6, h(14), None), (2.7, 0.7, h(16), None), (3.4, 1.4, h(19), h(16))], g=0.6, p=-0.1, send=0.7)
    s.sfx(X.reverse_swell(1.0), pal - 1.0, 0.45, send=0.3)
    s.ambience("wind", [(0, 0), (1, 0.2), (pal, 0.2), (pal + 1, 0.1), (tap, 0.08)], g=0.7)

    # ---- S2 palace: Bhairavi sorrow, sitar sighs, a soft heartbeat; resolve lifts it
    s.pad(pal, res + 0.4, [D3, h(3), h(8), h(12)], g=0.7, a=1.4, r=0.6, cutoff=1500, send=0.6)       # Dm(b6)
    s.pad(pal, res + 0.4, [h(-4), h(3)], g=0.6, a=1.4, r=0.6, cutoff=700, send=0.3)
    s.melody([(pal + 0.5, 1.6, h(12), None), (pal + 1.6, 1.4, h(13), None), (pal + 2.5, 1.5, h(15), h(13)), (pal + 3.2, 1.6, h(13), None)], instrument="sitar", g=0.55, p=0.1)
    s.heartbeat_drum(pal + 0.4, res - 0.1, 1.1, g=0.2, grow=0.02)
    s.sfx(X.heartbeat(58, 2), pal + 2.4, 0.25)
    s.music(I.drum_low(110, 42, 0.9, 0.5), res, 0.55, send=0.3)
    s.brass(res, [D2, A2, D3], 2.8, 0.45, 250, 1400, a=0.6, send=0.4)
    s.pad(res, tap + 0.6, [D3, h(5), A3, h(12)], g=0.75, a=0.8, r=0.8, cutoff=2000, send=0.5)   # Dsus4: resolve
    s.melody([(res + 1.0, 0.6, h(12), None), (res + 1.6, 0.6, h(14), None), (res + 2.2, 1.0, h(17), h(14))], g=0.55, send=0.6)
    s.whoosh(tap - 0.9, 1.1, 0.4, 250, 3000, 0.75)

    # ---- S3 penance: tanpura throughout; the theme as a mantra; rain, snow, sun
    s.drone(tap - 0.2, trem + 0.6, [A2, D3, D3, D2], g=0.7)
    for k, st in enumerate([tap + 0.8, tap + 3.8, tap + 6.8]):   # repeats a little higher each season
        o = [0, 2, 4][k]
        s.melody([(st, 0.6, h(12 + o), None), (st + 0.6, 0.5, h(14 + o), None), (st + 1.1, 0.6, h(16 + o), None), (st + 1.7, 1.1, h(19 + o), h(16 + o))], g=0.55, p=-0.15, send=0.65)
    s.pad(tap, snow + 0.4, [D3, h(3), h(7), h(10)], g=0.55, a=1.2, r=0.6, cutoff=1200, send=0.5)   # rain: Dm7
    s.thunder(tap + 0.9, 0.45, drum=False, crack=0.6)
    s.thunder(tap + 2.4, 0.3, drum=False, crack=0.4)
    s.ambience("rain", [(tap - 0.1, 0), (tap + 0.2, 0.5), (snow - 0.3, 0.5), (snow + 0.3, 0)], g=0.9)
    s.pad(snow, sun + 0.4, [h(12), h(19), h(23), h(26)], g=0.55, a=1.0, r=0.6, cutoff=5000, send=0.8)   # snow: glassy
    for k in range(6):
        s.bell(snow + 0.3 + k * 0.5, [26, 31, 28, 33, 31, 36][k], 0.15, (k % 2 - 0.5) * 0.8, dur=3)
    s.ambience("wind", [(snow - 0.3, 0.05), (snow + 0.3, 0.35), (sun - 0.2, 0.35), (sun + 0.4, 0.1), (trem, 0.05)], g=0.8)
    s.pad(sun, trem + 0.4, [D3, h(4), A3, h(11)], g=0.6, a=1.0, r=0.6, cutoff=2400, send=0.6)   # sun: Dmaj7
    s.arpeggio(sun, trem, [h(n + 12) for n in [0, 4, 7, 11, 14, 11, 7, 4]], step=0.25, g=0.32)

    # ---- S4 the worlds tremble: ostinato, growing heartbeat, rumble, build into the flash
    s.ostinato(trem, dar, [D2, h(-11), h(-14), D2], step=0.25, g=0.2)
    s.pad(trem, dar + 0.1, [D2, h(1), A2, h(8)], g=0.7, a=1.5, r=0.1, cutoff=1600, det=0.22, send=0.4)
    s.heartbeat_drum(trem + 0.5, dar - 0.3, 0.75, g=0.25, grow=0.04)
    s.sfx(X.rumble(5.5), trem, 0.55, send=0.1)
    s.ambience("roar", [(trem, 0), (trem + 2, 0.15), (dar - 0.3, 0.35), (dar + 0.1, 0)], g=0.8)
    s.build_into(dar, 2.0)

    # ---- S5 darshan: the hit in D major, a divine Yaman glow, conch on the touch, joy
    s.hit(dar, 0.9, brass_chord=[D2, D3, h(4), A3, h(12)])
    s.sparkle(dar + 0.1, 0.4, 20, 2.0)
    s.pad(dar, touch + 0.5, [D3, h(4), h(6), A3, h(16)], g=0.75, a=1.8, r=0.8, cutoff=2600, send=0.75)   # Yaman glow
    s.pad(dar + 0.5, star, [h(24), h(31)], g=0.35, a=2.0, r=1.0, cutoff=6000, det=0.3, send=0.9)      # chakra shimmer
    s.melody([(dar + 1.6, 1.2, h(19), None), (dar + 2.8, 0.9, h(18), None), (dar + 3.7, 1.6, h(16), h(18))], g=0.5, p=0.2, send=0.75)
    s.whoosh(touch - 2.2, 2.2, 0.35, 300, 2500, 0.9)          # the conch drifts down
    s.conch(touch, 0.7)
    s.sparkle(touch, 0.45, 24, 2.2)
    s.bell(touch + 0.05, 24, 0.45, 0.0, dur=6)
    s.music(I.drum_low(100, 45, 0.9, 0.4), touch, 0.4, send=0.4)
    s.pad(touch + 0.3, star + 0.6, [D2, A2, D3, h(4), A3], g=0.7, a=1.0, r=1.0, cutoff=2400, send=0.6)
    s.arpeggio(touch + 0.6, star, [h(n + 12) for n in [0, 4, 7, 12, 16, 12, 7, 4]], step=0.25, g=0.42)
    s.theka(touch + 1.1, star - 0.1, 0.25, g=0.8)
    s.duck(touch, 0.6, 0.8)

    # ---- S6 the Pole Star: rising, the lock, the theme whole in D major
    s.sfx(X.riser(pole - star - 0.4, 200, 2200), star + 0.4, 0.4)
    s.pad(star, pole + 0.4, [D3, h(4), A3, h(11), h(14)], g=0.6, a=1.5, r=0.4, cutoff=2600, send=0.7)
    s.melody([(star + 0.8, 0.5, h(12), None), (star + 1.3, 0.5, h(14), None), (star + 1.8, 0.5, h(16), None), (star + 2.3, 0.5, h(19), None),
              (star + 2.8, 1.6, h(21), h(19))], g=0.55, send=0.7)
    s.music(I.drum_low(120, 40, 1.1, 0.6), pole, 0.6, send=0.4)
    s.sfx(X.gong(72, 6.0), pole, 0.35, send=0.4)
    s.sparkle(pole, 0.5, 26, 2.4)
    s.bell(pole + 0.05, 24, 0.5, -0.2, dur=7)
    s.bell(pole + 0.6, 31, 0.3, 0.3, dur=7)
    s.drone(pole - 0.2, end - 0.4, [A2, D3, D3, D2], g=0.6)
    s.pad(pole, end, [D2, A2, D3, h(4), A3, h(14)], g=0.85, a=1.6, r=2.4, cutoff=2600, send=0.75)
    s.melody([(pole + 0.9, 0.7, h(12), None), (pole + 1.6, 0.6, h(14), None), (pole + 2.2, 0.7, h(16), None), (pole + 2.9, 2.0, h(19), h(16)),
              (pole + 5.0, 1.8, h(24), h(21))], g=0.7, p=-0.1, send=0.7)
    s.ambience("wind", [(star, 0.05), (pole, 0.12), (end, 0.05)], g=0.6)
