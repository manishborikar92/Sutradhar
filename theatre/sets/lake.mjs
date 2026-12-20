// The forest lake at dusk: a painted sky with the moon and stars on threads, far hills, the far
// bank and its palms, the still lake, the near bank where the brothers come, and reeds in front.
// Stage units: the camera at zoom 1 sees x 0..1080, y 0..1920. The shore runs down and right.
import { W, H } from '../core/frame.mjs';
import { view } from '../stage/camera.mjs';
import { gradient, hang, moon, star, cloud, motes, glowDisc } from '../props/sky.mjs';
import { palm, reeds, lotusPad, lotusFlower, grassTuft, leafLong } from '../props/flora.mjs';
import { lake as water } from '../props/water.mjs';
import { diya, pool } from '../props/lamps.mjs';
import { INK, paint, curve } from '../rig/paint.mjs';
import { CloudBank, haze, haloRings, treeLine, rock, fernClump, godRays } from '../props/atmosphere.mjs';
import { leafHeart } from '../props/flora.mjs';
import { prng, drift, rgba, tint, clamp } from '../core/math.mjs';

export const GROUND = 1470;
export const shoreX = (y) => 960 + (y - GROUND) * 0.8 + Math.sin((y - GROUND) / 70) * 22 + Math.sin((y - GROUND) / 23) * 6;

export class Lake {
  constructor(seed = 7) {
    this.seed = seed;
    const r = prng(seed);
    this.stars = Array.from({ length: 16 }, (_, i) => ({ x: -300 + r() * 1700, y: 60 + r() * 520, s: 10 + r() * 14, len: 200 + r() * 500, i }));
    this.lotus = Array.from({ length: 16 }, () => ({ x: -200 + r() * 1700, y: 1090 + r() ** 1.3 * 360, w: 10 + r() * 14, f: r() < 0.35, a: (r() - 0.5) * 0.3 }));
    this.tufts = Array.from({ length: 26 }, () => ({ x: -500 + r() * 1500, y: GROUND + 20 + r() * 420, s: 22 + r() * 30 }));
    this.stones = Array.from({ length: 10 }, () => ({ x: -400 + r() * 1300, y: GROUND + 40 + r() * 400, w: 20 + r() * 30 }));
    this.palms = Array.from({ length: 7 }, (_, i) => ({ x: 560 + i * 170 + r() * 60, h: 160 + r() * 90 }));
    this.clouds = new CloudBank(seed + 3, { x: -700, y: -350, w: 2500, h: 1250, masses: 10 });
    this.rocks = Array.from({ length: 9 }, (_, i) => { const y = GROUND + 30 + i * 70 + r() * 30; return { x: shoreX(y) - 30 - r() * 120, y, w: 40 + r() * 60, h: 24 + r() * 30, seed: i }; });
    this.ferns = Array.from({ length: 7 }, (_, i) => ({ x: -300 + i * 150 + r() * 60, y: GROUND + 60 + r() * 120, n: 5 + Math.floor(r() * 3), len: 90 + r() * 60 }));
  }

  /**
   * mood: {dusk: 0..1 warmth of the horizon, voice: 0..1 the cold of the voice from the sky,
   * fire: 0..1 the giant's glow, gold: 0..1 Dharma's light}. layers.mid(fr) draws figures
   * between the water and the foreground; layers.far(fr) draws on the far bank.
   */
  draw(fr, t, cam, mood = {}, layers = {}) {
    const { ctx } = fr;
    const m = { dusk: 1, voice: 0, fire: 0, gold: 0, lamps: 1, ...mood };
    // sky
    view(ctx, cam, 0.05);
    const horizon = tint('#c98a52', '#ff7a3a', m.fire);
    ctx.fillStyle = gradient(ctx, 0, -400, 0, 1080, [[0, '#0c1326'], [0.45, tint('#1d2d4a', '#18233f', m.voice)], [0.8, tint('#3a4e66', '#2a3a5a', m.voice)], [1, tint(horizon, '#f6dc9a', m.gold)]]);
    ctx.fillRect(-800, -800, 2700, 1900);
    if (m.dusk > 0) {
      const g = ctx.createRadialGradient(560, 1000, 0, 560, 1000, 700);
      g.addColorStop(0, rgba(tint('#f0b060', '#ff6a2a', m.fire), 0.45 * m.dusk));
      g.addColorStop(1, rgba('#f0b060', 0));
      ctx.fillStyle = g; ctx.fillRect(-400, 300, 1900, 800);
    }
    // soft cloud banks, painted and blurred
    view(ctx, cam, 0.12);
    const q = (v) => Math.round(v * 4) / 4;
    const warm = q(Math.max(m.fire, m.gold * 0.7)), cold = q(m.voice);
    this.clouds.draw(ctx, t, [tint(tint('#9a98c2', '#f0a070', warm), '#b8c8d8', cold), tint(tint('#4d5788', '#8a4a4a', warm), '#3a4a6a', cold), tint('#1a2242', '#2a1418', warm)], 0.9);
    // hanging props
    view(ctx, cam, 0.22);
    const shiver = 1 + m.voice * 5;
    for (const s of this.stars) {
      hang(ctx, s.x, s.y, s.len, t, this.seed + s.i, (c) => {
        star(c, s.s, {});
      }, { swing: 1.6 * shiver, speed: 0.3 + m.voice * 1.4 });
      glowDisc(fr, ctx, s.x, s.y, s.s * 3, '#ffd77a', 0.6);
    }
    haloRings(ctx, 820, 330, 118, t, { alpha: 0.32 * (1 - m.fire * 0.6) });
    hang(ctx, 820, 330, 700, t, this.seed + 40, (c) => moon(c, 62, {}), { swing: 1.2 * shiver });
    glowDisc(fr, ctx, 820, 330, 260, '#f6e8c0', 0.6);
    hang(ctx, 170, 560, 640, t, this.seed + 41, (c) => cloud(c, 300, {}, '#a9a089'), { swing: 0.8 * shiver, speed: 0.2 });
    hang(ctx, 1060, 700, 760, t, this.seed + 42, (c) => cloud(c, 240, {}, '#9c947f'), { swing: 0.8 * shiver, speed: 0.22 });
    // far hills
    view(ctx, cam, 0.4);
    curve(ctx, [[-700, 1060], [-600, 930], [-300, 900], [0, 950], [300, 880], [620, 940], [900, 890], [1300, 950], [1700, 920], [1900, 1060]], true, 0.4);
    paint(ctx, tint('#2c4650', '#3a2a28', m.fire * 0.5), { }, { width: 2.6 });
    haze(ctx, -900, 2100, 880, 1010, 1070, tint(tint('#7d8ea0', '#d08a5a', m.fire), '#e8d8a8', m.gold), 0.45);
    view(ctx, cam, 0.55);
    curve(ctx, [[-700, 1060], [-500, 990], [-100, 1000], [200, 960], [500, 1000], [850, 970], [1200, 1000], [1600, 980], [1900, 1060]], true, 0.4);
    paint(ctx, tint('#1e343c', '#2a1c18', m.fire * 0.5), {}, { width: 2.6 });
    haze(ctx, -900, 2100, 940, 1030, 1070, tint(tint('#5d7080', '#b0704a', m.fire), '#d8c898', m.gold), 0.35);
    // the far bank with its palms; the giant stands here
    view(ctx, cam, 0.75);
    if (layers.behindBank) layers.behindBank(fr, 0.75);
    treeLine(ctx, -900, 2100, 1052, 120, this.seed + 8, { body: tint('#1c342f', '#2a1612', m.fire * 0.7), lit: tint(tint('#4a7a62', '#c0703a', m.fire), '#c8b070', m.gold), light: 0.55 });
    for (const p of this.palms) {
      ctx.save(); ctx.translate(p.x, 1046); palm(ctx, p.h, t, this.seed + p.x, { mono: tint('#14241f', '#2a120c', m.fire) }); ctx.restore();
    }
    ctx.beginPath(); ctx.moveTo(-800, 1050); ctx.quadraticCurveTo(400, 1030, 1900, 1046); ctx.lineTo(1900, 1080); ctx.lineTo(-800, 1080); ctx.closePath();
    paint(ctx, '#1b2e26', {}, { width: 2.4 });
    haze(ctx, -900, 2100, 990, 1062, 1110, tint(tint('#8aa0a8', '#d89060', m.fire), '#f0e0b0', m.gold), 0.4);
    if (layers.far) layers.far(fr, 0.75);
    // the lake
    view(ctx, cam, 0.92);
    water(ctx, fr, -900, 2000, 1070, 2100, t, this.seed, { top: tint(tint('#25525a', '#3a2a2a', m.fire * 0.6), '#5a6a5a', m.gold * 0.4), bottom: '#0d2128', glint: tint('#f4d08a', '#ff8a4a', m.fire), glintX: layers.glintX ?? 820, ripples: layers.ripples || [] });
    for (const L of this.lotus) {
      ctx.save(); ctx.translate(L.x, L.y); ctx.rotate(L.a);
      const sc = 0.6 + (L.y - 1070) / 380;
      ctx.scale(sc, sc);
      lotusPad(ctx, L.w * 2.2, {});
      if (L.f) { ctx.translate(0, -4); lotusFlower(ctx, L.w * 0.9, 0.8 + 0.2 * Math.sin(t * 0.5 + L.x), {}); }
      ctx.restore();
    }
    if (layers.inWater) layers.inWater(fr, 0.92);
    // the near bank, cut along the shore
    view(ctx, cam, 1);
    const shorePath = (c, dy = 0) => {
      c.moveTo(-1200, GROUND - 6 + dy);
      c.lineTo(shoreX(GROUND) - 60, GROUND - 6 + dy);
      for (let y = GROUND; y <= 2400; y += 20) c.lineTo(shoreX(y) + 10, y + dy);
    };
    ctx.beginPath();
    shorePath(ctx);
    ctx.lineTo(-1200, 2400);
    ctx.closePath();
    const eg = ctx.createLinearGradient(0, GROUND, 0, 2300);
    eg.addColorStop(0, tint('#4a4230', '#6a5a30', m.gold)); eg.addColorStop(0.25, '#332c1e'); eg.addColorStop(1, '#100c07');
    ctx.fillStyle = eg; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.stroke();
    // a lip of lighter earth along the water's edge
    ctx.beginPath();
    shorePath(ctx, 2);
    ctx.strokeStyle = rgba('#c9b27a', 0.45); ctx.lineWidth = 7; ctx.stroke();
    // a grassy lip along the water
    ctx.save();
    ctx.beginPath(); shorePath(ctx); ctx.lineTo(-1200, 2400); ctx.closePath(); ctx.clip();
    for (let y = GROUND; y < 2300; y += 14) {
      const x = shoreX(y) - 6;
      const gx = ctx.createLinearGradient(x - 90, 0, x, 0);
      gx.addColorStop(0, 'rgba(70,96,58,0)'); gx.addColorStop(1, 'rgba(70,96,58,0.55)');
      ctx.fillStyle = gx; ctx.fillRect(x - 90, y, 92, 15);
    }
    ctx.restore();
    for (const [x, y, n] of [[shoreX(GROUND) - 30, GROUND + 8, 7], [shoreX(1600) - 20, 1604, 6], [shoreX(1800) - 16, 1804, 8], [shoreX(1900) - 10, 1904, 9], [shoreX(2000) - 6, 2004, 10], [shoreX(2150), 2150, 12], [shoreX(2300), 2300, 12]]) {
      ctx.save(); ctx.translate(x, y); reeds(ctx, n, 70, 150, t, this.seed + x, {}, '#4a6a3e'); ctx.restore();
    }
    for (const s of this.stones) {
      ctx.beginPath(); ctx.ellipse(s.x, s.y, s.w, s.w * 0.45, 0, Math.PI, 0); ctx.closePath();
      paint(ctx, '#5d5446', {}, { width: 2.2 });
    }
    for (const R of this.rocks) { ctx.save(); ctx.translate(R.x, R.y); rock(ctx, R.w, R.h, this.seed + R.seed, '#6a6050', {}); ctx.restore(); }
    for (const F of this.ferns) { ctx.save(); ctx.translate(F.x, F.y); fernClump(ctx, F.n, F.len, t, this.seed + F.x, '#3f5e3a'); ctx.restore(); }
    for (const g of this.tufts) { ctx.save(); ctx.translate(g.x, g.y); grassTuft(ctx, g.s, t, this.seed + g.x, {}); ctx.restore(); }
    // lamps on the bank
    if (m.lamps > 0) {
      for (const [x, y, s] of [[60, GROUND + 70, 30], [260, GROUND + 150, 34], [-160, GROUND + 120, 32], [520, GROUND + 260, 38]]) {
        diya(fr, ctx, x, y, s, t, x, { lit: m.lamps });
      }
    }
    if (m.lamps > 0 && layers.footlights !== false) {
      for (let k = 0; k < 8; k++) diya(fr, ctx, -220 + k * 210, 2060 + (k % 2) * 26, 24, t, 300 + k, { lit: m.lamps * 0.6 });
    }
    if (layers.lightPool) {
      const [x, y, r] = layers.lightPool;
      pool(ctx, x, y, r, r * 0.3, '#ffc56a', 0.3);
    }
    if (layers.rays) { const [rx, ry, ra] = layers.rays; godRays(fr, ctx, rx, ry, { angle: ra ?? Math.PI / 2, spread: 0.8, n: 9, len: 1500, color: m.gold > 0.3 ? '#fff0c0' : m.fire > 0.3 ? '#ffb070' : '#e8e0c0', alpha: 0.16, t, seed: this.seed }); }
    if (layers.mid) layers.mid(fr, 1);
    // foreground reeds, dark and soft
    if (layers.noForeground !== true) {
      fr.sx.setTransform(1, 0, 0, 1, 0, 0);
      fr.sx.clearRect(0, 0, fr.scratch.width, fr.scratch.height);
      // the front of the stage is framed in screen space: it slides a little against the camera
      const dx = Math.max(-140, Math.min(140, -(cam.x - 700) * 0.18)), lift = Math.min(1, (cam.zoom - 1) / 1.5) * 60;
      const fg = layers.fg ?? 1;
      fr.sx.setTransform(0.5, 0, 0, 0.5, dx * 0.5, lift * 0.5);
      if (fg > 0) {
        for (const [x, y, n, w, h] of [[-40, 1990, 14, 200 * fg, 300 * fg], [1130, 2000, 12, 190 * fg, 280 * fg]]) {
          fr.sx.save(); fr.sx.translate(x, y); reeds(fr.sx, n, w, h, t, this.seed + x, { mono: '#0e0c08' }); fr.sx.restore();
        }
        for (const [x, y, n, len] of [[40, 2010, 6, 330 * fg], [1060, 2020, 5, 300 * fg]]) {
          fr.sx.save(); fr.sx.translate(x, y); fernClump(fr.sx, n, len, t, this.seed + x, '#0c0a06'); fr.sx.restore();
        }
      }
      for (let k = 0; k < (layers.canopy === false ? 0 : 14); k++) {
        const x = -60 + (k % 7) * 46 + (k > 6 ? 1040 : 0) - (k > 6 ? (k % 7) * 30 : 0), y = -40 + ((k * 37) % 120) - lift;
        fr.sx.save(); fr.sx.translate(x, y); fr.sx.rotate(Math.PI + drift(this.seed + k, t, 0.4) * 0.12 + (k % 3 - 1) * 0.3);
        leafHeart(fr.sx, 120 + (k % 4) * 18, '#0d140c', { mono: '#0d140c' }); fr.sx.restore();
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.filter = 'blur(5px)';
      ctx.drawImage(fr.scratch, 0, 0, W, H);
      ctx.restore();
    }
    // dust in the lamp light
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    motes(ctx, fr, t, this.seed + 99, { n: 34, color: m.fire > 0.3 ? '#ffb070' : '#ffe0a0' });
  }
}

export { clamp, drift };
