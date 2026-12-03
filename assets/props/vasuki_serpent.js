/**
 * Standalone procedural Canvas2D asset: Vasuki serpent coiled around Mandara with 5-headed cobra hood.
 */

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function drawGlow(ctx, x, y, r0, r1, color) {
  const g = ctx.createRadialGradient(x, y, Math.max(0.5, r0), x, y, Math.max(1, r1));
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(1, r1), 0, Math.PI * 2);
  ctx.fill();
}

export function draw(ctx, opts = {}, t = 0) {
  const erupt = Number(opts.erupt ?? 0);
  const churnOsc = Number(opts.churnOsc ?? Math.sin(t * 3.8) * 18);
  const layer = opts.layer ?? "front";
  const x = opts.x ?? null;
  const y = opts.y ?? null;
  const scale = Number(opts.scale ?? 1.0);

  ctx.save();
  if (x !== null && y !== null) {
    ctx.translate(Number(x), Number(y));
    if (scale !== 1.0) ctx.scale(scale, scale);
  }

  const ink = "#180D14";
  const scaleTop = erupt > 0.4 ? "#1E926B" : "#256E5E";
  const scaleMid = erupt > 0.4 ? "#2FC28C" : "#34947D";
  const scaleHi = erupt > 0.4 ? "#8BFFCE" : "#8EEAD0";
  const bellyCream = erupt > 0.4 ? "#A8E8C0" : "#E8CA7A";

  function drawContinuousRibbon(pts, r0, r1) {
    const topSide = [];
    const botSide = [];
    let minY = 9999;
    let maxY = -9999;
    let maxR = 0;

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const dx = next[0] - prev[0];
      const dy = next[1] - prev[1];
      const len = Math.max(1, Math.hypot(dx, dy));
      let nx = -dy / len;
      let ny = dx / len;
      if (ny > 0) {
        nx = -nx;
        ny = -ny;
      }
      const r = lerp(r0, r1, i / (pts.length - 1));
      topSide.push([p[0] + nx * r, p[1] + ny * r]);
      botSide.push([p[0] - nx * r, p[1] - ny * r]);
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
      if (r > maxR) maxR = r;
    }

    ctx.beginPath();
    ctx.moveTo(topSide[0][0], topSide[0][1]);
    for (let i = 1; i < topSide.length; i++) ctx.lineTo(topSide[i][0], topSide[i][1]);
    for (let i = botSide.length - 1; i >= 0; i--) ctx.lineTo(botSide[i][0], botSide[i][1]);
    ctx.closePath();

    const bodyG = ctx.createLinearGradient(0, minY - maxR, 0, maxY + maxR);
    bodyG.addColorStop(0, scaleMid);
    bodyG.addColorStop(0.55, scaleTop);
    bodyG.addColorStop(1, "#12483A");
    ctx.fillStyle = bodyG;
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = bellyCream;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const mx = lerp(topSide[i][0], botSide[i][0], 0.64);
      const my = lerp(topSide[i][1], botSide[i][1], 0.64);
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    }
    for (let i = botSide.length - 1; i >= 0; i--) ctx.lineTo(botSide[i][0], botSide[i][1]);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(18, 42, 34, 0.44)";
    ctx.lineWidth = 1.8;
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i];
      const r = lerp(r0, r1, i / (pts.length - 1));
      ctx.beginPath();
      ctx.moveTo(p[0] - 10, p[1] - r);
      ctx.lineTo(p[0] + 10, p[1] + r * 0.35);
      ctx.moveTo(p[0] + 10, p[1] - r);
      ctx.lineTo(p[0] - 10, p[1] + r * 0.35);
      ctx.stroke();
      ctx.fillStyle = scaleHi;
      ctx.beginPath();
      ctx.ellipse(p[0], p[1] - r * 0.55, 5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.0;
    ctx.stroke();
  }

  function sampleQuad(x0, y0, cx, cy, x1, y1, steps = 22) {
    const out = [];
    for (let i = 0; i <= steps; i++) {
      const s = i / steps;
      const is = 1 - s;
      out.push([is * is * x0 + 2 * is * s * cx + s * s * x1, is * is * y0 + 2 * is * s * cy + s * s * y1]);
    }
    return out;
  }

  const coilSpec = [
    { ry: -260, rw: 148 },
    { ry: -160, rw: 170 },
    { ry: -60, rw: 194 },
  ];

  if (layer === "back" || layer === "both") {
    for (const { ry, rw } of coilSpec) {
      drawContinuousRibbon(sampleQuad(-rw, ry - 4, 0, ry - 42, rw, ry - 4, 18), 18, 18);
    }
    if (layer === "back") {
      ctx.restore();
      return;
    }
  }

  for (const ring of [0, 2]) {
    const { ry, rw } = coilSpec[ring];
    drawContinuousRibbon(sampleQuad(-rw, ry - 6, 0, ry + 36, rw, ry - 6, 20), 20, 20);
  }

  const tailIn = sampleQuad(495, -132 + churnOsc * 0.5, 420, -92, 335, -96 - churnOsc * 0.45, 16);
  const rightSpan = sampleQuad(335, -96 - churnOsc * 0.45, 224, -102, 168, -162, 16);
  const frontCenter = sampleQuad(168, -162, 0, -112, -168, -162, 22);
  const leftSpan = sampleQuad(-168, -162, -220, -100, -325, -98 + churnOsc * 0.45, 16);
  const hoodUp = sampleQuad(-325, -98 + churnOsc * 0.45, -432, -102, -412, -276 - churnOsc * 0.4, 16);
  drawContinuousRibbon(
    [...tailIn, ...rightSpan.slice(1), ...frontCenter.slice(1), ...leftSpan.slice(1), ...hoodUp.slice(1)],
    7,
    25
  );

  ctx.save();
  ctx.translate(-412, -276 - churnOsc * 0.4);
  for (let sm = 0; sm < 5; sm++) {
    const sx = -45 - sm * 16;
    const sy = -45 + Math.sin(t * 5 + sm) * 16;
    drawGlow(ctx, sx, sy, 6, 56, erupt > 0.35 ? "rgba(42, 245, 162, 0.50)" : "rgba(255, 126, 48, 0.44)");
  }
  for (let h = -2; h <= 2; h++) {
    ctx.save();
    ctx.rotate(h * 0.25 - 0.16 + Math.sin(t * 3.5 + h) * 0.05);
    const hy = -72 + Math.abs(h) * 15;
    const hx = h * 20;
    const hg = ctx.createLinearGradient(hx - 26, hy - 38, hx + 26, hy + 20);
    hg.addColorStop(0, scaleHi);
    hg.addColorStop(0.45, scaleTop);
    hg.addColorStop(1, "#0B2C25");
    ctx.fillStyle = hg;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.bezierCurveTo(hx - 36, hy + 12, hx - 34, hy - 34, hx, hy - 48);
    ctx.bezierCurveTo(hx + 34, hy - 34, hx + 36, hy + 12, 0, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = bellyCream;
    ctx.lineWidth = 2.2;
    for (const gy of [-18, -8, 2]) {
      ctx.beginPath();
      ctx.moveTo(hx - 13, hy + gy);
      ctx.quadraticCurveTo(hx, hy + gy + 5, hx + 13, hy + gy);
      ctx.stroke();
    }

    ctx.fillStyle = "#FFD452";
    ctx.beginPath();
    ctx.arc(hx, hy - 38, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = scaleTop;
    ctx.strokeStyle = ink;
    ctx.beginPath();
    ctx.ellipse(hx - 5, hy - 26, 16, 11, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = erupt > 0.4 ? "#5EF7BA" : "#FF9F1C";
    ctx.beginPath();
    ctx.arc(hx - 9, hy - 30, 3.2, 0, Math.PI * 2);
    ctx.fill();

    if (h === 0 || Math.abs(h) === 1) {
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.moveTo(hx - 15, hy - 22);
      ctx.lineTo(hx - 19, hy - 14);
      ctx.lineTo(hx - 11, hy - 18);
      ctx.fill();
      ctx.strokeStyle = "#FF3B4E";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(hx - 18, hy - 22);
      ctx.lineTo(hx - 30, hy - 18);
      ctx.lineTo(hx - 36, hy - 23);
      ctx.moveTo(hx - 30, hy - 18);
      ctx.lineTo(hx - 37, hy - 13);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
  ctx.restore();
}
