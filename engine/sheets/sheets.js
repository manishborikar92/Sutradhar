/**
 * Look sheets: the pages an animator checks a look against before any film is made in it.
 * Opened by sutradhar/sheets.mjs as engine/sheets/index.html?look=<look>&sheet=<sheet>[&who=<archetype>]:
 *
 *   cast    every archetype of the look's cast library, side by side at one scale (real heights)
 *   model   one archetype: facing right, facing left and four acting poses (who=)
 *   faces   one archetype's head playing every emotion in puppet.js EMOTIONS (who=)
 *   moves   one archetype in every pose of puppet.js POSES (who=)
 *   marks   the symbols a look draws over a head (pose.mark), if it has any
 *
 * Nothing here is film code: it draws with the kit's own drawFigure and surface, so a sheet
 * shows exactly what a film in that look will show.
 */
import { LOOKS } from "../looks/index.js";
import { EMOTIONS, POSES, resolve, feel, solve } from "../puppet.js";
import { W, H } from "../core.js";

const q = new URLSearchParams(location.search);
const L = LOOKS[q.get("look") ?? "toon"], sheet = q.get("sheet") ?? "cast", who = q.get("who");
const c = document.getElementById("sheet").getContext("2d");
const FONT = (size) => `700 ${size}px "Sura", "Kalam", sans-serif`;

function label(text, x, y, size = 30) {
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.font = FONT(size); c.textAlign = "center"; c.textBaseline = "middle";
  c.lineWidth = size * 0.22; c.strokeStyle = "rgba(255,255,255,0.9)"; c.lineJoin = "round"; c.strokeText(text, x, y);
  c.fillStyle = "#26201f"; c.fillText(text, x, y); c.restore();
}
function backing(title) {
  L.surface(c, { t: 0, light: { dim: 0, warm: 0.4 }, params: { sky: "day" }, drawing: 0, sheet: true });
  c.save(); c.fillStyle = "rgba(255,255,255,0.55)"; c.fillRect(0, 0, W, 120); c.restore();
  label(title, W / 2, 64, 46);
}
const spec = (name) => L.castOf(name, {});
const names = () => Object.keys(L.ARCHETYPES ?? {});
/** Draw a figure with its feet at (x, y) at s world px per local unit. */
const fig = (pose, sp, x, y, s, o = {}) => L.drawFigure(c, pose, sp, { x, y, sheetScale: s, t: o.t ?? 0, blink: false, ...o });

function castSheet() {
  backing("cast: " + (q.get("look") ?? "toon"));
  const all = names(), rows = Math.ceil(all.length / 4), tallest = Math.max(...all.map((n) => spec(n).height ?? 1.7));
  const ppm = 330 / tallest; // world px per metre on the sheet
  all.forEach((n, i) => {
    const sp = spec(n), r = Math.floor(i / 4), k = i % 4, x = 150 + k * 260, y = 560 + r * 560;
    c.save(); c.strokeStyle = "rgba(40,30,40,0.25)"; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 120, y); c.lineTo(x + 120, y); c.stroke(); c.restore();
    fig({ ...resolve("stand"), turn: 1 }, sp, x, y, ppm / L.upmOf(sp));
    label(n, x, y + 50, 30);
    label(`${(sp.height ?? 1.7).toFixed(2)} m`, x, y + 86, 22);
  });
  void rows;
}

function modelSheet() {
  const sp = spec(who), s = 300 / (sp.height ?? 1.7) / L.upmOf(sp) * (sp.height ?? 1.7) / 1.7;
  backing("model sheet: " + who);
  const cells = [["stand", 1, "facing right"], ["stand", -1, "facing left"], ["attend", 0.45, "three-quarter turn"], ["point", 1, "point"], ["shrug", 1, "shrug"], ["akimbo", 1, "proud"]];
  cells.forEach(([p, turn, name], i) => {
    const x = 200 + (i % 3) * 340, y = 760 + Math.floor(i / 3) * 760;
    fig({ ...resolve(p), turn }, sp, x, y, s * 1.35);
    label(name, x, y + 60, 30);
  });
}

function headCell(name, sp, x, y, size, pose, span = 3.2, drop = 0.08) {
  // the head of a figure drawn big, clipped to its cell; span is the cell's height in head radii
  const j = solve(pose, sp.bones), s = size / (j.B.headR * span);
  c.save(); c.beginPath(); c.roundRect(x - size / 2, y - size / 2, size, size, 24); c.fillStyle = "rgba(255,255,255,0.35)"; c.fill(); c.clip();
  fig(pose, sp, x - j.headC[0] * s, y - j.headC[1] * s + size * drop, s);
  c.restore();
  label(name, x, y + size / 2 + 30, Math.min(26, size / 8));
}

function facesSheet() {
  const sp = spec(who), ems = Object.keys(EMOTIONS), cols = 5, size = 190;
  backing(`faces: ${who} (${ems.length} emotions)`);
  ems.forEach((e, i) => {
    const x = 124 + (i % cols) * 208, y = 250 + Math.floor(i / cols) * 250;
    headCell(e, sp, x, y, size, { ...feel(resolve("stand"), e, 1), head: 0, lean: 0, turn: 1 });
  });
}

function movesSheet() {
  const sp = spec(who), poses = Object.keys(POSES), cols = 5, s = 210 / 1.7 / L.upmOf(sp) * (sp.height ?? 1.7) / 1.7 * 1.0;
  backing(`moves: ${who} (${poses.length} poses)`);
  poses.forEach((p, i) => {
    const x = 120 + (i % cols) * 210, y = 400 + Math.floor(i / cols) * 236;
    c.save(); c.beginPath(); c.rect(x - 104, y - 230, 208, 234); c.clip();
    fig({ ...resolve(p), turn: 1 }, sp, x + (p === "lie" ? 60 : -10), y - 8, s * 0.95);
    c.restore();
    label(p, x, y + 6, 22);
  });
}

function marksSheet() {
  const sp = spec(who ?? names()[0]), marks = ["!", "?", "anger", "sweat", "zzz", "stars", "bulb", "steam", "hearts", "shock"];
  backing("symbols over the head");
  marks.forEach((mk, i) => {
    const x = 200 + (i % 3) * 340, y = 300 + Math.floor(i / 3) * 400;
    headCell(mk, sp, x, y + 10, 300, { ...resolve("stand"), mark: mk, turn: 1 }, 5.4, 0.2);
  });
}

const SHEETS = { cast: castSheet, model: modelSheet, faces: facesSheet, moves: movesSheet, marks: marksSheet };
(async () => {
  try {
    if (document.fonts) { await Promise.all((L.FONTS ?? []).map((f) => document.fonts.load(f))); await document.fonts.ready; }
    SHEETS[sheet]();
    window.__sheetDone = true;
  } catch (e) { window.__sheetError = String(e && e.stack || e); }
})();
