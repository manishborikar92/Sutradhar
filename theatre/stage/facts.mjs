// What a frame shows, said by the code that draws it: who stands where, what each hand holds, what
// flies, who acts on whom, where the light is and whose shadow falls where. The picture and these
// facts come from the same numbers, so they cannot disagree. The action gate
// (sutradhar/gates/action.py) reads them for every frame of the film.

export const facts = () => ({ figures: [], things: [], acts: [], shadows: [], light: null });

const round = (v) => Math.round(v * 10) / 10;
const pt = ([x, y]) => [round(x), round(y)];
/** A stage point in the frame's pixels, through the camera. */
const px = (m, [x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];

/** How big one unit of a rig's own drawing is on the stage. */
export function unit(rig, pose) { const m = rig.solve(pose).torso; return m ? Math.hypot(m[0], m[1]) : pose.root?.scale ?? 1; }

/** The palm: the point of a hand that holds and touches. */
export const PALM = [0, 12];

/** A figure drawn: `held` names what its hands hold, `posed` the named pose it is in. */
export function figure(fr, rig, pose, { ground, alpha = 1, posed = null, aloft = false, vast = false } = {}) {
  if (!fr.facts || alpha <= 0.3 || !rig.byId.head || !rig.byId.handF) return;
  const m = fr.ctx.getTransform(), k = Math.hypot(m.a, m.b), u = unit(rig, pose), id = rig.identity?.id ?? '';
  const at = (part, xy) => rig.point(pose, part, xy);
  const head = at('head', [14, -38]), crown = at('head', [0, -80]), r = 40 * u * (rig.identity?.headScale ?? 1);
  const hold = (side) => (pose.hold && side in pose.hold ? pose.hold[side] : rig.identity?.holds?.[side]) ?? null;
  const x = pose.root.x, feet = px(m, [x, ground]), top = px(m, crown);
  fr.facts.figures.push({
    id, x: round(x), ground: round(ground), u: Math.round(u * 1000) / 1000, tall: round(ground - crown[1]), dir: pose.root.flip ? -1 : 1,
    head: pt(head), r: round(r), chest: pt(at('torso', [32, -110])), hands: { F: pt(at('handF', PALM)), B: pt(at('handB', PALM)) },
    holds: { F: hold('F'), B: hold('B') }, pose: posed, aloft, ...(vast || rig.identity?.vast ? { vast: true } : {}),
    seen: { head: pt(px(m, head)), r: round(r * k), box: [round(feet[0] - 80 * u * k), round(top[1]), round(feet[0] + 80 * u * k), round(feet[1])] },
  });
}

/** Something held, flying or fallen. where: 'hand' (with `by`), 'air' (with its velocity `v`) or 'ground'. */
export function thing(fr, { id, kind, where, by = null, tip, tail = null, a = null, v = null, target = null, to = null }) {
  if (!fr.facts) return;
  fr.facts.things.push({ id, kind, where, by, to, tip: pt(tip), tail: tail && pt(tail), a: a == null ? null : Math.round(a * 1000) / 1000, v: v && pt(v), target: target && pt(target) });
}

/** An action under way: `by` does it to `to`. mark and touch: the point it must meet and what meets it. */
export function act(fr, { kind, by, to = null, mark = null, touch = null }) {
  if (fr.facts) fr.facts.acts.push({ kind, by, to, mark: mark && pt(mark), touch: touch && pt(touch) });
}
