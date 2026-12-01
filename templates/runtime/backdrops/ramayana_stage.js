import { clamp, lerp, mulberry32, smooth } from "../core/seek_runtime.js";
import {
  WIDTH, HEIGHT, TAU, projectCamera, ground, hut, lightAt, chamberWall, bed, citadel,
  FOREST_TREES, paintTree, ellipse, outline, radial, stroke, verticalGrade, worldLine,
} from "./metric_sets.js";
import { drawCast, sleepingUrmila } from "../rigs/ramayana_cast.js";

const rand = mulberry32(14279);
const sparks = Array.from({ length: 39 }, () => ({ x: rand(), y: rand(), size: rand(), speed: rand(), phase: rand()*TAU }));
const plants = Array.from({ length: 47 }, () => [(rand()-.5)*11, 1+rand()*13, rand(), rand()]);
const stars = Array.from({ length: 54 }, () => [(rand()-.5)*41, 4.5+rand()*18, 43+rand()*13, rand()]);
const COLOR_WASH = {
  woods: ["#171e33", "#355766", "#222e3f"],
  palace: ["#30263c", "#554151", "#292235"],
  lanka: ["#4b374b", "#bd8267", "#4b3849"],
};

function lens(stage, elapsed) {
  const p = clamp(elapsed,0,1);
  const u = lerp(p, smooth(p), .22);
  const travel = (start, end) => start.map((value, i) => lerp(value, end[i], u));
  const camera=stage.camera;
  return projectCamera(
    travel(camera.eye, camera.endEye || camera.eye),
    travel(camera.target, camera.endTarget || camera.target),
    lerp(camera.focal, camera.endFocal || camera.focal, u)
  );
}

function sky(ctx, project, world, t) {
  verticalGrade(ctx,...COLOR_WASH[world]);
  if (world==="palace") return;
  const s = project(world==="woods" ? [12,18,49] : [-8,10,58]);
  const tint = world==="woods" ? "rgba(155,208,198,.31)" : "rgba(250,181,111,.49)";
  radial(ctx,s[0],s[1],world==="woods"?354:690,tint);
  ellipse(ctx,s[0],s[1],world==="woods"?49:81,world==="woods"?49:81,world==="woods"?"#bdcdd1":"#edb688");
  if (world==="woods") {
    for(const [x,y,z,brightness] of stars) {
      const [a,b,depth] = project([x,y,z]);
      if (depth>1 && a>=0 && a<=WIDTH && b>=7) ellipse(ctx,a,b,brightness*1.15+.3,brightness*1.05+.38,`rgba(217,222,190,${.13+.50*brightness+.07*Math.sin(t+x)})`);
    }
  }
}

function grass(ctx, project, t, near) {
  for(const [x,z,r,phase] of plants) {
    if ((z<3.45)!==near) continue;
    const p=project([x,0,z]), tip=project([x+.16,.11+.38*r,z+.09]);
    if(p[2]<.7 || p[0]<-110 || p[0]>WIDTH+110 || p[1]>HEIGHT+110 || p[1]<200) continue;
    const h=Math.max(3,p[1]-tip[1]), sway=Math.sin(t*2.4+phase*7)*h*.14;
    const color=near?"#253742":r<.43?"#4b6662":"#344f52";
    for (const sign of [-1,1]) {
      outline(ctx,[[p[0],p[1]],[p[0]+sign*h*.4+sway,tip[1]],[p[0]+sign*h*.33+sway,p[1]-h*.41],[p[0]+sign*h*.075,p[1]]],color);
    }
  }
}
function motes(ctx, mode, t) {
  const isBattle=mode==="lanka";
  const count=isBattle?39:mode==="woods"?28:17;
  for(let i=0;i<count;i++) {
    const point=sparks[i], v=.37+point.speed;
    const x=(((point.x*1290+t*(isBattle?134:47)*v+Math.sin(point.phase+t*1.11)*36)%1290)+1290)%1290-100;
    const y=(((point.y*1120-t*(isBattle?54:-9)*v+Math.cos(t*1.66+point.phase)*31)%1120)+1120)%1120+258;
    const alpha=(.29+.27*Math.sin(t*(1+v*.36)+point.phase))*point.size;
    const shade=isBattle?"255,181,113":mode==="woods"?"219,231,167":"242,204,159";
    ellipse(ctx,x,y,.56+point.size*(isBattle?4:2.45),.6+point.speed*1.2,`rgba(${shade},${alpha})`,-.34);
  }
}
function atmosphericLayer(ctx, p, kind, t) {
  const dist = kind==="lanka" ? 10 : 9;
  for (let i=0;i<3;i++) {
    const [sx,sy] = p([Math.sin(t*(.36+i*.06)+i)*2+i-1, .24+i*.14, dist+i*2]);
    const radius=370+i*100;
    ctx.save();
    ctx.translate(sx,sy);
    ctx.scale(1,.19+i*.045);
    radial(ctx,0,0,radius,kind==="lanka"?"rgba(213,150,121,.17)":"rgba(122,166,165,.129)");
    ctx.restore();
  }
}
function releaseFlash(ctx, project, stage, local, duration, worldTime) {
  if (!stage.release || local < stage.release.at) return;
  const k = (local-stage.release.at)/stage.release.duration;
  if(k>=1) return;
  const wave=lerp(stage.release.startX,stage.release.endX,k);
  const p2=project([wave,1.34,.20+stage.release.z]);
  const p1=project([wave-.90,1.36,stage.release.z]);
  if(p2[2]<1 || p1[2]<1) return;
  ctx.save();
  ctx.globalAlpha=Math.max(.1,Math.sin(Math.PI*Math.min(.87,.19+k)));
  radial(ctx,p2[0],p2[1],89,"rgba(249,172,96,.29)");
  stroke(ctx,[p1,p2],"rgba(237,182,126,.83)",4.75);
  stroke(ctx,[[p1[0]+31,p1[1]],p2],"#fbe6a3",1.93);
  ctx.restore();
}

export function drawMetricRamayana(ctx, stage, t, localT, duration) {
  const elapsed=localT/Math.max(.001,duration);
  const project=lens(stage,elapsed);
  const kind=stage.set;
  const season=stage.season ? clamp(elapsed,0,1) : 0;
  sky(ctx,project,kind,t);
  ground(ctx,project,kind);
  if (kind==="palace") chamberWall(ctx,project,t,season);
  const layers=[];
  const place=(x,z,draw)=>layers.push({depth:project([x,0,z])[2],draw});
  if(kind==="woods") {
    for (const tree of FOREST_TREES) place(tree[0],tree[1],()=>paintTree(ctx,project,tree,t));
    if(stage.hut) place(stage.hut[0],stage.hut[1]+.47,()=>hut(ctx,project,...stage.hut,t));
    grass(ctx,project,t,false);
  } else if(kind==="palace") {
    const lamp=stage.lamp || [-1.63,.12,4.78];
    if(stage.bed) place(stage.bed[0]+1,stage.bed[1]+.49,()=>{
      bed(ctx,project,...stage.bed);
      if(stage.asleep) sleepingUrmila(ctx,project,...stage.bed,t,stage.sleeping_rig);
    });
    place(lamp[0],lamp[2],()=>lightAt(ctx,project,...lamp,t,1.15));
  } else if(kind==="lanka") {
    place(0,18,()=>citadel(ctx,project,t));
  }
  for (const actor of stage.cast || []) {
    const at=actor.at;
    const to=actor.to || at;
    place(lerp(at[0],to[0],elapsed),lerp(at[1],to[1],elapsed),()=>drawCast(ctx,project,actor,t,elapsed));
  }
  layers.sort((a,b)=>b.depth-a.depth);
  let hazeDrawn=false;
  for (const item of layers) {
    if (!hazeDrawn && item.depth < 12 && kind!=="palace") {
      atmosphericLayer(ctx,project,kind,t);
      hazeDrawn=true;
    }
    item.draw();
  }
  if (kind==="woods") grass(ctx,project,t,true);
  releaseFlash(ctx,project,stage,localT,duration,t);
  motes(ctx,kind,t);
}

