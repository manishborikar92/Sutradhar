/**
 * Standalone procedural Canvas2D asset: Bhagiratha / Ganga Descent flowing spline currents.
 */

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function easeOutCubic(t) {
  const k = clamp(t, 0, 1);
  return 1 - (1 - k) ** 3;
}

export function draw(ctx, opts = {}, t = 0) {
  const stage = Number(opts.stage ?? 1);
  const reach = easeOutCubic(clamp(opts.progress ?? opts._revealProgress ?? 1, 0, 1));
  const scale = Number(opts.scale ?? 1);
  ctx.save();
  ctx.translate(opts.x ?? 540, opts.y ?? 570);
  ctx.scale(scale, scale);

  const drawCurrent = (points, width, phase, perspective = false) => {
    const pointAt = (u) => {
      const v = 1 - u;
      const weights = [v ** 3, 3 * v * v * u, 3 * v * u * u, u ** 3];
      return points.reduce(
        ([x, y], [px, py], i) => [x + weights[i] * px, y + weights[i] * py],
        [0, 0]
      );
    };

    const left = [];
    const right = [];
    for (let i = 0; i <= 32; i++) {
      const u = (reach * i) / 32;
      const [x, y] = pointAt(u);
      const [ax, ay] = pointAt(u - 0.003);
      const [bx, by] = pointAt(u + 0.003);
      const length = Math.max(0.001, Math.hypot(bx - ax, by - ay));
      const nx = (ay - by) / length;
      const ny = (bx - ax) / length;
      const wave = Math.sin(u * 24 - t * 8 + phase);
      const taper = perspective ? 0.06 + 0.57 * u : 0.22 + 0.28 * Math.sin(Math.PI * u);
      const half = width * (taper + 0.035 * wave);
      left.push([x + nx * half, y + ny * half]);
      right.push([x - nx * half, y - ny * half]);
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(...left[0]);
    for (const point of left.slice(1)) ctx.lineTo(...point);
    for (const point of right.reverse()) ctx.lineTo(...point);
    ctx.closePath();
    const water = ctx.createLinearGradient(-185, 25, 175, -90);
    water.addColorStop(0, perspective ? "#163449" : "#19466F");
    water.addColorStop(0.44, perspective ? "#235568" : "#3D9CB4");
    water.addColorStop(0.78, perspective ? "#316A76" : "#A4E5E6");
    water.addColorStop(1, perspective ? "#214658" : "#427D9A");
    ctx.fillStyle = water;
    ctx.strokeStyle = "rgba(201, 244, 247, 0.76)";
    ctx.lineWidth = 2.7;
    ctx.fill();
    ctx.stroke();
    ctx.clip();

    ctx.lineCap = "round";
    for (let i = 0; i < 12; i++) {
      const u = (i / 12 + t * 0.66 + phase * 0.149) % 1;
      if (u > reach) continue;
      const [x, y] = pointAt(u);
      const [endX, endY] = pointAt(Math.min(reach, u + 0.023));
      const side = Math.sin(i * 2.399 + phase) * width * 0.24;
      ctx.beginPath();
      ctx.moveTo(x + side, y + side * 0.2);
      ctx.lineTo(endX + side, endY + side * 0.2);
      ctx.strokeStyle = i % 3 ? "rgba(235, 255, 255, 0.58)" : "#E9FFFF";
      ctx.lineWidth = 2 + (i % 3) * 2;
      ctx.stroke();
    }
    ctx.restore();
  };

  if (opts.ashBank) {
    ctx.save();
    ctx.translate(150, 21);
    for (const [x, y, size] of [
      [-95, 20, 74],
      [8, -14, 94],
      [106, 45, 63],
    ]) {
      ctx.fillStyle = "#312B33";
      ctx.beginPath();
      ctx.ellipse(x, y + 10, size * 0.63, size * 0.17, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#A49A98";
      ctx.beginPath();
      ctx.moveTo(x - size * 0.58, y + 8);
      ctx.quadraticCurveTo(x - 10, y - size * 0.58, x + size * 0.6, y + 4);
      ctx.quadraticCurveTo(x, y + 21, x - size * 0.58, y + 8);
      ctx.fill();
    }
    ctx.restore();
  }

  if (stage === 1) {
    drawCurrent([[-198, -785], [-290, -470], [265, -358], [0, 13]], 138, 0);
    drawCurrent([[-149, -690], [-128, -395], [207, -288], [5, 9]], 53, 1.2);
  } else if (stage === 2) {
    drawCurrent([[-60, -350], [-290, -123], [210, -140], [0, 11]], 82, 0.6);
    drawCurrent([[130, -116], [248, -24], [-189, -50], [0, 8]], 62, 2.1);
  } else if (stage === 3) {
    for (let i = -3; i <= 3; i++) {
      drawCurrent(
        [[0, 0], [i * 64, 43], [i * 117 + 52, 229], [i * 169, 380]],
        i === 0 ? 92 : 37,
        i + 3
      );
    }
  } else if (!opts.dry) {
    ctx.beginPath();
    ctx.rect(-1600, 0, 3200, 1600);
    ctx.clip();
    drawCurrent([[-90, -26], [500, -5], [-480, 295], [300, 1250]], 375, 0.5, true);
    drawCurrent([[-86, -26], [445, -7], [-395, 305], [263, 1260]], 118, 2, true);
  }
  ctx.restore();
}
