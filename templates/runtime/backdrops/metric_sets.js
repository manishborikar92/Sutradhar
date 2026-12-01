import { clamp, lerp, mulberry32 } from "../core/seek_runtime.js";

export const WIDTH = 1080;
export const HEIGHT = 1920;
export const TAU = Math.PI * 2;

const subtract = (a, b) => a.map((value, index) => value - b[index]);
const dot = (a, b) => a.reduce((sum, value, index) => sum + value * b[index], 0);
const cross = ([ax, ay, az], [bx, by, bz]) => [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
const unit = (v) => {
  const length = Math.hypot(...v);
  return v.map((n) => n / length);
};

export function projectCamera(eye, target, focal) {
  const forward = unit(subtract(target, eye));
  const right = unit(cross([0, 1, 0], forward));
  const up = cross(forward, right);
  const project = (position) => {
    const relative = subtract(position, eye);
    const depth = dot(relative, forward);
    const safeDepth = Math.max(0.18, depth);
    return [540 + focal * dot(relative, right) / safeDepth, 913 - focal * dot(relative, up) / safeDepth, depth];
  };
  return project;
}

export function outline(ctx, points, fill, line, width = 1) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const p of points.slice(1)) ctx.lineTo(p[0], p[1]);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (line) {
    ctx.strokeStyle = line;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

export function stroke(ctx, points, color, width) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const p of points.slice(1)) ctx.lineTo(p[0], p[1]);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

export function ellipse(ctx, x, y, rx, ry, color, rotation = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(.2, rx), Math.max(.2, ry), rotation, 0, TAU);
  ctx.fill();
}

export function radial(ctx, x, y, radius, color, edge = "transparent") {
  const grad = ctx.createRadialGradient(x, y, 3, x, y, Math.max(4, radius));
  grad.addColorStop(0, color);
  grad.addColorStop(1, edge);
  ctx.fillStyle = grad;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

export function verticalGrade(ctx, top, middle, bottom) {
  const grad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  grad.addColorStop(0, top);
  grad.addColorStop(.49, middle);
  grad.addColorStop(1, bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

export function face(ctx, p, points, fill, line, width) {
  const xy = points.map(p);
  if (xy.some((spot) => spot[2] < .2)) return;
  outline(ctx, xy, fill, line, width);
}

export function box(ctx, p, x, y, z, w, h, d, colors) {
  const a = [x, y, z], b = [x + w, y, z], c = [x + w, y, z + d], e = [x, y, z + d];
  const lift = ([u, v, k]) => [u, v + h, k];
  const [aa, bb, cc, ee] = [a, b, c, e].map(lift);
  const faces = [
    [[a, b, bb, aa], colors[0]],
    [[a, e, ee, aa], colors[1]],
    [[b, c, cc, bb], colors[1]],
    [[e, c, cc, ee], colors[0]],
    [[aa, bb, cc, ee], colors[2]],
  ].sort(([left], [right]) => right.reduce((sum, point) => sum + p(point)[2], 0) - left.reduce((sum, point) => sum + p(point)[2], 0));
  for (const [points, color] of faces) face(ctx, p, points, color, colors[3] || null, 1.1);
}

export function worldLine(ctx, p, points, color, width) {
  const xy = points.map(p);
  if (xy.every((spot) => spot[2] > .2)) stroke(ctx, xy, color, width);
}

const rng = mulberry32(5423);
const details = Array.from({ length: 155 }, () => ({ x: rng(), z: rng(), a: rng(), w: rng() }));

export function ground(ctx, p, kind) {
  const palette = {
    woods: ["#224047", "#111b27", "rgba(125,173,151,.19)", "rgba(9,19,27,.65)"],
    palace: ["#6a4a4b", "#271d31", "rgba(249,190,124,.13)", "rgba(26,21,41,.35)"],
    lanka: ["#80614e", "#352637", "rgba(251,189,126,.26)", "rgba(29,24,42,.34)"],
  }[kind];
  const vanishingY = clamp(p([0, 0, 110])[1], 420, 1270);
  const color = ctx.createLinearGradient(0, vanishingY, 0, HEIGHT);
  color.addColorStop(0, palette[0]);
  color.addColorStop(1, palette[1]);
  ctx.fillStyle = color;
  ctx.fillRect(0, vanishingY + 5, WIDTH, HEIGHT - vanishingY);
  if (kind !== "woods") {
    const breadth = kind === "lanka" ? 2.15 : 1.32;
    const length = kind === "lanka" ? 1.42 : 1.16;
    for (let row = 12; row >= 1; row--) {
      const z = row * length;
      const offset = row % 2 ? breadth / 2 : 0;
      for (let col = -6; col <= 6; col++) {
        const x = col * breadth + offset;
        const center=p([x + breadth / 2, 0, z + length / 2]);
        if(center[2] < .6 || center[0]<-1800 || center[0]>WIDTH+1800 || center[1]>HEIGHT+370) continue;
        const tile = ((col * 13 + row * 9) % 5 + 5) % 5;
        const fill = tile === 0 ? palette[2] : tile === 4 ? "rgba(48,32,47,.13)" : null;
        face(ctx,p,[[x,.003,z],[x+breadth,.003,z],[x+breadth,.003,z+length],[x,.003,z+length]],fill,palette[3],1.05);
      }
    }
  }
  for (const point of details) {
    const x = (point.x - .5) * 25;
    const z = point.z * 37 + 1;
    const origin = p([x, .004, z]);
    if (origin[2] < 1 || origin[0] < -50 || origin[0] > WIDTH + 50 || origin[1] > HEIGHT) continue;
    const length = (kind === "woods" ? .18 : .35) * (.5 + point.w);
    worldLine(ctx, p, [[x, .006, z], [x + length, .006, z + .10 * point.a]], point.a < .45 ? palette[2] : palette[3], 1 + point.w * 1.4);
  }
}

export function contactShadow(ctx, p, x, z, rx = .35, rz = .22) {
  const pts = Array.from({ length: 16 }, (_, i) => {
    const a = TAU * i / 16;
    return [x + rx * Math.cos(a), .007, z + rz * Math.sin(a)];
  });
  face(ctx, p, pts, "rgba(11,12,23,.32)");
}

export function lightAt(ctx, p, x, y, z, t, strength = 1) {
  const [sx, sy, depth] = p([x, y, z]);
  if (depth < .5 || sx < -210 || sx > WIDTH + 210) return;
  const scale = Math.max(.5, Math.min(5, Math.abs(p([x, y + .26, z])[1] - sy) / 32));
  const wave = .84 + .13 * Math.sin(t * 10.1 + x * 2);
  radial(ctx, sx, sy, 98 * scale, `rgba(241,149,58,${wave * .19 * strength})`);
  ellipse(ctx, sx, sy + 8 * scale, 11 * scale, 3.4 * scale, "#663f3b");
  outline(ctx, [[sx - 4 * scale, sy + 6 * scale], [sx + Math.sin(t * 12) * 2 * scale, sy - 11 * wave * scale], [sx + 5 * scale, sy + 7 * scale]], "#ffce77");
  ellipse(ctx, sx, sy + 4 * scale, 2.8 * scale, 3.7 * scale, "#fff0c1");
}

function tree(ctx, p, x, z, h, wide, shade, t, variant) {
  const base = p([x, 0, z]);
  if (base[2] < .7 || base[0] < -1450 || base[0] > WIDTH + 1450) return;
  const crown = p([x - .56 * variant, h, z]);
  const w = Math.abs(p([x + wide, 0, z])[0] - base[0]);
  const [bx, by] = base;
  const [tx, ty] = crown;
  const midX = lerp(bx, tx, .48);
  const midY = lerp(by, ty, .48);
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(bx - 1.9 * w, by + w * .25);
  ctx.bezierCurveTo(bx - .45 * w, by - w, midX - .8 * w, midY + w, tx - .38 * w, ty + w);
  ctx.lineTo(tx + .26 * w, ty);
  ctx.bezierCurveTo(midX + .2 * w, midY, bx + .4 * w, by - .75 * w, bx + 1.37 * w, by + w * .15);
  ctx.quadraticCurveTo(bx, by - .1 * w, bx - 1.9 * w, by + w * .25);
  ctx.fill();
  for (const side of [-1, 1]) {
    const bend = p([x + side * (1.8 + .45 * variant), h * .75, z + .3]);
    const start = p([x, h * (.52 + .035 * side), z]);
    ctx.strokeStyle = shade;
    ctx.lineWidth = Math.max(2, w * .63);
    ctx.beginPath();
    ctx.moveTo(start[0], start[1]);
    ctx.quadraticCurveTo(start[0] + side * w, bend[1] + w, bend[0], bend[1]);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const offset = i * 2.4 + variant;
      ellipse(ctx, bend[0] + (Math.sin(offset) + i * .20) * 1.48 * w + Math.sin(t * .55 + i) * 3,
        bend[1] + Math.cos(offset) * w, w * (1.2 + i * .11), w * (.52 + .12 * (i % 3)), shade, -.22);
    }
  }
  const sheen = variant < .6 ? "rgba(169,169,127,.13)" : "rgba(155,182,156,.10)";
  for (let i = 0; i < 6; i++) {
    const start = p([x + (i - 3) * .075, .11, z - .04]);
    const end = p([x + (i - 3) * .049 - .35 * variant, h * (.4 + .055 * i), z - .05]);
    ctx.strokeStyle = sheen;
    ctx.lineWidth = Math.max(.8, .04 * w);
    ctx.beginPath();
    ctx.moveTo(start[0], start[1]);
    ctx.quadraticCurveTo(start[0] * .48 + end[0] * .52 - w * .11, (start[1] + end[1]) * .49, end[0], end[1]);
    ctx.stroke();
  }
}

export const FOREST_TREES = [
  [-12, 28, 11.3, .7, "#294a51", .2], [-8.1, 23, 9.3, .48, "#294754", .5], [-5, 20, 9.8, .48, "#263f4c", .9],
  [-2.1, 26, 14, .65, "#2f4a50", .4], [1, 21, 9.8, .42, "#2a4350", .2], [4.1, 24, 11, .48, "#2d4652", .75],
  [7, 19, 9.2, .59, "#243d4a", .8], [11, 16, 10.1, .54, "#203745", .3],
  [-7.4, 12.4, 10.1, .68, "#1e323e", .45], [-3.4, 14.3, 9.7, .59, "#203742", .84],
  [3.4, 13.1, 10.3, .73, "#1c3640", .12], [6.2, 8.5, 8.8, .61, "#162d38", .5],
  [-4.35, 5.25, 9.2, .52, "#172933", .23], [4.4, 3.6, 8.2, .49, "#152530", .65],
];
export function paintTree(ctx, p, data, t) {
  const [x, z, h, w, shade, variant] = data;
  tree(ctx, p, x, z, h, w, shade, t, variant);
}

export function hut(ctx, p, cx, z, t) {
  const wall = 2.38, peak = 4.06, a = cx - 2.36, b = cx + 2.36, rear = z + 3.2;
  const doorL = cx - .63, doorR = cx + .63, lintel = 2.14;
  const near=p([cx,.23,z]);
  const far=p([cx,2.92,z]);
  const amber=ctx.createLinearGradient(near[0]-100,near[1],far[0]+130,far[1]);
  amber.addColorStop(0,"#694b41");
  amber.addColorStop(.38,"#8a6148");
  amber.addColorStop(.74,"#65483b");
  amber.addColorStop(1,"#4e3c3d");
  face(ctx, p, [[a, 0, z], [a, wall, z], [a, wall, rear], [a, 0, rear]], "#634736", "#312d32");
  face(ctx, p, [[b, 0, z], [b, wall, z], [b, wall, rear], [b, 0, rear]], "#4e3b38", "#2b2934");
  face(ctx, p, [[a, 0, z], [doorL, 0, z], [doorL, wall, z], [a, wall, z]], amber, "#4d3c33");
  face(ctx, p, [[doorR, 0, z], [b, 0, z], [b, wall, z], [doorR, wall, z]], amber, "#4d3c33");
  face(ctx, p, [[doorL, lintel, z], [doorR, lintel, z], [b, wall, z], [a, wall, z]], "#8b6447");
  face(ctx, p, [[doorL, 0, z + .04], [doorR, 0, z + .04], [doorR, lintel, z + .04], [doorL, lintel, z + .04]], "#44323b");
  face(ctx, p, [[doorL, 0, z + .03], [doorR, 0, z + .03], [doorR - .17, .22, z + .03], [doorL + .17, .22, z + .03]], "#a4744c");
  const light = p([cx + .39, .62, z - .11]);
  if (light[2] > .5) radial(ctx, light[0], light[1], Math.min(220, 850 / light[2]), "rgba(237,148,65,.25)");
  for (const offset of [-.26, .29]) {
    const u = cx + offset;
    const pillow = p([u - .16, .27, z - .01]);
    const legs = p([u + .19, .20, z - .01]);
    const span = Math.abs(legs[0] - pillow[0]);
    if (pillow[2] > .4) {
      ellipse(ctx, (legs[0] + pillow[0]) / 2, legs[1], span * .65, span * .20, offset < 0 ? "#6b5254" : "#a15a4e", -.04);
      ellipse(ctx, pillow[0], pillow[1], span * .20, span * .18, "#ae7758");
    }
  }
  face(ctx, p, [[a - .29, wall - .16, z - .42], [cx, peak, z], [cx, peak - .11, rear], [a - .22, wall, rear + .18]], "#916949", "#c29866", 1.4);
  face(ctx, p, [[b + .28, wall - .16, z - .42], [cx, peak, z], [cx, peak - .11, rear], [b + .2, wall, rear + .18]], "#635244", "#514340", 1.4);
  face(ctx, p, [[a - .28, wall - .12, z - .44], [cx, peak, z - .10], [b + .29, wall - .12, z - .44]], "#70503e", "#b48156", 2);
  for (let i = 0; i <= 30; i++) {
    const u = i / 30;
    worldLine(ctx, p, [[lerp(cx - .075, cx + .075, u), peak - .10, z - .14], [lerp(a - .28, b + .27, u), wall - .14 + .07 * Math.sin(i * 8), z - .46]],
      i % 3 ? "rgba(201,154,95,.38)" : "rgba(52,39,38,.72)", 1.75);
  }
  for (let i = 0; i < 23; i++) {
    const x = a + i * .21;
    if (x > doorL && x < doorR) continue;
    worldLine(ctx, p, [[x, .04, z - .014], [x + .01 * Math.sin(i), wall - .12, z - .014]], i % 2 ? "#694c3e" : "#9d7550", 1.35);
  }
  for (const [left,right] of [[a,doorL],[doorR,b]]) {
    for (const y of [.21,.36,1.37,1.47,2.25]) {
      worldLine(ctx,p,[[left,y,z-.036],[right,y,z-.036]],y===.36?"#ab7953":"rgba(58,39,39,.65)",y===.36?3.3:1.75);
    }
    for(let i=0;i<10;i++) {
      const x=lerp(left+.08,right-.08,(i+.2)/10);
      worldLine(ctx,p,[[x,1.36,z-.044],[x+.07,1.49,z-.044]],"#ba8b5f",1.35);
    }
  }
  for (const x of [doorL, doorR]) box(ctx, p, x - .064, 0, z - .13, .13, lintel, .12, ["#9d7955", "#72533f", "#c09662"]);
  box(ctx, p, doorL - .08, lintel, z - .13, 1.43, .10, .13, ["#9d7955", "#72533f", "#c09662"]);
  lightAt(ctx, p, cx + .39, .66, z - .13, t, .8);
}

export function chamberWall(ctx, p, t, season) {
  const z = 7.1, cx = .88, radius = 1.03, sill = 1.02, spring = 2.43;
  const arch = [[cx - radius, sill, z], [cx - radius, spring, z]];
  for (let i = 0; i <= 18; i++) {
    const angle = Math.PI * (1 - i / 18);
    arch.push([cx + Math.cos(angle) * radius, spring + Math.sin(angle) * 1.08, z]);
  }
  arch.push([cx + radius, sill, z]);
  const wallTint = ctx.createLinearGradient(50,470,951,1320);
  wallTint.addColorStop(0,"#5b4658"); wallTint.addColorStop(.47,"#795761"); wallTint.addColorStop(1,"#503e51");
  face(ctx, p, [[-8, 0, z + .04], [8, 0, z + .04], [8, 5.4, z + .04], [-8, 5.4, z + .04]], wallTint, "#433344");
  face(ctx,p,[[-8,.06,z],[8,.06,z],[8,.83,z],[-8,.83,z]],"#5c444f","#775760",1.8);
  for(let i=-12;i<13;i++) {
    const x=i*.37;
    for(const y of [.46,4.27]) {
      const diamond = [[x-.08,y,z-.012],[x,y+.067,z-.012],[x+.08,y,z-.012],[x,y-.067,z-.012]];
      face(ctx,p,diamond,i%3?"#816164":"#b5866e","#6b505a",1.1);
    }
  }
  for(const y of [.17,.29,.71,.87,4.11,4.41]) {
    worldLine(ctx,p,[[-8,y,z-.02],[8,y,z-.02]],y>.8?"#90696a":"#79585f",2);
  }
  const archXY = arch.map(p);
  ctx.save();
  outline(ctx, archXY, "#233a54", "#d4a572", 8);
  ctx.clip();
  const moonP = p([cx + .37 - season * .38, 2.81 - .12 * season, z - .02]);
  const w = Math.abs(p([cx + .62, 2.8, z])[0] - moonP[0]) + 85;
  radial(ctx, moonP[0], moonP[1], w, season > .45 ? "rgba(208,152,121,.31)" : "rgba(146,177,224,.36)");
  ellipse(ctx, moonP[0], moonP[1], 26 + 13 * season, 26 + 13 * season, season > .45 ? "#efbb94" : "#d8deca");
  for (let i = -3; i < 4; i++) {
    const ridge = [[cx - 1.7, 1.09 + i * .055, z], [cx - .5, 1.62 + i * .06, z], [cx + .1, 1.43 + i * .055, z], [cx + 1.41, 1.65 + i * .067, z], [cx + 1.55, .9, z], [cx - 1.55, .9, z]];
    face(ctx, p, ridge, i < 1 ? "#243746" : "rgba(45,74,90,.22)");
  }
  if (season > 0) {
    for (let i = 0; i < 26; i++) {
      const x = (i * 173 + t * 45) % 1250;
      const y = (i * 113 + t * (114 + i % 7)) % 1490;
      stroke(ctx, [[x, y], [x - 4 - season * 8, y + 15 + season * 18]], "rgba(192,206,232,.43)", 1.4);
    }
  }
  ctx.restore();
  const archEdge = arch.map(([x,y,z]) => [cx+(x-cx)*1.115,sill+(y-sill)*1.072,z-.031]);
  face(ctx,p,archEdge,null,"#c09378",2.6);
  for(let index=1;index+1<arch.length;index+=2) {
    worldLine(ctx,p,[arch[index],archEdge[index]],"#9d756e",1.8);
  }
  for (const x of [-2.7, -.58, 2.45, 4.1]) {
    box(ctx, p, x, 0, z - .18, .19, 4.7, .23, ["#8f655d", "#5b414b", "#a87966"]);
    box(ctx, p, x - .07, .02, z - .27, .34, .24, .40, ["#a07768", "#604653", "#c7967c"]);
    for(const i of [.044,.086,.133]) worldLine(ctx,p,[[x+i,.33,z-.195],[x+i,4.58,z-.195]],"#b38775",1.3);
    box(ctx,p,x-.07,4.56,z-.22,.33,.13,.33,["#b78c74","#76505c","#c6997a"]);
    box(ctx,p,x-.02,1.05,z-.25,.23,.07,.33,["#ad8771","#76505c","#c6997a"]);
  }
  for (const y of [.20, .37, 4.5, 4.7]) worldLine(ctx, p, [[-7, y, z - .15], [7, y, z - .15]], y > 4 ? "#9f7462" : "#73545a", y > 4 ? 4 : 2);
  worldLine(ctx, p, [[cx - 1.19, sill - .05, z - .09], [cx + 1.19, sill - .05, z - .09]], "#b78e77", 6);
  for (const offset of [-.43, .43]) {
    worldLine(ctx, p, [[cx + offset, sill, z - .017], [cx + offset, spring + .83, z - .017]], "rgba(134,100,88,.87)", 4);
  }
}

export function bed(ctx, p, x, z) {
  for (const l of [x, x + 1.94]) for (const k of [z, z + .91]) box(ctx, p, l, 0, k, .13, .45, .13, ["#754b43", "#503746", "#c2936e"]);
  box(ctx, p, x - .08, .35, z - .06, 2.19, .15, 1.10, ["#a97755", "#6e4a47", "#cc976b", "#60404a"]);
  box(ctx, p, x - .055, .49, z - .047, 2.13, .095, 1.07, ["#80546a", "#603c58", "#9a6473", "#6f4a64"]);
  for (let i = 0; i < 17; i++) {
    const u = x + i * .126;
    worldLine(ctx, p, [[u, .488, z - .073], [u + .07, .384, z - .073]], "#d3a073", 1.3);
  }
  box(ctx, p, x + .08, .585, z + .16, .54, .075, .58, ["#a06e73", "#815460", "#b88889", "#794f68"]);
}

export function citadel(ctx, p, t) {
  for (const x of [-10.7, -5.86, 4.55, 9.4]) {
    const h = 7.3 + .32 * Math.sin(x);
    box(ctx, p, x, 0, 16.5, 3.45, h, 3, ["#976e59", "#6e5050", "#b28868", "#6a4d47"]);
    box(ctx, p, x - .14, h, 16.39, 3.72, .44, 3.27, ["#b18564", "#815c52", "#c99a6e"]);
    for (let i = 0; i < 6; i++) box(ctx, p, x + i * .62 -.09, h + .43, 16.39, .36, .67, .65, ["#a67c62", "#6b5254", "#c99e7e"]);
    for (const y of [2.1, 3.45, 5.65, 6.15]) worldLine(ctx, p, [[x, y, 16.48], [x + 3.45, y, 16.48]], "rgba(59,41,56,.45)", 2.1);
    const anchor = [x + 1.42, h + .48, 16.9], top = [x + 1.42, h + 2.84, 16.9];
    worldLine(ctx, p, [anchor, top], "#604555", 3);
    const wave = .16 * Math.sin(t * 4.4 + x);
    face(ctx, p, [top, [x + 2.6, h + 2.56 + wave, 16.9], [x + 2.05, h + 2.27, 16.9], [x + 1.42, h + 2.22, 16.9]], x < 0 ? "#ab645d" : "#925059");
  }
  const x = 0, z = 18.2;
  face(ctx, p, [[-5,0,z],[-5,7.6,z],[-1.56,6.0,z],[-1.59,0,z]], "#a4775c", "#674d52", 2);
  face(ctx, p, [[1.61,0,z],[1.56,6,z],[5,7.6,z],[5,0,z]], "#9a705d", "#684e51", 2);
  const bridge = [[-5,7.6,z],[5,7.6,z],[5,5.2,z],[1.58,4.5,z]];
  for (let i = 0; i <= 18; i++) {
    const a = i / 18 * Math.PI;
    bridge.push([x + Math.cos(a) * 1.59, 4.49 + Math.sin(a) * 1.52, z]);
  }
  bridge.push([-1.59,4.49,z],[-5,5.2,z]);
  face(ctx, p, bridge, "#a97d65", "#6d5055", 2.3);
  for (let i = -6; i <= 6; i++) box(ctx,p,i*.73-.21,7.57,z-.15,.48,.63,.63,["#ad7d66","#795456","#cb9a72"]);
  for (const height of [5.9, 6.63, 6.98]) worldLine(ctx, p, [[-4.6,height,z-.025],[4.6,height,z-.025]], "#876151", 2.4);
  for (const [left,right] of [[-10.62,-7.28],[-5.77,-2.48],[-4.98,-1.61],[1.61,4.98],[4.59,7.94],[9.44,12.75]]) {
    const depth=Math.abs(left)>4.9 || Math.abs(right)>5.3 ? 16.47 : z-.045;
    for(let row=1;row<=11;row++) {
      const y=.62*row;
      worldLine(ctx,p,[[left,y,depth],[right,y,depth]],"rgba(90,63,69,.49)",1.35);
      for(let x=left + .31 + .34*(row%2);x<right-.12;x+=.67) {
        worldLine(ctx,p,[[x,y-.60,depth],[x,y,depth]],"rgba(93,68,70,.48)",1.20);
      }
    }
  }
  for(const side of [-1,1]) worldLine(ctx,p,[[side*1.8,.04,z-.083],[side*1.80,4.51,z-.083]],"#d7a480",4.4);
  const moulding=Array.from({length:25},(_,i)=>{const angle=i*Math.PI/24;return [Math.cos(angle)*1.80,4.47+Math.sin(angle)*1.75,z-.083];});
  worldLine(ctx,p,moulding,"#cda07f",5.2);
  for(let i=1;i<moulding.length;i+=3){const [x,y,k]=moulding[i];worldLine(ctx,p,[[x*.993,y,k],[x*1.049,y+.14,k]],"#745357",1.6);}
}

