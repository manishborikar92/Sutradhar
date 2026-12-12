"""नीलकंठ score: all synthesized (no samples). Sa = D.

Shiva's motif is a slow descending call (Sa' Pa Ma Ga Re Sa) in Bhairav colour:
first hinted by a low conch at the ocean, it returns on bansuri when he steps
forward, strains while he drinks, and resolves into calm D major at dawn. The
churning is a tabla theka with a rope-pull ostinato; the poison is a cluster of
detuned brass, a rumble and fire-like hiss.
"""

from sutradhar.studio.audio import instruments as I
from sutradhar.studio.audio import sfx as X


def compose(s, cues):
    h = s.hz
    D2, A2, D3, A3 = h(-12), h(-5), h(0), h(7)
    churn, poison, spread, shiva, drink, throat, calm, dawn = (cues[k] for k in ("churn", "poison", "spread", "shiva", "drink", "throat", "calm", "dawn"))
    end = s.duration

    # ---- S1 night over the ocean of milk: low drone, glassy pad, distant conch, waves
    s.pad(0.0, churn + 0.8, [D2, A2, D3], g=0.75, a=2.0, r=1.2, cutoff=600, send=0.3)
    s.pad(0.4, churn + 0.6, [h(12), h(19), h(23), h(26)], g=0.5, a=2.0, r=1.2, cutoff=4200, send=0.85)
    s.bell(0.6, 24, 0.35, -0.3)
    s.melody([(1.6, 1.2, h(12), None), (2.8, 0.8, h(11), None), (3.6, 1.6, h(7), h(11))], g=0.5, p=0.1, send=0.75)
    s.conch(3.0, 0.35)
    s.ambience("wind", [(0, 0.05), (1, 0.18), (churn, 0.15), (poison, 0.0)], g=0.7)
    s.ambience("roar", [(0, 0.0), (1.0, 0.12), (churn, 0.2), (poison, 0.3)], g=0.6)   # surf
    s.whoosh(churn - 1.0, 1.2, 0.35, 200, 2500, 0.8)

    # ---- S2 the churning: theka, rope-pull ostinato, brass swells on each pull
    s.drone(churn - 0.2, poison, [A2, D3, D3, D2], g=0.6)
    s.ostinato(churn, poison, [D2, h(-9), h(-7), h(-9)], step=0.25, g=0.24)
    s.theka(churn + 0.4, poison - 0.1, 0.25, g=0.85)
    for k, tt in enumerate([churn + 0.5, churn + 2.1, churn + 3.7, churn + 5.0]):
        s.brass(tt, [D2, A2, D3], 1.3, 0.28 + 0.06 * k, 200, 1200, a=0.5, send=0.35)
        s.music(I.drum_low(100, 40, 0.8, 0.5), tt, 0.45, send=0.3)
    s.pad(churn, poison, [D3, h(3), A3, h(10)], g=0.55, a=1.0, r=0.4, cutoff=1400, send=0.5)
    s.sfx(X.rumble(6.0), churn + 0.2, 0.3, send=0.1)
    s.sfx(X.riser(1.8, 150, 1600), poison - 1.8, 0.4)
    s.sfx(X.reverse_swell(1.2), poison - 1.2, 0.45)

    # ---- S3 the halahala erupts: impact, detuned brass cluster, hiss, rumble
    s.hit(poison, 1.0, brass_chord=[D2, h(-11), h(-6), D3, h(1)])
    s.sfx(X.fire_whoosh(2.2), poison + 0.05, 0.6, send=0.3)
    s.pad(poison, shiva + 0.4, [D2, h(-11), A2, h(1), h(8)], g=0.7, a=0.6, r=0.6, cutoff=1300, det=0.3, send=0.45)
    s.sfx(X.thunder(5.0, 0.8, 0.2), poison + 0.6, 0.45, send=0.3)
    s.sfx(X.thunder(4.0, 0.6, 0.4), poison + 1.6, 0.3, send=0.3)
    s.ambience("fire", [(poison, 0), (poison + 0.4, 0.35), (spread, 0.3), (shiva, 0.1), (drink, 0.0)], g=0.8)
    s.heartbeat_drum(poison + 1.0, shiva - 0.3, 0.9, g=0.25, grow=0.03)

    # ---- S4 the poison spreads: low strings, the world withers, wind rises
    s.melody([(spread + 0.4, 1.4, h(1), None), (spread + 1.8, 1.2, h(0), None), (spread + 3.0, 1.0, h(-1), h(0))], instrument="sitar", g=0.45, p=-0.2)
    s.sfx(X.rumble(4.0), spread, 0.35, send=0.1)
    s.ambience("wind", [(spread, 0.05), (spread + 1.5, 0.35), (shiva, 0.3), (drink, 0.15)], g=0.8)
    s.whoosh(shiva - 0.6, 0.8, 0.3, 300, 2000, 0.8)

    # ---- S5 Kailash: tanpura, damru, Shiva's motif on bansuri, conch as he steps forward
    s.drone(shiva - 0.3, throat + 0.4, [A2, D3, D3, D2], g=0.7)
    s.pad(shiva, drink + 0.4, [D3, h(1), h(4), A3, h(8)], g=0.6, a=1.4, r=0.6, cutoff=1800, send=0.6)   # Bhairav colour
    s.music(I.damru_roll(1.6, 8, 24), shiva + 1.0, 0.45, send=0.3)
    s.bell(shiva + 1.1, 24, 0.4, 0.0, dur=6)
    s.conch(shiva + 2.6, 0.6)
    s.melody([(shiva + 2.0, 0.9, h(12), None), (shiva + 2.9, 0.6, h(7), None), (shiva + 3.5, 0.6, h(5), None), (shiva + 4.1, 0.9, h(4), h(5))], g=0.55, p=0.1, send=0.7)
    s.music(I.drum_low(110, 42, 1.0, 0.6), shiva + 3.2, 0.55, send=0.4)

    # ---- S6 he drinks: a long swirling whoosh, growing heartbeat and strain, then the gulp
    s.whoosh(drink + 0.4, 4.6, 0.45, 180, 1800, 0.5)
    s.sfx(X.riser(throat - drink - 0.6, 120, 900), drink + 0.4, 0.35)
    s.pad(drink, throat + 0.2, [D2, A2, h(1), h(4), h(8)], g=0.65, a=1.2, r=0.3, cutoff=1500, det=0.2, send=0.5)
    s.heartbeat_drum(drink + 0.6, throat - 0.2, 0.7, g=0.3, grow=0.05)
    s.melody([(drink + 1.6, 1.4, h(12), None), (drink + 3.0, 1.0, h(13), None), (drink + 4.0, 1.4, h(12), h(13))], instrument="sitar", g=0.45, p=0.15)
    s.ambience("drone", [(drink, 0.0), (drink + 1.0, 0.25), (throat, 0.3), (throat + 0.6, 0.0)], g=0.7)

    # ---- S7 the throat: a deep hit, blue shimmer, the motif resolving calmly
    s.hit(throat, 0.8, brass_chord=[D2, A2, D3, h(4), A3])
    s.sfx(X.gong(68, 6.0), throat + 0.05, 0.4, send=0.4)
    s.sparkle(throat + 1.0, 0.35, 18, 2.2)
    s.pad(throat + 0.2, calm + 0.6, [h(12), h(16), h(19), h(23)], g=0.45, a=1.6, r=1.0, cutoff=5000, det=0.25, send=0.9)
    s.pad(throat, calm + 0.4, [D2, A2, D3, h(4), A3], g=0.6, a=1.4, r=1.0, cutoff=1800, send=0.6)
    s.melody([(throat + 2.6, 1.0, h(12), None), (throat + 3.6, 0.7, h(7), None), (throat + 4.3, 1.4, h(4), h(5))], g=0.5, p=-0.1, send=0.75)
    s.duck(throat, 0.6, 0.8)

    # ---- S8 dawn: full D major, bansuri theme, santoor, birds, conch, a last bell
    s.drone(calm - 0.2, end - 0.3, [A2, D3, D3, D2], g=0.6)
    s.pad(calm, end, [D2, A2, D3, h(4), A3, h(14)], g=0.8, a=1.4, r=2.4, cutoff=2600, send=0.75)
    s.arpeggio(calm + 0.5, end - 1.5, [h(n + 12) for n in [0, 4, 7, 12, 14, 12, 7, 4]], step=0.3, g=0.36)
    s.melody([(calm + 1.0, 1.0, h(12), None), (calm + 2.0, 0.6, h(9), None), (calm + 2.6, 0.6, h(7), None), (calm + 3.2, 1.6, h(4), h(7)),
              (dawn + 1.6, 0.8, h(7), None), (dawn + 2.4, 0.8, h(9), None), (dawn + 3.2, 2.4, h(12), h(9))], g=0.65, p=-0.1, send=0.7)
    s.conch(dawn, 0.55)
    s.music(I.drum_low(110, 42, 1.0, 0.5), dawn, 0.5, send=0.4)
    s.sparkle(dawn, 0.35, 20, 2.0)
    s.bell(dawn + 0.1, 24, 0.45, -0.2, dur=7)
    s.bell(end - 3.0, 31, 0.3, 0.3, dur=4)
    s.birds([calm + 1.4, calm + 3.1, dawn + 1.2, dawn + 3.8], g=0.6)
    s.ambience("roar", [(calm, 0.0), (calm + 1.0, 0.15), (end, 0.1)], g=0.6)
