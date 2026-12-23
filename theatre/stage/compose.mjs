// From a film's shots to a finished frame: draw the shot (or the two shots of a transition),
// join them by the transition's kind, then the finish, then the overlay (captions, titles).
import { Frame, W, H, LIGHT_SCALE } from '../core/frame.mjs';
import { Finish } from '../core/post.mjs';
import { inv, smooth, ease, clamp } from '../core/math.mjs';
import { curtains } from './curtain.mjs';

export class Composer {
  constructor(film, data, { clean = false, dry = false } = {}) {
    this.film = film;
    this.clean = clean; // a clean frame has no captions over it (thumbnails)
    this.A = new Frame();
    this.B = new Frame();
    this.O = new Frame();
    this.finish = dry ? null : new Finish(film.seed || 1); // a dry run has no picture to finish
    this.state = film.setup(data);
    this.shots = film.shots.slice().sort((a, b) => a.t0 - b.t0);
  }

  active(t) {
    const S = this.shots;
    for (let i = 0; i < S.length; i++) {
      const s = S[i], next = S[i + 1];
      const tr = next?.in || { kind: 'cut', dur: 0 };
      const half = (tr.kind === 'cut' ? 0 : tr.dur) / 2;
      if (next && t >= next.t0 - half && t < next.t0 + half) return { a: s, b: next, k: inv(next.t0 - half, next.t0 + half, t), tr };
      if (t >= s.t0 && (!next || t < next.t0 - half)) return { a: s };
    }
    return { a: S[S.length - 1] };
  }

  drawShot(fr, shot, t) {
    fr.begin();
    shot.draw(fr, t, this.state);
    fr.ctx.setTransform(1, 0, 0, 1, 0, 0);
    fr.ctx.globalAlpha = 1; fr.ctx.globalCompositeOperation = 'source-over'; fr.ctx.filter = 'none';
  }

  /** What the frame at t shows (stage/facts.mjs), of the shot that holds it. */
  facts(t) {
    const act = this.active(t), shot = act.b && act.k >= 0.5 ? act.b : act.a;
    this.drawShot(this.A, shot, t);
    return { t: Math.round(t * 1000) / 1000, shot: this.shots.indexOf(shot), ...this.A.facts };
  }

  frame(t, fi) {
    const { A, B, O } = this;
    const act = this.active(t);
    this.drawShot(A, act.a, t);
    O.begin();
    const oc = O.ctx, ol = O.lx;
    let dip = 0, flash = 0;
    if (!act.b) {
      oc.drawImage(A.cv, 0, 0); ol.drawImage(A.light, 0, 0);
    } else {
      this.drawShot(B, act.b, t);
      const { kind } = act.tr;
      const k = smooth(act.k);
      if (kind === 'dissolve') {
        oc.drawImage(A.cv, 0, 0); ol.drawImage(A.light, 0, 0);
        oc.globalAlpha = k; ol.globalAlpha = k;
        oc.drawImage(B.cv, 0, 0); ol.drawImage(B.light, 0, 0);
        oc.globalAlpha = 1; ol.globalAlpha = 1;
      } else if (kind === 'slide') {
        const e = ease.inOut(act.k);
        const dx = -W * e;
        oc.drawImage(A.cv, dx, 0); ol.drawImage(A.light, dx * LIGHT_SCALE, 0);
        oc.drawImage(B.cv, dx + W, 0); ol.drawImage(B.light, (dx + W) * LIGHT_SCALE, 0);
      } else if (kind === 'iris') {
        const [cx, cy] = act.tr.at || [W / 2, H / 2];
        const r = Math.hypot(W, H) * ease.inOut(act.k);
        oc.drawImage(A.cv, 0, 0); ol.drawImage(A.light, 0, 0);
        for (const [c, img, s] of [[oc, B.cv, 1], [ol, B.light, LIGHT_SCALE]]) {
          c.save(); c.beginPath(); c.arc(cx * s, cy * s, r * s, 0, Math.PI * 2); c.clip(); c.drawImage(img, 0, 0); c.restore();
        }
        if (r > 2) {
          oc.save(); oc.beginPath(); oc.arc(cx, cy, r, 0, Math.PI * 2);
          oc.strokeStyle = 'rgba(255,214,140,0.55)'; oc.lineWidth = 6; oc.stroke(); oc.restore();
          ol.save(); ol.beginPath(); ol.arc(cx * LIGHT_SCALE, cy * LIGHT_SCALE, r * LIGHT_SCALE, 0, Math.PI * 2);
          ol.strokeStyle = 'rgba(255,214,140,0.9)'; ol.lineWidth = 3; ol.stroke(); ol.restore();
        }
      } else if (kind === 'doors') {
        // two dark doors close over A to a thin gold seam, then part on B (the references' join
        // from one telling to the next)
        const first = act.k < 0.5;
        const src = first ? A : B;
        oc.drawImage(src.cv, 0, 0); ol.drawImage(src.light, 0, 0);
        const m = ease.inOut(clamp(first ? act.k * 2 : 2 - act.k * 2)); // 0 open .. 1 shut
        const gap = (W / 2) * (1 - m);
        oc.save(); oc.setTransform(1, 0, 0, 1, 0, 0);
        oc.fillStyle = '#0d0907';
        oc.fillRect(0, 0, W / 2 - gap, H); oc.fillRect(W / 2 + gap, 0, W / 2 - gap + 1, H);
        oc.fillStyle = `rgba(236,190,96,${0.35 + 0.5 * m})`;
        oc.fillRect(W / 2 - gap - 3, 0, 3, H); oc.fillRect(W / 2 + gap, 0, 3, H);
        oc.restore();
        ol.save(); ol.setTransform(1, 0, 0, 1, 0, 0);
        ol.globalCompositeOperation = 'destination-out';
        ol.fillRect(0, 0, (W / 2 - gap) * LIGHT_SCALE, H * LIGHT_SCALE); ol.fillRect((W / 2 + gap) * LIGHT_SCALE, 0, W * LIGHT_SCALE, H * LIGHT_SCALE);
        ol.globalCompositeOperation = 'source-over';
        ol.fillStyle = `rgba(255,214,140,${0.6 * m})`; ol.fillRect((W / 2 - gap - 4) * LIGHT_SCALE, 0, (2 * gap + 8) * LIGHT_SCALE, H * LIGHT_SCALE);
        ol.restore();
      } else {
        // dip (to dark), flash (to light), curtain: the first half shows A, the second B
        const first = act.k < 0.5;
        const src = first ? A : B;
        oc.drawImage(src.cv, 0, 0); ol.drawImage(src.light, 0, 0);
        const m = 1 - Math.abs(act.k - 0.5) * 2;
        if (kind === 'dip') dip = smooth(clamp(m * 1.15));
        if (kind === 'flash') flash = 0.78 * smooth(clamp(m * 1.1)); // a bloom of light that never whites out the frame
        if (kind === 'curtain') {
          oc.setTransform(1, 0, 0, 1, 0, 0);
          curtains(O, oc, ease.inOut(clamp(m * 1.25)), t);
        }
      }
    }
    // who is on screen: the figures of the shot that holds the frame
    this.subjects = (act.b && act.k >= 0.5 ? B : A).subjects || [];
    const post = { ...(this.film.finish?.(t, this.state) || {}) };
    post.fade = Math.max(post.fade || 0, dip);
    post.flash = Math.max(post.flash || 0, flash);
    this.finish.apply(O, t, fi, post);
    oc.setTransform(1, 0, 0, 1, 0, 0);
    O.clean = this.clean;
    this.texts = this.film.overlay?.(O, t, this.state) || [];
    return O.cv;
  }
}
