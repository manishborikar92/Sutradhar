"""गंगावतरण score: tanpura, bansuri, santoor, tabla, damru, brass, bells and shankh,
plus thunder, torrent, impact and river effects. All synthesized (no samples).

Key: Sa = D. Acts follow the picture: cosmos (shimmer), tapasya (drone + flute +
heartbeat), storm (ostinato + thunder), Shiva (build, impact, calm grace),
descent (santoor + tabla, D major opening), moksha (full major, flute, conch).
"""

from sutradhar.studio.audio import instruments as I
from sutradhar.studio.audio import sfx as X


def compose(s, cues):
    h = s.hz
    D2, A2, D3, F3, A3, D4 = h(-12), h(-5), h(0), h(3), h(7), h(12)
    tap, storm, shiva, imp, desc, mok = (cues[k] for k in ("tapasya", "storm", "shiva", "impact", "descent", "moksha"))

    # ---- S1 cosmos: high shimmering Dm(add9) pad over a low drone, bells
    s.pad(0.0, tap + 0.6, [h(12), h(19), h(26), h(27)], g=0.9, a=1.6, r=1.2, cutoff=5000, send=0.8)
    s.pad(0.0, storm + 0.7, [D2, A2], g=0.9, a=2.0, r=1.5, cutoff=600, send=0.3)
    s.bell(0.4, 24, 0.55, -0.3)
    s.bell(1.6, 31, 0.35, 0.4)
    s.bell(2.9, 27, 0.3, -0.1)
    s.sfx(X.reverse_swell(1.2), tap - 1.2, 0.6, send=0.3)
    s.whoosh(tap - 0.5, 0.7, 0.5, 400, 6000, 0.75)
    s.bell(tap, 19, 0.35, 0.2, dur=3)

    # ---- S2 tapasya: tanpura + bansuri, slow heartbeat drum, dissonant swell into the storm
    s.drone(tap - 0.4, desc, [A2, D3, D3, D2], g=0.75)
    s.pad(tap, storm + 0.1, [D3, A3, F3 * 2], g=0.7, a=2.2, r=0.6, cutoff=1400, send=0.5)
    s.melody([(5.8, 1.6, h(12), None), (7.5, 0.7, h(13), None), (8.2, 1.2, h(15), h(13)), (9.5, 0.6, h(13), None), (10.1, 1.6, h(12), h(13))], g=0.8, p=0.15)
    s.heartbeat_drum(tap + 2.0, storm - 0.1, 1.0, g=0.35, grow=0.05)
    s.pad(storm - 1.9, storm + 0.05, [D3, h(1), A3, h(8)], g=0.9, a=1.8, r=0.05, cutoff=2600, det=0.25, send=0.4)
    s.sfx(X.riser(1.7, 150, 1500), storm - 1.7, 0.45)
    s.sfx(X.thunder(4, 1.0, 0.5), storm - 0.6, 0.5, send=0.2)

    # ---- S3 storm: low string ostinato (D then C pedal), Bb chord, thunder + taiko on each bolt
    s.whoosh(storm - 0.3, 0.9, 0.5, 200, 3000, 0.3)
    s.ostinato(storm, shiva, [D2, h(-14)], step=0.25, g=0.22)
    s.pad(storm, shiva + 0.1, [h(-2), D3, F3, h(10)], g=0.65, a=1.0, r=0.3, cutoff=1500, send=0.5)
    for t, g in [(13.0, 1.0), (14.6, 0.9), (15.9, 1.0)]:
        s.thunder(t, 0.75 * g)
    for bt in [13.5, 14.0, 15.1, 15.5, 16.4, 16.75, 17.0]:
        s.music(I.drum_low(140, 60, 0.35, 0.4), bt, 0.4, (bt * 7 % 1) * 0.6 - 0.3, send=0.15)
    s.whoosh(14.3, 1.5, 0.6, 150, 2500, 0.8)        # torrent pours out of the vortex
    s.sfx(X.splash_hit(1.0), 15.8, 0.8, send=0.3)    # torrent hits the ground
    s.whoosh(shiva - 0.5, 0.8, 0.55, 300, 5000, 0.7)  # flash into Shiva

    # ---- S4 Shiva: build, IMPACT, the hold, then calm and grace
    s.build_into(imp, imp - shiva)
    s.brass(shiva, [h(-12), h(-5), D3], 1.8, 0.8, 200, 1500, a=1.2, send=0.3)
    s.hit(imp, 1.0, brass_chord=[h(-12), D3, A3, h(15), h(19)])
    for k, bt in enumerate([20.2, 20.65, 21.1, 21.35, 21.8, 22.25, 22.5]):
        s.music(I.drum_low(130, 45, 0.5, 0.5), bt, 0.55 - 0.04 * k, (k % 2 - 0.5) * 0.4, send=0.2)
    s.music(I.damru_roll(1.0, 14, 18), 21.0, 0.25, send=0.3)
    s.brass(22.3, [h(-14), h(-2), D3, F3], 2.8, 0.6, 500, 2500, a=0.4, send=0.45)
    s.pad(23.0, 26.2, [h(-7), h(-2), D3, h(10)], g=0.8, a=1.4, r=1.0, cutoff=2200, send=0.7)   # Gm
    s.pad(25.6, 28.8, [h(-2), F3, A3, D4], g=0.8, a=1.2, r=1.4, cutoff=2600, send=0.7)          # Bbmaj7
    s.bell(23.9, 26, 0.4, 0.3)
    s.sparkle(24.0, 0.35, 16, 1.6)
    s.melody([(24.6, 1.6, h(21), h(19)), (26.2, 1.8, h(19), None)], g=0.55, p=-0.2, send=0.7)
    s.whoosh(26.9, 1.6, 0.45, 200, 3000, 0.7)
    s.ambience("roar", [(14.3, 0), (15.6, 0.3), (17.4, 0.42), (17.6, 0.22), (19.25, 0.42), (19.4, 0.55), (21.5, 0.4), (23.5, 0.18), (25.2, 0.03), (26.5, 0)])

    # ---- S5 descent: santoor arpeggios through D, C, G/D, A7 and back; light tabla theka
    prog = [(desc, [0, 4, 7, 12, 16, 12, 7, 4]), (30.4, [-2, 2, 5, 10, 14, 10, 5, 2]), (32.8, [-5, 2, 7, 11, 14, 11, 7, 2]),
            (35.2, [-3, 1, 4, 9, 13, 9, 4, 1]), (37.0, [0, 4, 7, 12, 16, 19, 16, 12])]
    for i, (st, notes) in enumerate(prog):
        end = prog[i + 1][0] if i + 1 < len(prog) else mok + 0.4
        s.arpeggio(st, end, [h(n + 12) for n in notes], step=0.3, g=0.5)
    for (a, b, ch, att) in [(desc, 30.6, [D3, h(4), A3], 1.6), (30.4, 33.0, [h(-2), D3, F3], 0.8), (32.8, 35.4, [h(-5), D3, h(11)], 0.8), (35.2, 38.6, [h(-3), h(1), h(4)], 0.8)]:
        s.pad(a, b, ch, g=0.55, a=att, r=0.6, cutoff=1800, send=0.6)
    s.theka(desc + 1.2, mok - 0.2, 0.3)
    s.whoosh(mok - 1.2, 1.8, 0.4, 150, 2000, 0.75)
    s.ambience("babble", [(desc, 0), (29.5, 0.08), (34, 0.12), (38, 0.1), (40, 0.07), (46, 0.05), (48, 0)])

    # ---- S6 moksha: full D major, bansuri melody, conch, bells, final chord, birds
    s.drone(mok - 0.2, 46.5, [A2, D3, D3, D2], g=0.7)
    s.pad(mok, s.duration, [D2, A2, D3, h(4), A3, h(14)], g=0.85, a=2.0, r=2.4, cutoff=2400, send=0.7)
    s.melody([(38.8, 0.9, h(12), None), (39.7, 0.6, h(14), None), (40.3, 1.4, h(16), h(14)), (41.9, 0.8, h(19), None),
              (42.7, 0.7, h(21), None), (43.4, 1.6, h(19), h(21)), (45.1, 2.2, h(12), h(14))], g=0.75, p=-0.1, send=0.65)
    s.sparkle(38.9, 0.35, 18, 2.0)
    s.conch(41.2, 0.75)
    s.bell(41.7, 24, 0.45, 0.3, dur=6)
    s.bell(45.5, 19, 0.35, -0.3, dur=6)
    s.music(I.drum_low(100, 45, 0.9, 0.3), 41.2, 0.45, send=0.4)
    s.music(I.drum_low(100, 45, 0.9, 0.3), 45.1, 0.35, send=0.4)
    s.birds([39.6, 40.1, 41.9, 43.4, 44.0, 45.2])

    # ---- weather beds across the film
    s.ambience("wind", [(0, 0), (5, 0), (6.5, 0.18), (11, 0.25), (12.5, 0.5), (17.5, 0.55), (18.5, 0.12), (24, 0.05), (28, 0), (48, 0)])
    s.ambience("rain", [(12.4, 0), (12.6, 0.55), (17.3, 0.55), (17.6, 0), (48, 0)])
