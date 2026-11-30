// Whole-figure fighter art (V9, from RESEARCH_FIGHTING_V9_WHOLE).
// Each fighter is drawn at full resolution as ONE unified figure:
// smooth bezier masses that overlap and merge (robe, armour, beard,
// sleeves), gradient cel shading that flows across the whole body,
// and a single continuous outline produced by the silhouette trick
// (figure rendered offscreen, dark silhouette blitted in 8
// directions behind it). No per-segment outlines, no joint discs,
// so nothing reads as an assembled doll. Local space: origin at
// the feet, x toward facing, y down (up is negative), matching
// solveRig() joint output in render.js.
import { STATE } from './fighters.js';

const RIM = '#ffb03a';
const OUT = '#0d0616';
const TAU = Math.PI * 2;

function lerp(a, b, t) { return a + (b - a) * t; }
function mixPt(a, b, t) { return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) }; }

// Smooth closed shape through points (quadratic through midpoints).
function blob(ctx, pts, fill) {
  if (pts.length < 3) return;
  ctx.beginPath();
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  let m = mid(pts[pts.length - 1], pts[0]);
  ctx.moveTo(m.x, m.y);
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const n = mid(p, pts[(i + 1) % pts.length]);
    ctx.quadraticCurveTo(p.x, p.y, n.x, n.y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

// Open smooth stroke through points.
function strokePath(ctx, pts, color, width, alpha = 1) {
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

// Tapered smooth tube from a to b (limb merged into the body:
// no outline, round ends, width w0 at a and w1 at b).
function tube(ctx, a, b, w0, w1, fill) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const pts = [
    { x: a.x + nx * w0, y: a.y + ny * w0 },
    { x: lerp(a.x, b.x, 0.5) + nx * (w0 + w1) / 2, y: lerp(a.y, b.y, 0.5) + ny * (w0 + w1) / 2 },
    { x: b.x + nx * w1, y: b.y + ny * w1 },
    { x: b.x - nx * w1, y: b.y - ny * w1 },
    { x: lerp(a.x, b.x, 0.5) - nx * (w0 + w1) / 2, y: lerp(a.y, b.y, 0.5) - ny * (w0 + w1) / 2 },
    { x: a.x - nx * w0, y: a.y - ny * w0 },
  ];
  blob(ctx, pts, fill);
}

// Linear gradient across a shape bounding box, light from the
// front-top (facing side) to shadow at the back-bottom.
function grad(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [t, c] of stops) g.addColorStop(t, c);
  return g;
}

function fist(ctx, p, ramp, scale = 1) {
  const r = 13 * scale;
  blob(ctx, [
    { x: p.x - r, y: p.y - r * 0.6 }, { x: p.x + r * 0.4, y: p.y - r },
    { x: p.x + r, y: p.y - r * 0.2 }, { x: p.x + r * 0.7, y: p.y + r * 0.7 },
    { x: p.x - r * 0.5, y: p.y + r * 0.8 }, { x: p.x - r, y: p.y + r * 0.2 },
  ], ramp[3]);
  blob(ctx, [
    { x: p.x - r * 0.6, y: p.y + r * 0.2 }, { x: p.x + r * 0.5, y: p.y + r * 0.3 },
    { x: p.x + r * 0.6, y: p.y + r * 0.7 }, { x: p.x - r * 0.4, y: p.y + r * 0.75 },
  ], ramp[2]);
  strokePath(ctx, [{ x: p.x - r * 0.5, y: p.y - r * 0.5 }, { x: p.x - r * 0.1, y: p.y - r * 0.75 }], ramp[5], 3);
  strokePath(ctx, [{ x: p.x + r * 0.1, y: p.y - r * 0.6 }, { x: p.x + r * 0.5, y: p.y - r * 0.8 }], ramp[4], 3);
}

function boot(ctx, p, ramp) {
  // Boot with toe toward facing (+x local).
  blob(ctx, [
    { x: p.x - 16, y: p.y - 20 }, { x: p.x + 8, y: p.y - 22 },
    { x: p.x + 26, y: p.y - 12 }, { x: p.x + 30, y: p.y - 3 },
    { x: p.x + 28, y: p.y }, { x: p.x - 16, y: p.y },
  ], ramp[2]);
  strokePath(ctx, [{ x: p.x - 14, y: p.y - 2 }, { x: p.x + 28, y: p.y - 2 }], ramp[1], 4);
  strokePath(ctx, [{ x: p.x + 4, y: p.y - 20 }, { x: p.x + 22, y: p.y - 11 }], ramp[4], 3);
}

// ---------------- WIZARD ----------------
function drawWizard(ctx, f, rig, flash) {
  const ramp = f.def.ramp;
  const c = f.def.colors;
  const { pelvis, chest, head, armF, armB, legF, legB } = rig;
  const t = f.animT;
  const sway = Math.sin(t * 0.07) * 4;
  const hemY = -6;
  const robeW = 62;
  const main = ramp.clothMain;
  const skin = ramp.skin;
  const hair = ramp.hair;

  // Back leg + boot peeking under the robe.
  tube(ctx, legB.hip, legB.knee, 17, 13, ramp.pants[1]);
  tube(ctx, legB.knee, legB.ank, 13, 9, ramp.pants[2]);
  boot(ctx, legB.ank, ramp.wood);

  // Back sleeve + arm (darker, behind the robe mass).
  tube(ctx, armB.sh, armB.el, 34, 38, main[1]);
  tube(ctx, armB.el, armB.wr, 11, 8, skin[2]);
  fist(ctx, armB.wr, skin, 0.9);

  // Robe: ONE flowing mass from shoulders to hem.
  const robeGrad = grad(ctx, chest.x + 50, chest.y, pelvis.x - 70, hemY, [
    [0, main[4]], [0.45, main[3]], [0.8, main[2]], [1, main[1]],
  ]);
  const robePts = [
    { x: chest.x - 34, y: chest.y - 6 },
    { x: chest.x + 30, y: chest.y - 10 },
    { x: chest.x + 44, y: chest.y + 30 },
    { x: pelvis.x + robeW - 6, y: pelvis.y + 40 },
    { x: pelvis.x + robeW + sway, y: hemY },
    { x: pelvis.x + 20 + sway, y: hemY + 6 },
    { x: pelvis.x - 30 + sway, y: hemY + 6 },
    { x: pelvis.x - robeW - 16 + sway, y: hemY },
    { x: pelvis.x - robeW - 26, y: pelvis.y + 30 },
    { x: chest.x - 46, y: chest.y + 26 },
  ];
  blob(ctx, robePts, robeGrad);
  // Robe shadow mass on the back side, clipped inside by drawing
  // a smaller offset shape in shadow tone.
  blob(ctx, [
    { x: chest.x - 34, y: chest.y - 6 }, { x: chest.x - 6, y: chest.y },
    { x: pelvis.x - 20, y: pelvis.y + 40 }, { x: pelvis.x - 34 + sway, y: hemY + 4 },
    { x: pelvis.x - robeW - 16 + sway, y: hemY }, { x: pelvis.x - robeW - 26, y: pelvis.y + 30 },
    { x: chest.x - 46, y: chest.y + 26 },
  ], main[2]);
  // Front opening panel (lighter) + gold trim lines.
  blob(ctx, [
    { x: chest.x + 2, y: chest.y + 6 }, { x: chest.x + 30, y: chest.y - 6 },
    { x: chest.x + 40, y: chest.y + 30 }, { x: pelvis.x + 34, y: pelvis.y + 44 },
    { x: pelvis.x + 30 + sway, y: hemY + 4 }, { x: pelvis.x + 6 + sway, y: hemY + 6 },
    { x: pelvis.x + 8, y: pelvis.y + 40 },
  ], main[3]);
  strokePath(ctx, [
    { x: chest.x + 30, y: chest.y - 8 }, { x: chest.x + 40, y: chest.y + 30 },
    { x: pelvis.x + 34, y: pelvis.y + 44 }, { x: pelvis.x + 30 + sway, y: hemY + 4 },
  ], c.trim, 5);
  strokePath(ctx, [
    { x: pelvis.x - robeW - 14 + sway, y: hemY + 2 }, { x: pelvis.x - 30 + sway, y: hemY + 6 },
    { x: pelvis.x + 20 + sway, y: hemY + 6 }, { x: pelvis.x + robeW - 2 + sway, y: hemY + 2 },
  ], c.trim, 5);
  // Fold lines flowing with the robe (shadow + lit edge pairs).
  for (const fx of [-44, -22, 0, 22]) {
    strokePath(ctx, [
      { x: pelvis.x + fx, y: pelvis.y + 6 },
      { x: pelvis.x + fx * 1.2 + sway * 0.5, y: (pelvis.y + hemY) / 2 },
      { x: pelvis.x + fx * 1.35 + sway, y: hemY + 8 },
    ], main[1], 3, 0.8);
    strokePath(ctx, [
      { x: pelvis.x + fx + 5, y: pelvis.y + 8 },
      { x: pelvis.x + fx * 1.2 + 5 + sway * 0.5, y: (pelvis.y + hemY) / 2 },
      { x: pelvis.x + fx * 1.35 + 5 + sway, y: hemY + 10 },
    ], main[4], 2, 0.55);
  }
  // Embroidered diamond pattern along the hem trim.
  ctx.fillStyle = c.trim;
  for (let hx = -52; hx <= 52; hx += 16) {
    const px = pelvis.x + hx + sway;
    ctx.beginPath();
    ctx.moveTo(px, hemY - 6);
    ctx.lineTo(px + 4, hemY - 1);
    ctx.lineTo(px, hemY + 4);
    ctx.lineTo(px - 4, hemY - 1);
    ctx.closePath();
    ctx.fill();
  }
  // Belt + gem clasp + buckle rivets.
  blob(ctx, [
    { x: pelvis.x - 40, y: pelvis.y - 6 }, { x: pelvis.x + 40, y: pelvis.y - 6 },
    { x: pelvis.x + 42, y: pelvis.y + 6 }, { x: pelvis.x - 42, y: pelvis.y + 6 },
  ], ramp.wood[2]);
  ctx.fillStyle = ramp.wood[4];
  for (const bx of [-32, -20, 20, 32]) {
    ctx.beginPath(); ctx.arc(pelvis.x + bx, pelvis.y, 2.4, 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = c.trim;
  ctx.lineWidth = 2;
  ctx.strokeRect(pelvis.x - 15, pelvis.y - 9, 30, 18);
  blob(ctx, [
    { x: pelvis.x, y: pelvis.y - 12 }, { x: pelvis.x + 12, y: pelvis.y },
    { x: pelvis.x, y: pelvis.y + 12 }, { x: pelvis.x - 12, y: pelvis.y },
  ], c.accent);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(pelvis.x - 2, pelvis.y - 6, 4, 4);

  // Front leg (visible when it leaves the robe: kick, walk).
  tube(ctx, legF.hip, legF.knee, 18, 13, ramp.pants[2]);
  tube(ctx, legF.knee, legF.ank, 13, 9, ramp.pants[3]);
  boot(ctx, legF.ank, ramp.wood);
  // Re-cover the hip area with robe front so the leg grows out
  // of the robe opening, not beside it.
  blob(ctx, [
    { x: pelvis.x - 10, y: pelvis.y - 4 }, { x: pelvis.x + 44, y: pelvis.y },
    { x: pelvis.x + 40, y: pelvis.y + 44 }, { x: pelvis.x + 4, y: pelvis.y + 40 },
  ], main[3]);

  // Beard: one mass from the cheeks flowing over the chest.
  const beardGrad = grad(ctx, head.x, head.y, chest.x, chest.y + 90, [
    [0, hair[4]], [0.6, hair[3]], [1, hair[2]],
  ]);
  blob(ctx, [
    { x: head.x - 26, y: head.y + 6 }, { x: head.x + 26, y: head.y + 4 },
    { x: chest.x + 20, y: chest.y + 40 }, { x: chest.x + 4, y: chest.y + 96 },
    { x: chest.x - 14, y: chest.y + 44 },
  ], beardGrad);
  for (const bx of [-12, 0, 12]) {
    strokePath(ctx, [
      { x: head.x + bx, y: head.y + 16 },
      { x: chest.x + bx * 0.8, y: chest.y + 50 },
      { x: chest.x + bx * 0.4, y: chest.y + 88 },
    ], hair[2], 2.5, 0.7);
  }

  // Head + hat as one assembly.
  drawWizardHead(ctx, f, head, skin, hair, main, c);

  // Warm rim light along the robe back edge (sun behind arena).
  strokePath(ctx, [
    { x: chest.x - 46, y: chest.y + 26 }, { x: pelvis.x - robeW - 26, y: pelvis.y + 30 },
    { x: pelvis.x - robeW - 16 + sway, y: hemY + 4 },
  ], RIM, 3.5, 0.9);
  // Front sleeve (wide bell) + forearm + hand + staff.
  tube(ctx, armF.sh, armF.el, 30, 36, main[3]);
  blob(ctx, [
    { x: armF.el.x - 30, y: armF.el.y - 14 }, { x: armF.el.x + 30, y: armF.el.y - 10 },
    { x: armF.el.x + 26, y: armF.el.y + 22 }, { x: armF.el.x - 26, y: armF.el.y + 24 },
  ], main[2]);
  strokePath(ctx, [{ x: armF.el.x - 26, y: armF.el.y + 22 }, { x: armF.el.x + 26, y: armF.el.y + 20 }], c.trim, 4);
  tube(ctx, armF.el, armF.wr, 11, 8, skin[3]);
  drawStaff(ctx, f, armF.wr, armF.a2, flash);
  fist(ctx, armF.wr, skin, 1);
}

function drawWizardHead(ctx, f, head, skin, hair, main, c) {
  const { x, y } = head;
  const r = 34;
  const hurt = f.state === STATE.HITSTUN;
  // Face: rounded skull with jaw, cheek light, ear.
  blob(ctx, [
    { x: x - r, y: y - r * 0.4 }, { x: x - r * 0.5, y: y - r },
    { x: x + r * 0.5, y: y - r }, { x: x + r, y: y - r * 0.3 },
    { x: x + r * 0.8, y: y + r * 0.5 }, { x: x + r * 0.3, y: y + r * 0.95 },
    { x: x - r * 0.4, y: y + r * 0.9 }, { x: x - r * 0.9, y: y + r * 0.4 },
  ], grad(ctx, x + r, y - r, x - r, y + r, [[0, skin[4]], [0.55, skin[3]], [1, skin[2]]]));
  // Eye (glowing arcane), brow, nose.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(x + r * 0.42, y - 2, 7, 5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = c.accent;
  ctx.beginPath(); ctx.ellipse(x + r * 0.52, y - 2, 3.4, 4, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + r * 0.42, y - 5, 3, 3);
  strokePath(ctx, [{ x: x + r * 0.15, y: y - 12 + (hurt ? 4 : 0) }, { x: x + r * 0.7, y: y - 14 + (hurt ? 2 : 0) }], '#2a1a10', 4);
  strokePath(ctx, [{ x: x + r * 0.82, y: y + 2 }, { x: x + r * 0.72, y: y + 12 }], skin[1], 3);
  // Ear + cheek shading + mouth line under the moustache.
  blob(ctx, [
    { x: x - r * 0.55, y: y + 2 }, { x: x - r * 0.3, y: y },
    { x: x - r * 0.32, y: y + 10 }, { x: x - r * 0.55, y: y + 10 },
  ], skin[2]);
  blob(ctx, [
    { x: x + r * 0.45, y: y + 10 }, { x: x + r * 0.75, y: y + 12 },
    { x: x + r * 0.6, y: y + 20 }, { x: x + r * 0.4, y: y + 17 },
  ], skin[2]);
  strokePath(ctx, [{ x: x + r * 0.35, y: y + r * 0.66 }, { x: x + r * 0.68, y: y + r * 0.64 }], skin[1], 3);
  // Moustache over the mouth.
  blob(ctx, [
    { x: x + r * 0.1, y: y + r * 0.42 }, { x: x + r * 0.85, y: y + r * 0.4 },
    { x: x + r * 0.8, y: y + r * 0.62 }, { x: x + r * 0.2, y: y + r * 0.6 },
  ], hair[3]);
  // Side hair.
  blob(ctx, [
    { x: x - r - 2, y: y - 6 }, { x: x - r + 8, y: y - 4 },
    { x: x - r + 6, y: y + r * 0.8 }, { x: x - r - 4, y: y + r * 0.7 },
  ], hair[3]);
  // Hat: wide brim + tall bent cone, one shape family.
  blob(ctx, [
    { x: x - r - 26, y: y - r * 0.35 }, { x: x - r - 6, y: y - r * 0.62 },
    { x: x + r + 8, y: y - r * 0.62 }, { x: x + r + 28, y: y - r * 0.3 },
    { x: x + r + 6, y: y - r * 0.16 }, { x: x - r - 4, y: y - r * 0.16 },
  ], main[2]);
  const coneGrad = grad(ctx, x + 20, y - r, x - 20, y - r * 2.6, [[0, main[4]], [0.6, main[3]], [1, main[2]]]);
  blob(ctx, [
    { x: x - r + 2, y: y - r * 0.5 }, { x: x - 10, y: y - r * 1.9 },
    { x: x - 22, y: y - r * 2.5 }, { x: x + 6, y: y - r * 2.35 },
    { x: x + 16, y: y - r * 1.7 }, { x: x + r - 2, y: y - r * 0.5 },
  ], coneGrad);
  blob(ctx, [
    { x: x - r + 2, y: y - r * 0.62 }, { x: x + r - 2, y: y - r * 0.62 },
    { x: x + r - 4, y: y - r * 0.42 }, { x: x - r + 4, y: y - r * 0.42 },
  ], c.trim);
  ctx.fillStyle = '#fff3c4';
  ctx.fillRect(x + 14, y - r * 0.58, 5, 5);
  strokePath(ctx, [{ x: x - 12, y: y - r * 1.8 }, { x: x - 18, y: y - r * 2.3 }], main[5], 3);
}

function drawStaff(ctx, f, handPos, foreAngle, flash) {
  const c = f.def.colors;
  const ramp = f.def.ramp;
  const move = f.state === STATE.ATTACK ? f.attack : null;
  const active = move && f.stateT >= move.startup && f.stateT < move.startup + move.active;
  let angle = foreAngle - Math.PI / 2 + 0.15;
  if (f.state === STATE.WIN) angle = -1.5;
  else if (!active) angle = -1.25;
  // V10: keep the staff raised while casting so the orb never
  // spears horizontally into the opponent.
  else angle = Math.max(-1.1, Math.min(-0.45, angle));
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const at = (t, off = 0) => ({ x: handPos.x + dx * t - dy * off, y: handPos.y + dy * t + dx * off });
  if (active) {
    // Smooth slash crescent + rune ring.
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
  // V10: shorter forward reach while casting so the orb stays
  // clear of the opponent's body.
  const topLen = active ? 78 : 104;
  const orbLen = active ? 90 : 116;
  const butt = at(-68, 0);
  const top = at(topLen, 0);
  strokePath(ctx, [butt, at(30, 0), top], ramp.wood[2], 9);
  strokePath(ctx, [{ x: butt.x, y: butt.y - 2 }, { x: top.x, y: top.y - 2 }], ramp.wood[4], 2.5);
  const wrap = at(-8, 0);
  ctx.fillStyle = c.trim;
  ctx.fillRect(wrap.x - 5, wrap.y - 5, 10, 10);
  const orb = at(orbLen, 0);
  for (const sgn of [-1, 1]) {
    const claw = at(topLen, sgn * 12);
    strokePath(ctx, [claw, orb], c.trim, 4);
  }
  const og = ctx.createRadialGradient(orb.x - 5, orb.y - 6, 2, orb.x, orb.y, 19);
  og.addColorStop(0, '#ffffff');
  og.addColorStop(0.35, '#aef4ff');
  og.addColorStop(0.75, c.accent);
  og.addColorStop(1, '#1c7d94');
  ctx.fillStyle = og;
  ctx.beginPath(); ctx.arc(orb.x, orb.y, 18, 0, TAU); ctx.fill();
  if (active) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(orb.x - 1, orb.y - 18, 3, 6);
    ctx.fillRect(orb.x - 18, orb.y - 1, 6, 3);
    ctx.fillRect(orb.x + 12, orb.y - 1, 6, 3);
  }
  void flash;
}

// ---------------- DWARF ----------------
function drawDwarf(ctx, f, rig, flash) {
  const ramp = f.def.ramp;
  const c = f.def.colors;
  const { pelvis, chest, head, armF, armB, legF, legB } = rig;
  const metal = ramp.metal;
  const skin = ramp.skin;
  const hair = ramp.hair;
  const t = f.animT;
  const sway = Math.sin(t * 0.07) * 3;

  // Back leg + boot.
  tube(ctx, legB.hip, legB.knee, 22, 16, ramp.pants[1]);
  tube(ctx, legB.knee, legB.ank, 16, 11, ramp.pants[2]);
  boot(ctx, legB.ank, ramp.wood);

  // Back arm (skin upper, gauntlet forearm).
  tube(ctx, armB.sh, armB.el, 20, 15, skin[2]);
  tube(ctx, armB.el, armB.wr, 15, 11, metal[1]);
  fist(ctx, armB.wr, skin, 1.1);

  // Red cloth under the armour at the waist (colour contrast).
  blob(ctx, [
    { x: pelvis.x - 58, y: pelvis.y - 16 }, { x: pelvis.x + 56, y: pelvis.y - 16 },
    { x: pelvis.x + 54, y: pelvis.y + 16 }, { x: pelvis.x - 56, y: pelvis.y + 16 },
  ], ramp.clothMain[2]);
  // Armour mass: ONE big rounded torso shape.
  const torsoGrad = grad(ctx, chest.x + 60, chest.y - 20, pelvis.x - 70, pelvis.y + 30, [
    [0, metal[4]], [0.3, metal[3]], [0.62, metal[2]], [0.88, metal[1]], [1, metal[0]],
  ]);
  blob(ctx, [
    { x: chest.x - 62, y: chest.y - 14 }, { x: chest.x + 58, y: chest.y - 16 },
    { x: chest.x + 68, y: chest.y + 34 }, { x: pelvis.x + 52, y: pelvis.y + 8 },
    { x: pelvis.x - 54, y: pelvis.y + 8 }, { x: chest.x - 68, y: chest.y + 30 },
  ], torsoGrad);
  // Chest plate: curved inset with specular sweep + clan rune.
  blob(ctx, [
    { x: chest.x - 44, y: chest.y - 6 }, { x: chest.x + 42, y: chest.y - 8 },
    { x: chest.x + 46, y: chest.y + 30 }, { x: chest.x, y: chest.y + 44 },
    { x: chest.x - 46, y: chest.y + 28 },
  ], metal[2]);
  strokePath(ctx, [{ x: chest.x - 30, y: chest.y + 2 }, { x: chest.x - 6, y: chest.y + 10 }], metal[4], 5);
  strokePath(ctx, [{ x: chest.x + 8, y: chest.y }, { x: chest.x + 30, y: chest.y + 8 }], metal[5], 4);
  strokePath(ctx, [{ x: chest.x - 10, y: chest.y + 22 }, { x: chest.x + 10, y: chest.y + 22 }], c.accent, 4);
  strokePath(ctx, [{ x: chest.x, y: chest.y + 16 }, { x: chest.x, y: chest.y + 30 }], c.accent, 4);
  // Rivets along the chest plate edge + centre seam.
  ctx.fillStyle = metal[0];
  for (const [rx, ry] of [[-40, 2], [-20, -4], [0, -6], [20, -4], [40, 2], [-34, 26], [34, 24]]) {
    ctx.beginPath(); ctx.arc(chest.x + rx, chest.y + ry, 2.4, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = metal[5];
  for (const [rx, ry] of [[-40, 1], [0, -7], [40, 1]]) {
    ctx.beginPath(); ctx.arc(chest.x + rx, chest.y + ry, 1, 0, TAU); ctx.fill();
  }
  strokePath(ctx, [{ x: chest.x - 2, y: chest.y - 4 }, { x: chest.x - 2, y: chest.y + 40 }], metal[1], 2.5, 0.8);
  // Lower plate curves (not straight bands): two curved seams.
  strokePath(ctx, [
    { x: chest.x - 58, y: chest.y + 48 }, { x: chest.x, y: chest.y + 58 }, { x: chest.x + 56, y: chest.y + 46 },
  ], metal[0], 3, 0.8);
  strokePath(ctx, [
    { x: pelvis.x - 52, y: pelvis.y - 8 }, { x: pelvis.x, y: pelvis.y }, { x: pelvis.x + 50, y: pelvis.y - 10 },
  ], c.trim, 3, 0.9);
  // Tassets: overlapping skirt plates.
  for (const sgn of [-1, 0, 1]) {
    const tx = pelvis.x + sgn * 34;
    blob(ctx, [
      { x: tx - 20, y: pelvis.y + 4 }, { x: tx + 20, y: pelvis.y + 4 },
      { x: tx + 15 + sway, y: pelvis.y + 38 }, { x: tx - 15 + sway, y: pelvis.y + 38 },
    ], metal[2]);
    strokePath(ctx, [{ x: tx - 13 + sway, y: pelvis.y + 33 }, { x: tx + 13 + sway, y: pelvis.y + 33 }], c.trim, 3);
  }
  // Belt.
  blob(ctx, [
    { x: pelvis.x - 54, y: pelvis.y - 4 }, { x: pelvis.x + 52, y: pelvis.y - 4 },
    { x: pelvis.x + 52, y: pelvis.y + 8 }, { x: pelvis.x - 54, y: pelvis.y + 8 },
  ], ramp.wood[2]);
  blob(ctx, [
    { x: pelvis.x, y: pelvis.y - 8 }, { x: pelvis.x + 11, y: pelvis.y + 2 },
    { x: pelvis.x, y: pelvis.y + 12 }, { x: pelvis.x - 11, y: pelvis.y + 2 },
  ], c.accent);

  // Pauldrons: big smooth domes merged into the shoulders.
  for (const shP of [armB.sh, armF.sh]) {
    blob(ctx, [
      { x: shP.x - 34, y: shP.y + 16 }, { x: shP.x - 28, y: shP.y - 18 },
      { x: shP.x, y: shP.y - 30 }, { x: shP.x + 28, y: shP.y - 18 },
      { x: shP.x + 34, y: shP.y + 16 }, { x: shP.x, y: shP.y + 24 },
    ], grad(ctx, shP.x + 20, shP.y - 30, shP.x - 20, shP.y + 24, [[0, metal[3]], [0.6, metal[2]], [1, metal[1]]]));
    strokePath(ctx, [{ x: shP.x - 16, y: shP.y - 16 }, { x: shP.x + 4, y: shP.y - 22 }], metal[5], 4);
    strokePath(ctx, [{ x: shP.x - 30, y: shP.y + 12 }, { x: shP.x, y: shP.y + 20 }, { x: shP.x + 30, y: shP.y + 12 }], c.trim, 3);
    // Engraved arcs + rim rivets on the dome.
    strokePath(ctx, [{ x: shP.x - 22, y: shP.y - 8 }, { x: shP.x, y: shP.y - 14 }, { x: shP.x + 22, y: shP.y - 8 }], metal[1], 2, 0.8);
    ctx.fillStyle = metal[0];
    for (const rx of [-26, -13, 0, 13, 26]) {
      ctx.beginPath(); ctx.arc(shP.x + rx, shP.y + 14 + Math.abs(rx) * -0.15, 2, 0, TAU); ctx.fill();
    }
  }
  // Red clan rune on the front pauldron.
  strokePath(ctx, [
    { x: armF.sh.x - 10, y: armF.sh.y - 2 }, { x: armF.sh.x + 8, y: armF.sh.y - 8 },
    { x: armF.sh.x + 12, y: armF.sh.y + 4 }, { x: armF.sh.x - 2, y: armF.sh.y + 8 },
  ], c.accent, 4);

  // Beard: one braided mass over the chest.
  const beardGrad = grad(ctx, head.x, head.y, chest.x, pelvis.y, [[0, hair[4]], [0.55, hair[3]], [1, hair[2]]]);
  blob(ctx, [
    { x: head.x - 30, y: head.y + 14 }, { x: head.x + 30, y: head.y + 12 },
    { x: chest.x + 24, y: chest.y + 52 }, { x: chest.x + 6, y: pelvis.y + 2 },
    { x: chest.x - 18, y: chest.y + 54 },
  ], beardGrad);
  for (let i = 0; i < 4; i++) {
    const by = lerp(head.y + 30, pelvis.y - 16, i / 3);
    strokePath(ctx, [{ x: chest.x - 16, y: by }, { x: chest.x + 14, y: by + 7 }], hair[1], 3, 0.8);
    strokePath(ctx, [{ x: chest.x - 16, y: by + 7 }, { x: chest.x + 14, y: by }], hair[4], 2.5, 0.8);
  }
  // Beard strand texture + gold braid rings.
  for (const bx of [-14, -5, 4, 13]) {
    strokePath(ctx, [
      { x: head.x + bx, y: head.y + 26 },
      { x: chest.x + bx * 0.8, y: chest.y + 56 },
      { x: chest.x + bx * 0.4, y: pelvis.y - 8 },
    ], hair[1], 2, 0.6);
  }
  ctx.strokeStyle = c.trim;
  ctx.lineWidth = 2.5;
  for (const ry of [0.35, 0.62]) {
    const yy = lerp(head.y + 30, pelvis.y - 10, ry);
    ctx.beginPath(); ctx.arc(chest.x - 1, yy, 5, 0, TAU); ctx.stroke();
  }
  blob(ctx, [
    { x: chest.x - 8, y: pelvis.y - 14 }, { x: chest.x + 10, y: pelvis.y - 14 },
    { x: chest.x + 8, y: pelvis.y - 2 }, { x: chest.x - 6, y: pelvis.y - 2 },
  ], metal[3]);

  // Warm rim light on the back pauldron edge.
  strokePath(ctx, [
    { x: armB.sh.x - 30, y: armB.sh.y - 6 }, { x: armB.sh.x - 34, y: armB.sh.y + 14 },
  ], RIM, 3.5, 0.9);
  // Front leg.
  tube(ctx, legF.hip, legF.knee, 24, 17, ramp.pants[2]);
  tube(ctx, legF.knee, legF.ank, 17, 12, ramp.pants[3]);
  boot(ctx, legF.ank, ramp.wood);

  // Head + helmet.
  drawDwarfHead(ctx, f, head, skin, hair, metal, c);

  // Front arm + hammer.
  tube(ctx, armF.sh, armF.el, 22, 16, skin[3]);
  tube(ctx, armF.el, armF.wr, 16, 12, metal[2]);
  strokePath(ctx, [{ x: armF.el.x + 4, y: armF.el.y - 8 }, { x: armF.wr.x - 4, y: armF.wr.y - 6 }], metal[4], 3);
  drawHammer(ctx, f, armF.wr, armF.a2, flash);
  fist(ctx, armF.wr, skin, 1.15);
}

function drawDwarfHead(ctx, f, head, skin, hair, metal, c) {
  const { x, y } = head;
  const r = 44;
  const hurt = f.state === STATE.HITSTUN;
  // Face.
  blob(ctx, [
    { x: x - r, y: y - r * 0.3 }, { x: x - r * 0.5, y: y - r * 0.9 },
    { x: x + r * 0.5, y: y - r * 0.9 }, { x: x + r, y: y - r * 0.2 },
    { x: x + r * 0.8, y: y + r * 0.5 }, { x: x + r * 0.3, y: y + r * 0.9 },
    { x: x - r * 0.4, y: y + r * 0.85 }, { x: x - r * 0.9, y: y + r * 0.4 },
  ], grad(ctx, x + r, y - r, x - r, y + r, [[0, skin[4]], [0.55, skin[3]], [1, skin[2]]]));
  // Big nose, eye, brow.
  blob(ctx, [
    { x: x + r * 0.55, y: y + 2 }, { x: x + r * 0.85, y: y + 6 },
    { x: x + r * 0.8, y: y + 16 }, { x: x + r * 0.5, y: y + 14 },
  ], skin[4]);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(x + r * 0.4, y - 4, 7, 5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#160f20';
  ctx.beginPath(); ctx.ellipse(x + r * 0.5, y - 4, 3.4, 4, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + r * 0.4, y - 7, 3, 3);
  strokePath(ctx, [{ x: x + r * 0.12, y: y - 14 + (hurt ? 4 : 0) }, { x: x + r * 0.68, y: y - 16 + (hurt ? 2 : 0) }], '#2a1408', 5);
  // Ear + cheek shading + mouth line under the moustache.
  blob(ctx, [
    { x: x - r * 0.58, y: y + 2 }, { x: x - r * 0.32, y: y },
    { x: x - r * 0.34, y: y + 12 }, { x: x - r * 0.58, y: y + 12 },
  ], skin[2]);
  blob(ctx, [
    { x: x + r * 0.4, y: y + 14 }, { x: x + r * 0.72, y: y + 16 },
    { x: x + r * 0.58, y: y + 24 }, { x: x + r * 0.36, y: y + 21 },
  ], skin[2]);
  strokePath(ctx, [{ x: x + r * 0.32, y: y + r * 0.68 }, { x: x + r * 0.66, y: y + r * 0.66 }], skin[1], 3);
  // Moustache.
  blob(ctx, [
    { x: x + r * 0.05, y: y + r * 0.4 }, { x: x + r * 0.9, y: y + r * 0.38 },
    { x: x + r * 0.85, y: y + r * 0.6 }, { x: x + r * 0.15, y: y + r * 0.58 },
  ], hair[3]);
  strokePath(ctx, [{ x: x + r * 0.15, y: y + r * 0.48 }, { x: x + r * 0.8, y: y + r * 0.48 }], hair[1], 2.5);
  // Beard sides framing the jaw.
  blob(ctx, [
    { x: x - r - 2, y: y + 8 }, { x: x - r + 14, y: y + 10 },
    { x: x - r + 10, y: y + r * 0.95 }, { x: x - r - 4, y: y + r * 0.9 },
  ], hair[2]);
  blob(ctx, [
    { x: x + r - 12, y: y + 10 }, { x: x + r + 2, y: y + 8 },
    { x: x + r + 4, y: y + r * 0.9 }, { x: x + r - 10, y: y + r * 0.95 },
  ], hair[2]);
  // Helmet dome + ridge + specular.
  blob(ctx, [
    { x: x - r - 6, y: y - 8 }, { x: x - r * 0.6, y: y - r - 8 },
    { x: x, y: y - r - 16 }, { x: x + r * 0.6, y: y - r - 8 },
    { x: x + r + 6, y: y - 8 }, { x: x + r * 0.5, y: y - 2 }, { x: x - r * 0.5, y: y - 2 },
  ], grad(ctx, x + r, y - r - 16, x - r, y, [[0, metal[4]], [0.5, metal[3]], [1, metal[1]]]));
  strokePath(ctx, [{ x: x - r * 0.5, y: y - r - 6 }, { x: x + r * 0.3, y: y - r - 12 }], metal[5], 4);
  // Trim band + brow gem.
  blob(ctx, [
    { x: x - r - 7, y: y - 10 }, { x: x + r + 7, y: y - 10 },
    { x: x + r + 6, y: y - 2 }, { x: x - r - 6, y: y - 2 },
  ], c.trim);
  blob(ctx, [
    { x: x + 4, y: y - 16 }, { x: x + 14, y: y - 6 }, { x: x + 4, y: y + 4 }, { x: x - 6, y: y - 6 },
  ], c.accent);
  ctx.fillStyle = '#ffb08a';
  ctx.fillRect(x + 2, y - 10, 4, 4);
  // Red crest plume.
  blob(ctx, [
    { x: x - 7, y: y - r - 34 }, { x: x + 7, y: y - r - 34 },
    { x: x + 6, y: y - r - 8 }, { x: x - 6, y: y - r - 8 },
  ], c.accent);
  strokePath(ctx, [{ x: x - 2, y: y - r - 32 }, { x: x - 2, y: y - r - 10 }], '#ff7a52', 3);
  strokePath(ctx, [{ x: x, y: y - r - 30 }, { x: x, y: y - r - 10 }], c.trim, 2.5);
  // Cheek guards.
  for (const sgn of [-1, 1]) {
    const gx = x + sgn * (r - 2);
    blob(ctx, [
      { x: gx - 9, y: y - 4 }, { x: gx + 9, y: y - 4 },
      { x: gx + 7, y: y + 30 }, { x: gx - 7, y: y + 30 },
    ], metal[2]);
    ctx.fillStyle = metal[5];
    ctx.fillRect(gx - 1, y + 8, 3, 3);
    ctx.fillStyle = metal[0];
    ctx.fillRect(gx - 1, y + 20, 3, 3);
  }
}

function drawHammer(ctx, f, handPos, foreAngle, flash) {
  const c = f.def.colors;
  const ramp = f.def.ramp;
  const move = f.state === STATE.ATTACK ? f.attack : null;
  const active = move && f.stateT >= move.startup && f.stateT < move.startup + move.active;
  let angle = foreAngle - Math.PI / 2 + 0.1;
  if (f.state === STATE.WIN) angle = -1.35;
  else if (!active) angle = -0.5;
  else angle = Math.max(-0.6, Math.min(0.85, angle));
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
    band(72, 96, '#8c2f22');
    band(80, 92, '#ffb03a');
    band(84, 87, '#ffffff');
    ctx.restore();
  }
  const butt = at(-32, 0);
  const headBase = at(80, 0);
  strokePath(ctx, [butt, at(30, 0), headBase], ramp.wood[2], 13);
  strokePath(ctx, [{ x: butt.x, y: butt.y - 3 }, { x: headBase.x, y: headBase.y - 3 }], ramp.wood[4], 3);
  const grip = at(4, 0);
  ctx.fillStyle = ramp.wood[0];
  ctx.fillRect(grip.x - 6, grip.y - 6, 12, 12);
  // Huge steel block head with gold bands + clan rune.
  const headPts = [at(72, -26), at(120, -26), at(130, -14), at(130, 14), at(120, 26), at(72, 26), at(64, 14), at(64, -14)];
  blob(ctx, headPts, grad(ctx, headBase.x, headBase.y - 26, headBase.x, headBase.y + 26, [[0, ramp.metal[3]], [0.55, ramp.metal[2]], [1, ramp.metal[1]]]));
  const hi = [at(76, -26), at(116, -26), at(122, -16), at(80, -16)];
  blob(ctx, hi, ramp.metal[3]);
  const band0 = at(84, -22); const band1 = at(84, 22);
  strokePath(ctx, [band0, band1], c.trim, 4);
  const band2 = at(112, -22); const band3 = at(112, 22);
  strokePath(ctx, [band2, band3], ramp.metal[1], 4);
  const face = at(98, 0);
  strokePath(ctx, [{ x: face.x - 8, y: face.y }, { x: face.x + 8, y: face.y }], c.accent, 4);
  strokePath(ctx, [{ x: face.x, y: face.y - 8 }, { x: face.x, y: face.y + 8 }], c.accent, 4);
  const glint = at(120, -10);
  ctx.fillStyle = ramp.metal[5];
  ctx.fillRect(glint.x - 2, glint.y - 2, 4, 4);
  if (active) {
    const tip = at(124, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(tip.x - 2, tip.y - 2, 4, 4);
  }
  void flash;
}

// ---------------- DOWN BODY (KO / knockdown) ----------------
function drawDownFigure(ctx, f) {
  const ramp = f.def.ramp;
  const c = f.def.colors;
  const skin = ramp.skin;
  // One lying mass: body shape along the ground, head at the
  // facing end, limbs sprawled but merged into the mass.
  const bodyGrad = f.id === 'wizard'
    ? grad(ctx, 60, -60, -80, 0, [[0, ramp.clothMain[3]], [1, ramp.clothMain[1]]])
    : grad(ctx, 60, -60, -80, 0, [[0, ramp.metal[2]], [1, ramp.metal[1]]]);
  blob(ctx, [
    { x: -110, y: -6 }, { x: -98, y: -38 }, { x: -40, y: -54 },
    { x: 30, y: -56 }, { x: 68, y: -38 }, { x: 72, y: -8 },
    { x: 20, y: 0 }, { x: -60, y: 0 },
  ], bodyGrad);
  // Sprawled legs merged at the back end.
  tube(ctx, { x: -70, y: -18 }, { x: -118, y: -12 }, 16, 11, ramp.pants[2]);
  tube(ctx, { x: -66, y: -26 }, { x: -104, y: -30 }, 17, 12, ramp.pants[1]);
  boot(ctx, { x: -122, y: 0 }, ramp.wood);
  // Arm flung forward.
  tube(ctx, { x: 40, y: -34 }, { x: 78, y: -20 }, 13, 9, skin[2]);
  fist(ctx, { x: 84, y: -16 }, skin, 0.95);
  if (f.id === 'wizard') {
    // Robe folds + beard spilling from the head end.
    for (const fx of [-60, -30, 0]) {
      strokePath(ctx, [{ x: fx, y: -38 }, { x: fx + 6, y: -8 }], ramp.clothMain[1], 3, 0.8);
    }
    blob(ctx, [
      { x: 52, y: -34 }, { x: 88, y: -30 }, { x: 92, y: -8 }, { x: 58, y: -6 },
    ], ramp.hair[3]);
    // Head on its side with hat fallen back.
    blob(ctx, [
      { x: 62, y: -44 }, { x: 92, y: -40 }, { x: 96, y: -16 }, { x: 70, y: -10 }, { x: 60, y: -26 },
    ], skin[3]);
    strokePath(ctx, [{ x: 78, y: -30 }, { x: 88, y: -20 }], '#160f20', 3);
    strokePath(ctx, [{ x: 88, y: -30 }, { x: 78, y: -20 }], '#160f20', 3);
    blob(ctx, [
      { x: 52, y: -46 }, { x: 84, y: -52 }, { x: 96, y: -44 }, { x: 64, y: -38 },
    ], ramp.clothMain[2]);
    // Dropped staff beside the body.
    strokePath(ctx, [{ x: 20, y: -4 }, { x: 110, y: -10 }], ramp.wood[2], 6);
    const og = ctx.createRadialGradient(114, -11, 2, 116, -10, 12);
    og.addColorStop(0, '#ffffff');
    og.addColorStop(0.5, '#aef4ff');
    og.addColorStop(1, '#1c7d94');
    ctx.fillStyle = og;
    ctx.beginPath(); ctx.arc(116, -10, 11, 0, TAU); ctx.fill();
  } else {
    // Armour plate curve + beard mass.
    strokePath(ctx, [{ x: -30, y: -40 }, { x: 20, y: -34 }], ramp.metal[3], 4);
    strokePath(ctx, [{ x: -20, y: -30 }, { x: 30, y: -26 }], c.trim, 3);
    blob(ctx, [
      { x: 48, y: -36 }, { x: 86, y: -32 }, { x: 90, y: -10 }, { x: 54, y: -8 },
    ], ramp.hair[2]);
    blob(ctx, [
      { x: 60, y: -46 }, { x: 92, y: -42 }, { x: 98, y: -18 }, { x: 72, y: -12 }, { x: 58, y: -28 },
    ], skin[3]);
    strokePath(ctx, [{ x: 78, y: -32 }, { x: 88, y: -22 }], '#160f20', 3);
    strokePath(ctx, [{ x: 88, y: -32 }, { x: 78, y: -22 }], '#160f20', 3);
    blob(ctx, [
      { x: 56, y: -48 }, { x: 88, y: -52 }, { x: 98, y: -42 }, { x: 66, y: -38 },
    ], ramp.metal[2]);
    blob(ctx, [
      { x: 70, y: -58 }, { x: 80, y: -58 }, { x: 79, y: -48 }, { x: 71, y: -48 },
    ], c.accent);
    // Dropped hammer beside the body.
    strokePath(ctx, [{ x: 30, y: -6 }, { x: 96, y: -12 }], ramp.wood[2], 8);
    blob(ctx, [
      { x: 88, y: -26 }, { x: 118, y: -24 }, { x: 120, y: -6 }, { x: 90, y: -4 },
    ], ramp.metal[2]);
  }
}

// ---------------- PUBLIC API ----------------

const FIG_W = 640;
const FIG_H = 640;
const ORIGIN = { x: 320, y: 560 };

function makeCanvas(w, h) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return cv;
}

// Render one fighter (whole figure + unified outline) into the
// caller's world transform. rig comes from render.js solveRig.
export function drawWholeFighter(ctx, f, rig, opts = {}) {
  const fig = opts.figCanvas;
  const sil = opts.silCanvas;
  const fx = fig.getContext('2d');
  const sx = sil.getContext('2d');
  fx.setTransform(1, 0, 0, 1, 0, 0);
  fx.clearRect(0, 0, FIG_W, FIG_H);
  fx.translate(ORIGIN.x, ORIGIN.y);
  if (f.squash > 0) fx.scale(1, 0.96);

  const down = f.state === STATE.KO || f.state === STATE.KNOCKDOWN;
  if (down) drawDownFigure(fx, f);
  else if (f.id === 'wizard') drawWizard(fx, f, rig, f.flash > 0);
  else drawDwarf(fx, f, rig, f.flash > 0);

  // Rim light on the back-top silhouette edge: warm strokes
  // along the head/back outline area (drawn on the figure,
  // clipped by the silhouette pass below is not needed since
  // strokes sit just inside the masses).
  // (Rim is baked into head/robe highlights above.)

  // Silhouette for the unified outline.
  sx.setTransform(1, 0, 0, 1, 0, 0);
  sx.clearRect(0, 0, FIG_W, FIG_H);
  sx.globalCompositeOperation = 'source-over';
  sx.drawImage(fig, 0, 0);
  sx.globalCompositeOperation = 'source-in';
  sx.fillStyle = OUT;
  sx.fillRect(0, 0, FIG_W, FIG_H);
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
  // Unified outline: silhouette in 8 directions.
  const o = 2.2;
  for (const [ox, oy] of [[o, 0], [-o, 0], [0, o], [0, -o], [o * 0.7, o * 0.7], [-o * 0.7, o * 0.7], [o * 0.7, -o * 0.7], [-o * 0.7, -o * 0.7]]) {
    ctx.drawImage(sil, -ORIGIN.x + ox, -ORIGIN.y + oy);
  }
  ctx.drawImage(fig, -ORIGIN.x, -ORIGIN.y);
  // Hit flash: white silhouette wash over the figure.
  if (f.flash > 0) {
    sx.clearRect(0, 0, FIG_W, FIG_H);
    sx.drawImage(fig, 0, 0);
    sx.globalCompositeOperation = 'source-in';
    sx.fillStyle = '#ffffff';
    sx.fillRect(0, 0, FIG_W, FIG_H);
    sx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.drawImage(sil, -ORIGIN.x, -ORIGIN.y);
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
  return { figCanvas: makeCanvas(FIG_W, FIG_H), silCanvas: makeCanvas(FIG_W, FIG_H) };
}

// Smooth portrait bust for the HUD (same head art, scaled).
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
  blob(ctx, [
    { x: 18, y: size }, { x: 34, y: size * 0.62 }, { x: size / 2, y: size * 0.56 },
    { x: size - 34, y: size * 0.62 }, { x: size - 18, y: size },
  ], f.id === 'wizard' ? ramp.clothMain[3] : ramp.metal[2]);
  const fake = { ...f, state: STATE.IDLE };
  if (f.id === 'wizard') {
    blob(ctx, [
      { x: size / 2 - 30, y: size * 0.52 }, { x: size / 2 + 30, y: size * 0.5 },
      { x: size / 2 + 20, y: size * 0.86 }, { x: size / 2, y: size * 0.98 },
      { x: size / 2 - 18, y: size * 0.86 },
    ], ramp.hair[3]);
    drawWizardHead(ctx, fake, { x: size / 2, y: size * 0.42 }, ramp.skin, ramp.hair, ramp.clothMain, c);
  } else {
    blob(ctx, [
      { x: size / 2 - 36, y: size * 0.55 }, { x: size / 2 + 36, y: size * 0.53 },
      { x: size / 2 + 26, y: size * 0.9 }, { x: size / 2, y: size },
      { x: size / 2 - 24, y: size * 0.9 },
    ], ramp.hair[2]);
    drawDwarfHead(ctx, fake, { x: size / 2, y: size * 0.44 }, ramp.skin, ramp.hair, ramp.metal, c);
  }
  return cv;
}
