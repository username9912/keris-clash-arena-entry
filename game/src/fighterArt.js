// Hand-drawn cel fighter art, V17: drawn FROM ZERO.
// The user rejected V12-V16 because every round only nudged
// proportions on the same base shapes since V12. V17 throws
// that construction away and designs two NEW silhouettes from
// RESEARCH_FIGHTING_V17 (KOF XIII / GGXX / SFIII / Skullgirls
// sprite tradition + wizard/dwarf fantasy references):
//
//   ELDRIN, the Stormcaller: tall hat bent backward with a
//   drooping tip and wide floppy brim, high mantle collar,
//   asymmetric robe with an open front panel (one leg steps
//   out) and a long trailing back panel sweeping to the
//   ground, wide bell sleeves hanging with gravity, two long
//   beard strands flowing over the chest to the belt, a much
//   longer staff whose orb sits in a crescent claw, curled
//   wizard shoes.
//
//   BRUNNAR, the Forge King: very low wide stance, huge
//   three-layer stacked pauldrons, winged helm with a nasal
//   guard, torso built from overlapping horizontal plate
//   bands, big round belt buckle, leather strap skirt, two
//   thick braided beard plaits with gold rings, oversized
//   two-hand warhammer with a long haft.
//
// Kept from the V15 fix list (rules, not shapes): true
// side-profile faces with a single eye and the nose breaking
// the silhouette, weapons built as one unified piece with a
// socket so they never read as cut off, limbs drawn as one
// continuous mass so no segment seams show, and a wide figure
// canvas so weapon tips never clip. Everything is drawn in
// code; no AI images. Local space: origin at the feet, x
// toward facing, y down (up is negative), driven by the rig
// joints from render.js solveRig().
import { STATE } from './fighters.js';

const TAU = Math.PI * 2;
const OUT = '#12081f';
const SS = 2; // supersample factor for clean hand-drawn edges

function lerp(a, b, t) { return a + (b - a) * t; }
function clamp01(v) { return Math.max(0, Math.min(1, v)); }

// Smooth closed Path2D through points (quadratic via midpoints).
function blob(pts) {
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

// One cel mass, V17 construction: base fill, an EXPLICIT shadow
// shape (the same blob pushed back-down and clipped inside so
// the terminator is a hard drawn edge), a thin specular sliver
// pushed toward the light, then a thick silhouette outline.
// Interior detail lines are drawn thinner than this outline,
// the Skullgirls line-weight rule.
function mass(ctx, pts, ramp, o = {}) {
  const base = o.base !== undefined ? o.base : 3;
  const shadow = o.shadow !== undefined ? o.shadow : 2;
  const light = o.light !== undefined ? o.light : 4;
  const path = blob(pts);
  ctx.fillStyle = ramp[base];
  ctx.fill(path);
  ctx.save();
  ctx.clip(path);
  ctx.translate(-9, 11);
  ctx.fillStyle = ramp[shadow];
  ctx.fill(path);
  ctx.translate(-8, 9);
  ctx.fillStyle = ramp[Math.max(0, shadow - 1)];
  ctx.fill(path);
  ctx.translate(24, -30);
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = ramp[light];
  ctx.fill(path);
  ctx.globalAlpha = 1;
  ctx.restore();
  if (o.outline !== false) {
    ctx.strokeStyle = OUT;
    ctx.lineWidth = o.lineW || 3.2;
    ctx.lineJoin = 'round';
    ctx.stroke(path);
  }
  return path;
}

// Open smooth stroke (fold lines, trim, rim light, strands).
function stroke(ctx, pts, color, width, alpha = 1) {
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

// One-mass bent limb: a single smooth silhouette from joint A
// through the bend to joint B with one shading pass, so no
// outline or seam ever shows at elbow or knee.
function limbMass(ctx, a, mid, b, w0, wMid, w1, ramp, o = {}) {
  const seg = (p, q, wa, wb, steps) => {
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const out = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const w = lerp(wa, wb, t) + Math.sin(Math.PI * t) * 2.4;
      out.push({ x: lerp(p.x, q.x, t) + nx * w, y: lerp(p.y, q.y, t) + ny * w, nx, ny, w });
    }
    return out;
  };
  const left = [...seg(a, mid, w0, wMid, 3), ...seg(mid, b, wMid, w1, 3).slice(1)];
  const right = left.slice().reverse().map((p) => ({ x: p.x - p.nx * p.w * 2, y: p.y - p.ny * p.w * 2 }));
  const pts = [...left.map((p) => ({ x: p.x, y: p.y })), ...right];
  return mass(ctx, pts, ramp, o);
}

function disc(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function ring(ctx, x, y, r, color, w) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();
}

// Gripping fist: knuckle mass with two crease lines, drawn over
// a weapon shaft so the grip reads as holding it.
function fist(ctx, p, ramp, s = 1) {
  const r = 12.5 * s;
  mass(ctx, [
    { x: p.x - r, y: p.y - r * 0.5 }, { x: p.x + r * 0.3, y: p.y - r },
    { x: p.x + r, y: p.y - r * 0.1 }, { x: p.x + r * 0.7, y: p.y + r * 0.7 },
    { x: p.x - r * 0.4, y: p.y + r * 0.85 }, { x: p.x - r, y: p.y + r * 0.3 },
  ], ramp, { base: 3, shadow: 2, light: 4, lineW: 2.4 });
  stroke(ctx, [{ x: p.x - r * 0.4, y: p.y - r * 0.45 }, { x: p.x - r * 0.02, y: p.y - r * 0.7 }], ramp[1], 2.4);
  stroke(ctx, [{ x: p.x + r * 0.18, y: p.y - r * 0.5 }, { x: p.x + r * 0.52, y: p.y - r * 0.72 }], ramp[1], 2.4);
}

// Curled wizard shoe: long toe sweeping up at the tip.
function curlShoe(ctx, p, ramp) {
  mass(ctx, [
    { x: p.x - 14, y: p.y - 20 }, { x: p.x + 4, y: p.y - 22 },
    { x: p.x + 22, y: p.y - 16 }, { x: p.x + 34, y: p.y - 20 },
    { x: p.x + 38, y: p.y - 10 }, { x: p.x + 30, y: p.y - 3 },
    { x: p.x + 28, y: p.y }, { x: p.x - 14, y: p.y },
  ], ramp, { base: 2, shadow: 1, light: 3, lineW: 2.4 });
  stroke(ctx, [{ x: p.x - 12, y: p.y - 3 }, { x: p.x + 26, y: p.y - 3 }], ramp[0], 3.4);
  stroke(ctx, [{ x: p.x + 26, y: p.y - 15 }, { x: p.x + 34, y: p.y - 17 }], ramp[4], 2.4, 0.9);
}

// Heavy dwarf boot: blocky, metal toe cap, thick sole.
function warBoot(ctx, p, ramp, metal) {
  mass(ctx, [
    { x: p.x - 17, y: p.y - 26 }, { x: p.x + 10, y: p.y - 27 },
    { x: p.x + 28, y: p.y - 18 }, { x: p.x + 34, y: p.y - 6 },
    { x: p.x + 33, y: p.y }, { x: p.x - 17, y: p.y },
  ], ramp, { base: 2, shadow: 1, light: 3, lineW: 2.6 });
  mass(ctx, [
    { x: p.x + 14, y: p.y - 20 }, { x: p.x + 28, y: p.y - 18 },
    { x: p.x + 34, y: p.y - 6 }, { x: p.x + 33, y: p.y }, { x: p.x + 15, y: p.y },
  ], metal, { base: 2, shadow: 1, light: 3, lineW: 2 });
  stroke(ctx, [{ x: p.x - 15, y: p.y - 4 }, { x: p.x + 31, y: p.y - 4 }], ramp[0], 4);
}

// ---------------- ELDRIN, THE STORMCALLER ----------------

// True side-profile wizard head under the bent hat. One eye,
// nose breaking the silhouette, brow line, jaw shadow. The
// hat cone bends BACKWARD and its tip droops; the brim is
// wide and floppy. Nothing covers the eye.
function wizardHead(ctx, head, skin, hair, main, c) {
  const { x, y, r } = head;
  // Face mass: profile wedge, nose pushed out of the outline.
  mass(ctx, [
    { x: x - r * 0.72, y: y - r * 0.62 }, { x: x + r * 0.28, y: y - r * 0.78 },
    { x: x + r * 0.62, y: y - r * 0.3 }, { x: x + r * 1.02, y: y - r * 0.02 },
    { x: x + r * 0.66, y: y + r * 0.22 }, { x: x + r * 0.78, y: y + r * 0.52 },
    { x: x + r * 0.3, y: y + r * 0.88 }, { x: x - r * 0.34, y: y + r * 0.92 },
    { x: x - r * 0.78, y: y + r * 0.34 },
  ], skin, { base: 3, shadow: 2, light: 4, lineW: 2.6 });
  // Single eye + heavy brow, cheek shadow, jaw line.
  disc(ctx, x + r * 0.42, y - r * 0.16, r * 0.13, '#160f20');
  disc(ctx, x + r * 0.46, y - r * 0.2, r * 0.05, '#ffffff');
  stroke(ctx, [{ x: x + r * 0.18, y: y - r * 0.38 }, { x: x + r * 0.6, y: y - r * 0.34 }], hair[1], 3.4);
  stroke(ctx, [{ x: x + r * 0.1, y: y + r * 0.24 }, { x: x + r * 0.42, y: y + r * 0.42 }], skin[2], 2.6, 0.8);
  stroke(ctx, [{ x: x - r * 0.3, y: y + r * 0.7 }, { x: x + r * 0.28, y: y + r * 0.78 }], skin[1], 2.4, 0.7);
  // Ear: flat tone only, never an outline ring (reads as eye).
  disc(ctx, x - r * 0.34, y + r * 0.08, r * 0.17, skin[2]);
  // Hair at the back of the skull under the brim.
  mass(ctx, [
    { x: x - r * 0.8, y: y - r * 0.5 }, { x: x - r * 0.42, y: y - r * 0.72 },
    { x: x - r * 0.3, y: y + r * 0.1 }, { x: x - r * 0.52, y: y + r * 0.72 },
    { x: x - r * 0.86, y: y + r * 0.3 },
  ], hair, { base: 3, shadow: 2, light: 4, lineW: 2 });
  // Bent hat: cone rising then folding backward, tip drooping
  // down behind. Wide floppy brim above the brow line.
  mass(ctx, [
    { x: x - r * 0.95, y: y - r * 0.66 }, { x: x - r * 0.55, y: y - r * 1.7 },
    { x: x - r * 0.62, y: y - r * 2.55 }, { x: x - r * 1.15, y: y - r * 3.1 },
    { x: x - r * 1.72, y: y - r * 2.95 }, { x: x - r * 1.5, y: y - r * 2.3 },
    { x: x - r * 0.95, y: y - r * 1.75 }, { x: x + r * 0.1, y: y - r * 0.9 },
    { x: x + r * 0.75, y: y - r * 0.66 },
  ], main, { base: 3, shadow: 2, light: 4, lineW: 2.8 });
  // Hat band + star.
  stroke(ctx, [{ x: x - r * 0.78, y: y - r * 0.92 }, { x: x + r * 0.52, y: y - r * 0.9 }], c.trim, 5);
  disc(ctx, x - r * 0.12, y - r * 0.92, r * 0.14, c.trim);
  // Floppy brim: long ellipse-ish mass, drooping at both ends.
  mass(ctx, [
    { x: x - r * 1.85, y: y - r * 0.42 }, { x: x - r * 0.9, y: y - r * 0.78 },
    { x: x + r * 0.4, y: y - r * 0.8 }, { x: x + r * 1.6, y: y - r * 0.62 },
    { x: x + r * 1.72, y: y - r * 0.36 }, { x: x + r * 0.6, y: y - r * 0.5 },
    { x: x - r * 0.9, y: y - r * 0.48 }, { x: x - r * 1.7, y: y - r * 0.2 },
  ], main, { base: 2, shadow: 1, light: 3, lineW: 2.6 });
}

// Long storm staff: one unified piece along the forearm
// direction. Wood shaft with gold rings, orb held in a
// crescent claw at the far end, butt cap behind the fist.
function stormStaff(ctx, f, wrist, angle) {
  const ramp = f.def.ramp;
  const c = f.def.colors;
  const dir = { x: Math.sin(angle), y: Math.cos(angle) };
  const perp = { x: -dir.y, y: dir.x };
  const butt = { x: wrist.x - dir.x * 86, y: wrist.y - dir.y * 86 };
  const top = { x: wrist.x + dir.x * 200, y: wrist.y + dir.y * 200 };
  // Shaft.
  stroke(ctx, [butt, top], OUT, 13);
  stroke(ctx, [butt, top], ramp.wood[2], 8.5);
  stroke(ctx, [
    { x: butt.x + perp.x * 2.2, y: butt.y + perp.y * 2.2 },
    { x: top.x + perp.x * 2.2, y: top.y + perp.y * 2.2 },
  ], ramp.wood[4], 2.4, 0.85);
  // Gold rings along the shaft + butt cap.
  for (const t of [0.18, 0.5, 0.82]) {
    const p = { x: lerp(butt.x, top.x, t), y: lerp(butt.y, top.y, t) };
    stroke(ctx, [
      { x: p.x - perp.x * 6, y: p.y - perp.y * 6 },
      { x: p.x + perp.x * 6, y: p.y + perp.y * 6 },
    ], c.trim, 4.5);
  }
  disc(ctx, butt.x, butt.y, 8, c.trim);
  ring(ctx, butt.x, butt.y, 8, OUT, 2.2);
  // Crescent claw: two prongs curving around the orb.
  const orbC = { x: top.x + dir.x * 20, y: top.y + dir.y * 20 };
  const claw = (sgn) => {
    const base = { x: top.x + perp.x * 7 * sgn, y: top.y + perp.y * 7 * sgn };
    const midP = { x: orbC.x + perp.x * 24 * sgn + dir.x * 2, y: orbC.y + perp.y * 24 * sgn + dir.y * 2 };
    const tip = { x: orbC.x + perp.x * 13 * sgn + dir.x * 24, y: orbC.y + perp.y * 13 * sgn + dir.y * 24 };
    stroke(ctx, [base, midP, tip], OUT, 8);
    stroke(ctx, [base, midP, tip], c.trim, 4.6);
  };
  claw(1);
  claw(-1);
  // Orb: radial gradient sphere with a bright core.
  const og = ctx.createRadialGradient(orbC.x - 6, orbC.y - 7, 2, orbC.x, orbC.y, 21);
  og.addColorStop(0, '#ffffff');
  og.addColorStop(0.45, '#aef4ff');
  og.addColorStop(1, '#1c7d94');
  ctx.fillStyle = og;
  ctx.beginPath(); ctx.arc(orbC.x, orbC.y, 20, 0, TAU); ctx.fill();
  ring(ctx, orbC.x, orbC.y, 20, OUT, 2.4);
  disc(ctx, orbC.x - 6, orbC.y - 7, 4.5, '#ffffff');
}

function drawWizard(ctx, f, rig) {
  const ramp = f.def.ramp;
  const c = f.def.colors;
  const { pelvis, chest, head, armF, armB, legF, legB } = rig;
  const t = f.animT;
  const sway = Math.sin(t * 0.07) * 5;
  const main = ramp.clothMain;
  const skin = ramp.skin;
  const hair = ramp.hair;

  // 1. Trailing back panel: a long robe train sweeping behind
  // the feet, wavy hem riding the ground. Darkest tone.
  const train = [];
  train.push({ x: chest.x - 26, y: chest.y + 6 });
  train.push({ x: pelvis.x - 58, y: pelvis.y + 30 });
  train.push({ x: pelvis.x - 118, y: -64 });
  train.push({ x: pelvis.x - 168 + sway, y: -16 });
  for (let i = 0; i <= 5; i++) {
    train.push({ x: lerp(pelvis.x - 168 + sway, pelvis.x - 30, i / 5), y: -4 + Math.sin(i * 1.9 + t * 0.07) * 3 });
  }
  train.push({ x: pelvis.x - 24, y: pelvis.y + 26 });
  mass(ctx, train, main, { base: 1, shadow: 0, light: 2, lineW: 3 });
  stroke(ctx, [
    { x: pelvis.x - 70, y: pelvis.y + 18 }, { x: pelvis.x - 118, y: -52 }, { x: pelvis.x - 150 + sway, y: -14 },
  ], main[0], 3, 0.8);

  // 2. Back leg + curled shoe, mostly under the robe.
  limbMass(ctx, legB.hip, legB.knee, legB.ank, 15, 11, 8, ramp.pants, { base: 1, shadow: 0, light: 2 });
  curlShoe(ctx, legB.ank, ramp.wood);

  // 3. Back bell sleeve: wide sleeve mass hanging with
  // gravity from the shoulder, draping past the wrist.
  const bSleeve = [
    { x: armB.sh.x - 20, y: armB.sh.y - 8 },
    { x: armB.el.x - 24, y: armB.el.y - 4 },
    { x: armB.wr.x - 26, y: armB.wr.y + 26 },
    { x: armB.wr.x + 6, y: armB.wr.y + 38 },
    { x: armB.wr.x + 24, y: armB.wr.y + 18 },
    { x: armB.el.x + 18, y: armB.el.y + 2 },
    { x: armB.sh.x + 16, y: armB.sh.y + 4 },
  ];
  mass(ctx, bSleeve, main, { base: 1, shadow: 0, light: 2, lineW: 2.8 });
  fist(ctx, armB.wr, skin, 0.9);

  // 4. Front leg stepping out of the robe opening + shoe.
  limbMass(ctx, legF.hip, legF.knee, legF.ank, 16, 12, 8.5, ramp.pants, { base: 2, shadow: 1, light: 3 });
  curlShoe(ctx, legF.ank, ramp.wood);

  // 5. Robe front: asymmetric wrap. Covers the torso, splits
  // open below the belt so the front leg shows; the opening
  // edge carries gold trim. Hem waves with the idle sway.
  const robe = [
    { x: chest.x - 34, y: chest.y - 14 },
    { x: chest.x + 36, y: chest.y - 10 },
    { x: pelvis.x + 44, y: pelvis.y + 8 },
    { x: pelvis.x + 52, y: -70 },
    { x: pelvis.x + 34, y: -6 + Math.sin(t * 0.07) * 3 },
    { x: pelvis.x + 2, y: -46 },
    { x: pelvis.x - 20, y: -8 },
    { x: pelvis.x - 52, y: -30 },
    { x: pelvis.x - 50, y: pelvis.y + 16 },
  ];
  mass(ctx, robe, main, { base: 3, shadow: 2, light: 4, lineW: 3.2 });
  // Gold trim down the opening edge + hem diamonds.
  stroke(ctx, [
    { x: chest.x + 30, y: chest.y - 2 }, { x: pelvis.x + 40, y: pelvis.y + 14 },
    { x: pelvis.x + 48, y: -64 }, { x: pelvis.x + 33, y: -10 },
  ], c.trim, 4);
  for (const dx of [-38, -14, 12]) {
    const hx = pelvis.x + dx;
    mass(ctx, [
      { x: hx, y: -26 }, { x: hx + 7, y: -17 }, { x: hx, y: -8 }, { x: hx - 7, y: -17 },
    ], ramp.clothLight, { base: 3, shadow: 2, light: 4, lineW: 1.8 });
  }
  // Fold lines.
  stroke(ctx, [{ x: pelvis.x - 30, y: pelvis.y + 20 }, { x: pelvis.x - 36, y: -40 }], main[1], 3, 0.75);
  stroke(ctx, [{ x: pelvis.x + 18, y: pelvis.y + 22 }, { x: pelvis.x + 22, y: -30 }], main[1], 3, 0.75);

  // 6. Belt with round buckle + hanging pouch.
  stroke(ctx, [
    { x: pelvis.x - 40, y: pelvis.y + 2 }, { x: pelvis.x + 42, y: pelvis.y + 6 },
  ], OUT, 15);
  stroke(ctx, [
    { x: pelvis.x - 40, y: pelvis.y + 2 }, { x: pelvis.x + 42, y: pelvis.y + 6 },
  ], ramp.wood[2], 10);
  disc(ctx, pelvis.x + 6, pelvis.y + 5, 10, c.trim);
  ring(ctx, pelvis.x + 6, pelvis.y + 5, 10, OUT, 2.4);
  disc(ctx, pelvis.x + 6, pelvis.y + 5, 4.5, c.accent);
  mass(ctx, [
    { x: pelvis.x - 34, y: pelvis.y + 8 }, { x: pelvis.x - 16, y: pelvis.y + 10 },
    { x: pelvis.x - 17, y: pelvis.y + 30 }, { x: pelvis.x - 33, y: pelvis.y + 29 },
  ], ramp.wood, { base: 2, shadow: 1, light: 3, lineW: 2.2 });

  // 7. Mantle: high collar mass over the shoulders.
  mass(ctx, [
    { x: chest.x - 44, y: chest.y + 16 }, { x: chest.x - 36, y: chest.y - 26 },
    { x: chest.x - 4, y: chest.y - 36 }, { x: chest.x + 34, y: chest.y - 24 },
    { x: chest.x + 44, y: chest.y + 14 }, { x: chest.x + 20, y: chest.y + 26 },
    { x: chest.x - 18, y: chest.y + 26 },
  ], main, { base: 2, shadow: 1, light: 3, lineW: 2.8 });
  stroke(ctx, [
    { x: chest.x - 38, y: chest.y + 10 }, { x: chest.x, y: chest.y + 20 }, { x: chest.x + 38, y: chest.y + 8 },
  ], c.trim, 3.4);

  // 8. Beard: two long strands flowing forward over the
  // chest, tips reaching the belt, waving slightly.
  const strand = (dx, w, tone) => {
    const top = { x: head.x + dx, y: head.y + head.r * 0.55 };
    mass(ctx, [
      { x: top.x - w, y: top.y },
      { x: top.x + w, y: top.y + 4 },
      { x: top.x + w * 0.8 + sway * 0.4, y: top.y + 78 },
      { x: top.x + sway * 0.6, y: top.y + 138 },
      { x: top.x - w * 0.7 + sway * 0.4, y: top.y + 80 },
    ], hair, { base: tone, shadow: tone - 1, light: Math.min(5, tone + 1), lineW: 2.2 });
    stroke(ctx, [
      { x: top.x, y: top.y + 16 }, { x: top.x + sway * 0.4, y: top.y + 84 }, { x: top.x + sway * 0.6, y: top.y + 128 },
    ], hair[Math.max(0, tone - 2)], 2.4, 0.8);
  };
  strand(-2, 15, 3);
  strand(14, 12, 4);

  // 9. Head + bent hat.
  wizardHead(ctx, head, skin, hair, main, c);

  // 10. Front bell sleeve + staff + gripping fist on top.
  const fSleeve = [
    { x: armF.sh.x - 18, y: armF.sh.y - 10 },
    { x: armF.el.x - 24, y: armF.el.y - 2 },
    { x: armF.wr.x - 30, y: armF.wr.y + 26 },
    { x: armF.wr.x - 2, y: armF.wr.y + 42 },
    { x: armF.wr.x + 26, y: armF.wr.y + 20 },
    { x: armF.el.x + 18, y: armF.el.y + 4 },
    { x: armF.sh.x + 18, y: armF.sh.y + 2 },
  ];
  mass(ctx, fSleeve, main, { base: 3, shadow: 2, light: 4, lineW: 2.8 });
  stroke(ctx, [
    { x: armF.el.x - 6, y: armF.el.y + 6 }, { x: armF.wr.x - 8, y: armF.wr.y + 26 },
  ], main[1], 2.8, 0.8);
  stroke(ctx, [
    { x: armF.wr.x - 26, y: armF.wr.y + 20 }, { x: armF.wr.x - 2, y: armF.wr.y + 36 }, { x: armF.wr.x + 24, y: armF.wr.y + 14 },
  ], c.trim, 3.4);
  stormStaff(ctx, f, armF.wr, armF.a2);
  fist(ctx, armF.wr, skin, 1);
}

// ---------------- BRUNNAR, THE FORGE KING ----------------

// Winged helm head, true side profile: one eye under the brow
// band, nose out of the silhouette, nasal guard strip, a wing
// sweeping back from the helm side, cheek guard.
function dwarfHead(ctx, head, skin, hair, metal, c) {
  const { x, y, r } = head;
  // Face mass.
  mass(ctx, [
    { x: x - r * 0.78, y: y - r * 0.55 }, { x: x + r * 0.3, y: y - r * 0.72 },
    { x: x + r * 0.66, y: y - r * 0.26 }, { x: x + r * 1.05, y: y + r * 0.04 },
    { x: x + r * 0.7, y: y + r * 0.3 }, { x: x + r * 0.72, y: y + r * 0.62 },
    { x: x + r * 0.22, y: y + r * 0.92 }, { x: x - r * 0.42, y: y + r * 0.9 },
    { x: x - r * 0.84, y: y + r * 0.3 },
  ], skin, { base: 3, shadow: 2, light: 4, lineW: 2.8 });
  // Single eye + brow, cheek shadow, jaw shadow.
  disc(ctx, x + r * 0.44, y - r * 0.1, r * 0.12, '#160f20');
  disc(ctx, x + r * 0.48, y - r * 0.14, r * 0.045, '#ffffff');
  stroke(ctx, [{ x: x + r * 0.16, y: y - r * 0.32 }, { x: x + r * 0.62, y: y - r * 0.3 }], hair[1], 4);
  stroke(ctx, [{ x: x + r * 0.08, y: y + r * 0.3 }, { x: x + r * 0.4, y: y + r * 0.48 }], skin[2], 2.8, 0.8);
  stroke(ctx, [{ x: x - r * 0.36, y: y + r * 0.72 }, { x: x + r * 0.2, y: y + r * 0.82 }], skin[1], 2.6, 0.75);
  disc(ctx, x - r * 0.36, y + r * 0.12, r * 0.16, skin[2]);
  // Helm dome with a raised center ridge.
  mass(ctx, [
    { x: x - r * 0.92, y: y - r * 0.34 }, { x: x - r * 0.62, y: y - r * 1.02 },
    { x: x + r * 0.05, y: y - r * 1.22 }, { x: x + r * 0.68, y: y - r * 0.98 },
    { x: x + r * 0.92, y: y - r * 0.4 }, { x: x + r * 0.6, y: y - r * 0.52 },
    { x: x - r * 0.5, y: y - r * 0.56 },
  ], metal, { base: 3, shadow: 2, light: 4, lineW: 2.8 });
  stroke(ctx, [
    { x: x - r * 0.55, y: y - r * 0.95 }, { x: x + r * 0.05, y: y - r * 1.14 }, { x: x + r * 0.6, y: y - r * 0.92 },
  ], metal[4], 3.4, 0.9);
  // Brow band + rivets.
  stroke(ctx, [{ x: x - r * 0.86, y: y - r * 0.44 }, { x: x + r * 0.88, y: y - r * 0.46 }], c.trim, 5);
  for (const dx of [-0.5, -0.12, 0.26, 0.6]) disc(ctx, x + r * dx, y - r * 0.45, 2.6, metal[1]);
  // Nasal guard: a slim steel strip down the nose bridge,
  // drawn as a stroke so it stays a strip in profile and
  // never rounds into a floating oval.
  stroke(ctx, [
    { x: x + r * 0.66, y: y - r * 0.44 }, { x: x + r * 0.78, y: y - r * 0.05 }, { x: x + r * 0.74, y: y + r * 0.2 },
  ], OUT, 8);
  stroke(ctx, [
    { x: x + r * 0.66, y: y - r * 0.44 }, { x: x + r * 0.78, y: y - r * 0.05 }, { x: x + r * 0.74, y: y + r * 0.2 },
  ], metal[3], 4.6);
  // Wing sweeping back from the helm side, feather notches.
  mass(ctx, [
    { x: x - r * 0.55, y: y - r * 0.85 }, { x: x - r * 1.5, y: y - r * 1.3 },
    { x: x - r * 1.95, y: y - r * 1.05 }, { x: x - r * 1.62, y: y - r * 0.78 },
    { x: x - r * 1.8, y: y - r * 0.5 }, { x: x - r * 1.35, y: y - r * 0.42 },
    { x: x - r * 0.7, y: y - r * 0.5 },
  ], metal, { base: 2, shadow: 1, light: 3, lineW: 2.4 });
  stroke(ctx, [
    { x: x - r * 0.75, y: y - r * 0.8 }, { x: x - r * 1.45, y: y - r * 1.05 },
  ], metal[4], 2.6, 0.85);
  // Cheek guard: a short plate under the brow band at the
  // back of the jaw, drawn as an edge strip only.
  stroke(ctx, [
    { x: x - r * 0.58, y: y - r * 0.3 }, { x: x - r * 0.5, y: y + r * 0.28 },
  ], OUT, 7);
  stroke(ctx, [
    { x: x - r * 0.58, y: y - r * 0.3 }, { x: x - r * 0.5, y: y + r * 0.28 },
  ], metal[2], 3.8);
}

// Oversized two-hand warhammer: long haft, socket collar, a
// head much bigger than the old one, spike on the back face.
function forgeHammer(ctx, f, wrist, angle) {
  const ramp = f.def.ramp;
  const c = f.def.colors;
  const dir = { x: Math.sin(angle), y: Math.cos(angle) };
  const perp = { x: -dir.y, y: dir.x };
  const butt = { x: wrist.x - dir.x * 104, y: wrist.y - dir.y * 104 };
  const neck = { x: wrist.x + dir.x * 150, y: wrist.y + dir.y * 150 };
  // Haft.
  stroke(ctx, [butt, neck], OUT, 15);
  stroke(ctx, [butt, neck], ramp.wood[2], 10);
  stroke(ctx, [
    { x: butt.x + perp.x * 2.6, y: butt.y + perp.y * 2.6 },
    { x: neck.x + perp.x * 2.6, y: neck.y + perp.y * 2.6 },
  ], ramp.wood[4], 2.6, 0.85);
  // Grip wraps + butt cap.
  for (const t of [0.32, 0.42, 0.52]) {
    const p = { x: lerp(butt.x, neck.x, t), y: lerp(butt.y, neck.y, t) };
    stroke(ctx, [
      { x: p.x - perp.x * 7, y: p.y - perp.y * 7 },
      { x: p.x + perp.x * 7, y: p.y + perp.y * 7 },
    ], ramp.wood[0], 4);
  }
  disc(ctx, butt.x, butt.y, 9, ramp.metal[2]);
  ring(ctx, butt.x, butt.y, 9, OUT, 2.4);
  // Socket collar where the haft enters the head.
  const colA = { x: neck.x - dir.x * 16, y: neck.y - dir.y * 16 };
  const colB = { x: neck.x + dir.x * 14, y: neck.y + dir.y * 14 };
  stroke(ctx, [colA, colB], OUT, 24);
  stroke(ctx, [colA, colB], ramp.metal[2], 18);
  stroke(ctx, [colA, colB], c.trim, 4);
  // Head: big block across the haft axis, striking face
  // forward, spike backward, gold band in the middle.
  const hc = { x: neck.x + dir.x * 16, y: neck.y + dir.y * 16 };
  const hw = 58; // half length along perp
  const hd = 30; // half depth along dir
  const corner = (a, b) => ({ x: hc.x + perp.x * a + dir.x * b, y: hc.y + perp.y * a + dir.y * b });
  mass(ctx, [
    corner(-hw, -hd * 0.8), corner(-hw * 0.4, -hd), corner(hw * 0.4, -hd),
    corner(hw, -hd * 0.8), corner(hw, hd * 0.8), corner(hw * 0.4, hd),
    corner(-hw * 0.4, hd), corner(-hw, hd * 0.8),
  ], ramp.metal, { base: 3, shadow: 2, light: 4, lineW: 3 });
  // Gold center band + rivets.
  stroke(ctx, [corner(-hw + 4, 0), corner(hw - 4, 0)], c.trim, 7);
  disc(ctx, corner(-hw * 0.55, 0).x, corner(-hw * 0.55, 0).y, 3.4, ramp.metal[1]);
  disc(ctx, corner(hw * 0.55, 0).x, corner(hw * 0.55, 0).y, 3.4, ramp.metal[1]);
  // Back spike.
  const spikeBase = corner(-hw, 0);
  const spikeTip = { x: spikeBase.x - perp.x * 30, y: spikeBase.y - perp.y * 30 };
  stroke(ctx, [spikeBase, spikeTip], OUT, 13);
  stroke(ctx, [spikeBase, spikeTip], ramp.metal[3], 8);
}

function drawDwarf(ctx, f, rig) {
  const ramp = f.def.ramp;
  const c = f.def.colors;
  const { pelvis, chest, head, armF, armB, legF, legB } = rig;
  const t = f.animT;
  const sway = Math.sin(t * 0.07) * 3;
  const skin = ramp.skin;
  const hair = ramp.hair;
  const metal = ramp.metal;

  // 1. Back leg + war boot.
  limbMass(ctx, legB.hip, legB.knee, legB.ank, 19, 15, 10, ramp.pants, { base: 1, shadow: 0, light: 2 });
  warBoot(ctx, legB.ank, ramp.wood, metal);

  // 2. Back arm: skin mass + steel bracer band + gauntlet.
  limbMass(ctx, armB.sh, armB.el, armB.wr, 17, 14, 10, skin, { base: 2, shadow: 1, light: 3 });
  const bracerB = { x: lerp(armB.el.x, armB.wr.x, 0.55), y: lerp(armB.el.y, armB.wr.y, 0.55) };
  disc(ctx, bracerB.x, bracerB.y, 13, metal[2]);
  ring(ctx, bracerB.x, bracerB.y, 13, OUT, 2.4);
  fist(ctx, armB.wr, skin, 1.05);

  // 3. Torso: overlapping horizontal plate bands, each band a
  // mass whose lower edge overlaps the next. Wide and low.
  const torsoTop = chest.y - 18;
  const torsoBot = pelvis.y + 16;
  const bandCount = 4;
  for (let i = 0; i < bandCount; i++) {
    const y0 = lerp(torsoTop, torsoBot, i / bandCount);
    const y1 = lerp(torsoTop, torsoBot, (i + 1) / bandCount) + 10;
    const wTop = lerp(56, 48, i / bandCount);
    const wBot = lerp(56, 48, (i + 1) / bandCount);
    const cx = lerp(chest.x, pelvis.x, i / bandCount);
    mass(ctx, [
      { x: cx - wTop, y: y0 }, { x: cx + wTop, y: y0 },
      { x: cx + wBot, y: y1 }, { x: cx - wBot, y: y1 },
    ], metal, { base: i % 2 ? 2 : 3, shadow: 1, light: 4, lineW: 2.6 });
    stroke(ctx, [{ x: cx - wBot + 4, y: y1 - 3 }, { x: cx + wBot - 4, y: y1 - 3 }], metal[4], 2.6, 0.85);
  }
  // Center ridge + battle scratches.
  stroke(ctx, [{ x: chest.x, y: torsoTop + 6 }, { x: pelvis.x, y: torsoBot - 4 }], metal[1], 3.4, 0.8);
  stroke(ctx, [{ x: chest.x - 26, y: torsoTop + 30 }, { x: chest.x - 8, y: torsoTop + 44 }], metal[4], 2.4, 0.8);
  stroke(ctx, [{ x: chest.x + 14, y: torsoTop + 52 }, { x: chest.x + 30, y: torsoTop + 64 }], metal[4], 2.4, 0.8);

  // 4. Belt: thick band, big round buckle, strap skirt below.
  stroke(ctx, [
    { x: pelvis.x - 50, y: pelvis.y + 14 }, { x: pelvis.x + 50, y: pelvis.y + 16 },
  ], OUT, 19);
  stroke(ctx, [
    { x: pelvis.x - 50, y: pelvis.y + 14 }, { x: pelvis.x + 50, y: pelvis.y + 16 },
  ], ramp.wood[1], 14);
  disc(ctx, pelvis.x, pelvis.y + 15, 13, c.trim);
  ring(ctx, pelvis.x, pelvis.y + 15, 13, OUT, 2.6);
  disc(ctx, pelvis.x, pelvis.y + 15, 6, c.accent);
  for (let i = 0; i < 5; i++) {
    const sx = pelvis.x - 40 + i * 20;
    mass(ctx, [
      { x: sx - 8, y: pelvis.y + 20 }, { x: sx + 8, y: pelvis.y + 20 },
      { x: sx + 6, y: pelvis.y + 46 }, { x: sx - 6, y: pelvis.y + 46 },
    ], ramp.clothMain, { base: 2, shadow: 1, light: 3, lineW: 2 });
  }

  // 5. Front leg + war boot.
  limbMass(ctx, legF.hip, legF.knee, legF.ank, 20, 16, 11, ramp.pants, { base: 2, shadow: 1, light: 3 });
  warBoot(ctx, legF.ank, ramp.wood, metal);

  // 6. Pauldrons: three stacked plates per shoulder, front
  // bigger. Drawn over the torso top corners.
  const pauldron = (sh, s, tone) => {
    for (let i = 2; i >= 0; i--) {
      const cy = sh.y - 6 + i * 13;
      const w = (30 - i * 4) * s;
      mass(ctx, [
        { x: sh.x - w, y: cy + 8 }, { x: sh.x - w * 0.55, y: cy - 14 },
        { x: sh.x + w * 0.55, y: cy - 14 }, { x: sh.x + w, y: cy + 8 },
        { x: sh.x + w * 0.5, y: cy + 16 }, { x: sh.x - w * 0.5, y: cy + 16 },
      ], metal, { base: tone, shadow: tone - 1, light: Math.min(5, tone + 1), lineW: 2.6 });
    }
    disc(ctx, sh.x, sh.y - 12, 5, c.trim);
  };
  pauldron(armB.sh, 0.9, 2);
  pauldron(armF.sh, 1.1, 3);

  // 7. Beard: mustache mass + two thick braids with gold
  // rings hanging to the belt.
  mass(ctx, [
    { x: head.x - head.r * 0.6, y: head.y + head.r * 0.42 },
    { x: head.x + head.r * 0.72, y: head.y + head.r * 0.4 },
    { x: head.x + head.r * 0.66, y: head.y + head.r * 0.78 },
    { x: head.x + head.r * 0.05, y: head.y + head.r * 0.66 },
    { x: head.x - head.r * 0.55, y: head.y + head.r * 0.8 },
  ], hair, { base: 3, shadow: 2, light: 4, lineW: 2.2 });
  const braid = (dx, tone) => {
    const top = { x: head.x + dx, y: head.y + head.r * 0.6 };
    const len = 118;
    mass(ctx, [
      { x: top.x - 13, y: top.y }, { x: top.x + 13, y: top.y },
      { x: top.x + 11 + sway, y: top.y + len * 0.55 },
      { x: top.x + sway, y: top.y + len },
      { x: top.x - 11 + sway, y: top.y + len * 0.55 },
    ], hair, { base: tone, shadow: tone - 1, light: Math.min(5, tone + 1), lineW: 2.2 });
    for (let i = 1; i <= 3; i++) {
      const yy = top.y + (len / 4) * i;
      const xx = top.x + sway * (i / 4);
      stroke(ctx, [{ x: xx - 10, y: yy }, { x: xx + 10, y: yy + 5 }], hair[Math.max(0, tone - 2)], 2.6, 0.85);
    }
    ring(ctx, top.x + sway * 0.5, top.y + len * 0.5, 8, c.trim, 3.6);
    ring(ctx, top.x + sway * 0.85, top.y + len - 18, 7, c.trim, 3.2);
  };
  braid(-8, 3);
  braid(16, 4);

  // 8. Head + winged helm.
  dwarfHead(ctx, head, skin, hair, metal, c);

  // 9. Front arm + bracer + hammer + gripping gauntlet.
  limbMass(ctx, armF.sh, armF.el, armF.wr, 18, 15, 11, skin, { base: 3, shadow: 2, light: 4 });
  const bracerF = { x: lerp(armF.el.x, armF.wr.x, 0.55), y: lerp(armF.el.y, armF.wr.y, 0.55) };
  disc(ctx, bracerF.x, bracerF.y, 14, metal[2]);
  ring(ctx, bracerF.x, bracerF.y, 14, OUT, 2.6);
  disc(ctx, bracerF.x, bracerF.y, 5, c.trim);
  forgeHammer(ctx, f, armF.wr, armF.a2);
  fist(ctx, armF.wr, skin, 1.15);
}

// ---------------- DOWN FIGURE (KO / knockdown) ----------------

function drawDownFigure(ctx, f) {
  const ramp = f.def.ramp;
  const c = f.def.colors;
  const skin = ramp.skin;
  if (f.id === 'wizard') {
    // Robe heap: spread panels on the ground, hat fallen off
    // beside the head, staff lying across.
    mass(ctx, [
      { x: -150, y: -4 }, { x: -120, y: -34 }, { x: -40, y: -48 },
      { x: 50, y: -44 }, { x: 110, y: -26 }, { x: 128, y: -4 },
      { x: 40, y: 0 }, { x: -80, y: 0 },
    ], ramp.clothMain, { base: 2, shadow: 1, light: 3, lineW: 3 });
    stroke(ctx, [{ x: -90, y: -30 }, { x: -70, y: -6 }], ramp.clothMain[1], 3, 0.8);
    stroke(ctx, [{ x: -10, y: -38 }, { x: 2, y: -8 }], ramp.clothMain[1], 3, 0.8);
    stroke(ctx, [{ x: 60, y: -32 }, { x: 78, y: -8 }], ramp.clothMain[1], 3, 0.8);
    // Beard spill + face with X eye.
    mass(ctx, [
      { x: 96, y: -34 }, { x: 140, y: -30 }, { x: 146, y: -8 }, { x: 104, y: -4 },
    ], ramp.hair, { base: 3, shadow: 2, light: 4, lineW: 2.2 });
    mass(ctx, [
      { x: 108, y: -46 }, { x: 144, y: -42 }, { x: 150, y: -16 }, { x: 118, y: -8 }, { x: 106, y: -28 },
    ], skin, { base: 3, shadow: 2, light: 4, lineW: 2.4 });
    stroke(ctx, [{ x: 126, y: -32 }, { x: 138, y: -20 }], '#160f20', 3.2);
    stroke(ctx, [{ x: 138, y: -32 }, { x: 126, y: -20 }], '#160f20', 3.2);
    // Fallen bent hat beside the head.
    mass(ctx, [
      { x: 150, y: -30 }, { x: 196, y: -44 }, { x: 232, y: -34 }, { x: 238, y: -18 },
      { x: 196, y: -10 }, { x: 158, y: -14 },
    ], ramp.clothMain, { base: 2, shadow: 1, light: 3, lineW: 2.4 });
    stroke(ctx, [{ x: 168, y: -30 }, { x: 214, y: -34 }], c.trim, 4);
    // Staff lying across the robe, orb dim.
    stroke(ctx, [{ x: -30, y: -12 }, { x: 120, y: -20 }], OUT, 11);
    stroke(ctx, [{ x: -30, y: -12 }, { x: 120, y: -20 }], ramp.wood[2], 7);
    disc(ctx, 128, -20, 13, '#7fb6c4');
    ring(ctx, 128, -20, 13, OUT, 2.2);
    // One curled shoe sticking out of the robe heap.
    curlShoe(ctx, { x: -158, y: 0 }, ramp.wood);
  } else {
    // Armor heap: plate bands slumped, helm askew, braids
    // spilled, hammer dropped beside.
    mass(ctx, [
      { x: -130, y: -4 }, { x: -104, y: -36 }, { x: -30, y: -50 },
      { x: 56, y: -46 }, { x: 108, y: -28 }, { x: 122, y: -4 },
      { x: 30, y: 0 }, { x: -70, y: 0 },
    ], ramp.metal, { base: 2, shadow: 1, light: 3, lineW: 3 });
    stroke(ctx, [{ x: -96, y: -28 }, { x: 100, y: -24 }], ramp.metal[4], 3, 0.85);
    stroke(ctx, [{ x: -70, y: -40 }, { x: 80, y: -38 }], c.trim, 3.4);
    // Braids spilled on the ground.
    mass(ctx, [
      { x: 88, y: -30 }, { x: 150, y: -24 }, { x: 168, y: -8 }, { x: 104, y: -4 },
    ], ramp.hair, { base: 3, shadow: 2, light: 4, lineW: 2.2 });
    ring(ctx, 128, -14, 6, c.trim, 3);
    // Face with X eye + askew winged helm.
    mass(ctx, [
      { x: 104, y: -48 }, { x: 142, y: -44 }, { x: 150, y: -18 }, { x: 118, y: -10 }, { x: 102, y: -30 },
    ], skin, { base: 3, shadow: 2, light: 4, lineW: 2.4 });
    stroke(ctx, [{ x: 122, y: -34 }, { x: 134, y: -22 }], '#160f20', 3.2);
    stroke(ctx, [{ x: 134, y: -34 }, { x: 122, y: -22 }], '#160f20', 3.2);
    mass(ctx, [
      { x: 100, y: -50 }, { x: 138, y: -58 }, { x: 156, y: -46 }, { x: 112, y: -38 },
    ], ramp.metal, { base: 2, shadow: 1, light: 3, lineW: 2.2 });
    mass(ctx, [
      { x: 104, y: -54 }, { x: 66, y: -66 }, { x: 52, y: -54 }, { x: 88, y: -44 },
    ], ramp.metal, { base: 2, shadow: 1, light: 3, lineW: 2 });
    // Dropped hammer beside the body.
    stroke(ctx, [{ x: -40, y: -10 }, { x: 70, y: -16 }], OUT, 13);
    stroke(ctx, [{ x: -40, y: -10 }, { x: 70, y: -16 }], ramp.wood[2], 8.5);
    mass(ctx, [
      { x: 62, y: -30 }, { x: 104, y: -28 }, { x: 106, y: -4 }, { x: 64, y: -2 },
    ], ramp.metal, { base: 2, shadow: 1, light: 3, lineW: 2.4 });
    stroke(ctx, [{ x: 66, y: -16 }, { x: 102, y: -15 }], c.trim, 5);
    // One war boot sticking out.
    warBoot(ctx, { x: -140, y: 0 }, ramp.wood, ramp.metal);
  }
}

// ---------------- PUBLIC API ----------------

const FIG_W = 1100; // wide: trailing robe train + long staff / hammer never clip
const FIG_H = 680;
const ORIGIN = { x: 550, y: 590 };

function makeCanvas(w, h) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return cv;
}

// Render one fighter into the caller's world transform. The
// figure is painted at SS supersample into an offscreen
// canvas, then blitted down for clean edges. rig comes from
// render.js solveRig().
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
  // Soft contact + cast shadow.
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
  // Block ward shield in front of the figure.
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

// HUD portrait busts in the NEW V17 designs: bent hat wizard,
// winged helm dwarf.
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
  mass(ctx, [
    { x: 14, y: size }, { x: 30, y: size * 0.64 }, { x: size / 2, y: size * 0.58 },
    { x: size - 30, y: size * 0.64 }, { x: size - 14, y: size },
  ], f.id === 'wizard' ? ramp.clothMain : ramp.metal, { base: 2, shadow: 1, light: 3, lineW: 2.6 });
  if (f.id === 'wizard') {
    // Mantle collar.
    mass(ctx, [
      { x: size / 2 - 46, y: size * 0.62 }, { x: size / 2 - 30, y: size * 0.46 },
      { x: size / 2 + 30, y: size * 0.46 }, { x: size / 2 + 46, y: size * 0.62 },
      { x: size / 2, y: size * 0.7 },
    ], ramp.clothMain, { base: 2, shadow: 1, light: 3, lineW: 2.4 });
    // Two beard strands.
    for (const dx of [-12, 12]) {
      mass(ctx, [
        { x: size / 2 + dx - 13, y: size * 0.5 }, { x: size / 2 + dx + 13, y: size * 0.5 },
        { x: size / 2 + dx + 8, y: size * 0.8 }, { x: size / 2 + dx, y: size * 0.94 },
        { x: size / 2 + dx - 8, y: size * 0.8 },
      ], ramp.hair, { base: 3, shadow: 2, light: 4, lineW: 2.2 });
    }
    wizardHead(ctx, { x: size / 2, y: size * 0.44, r: 30 }, ramp.skin, ramp.hair, ramp.clothMain, c);
  } else {
    // Pauldron hints at the frame edges.
    mass(ctx, [
      { x: 4, y: size * 0.78 }, { x: 10, y: size * 0.6 }, { x: 42, y: size * 0.58 }, { x: 46, y: size * 0.78 },
    ], ramp.metal, { base: 3, shadow: 2, light: 4, lineW: 2.4 });
    mass(ctx, [
      { x: size - 46, y: size * 0.78 }, { x: size - 42, y: size * 0.58 }, { x: size - 10, y: size * 0.6 }, { x: size - 4, y: size * 0.78 },
    ], ramp.metal, { base: 3, shadow: 2, light: 4, lineW: 2.4 });
    // Two braids with rings.
    for (const dx of [-16, 16]) {
      mass(ctx, [
        { x: size / 2 + dx - 13, y: size * 0.52 }, { x: size / 2 + dx + 13, y: size * 0.52 },
        { x: size / 2 + dx + 10, y: size * 0.82 }, { x: size / 2 + dx, y: size * 0.96 },
        { x: size / 2 + dx - 10, y: size * 0.82 },
      ], ramp.hair, { base: 3, shadow: 2, light: 4, lineW: 2.2 });
      ring(ctx, size / 2 + dx, size * 0.72, 7, c.trim, 3.2);
    }
    dwarfHead(ctx, { x: size / 2, y: size * 0.46, r: 38 }, ramp.skin, ramp.hair, ramp.metal, c);
  }
  return cv;
}
