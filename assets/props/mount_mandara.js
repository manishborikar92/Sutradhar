/**
 * Standalone procedural Canvas2D asset: Mount Mandara cosmic churning peak.
 */

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function parseHexColor(hex) {
  const clean = String(hex).replace("#", "");
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  const num = parseInt(clean.slice(0, 6), 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixRgb(a, b, k) {
  const t = clamp(k, 0, 1);
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function rgba(c, alpha = 1) {
  return `rgba(${c[0]},${c[1]},${c[2]},${clamp(alpha, 0, 1).toFixed(3)})`;
}

export function draw(ctx, opts = {}, _t = 0) {
  const x = Number(opts.x ?? 540);
  const y = Number(opts.y ?? 980);
  const erupt = clamp(Number(opts.erupt ?? 0), 0, 1);
  const scale = Number(opts.scale ?? 1.0);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const mg = ctx.createLinearGradient(-190, -470, 190, 130);
  mg.addColorStop(0, rgba(mixRgb(parseHexColor("#6C589C"), parseHexColor("#26584C"), erupt)));
  mg.addColorStop(0.65, rgba(mixRgb(parseHexColor("#3A3264"), parseHexColor("#163A34"), erupt)));
  mg.addColorStop(1, "#121830");
  ctx.fillStyle = mg;
  ctx.strokeStyle = rgba(mixRgb(parseHexColor("#E8B954"), parseHexColor("#42F59B"), erupt));
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-210, 130);
  ctx.lineTo(-162, -90);
  ctx.lineTo(-132, -230);
  ctx.lineTo(-92, -335);
  ctx.lineTo(-34, -445);
  ctx.lineTo(18, -462);
  ctx.lineTo(68, -372);
  ctx.lineTo(118, -255);
  ctx.lineTo(156, -110);
  ctx.lineTo(212, 130);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "rgba(12, 14, 34, 0.34)";
  ctx.beginPath();
  ctx.moveTo(-6, -456);
  ctx.lineTo(-34, -445);
  ctx.lineTo(-132, -230);
  ctx.lineTo(-210, 130);
  ctx.lineTo(-15, 130);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
  ctx.lineWidth = 4.0;
  ctx.beginPath();
  ctx.moveTo(32, -340);
  ctx.quadraticCurveTo(54, -180, 68, 45);
  ctx.stroke();
  ctx.restore();
}
