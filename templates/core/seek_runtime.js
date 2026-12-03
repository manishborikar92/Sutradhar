/**
 * Sutradhar Core Deterministic Seek Runtime, Transitions, Asset Loader & Camera Rig.
 * Zero Math.random(), zero Date.now(), zero repeat:-1, 100% hf-seek idempotent.
 */

export const CANVAS_WIDTH = 1080;
export const CANVAS_HEIGHT = 1920;
export const DEFAULT_HORIZON_Y = 1142;

export const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
export const clamp01 = (v) => clamp(v, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
export const smooth = (t) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};
export const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeOutBack = (t) => {
  const c = clamp(t, 0, 1);
  const c1 = 1.70158;
  return 1 + (c1 + 1) * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
};
export const wrap = (v, m) => ((v % m) + m) % m;
export const safeR = (r) => Math.max(1, r);

export function parseHexColor(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.substr(i, 2), 16));
}

export function mixColor(a, b, t) {
  const k = clamp(t, 0, 1);
  return a.map((v, i) => v + (b[i] - v) * k);
}

export function rgbaCss(rgb, a = 1) {
  return `rgba(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0},${clamp(a, 0, 1).toFixed(3)})`;
}

/**
 * Deterministic 32-bit Mulberry32 PRNG returning floats in [0, 1).
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function drawGlow(ctx, x, y, rIn, rOut, colIn, colOut = "rgba(0, 0, 0, 0)") {
  const rad = safeR(rOut);
  const g = ctx.createRadialGradient(x, y, safeR(rIn), x, y, rad);
  g.addColorStop(0, colIn);
  g.addColorStop(1, colOut);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, rad, 0, Math.PI * 2);
  ctx.fill();
}

export function drawDiya(ctx, x, y, t = 0, opts = {}) {
  const {
    phase = x,
    radiusW = 18,
    radiusH = 7.5,
    flameW = 5.8,
    flameH = 10.5,
    glowR = 47,
    glowAlpha = 0.7,
    flickerSpeed = 9.0,
    flickerAmp = 0.15,
  } = opts;
  const fl = (1 - flickerAmp) + Math.sin(t * flickerSpeed + phase) * flickerAmp;
  drawGlow(ctx, x, y - flameH * 1.4, 4, glowR * fl, `rgba(255, 216, 120, ${clamp(glowAlpha, 0, 1).toFixed(3)})`);
  ctx.fillStyle = "#B64A26";
  ctx.beginPath();
  ctx.ellipse(x, y, radiusW, radiusH, 0, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = "#FFE67E";
  ctx.beginPath();
  ctx.ellipse(x, y - (flameH + 2) * fl, flameW, flameH * fl, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawHalahalaOrb(ctx, x, y, r = 30, t = 0, alpha = 1.0, color = "emerald") {
  if (alpha <= 0.02) return;
  const a = clamp(alpha, 0, 1);
  const isSapphire = color === "sapphire";
  const glowCol = isSapphire
    ? `rgba(42, 195, 255, ${(0.65 * a).toFixed(3)})`
    : `rgba(18, 240, 140, ${(0.65 * a).toFixed(3)})`;
  ctx.save();
  ctx.globalAlpha = a;
  drawGlow(ctx, x, y, 4, r * 3.6, glowCol);
  const og = ctx.createRadialGradient(x - r * 0.23, y - r * 0.23, 2, x, y, safeR(r));
  og.addColorStop(0, "#D8FFEC");
  og.addColorStop(0.45, isSapphire ? "#1E9BFF" : "#16CE82");
  og.addColorStop(1, isSapphire ? "#0A224A" : "#0A3A2C");
  ctx.fillStyle = og;
  ctx.beginPath();
  ctx.arc(x, y, safeR(r), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isSapphire ? "rgba(180, 232, 255, 0.72)" : "rgba(180, 255, 224, 0.72)";
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(x, y, safeR(r * 0.72), t * 3.5, t * 3.5 + Math.PI * 1.1);
  ctx.stroke();
  ctx.restore();
}

export function computeSpeechMouthOpen(t) {
  const cues = Array.isArray(window.CAPTIONS_DATA) ? window.CAPTIONS_DATA : [];
  for (let i = 0; i < cues.length; i++) {
    const words = Array.isArray(cues[i].words) ? cues[i].words : [];
    for (let j = 0; j < words.length; j++) {
      const w = words[j];
      if (t >= w.start && t <= w.end) {
        const p = (t - w.start) / Math.max(0.06, w.end - w.start);
        const mod = Math.sin(p * Math.PI) * (0.65 + 0.35 * Math.sin(p * Math.PI * 3));
        return clamp(mod * 0.78, 0.12, 0.82);
      }
    }
  }
  return 0;
}

export function createParallaxOffsets(panX = 0, panY = 0) {
  return {
    ox: (depthFactor = 1.0) => panX * depthFactor,
    oy: (depthFactor = 1.0) => panY * depthFactor,
  };
}

export function applyFocusRack(ctx, strength, width = CANVAS_WIDTH, height = CANVAS_HEIGHT) {
  const alpha = clamp(strength, 0, 0.75);
  if (alpha <= 0.01) return;
  ctx.fillStyle = `rgba(6, 8, 22, ${alpha.toFixed(3)})`;
  ctx.fillRect(-120, -120, width + 240, height + 240);
}

export function applyCameraTransform(ctx, t, localT, opts = {}) {
  const width = opts.width || CANVAS_WIDTH;
  const height = opts.height || CANVAS_HEIGHT;
  const baseZoom = opts.baseZoom ?? 1.016;
  const ampZoom = opts.ampZoom ?? 0.008;
  const driftZoom = opts.driftZoom ?? 0.014;
  const panAmpX = opts.panAmpX ?? 9;
  const trackX = opts.trackX ?? 0;
  const panY = opts.panY ?? 0;
  const focusX = Number.isFinite(opts.focusX) ? opts.focusX : width * 0.5;
  const focusY = Number.isFinite(opts.focusY) ? opts.focusY : height * 0.5;
  const sceneDuration = Math.max(0.001, opts.sceneDuration ?? 16);

  const progress = clamp(localT / sceneDuration, 0, 1);
  const zoomProgress = trackX === 0 ? smooth(progress) : progress;
  const camZoom = baseZoom + Math.sin(t * 0.48) * ampZoom + zoomProgress * driftZoom;
  const camPanX = Math.sin(t * 0.55) * panAmpX + (progress - 0.5) * trackX;
  const camPanY = panY + Math.cos(t * 0.72) * 6.0;
  const focusWeight = clamp((camZoom - 1.0) * 1.4, 0, 0.85);
  const shiftX = (width * 0.5 - focusX) * focusWeight;
  const shiftY = (height * 0.5 - focusY) * focusWeight;

  ctx.translate(width * 0.5 + camPanX + shiftX, height * 0.5 + camPanY + shiftY);
  ctx.scale(camZoom, camZoom);
  ctx.translate(-width * 0.5, -height * 0.5);
}

export function resolveSceneAtTime(scenes, rawT, totalDuration) {
  const t = clamp(Number(rawT) || 0, 0, totalDuration);
  let idx = 0;
  for (let i = 0; i < scenes.length; i++) {
    if (t >= scenes[i].s0 && t < scenes[i].s1) {
      idx = i;
      break;
    }
    if (i === scenes.length - 1) idx = i;
  }
  const sc = scenes[idx];
  return {
    t,
    index: idx,
    scene: sc,
    localT: Math.max(0, t - sc.s0),
    sceneDuration: Math.max(0.001, sc.s1 - sc.s0),
  };
}

// --- Transitions & Compression-Safe Post-FX ---

export function drawAlphaCrossfade(ctx, drawPrevFn, drawNextFn, blendCanvas, progress) {
  const bCtx = blendCanvas.getContext("2d");
  const mixAlpha = smooth(progress);
  drawPrevFn(ctx);
  bCtx.setTransform(1, 0, 0, 1, 0, 0);
  bCtx.clearRect(0, 0, blendCanvas.width, blendCanvas.height);
  drawNextFn(bCtx);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = mixAlpha;
  ctx.drawImage(blendCanvas, 0, 0);
  ctx.restore();
}

export function drawWhipBlurOverlay(ctx, intensity, width = CANVAS_WIDTH, height = CANVAS_HEIGHT, tint = "#101630") {
  if (intensity <= 0.02) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = clamp(intensity * 0.65, 0, 0.65);
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "rgba(255, 232, 168, 0.55)";
  ctx.lineWidth = 8;
  for (let y = 180; y < height - 180; y += 90) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawWhipSlideTransition(
  ctx,
  drawPrevFn,
  drawNextFn,
  blendCanvas,
  progress,
  width = CANVAS_WIDTH,
  height = CANVAS_HEIGHT,
  tint = "#101630"
) {
  const p = smooth(progress);
  const bCtx = blendCanvas.getContext("2d");

  ctx.save();
  ctx.translate(-p * width, 0);
  drawPrevFn(ctx);
  ctx.restore();

  bCtx.setTransform(1, 0, 0, 1, 0, 0);
  bCtx.clearRect(0, 0, blendCanvas.width, blendCanvas.height);
  drawNextFn(bCtx);

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(blendCanvas, (1 - p) * width, 0);
  ctx.restore();

  drawWhipBlurOverlay(ctx, Math.sin(p * Math.PI) * 0.85, width, height, tint);
}

export function drawRadialIrisWipe(ctx, drawUnderFn, drawOverFn, blendCanvas, cx, cy, progress) {
  const bCtx = blendCanvas.getContext("2d");
  const p = smooth(progress);
  drawUnderFn(ctx);
  bCtx.setTransform(1, 0, 0, 1, 0, 0);
  bCtx.clearRect(0, 0, blendCanvas.width, blendCanvas.height);
  drawOverFn(bCtx);

  const maxR = Math.hypot(
    Math.max(cx, blendCanvas.width - cx),
    Math.max(cy, blendCanvas.height - cy)
  );
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(1, p * maxR), 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(blendCanvas, 0, 0);
  ctx.restore();
}

export function drawDipCut(ctx, progress, color = "#04050E", width = CANVAS_WIDTH, height = CANVAS_HEIGHT) {
  const p = clamp(progress, 0, 1);
  if (p <= 0.005) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = p;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

export function drawBottomCaptionScrim(ctx, topY = 1210, width = CANVAS_WIDTH, height = CANVAS_HEIGHT) {
  const botGrad = ctx.createLinearGradient(0, topY, 0, height);
  botGrad.addColorStop(0, "rgba(4, 5, 14, 0)");
  botGrad.addColorStop(0.28, "rgba(4, 5, 14, 0.28)");
  botGrad.addColorStop(1, "rgba(3, 4, 12, 0.68)");
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, topY, width, height - topY);
}

export function drawVignette(ctx, strength = 0.44, width = CANVAS_WIDTH, height = CANVAS_HEIGHT) {
  const vig = ctx.createRadialGradient(width * 0.5, height * 0.5, 420, width * 0.5, height * 0.5, 1140);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, `rgba(6,8,18,${clamp(strength, 0, 0.85).toFixed(3)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
}

export function createFilmGrainPattern(seed = 8817, size = 128) {
  const cv = document.createElement("canvas");
  cv.width = size;
  cv.height = size;
  const g = cv.getContext("2d");
  const img = g.createImageData(size, size);
  const rn = mulberry32(seed);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = (rn() * 255) | 0;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return cv;
}

export function drawThrottledGrain(ctx, patternCanvas, t, opts = {}) {
  const width = opts.width || CANVAS_WIDTH;
  const height = opts.height || CANVAS_HEIGHT;
  const grainFps = clamp(opts.grainFps ?? 6, 0, 6);
  const alpha = clamp(opts.alpha ?? 0.025, 0, 0.03);
  if (alpha <= 0.001) return;

  const size = patternCanvas.width || 128;
  const stepIdx = grainFps > 0 ? Math.floor(t * grainFps) : 0;
  const gx = -((stepIdx * 37) % size);
  const gy = -((stepIdx * 53) % size);

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = alpha;
  const pat = ctx.createPattern(patternCanvas, "repeat");
  ctx.translate(gx, gy);
  ctx.fillStyle = pat;
  ctx.fillRect(-size, -size, width + size * 2, height + size * 2);
  ctx.restore();
}

// --- Async Standalone SVG / Image Asset Loader ---

const _pendingAssets = [];
const _assetCache = new Map();

export function loadAssetImage(src) {
  if (_assetCache.has(src)) {
    return _assetCache.get(src);
  }
  const promise = new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      if (typeof img.decode === "function") {
        img.decode().catch(() => {}).finally(() => resolve(img));
      } else {
        resolve(img);
      }
    };
    img.onerror = () => reject(new Error(`Failed to load asset image: ${src}`));
    img.src = src;
  });
  _assetCache.set(src, promise);
  _pendingAssets.push(promise);
  window.__sutradharAssetsReady = Promise.all(_pendingAssets).then(() => true);
  return promise;
}

export function mountDeterministicRuntime({ compositionId, duration, renderWorld }) {
  const gsapApi = window.gsap;
  if (!gsapApi) {
    throw new Error("GSAP must be loaded before mounting deterministic runtime.");
  }

  let currentT = 0;
  const renderAt = (timeSec) => {
    currentT = clamp(Number(timeSec) || 0, 0, duration);
    if (typeof renderWorld === "function") {
      renderWorld(currentT);
    }
  };

  window.renderWorld = renderAt;

  const proxy = { t: 0 };
  const tl = gsapApi.timeline({ paused: true });
  tl.fromTo(
    proxy,
    { t: 0 },
    {
      t: duration,
      duration,
      ease: "none",
      immediateRender: false,
      lazy: false,
      onUpdate: () => renderAt(proxy.t),
    },
    0
  );

  window.addEventListener("hf-seek", (evt) => {
    const targetTime = evt && evt.detail ? evt.detail.time : undefined;
    if (typeof targetTime === "number" && Number.isFinite(targetTime)) {
      const clamped = clamp(targetTime, 0, duration);
      tl.time(clamped, true);
      proxy.t = clamped;
      renderAt(clamped);
    }
  });

  renderAt(0);

  if (document.fonts && document.fonts.ready) {
    window.__sutradharFontsReady = Promise.all([
      document.fonts.load('700 24px "Inter"').catch(() => []),
      document.fonts.load('700 24px "Cinzel"').catch(() => []),
      document.fonts.ready,
    ]).then(() => {
      renderAt(currentT);
      return true;
    });
  } else {
    window.__sutradharFontsReady = Promise.resolve(true);
  }
  window.__sutradharAssetsReady = Promise.all(_pendingAssets).then(() => {
    renderAt(currentT);
    return true;
  });

  window.__timelines = window.__timelines || {};
  window.__timelines[compositionId] = tl;
  return tl;
}
