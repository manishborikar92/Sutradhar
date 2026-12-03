/**
 * Sutradhar Core Canvas2D Atmospheric & Architectural Primitives.
 * Preset-free building blocks for skies, stars, mountains, flora, particles, and palaces.
 */

import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  DEFAULT_HORIZON_Y,
  drawDiya,
  mixColor,
  mulberry32,
  parseHexColor,
  rgbaCss,
  wrap,
} from "./seek_runtime.js";

export function makeRidge(seed, base, amp, freq, width = CANVAS_WIDTH) {
  const r = mulberry32(seed);
  const p = [r() * 20, r() * 20, r() * 20];
  const pts = [];
  for (let x = -440; x <= width + 440; x += 10) {
    const h =
      0.56 * (1 - Math.abs(Math.sin(x * freq + p[0]))) +
      0.31 * (1 - Math.abs(Math.sin(x * freq * 2.3 + p[1]))) +
      0.13 * Math.sin(x * freq * 5.8 + p[2]);
    pts.push([x, base - amp * h]);
  }
  return pts;
}

export function createAtmosphericPools(seed = 409, width = CANVAS_WIDTH, height = CANVAS_HEIGHT) {
  const r = mulberry32(seed);
  const stars = Array.from({ length: 220 }, () => ({
    x: r() * width,
    y: r() * 1160,
    s: 0.9 + r() * 2.4,
    ph: r() * 6.28,
    tw: 0.9 + r() * 1.9,
  }));
  const clouds = Array.from({ length: 12 }, () => ({
    x: r() * 1700,
    y: 340 + r() * 640,
    s: 0.78 + r() * 1.18,
    v: 18 + r() * 26,
    d: 0.08 + r() * 0.34,
  }));
  const motes = Array.from({ length: 95 }, () => ({
    x: r() * width,
    y: r() * height,
    d: r(),
    ph: r() * 6.28,
    v: 16 + r() * 34,
  }));
  return { stars, clouds, motes };
}

export function drawSky(ctx, cTop, cMid, cBot, width = CANVAS_WIDTH, height = CANVAS_HEIGHT) {
  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, rgbaCss(cTop));
  g.addColorStop(0.55, rgbaCss(cMid));
  g.addColorStop(1, rgbaCss(cBot));
  ctx.fillStyle = g;
  ctx.fillRect(-120, -120, width + 240, height + 240);
}

export function drawMilkyWayBand(ctx, alpha, ox, oy, width = CANVAS_WIDTH) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(width * 0.5 + ox(0.03), 580 + oy(0.03));
  ctx.rotate(-0.42);
  const g = ctx.createRadialGradient(0, 0, 20, 0, 0, 620);
  g.addColorStop(0, `rgba(170, 155, 255, ${(0.14 * alpha).toFixed(3)})`);
  g.addColorStop(0.45, `rgba(210, 150, 195, ${(0.07 * alpha).toFixed(3)})`);
  g.addColorStop(1, "rgba(120, 110, 220, 0)");
  ctx.scale(1.6, 0.38);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 620, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawStars(ctx, stars, t, alpha, ox, oy) {
  if (alpha <= 0.01) return;
  ctx.save();
  for (const st of stars) {
    const a = alpha * (0.28 + 0.72 * Math.abs(Math.sin(t * st.tw + st.ph)));
    ctx.fillStyle = `rgba(255, 246, 224, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(st.x + ox(0.03), st.y + oy(0.03), st.s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawSunOrAura(ctx, sx, sy, rad, intensity, rayStrength, rayCount, t, coreCol, haloCol, midCol) {
  if (intensity <= 0.01) return;
  const g = ctx.createRadialGradient(sx, sy, 18, sx, sy, rad);
  g.addColorStop(0, rgbaCss(coreCol, intensity));
  g.addColorStop(0.32, rgbaCss(haloCol, intensity * 0.56));
  g.addColorStop(0.7, rgbaCss(midCol, intensity * 0.22));
  g.addColorStop(1, rgbaCss(midCol, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, rad, 0, Math.PI * 2);
  ctx.fill();

  if (rayStrength > 0.008 && rayCount > 0) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = rgbaCss(coreCol, rayStrength * intensity);
    const step = (Math.PI * 2) / rayCount;
    for (let i = 0; i < rayCount; i++) {
      ctx.rotate(step + Math.sin(t * 0.55 + i) * 0.008);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(1950, -108);
      ctx.lineTo(1950, 108);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

export function drawClouds(ctx, clouds, t, ox, oy, col, baseAlpha, width = CANVAS_WIDTH) {
  for (const c of clouds) {
    const cx = wrap(c.x + t * c.v, width + 760) - 380 + ox(c.d);
    const cy = c.y + oy(c.d);
    for (const [dx, dy, rx, ry] of [
      [-110, 10, 125, 52],
      [-48, -18, 112, 62],
      [14, -32, 134, 72],
      [78, -8, 112, 56],
      [134, 14, 102, 44],
    ]) {
      ctx.save();
      ctx.translate(cx + dx * c.s, cy + dy * c.s);
      ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx * c.s);
      g.addColorStop(0, rgbaCss(col, baseAlpha));
      g.addColorStop(1, rgbaCss(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx * c.s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

export function drawRidges(ctx, layers, ox, oy, p, hazeCol, height = CANVAS_HEIGHT) {
  for (const l of layers) {
    const x0 = ox(l.d);
    const y0 = oy(l.d);
    const col = mixColor(l.n, l.w, p);
    ctx.beginPath();
    ctx.moveTo(l.pts[0][0] + x0, height + 500);
    for (const [px, py] of l.pts) ctx.lineTo(px + x0, py + y0);
    ctx.lineTo(l.pts[l.pts.length - 1][0] + x0, height + 500);
    ctx.closePath();
    const lg = ctx.createLinearGradient(0, l.b - l.a + y0, 0, l.b - l.a + y0 + 420);
    lg.addColorStop(0, rgbaCss(col));
    lg.addColorStop(1, rgbaCss(mixColor(col, hazeCol, l.fog)));
    ctx.fillStyle = lg;
    ctx.fill();

    ctx.strokeStyle = `rgba(255, 236, 210, ${(0.14 + 0.16 * p).toFixed(3)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < l.pts.length; i++) {
      if (i === 0) ctx.moveTo(l.pts[i][0] + x0, l.pts[i][1] + y0);
      else ctx.lineTo(l.pts[i][0] + x0, l.pts[i][1] + y0);
    }
    ctx.stroke();
  }
}

export function drawBirdFlock(ctx, t, ox, oy, col = "rgba(42, 24, 52, 0.72)", width = CANVAS_WIDTH) {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = 4.0;
  ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    const bx = width + 180 - ((t * 115 + i * 74) % (width + 420)) + ox(0.24);
    const by = 480 + Math.abs(i - 2.5) * 30 + Math.sin(t * 1.4 + i * 0.5) * 22 + oy(0.24);
    const flap = Math.sin(t * 9.2 + i * 0.8) * 14;
    ctx.beginPath();
    ctx.moveTo(bx - 22, by + flap * 0.45);
    ctx.quadraticCurveTo(bx - 9, by - 11 - flap, bx, by);
    ctx.quadraticCurveTo(bx + 9, by - 11 - flap, bx + 22, by + flap * 0.45);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawPine(ctx, x, y, h, t, col) {
  ctx.save();
  ctx.fillStyle = col;
  ctx.beginPath();
  const n = 8;
  const w = h * 0.21;
  for (let i = 0; i < n; i++) {
    const f = i / n;
    const ty = y - h * f * 0.92;
    const tw = w * (1 - f * 0.78);
    const sx = Math.sin(t * 1.3 + x * 0.01) * 14 * f * f;
    ctx.moveTo(x - tw + sx * 0.5, ty);
    ctx.lineTo(x + sx, ty - h * 0.21);
    ctx.lineTo(x + tw + sx * 0.5, ty);
  }
  ctx.fill();
  ctx.fillRect(x - 6, y - 32, 12, 68);
  ctx.restore();
}

export function drawFloraSway(ctx, x0, x1, baseY, t, col, step = 16) {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  for (let gx = x0; gx < x1; gx += step) {
    const gh = 24 + ((gx * 7) % 22);
    const sw = Math.sin(t * 2.2 + gx * 0.05) * 10 + 5;
    ctx.beginPath();
    ctx.moveTo(gx, baseY);
    ctx.quadraticCurveTo(gx + sw * 0.3, baseY - gh * 0.6, gx + sw, baseY - gh);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawMotes(ctx, motes, t, col, alphaScale, ox, oy, width = CANVAS_WIDTH, height = CANVAS_HEIGHT) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const q of motes) {
    const mx = wrap(q.x + Math.sin(t * 0.72 + q.ph) * 46, width + 220) - 110 + ox(0.3 + q.d * 0.9);
    const my = wrap(q.y - t * q.v * (0.65 + q.d), height + 220) - 110 + oy(0.3 + q.d * 0.9);
    const a = (0.24 + 0.56 * Math.abs(Math.sin(t * 1.7 + q.ph))) * (0.55 + 0.45 * q.d) * alphaScale;
    const rad = 1.6 + q.d * 4.4;
    ctx.fillStyle = rgbaCss(col, a * 0.22);
    ctx.beginPath();
    ctx.arc(mx, my, rad * 4.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgbaCss(col, a);
    ctx.beginPath();
    ctx.arc(mx, my, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawFireEmbersAndSmoke(ctx, motes, t, ox, oy, width = CANVAS_WIDTH, height = CANVAS_HEIGHT) {
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const sx = wrap(i * 190 + t * (28 + (i % 3) * 11), width + 420) - 210 + ox(0.25);
    const sy = 360 + (i % 4) * 180 + Math.sin(t * 0.9 + i * 1.7) * 28 + oy(0.2);
    const rx = 180 + (i % 3) * 45;
    const ry = 68 + (i % 2) * 24;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(1, ry / rx);
    const sg = ctx.createRadialGradient(0, 0, 8, 0, 0, rx);
    sg.addColorStop(0, "rgba(38, 14, 12, 0.34)");
    sg.addColorStop(0.55, "rgba(72, 22, 14, 0.16)");
    sg.addColorStop(1, "rgba(24, 8, 8, 0)");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < motes.length; i++) {
    const q = motes[i];
    const ex = wrap(q.x + Math.sin(t * 1.45 + q.ph) * 62, width + 180) - 90 + ox(0.4 + q.d * 0.8);
    const ey = wrap(q.y - t * (q.v * 1.9 + 42) * (0.7 + q.d * 0.8), height + 200) - 100 + oy(0.4 + q.d * 0.8);
    const flicker = 0.45 + 0.55 * Math.abs(Math.sin(t * 4.2 + q.ph));
    const rad = 2.0 + q.d * 4.2;
    ctx.fillStyle = `rgba(255, 112, 36, ${(0.24 * flicker).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(ex, ey, rad * 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 214, 108, ${(0.78 * flicker).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(ex, ey, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawCosmicGrid(
  ctx,
  spacing = 60,
  color = "rgba(92, 182, 255, 0.08)",
  width = CANVAS_WIDTH,
  height = CANVAS_HEIGHT
) {
  const step = Math.max(24, Number(spacing) || 60);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  for (let x = 0; x <= width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y <= height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  for (const r of [240, 400, 560]) {
    ctx.beginPath();
    ctx.arc(width * 0.5, 680, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawPalaceInterior(ctx, opts = {}) {
  const wallTop = opts.wallTop ?? "#3B162C";
  const wallBot = opts.wallBot ?? "#5E233A";
  const dadoTop = opts.dadoTop ?? "#3D1824";
  const floorColA = opts.floorColA ?? "#7C4C30";
  const floorColB = opts.floorColB ?? "#4A2B1C";
  const panOffsetX = Number(opts.panOffsetX ?? 0);
  const t = Number(opts.t ?? 0);
  const hasDiyas = opts.hasDiyas ?? true;
  const archivalMode = Boolean(opts.archivalMode);
  const horizonY = Number(opts.horizonY ?? DEFAULT_HORIZON_Y);
  const width = Number(opts.width ?? CANVAS_WIDTH);
  const height = Number(opts.height ?? CANVAS_HEIGHT);

  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, wallTop);
  sky.addColorStop(1, wallBot);
  ctx.fillStyle = sky;
  ctx.fillRect(-120, -120, width + 240, horizonY + 120);

  ctx.save();
  ctx.translate(panOffsetX * 0.45, 0);
  const dadoY = horizonY - 250;
  ctx.fillStyle = dadoTop;
  ctx.fillRect(-500, dadoY, width + 1600, horizonY - dadoY);
  ctx.strokeStyle = "rgba(246, 196, 83, 0.36)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-500, dadoY);
  ctx.lineTo(width + 1100, dadoY);
  ctx.stroke();

  for (let x = -440; x < width + 1100; x += 220) {
    ctx.strokeStyle = "rgba(246, 196, 83, 0.22)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 22, dadoY + 24, 176, 198);
    ctx.strokeRect(x + 34, dadoY + 36, 152, 174);
  }

  if (archivalMode) {
    for (let ax = -180; ax < width + 780; ax += 360) {
      ctx.fillStyle = "rgba(18, 10, 8, 0.42)";
      ctx.strokeStyle = "rgba(230, 178, 69, 0.34)";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(ax, dadoY);
      ctx.lineTo(ax, dadoY - 340);
      ctx.arc(ax + 110, dadoY - 340, 110, Math.PI, 0, false);
      ctx.lineTo(ax + 220, dadoY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (const sy of [dadoY - 95, dadoY - 195, dadoY - 295]) {
        ctx.fillStyle = "rgba(164, 102, 48, 0.48)";
        ctx.fillRect(ax + 18, sy, 184, 10);
      }
    }
  }

  for (let px = -120; px <= width + 980; px += 460) {
    const pg = ctx.createLinearGradient(px, 0, px + 68, 0);
    pg.addColorStop(0, "rgba(255, 212, 128, 0.22)");
    pg.addColorStop(0.5, "rgba(255, 232, 176, 0.34)");
    pg.addColorStop(1, "rgba(70, 42, 22, 0.40)");
    ctx.fillStyle = pg;
    ctx.fillRect(px, 120, 68, horizonY - 120);
    ctx.fillStyle = "rgba(246, 196, 83, 0.56)";
    ctx.fillRect(px - 10, horizonY - 26, 88, 26);
  }

  if (hasDiyas) {
    for (let dx = -180; dx <= width + 860; dx += 145) {
      drawDiya(ctx, dx, dadoY - 6, t, { phase: dx });
    }
  }
  ctx.restore();

  const fg = ctx.createLinearGradient(0, horizonY, 0, height);
  fg.addColorStop(0, floorColA);
  fg.addColorStop(0.28, floorColB);
  fg.addColorStop(1, "#140B09");
  ctx.fillStyle = fg;
  ctx.fillRect(-120, horizonY, width + 240, height - horizonY + 120);
  ctx.fillStyle = "#E6B245";
  ctx.fillRect(-120, horizonY - 5, width + 240, 8);

  ctx.save();
  ctx.strokeStyle = "rgba(0, 0, 0, 0.28)";
  ctx.lineWidth = 2.2;
  for (let i = -9; i <= 9; i++) {
    const topX = width * 0.5 + i * 54 + panOffsetX * 0.45;
    const botX = width * 0.5 + i * 205 + panOffsetX * 0.9;
    ctx.beginPath();
    ctx.moveTo(topX, horizonY + 3);
    ctx.lineTo(botX, height);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawColonnadePillar(ctx, x, floorY = DEFAULT_HORIZON_Y, topY = 0, width = 74) {
  ctx.save();
  ctx.fillStyle = "rgba(8, 6, 14, 0.45)";
  ctx.beginPath();
  ctx.ellipse(x, floorY, width * 0.92, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  const hw = width * 0.5;
  ctx.fillStyle = "#D49B38";
  ctx.fillRect(x - hw, topY, width, floorY - 31 - topY);
  ctx.fillStyle = "#E6B552";
  ctx.strokeStyle = "#482210";
  ctx.lineWidth = 2.6;
  ctx.fillRect(x - hw - 15, floorY - 40, width + 30, 20);
  ctx.strokeRect(x - hw - 15, floorY - 40, width + 30, 20);
  ctx.fillRect(x - hw - 25, floorY - 20, width + 50, 20);
  ctx.strokeRect(x - hw - 25, floorY - 20, width + 50, 20);
  ctx.restore();
}

export function drawSteppedDais(ctx, x, floorY, w = 390, h = 98, opts = {}) {
  const { bodyCol = "#484870", borderCol = "#F6C453", cushion = false } = opts;
  ctx.save();
  ctx.translate(x, floorY);
  ctx.fillStyle = "rgba(6, 5, 16, 0.44)";
  ctx.beginPath();
  ctx.ellipse(0, 2, w * 0.54, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = bodyCol;
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.roundRect(-w * 0.5, -h * 0.42, w, h * 0.42, 10);
  ctx.roundRect(-w * 0.4, -h, w * 0.8, h * 0.6, 10);
  ctx.fill();
  ctx.stroke();
  if (cushion) {
    ctx.fillStyle = "#B83562";
    ctx.beginPath();
    ctx.ellipse(0, -h - 6, w * 0.24, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
