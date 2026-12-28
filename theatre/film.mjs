// A film: a cast and a chain of plates, each anchored to a word of the narration. An episode's
// film.mjs declares only that; this module turns it into what the renderer plays:
//
//   import { film, chain } from '../../theatre/film.mjs';
//   const { plates, plate } = chain();
//   plate(['hook', 0, -0.6], { place: 'sea', focus: [540, 760] }, (fr, t, S, sh) => {
//     shoot(fr, sh, t);
//     nightSea(fr, t, { phase: 0.5 });
//   });
//   ...
//   export default film({ seed: 20261220, cast: () => ({ king: humanoid(CAST.yudhishthira) }), plates });
//
// A plate starts on [line id, word index, offset s] of the narration, on a moment that has no words
// ([moment id]), on the silence after a line ([line id, 'hold', offset s]) or at a time in seconds; it says what it shows in its spec (stage/direct.mjs: place, who to look at, and only
// where it matters a size, angle, move or transition) and draws itself. The director plans every
// shot from the story's beats; the narration's word timings place the captions; the timeline's
// events give the times the sound and the picture share (S.event(id)).
import { direct, coverage } from './stage/direct.mjs';
import { dust } from './stage/plate.mjs';
import { captions } from './stage/captions.mjs';

/** The look every film is finished in: warm bloom, a heavy vignette, coarse film grain, a little
 * flicker of the lamps and the warm lift of the shadows, as the reference films are graded. */
export const FINISH = { focus: [0.5, 0.5], bloom: 0.7, vignette: 0.9, warmth: 0.65, coarse: 1, flicker: 1, lift: 0.45 };

/** A plate: where it starts, what it shows, how it draws; `tr` fixes the transition into it. */
export function plate(at, spec, draw, tr = null) {
  return { at, spec, draw, in: tr };
}

/** A chain of plates written in order: `const { plates, plate } = chain();` then plate(...) adds. */
export function chain() {
  const plates = [];
  return { plates, plate: (at, spec, draw, tr = null) => { plates.push(plate(at, spec, draw, tr)); } };
}

/**
 * Make a film. cast(S, data) returns the film's puppets and anything its plates share; plates is
 * the chain of plates in order; seed seeds every drawing; finish(t, S) may change the grade.
 */
export function film({ seed, plates, cast = () => ({}), finish = null, fps = 30 }) {
  const F = {
    fps,
    seed,
    duration: 60,
    shots: [],
    setup(data) {
      if (data?.duration) F.duration = data.duration;
      const cues = data?.cues || [];
      const words = {};
      for (const c of cues) words[c.id] = c.phrases.flatMap((p) => p.words);
      const at = (a) => {
        if (typeof a === 'number') return a;
        const [line, w, dt = -0.12] = a;
        if (w === undefined || w === 'hold') { // the moment itself, or the silence after its words
          const m = data?.moments?.[line];
          if (!m) throw new Error(`no moment ${line} in the story`);
          return m[w ? 1 : 0] + (w ? a[2] ?? 0 : 0);
        }
        const ws = words[line];
        if (!ws || !ws[w]) throw new Error(`no word ${w} in line ${line}`);
        return ws[w][1] + dt;
      };
      const events = Object.fromEntries((data?.timeline?.events || []).map((e) => [e.id, e.t]));
      const S = {
        texts: (data?.timeline?.texts || []).filter((x) => x.kind !== 'title').map((tx) => ({ ...tx, ...(cues.find((q) => q.id === tx.id) || {}) })),
        /** When a timeline event happens (the sound and the picture share it), or `or` if it has none. */
        event: (id, or) => events[id] ?? or,
        /** When word w of line `line` starts (the narration's own timing). */
        word: (line, w, dt = 0) => at([line, w, dt]),
      };
      Object.assign(S, cast(S, data));
      const shots = plates.map((p) => ({ t0: Math.max(0, at(p.at)), in: p.in, fixedIn: !!p.in, draw: p.draw, spec: typeof p.spec === 'function' ? p.spec(S) : p.spec }));
      shots[0].t0 = 0;
      shots.forEach((s, i) => { s.t1 = i + 1 < shots.length ? shots[i + 1].t0 : F.duration; });
      direct(shots, data?.beats || []);
      if (process.env.COVERAGE) console.error(coverage(shots));
      for (const s of shots) { const d = s.draw; s.draw = (fr, t, S2) => d(fr, t, S2, s); }
      F.shots = shots;
      return S;
    },
    finish(t, S) {
      return { ...FINISH, ...(finish?.(t, S) || {}) };
    },
    overlay(fr, t, S) {
      fr.ctx.setTransform(1, 0, 0, 1, 0, 0);
      dust(fr, t, { alpha: 0.45 });
      return fr.clean ? [] : captions(fr.ctx, t, S.texts);
    },
  };
  return F;
}
