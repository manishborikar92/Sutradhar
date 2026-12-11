/**
 * Sutradhar Studio props: reusable mythology set pieces drawn in Canvas2D, all
 * deterministic. Sudarshana chakra, shankh (conch), lotus, divine mandorla, palace
 * skyline, banyan tree, moon with phases, temple lamps, clouds and an ocean.
 * Every function draws at (x, y) in the current transform and restores its state.
 */
import { W, H, clamp01, lerp, rgba, prng, frac } from "./core.js";
import { glowDot, vGrad } from "./vfx.js";

const TAU = Math.PI * 2;

/** Sudarshana chakra: spinning toothed disc with spokes and a flame rim. spin in radians. */
export function chakra(c, x, y, r, spin, a = 1, t = 0) {
  if (a <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.globalAlpha = a;
  glowDot(c, 0, 0, r * 2.6, [255, 210, 120], 0.45);
  c.rotate(spin);
  // flame teeth
  c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * TAU, fl = 1 + 0.18 * Math.sin(t * 9 + i * 2.1);
    c.save(); c.rotate(ang);
    const g = c.createLinearGradient(r * 0.9, 0, r * 1.45 * fl, 0);
    g.addColorStop(0, "rgba(255,230,150,0.95)"); g.addColorStop(1, "rgba(255,120,40,0)");
    c.fillStyle = g;
    c.beginPath(); c.moveTo(r * 0.92, -r * 0.09); c.quadraticCurveTo(r * 1.2, -r * 0.05, r * 1.45 * fl, r * 0.06); c.lineTo(r * 0.92, r * 0.09); c.closePath(); c.fill();
    c.restore();
  }
  c.globalCompositeOperation = "source-over";
  // rings
  c.lineWidth = r * 0.12; c.strokeStyle = "#F6C453"; c.beginPath(); c.arc(0, 0, r * 0.86, 0, TAU); c.stroke();
  c.lineWidth = r * 0.04; c.strokeStyle = "#FFF1C2"; c.beginPath(); c.arc(0, 0, r * 0.86, 0, TAU); c.stroke();
  c.lineWidth = r * 0.06; c.strokeStyle = "#E3A53A"; c.beginPath(); c.arc(0, 0, r * 0.32, 0, TAU); c.stroke();
  // spokes
  c.strokeStyle = "#FFE7A0"; c.lineWidth = r * 0.05; c.lineCap = "round";
  for (let i = 0; i < 12; i++) { const ang = (i / 12) * TAU; c.beginPath(); c.moveTo(Math.cos(ang) * r * 0.34, Math.sin(ang) * r * 0.34); c.lineTo(Math.cos(ang) * r * 0.8, Math.sin(ang) * r * 0.8); c.stroke(); }
  c.fillStyle = "#FFF6D8"; c.beginPath(); c.arc(0, 0, r * 0.14, 0, TAU); c.fill();
  c.restore();
}

/** Shankh (conch shell), point to the right, with a soft glow. */
export function shankh(c, x, y, s, rot = 0, a = 1, glow = 0.6) {
  if (a <= 0.01) return;
  c.save();
  c.translate(x, y); c.rotate(rot); c.scale(s, s);
  c.globalAlpha = a;
  if (glow > 0) glowDot(c, 0, 0, 170, [255, 245, 220], 0.5 * glow);
  const body = () => {
    c.beginPath();
    c.moveTo(-90, -10);
    c.bezierCurveTo(-96, -60, -30, -78, 20, -58);
    c.bezierCurveTo(60, -42, 86, -18, 110, 0);
    c.bezierCurveTo(86, 16, 60, 40, 20, 52);
    c.bezierCurveTo(-30, 70, -92, 48, -90, -10);
    c.closePath();
  };
  body();
  const g = c.createLinearGradient(0, -70, 0, 60);
  g.addColorStop(0, "#FFFDF5"); g.addColorStop(0.6, "#F3E6CC"); g.addColorStop(1, "#C9AF86");
  c.fillStyle = g; c.fill();
  c.strokeStyle = "#5A4630"; c.lineWidth = 3; c.stroke();
  // spiral whorls at the wide end
  c.strokeStyle = "rgba(120,90,60,0.6)"; c.lineWidth = 2.4;
  for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(-56 + i * 10, -4, 30 - i * 6, 40 - i * 8, 0, -1.2, 1.2); c.stroke(); }
  // lip opening
  c.fillStyle = "#E8A88A";
  c.beginPath(); c.moveTo(-20, 30); c.bezierCurveTo(20, 40, 70, 22, 104, 2); c.bezierCurveTo(70, 30, 30, 52, -10, 48); c.closePath(); c.fill();
  // gold band
  c.strokeStyle = "#E7B84D"; c.lineWidth = 6;
  c.beginPath(); c.moveTo(40, -46); c.quadraticCurveTo(48, 0, 40, 44); c.stroke();
  c.restore();
}

/** Lotus flower. open 0 (bud) .. 1 (full bloom). */
export function lotus(c, x, y, s, open = 1, t = 0, col = [255, 150, 190], a = 1) {
  if (a <= 0.01) return;
  c.save();
  c.translate(x, y); c.scale(s, s);
  c.globalAlpha = a;
  const layers = [[9, 1.0, 0.0], [7, 0.78, 0.35], [5, 0.55, 0.7]];
  for (const [n, len, off] of layers) {
    for (let i = 0; i < n; i++) {
      const spread = lerp(0.25, 1.15, open);
      const ang = -Math.PI / 2 + ((i / (n - 1)) - 0.5) * Math.PI * spread + Math.sin(t * 0.8 + i) * 0.02;
      c.save(); c.rotate(ang + Math.PI / 2);
      const L = 120 * len;
      const g = c.createLinearGradient(0, 0, 0, -L);
      g.addColorStop(0, rgba(col.map((v) => v * 0.75)));
      g.addColorStop(0.7, rgba(col));
      g.addColorStop(1, rgba(col.map((v) => Math.min(255, v + 60))));
      c.fillStyle = g;
      c.beginPath(); c.moveTo(0, 0);
      c.bezierCurveTo(L * 0.42, -L * 0.3, L * 0.3, -L * 0.85, 0, -L);
      c.bezierCurveTo(-L * 0.3, -L * 0.85, -L * 0.42, -L * 0.3, 0, 0);
      c.fill();
      c.strokeStyle = "rgba(140,40,80,0.45)"; c.lineWidth = 2; c.stroke();
      c.strokeStyle = "rgba(255,255,255,0.35)"; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(0, -L * 0.1); c.lineTo(0, -L * 0.8); c.stroke();
      c.restore();
    }
    void off;
  }
  glowDot(c, 0, -26, 40, [255, 220, 120], 0.6 * open);
  c.fillStyle = "#F2C14E"; c.beginPath(); c.ellipse(0, -18, 22, 9, 0, 0, TAU); c.fill();
  c.restore();
}

/** Divine mandorla: layered aura ellipse with rays, for deities shown as light. */
export function mandorla(c, x, y, rx, ry, t, a = 1, inner = [255, 236, 190], outer = [120, 170, 255]) {
  if (a <= 0.01) return;
  c.save();
  c.globalCompositeOperation = "lighter";
  for (let i = 6; i >= 1; i--) {
    const k = i / 6, pulse = 1 + 0.03 * Math.sin(t * 1.7 + i);
    const col = [0, 1, 2].map((j) => lerp(inner[j], outer[j], k));
    c.save(); c.translate(x, y); c.scale(1, ry / rx);
    const g = c.createRadialGradient(0, 0, rx * k * 0.6 * pulse, 0, 0, rx * k * pulse);
    g.addColorStop(0, rgba(col, 0.0)); g.addColorStop(0.8, rgba(col, 0.16 * a)); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx * k * pulse, 0, TAU); c.fill();
    c.restore();
  }
  // rotating ray fan
  for (let i = 0; i < 36; i++) {
    const ang = (i / 36) * TAU + t * 0.08;
    const L = rx * (1.25 + 0.25 * Math.sin(i * 3.1 + t));
    c.strokeStyle = rgba(inner, 0.07 * a);
    c.lineWidth = 10;
    c.beginPath(); c.moveTo(x + Math.cos(ang) * rx * 0.4, y + Math.sin(ang) * ry * 0.4); c.lineTo(x + Math.cos(ang) * L, y + Math.sin(ang) * L * (ry / rx)); c.stroke();
  }
  glowDot(c, x, y, rx * 0.7, inner, 0.5 * a);
  c.restore();
}

/** Palace skyline silhouette (domes, chhatris, towers) along baseY. */
export function palace(c, cx, baseY, s, col = "#2A1A3A", lit = 0, t = 0) {
  c.save();
  c.translate(cx, baseY); c.scale(s, s);
  c.fillStyle = col;
  const dome = (x, w, h, y0) => { c.beginPath(); c.moveTo(x - w, y0); c.bezierCurveTo(x - w, y0 - h * 0.9, x - w * 0.2, y0 - h, x, y0 - h * 1.25); c.bezierCurveTo(x + w * 0.2, y0 - h, x + w, y0 - h * 0.9, x + w, y0); c.closePath(); c.fill(); c.fillRect(x - 2, y0 - h * 1.25 - 26, 4, 26); };
  c.fillRect(-460, -180, 920, 180);
  c.fillRect(-300, -320, 600, 150);
  c.fillRect(-120, -420, 240, 110);
  dome(0, 110, 150, -420);
  dome(-210, 70, 90, -320); dome(210, 70, 90, -320);
  for (const x of [-430, 430]) { c.fillRect(x - 30, -420, 60, 240); dome(x, 40, 60, -420); }
  for (const x of [-360, -150, 150, 360]) { c.fillRect(x - 12, -230, 24, 50); dome(x, 30, 34, -230); }
  // lit windows
  if (lit > 0) {
    c.globalCompositeOperation = "lighter";
    const r = prng(404);
    for (let i = 0; i < 26; i++) {
      const x = -420 + r() * 840, y = -160 + r() * 120 - (Math.abs(x) < 300 ? r() * 130 : 0);
      const fl = 0.75 + 0.25 * Math.sin(t * 3 + i * 1.7);
      c.fillStyle = `rgba(255,190,90,${(0.85 * lit * fl).toFixed(3)})`;
      c.beginPath(); c.moveTo(x - 7, y + 16); c.lineTo(x - 7, y); c.quadraticCurveTo(x, y - 10, x + 7, y); c.lineTo(x + 7, y + 16); c.closePath(); c.fill();
      glowDot(c, x, y + 6, 30, [255, 170, 80], 0.25 * lit * fl);
    }
  }
  c.restore();
}

/** Banyan / peepal tree silhouette with aerial roots and a swaying canopy. */
export function tree(c, x, y, s, t, col = "#1A2418", leafHi = null, seed = 5) {
  const r = prng(seed);
  c.save();
  c.translate(x, y); c.scale(s, s);
  c.fillStyle = col; c.strokeStyle = col;
  // trunk
  c.beginPath(); c.moveTo(-60, 0); c.bezierCurveTo(-40, -120, -50, -260, -20, -380); c.lineTo(24, -380); c.bezierCurveTo(50, -260, 40, -120, 70, 0); c.closePath(); c.fill();
  // branches
  c.lineCap = "round";
  for (const [x1, y1, w] of [[-260, -520, 28], [240, -540, 26], [-120, -640, 22], [120, -660, 22], [0, -700, 20]]) { c.lineWidth = w; c.beginPath(); c.moveTo(0, -360); c.quadraticCurveTo(x1 * 0.4, -480, x1, y1); c.stroke(); }
  // aerial roots
  c.lineWidth = 3;
  for (let i = 0; i < 18; i++) { const rx = -280 + r() * 560, ry = -520 + r() * 80; const sw = Math.sin(t * 0.9 + i) * 4; c.beginPath(); c.moveTo(rx, ry); c.quadraticCurveTo(rx + sw, ry + 160, rx + sw * 1.5, ry + 260 + r() * 120); c.stroke(); }
  // canopy clumps
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI, rr = 160 + r() * 260;
    const cx = Math.cos(a) * rr * 1.25 * (r() > 0.5 ? 1 : -1) * 0.8, cy = -560 - Math.sin(a) * rr * 0.6;
    const sw = Math.sin(t * 0.7 + i * 0.9) * 6;
    const rad = 70 + r() * 70;
    c.beginPath(); c.arc(cx + sw, cy, rad, 0, TAU); c.fill();
    if (leafHi) { c.save(); c.fillStyle = leafHi; c.beginPath(); c.ellipse(cx + sw, cy - rad * 0.62, rad * 0.8, rad * 0.32, 0, Math.PI, TAU); c.closePath(); c.fill(); c.restore(); }
  }
  c.restore();
}

/** Moon with phase 0 (new) .. 0.5 (full) .. 1 (new), lit from the right first. */
export function moon(c, x, y, r, phase, a = 1, sky = [10, 14, 40]) {
  if (a <= 0.01) return;
  c.save();
  c.globalAlpha = a;
  const full = 1 - Math.abs(phase - 0.5) * 2; // 0 new .. 1 full
  glowDot(c, x, y, r * 4, [210, 220, 255], 0.35 * full + 0.05);
  c.fillStyle = "#F4F1E4"; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  // craters
  c.fillStyle = "rgba(180,175,160,0.35)";
  for (const [dx, dy, rr] of [[-0.3, -0.2, 0.18], [0.25, 0.3, 0.14], [0.1, -0.35, 0.1], [-0.15, 0.4, 0.09]]) { c.beginPath(); c.arc(x + dx * r, y + dy * r, rr * r, 0, TAU); c.fill(); }
  // shadow: offset disc in sky colour
  const k = phase < 0.5 ? 1 - phase * 2 : (phase - 0.5) * 2; // 1 at new, 0 at full
  const dir = phase < 0.5 ? -1 : 1;
  c.fillStyle = rgba(sky, 0.96);
  c.beginPath(); c.arc(x + dir * r * 2 * (1 - k), y, r * 1.02, 0, TAU); c.fill();
  c.restore();
}

/** Layered ocean surface from horizonY down: rolling waves, glints and foam. */
export function ocean(c, horizonY, t, opts = {}) {
  const cols = opts.colors ?? ["#2F5E8E", "#21477A", "#163463", "#0C214A", "#06132E"];
  const amp = opts.amp ?? 1, speed = opts.speed ?? 1;
  c.fillStyle = vGrad(c, horizonY, H, [[0, cols[0]], [1, cols[cols.length - 1]]]);
  c.fillRect(-300, horizonY, W + 600, H - horizonY + 400);
  for (let w = 0; w < 7; w++) {
    const k = w / 6, y0 = lerp(horizonY + 8, H + 80, Math.pow(k, 1.6));
    const a = (6 + k * 34) * amp, f = 0.02 - k * 0.012;
    c.fillStyle = cols[Math.min(cols.length - 1, Math.floor(k * cols.length))];
    c.beginPath(); c.moveTo(-300, H + 400);
    for (let x = -300; x <= W + 300; x += 18) c.lineTo(x, y0 + Math.sin(x * f + t * (1.4 + k) * speed + w * 1.9) * a + Math.sin(x * f * 2.3 - t * 0.9 * speed + w) * a * 0.35);
    c.lineTo(W + 300, H + 400); c.closePath(); c.fill();
    // foam crest
    c.strokeStyle = `rgba(220,240,255,${(0.12 + 0.18 * k) * (opts.foam ?? 1)})`;
    c.lineWidth = 1.5 + k * 3;
    c.beginPath();
    for (let x = -300; x <= W + 300; x += 18) { const yy = y0 + Math.sin(x * f + t * (1.4 + k) * speed + w * 1.9) * a + Math.sin(x * f * 2.3 - t * 0.9 * speed + w) * a * 0.35; x === -300 ? c.moveTo(x, yy) : c.lineTo(x, yy); }
    c.stroke();
  }
  // moving glints
  if (opts.glint) {
    const [gx, gc] = opts.glint;
    c.save(); c.globalCompositeOperation = "lighter";
    const r = prng(91);
    for (let i = 0; i < 70; i++) {
      const yy = horizonY + 10 + Math.pow(r(), 1.4) * (H - horizonY), spread = 40 + (yy - horizonY) * 0.5;
      const xx = gx + (r() - 0.5) * spread * 2, tw = 0.5 + 0.5 * Math.sin(t * (2 + r() * 3) + i);
      c.fillStyle = rgba(gc, 0.5 * tw);
      c.fillRect(xx - 10 - (yy - horizonY) * 0.02, yy, 20 + (yy - horizonY) * 0.04, 2.5);
    }
    c.restore();
  }
}

/** Soft drifting cloud bank (seeded puffs). */
export function clouds(c, y, t, opts = {}) {
  const r = prng(opts.seed ?? 12);
  const n = opts.count ?? 9, col = opts.color ?? [240, 236, 255], a = opts.alpha ?? 0.5, speed = opts.speed ?? 8;
  c.save();
  for (let i = 0; i < n; i++) {
    const x = frac(r() + (t * speed) / (W + 800)) * (W + 800) - 400;
    const yy = y + (r() - 0.5) * (opts.spread ?? 200), sc = 0.6 + r() * 0.8;
    for (let k = 0; k < 6; k++) {
      const px = x + (k - 2.5) * 70 * sc, py = yy - Math.sin((k / 5) * Math.PI) * 50 * sc;
      glowDot(c, px, py, 120 * sc, col, a * 0.6);
    }
  }
  c.restore();
}

/** Small oil lamp (diya) with a flickering flame. */
export function diya(c, x, y, s, t, a = 1) {
  c.save(); c.translate(x, y); c.scale(s, s); c.globalAlpha = a;
  const fl = 1 + 0.12 * Math.sin(t * 13) + 0.08 * Math.sin(t * 21 + 1);
  glowDot(c, 0, -36, 90 * fl, [255, 170, 70], 0.55);
  c.fillStyle = "#9A4A22"; c.beginPath(); c.moveTo(-30, -6); c.quadraticCurveTo(0, 18, 30, -6); c.lineTo(36, -12); c.lineTo(-36, -12); c.closePath(); c.fill();
  const g = c.createRadialGradient(0, -28, 1, 0, -28, 22 * fl);
  g.addColorStop(0, "rgba(255,255,230,1)"); g.addColorStop(0.5, "rgba(255,200,90,0.9)"); g.addColorStop(1, "rgba(255,120,30,0)");
  c.fillStyle = g; c.beginPath(); c.moveTo(0, -12); c.quadraticCurveTo(11, -26, 0, -52 * fl); c.quadraticCurveTo(-11, -26, 0, -12); c.fill();
  c.restore();
}

export { TAU, clamp01 };
