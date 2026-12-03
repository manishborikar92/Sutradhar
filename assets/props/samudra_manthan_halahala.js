/**
 * Standalone procedural Canvas2D asset: Samudra Manthan ocean churning ensemble
 * (Kurma + Mount Mandara + Vasuki + Kshira Sagara waves + Halahala orb).
 */

import { draw as drawMountMandara } from "./mount_mandara.js";
import { draw as drawVasukiSerpent } from "./vasuki_serpent.js";

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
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

function drawKurmaShell(ctx, x, y, scale = 1.0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = "#B87A24";
  ctx.strokeStyle = "#2E1512";
  ctx.lineWidth = 2.6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 168, -6, 46, 14, side * -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  const kg = ctx.createRadialGradient(0, -18, 12, 0, 0, 185);
  kg.addColorStop(0, "#FFE082");
  kg.addColorStop(0.55, "#B87A24");
  kg.addColorStop(1, "#3A2616");
  ctx.fillStyle = kg;
  ctx.strokeStyle = "#FFE594";
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 178, 66, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#D49B35";
  ctx.strokeStyle = "#2E1512";
  ctx.beginPath();
  ctx.ellipse(-188, -18, 28, 17, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#FFF2B2";
  ctx.beginPath();
  ctx.arc(-198, -22, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawOceanWaves(
  ctx,
  t,
  erupt = 0,
  baseStartY = 1042,
  drawMidBackHook = null,
  width = 1080,
  height = 1920,
  waveColorsOverride = null
) {
  const waveCols =
    Array.isArray(waveColorsOverride) && waveColorsOverride.length >= 4
      ? waveColorsOverride
      : erupt > 0.5
        ? ["#124B44", "#0E3D3A", "#092B34", "#061624"]
        : ["#265E94", "#1B4678", "#112D54", "#081430"];
  for (let w = 0; w < 4; w++) {
    if (w === 1 && typeof drawMidBackHook === "function") {
      drawMidBackHook();
    }
    const baseY = baseStartY + w * 46;
    ctx.fillStyle = waveCols[w];
    ctx.beginPath();
    ctx.moveTo(-100, height + 100);
    for (let x = -100; x <= width + 100; x += 24) {
      const wy = baseY + Math.sin(x * 0.016 + t * (2.6 + w * 0.7) + w * 1.6) * (20 + w * 6);
      ctx.lineTo(x, wy);
    }
    ctx.lineTo(width + 100, height + 100);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = erupt > 0.4 ? "rgba(110, 255, 198, 0.46)" : "rgba(220, 244, 255, 0.40)";
    ctx.lineWidth = 3.2;
    ctx.stroke();
  }
}

export function draw(ctx, opts = {}, t = 0) {
  const px = Number(opts.x ?? 540);
  const py = Number(opts.y ?? 980);
  const sc = Number(opts.scale ?? 1.0);
  const erupt = clamp(Number(opts.erupt ?? 0.45), 0, 1);
  const churnOsc = opts.churnOsc ?? Math.sin(t * 3.8) * 18;
  const shiftX = px + churnOsc * 0.25;

  ctx.save();
  ctx.translate(shiftX, py);
  if (sc !== 1.0) ctx.scale(sc, sc);
  drawVasukiSerpent(ctx, { erupt, churnOsc, layer: "back" }, t);
  drawMountMandara(ctx, { x: 0, y: 0, erupt, scale: 1.0 }, t);
  drawVasukiSerpent(ctx, { erupt, churnOsc, layer: "front" }, t);
  ctx.restore();

  const kurmaY = Number(opts.kurmaY ?? py + 132 * sc);
  const waveStartY = Number(opts.baseStartY ?? py + 62 * sc);
  drawOceanWaves(
    ctx,
    t,
    erupt,
    waveStartY,
    () => drawKurmaShell(ctx, shiftX, kurmaY, sc),
    1080,
    1920,
    opts.waveColors ?? null
  );

  const orbRadius = Number(opts.orbRadius ?? 42) * sc;
  const orbY = py - 240 * sc;
  const intensity = clamp(0.45 + erupt * 0.55, 0.45, 1.0);
  const emerald = (opts.halahalaColor ?? "emerald") !== "violet";
  drawGlow(ctx, px, orbY, orbRadius * 0.4, orbRadius * 2.4, emerald ? `rgba(42,245,162,${0.45 * intensity})` : `rgba(148,96,255,${0.45 * intensity})`);
  ctx.fillStyle = emerald ? "#2EF5A5" : "#A66CFF";
  ctx.beginPath();
  ctx.arc(px, orbY, Math.max(2, orbRadius), 0, Math.PI * 2);
  ctx.fill();
}
