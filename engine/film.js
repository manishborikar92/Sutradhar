/**
 * Film engine: takes, transitions between them, the look's finish and the fade in and
 * out, mounted on the deterministic runtime so HyperFrames can seek any frame.
 *
 *   const film = createFilm({
 *     duration: 56,
 *     look,                                   // engine/looks/<name>/look.js
 *     shots: [
 *       { id: "dusk", start: 0, end: 24.4, draw: takeDusk },
 *       { id: "night", start: 24.4, end: 45, draw: takeNight, enter: { kind: "lamp", dur: 0.9 } },
 *     ],
 *     cameraAt: (t) => camera(t),             // exported for the camera gate
 *     modelSheet: (ctx) => drawCast(ctx),     // 03_art/model_sheet.png
 *   });
 *   film.mount();
 *
 * draw(c, lt, t) gets the context, time inside the take (lt) and global time (t).
 * Transition kinds: cut, dissolve, flash (white hit centred on the cut, with zoom blur),
 * whip (fast blurred slide), dip (through black), lapse (a dissolve inside a held frame: time
 * passing), through and cover (no blend: the camera itself carries them, kit/takes.js), plus any
 * the look adds (tholu: lamp, cloth).
 */
import { W, H, clamp01, smooth, ramp, prng, mkCanvas } from "./core.js";
import { mountDeterministicRuntime } from "./runtime.js";

const DEFAULT_GRADE = { hi: [255, 214, 160], lo: [20, 30, 80], bloom: 0.4, hiA: 0.38, loA: 0.5 };
const DEFAULT_POST = { grain: 0.03, grainFps: 6, vignette: 0.55, fadeIn: 0.6, fadeOut: 1.5, bloomFrom: 0.72, tone: { contrast: 1.1, saturate: 1.08 } };

/**
 * The time the outgoing take is drawn at while a transition blends it away. A lapse holds the
 * outgoing picture at the instant before the join, so the world dissolves from that moment into
 * the later one (time passing in a held frame); every other blend plays both takes on together.
 */
export const outgoingTime = (xf, start, t) => (xf && xf.kind === "lapse" ? start - 1e-3 : t);

/** Full-frame colour flash (impacts, divine light). a = 0..1. */
function flash(c, a, col = [255, 250, 240]) {
  if (a <= 0.005) return;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${clamp01(a).toFixed(3)})`;
  c.fillRect(0, 0, W, H);
  c.restore();
}

/** Report a text block's screen box for the QA probe (safe zone and reading time). */
export function registerText(id, box, text, kind = "caption") {
  if (typeof window === "undefined" || !window.__probeFrame) return;
  window.__probeFrame.texts.push({ id, box, text, kind });
}

/**
 * A look owns how the whole frame is finished. look.finish(ctx, t, info) runs after the
 * shots and transitions are drawn (info: { shot, idx, lt, canvas, grade, bloom(s), grain(a),
 * vignette(a) }). look.transitions[kind](ctx, k, drawPrev, drawCur, t) adds cut styles.
 * Every film has a look (engine/looks/<name>/look.js).
 */
export function createFilm(opts) {
  const canvas = document.getElementById(opts.canvasId ?? "world-canvas");
  const ctx = canvas.getContext("2d");
  const duration = opts.duration;
  const shots = opts.shots;
  const post = { ...DEFAULT_POST, ...(opts.post || {}) };
  const blend = mkCanvas(W, H), SNAP = mkCanvas(W, H), BLOOM_A = mkCanvas(270, 480), BLOOM_B = mkCanvas(270, 480);
  const GRAIN = (() => {
    const cv = mkCanvas(128, 128);
    const g = cv.getContext("2d"); const img = g.createImageData(128, 128); const r = prng(8817);
    for (let i = 0; i < img.data.length; i += 4) { const v = (r() * 255) | 0; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    g.putImageData(img, 0, 0); return cv;
  })();
  const grainPattern = ctx.createPattern(GRAIN, "repeat");

  function drawShot(c, i, t) {
    const sh = shots[i];
    c.save();
    sh.draw(c, Math.max(0, t - sh.start), t);
    c.restore();
  }
  // Bloom glows only from highlights: a brightness/contrast key maps luminance `th` to 0 and
  // 1 to 1 (brightness(b) then contrast(k), with k = th / (1 - th) and b = 0.5 / th), so the
  // mid-tones and shadows stay clean. Keying lower spreads a milky haze over the whole frame
  // and lifts the blacks, which reads as a faint, washed-out picture.
  function bloomPass(strength, th = post.bloomFrom) {
    if (strength <= 0.01) return;
    const a = BLOOM_A.getContext("2d");
    a.setTransform(1, 0, 0, 1, 0, 0); a.globalCompositeOperation = "source-over"; a.globalAlpha = 1;
    a.clearRect(0, 0, 270, 480);
    a.filter = `brightness(${(0.5 / th).toFixed(3)}) contrast(${(th / (1 - th)).toFixed(3)}) saturate(1.2)`;
    a.drawImage(canvas, 0, 0, 270, 480);
    a.filter = "none";
    const b = BLOOM_B.getContext("2d");
    b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = "source-over";
    b.clearRect(0, 0, 270, 480);
    b.filter = "blur(4px)"; b.drawImage(BLOOM_A, 0, 0);
    b.filter = "blur(14px)"; b.globalAlpha = 0.8; b.drawImage(BLOOM_A, 0, 0);
    b.filter = "none"; b.globalAlpha = 1;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = strength;
    ctx.drawImage(BLOOM_B, 0, 0, W, H);
    ctx.restore();
  }
  function gradePass(g) {
    const hi = g.hi, lo = g.lo;
    ctx.save();
    ctx.globalCompositeOperation = "soft-light";
    const gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, `rgba(${hi[0]},${hi[1]},${hi[2]},${g.hiA ?? 0.38})`);
    gr.addColorStop(0.55, "rgba(128,128,128,0)");
    gr.addColorStop(1, `rgba(${lo[0]},${lo[1]},${lo[2]},${g.loA ?? 0.5})`);
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  function zoomBlur(amount, cx = 540, cy = 960) {
    if (amount < 0.02) return;
    const s = SNAP.getContext("2d");
    s.setTransform(1, 0, 0, 1, 0, 0); s.globalCompositeOperation = "copy"; s.drawImage(canvas, 0, 0); s.globalCompositeOperation = "source-over";
    ctx.save();
    for (let i = 1; i <= 6; i++) {
      const z = 1 + amount * 0.035 * i;
      ctx.globalAlpha = 0.22 * amount;
      ctx.setTransform(z, 0, 0, z, cx * (1 - z), cy * (1 - z));
      ctx.drawImage(SNAP, 0, 0);
    }
    ctx.restore();
  }
  function directionalBlur(amount, dx) {
    if (amount < 0.02) return;
    const s = SNAP.getContext("2d");
    s.setTransform(1, 0, 0, 1, 0, 0); s.globalCompositeOperation = "copy"; s.drawImage(canvas, 0, 0); s.globalCompositeOperation = "source-over";
    ctx.save();
    for (let i = 1; i <= 6; i++) { ctx.globalAlpha = 0.2 * amount; ctx.drawImage(SNAP, dx * amount * i * 14, 0); }
    ctx.restore();
  }
  // Final tone: an S-curve around mid-grey (contrast) and a little more colour, applied to the
  // finished frame, so shadows sit near black and highlights near white (a full range).
  function tonePass(o = post.tone) {
    if (!o) return;
    const c = o.contrast ?? 1, sat = o.saturate ?? 1;
    if (Math.abs(c - 1) < 0.005 && Math.abs(sat - 1) < 0.005) return;
    const s = SNAP.getContext("2d");
    s.setTransform(1, 0, 0, 1, 0, 0); s.globalCompositeOperation = "copy"; s.drawImage(canvas, 0, 0); s.globalCompositeOperation = "source-over";
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "copy";
    ctx.filter = `contrast(${c}) saturate(${sat})`;
    ctx.drawImage(SNAP, 0, 0);
    ctx.restore();
  }
  function vignettePass(a, col = [4, 4, 12]) {
    if (a <= 0) return;
    const vg = ctx.createRadialGradient(540, 960, 520, 540, 960, 1180);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},${a})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }
  function grainPass(t, a) {
    if (!(a > 0)) return;
    // grain steps at a low rate so H.264 does not bloat on per-frame noise
    const step = Math.floor(t * post.grainFps);
    ctx.save();
    ctx.globalAlpha = Math.min(0.03, a);
    ctx.translate(-((step * 37) % 128), -((step * 53) % 128));
    ctx.fillStyle = grainPattern;
    ctx.fillRect(0, 0, W + 256, H + 256);
    ctx.restore();
  }
  const look = opts.look;
  if (!look || typeof look.finish !== "function") throw new Error("createFilm needs a look with a finish(ctx, t, info)");
  const enterOf = (i) => (i > 0 ? shots[i].enter || { kind: "dissolve", dur: 0.6 } : null);
  // the shot going out under a transition is not judged: what it registers goes to a scratch
  // record, so the gates see only the shot coming in
  const drawOutgoing = (c, i, t) => {
    const w = typeof window !== "undefined" ? window : null, fr = w && w.__probeFrame;
    if (fr) w.__probeFrame = { t: fr.t, subjects: [], texts: [], joints: {}, scale: [], contacts: [], ground: null, camera: null };
    try { drawShot(c, i, t); } finally { if (fr) w.__probeFrame = fr; }
  };

  function renderAt(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    let idx = shots.findIndex((s) => t >= s.start && t < s.end);
    if (idx < 0) idx = shots.length - 1;
    const lt = t - shots[idx].start;
    const xf = enterOf(idx);
    const lookXf = xf && look.transitions && look.transitions[xf.kind];
    if (lookXf && lt < xf.dur) {
      lookXf(ctx, clamp01(lt / xf.dur), (c) => drawOutgoing(c, idx - 1, t), (c) => drawShot(c, idx, t), t, { blend, snap: SNAP, xf });
    } else if (xf && xf.kind === "whip" && lt < xf.dur) {
      // previous shot slides out, this one slides in, both blurred
      const k = smooth(lt / xf.dur), dir = xf.dir ?? -1;
      const b = blend.getContext("2d");
      b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, W, H);
      drawOutgoing(b, idx - 1, t);
      drawShot(ctx, idx, t);
      const s = SNAP.getContext("2d"); s.setTransform(1, 0, 0, 1, 0, 0); s.globalCompositeOperation = "copy"; s.drawImage(canvas, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(blend, dir * k * W, 0);
      ctx.drawImage(SNAP, dir * (k - 1) * W, 0);
      directionalBlur(Math.sin(Math.PI * k), dir);
    } else {
      drawShot(ctx, idx, t);
      if (xf && (xf.kind === "dissolve" || xf.kind === "lapse") && lt < xf.dur) {
        const b = blend.getContext("2d");
        b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, W, H);
        drawOutgoing(b, idx - 1, outgoingTime(xf, shots[idx].start, t));
        ctx.save(); ctx.globalAlpha = 1 - smooth(lt / xf.dur); ctx.drawImage(blend, 0, 0); ctx.restore();
      }
    }
    // dip through black: last half of the previous shot fades down, this one fades up
    for (let k = 1; k < shots.length; k++) {
      const x = enterOf(k);
      if (x.kind !== "dip") continue;
      const d = Math.abs(t - shots[k].start);
      if (d < x.dur / 2) flash(ctx, 1 - d / (x.dur / 2), [0, 0, 0]);
    }
    // flash cuts: white hit centred on the cut, then a zoom blur pulse
    for (let k = 1; k < shots.length; k++) {
      const x = enterOf(k);
      if (x.kind !== "flash") continue;
      const d = Math.abs(t - shots[k].start);
      if (d < x.dur) flash(ctx, Math.pow(1 - d / x.dur, 2) * 0.95, x.color);
    }
    for (let k = 1; k < shots.length; k++) {
      const x = enterOf(k);
      if (x.kind !== "flash") continue;
      const d = Math.abs(t - shots[k].start);
      if (d < x.dur * 0.9) zoomBlur(Math.pow(1 - d / (x.dur * 0.9), 1.5));
    }
    // shots may ask for an extra zoom-blur pulse (impacts): shot.blur(lt) -> 0..1
    if (shots[idx].blur) zoomBlur(clamp01(shots[idx].blur(lt)), ...(shots[idx].blurCenter || [540, 960]));
    // a whip pan inside a take streaks the picture: shot.streak(t) -> [0..1, direction] or null
    if (shots[idx].streak) { const st = shots[idx].streak(t); if (st) directionalBlur(clamp01(st[0]), st[1]); }
    const G = { ...DEFAULT_GRADE, ...(look.grade || {}), ...(shots[idx].grade || {}) };
    const info = { shot: shots[idx], idx, lt, canvas, grade: G, bloom: bloomPass, gradePass, tone: tonePass, vignette: vignettePass, grain: (a) => grainPass(t, a) };
    look.finish(ctx, t, info);
    const fade = Math.max(post.fadeIn > 0 ? 1 - ramp(t, 0, post.fadeIn) : 0, post.fadeOut > 0 ? ramp(t, duration - post.fadeOut, duration - 0.1) : 0);
    if (fade > 0) flash(ctx, fade, [0, 0, 0]);
    if (opts.overlay) opts.overlay(ctx, t);
  }

  function mount() {
    mountDeterministicRuntime({ compositionId: opts.compositionId ?? "main", duration, renderWorld: renderAt });
    // QA probe: render one frame and return what it registered (subjects, texts, joints)
    window.__probe = (t) => {
      window.__probeFrame = { t, subjects: [], texts: [], joints: {}, scale: [], contacts: [], ground: null, camera: null };
      try { renderAt(t); return window.__probeFrame; } finally { window.__probeFrame = null; }
    };
    // dense camera track for the camera gate (speed, zoom rate, jerk): cheap, no drawing
    if (opts.cameraAt) window.__cameraAt = (t) => { const c = opts.cameraAt(t); return c && { x: c.x, y: c.y, zoom: c.zoom, rot: c.rot ?? 0, ...(c.whip ? { whip: 1 } : {}) }; };
    if (opts.modelSheet) {
      window.__modelSheet = () => {
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.filter = "none";
        ctx.clearRect(0, 0, W, H);
        opts.modelSheet(ctx);
      };
    }
    window.__filmMeta = { duration, shots: shots.map((s) => ({ start: s.start, end: s.end, id: s.id || null })) };
    if (document.fonts && opts.fonts && opts.fonts.length) {
      Promise.all(opts.fonts.map((f) => document.fonts.load(f, opts.fontSample || "A"))).then(() => window.renderWorld && window.renderWorld(0));
    }
  }
  return { renderAt, mount, ctx, canvas };
}
