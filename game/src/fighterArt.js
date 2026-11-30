// Hand-drawn cel fighter art (V16, from RESEARCH_FIGHTING_V16).
// V16 keeps every V15 fix (true side-profile single-eye faces,
// unified socket weapons that never clip, one-mass bent limbs)
// and sharpens the class: adult proportions from solveRig,
// tapered sleeves that follow the arm instead of a bulky block,
// jaw and cheek detail on the profile faces, richer trim.
// Both fighters are drawn 100 percent in code as hand-drawn cel
// sprites in the KOF XIII / Guilty Gear XX / SFIII tradition:
// every body mass is an anatomical bezier shape filled with hard
// cel shading in FOUR bands (deep shadow terminator, shadow,
// base, highlight plus a thin specular strip), rendered at 2x
// supersample for clean edges, then unified by one outer
// silhouette outline. V13 upgrades over V12: tapered wizard robe
// with a readable front leg (knee and shin, not a blob), organic
// three-mass braided dwarf beard (not a square slab), 3/4 faces
// with a smaller far eye, nose shadow and cheek line, chest
// plate ridge on the dwarf, star emblem on the wizard hat. No AI
// images, no segment dolls: clothing masses swallow the joints
// so each pose reads as one drawn figure. Local space: origin
// at the feet, x toward facing, y down (up is negative),
// matching solveRig() joint output in render.js.
import { STATE } from './fighters.js';

const RIM = '#ffb03a';
const OUT = '#12081f';
const TAU = Math.PI * 2;
const SS = 2; // supersample factor for clean hand-drawn edges

function lerp(a, b, t) { return a + (b - a) * t; }

// Smooth closed Path2D through points (quadratic via midpoints).
function smoothPath(pts) {
  const p = new Path2D();
  const n = pts.length;
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  let m = mid(pts[n - 1], pts[0]);
  p.moveTo(m.x, m.y);
  for (let i = 0; i < n; i++) {
    const pt = pts[i];
    const nx = mid(pt, pts[(i + 1) % n]);
    p.quadraticCurveTo(pt.x, pt.y, nx.x, nx.y);
  }
  p.closePath();
  return p;
}

function fillPath(ctx, path, fill) {
  ctx.fillStyle = fill;
  ctx.fill(path);
}

// Cel-shaded mass, four bands (V13): base fill, hard shadow
// shape (same path pushed toward the back-bottom, clipped
// inside), a deeper terminator band pushed further the same
// way, highlight shape pushed toward the light, and a thin
// specular strip pushed furthest toward the light. Then a dark
// hand outline. Light comes from the front-top (facing side),
// like the stage sun behind the arena rim-lights the back edge.
function cel(ctx, pts, ramp, o = {}) {
  const base = o.base !== undefined ? o.base : 3;
  const shadow = o.shadow !== undefined ? o.shadow : 2;
  const light = o.light !== undefined ? o.light : 4;
  const deep = Math.max(0, shadow - 1);
  const spec = Math.min(5, light + 1);
  const path = smoothPath(pts);
  fillPath(ctx, path, ramp[base]);
  ctx.save();
  ctx.clip(path);
  ctx.translate(-7, 9);
  fillPath(ctx, path, ramp[shadow]);
  ctx.translate(-8, 10);
  fillPath(ctx, path, ramp[deep]);
  ctx.translate(25, -31);
  ctx.globalAlpha = 0.5;
  fillPath(ctx, path, ramp[light]);
  ctx.translate(7, -8);
  ctx.globalAlpha = 0.4;
  fillPath(ctx, path, ramp[spec]);
  ctx.globalAlpha = 1;
  ctx.restore();
  if (o.outline !== false) {
    ctx.strokeStyle = OUT;
    ctx.lineWidth = o.lineW || 2.6;
    ctx.lineJoin = 'round';
    ctx.stroke(path);
  }
  return path;
}

// Open smooth stroke through points (fold lines, rim light).
function line(ctx, pts, color, width, alpha = 1) {
  if (pts.length < 2) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const m = { x: (pts[i].x + pts[i + 1].x) / 2, y: (pts[i].y + pts[i + 1].y) / 2 };
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, m.x, m.y);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

// Tapered anatomical limb from a to b: width profile bulges
// near the top (muscle) and narrows at the joint, cel shaded.
function limb(ctx, a, b, w0, w1, ramp, o = {}) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const bulge = o.bulge !== undefined ? o.bulge : 0.32;
  const side = (sgn) => {
    const pts = [];
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      const w = lerp(w0, w1, t) + Math.sin(Math.PI * Math.min(1, t * 1.15)) * bulge * Math.max(w0, w1);
      pts.push({ x: lerp(a.x, b.x, t) + nx * w * sgn, y: lerp(a.y, b.y, t) + ny * w * sgn });
    }
    return pts;
  };
  const pts = [...side(1), ...side(-1).reverse()];
  return cel(ctx, pts, ramp, o);
}

// One-mass bent limb (V15): a single smooth silhouette through
// shoulder-elbow-wrist (or hip-knee-ankle) with a continuous
// width profile and ONE cel shading pass, so no outline or seam
// ever shows at the joint. This is the anti segment-doll fix:
// the limb reads as one drawn arm/leg, like a real sprite.
function bentLimb(ctx, a, mid, b, w0, wMid, w1, ramp, o = {}) {
  const segPts = (p, q, wa, wb, steps) => {
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const out = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const w = lerp(wa, wb, t) + Math.sin(Math.PI * t) * 2.2;
      out.push({ x: lerp(p.x, q.x, t) + nx * w, y: lerp(p.y, q.y, t) + ny * w, nx, ny, w });
    }
    return out;
  };
  const left1 = segPts(a, mid, w0, wMid, 3);
  const left2 = segPts(mid, b, wMid, w1, 3).slice(1);
  const left = [...left1, ...left2];
  const right = left.slice().reverse().map((p) => ({ x: p.x - p.nx * p.w * 2, y: p.y - p.ny * p.w * 2 }));
  const pts = [...left.map((p) => ({ x: p.x, y: p.y })), ...right];
  return cel(ctx, pts, ramp, o);
}

function disc(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function fist(ctx, p, ramp, scale = 1) {
  const r = 12 * scale;
  cel(ctx, [
    { x: p.x - r, y: p.y - r * 0.55 }, { x: p.x + r * 0.35, y: p.y - r },
    { x: p.x + r, y: p.y - r * 0.15 }, { x: p.x + r * 0.75, y: p.y + r * 0.65 },
    { x: p.x - r * 0.45, y: p.y + r * 0.8 }, { x: p.x - r, y: p.y + r * 0.25 },
  ], ramp, { base: 3, shadow: 2, light: 4, lineW: 2.2 });
  // Knuckle creases.
  line(ctx, [{ x: p.x - r * 0.45, y: p.y - r * 0.5 }, { x: p.x - r * 0.05, y: p.y - r * 0.72 }], ramp[1], 2.4);
  line(ctx, [{ x: p.x + r * 0.15, y: p.y - r * 0.55 }, { x: p.x + r * 0.5, y: p.y - r * 0.75 }], ramp[1], 2.4);
}

function boot(ctx, p, ramp, big = false) {
  const s = big ? 1.25 : 1;
  cel(ctx, [
    { x: p.x - 15 * s, y: p.y - 22 * s }, { x: p.x + 7 * s, y: p.y - 24 * s },
    { x: p.x + 24 * s, y: p.y - 14 * s }, { x: p.x + 30 * s, y: p.y - 4 * s },
    { x: p.x + 29 * s, y: p.y }, { x: p.x - 15 * s, y: p.y },
  ], ramp, { base: 2, shadow: 1, light: 3, lineW: 2.2 });
  line(ctx, [{ x: p.x - 13 * s, y: p.y - 2.5 }, { x: p.x + 27 * s, y: p.y - 2.5 }], ramp[0], 3.5);
  line(ctx, [{ x: p.x + 2 * s, y: p.y - 21 * s }, { x: p.x + 20 * s, y: p.y - 12 * s }], ramp[4], 2.6, 0.9);
}

// ---------------- WIZARD ----------------

function drawWizard(ctx, f, rig) {
  const ramp = f.def.ramp;
  const c = f.def.colors;
  const { pelvis, chest, head, armF, armB, legF, legB } = rig;
  const t = f.animT;
  const sway = Math.sin(t * 0.07) * 4;
  const hemY = -4;
  const robeW = 56;
  const main = ramp.clothMain;
  const skin = ramp.skin;
  const hair = ramp.hair;

  // Back leg + boot under the robe (darker, behind). One mass.
  bentLimb(ctx, legB.hip, legB.knee, legB.ank, 16, 12, 8.5, ramp.pants, { base: 1, shadow: 0, light: 2 });
  boot(ctx, legB.ank, ramp.wood);

  // Back sleeve: ONE tapered sleeve mass shoulder to wrist
  // (V15 one-mass, V16 tapered so it follows the arm and never
  // reads as a bulky block). Skin shows only as the fist.
  bentLimb(ctx, armB.sh, armB.el, armB.wr, 22, 25, 19, main, { base: 1, shadow: 0, light: 2 });
  fist(ctx, armB.wr, skin, 0.9);

  // Robe: ONE flowing mass, shoulders to a wavy hem, with a
  // tapered waist so it reads as a garment, not a blob (V13).
  const hemPts = [];
  for (let i = 0; i <= 6; i++) {
    const hx = lerp(-robeW - 14, robeW + 2, i / 6);
    hemPts.push({ x: pelvis.x + hx + sway, y: hemY + Math.sin(i * 1.7 + t * 0.07) * 3.5 });
  }
  const robePts = [
    { x: chest.x - 36, y: chest.y - 8 },
    { x: chest.x + 32, y: chest.y - 12 },
    { x: chest.x + 42, y: chest.y + 30 },
    { x: pelvis.x + 40, y: pelvis.y - 2 },
    { x: pelvis.x + robeW - 4, y: pelvis.y + 42 },
    ...hemPts.slice().reverse(),
    { x: pelvis.x - robeW - 28, y: pelvis.y + 30 },
    { x: pelvis.x - 46, y: pelvis.y - 4 },
    { x: chest.x - 48, y: chest.y + 28 },
  ];
  const robePath = cel(ctx, robePts, main, { base: 3, shadow: 2, light: 4, lineW: 3 });

  // Fold shadows + lit fold edges, clipped inside the robe.
  ctx.save();
  ctx.clip(robePath);
  for (const fx of [-46, -24, -2, 20, 40]) {
    line(ctx, [
      { x: pelvis.x + fx, y: pelvis.y + 2 },
      { x: pelvis.x + fx * 1.18 + sway * 0.5, y: (pelvis.y + hemY) / 2 },
      { x: pelvis.x + fx * 1.34 + sway, y: hemY + 6 },
    ], main[1], 4, 0.55);
    line(ctx, [
      { x: pelvis.x + fx + 6, y: pelvis.y + 4 },
      { x: pelvis.x + fx * 1.18 + 6 + sway * 0.5, y: (pelvis.y + hemY) / 2 },
      { x: pelvis.x + fx * 1.34 + 6 + sway, y: hemY + 8 },
    ], main[4], 2.4, 0.6);
  }
  ctx.restore();

  // Front opening panel with gold trim down the front.
  cel(ctx, [
    { x: chest.x + 2, y: chest.y + 4 }, { x: chest.x + 31, y: chest.y - 8 },
    { x: chest.x + 41, y: chest.y + 32 }, { x: pelvis.x + 35, y: pelvis.y + 44 },
    { x: pelvis.x + 31 + sway, y: hemY + 3 }, { x: pelvis.x + 7 + sway, y: hemY + 5 },
    { x: pelvis.x + 9, y: pelvis.y + 40 },
  ], main, { base: 3, shadow: 2, light: 5, lineW: 2.2 });
  line(ctx, [
    { x: chest.x + 31, y: chest.y - 8 }, { x: chest.x + 41, y: chest.y + 32 },
    { x: pelvis.x + 35, y: pelvis.y + 44 }, { x: pelvis.x + 31 + sway, y: hemY + 3 },
  ], c.trim, 4.5);
  // Hem trim band + embroidered diamonds.
  line(ctx, hemPts.map((p) => ({ x: p.x, y: p.y - 7 })), c.trim, 5);
  ctx.fillStyle = c.trim;
  for (let hx = -54; hx <= 54; hx += 15) {
    const px = pelvis.x + hx + sway;
    ctx.beginPath();
    ctx.moveTo(px, hemY - 16);
    ctx.lineTo(px + 4.5, hemY - 10.5);
    ctx.lineTo(px, hemY - 5);
    ctx.lineTo(px - 4.5, hemY - 10.5);
    ctx.closePath();
    ctx.fill();
  }

  // Belt with gem clasp.
  cel(ctx, [
    { x: pelvis.x - 41, y: pelvis.y - 7 }, { x: pelvis.x + 41, y: pelvis.y - 7 },
    { x: pelvis.x + 43, y: pelvis.y + 7 }, { x: pelvis.x - 43, y: pelvis.y + 7 },
  ], ramp.wood, { base: 2, shadow: 1, light: 3, lineW: 2.2 });
  ctx.strokeStyle = c.trim;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(pelvis.x - 15, pelvis.y - 10, 30, 20);
  cel(ctx, [
    { x: pelvis.x, y: pelvis.y - 13 }, { x: pelvis.x + 12, y: pelvis.y },
    { x: pelvis.x, y: pelvis.y + 13 }, { x: pelvis.x - 12, y: pelvis.y },
  ], [c.accent, c.accent, '#1c7d94', c.accent, '#aef4ff', '#ffffff'], { base: 3, shadow: 2, light: 4, lineW: 1.8 });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(pelvis.x - 2, pelvis.y - 7, 4, 4);

  // Front leg stepping out of the robe opening: ONE mass from
  // hip through knee to ankle (V15), knee read by a highlight
  // stroke only, never a separate knee blob or seam.
  bentLimb(ctx, legF.hip, legF.knee, legF.ank, 17, 12.5, 8.5, ramp.pants, { base: 3, shadow: 2, light: 4 });
  line(ctx, [
    { x: legF.knee.x + 7, y: legF.knee.y - 4 },
    { x: legF.ank.x + 5, y: legF.ank.y - 18 },
  ], ramp.pants[5], 3, 0.8);
  boot(ctx, legF.ank, ramp.wood);
  cel(ctx, [
    { x: pelvis.x - 10, y: pelvis.y - 4 }, { x: pelvis.x + 45, y: pelvis.y },
    { x: pelvis.x + 41, y: pelvis.y + 44 }, { x: pelvis.x + 4, y: pelvis.y + 40 },
  ], main, { base: 3, shadow: 2, light: 4, outline: false });

  // Beard: five wavy pointed strands flowing over the chest,
  // each with a kinked edge so it reads as hair, not cloth (V13).
  const beardStrand = (cx, w, len, tone, wave) => cel(ctx, [
    { x: cx - w, y: head.y + 8 }, { x: cx + w, y: head.y + 6 },
    { x: cx + w * 0.8 + wave, y: head.y + len * 0.34 },
    { x: cx + w * 0.5 - wave, y: head.y + len * 0.62 },
    { x: cx + wave * 0.4, y: head.y + len },
    { x: cx - w * 0.55 - wave, y: head.y + len * 0.6 },
    { x: cx - w * 0.85 + wave, y: head.y + len * 0.32 },
  ], hair, { base: tone, shadow: tone - 1, light: Math.min(5, tone + 1), lineW: 2 });
  beardStrand(head.x - 26, 14, 88, 2, 3);
  beardStrand(head.x - 13, 16, 108, 3, -3);
  beardStrand(head.x + 1, 17, 124, 3, 2);
  beardStrand(head.x + 14, 16, 106, 4, -2);
  beardStrand(head.x + 26, 13, 86, 3, 3);
  for (const bx of [-18, -6, 6, 18]) {
    line(ctx, [
      { x: head.x + bx, y: head.y + 18 },
      { x: head.x + bx * 0.72 + 3, y: head.y + 58 },
      { x: head.x + bx * 0.38, y: head.y + 96 },
    ], hair[1], 2.2, 0.65);
    line(ctx, [
      { x: head.x + bx + 4, y: head.y + 20 },
      { x: head.x + bx * 0.72 + 6, y: head.y + 56 },
      { x: head.x + bx * 0.38 + 4, y: head.y + 92 },
    ], hair[5], 1.8, 0.55);
  }

  drawWizardHead(ctx, f, head, skin, hair, main, c);

  // Rim light along the robe back edge (sun behind the arena).
  line(ctx, [
    { x: chest.x - 48, y: chest.y + 28 }, { x: pelvis.x - robeW - 28, y: pelvis.y + 30 },
    { x: pelvis.x - robeW - 14 + sway, y: hemY + 2 },
  ], RIM, 3.2, 0.85);

  // Front arm: ONE tapered sleeve mass shoulder to wrist (V15
  // one-mass, V16 taper + elbow fold lines so the ult pose
  // sleeve follows the arm instead of a horizontal block),
  // gold cuff band near the wrist, staff through the fist.
  bentLimb(ctx, armF.sh, armF.el, armF.wr, 24, 28, 20, main, { base: 3, shadow: 2, light: 4 });
  const sleeveFold = (t, off) => ({
    x: lerp(lerp(armF.sh.x, armF.el.x, t), lerp(armF.el.x, armF.wr.x, t), t),
    y: lerp(lerp(armF.sh.y, armF.el.y, t), lerp(armF.el.y, armF.wr.y, t), t) + off,
  });
  line(ctx, [sleeveFold(0.42, -6), sleeveFold(0.55, 2), sleeveFold(0.68, -4)], main[1], 3, 0.6);
  line(ctx, [sleeveFold(0.46, 4), sleeveFold(0.6, 10), sleeveFold(0.74, 4)], main[5], 2.2, 0.55);
  const cuffDir = Math.atan2(armF.wr.y - armF.el.y, armF.wr.x - armF.el.x);
  const cuffC = { x: lerp(armF.el.x, armF.wr.x, 0.78), y: lerp(armF.el.y, armF.wr.y, 0.78) };
  line(ctx, [
    { x: cuffC.x + Math.sin(cuffDir) * 19, y: cuffC.y - Math.cos(cuffDir) * 19 },
    { x: cuffC.x - Math.sin(cuffDir) * 19, y: cuffC.y + Math.cos(cuffDir) * 19 },
  ], c.trim, 5);
  drawStaff(ctx, f, armF.wr, armF.a2);
  fist(ctx, armF.wr, skin, 1);
}

function drawWizardHead(ctx, f, head, skin, hair, main, c) {
  const { x, y } = head;
  const r = head.r || 30;
  const hurt = f.state === STATE.HITSTUN;
  // TRUE side profile (V15, from GGXX/KOF sprite refs): one
  // dominant near eye pushed toward the nose, NO far eye, nose
  // protrudes past the forehead line, mouth small under the
  // nose, ear behind the jaw. Brim sits ABOVE the brow line so
  // the eye is never covered.
  cel(ctx, [
    { x: x - r * 0.92, y: y - r * 0.3 }, { x: x - r * 0.55, y: y - r * 0.92 },
    { x: x + r * 0.38, y: y - r * 0.98 }, { x: x + r * 0.78, y: y - r * 0.62 },
    { x: x + r * 0.88, y: y - r * 0.18 }, { x: x + r * 1.12, y: y + r * 0.12 },
    { x: x + r * 0.92, y: y + r * 0.3 }, { x: x + r * 0.84, y: y + r * 0.52 },
    { x: x + r * 0.6, y: y + r * 0.88 }, { x: x + r * 0.1, y: y + r * 0.98 },
    { x: x - r * 0.5, y: y + r * 0.88 }, { x: x - r * 0.9, y: y + r * 0.4 },
  ], skin, { base: 3, shadow: 2, light: 4, lineW: 2.4 });
  // Ear behind the jaw line.
  cel(ctx, [
    { x: x - r * 0.4, y: y + r * 0.04 }, { x: x - r * 0.2, y: y + r * 0.02 },
    { x: x - r * 0.22, y: y + r * 0.26 }, { x: x - r * 0.4, y: y + r * 0.24 },
  ], skin, { base: 2, shadow: 1, light: 2, outline: false });
  // Cheek shadow under the eye socket.
  cel(ctx, [
    { x: x + r * 0.3, y: y + r * 0.16 }, { x: x + r * 0.62, y: y + r * 0.22 },
    { x: x + r * 0.5, y: y + r * 0.48 }, { x: x + r * 0.28, y: y + r * 0.4 },
  ], skin, { base: 2, shadow: 1, light: 3, outline: false });
  // V16: jaw line + cheekbone highlight so the profile face
  // has structure, not a flat oval.
  line(ctx, [
    { x: x - r * 0.18, y: y + r * 0.62 }, { x: x + r * 0.3, y: y + r * 0.82 },
    { x: x + r * 0.62, y: y + r * 0.86 },
  ], skin[1], 2.4, 0.8);
  line(ctx, [
    { x: x + r * 0.34, y: y + r * 0.1 }, { x: x + r * 0.6, y: y + r * 0.16 },
  ], skin[5], 2.2, 0.7);
  // THE eye: single, forward, under the brow.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(x + r * 0.42, y - r * 0.06, r * 0.17, r * 0.12, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = c.accent;
  ctx.beginPath(); ctx.ellipse(x + r * 0.5, y - r * 0.06, r * 0.085, r * 0.1, 0, 0, TAU); ctx.fill();
  disc(ctx, x + r * 0.5, y - r * 0.06, r * 0.042, '#0d1a24');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + r * 0.43, y - r * 0.14, 3, 3);
  // Brow following the profile brow bone.
  line(ctx, [
    { x: x + r * 0.08, y: y - r * 0.32 + (hurt ? 5 : 0) },
    { x: x + r * 0.68, y: y - r * 0.38 + (hurt ? 2 : 0) },
  ], '#241408', 4.5);
  // Nose bridge shadow + nostril + mouth under the nose.
  line(ctx, [{ x: x + r * 0.86, y: y - r * 0.1 }, { x: x + r * 1.06, y: y + r * 0.12 }], skin[1], 2.6);
  line(ctx, [{ x: x + r * 0.66, y: y + r * 0.56 }, { x: x + r * 0.88, y: y + r * 0.54 }], skin[1], 2.6);
  // Moustache sweeping forward from under the nose.
  cel(ctx, [
    { x: x + r * 0.42, y: y + r * 0.36 }, { x: x + r * 0.96, y: y + r * 0.34 },
    { x: x + r * 0.88, y: y + r * 0.52 }, { x: x + r * 0.5, y: y + r * 0.5 },
  ], hair, { base: 2, shadow: 1, light: 3, lineW: 1.8 });
  // Side hair behind the ear.
  cel(ctx, [
    { x: x - r - 3, y: y - r * 0.2 }, { x: x - r + 9, y: y - r * 0.14 },
    { x: x - r + 7, y: y + r * 0.85 }, { x: x - r - 5, y: y + r * 0.72 },
  ], hair, { base: 3, shadow: 2, light: 4, lineW: 2 });
  // Hat: brim raised above the brow (V15), tall bent cone.
  cel(ctx, [
    { x: x - r - 26, y: y - r * 0.52 }, { x: x - r - 6, y: y - r * 0.82 },
    { x: x + r + 6, y: y - r * 0.82 }, { x: x + r + 28, y: y - r * 0.46 },
    { x: x + r + 4, y: y - r * 0.34 }, { x: x - r - 4, y: y - r * 0.34 },
  ], main, { base: 2, shadow: 1, light: 3, lineW: 2.4 });
  cel(ctx, [
    { x: x - r + 2, y: y - r * 0.66 }, { x: x - r * 0.3, y: y - r * 2.05 },
    { x: x - r * 0.62, y: y - r * 2.6 }, { x: x + r * 0.2, y: y - r * 2.45 },
    { x: x + r * 0.48, y: y - r * 1.8 }, { x: x + r - 2, y: y - r * 0.66 },
  ], main, { base: 3, shadow: 2, light: 4, lineW: 2.4 });
  cel(ctx, [
    { x: x - r + 2, y: y - r * 0.8 }, { x: x + r - 2, y: y - r * 0.8 },
    { x: x + r - 4, y: y - r * 0.58 }, { x: x - r + 4, y: y - r * 0.58 },
  ], [c.trim, c.trim, '#8a6a2a', c.trim, '#ffe9a8', '#ffffff'], { base: 3, shadow: 2, light: 4, lineW: 1.8 });
  line(ctx, [
    { x: x - r * 0.5, y: y - r * 0.78 }, { x: x - r * 0.34, y: y - r * 1.6 },
    { x: x - r * 0.44, y: y - r * 2.2 },
  ], main[1], 2.6, 0.8);
  const sxp = x + r * 0.06;
  const syp = y - r * 1.65;
  ctx.fillStyle = c.trim;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? 9 : 4;
    const px = sxp + Math.cos(a) * rad;
    const py = syp + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function drawStaff(ctx, f, handPos, foreAngle) {
  const c = f.def.colors;
  const ramp = f.def.ramp;
  const move = f.state === STATE.ATTACK ? f.attack : null;
  const active = move && f.stateT >= move.startup && f.stateT < move.startup + move.active;
  let angle = foreAngle - Math.PI / 2 + 0.15;
  if (f.state === STATE.WIN) angle = -1.5;
  else if (!active) angle = -1.25;
  else angle = Math.max(-1.1, Math.min(-0.45, angle));
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const at = (t, off = 0) => ({ x: handPos.x + dx * t - dy * off, y: handPos.y + dy * t + dx * off });
  if (active) {
    ctx.save();
    ctx.globalAlpha = 0.85;
    const cx = handPos.x + dx * 60;
    const cy = handPos.y + dy * 60;
    const band = (r0, r1, color) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r1, -1.15, 0.55);
      ctx.arc(cx, cy, r0, 0.55, -1.15, true);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };
    band(52, 68, '#1c7d94');
    band(58, 65, '#4fd8e8');
    band(60, 62, '#ffffff');
    ctx.restore();
    const ringC = at(90, 0);
    ctx.strokeStyle = '#4fd8e8';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ringC.x, ringC.y, 24, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#aef4ff';
    ctx.beginPath(); ctx.arc(ringC.x, ringC.y, 16, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    for (let a = 0; a < TAU; a += Math.PI / 4) ctx.fillRect(ringC.x + Math.cos(a) * 20 - 1, ringC.y + Math.sin(a) * 20 - 1, 3, 3);
  }
  const topLen = active ? 80 : 106;
  const orbLen = active ? 100 : 126;
  const butt = at(-68, 0);
  const top = at(topLen, 0);
  // ONE staff (V15): single shaft butt to socket, orb seated in
  // a gold socket cup with two claw prongs hugging it. The fist
  // (drawn after) grips the shaft at t=0, so shaft, hand and
  // orb are one connected object in every pose.
  line(ctx, [butt, at(30, 0), top], OUT, 11);
  line(ctx, [butt, at(30, 0), top], ramp.wood[2], 7.5);
  line(ctx, [at(-60, -2), at(20, -2), at(topLen - 6, -2)], ramp.wood[4], 2.2, 0.9);
  const wrap = at(-8, 0);
  ctx.fillStyle = c.trim;
  ctx.fillRect(wrap.x - 5, wrap.y - 5, 10, 10);
  const orb = at(orbLen, 0);
  const socket = (t, off) => at(t, off);
  cel(ctx, [socket(topLen - 4, -11), socket(topLen - 4, 11), socket(topLen + 10, 8), socket(topLen + 10, -8)],
    [c.trim, c.trim, '#8a6a2a', c.trim, '#ffe9a8', '#ffffff'], { base: 3, shadow: 2, light: 4, lineW: 2 });
  for (const sgn of [-1, 1]) {
    line(ctx, [at(topLen + 6, sgn * 9), at(orbLen - 6, sgn * 17), at(orbLen + 10, sgn * 13)], c.trim, 4.5);
  }
  const og = ctx.createRadialGradient(orb.x - 7, orb.y - 8, 2, orb.x, orb.y, 26);
  og.addColorStop(0, '#ffffff');
  og.addColorStop(0.35, '#aef4ff');
  og.addColorStop(0.75, c.accent);
  og.addColorStop(1, '#1c7d94');
  ctx.fillStyle = og;
  ctx.beginPath(); ctx.arc(orb.x, orb.y, 25, 0, TAU); ctx.fill();
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(orb.x, orb.y, 25, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(174, 244, 255, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(orb.x, orb.y, 32, 0, TAU); ctx.stroke();
  if (active) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(orb.x - 1, orb.y - 18, 3, 6);
    ctx.fillRect(orb.x - 18, orb.y - 1, 6, 3);
    ctx.fillRect(orb.x + 12, orb.y - 1, 6, 3);
  }
}

// ---------------- DWARF ----------------

function drawDwarf(ctx, f, rig) {
  const ramp = f.def.ramp;
  const c = f.def.colors;
  const { pelvis, chest, head, armF, armB, legF, legB } = rig;
  const metal = ramp.metal;
  const skin = ramp.skin;
  const hair = ramp.hair;
  const cloth = ramp.clothMain;

  // Back leg + big boot (darker, behind). One mass (V15).
  bentLimb(ctx, legB.hip, legB.knee, legB.ank, 19, 14, 10, ramp.pants, { base: 1, shadow: 0, light: 2 });
  boot(ctx, legB.ank, ramp.wood, true);

  // Back arm: ONE thick skin mass shoulder to wrist (V15).
  bentLimb(ctx, armB.sh, armB.el, armB.wr, 18, 13.5, 10.5, skin, { base: 2, shadow: 1, light: 3 });
  fist(ctx, armB.wr, skin, 1.15);
  cel(ctx, [
    { x: armB.sh.x - 26, y: armB.sh.y + 8 }, { x: armB.sh.x - 16, y: armB.sh.y - 20 },
    { x: armB.sh.x + 16, y: armB.sh.y - 21 }, { x: armB.sh.x + 26, y: armB.sh.y + 7 },
    { x: armB.sh.x + 10, y: armB.sh.y + 16 }, { x: armB.sh.x - 10, y: armB.sh.y + 16 },
  ], metal, { base: 1, shadow: 0, light: 2, lineW: 2.2 });

  // Torso armour: one broad plate mass, chest to belt.
  const torsoPts = [
    { x: chest.x - 58, y: chest.y - 16 }, { x: chest.x + 58, y: chest.y - 16 },
    { x: chest.x + 64, y: chest.y + 26 }, { x: pelvis.x + 48, y: pelvis.y + 16 },
    { x: pelvis.x - 48, y: pelvis.y + 16 }, { x: chest.x - 64, y: chest.y + 26 },
  ];
  const torsoPath = cel(ctx, torsoPts, metal, { base: 2, shadow: 1, light: 3, lineW: 3 });
  // Plate seams + bevel light, clipped to the torso.
  ctx.save();
  ctx.clip(torsoPath);
  line(ctx, [{ x: chest.x - 56, y: chest.y + 6 }, { x: chest.x, y: chest.y + 14 }, { x: chest.x + 56, y: chest.y + 6 }], metal[1], 4, 0.9);
  line(ctx, [{ x: chest.x - 52, y: chest.y + 30 }, { x: chest.x, y: chest.y + 38 }, { x: chest.x + 52, y: chest.y + 30 }], metal[1], 4, 0.9);
  line(ctx, [{ x: chest.x - 54, y: chest.y - 10 }, { x: chest.x + 54, y: chest.y - 10 }], metal[4], 3.5, 0.95);
  line(ctx, [{ x: chest.x, y: chest.y - 14 }, { x: chest.x, y: pelvis.y + 14 }], metal[1], 3, 0.7);
  // Pec plate arcs + centre ridge highlight (V13).
  line(ctx, [
    { x: chest.x - 44, y: chest.y - 2 }, { x: chest.x - 22, y: chest.y + 10 }, { x: chest.x - 4, y: chest.y + 4 },
  ], metal[4], 3, 0.8);
  line(ctx, [
    { x: chest.x + 44, y: chest.y - 2 }, { x: chest.x + 22, y: chest.y + 10 }, { x: chest.x + 4, y: chest.y + 4 },
  ], metal[4], 3, 0.8);
  line(ctx, [{ x: chest.x - 3, y: chest.y - 12 }, { x: chest.x - 3, y: pelvis.y + 12 }], metal[5], 2.4, 0.65);
  // Battle scratches on the plate.
  line(ctx, [{ x: chest.x + 26, y: chest.y + 44 }, { x: chest.x + 38, y: chest.y + 56 }], metal[5], 2, 0.7);
  line(ctx, [{ x: chest.x - 40, y: chest.y + 48 }, { x: chest.x - 30, y: chest.y + 58 }], metal[1], 2, 0.7);
  ctx.restore();
  // Rivets along the seams.
  for (const rx of [-44, -22, 0, 22, 44]) {
    disc(ctx, chest.x + rx, chest.y + 10 + Math.abs(rx) * -0.06, 2.6, metal[4]);
    disc(ctx, chest.x + rx, chest.y + 34, 2.6, metal[4]);
  }
  // Gold chest emblem: hammer sigil in a diamond.
  cel(ctx, [
    { x: chest.x, y: chest.y + 16 }, { x: chest.x + 15, y: chest.y + 30 },
    { x: chest.x, y: chest.y + 44 }, { x: chest.x - 15, y: chest.y + 30 },
  ], [c.trim, c.trim, '#8a6a2a', c.trim, '#ffe9a8', '#ffffff'], { base: 3, shadow: 2, light: 4, lineW: 1.8 });

  // Belt + big buckle.
  cel(ctx, [
    { x: pelvis.x - 50, y: pelvis.y + 8 }, { x: pelvis.x + 50, y: pelvis.y + 8 },
    { x: pelvis.x + 52, y: pelvis.y + 24 }, { x: pelvis.x - 52, y: pelvis.y + 24 },
  ], ramp.wood, { base: 2, shadow: 1, light: 3, lineW: 2.2 });
  ctx.strokeStyle = c.trim;
  ctx.lineWidth = 3;
  ctx.strokeRect(pelvis.x - 16, pelvis.y + 9, 32, 14);
  // Red tunic skirt below the belt.
  cel(ctx, [
    { x: pelvis.x - 46, y: pelvis.y + 22 }, { x: pelvis.x + 46, y: pelvis.y + 22 },
    { x: pelvis.x + 40, y: pelvis.y + 52 }, { x: pelvis.x + 14, y: pelvis.y + 46 },
    { x: pelvis.x - 12, y: pelvis.y + 52 }, { x: pelvis.x - 40, y: pelvis.y + 46 },
  ], cloth, { base: 3, shadow: 2, light: 4, lineW: 2.2 });

  // Front leg + boot. One mass (V15).
  bentLimb(ctx, legF.hip, legF.knee, legF.ank, 20, 14.5, 10.5, ramp.pants, { base: 3, shadow: 2, light: 4 });
  boot(ctx, legF.ank, ramp.wood, true);

  // Beard: THREE organic masses (V13), never a square slab:
  // two wavy side locks and a centre braid with cross-hatch
  // weave and gold rings, all with kinked pointed tips.
  const lock = (cx, w, len, tone, wave) => cel(ctx, [
    { x: cx - w, y: head.y + 2 }, { x: cx + w, y: head.y },
    { x: cx + w * 0.9 + wave, y: head.y + len * 0.3 },
    { x: cx + w * 0.55 - wave, y: head.y + len * 0.62 },
    { x: cx + wave * 0.5, y: head.y + len },
    { x: cx - w * 0.6 - wave, y: head.y + len * 0.58 },
    { x: cx - w * 0.92 + wave, y: head.y + len * 0.28 },
  ], hair, { base: tone, shadow: tone - 1, light: Math.min(5, tone + 1), lineW: 2.2 });
  lock(head.x - 27, 19, 98, 2, 4);
  lock(head.x + 27, 19, 94, 3, -4);
  const braidPath = lock(head.x, 26, 118, 3, 3);
  // Strand texture on the side locks.
  for (const bx of [-36, -26, 26, 36]) {
    line(ctx, [
      { x: head.x + bx, y: head.y + 10 },
      { x: head.x + bx * 0.9 + 3, y: head.y + 48 },
      { x: head.x + bx * 0.66, y: head.y + 84 },
    ], hair[1], 3, 0.75);
    line(ctx, [
      { x: head.x + bx + 4, y: head.y + 12 },
      { x: head.x + bx * 0.9 + 6, y: head.y + 46 },
      { x: head.x + bx * 0.66 + 4, y: head.y + 80 },
    ], hair[5], 2, 0.5);
  }
  // Braid weave: diagonal cross-hatch clipped to the braid.
  ctx.save();
  ctx.clip(braidPath);
  for (let i = 0; i < 6; i++) {
    const by = head.y + 14 + i * 15;
    line(ctx, [
      { x: head.x - 18, y: by }, { x: head.x + 2, y: by + 11 }, { x: head.x + 18, y: by + 2 },
    ], hair[1], 3.4, 0.85);
    line(ctx, [
      { x: head.x + 18, y: by }, { x: head.x - 2, y: by + 11 }, { x: head.x - 18, y: by + 2 },
    ], hair[5], 2.2, 0.55);
  }
  ctx.restore();
  // Gold rings cinching the braid and lock tips.
  for (const [rx, ry, rw] of [[head.x, 52, 17], [head.x, 84, 13], [head.x - 29, 74, 12], [head.x + 29, 70, 12]]) {
    line(ctx, [
      { x: rx - rw, y: head.y + ry }, { x: rx, y: head.y + ry + 5 }, { x: rx + rw, y: head.y + ry },
    ], c.trim, 4.5);
  }
  disc(ctx, head.x, head.y + 108, 4, c.trim);

  drawDwarfHead(ctx, f, head, skin, hair, metal, c);

  // Rim light on the back shoulder + helm edge.
  line(ctx, [
    { x: chest.x - 62, y: chest.y + 24 }, { x: chest.x - 58, y: chest.y - 14 },
    { x: head.x - 38, y: head.y - 18 },
  ], RIM, 3.2, 0.85);

  // Front arm: layered pauldron, thick arm, bracer, hammer, fist.
  const pauldron = (cx, cy, r, tone) => cel(ctx, [
    { x: cx - r, y: cy + r * 0.3 }, { x: cx - r * 0.6, y: cy - r * 0.75 },
    { x: cx + r * 0.55, y: cy - r * 0.8 }, { x: cx + r, y: cy + r * 0.25 },
    { x: cx + r * 0.4, y: cy + r * 0.62 }, { x: cx - r * 0.4, y: cy + r * 0.62 },
  ], metal, { base: tone, shadow: tone - 1, light: Math.min(4, tone + 1), lineW: 2.4 });
  // ONE skin mass shoulder to wrist (V15); pauldron covers the
  // shoulder joint, bracer is an armour band over the same mass.
  bentLimb(ctx, armF.sh, armF.el, armF.wr, 19, 14.5, 11, skin, { base: 3, shadow: 2, light: 4 });
  pauldron(armF.sh.x, armF.sh.y, 30, 2);
  pauldron(armF.sh.x + 2, armF.sh.y - 6, 24, 3);
  disc(ctx, armF.sh.x + 2, armF.sh.y - 10, 3, metal[4]);
  const brA = { x: lerp(armF.el.x, armF.wr.x, 0.3), y: lerp(armF.el.y, armF.wr.y, 0.3) };
  const brB = { x: lerp(armF.el.x, armF.wr.x, 0.88), y: lerp(armF.el.y, armF.wr.y, 0.88) };
  limb(ctx, brA, brB, 16, 13.5, metal, { base: 2, shadow: 1, light: 3, bulge: 0.05, lineW: 2 });
  drawHammer(ctx, f, armF.wr, armF.a2);
  fist(ctx, armF.wr, skin, 1.2);
}

function drawDwarfHead(ctx, f, head, skin, hair, metal, c) {
  const { x, y } = head;
  const r = head.r || 40;
  const hurt = f.state === STATE.HITSTUN;
  // TRUE side profile (V15): broad skull, heavy jaw, nose
  // protruding past the brow, ONE eye under a heavy brow
  // ridge, NO far eye. Helm nose guard sits on the nose.
  cel(ctx, [
    { x: x - r * 0.96, y: y - r * 0.28 }, { x: x - r * 0.58, y: y - r * 0.9 },
    { x: x + r * 0.42, y: y - r * 0.96 }, { x: x + r * 0.82, y: y - r * 0.58 },
    { x: x + r * 0.9, y: y - r * 0.14 }, { x: x + r * 1.14, y: y + r * 0.16 },
    { x: x + r * 0.94, y: y + r * 0.34 }, { x: x + r * 0.88, y: y + r * 0.56 },
    { x: x + r * 0.62, y: y + r * 0.9 }, { x: x + r * 0.12, y: y + r },
    { x: x - r * 0.48, y: y + r * 0.92 }, { x: x - r * 0.9, y: y + r * 0.42 },
  ], skin, { base: 3, shadow: 2, light: 4, lineW: 2.4 });
  cel(ctx, [
    { x: x - r * 0.42, y: y + r * 0.06 }, { x: x - r * 0.22, y: y + r * 0.04 },
    { x: x - r * 0.24, y: y + r * 0.26 }, { x: x - r * 0.42, y: y + r * 0.24 },
  ], skin, { base: 2, shadow: 1, light: 2, outline: false });
  // THE eye: single, forward, deep under the brow ridge.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(x + r * 0.46, y - r * 0.02, r * 0.16, r * 0.11, 0, 0, TAU); ctx.fill();
  disc(ctx, x + r * 0.54, y - r * 0.02, r * 0.075, '#3a1c08');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + r * 0.48, y - r * 0.09, 3, 3);
  line(ctx, [
    { x: x + r * 0.1, y: y - r * 0.28 + (hurt ? 5 : 0) },
    { x: x + r * 0.74, y: y - r * 0.34 + (hurt ? 2 : 0) },
  ], hair[1], 6.5);
  // Nose bridge + mouth under the nose, above the beard.
  line(ctx, [{ x: x + r * 0.88, y: y - r * 0.06 }, { x: x + r * 1.08, y: y + r * 0.16 }], skin[1], 2.8);
  line(ctx, [{ x: x + r * 0.68, y: y + r * 0.62 }, { x: x + r * 0.9, y: y + r * 0.6 }], skin[1], 2.8);
  // V16: heavy jaw shadow + cheekbone highlight for structure.
  cel(ctx, [
    { x: x - r * 0.1, y: y + r * 0.55 }, { x: x + r * 0.55, y: y + r * 0.62 },
    { x: x + r * 0.62, y: y + r * 0.92 }, { x: x + r * 0.05, y: y + r * 0.98 },
  ], skin, { base: 2, shadow: 1, light: 3, outline: false });
  line(ctx, [
    { x: x + r * 0.38, y: y + r * 0.12 }, { x: x + r * 0.66, y: y + r * 0.18 },
  ], skin[5], 2.4, 0.7);
  // Helm: steel dome + brim band + nose guard on the nose.
  cel(ctx, [
    { x: x - r * 1.0, y: y - r * 0.3 }, { x: x - r * 0.6, y: y - r * 1.0 },
    { x: x + r * 0.48, y: y - r * 1.08 }, { x: x + r * 0.94, y: y - r * 0.52 },
    { x: x + r * 0.96, y: y - r * 0.26 }, { x: x - r * 0.98, y: y - r * 0.24 },
  ], metal, { base: 2, shadow: 1, light: 3, lineW: 2.4 });
  line(ctx, [{ x: x - r * 0.68, y: y - r * 0.84 }, { x: x + r * 0.18, y: y - r * 1.0 }], metal[4], 3.5, 0.95);
  cel(ctx, [
    { x: x - r * 1.0, y: y - r * 0.32 }, { x: x + r * 0.96, y: y - r * 0.34 },
    { x: x + r * 0.96, y: y - r * 0.18 }, { x: x - r * 1.0, y: y - r * 0.16 },
  ], [c.trim, c.trim, '#8a6a2a', c.trim, '#ffe9a8', '#ffffff'], { base: 3, shadow: 2, light: 4, lineW: 1.8 });
  cel(ctx, [
    { x: x + r * 0.94, y: y - r * 0.22 }, { x: x + r * 1.1, y: y - r * 0.22 },
    { x: x + r * 1.12, y: y + r * 0.34 }, { x: x + r * 0.98, y: y + r * 0.34 },
  ], metal, { base: 3, shadow: 2, light: 4, lineW: 1.8 });
  // Plume: three layered feathers sweeping back.
  const plume = (off, len, tone) => cel(ctx, [
    { x: x - r * 0.1 + off, y: y - r * 1.0 },
    { x: x - r * 0.5 + off, y: y - r * (1.0 + len) },
    { x: x - r * 0.85 + off, y: y - r * (0.93 + len * 0.7) },
    { x: x - r * 0.55 + off, y: y - r * 0.78 },
  ], f.def.ramp.clothMain, { base: tone, shadow: tone - 1, light: Math.min(5, tone + 1), lineW: 2 });
  plume(-10, 0.55, 2);
  plume(2, 0.72, 3);
  plume(14, 0.58, 4);
  disc(ctx, x - r * 0.05, y - r * 0.98, 4, c.trim);
}

function drawHammer(ctx, f, handPos, foreAngle) {
  const c = f.def.colors;
  const ramp = f.def.ramp;
  const move = f.state === STATE.ATTACK ? f.attack : null;
  const active = move && f.stateT >= move.startup && f.stateT < move.startup + move.active;
  let angle = foreAngle - Math.PI / 2 + 0.15;
  if (f.state === STATE.WIN) angle = -1.5;
  else if (!active) angle = -1.25;
  else angle = Math.max(-1.1, Math.min(-0.45, angle));
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const at = (t, off = 0) => ({ x: handPos.x + dx * t - dy * off, y: handPos.y + dy * t + dx * off });
  if (active) {
    ctx.save();
    ctx.globalAlpha = 0.8;
    const cx = handPos.x + dx * 70;
    const cy = handPos.y + dy * 70;
    const band = (r0, r1, color) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r1, -1.2, 0.5);
      ctx.arc(cx, cy, r0, 0.5, -1.2, true);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };
    band(58, 78, '#8a4a12');
    band(66, 75, '#ffb03a');
    band(69, 72, '#ffffff');
    ctx.restore();
  }
  // ONE hammer (V15): the shaft runs INTO the head through a
  // steel socket collar, so head and handle are a single object
  // with no gap or floating head in any pose. The fist (drawn
  // after) grips the shaft at t=0.
  const butt = at(-46, 0);
  const top = at(112, 0);
  line(ctx, [butt, at(20, 0), top], OUT, 13);
  line(ctx, [butt, at(20, 0), top], ramp.wood[2], 9);
  line(ctx, [at(-38, -2.5), at(20, -2.5), at(96, -2.5)], ramp.wood[4], 2.4, 0.9);
  for (const gt of [-30, -14, 2]) {
    const gp = at(gt, 0);
    line(ctx, [{ x: gp.x - dy * 6, y: gp.y + dx * 6 }, { x: gp.x + dy * 6, y: gp.y - dx * 6 }], ramp.wood[1], 4);
  }
  // Socket collar: two steel bands where shaft meets head.
  for (const ct of [82, 94]) {
    const cp = at(ct, 0);
    line(ctx, [{ x: cp.x - dy * 9, y: cp.y + dx * 9 }, { x: cp.x + dy * 9, y: cp.y - dx * 9 }], ramp.metal[1], 7);
    line(ctx, [{ x: cp.x - dy * 9, y: cp.y + dx * 9 }, { x: cp.x + dy * 9, y: cp.y - dx * 9 }], ramp.metal[3], 4);
  }
  // Hammer head: cel steel block with bevel + gold band + rune.
  const headC = at(112, 0);
  const hw = 40;
  const hh = 25;
  const corner = (along, off) => ({ x: headC.x + dx * along - dy * off, y: headC.y + dy * along + dx * off });
  cel(ctx, [corner(-hw, -hh), corner(hw, -hh), corner(hw, hh), corner(-hw, hh)], ramp.metal,
    { base: 2, shadow: 1, light: 3, lineW: 2.6 });
  line(ctx, [corner(-hw + 3, -hh + 3), corner(hw - 3, -hh + 3)], ramp.metal[4], 3.5, 0.95);
  line(ctx, [corner(-8, -hh), corner(-8, hh)], c.trim, 5);
  line(ctx, [corner(10, -hh), corner(10, hh)], c.trim, 5);
  const rune = corner(1, 0);
  ctx.strokeStyle = '#ffb03a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(rune.x - 5, rune.y - 8);
  ctx.lineTo(rune.x + 5, rune.y);
  ctx.lineTo(rune.x - 5, rune.y + 8);
  ctx.stroke();
}

// ---------------- DOWN FIGURE (KO) ----------------

function drawDownFigure(ctx, f) {
  const ramp = f.def.ramp;
  const c = f.def.colors;
  const skin = ramp.skin;
  const bodyRamp = f.id === 'wizard' ? ramp.clothMain : ramp.metal;
  cel(ctx, [
    { x: -112, y: -6 }, { x: -100, y: -38 }, { x: -42, y: -55 },
    { x: 30, y: -57 }, { x: 68, y: -39 }, { x: 74, y: -8 },
    { x: 20, y: 0 }, { x: -62, y: 0 },
  ], bodyRamp, { base: 2, shadow: 1, light: 3, lineW: 2.6 });
  limb(ctx, { x: -70, y: -18 }, { x: -118, y: -12 }, 15, 10.5, ramp.pants, { base: 2, shadow: 1, light: 3, bulge: 0.2 });
  limb(ctx, { x: -66, y: -27 }, { x: -104, y: -31 }, 16, 11, ramp.pants, { base: 1, shadow: 0, light: 2, bulge: 0.2 });
  boot(ctx, { x: -122, y: 0 }, ramp.wood, f.id === 'dwarf');
  limb(ctx, { x: 40, y: -34 }, { x: 78, y: -20 }, 12, 8.5, skin, { base: 2, shadow: 1, light: 3, bulge: 0.25 });
  fist(ctx, { x: 85, y: -16 }, skin, 0.95);
  if (f.id === 'wizard') {
    for (const fx of [-58, -28, 2]) {
      line(ctx, [{ x: fx, y: -40 }, { x: fx + 6, y: -9 }], ramp.clothMain[1], 3.4, 0.8);
    }
    cel(ctx, [
      { x: 52, y: -34 }, { x: 88, y: -30 }, { x: 93, y: -8 }, { x: 58, y: -6 },
    ], ramp.hair, { base: 3, shadow: 2, light: 4, lineW: 2 });
    cel(ctx, [
      { x: 62, y: -45 }, { x: 92, y: -41 }, { x: 97, y: -16 }, { x: 70, y: -10 }, { x: 60, y: -27 },
    ], skin, { base: 3, shadow: 2, light: 4, lineW: 2.2 });
    line(ctx, [{ x: 78, y: -31 }, { x: 88, y: -21 }], '#160f20', 3);
    line(ctx, [{ x: 88, y: -31 }, { x: 78, y: -21 }], '#160f20', 3);
    cel(ctx, [
      { x: 50, y: -47 }, { x: 84, y: -54 }, { x: 97, y: -45 }, { x: 63, y: -38 },
    ], ramp.clothMain, { base: 2, shadow: 1, light: 3, lineW: 2 });
    line(ctx, [{ x: 20, y: -4 }, { x: 110, y: -10 }], OUT, 8);
    line(ctx, [{ x: 20, y: -4 }, { x: 110, y: -10 }], ramp.wood[2], 5.5);
    const og = ctx.createRadialGradient(114, -11, 2, 116, -10, 12);
    og.addColorStop(0, '#ffffff');
    og.addColorStop(0.5, '#aef4ff');
    og.addColorStop(1, '#1c7d94');
    ctx.fillStyle = og;
    ctx.beginPath(); ctx.arc(116, -10, 11, 0, TAU); ctx.fill();
  } else {
    line(ctx, [{ x: -30, y: -42 }, { x: 20, y: -36 }], ramp.metal[3], 4);
    line(ctx, [{ x: -20, y: -31 }, { x: 30, y: -27 }], c.trim, 3);
    cel(ctx, [
      { x: 48, y: -36 }, { x: 86, y: -32 }, { x: 91, y: -10 }, { x: 54, y: -8 },
    ], ramp.hair, { base: 2, shadow: 1, light: 3, lineW: 2 });
    cel(ctx, [
      { x: 60, y: -47 }, { x: 92, y: -43 }, { x: 99, y: -18 }, { x: 72, y: -12 }, { x: 58, y: -29 },
    ], skin, { base: 3, shadow: 2, light: 4, lineW: 2.2 });
    line(ctx, [{ x: 78, y: -33 }, { x: 88, y: -23 }], '#160f20', 3);
    line(ctx, [{ x: 88, y: -33 }, { x: 78, y: -23 }], '#160f20', 3);
    cel(ctx, [
      { x: 54, y: -49 }, { x: 88, y: -54 }, { x: 99, y: -43 }, { x: 65, y: -39 },
    ], ramp.metal, { base: 2, shadow: 1, light: 3, lineW: 2 });
    cel(ctx, [
      { x: 70, y: -60 }, { x: 81, y: -60 }, { x: 80, y: -49 }, { x: 71, y: -49 },
    ], ramp.clothMain, { base: 3, shadow: 2, light: 4, lineW: 1.8 });
    line(ctx, [{ x: 30, y: -6 }, { x: 96, y: -12 }], OUT, 10);
    line(ctx, [{ x: 30, y: -6 }, { x: 96, y: -12 }], ramp.wood[2], 7);
    cel(ctx, [
      { x: 88, y: -27 }, { x: 119, y: -25 }, { x: 121, y: -6 }, { x: 90, y: -4 },
    ], ramp.metal, { base: 2, shadow: 1, light: 3, lineW: 2.2 });
  }
}

// ---------------- PUBLIC API ----------------

const FIG_W = 820; // V15: wide enough that staff orb / hammer head never clip at full reach
const FIG_H = 640;
const ORIGIN = { x: 410, y: 560 };

function makeCanvas(w, h) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return cv;
}

// Render one fighter (hand-drawn cel figure + unified outer
// outline) into the caller's world transform. The figure is
// painted at SS supersample into an offscreen canvas, then
// blitted down for clean edges. rig comes from render.js.
export function drawWholeFighter(ctx, f, rig, opts = {}) {
  const fig = opts.figCanvas;
  const sil = opts.silCanvas;
  const fx = fig.getContext('2d');
  const sx = sil.getContext('2d');
  fx.setTransform(1, 0, 0, 1, 0, 0);
  fx.clearRect(0, 0, FIG_W * SS, FIG_H * SS);
  fx.scale(SS, SS);
  fx.translate(ORIGIN.x, ORIGIN.y);
  if (f.squash > 0) fx.scale(1, 0.96);

  const down = f.state === STATE.KO || f.state === STATE.KNOCKDOWN;
  if (down) drawDownFigure(fx, f);
  else if (f.id === 'wizard') drawWizard(fx, f, rig);
  else drawDwarf(fx, f, rig);

  // Silhouette for the unified outer outline.
  sx.setTransform(1, 0, 0, 1, 0, 0);
  sx.clearRect(0, 0, FIG_W * SS, FIG_H * SS);
  sx.globalCompositeOperation = 'source-over';
  sx.drawImage(fig, 0, 0);
  sx.globalCompositeOperation = 'source-in';
  sx.fillStyle = OUT;
  sx.fillRect(0, 0, FIG_W * SS, FIG_H * SS);
  sx.globalCompositeOperation = 'source-over';

  ctx.save();
  ctx.translate(f.x, opts.groundY - f.y);
  ctx.scale(f.facing, 1);
  // Soft contact + cast shadow (sun low behind the arena).
  const shadowScale = Math.max(0.35, 1 - f.y / 260);
  ctx.fillStyle = 'rgba(13, 6, 22, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 10, f.def.width * (down ? 1.5 : 0.85) * shadowScale, 12 * shadowScale, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(13, 6, 22, 0.8)';
  ctx.beginPath();
  ctx.ellipse(0, 4, f.def.width * (down ? 1.25 : 0.62) * shadowScale, 7 * shadowScale, 0, 0, TAU);
  ctx.fill();
  // Unified outer outline: silhouette in 8 directions.
  const o = 2;
  for (const [ox, oy] of [[o, 0], [-o, 0], [0, o], [0, -o], [o * 0.7, o * 0.7], [-o * 0.7, o * 0.7], [o * 0.7, -o * 0.7], [-o * 0.7, -o * 0.7]]) {
    ctx.drawImage(sil, -ORIGIN.x + ox, -ORIGIN.y + oy, FIG_W, FIG_H);
  }
  ctx.drawImage(fig, -ORIGIN.x, -ORIGIN.y, FIG_W, FIG_H);
  // Hit flash: white silhouette wash over the figure.
  if (f.flash > 0) {
    sx.clearRect(0, 0, FIG_W * SS, FIG_H * SS);
    sx.drawImage(fig, 0, 0);
    sx.globalCompositeOperation = 'source-in';
    sx.fillStyle = '#ffffff';
    sx.fillRect(0, 0, FIG_W * SS, FIG_H * SS);
    sx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.drawImage(sil, -ORIGIN.x, -ORIGIN.y, FIG_W, FIG_H);
    ctx.restore();
  }
  // Block ward shield (smooth, in front of the figure).
  if (f.blocking || f.state === STATE.BLOCKSTUN) {
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = 'rgba(42, 125, 148, 0.5)';
    ctx.beginPath(); ctx.ellipse(64, -150, 26, 110, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#4fd8e8';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(64, -150, 26, 110, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#b4f5ff';
    ctx.beginPath(); ctx.ellipse(64, -150, 18, 92, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export function makeFighterCanvases() {
  return { figCanvas: makeCanvas(FIG_W * SS, FIG_H * SS), silCanvas: makeCanvas(FIG_W * SS, FIG_H * SS) };
}

// Hand-drawn portrait bust for the HUD (same head art, scaled).
export function makePortrait(f) {
  const size = 192;
  const cv = makeCanvas(size, size);
  const ctx = cv.getContext('2d');
  const ramp = f.def.ramp;
  const c = f.def.colors;
  ctx.fillStyle = c.dark;
  ctx.fillRect(0, 0, size, size);
  const g = ctx.createRadialGradient(size * 0.6, size * 0.35, 10, size / 2, size / 2, size * 0.75);
  g.addColorStop(0, 'rgba(255, 233, 168, 0.25)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  // Shoulders.
  cel(ctx, [
    { x: 18, y: size }, { x: 34, y: size * 0.62 }, { x: size / 2, y: size * 0.56 },
    { x: size - 34, y: size * 0.62 }, { x: size - 18, y: size },
  ], f.id === 'wizard' ? ramp.clothMain : ramp.metal, { base: 2, shadow: 1, light: 3, lineW: 2.4 });
  const fake = { ...f, state: STATE.IDLE };
  if (f.id === 'wizard') {
    cel(ctx, [
      { x: size / 2 - 30, y: size * 0.52 }, { x: size / 2 + 30, y: size * 0.5 },
      { x: size / 2 + 20, y: size * 0.86 }, { x: size / 2, y: size * 0.98 },
      { x: size / 2 - 18, y: size * 0.86 },
    ], ramp.hair, { base: 3, shadow: 2, light: 4, lineW: 2 });
    drawWizardHead(ctx, fake, { x: size / 2, y: size * 0.42, r: 34 }, ramp.skin, ramp.hair, ramp.clothMain, c);
  } else {
    // Portrait beard: three pointed locks, same as the fighter (V13).
    const pLock = (cx, w, len, tone) => cel(ctx, [
      { x: cx - w, y: size * 0.52 }, { x: cx + w, y: size * 0.51 },
      { x: cx + w * 0.6, y: size * 0.52 + len * 0.6 }, { x: cx, y: size * 0.52 + len },
      { x: cx - w * 0.6, y: size * 0.52 + len * 0.6 },
    ], ramp.hair, { base: tone, shadow: tone - 1, light: Math.min(5, tone + 1), lineW: 2 });
    pLock(size / 2 - 26, 16, size * 0.4, 2);
    pLock(size / 2 + 26, 16, size * 0.4, 3);
    pLock(size / 2, 20, size * 0.48, 3);
    drawDwarfHead(ctx, fake, { x: size / 2, y: size * 0.44, r: 44 }, ramp.skin, ramp.hair, ramp.metal, c);
  }
  return cv;
}
