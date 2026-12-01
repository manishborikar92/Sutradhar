import { clamp, lerp, smooth } from "../core/seek_runtime.js";
import { contactShadow, ellipse, face, stroke } from "../backdrops/metric_sets.js";
import { drawMythCharacter, drawMythFace, resolveCharacterPreset } from "./character_engine.js";

const sizes = {
  lakshmana: { metres: 1.74, drawingHeight: 623 },
  nidra_devi: { metres: 1.73, drawingHeight: 649 },
  urmila: { metres: 1.64, drawingHeight: 623 },
  meghanada: { metres: 1.79, drawingHeight: 655 },
};

const resting = [[-1,[-94,-74],[-69,-16],"relax",0],[1,[89,-69],[76,-16],"relax",0]];
const arms = {
  stand: resting,
  guard: [[-1,[-97,-68],[-75,-18],"relax",0],[1,[107,-85],[106,-51],"grip",-.34]],
  salute: [[-1,[-96,-79],[-12,-97],"namaskar",.16],[1,[85,-77],[10,-97],"namaskar",-.25]],
  offer: [[-1,[-90,-69],[-71,-19],"relax",.08],[1,[104,-94],[151,-107],"palm_open",-.27]],
  consider: [[-1,[-69,-66],[-36,-49],"cup",.18],[1,[98,-86],[42,-112],"cup",-.23]],
  accept: [[-1,[-69,-66],[-39,-32],"relax",.13],[1,[87,-77],[18,-118],"cup",-.29]],
  aim: [[-1,[-83,-108],[-10,-134],"grip",.06],[1,[109,-123],[153,-133],"grip",-.20]],
  release: [[-1,[-116,-142],[-97,-155],"palm_open",-.59],[1,[110,-125],[153,-132],"grip",-.23]],
  recoil: [[-1,[-117,-118],[-142,-81],"palm_open",.20],[1,[91,-103],[107,-79],"grip",-.31]],
};
const look = {
  resolve: "determined",
  worried: "compassionate",
  soft: "smile",
};

function interpolateArms(start, end, p) {
  const blend = ([x, y], [nextX, nextY]) => [lerp(x, nextX, p), lerp(y, nextY, p)];
  return start.map(([side, elbow, wrist, palm, angle], i) => {
    const [, nextElbow, nextWrist, nextPalm, nextAngle] = end[i];
    return [side, blend(elbow, nextElbow), blend(wrist, nextWrist), p < .54 ? palm : nextPalm, lerp(angle, nextAngle, p)];
  });
}

export function drawCast(ctx, p, actor, t, phase) {
  const rig = actor.rig;
  const { metres, drawingHeight } = sizes[rig.id];
  const end = actor.to || actor.at;
  const x = lerp(actor.at[0], end[0], phase);
  const z = lerp(actor.at[1], end[1], phase);
  const ground = actor.ground ?? 0;
  const foot = p([x, ground, z]);
  const head = p([x, ground + metres, z]);
  if (foot[2] < .7 || foot[0] < -400 || foot[0] > 1480) return;
  const height = foot[1] - head[1];
  if (height < 2) return;

  const from = arms[actor.pose] || resting;
  const to = arms[actor.endPose] || from;
  const [start, finish] = actor.action || [.24, .71];
  const action = smooth(clamp((phase - start) / Math.max(.05, finish - start), 0, 1));
  const brow = action > .54 ? actor.endFeeling || actor.feeling : actor.feeling;
  const toward = actor.yaw ?? .48;
  const sway = Math.sin(t * 1.34 + x) * .025;
  const archery = ["guard", "aim", "recoil", "release"].includes(actor.pose);
  const bowExtension = lerp(actor.bow ?? 0, actor.endBow ?? actor.bow ?? 0, action);
  const inclination = actor.pose === "salute" ? .14 : -.045;
  const glanceDown = actor.pose === "salute" ? lerp(.15, .58, action) : lerp(.14, -.14, action);

  if (!actor.hideShadow) contactShadow(ctx, p, x, z, .33, .24);
  drawMythCharacter(ctx, {
    id: rig.id,
    preset: rig,
    x: foot[0],
    y: foot[1],
    t,
    scale: height / drawingHeight,
    dir: actor.face ?? 1,
    turn: toward * .50 + sway * .48,
    headTilt: inclination + sway + (actor.tilt ?? 0) * action + (actor.nod ?? 0) * .024 * action,
    headPivotY: -179,
    gaze: [toward * 1.10, glanceDown],
    expr: look[brow] || "serene",
    mouthOpen: 0,
    drawFootShadow: false,
    armBlocking: interpolateArms(from, to, action),
    heldBow: archery ? { drawn: bowExtension > .56, angle: actor.pose === "guard" ? -.22 : 0 } : null,
  });
}

export function sleepingUrmila(ctx, p, x, z, t, rig) {
  const pal = resolveCharacterPreset(rig);
  const y = .635 + Math.sin(t * 2.1) * .011;
  const spine = [[x+.48,y+.04,z+.47],[x+.72,y+.18,z+.46],[x+1.13,y+.12,z+.52],[x+1.75,y+.055,z+.55]];
  const far = [[x+.49,.59,z+.80],[x+.77,.61,z+.83],[x+1.18,.595,z+.80],[x+1.77,.59,z+.74]];
  const near = [[x+.51,.586,z+.30],[x+.80,.59,z+.20],[x+1.22,.59,z+.17],[x+1.79,.59,z+.30]];
  const end = p(spine.at(-1));
  const lead = p(spine[0]);
  const quilt = ctx.createLinearGradient(lead[0], lead[1], end[0], end[1] + 35);
  quilt.addColorStop(0, pal.dhotiA);
  quilt.addColorStop(1, pal.dhotiB);
  face(ctx,p,[...spine,...far.slice().reverse()], pal.dhotiB,"#bb8b6f",1.9);
  face(ctx,p,[...spine,...near.slice().reverse()], quilt,"#d9aa7e",1.8);
  for(let i=0;i<10;i++) {
    const f=i/10;
    const top=p([x+.59+f*1.14,.65+.13*Math.sin(f*Math.PI),z+.45+f*.10]);
    const drape=p([x+.40+f*1.14,.588,z+.20+f*.075]);
    if(top[2]>.3 && drape[2]>.3) stroke(ctx,[top,drape],i%2?"rgba(123,66,96,.65)":"rgba(235,177,146,.53)",1.54);
  }
  const head=p([x+.24,.695,z+.56]);
  if (head[2] < .3) return;
  const scale=Math.abs(p([x+.24,.927,z+.56])[1]-head[1])/108;
  ctx.save();
  ctx.translate(head[0],head[1]);
  ctx.rotate(-1.02);
  ctx.scale(scale,scale);
  ctx.translate(0,218);
  drawMythFace(ctx, { role: pal.role, turn: -.21, expr: "serene", blink: true, mouthOpen: 0, pal });
  ctx.restore();
  const hand=p([x+.46,.663,z+.39]);
  ellipse(ctx,hand[0],hand[1],16.5*scale,8.6*scale,pal.skin,-.26);
}

