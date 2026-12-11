/**
 * Deterministic seek runtime: one paused GSAP timeline drives the film's renderWorld(t).
 * HyperFrames seeks it frame by frame (the hf-seek event or the timeline itself), so every
 * frame is a pure function of t: no Math.random(), no Date.now(), no repeating tweens.
 */

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function mountDeterministicRuntime({ compositionId, duration, renderWorld }) {
  const gsap = window.gsap;
  if (!gsap) throw new Error("GSAP must be loaded before the film mounts.");

  let current = 0;
  const renderAt = (sec) => {
    current = clamp(Number(sec) || 0, 0, duration);
    renderWorld(current);
  };
  window.renderWorld = renderAt;

  const proxy = { t: 0 };
  const tl = gsap.timeline({ paused: true });
  tl.fromTo(proxy, { t: 0 }, { t: duration, duration, ease: "none", immediateRender: false, lazy: false, onUpdate: () => renderAt(proxy.t) }, 0);

  window.addEventListener("hf-seek", (evt) => {
    const t = evt && evt.detail ? evt.detail.time : undefined;
    if (typeof t !== "number" || !Number.isFinite(t)) return;
    const c = clamp(t, 0, duration);
    tl.time(c, true);
    proxy.t = c;
    renderAt(c);
  });

  renderAt(0);
  // redraw once the web fonts are in, so text drawn on the canvas never uses a fallback face
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => renderAt(current));

  window.__timelines = window.__timelines || {};
  window.__timelines[compositionId] = tl;
  return tl;
}
