// All drawing: two rigged code-drawn fighters, HUD, banners,
// sparks, damage numbers and menu panels. Fighters are posed
// skeletons: every move is three key poses (anticipation, strike,
// recovery) blended by the move frame data, drawn as thick shaded
// limbs with real elbows and knees, layered outfits and cel tones.
// The keris fighter is slim in red and gold with a wavy blade; the
// gate fighter is bulky in teal armour with a long spear.
import { FIELD, FONT, FONT_UI, ROUND, STAGE_COLORS } from './config.js';
import { STATE } from './fighters.js';
import { MOVESETS, moveTotalFrames } from './moves.js';
import { drawStage } from './stage.js';

const TAU = Math.PI * 2;

function clamp01(v) { return Math.max(0, Math.min(1, v)); }
function easeOut(v) { return 1 - (1 - v) * (1 - v); }
function easeIn(v) { return v * v; }
function easeInOut(v) { return v < 0.5 ? 2 * v * v : 1 - Math.pow(-2 * v + 2, 2) / 2; }
function lerp(a, b, t) { return a + (b - a) * t; }

// A pose is joint angles (radians from straight down, positive
// toward the facing side) plus pelvis offset and torso lean.
function pose(pelvis, lean, armF, armB, legF, legB, headTilt = 0) {
  return { pelvis, lean, armF, armB, legF, legB, headTilt };
}
function blendPose(a, b, t) {
  const mixArm = (x, y) => [lerp(x[0], y[0], t), lerp(x[1], y[1], t)];
  return pose(
    [lerp(a.pelvis[0], b.pelvis[0], t), lerp(a.pelvis[1], b.pelvis[1], t)],
    lerp(a.lean, b.lean, t),
    mixArm(a.armF, b.armF), mixArm(a.armB, b.armB),
    mixArm(a.legF, b.legF), mixArm(a.legB, b.legB),
    lerp(a.headTilt, b.headTilt, t),
  );
}

// Key poses. Pelvis y is height above the ground line (negative up
// in canvas terms is handled later; here height is positive up).
const POSES = {
  idle: pose([0, 96], 0.16, [0.85, -1.25], [0.45, -1.05], [0.28, -0.38], [-0.32, -0.3], 0.05),
  walkA: pose([0, 94], 0.2, [0.7, -1.15], [0.6, -0.95], [0.55, -0.25], [-0.5, -0.55], 0.05),
  walkB: pose([0, 98], 0.14, [1.0, -1.35], [0.3, -1.1], [-0.45, -0.5], [0.5, -0.3], 0.05),
  crouch: pose([0, 58], 0.34, [0.9, -1.2], [0.5, -1.0], [1.05, -1.55], [-0.55, -1.2], 0.12),
  jump: pose([0, 100], 0.1, [0.6, -0.9], [0.2, -0.8], [0.5, -1.1], [-0.3, -1.3], 0),
  block: pose([-4, 92], 0.08, [1.15, -1.9], [0.9, -1.7], [0.3, -0.45], [-0.35, -0.35], 0.08),
  hurt: pose([-12, 94], -0.38, [1.5, -0.4], [-0.9, -0.5], [0.2, -0.3], [-0.5, -0.4], -0.35),
  win: pose([0, 100], -0.06, [3.0, -0.25], [0.5, -1.0], [0.25, -0.3], [-0.3, -0.3], -0.1),
  // Strike family: windup pulls back, active lunges, recovery settles.
  strikeWind: pose([-6, 94], -0.12, [-0.7, -0.9], [0.8, -1.2], [0.2, -0.4], [-0.45, -0.45], -0.05),
  strikeHit: pose([14, 92], 0.42, [1.62, -0.08], [0.15, -1.3], [0.45, -0.5], [-0.65, -0.25], 0.12),
  strikeRec: pose([6, 94], 0.26, [1.1, -0.7], [0.4, -1.15], [0.35, -0.4], [-0.45, -0.35], 0.08),
  heavyWind: pose([-12, 92], -0.3, [-1.3, -0.7], [0.9, -1.25], [0.15, -0.45], [-0.55, -0.5], -0.1),
  heavyHit: pose([20, 90], 0.55, [1.7, -0.05], [-0.2, -1.2], [0.55, -0.55], [-0.8, -0.2], 0.15),
  kickWind: pose([-4, 94], 0.05, [0.7, -1.2], [0.4, -1.0], [0.9, -1.7], [-0.3, -0.35], 0.05),
  kickHit: pose([8, 96], -0.18, [0.5, -1.1], [0.2, -1.0], [1.62, -0.06], [-0.25, -0.3], -0.08),
  sweepWind: pose([-2, 66], 0.3, [0.8, -1.1], [0.4, -1.0], [0.8, -1.5], [-0.5, -1.1], 0.1),
  sweepHit: pose([10, 52], 0.5, [1.2, -0.5], [-0.3, -0.9], [1.5, -0.12], [-0.9, -1.4], 0.15),
  jumpAtkHit: pose([6, 102], 0.35, [1.9, -0.3], [0.3, -0.9], [0.7, -1.2], [-0.4, -1.0], 0.1),
  specialWind: pose([-8, 92], -0.2, [0.2, -1.5], [0.1, -1.4], [0.3, -0.5], [-0.5, -0.45], -0.05),
  specialHit: pose([12, 92], 0.4, [1.55, -0.15], [1.35, -0.3], [0.5, -0.5], [-0.6, -0.3], 0.1),
  grabWind: pose([-4, 94], 0.0, [0.9, -1.3], [0.7, -1.2], [0.3, -0.4], [-0.4, -0.4], 0.05),
  grabHit: pose([18, 92], 0.45, [1.5, -0.2], [1.3, -0.35], [0.55, -0.5], [-0.6, -0.3], 0.1),
};

function movePosePair(move) {
  switch (move.id) {
    case 'heavy': return [POSES.heavyWind, POSES.heavyHit];
    case 'kick': return [POSES.kickWind, POSES.kickHit];
    case 'sweep': return [POSES.sweepWind, POSES.sweepHit];
    case 'jumpAtk': return [POSES.jump, POSES.jumpAtkHit];
    case 'special': return [POSES.specialWind, POSES.specialHit];
    case 'grab': return [POSES.grabWind, POSES.grabHit];
    default: return [POSES.strikeWind, POSES.strikeHit];
  }
}

function currentPose(f) {
  const t = f.animT;
  const crouch = f.crouching || f.state === STATE.CROUCH;
  if (f.state === STATE.WIN) return POSES.win;
  if (f.state === STATE.HITSTUN || f.state === STATE.BLOCKSTUN) {
    const total = f.stunFrames || 14;
    const k = easeOut(clamp01(f.stateT / Math.max(1, total)));
    return blendPose(POSES.hurt, POSES.idle, k * 0.85);
  }
  if (f.blocking) return POSES.block;
  if (f.state === STATE.ATTACK && f.attack) {
    const m = f.attack;
    const [wind, hit] = movePosePair(m);
    const total = moveTotalFrames(m);
    if (f.stateT < m.startup) {
      const base = m.id === 'sweep' ? POSES.crouch : m.id === 'jumpAtk' ? POSES.jump : POSES.idle;
      return blendPose(base, wind, easeIn(clamp01(f.stateT / Math.max(1, m.startup))));
    }
    if (f.stateT < m.startup + m.active) {
      const k = clamp01((f.stateT - m.startup + 1) / 2);
      return blendPose(wind, hit, easeOut(k));
    }
    const recT = clamp01((f.stateT - m.startup - m.active) / Math.max(1, m.recovery));
    const base = f.y > 0 ? POSES.jump : POSES.idle;
    return blendPose(hit, base, easeInOut(recT));
  }
  if (f.y > 0) return POSES.jump;
  if (crouch) return POSES.crouch;
  if (f.state === STATE.WALK) {
    const s = (Math.sin(t * 0.32) + 1) / 2;
    return blendPose(POSES.walkA, POSES.walkB, s);
  }
  // Idle breathing: pelvis bob and a small guard sway.
  const bob = Math.sin(t * 0.09) * 2.2;
  const p = blendPose(POSES.idle, POSES.idle, 0);
  p.pelvis = [0, POSES.idle.pelvis[1] + bob];
  p.armF = [POSES.idle.armF[0] + Math.sin(t * 0.09 + 0.6) * 0.06, POSES.idle.armF[1]];
  return p;
}

// Forward kinematics: pose angles to joint positions in local
// space (x toward facing, y down, ground at y=0).
function solveRig(f, p) {
  const bulky = f.def.build === 'bulky';
  const seg = bulky
    ? { thigh: 46, shin: 44, upperArm: 36, foreArm: 32, torso: 56, headR: 18, chestHalf: 17, waistHalf: 13 }
    : { thigh: 44, shin: 42, upperArm: 34, foreArm: 30, torso: 52, headR: 16, chestHalf: 14, waistHalf: 10 };
  const pelvis = { x: p.pelvis[0], y: -p.pelvis[1] };
  const leanDir = { x: Math.sin(p.lean), y: -Math.cos(p.lean) };
  const chest = { x: pelvis.x + leanDir.x * seg.torso, y: pelvis.y + leanDir.y * seg.torso };
  const neck = { x: chest.x + leanDir.x * 10, y: chest.y + leanDir.y * 10 };
  const headDir = { x: Math.sin(p.lean + p.headTilt), y: -Math.cos(p.lean + p.headTilt) };
  const head = { x: neck.x + headDir.x * seg.headR * 0.85, y: neck.y + headDir.y * seg.headR * 0.85, r: seg.headR };
  const perp = { x: Math.cos(p.lean), y: Math.sin(p.lean) };
  function arm(sideSign, angles) {
    const sh = { x: chest.x + perp.x * seg.chestHalf * sideSign + leanDir.x * -4, y: chest.y + perp.y * seg.chestHalf * sideSign + leanDir.y * -4 };
    const a1 = angles[0];
    const el = { x: sh.x + Math.sin(a1) * seg.upperArm, y: sh.y + Math.cos(a1) * seg.upperArm };
    const a2 = a1 + angles[1];
    const wr = { x: el.x + Math.sin(a2) * seg.foreArm, y: el.y + Math.cos(a2) * seg.foreArm };
    return { sh, el, wr, a2 };
  }
  function leg(sideSign, angles) {
    const hip = { x: pelvis.x + sideSign * 7, y: pelvis.y + 4 };
    const a1 = angles[0];
    const knee = { x: hip.x + Math.sin(a1) * seg.thigh, y: hip.y + Math.cos(a1) * seg.thigh };
    const a2 = a1 + angles[1];
    const ank = { x: knee.x + Math.sin(a2) * seg.shin, y: knee.y + Math.cos(a2) * seg.shin };
    return { hip, knee, ank, a2 };
  }
  const armF = arm(1, p.armF);
  const armB = arm(-1, p.armB);
  const legF = leg(1, p.legF);
  const legB = leg(-1, p.legB);
  // Snap the lowest foot to the ground when grounded so crouches
  // and kicks never float.
  if (f.y <= 0) {
    const lowest = Math.max(legF.ank.y, legB.ank.y);
    const dy = -lowest;
    for (const pt of [pelvis, chest, neck, head, armF.sh, armF.el, armF.wr, armB.sh, armB.el, armB.wr, legF.hip, legF.knee, legF.ank, legB.hip, legB.knee, legB.ank]) pt.y += dy;
  }
  return { seg, pelvis, chest, neck, head, perp, leanDir, armF, armB, legF, legB, bulky };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const OUT = STAGE_COLORS.outline;

  function resize() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = Math.max(320, Math.floor(FIELD.width * scale));
    canvas.height = Math.max(180, Math.floor(FIELD.height * scale));
  }
  window.addEventListener('resize', resize);
  resize();

  function beginFrame(shakeX, shakeY) {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox + shakeX * scale, oy + shakeY * scale);
  }

  function draw(game) {
    const trauma = game.shake;
    const shX = trauma > 0 ? (Math.random() * 2 - 1) * trauma * trauma * 26 : 0;
    const shY = trauma > 0 ? (Math.random() * 2 - 1) * trauma * trauma * 18 : 0;
    beginFrame(game.shotMode ? 0 : shX, game.shotMode ? 0 : shY);
    drawStage(ctx, game.stage, game.frame);
    drawProjectiles(game);
    drawFighter(game.fighters[1]);
    drawFighter(game.fighters[0]);
    drawSparks(game);
    drawDamageNumbers(game);
    drawHud(game);
    if (game.screen === 'menu') drawMenu(game);
    if (game.screen === 'select') drawSelect(game);
    if (game.screen === 'pause') drawPause(game);
    if (game.screen === 'matchEnd') drawMatchEnd(game);
    if (game.banner) drawBanner(game);
    if (game.flash > 0) {
      ctx.fillStyle = `rgba(255, 246, 220, ${0.22 * game.flash})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  // ---------- shape helpers ----------

  function poly(points, fill, stroke = true) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }

  // Thick muscle capsule between two joints: dark outline pass,
  // base tone, shadow tone on the lower half, narrow highlight.
  function capsule(a, b, w, ramp, tone = 2) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = OUT;
    ctx.lineWidth = w * 2 + 4.5;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = ramp[tone];
    ctx.lineWidth = w * 2;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * w * 0.45;
    const ny = (dx / len) * w * 0.45;
    ctx.strokeStyle = ramp[Math.max(0, tone - 1)];
    ctx.lineWidth = w * 0.9;
    ctx.beginPath(); ctx.moveTo(a.x - nx, a.y - ny); ctx.lineTo(b.x - nx, b.y - ny); ctx.stroke();
    ctx.strokeStyle = ramp[Math.min(3, tone + 1)];
    ctx.lineWidth = w * 0.55;
    ctx.beginPath(); ctx.moveTo(a.x + nx, a.y + ny); ctx.lineTo(b.x + nx, b.y + ny); ctx.stroke();
  }

  function fist(p, ramp, big = false) {
    const r = big ? 8.5 : 7.5;
    ctx.fillStyle = OUT;
    ctx.beginPath(); ctx.arc(p.x, p.y, r + 2, 0, TAU); ctx.fill();
    ctx.fillStyle = ramp[2];
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = ramp[3];
    ctx.beginPath(); ctx.arc(p.x - 2, p.y - 2.5, r * 0.42, 0, TAU); ctx.fill();
  }

  function shoe(p, ramp) {
    poly([
      [p.x - 9, p.y - 8], [p.x + 13, p.y - 7], [p.x + 18, p.y - 1],
      [p.x + 17, p.y + 1], [p.x - 10, p.y + 1],
    ], ramp[1]);
    ctx.fillStyle = ramp[3];
    ctx.fillRect(p.x - 9, p.y - 3, 26, 3);
  }

  // ---------- fighter ----------

  function drawFighter(f) {
    const ramp = f.def.ramp;
    const c = f.def.colors;
    const groundY = FIELD.groundY;
    const baseY = groundY - f.y;
    const dir = f.facing;
    const ko = f.state === STATE.KO || (f.state === STATE.KNOCKDOWN && f.hp <= 0);
    const down = f.state === STATE.KNOCKDOWN;

    const shadowScale = Math.max(0.35, 1 - f.y / 260);
    ctx.fillStyle = 'rgba(8, 4, 16, 0.5)';
    ctx.beginPath();
    ctx.ellipse(f.x, groundY + 9, f.def.width * (ko || down ? 1.7 : 0.95) * shadowScale, 10 * shadowScale, 0, 0, TAU);
    ctx.fill();

    ctx.save();
    ctx.translate(f.x, baseY);
    const squashY = f.squash > 0 ? 1 - f.squash * 0.014 : 1;
    ctx.scale(dir * 1.14, squashY * 1.14);
    const flashWhite = f.flash > 0;

    if (ko || down) {
      drawDownBody(f, ramp, c, flashWhite);
      ctx.restore();
      drawNamePlate(f, groundY);
      return;
    }

    const lift = (r) => [r[3], r[3], r[3], r[3]];
    const skin = flashWhite ? lift(ramp.skin) : ramp.skin;
    const main = flashWhite ? lift(ramp.clothMain) : ramp.clothMain;
    const light = flashWhite ? lift(ramp.clothLight) : ramp.clothLight;
    const pants = flashWhite ? lift(ramp.pants) : ramp.pants;
    const metal = flashWhite ? lift(ramp.metal) : ramp.metal;

    const rig = solveRig(f, currentPose(f));
    const { seg, pelvis, chest, neck, head, perp, armF, armB, legF, legB } = rig;
    const t = f.animT;
    const sway = Math.sin(t * 0.07) * 3;

    // Back arm: sleeve then skin forearm.
    capsule(armB.sh, armB.el, 8.5, main, 1);
    capsule(armB.el, armB.wr, 6.5, skin, 2);
    fist(armB.wr, skin);

    // Back leg.
    capsule(legB.hip, legB.knee, 9.5, pants, 1);
    capsule(legB.knee, legB.ank, 7, pants, 1);
    shoe(legB.ank, ramp.wood);

    // Torso: curved tapered shape pelvis to chest.
    const pw = seg.waistHalf + 4;
    const cw = seg.chestHalf + 5;
    const torsoPts = [
      [pelvis.x - perp.x * pw, pelvis.y - perp.y * pw + 6],
      [chest.x - perp.x * cw, chest.y - perp.y * cw],
      [chest.x + perp.x * cw, chest.y + perp.y * cw],
      [pelvis.x + perp.x * pw, pelvis.y + perp.y * pw + 6],
    ];
    poly(torsoPts, main[2]);
    // Lit front half.
    poly([
      [chest.x, chest.y], torsoPts[2], torsoPts[3], [pelvis.x, pelvis.y + 6],
    ], main[3], false);
    // Shadow back edge.
    poly([
      torsoPts[0], torsoPts[1],
      [chest.x - perp.x * (cw - 7), chest.y - perp.y * (cw - 7)],
      [pelvis.x - perp.x * (pw - 6), pelvis.y - perp.y * (pw - 6) + 6],
    ], main[1], false);

    if (rig.bulky) {
      // Segmented armour: pauldron, three chest bands, tassets.
      ctx.fillStyle = OUT;
      ctx.beginPath(); ctx.arc(armF.sh.x, armF.sh.y, 13, 0, TAU); ctx.fill();
      ctx.fillStyle = metal[2];
      ctx.beginPath(); ctx.arc(armF.sh.x, armF.sh.y, 11, 0, TAU); ctx.fill();
      ctx.fillStyle = metal[3];
      ctx.beginPath(); ctx.arc(armF.sh.x - 3, armF.sh.y - 4, 5, 0, TAU); ctx.fill();
      for (let i = 0; i < 3; i++) {
        const k = 0.18 + i * 0.26;
        const cx = lerp(chest.x, pelvis.x, k);
        const cy = lerp(chest.y, pelvis.y, k);
        const wHalf = lerp(cw, pw, k) - 3;
        poly([
          [cx - perp.x * wHalf, cy - perp.y * wHalf],
          [cx + perp.x * wHalf, cy + perp.y * wHalf],
          [cx + perp.x * wHalf + rig.leanDir.x * -9, cy + perp.y * wHalf + rig.leanDir.y * -9],
          [cx - perp.x * wHalf + rig.leanDir.x * -9, cy - perp.y * wHalf + rig.leanDir.y * -9],
        ], metal[i === 1 ? 2 : 1]);
        ctx.fillStyle = c.trim;
        ctx.fillRect(cx - wHalf + 2, cy + 2, wHalf * 2 - 4, 2.5);
      }
      // Waist tassets.
      for (const sgn of [-1, 0, 1]) {
        poly([
          [pelvis.x + sgn * 11 - 7, pelvis.y + 4], [pelvis.x + sgn * 11 + 7, pelvis.y + 4],
          [pelvis.x + sgn * 11 + 5 + sway * 0.3, pelvis.y + 22], [pelvis.x + sgn * 11 - 5 + sway * 0.3, pelvis.y + 22],
        ], metal[1]);
      }
    } else {
      // Open vest edges, diagonal sash, sarong skirt with folds.
      poly([
        [chest.x - perp.x * cw, chest.y - perp.y * cw],
        [chest.x + perp.x * 2, chest.y + perp.y * 2],
        [pelvis.x + perp.x * 2, pelvis.y + perp.y * 2],
        [pelvis.x - perp.x * pw, pelvis.y - perp.y * pw + 6],
      ], main[1], false);
      poly([
        [chest.x - perp.x * (cw - 2), chest.y - perp.y * (cw - 2) + 8],
        [chest.x + perp.x * (cw - 2), chest.y + perp.y * (cw - 2) - 6],
        [chest.x + perp.x * (cw - 2), chest.y + perp.y * (cw - 2) + 6],
        [chest.x - perp.x * (cw - 2), chest.y - perp.y * (cw - 2) + 20],
      ], light[2], false);
      // Sarong skirt: flared cloth with fold lines, hem sways.
      const hemY = pelvis.y + 34;
      poly([
        [pelvis.x - pw - 3, pelvis.y + 2], [pelvis.x + pw + 3, pelvis.y + 2],
        [pelvis.x + pw + 8 + sway, hemY], [pelvis.x - pw - 8 + sway, hemY],
      ], light[2]);
      ctx.strokeStyle = light[0];
      ctx.lineWidth = 2;
      for (const fx of [-0.55, -0.15, 0.25, 0.6]) {
        ctx.beginPath();
        ctx.moveTo(pelvis.x + fx * pw * 2, pelvis.y + 6);
        ctx.lineTo(pelvis.x + fx * pw * 2 + sway * 0.8, hemY - 3);
        ctx.stroke();
      }
      ctx.fillStyle = c.trim;
      ctx.fillRect(pelvis.x - pw - 3, pelvis.y - 3, (pw + 3) * 2, 6);
    }
    // Belt with buckle.
    ctx.fillStyle = ramp.wood[1];
    ctx.fillRect(pelvis.x - pw, pelvis.y - 2, pw * 2, 8);
    ctx.fillStyle = c.trim;
    ctx.fillRect(pelvis.x - 6, pelvis.y - 1, 12, 6);
    // Neck.
    capsule(chest, neck, 6, skin, 1);

    // Front leg.
    capsule(legF.hip, legF.knee, 10, pants, 2);
    capsule(legF.knee, legF.ank, 7.5, pants, 2);
    shoe(legF.ank, ramp.wood);
    const move = f.state === STATE.ATTACK ? f.attack : null;
    const active = move && f.stateT >= move.startup && f.stateT < move.startup + move.active;
    if (move && move.id === 'kick' && active) {
      ctx.strokeStyle = 'rgba(255, 246, 220, 0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(legF.hip.x, legF.hip.y, 84, -0.6, 0.3);
      ctx.stroke();
    }

    // Head.
    drawHead(f, head, skin, ramp, c, sway);

    // Front arm + weapon.
    capsule(armF.sh, armF.el, 9, main, 2);
    capsule(armF.el, armF.wr, 6.5, skin, 2);
    if (f.blocking || f.state === STATE.BLOCKSTUN) {
      ctx.fillStyle = 'rgba(79, 216, 232, 0.30)';
      ctx.strokeStyle = 'rgba(180, 245, 255, 0.95)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(chest.x + 42, chest.y + 26, 15, 56, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    drawWeapon(f, ramp, c, armF.wr, armF.a2, active, sway);
    fist(armF.wr, skin, true);

    ctx.restore();
    drawNamePlate(f, groundY);
  }

  function drawHead(f, head, skin, ramp, c, sway) {
    const { x, y, r } = head;
    ctx.fillStyle = OUT;
    ctx.beginPath(); ctx.arc(x, y, r + 2, 0, TAU); ctx.fill();
    ctx.fillStyle = skin[2];
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = skin[1];
    ctx.beginPath(); ctx.arc(x - r * 0.45, y + r * 0.35, r * 0.55, 0.4, 2.4); ctx.fill();
    ctx.fillStyle = skin[3];
    ctx.beginPath(); ctx.ellipse(x + r * 0.3, y - r * 0.35, r * 0.42, r * 0.3, -0.4, 0, TAU); ctx.fill();
    ctx.fillStyle = skin[1];
    ctx.beginPath(); ctx.arc(x - r * 0.55, y + 1, 4, 0, TAU); ctx.fill();
    const hurt = f.state === STATE.HITSTUN;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(x + r * 0.42, y - 1, 4.6, hurt ? 2 : 3.4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#160f20';
    ctx.beginPath(); ctx.arc(x + r * 0.55, y - 1, 2.1, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#160f20';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x + r * 0.18, y - r * 0.42 + (hurt ? 3 : 0));
    ctx.lineTo(x + r * 0.72, y - r * 0.5 + (hurt ? -2 : 1));
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (hurt) {
      ctx.moveTo(x + r * 0.3, y + r * 0.55);
      ctx.lineTo(x + r * 0.62, y + r * 0.48);
    } else {
      ctx.moveTo(x + r * 0.32, y + r * 0.52);
      ctx.quadraticCurveTo(x + r * 0.5, y + r * 0.6, x + r * 0.66, y + r * 0.5);
    }
    ctx.stroke();
    if (f.id === 'keris') {
      ctx.fillStyle = ramp.clothMain[2];
      ctx.beginPath();
      ctx.arc(x, y - r * 0.28, r + 1.5, Math.PI * 1.02, Math.PI * 1.98);
      ctx.lineTo(x + r, y - r * 0.3);
      ctx.lineTo(x - r, y - r * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = c.trim;
      ctx.fillRect(x - r - 1, y - r * 0.34, r * 2 + 2, 4);
      ctx.fillStyle = ramp.clothMain[3];
      ctx.beginPath(); ctx.arc(x - r * 0.2, y - r * 1.02, 6, 0, TAU); ctx.fill();
      ctx.strokeStyle = OUT; ctx.stroke();
      // Udeng tail with lag sway.
      poly([
        [x - r - 2, y - r * 0.3], [x - r - 11 + sway, y + r * 0.5],
        [x - r - 3 + sway * 1.4, y + r * 1.05], [x - r + 4, y + r * 0.1],
      ], ramp.clothMain[2]);
      ctx.fillStyle = ramp.hair[1];
      ctx.beginPath(); ctx.arc(x - r * 0.55, y - r * 0.1, r * 0.4, Math.PI * 0.7, Math.PI * 1.5); ctx.fill();
    } else {
      ctx.fillStyle = ramp.metal[2];
      ctx.beginPath();
      ctx.arc(x, y - r * 0.12, r + 2.5, Math.PI * 0.95, Math.PI * 2.05);
      ctx.lineTo(x + r + 2, y - r * 0.05);
      ctx.lineTo(x - r - 2, y - r * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = ramp.metal[3];
      ctx.beginPath(); ctx.ellipse(x + r * 0.25, y - r * 0.72, r * 0.5, r * 0.24, -0.35, 0, TAU); ctx.fill();
      ctx.fillStyle = c.trim;
      ctx.fillRect(x - r - 4, y - r * 0.12, r * 2 + 8, 5);
      poly([
        [x - 3, y - r * 1.4], [x + 3, y - r * 1.4],
        [x + 5, y - r * 0.95], [x - 5, y - r * 0.95],
      ], c.main);
      ctx.fillStyle = ramp.metal[1];
      ctx.fillRect(x - r - 1, y, 6, r * 0.85);
      ctx.fillRect(x + r - 5, y, 6, r * 0.85);
    }
  }

  function drawDownBody(f, ramp, c, flashWhite) {
    const skin = flashWhite ? ['#ffffff', '#ffffff', '#ffffff', '#ffffff'] : ramp.skin;
    const main = flashWhite ? skin : ramp.clothMain;
    const pants = flashWhite ? skin : ramp.pants;
    const seg = (x1, y1, x2, y2, w, r, tone) => capsule({ x: x1, y: y1 }, { x: x2, y: y2 }, w, r, tone);
    seg(-30, -16, -66, -12, 9, pants, 1);
    seg(-66, -12, -96, -8, 6.5, pants, 2);
    shoe({ x: -100, y: -4 }, ramp.wood);
    seg(-26, -22, -58, -24, 9, pants, 2);
    seg(-58, -24, -88, -18, 6.5, pants, 2);
    shoe({ x: -92, y: -14 }, ramp.wood);
    poly([[-38, -30], [34, -32], [40, -8], [-34, -6]], main[2]);
    poly([[-38, -30], [34, -32], [36, -24], [-36, -22]], main[3], false);
    if (f.id === 'gerbang') {
      poly([[-16, -30], [26, -31], [28, -12], [-14, -11]], ramp.metal[1]);
      ctx.fillStyle = c.trim;
      ctx.fillRect(-15, -24, 42, 3);
    } else {
      poly([[-20, -30], [18, -31], [20, -20], [-18, -19]], ramp.clothLight[2], false);
    }
    ctx.fillStyle = ramp.wood[1];
    ctx.fillRect(-36, -18, 14, 12);
    seg(22, -26, 48, -14, 8, main, 1);
    seg(48, -14, 66, -20, 5.5, skin, 2);
    fist({ x: 68, y: -21 }, skin);
    ctx.fillStyle = OUT;
    ctx.beginPath(); ctx.arc(56, -18, 16, 0, TAU); ctx.fill();
    ctx.fillStyle = skin[2];
    ctx.beginPath(); ctx.arc(56, -18, 14, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#160f20';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(58, -20); ctx.lineTo(66, -16);
    ctx.moveTo(66, -20); ctx.lineTo(58, -16);
    ctx.stroke();
    if (f.id === 'keris') {
      ctx.fillStyle = main[2];
      ctx.fillRect(43, -31, 27, 7);
    } else {
      ctx.fillStyle = ramp.metal[2];
      ctx.beginPath(); ctx.arc(56, -21, 15, Math.PI, TAU); ctx.fill();
      ctx.strokeStyle = OUT; ctx.stroke();
    }
    drawWeapon(f, ramp, c, { x: 68, y: -21 }, Math.PI / 2, false, 0, true);
  }

  // Weapon angle follows the forearm direction so strikes read as
  // extensions of the arm; down bodies drop it flat.
  function drawWeapon(f, ramp, c, handPos, foreAngle, active, sway, dropped = false) {
    ctx.save();
    ctx.translate(handPos.x, handPos.y);
    if (f.id === 'keris') {
      let angle = dropped ? 0.1 : foreAngle - Math.PI / 2 + 0.15;
      if (!dropped && f.state === STATE.WIN) angle = -1.35;
      else if (!dropped && !active) angle = Math.max(-0.55, Math.min(0.75, angle));
      ctx.rotate(angle);
      if (active) {
        ctx.strokeStyle = 'rgba(255, 246, 220, 0.75)';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(30, 0, 54, -0.7, 0.5); ctx.stroke();
      }
      ctx.fillStyle = ramp.wood[1];
      ctx.fillRect(-12, -3.5, 18, 7);
      ctx.fillStyle = c.trim;
      ctx.fillRect(5, -4.5, 5, 9);
      ctx.fillStyle = ramp.metal[3];
      ctx.beginPath();
      ctx.moveTo(10, -4);
      ctx.quadraticCurveTo(26, -10, 40, -4);
      ctx.quadraticCurveTo(54, 2, 74, -1);
      ctx.quadraticCurveTo(56, 5, 42, 3);
      ctx.quadraticCurveTo(26, 7, 10, 3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ramp.metal[0];
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.quadraticCurveTo(30, -3, 46, 0);
      ctx.quadraticCurveTo(58, 2, 72, -1);
      ctx.stroke();
    } else {
      let angle = dropped ? 0.05 : foreAngle - Math.PI / 2 + 0.1;
      if (!dropped && f.state === STATE.WIN) angle = -1.15;
      else if (!dropped && !active) angle = 0.42;
      else if (!dropped) angle = Math.max(-0.35, Math.min(0.55, angle));
      ctx.rotate(angle);
      if (active) {
        ctx.strokeStyle = 'rgba(180, 245, 255, 0.7)';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(60, -6); ctx.lineTo(155, -6); ctx.stroke();
      }
      ctx.fillStyle = ramp.wood[1];
      ctx.fillRect(-88, -3, 200, 6);
      ctx.fillStyle = ramp.wood[3];
      ctx.fillRect(-88, -3, 200, 2);
      ctx.fillStyle = ramp.metal[1];
      ctx.fillRect(-90, -4, 8, 8);
      ctx.fillStyle = ramp.metal[3];
      ctx.beginPath();
      ctx.moveTo(110, -9);
      ctx.quadraticCurveTo(142, -3, 164, 0);
      ctx.quadraticCurveTo(142, 3, 110, 9);
      ctx.quadraticCurveTo(120, 0, 110, -9);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ramp.metal[0];
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(114, 0); ctx.lineTo(160, 0); ctx.stroke();
      ctx.fillStyle = c.trim;
      ctx.fillRect(102, -5, 9, 10);
      poly([[102, 4], [88 + sway, 22], [106, 17]], c.main);
    }
    ctx.restore();
  }

  function drawNamePlate(f, groundY) {
    if (!f.showName) return;
    ctx.font = `bold 17px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = STAGE_COLORS.text;
    ctx.strokeStyle = 'rgba(10,6,20,0.9)';
    ctx.lineWidth = 4;
    ctx.strokeText(f.def.name, f.x, groundY + 46);
    ctx.fillText(f.def.name, f.x, groundY + 46);
    ctx.textAlign = 'left';
  }

  function drawProjectiles(game) {
    for (const p of game.projectiles) {
      const color = p.owner === 0 ? '#ffb03a' : '#4fd8e8';
      const core = p.owner === 0 ? '#ffe9a8' : '#dffbff';
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 1.8, p.size * 0.85, 0, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.ellipse(2, -1, p.size * 0.9, p.size * 0.45, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 246, 220, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-p.size * 1.1, 0, p.size * 0.7, p.size * 0.4, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawSparks(game) {
    for (const s of game.sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.x * 0.05);
      ctx.fillRect(-4, -2, 8, 4);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    for (const r of game.rings) {
      ctx.globalAlpha = Math.max(0, r.life / r.maxLife);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.radius, r.radius * 0.72, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawDamageNumbers(game) {
    ctx.textAlign = 'center';
    for (const d of game.damageNumbers) {
      ctx.globalAlpha = Math.max(0, Math.min(1, d.life / 30));
      ctx.font = `bold ${d.big ? 42 : 28}px ${FONT}`;
      ctx.strokeStyle = 'rgba(12,6,20,0.92)';
      ctx.lineWidth = 6;
      ctx.lineJoin = 'round';
      ctx.strokeText(d.text, d.x, d.y);
      ctx.fillStyle = d.color;
      ctx.fillText(d.text, d.x, d.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  // ---------- HUD ----------

  function panel(x, y, w, h, r = 12) {
    ctx.fillStyle = STAGE_COLORS.panel;
    ctx.strokeStyle = STAGE_COLORS.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 246, 232, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x + 4, y + 4, w - 8, h - 8, Math.max(4, r - 4));
    ctx.stroke();
  }

  function portrait(f, x, y, size, flip) {
    const ramp = f.def.ramp;
    const c = f.def.colors;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, 10);
    ctx.clip();
    const bg = ctx.createLinearGradient(x, y, x, y + size);
    bg.addColorStop(0, c.dark);
    bg.addColorStop(1, STAGE_COLORS.panelInner);
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, size, size);
    ctx.translate(x + size / 2, y + size * 0.66);
    ctx.scale(flip ? -1 : 1, 1);
    poly([[-size * 0.44, size * 0.42], [-size * 0.3, size * 0.06], [size * 0.3, size * 0.06], [size * 0.44, size * 0.42]], ramp.clothMain[2], false);
    drawHead(f, { x: 2, y: -size * 0.2, r: size * 0.31 }, ramp.skin, ramp, c, 0);
    ctx.restore();
    ctx.strokeStyle = c.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, 10);
    ctx.stroke();
  }

  function drawHud(game) {
    const [a, b] = game.fighters;
    healthBar(a, 24, 20, 500, false, game.frame);
    healthBar(b, FIELD.width - 24 - 500, 20, 500, true, game.frame);
    meterBar(a, 24, 126, 364, false, game.frame);
    meterBar(b, FIELD.width - 24 - 364, 126, 364, true, game.frame);

    // Timer octagon: number is the largest text on screen.
    const tw = 144;
    const tx = FIELD.width / 2 - tw / 2;
    const ty = 12;
    const oct = [
      [tx + 18, ty], [tx + tw - 18, ty], [tx + tw, ty + 20],
      [tx + tw, ty + 72], [tx + tw - 18, ty + 94], [tx + 18, ty + 94],
      [tx, ty + 72], [tx, ty + 20],
    ];
    poly(oct, 'rgba(12, 8, 24, 0.95)');
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(oct[0][0], oct[0][1]);
    for (let i = 1; i < oct.length; i++) ctx.lineTo(oct[i][0], oct[i][1]);
    ctx.closePath();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `bold 62px ${FONT}`;
    ctx.fillStyle = game.timer <= 10 ? '#ff6b6b' : STAGE_COLORS.text;
    ctx.fillText(String(Math.max(0, Math.ceil(game.timer))), FIELD.width / 2, ty + 64);
    ctx.font = `bold 15px ${FONT_UI}`;
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`ROUND ${game.round}`, FIELD.width / 2, ty + 86);
    ctx.textAlign = 'left';

    comboCounter(a, 36, 208, false);
    comboCounter(b, FIELD.width - 36, 208, true);

    ctx.font = `bold 14px ${FONT_UI}`;
    ctx.fillStyle = 'rgba(255,246,232,0.9)';
    ctx.fillText(game.modeLabel, 28, FIELD.height - 16);
    ctx.textAlign = 'right';
    ctx.fillText('P pause   M mute', FIELD.width - 28, FIELD.height - 16);
    ctx.textAlign = 'left';
  }

  function healthBar(f, x, y, w, flip, frame) {
    const frac = Math.max(0, f.hp / ROUND.maxHp);
    const chip = Math.max(0, f.chipHp / ROUND.maxHp);
    const barH = 34;
    const skew = 16;
    const port = 72;
    const barX = flip ? x : x + port + 8;
    const barW = w - port - 8;
    portrait(f, flip ? x + w - port : x, y - 4, port, flip);
    const framePts = flip
      ? [[barX, y], [barX + barW, y], [barX + barW - skew, y + barH], [barX - skew, y + barH]]
      : [[barX + skew, y], [barX + barW, y], [barX + barW - skew, y + barH], [barX, y + barH]];
    poly(framePts, STAGE_COLORS.hpBack);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(framePts[0][0], framePts[0][1]);
    for (let i = 1; i < framePts.length; i++) ctx.lineTo(framePts[i][0], framePts[i][1]);
    ctx.closePath();
    ctx.clip();
    const chipW = barW * chip;
    ctx.fillStyle = STAGE_COLORS.hpChip;
    ctx.fillRect(flip ? barX + barW - chipW : barX, y, chipW, barH);
    const hpW = barW * frac;
    const low = frac < 0.25;
    const pulse = low ? 0.72 + 0.28 * Math.sin(frame * 0.3) : 1;
    const grad = ctx.createLinearGradient(0, y, 0, y + barH);
    if (low) {
      grad.addColorStop(0, '#ff7b6b');
      grad.addColorStop(0.5, STAGE_COLORS.hpLow);
      grad.addColorStop(1, '#a81f1f');
    } else {
      grad.addColorStop(0, '#ffe66d');
      grad.addColorStop(0.5, STAGE_COLORS.hpFull);
      grad.addColorStop(1, STAGE_COLORS.hpFullDark);
    }
    ctx.globalAlpha = pulse;
    ctx.fillStyle = grad;
    ctx.fillRect(flip ? barX + barW - hpW : barX, y, hpW, barH);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    ctx.fillRect(flip ? barX + barW - hpW : barX, y + 3, hpW, 6);
    ctx.fillStyle = 'rgba(20, 10, 32, 0.55)';
    for (let i = 1; i < 10; i++) {
      ctx.fillRect(barX + (barW * i) / 10 - 1, y + 3, 2, barH - 6);
    }
    ctx.restore();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(framePts[0][0], framePts[0][1]);
    for (let i = 1; i < framePts.length; i++) ctx.lineTo(framePts[i][0], framePts[i][1]);
    ctx.closePath();
    ctx.stroke();
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillStyle = STAGE_COLORS.text;
    ctx.strokeStyle = 'rgba(10,6,20,0.85)';
    ctx.lineWidth = 4;
    ctx.textAlign = flip ? 'right' : 'left';
    const nameX = flip ? x + w - port - 8 : x + port + 8;
    ctx.strokeText(f.def.name, nameX, y + barH + 28);
    ctx.fillText(f.def.name, nameX, y + barH + 28);
    ctx.font = `bold 17px ${FONT_UI}`;
    ctx.fillStyle = '#ffd166';
    ctx.textAlign = flip ? 'left' : 'right';
    const hpX = flip ? x + 4 : x + w - 4;
    ctx.strokeText(`${Math.ceil(f.hp)} HP`, hpX, y + barH + 28);
    ctx.fillText(`${Math.ceil(f.hp)} HP`, hpX, y + barH + 28);
    for (let i = 0; i < ROUND.winsNeeded; i++) {
      const px = flip ? x + w - port / 2 : x + port / 2;
      const py = y + 80 + i * 20;
      ctx.fillStyle = i < f.wins ? '#ffd166' : 'rgba(255,246,232,0.22)';
      ctx.beginPath();
      ctx.moveTo(px, py - 9);
      ctx.lineTo(px + 9, py);
      ctx.lineTo(px, py + 9);
      ctx.lineTo(px - 9, py);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.textAlign = 'left';
  }

  function meterBar(f, x, y, w, flip, frame) {
    const frac = Math.max(0, Math.min(1, f.meter / ROUND.maxMeter));
    const barH = 18;
    const ready = f.meter >= ROUND.specialCost;
    poly([[x - 3, y - 3], [x + w + 3, y - 3], [x + w + 3, y + barH + 3], [x - 3, y + barH + 3]], STAGE_COLORS.meterBack);
    const seg = 4;
    const segW = w / seg;
    for (let i = 0; i < seg; i++) {
      ctx.fillStyle = 'rgba(255,246,232,0.10)';
      ctx.fillRect(x + i * segW + 2, y + 2, segW - 4, barH - 4);
    }
    const mw = w * frac;
    ctx.save();
    if (ready) {
      ctx.shadowColor = STAGE_COLORS.meterFull;
      ctx.shadowBlur = 10 + 5 * Math.sin(frame * 0.2);
    }
    ctx.fillStyle = ready ? STAGE_COLORS.meterFull : STAGE_COLORS.meter;
    ctx.fillRect(flip ? x + w - mw : x, y, mw, barH);
    ctx.restore();
    ctx.fillStyle = ready ? '#c9a514' : STAGE_COLORS.meterDark;
    ctx.fillRect(flip ? x + w - mw : x, y + barH - 5, mw, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(flip ? x + w - mw : x, y + 2, mw, 4);
    for (let i = 1; i < seg; i++) {
      ctx.fillStyle = STAGE_COLORS.meterBack;
      ctx.fillRect(x + i * segW - 1.5, y, 3, barH);
    }
    const costX = flip ? x + w - w * (ROUND.specialCost / ROUND.maxMeter) : x + w * (ROUND.specialCost / ROUND.maxMeter);
    ctx.fillStyle = '#fff6e8';
    ctx.fillRect(costX - 1.5, y - 4, 3, barH + 8);
    ctx.strokeStyle = ready ? '#ffe66d' : STAGE_COLORS.panelEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, barH);
    ctx.font = `bold 13px ${FONT_UI}`;
    ctx.fillStyle = ready ? '#ffe66d' : STAGE_COLORS.muted;
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillText(`SPECIAL ${Math.floor(f.meter)}${ready ? ' READY' : ''}`, flip ? x + w : x, y + barH + 17);
    ctx.textAlign = 'left';
  }

  function comboCounter(f, x, y, flip) {
    if (f.combo < 2) return;
    const pop = f.comboTimer > 60 ? 1.22 : 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pop, pop);
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.font = `bold 48px ${FONT}`;
    ctx.strokeStyle = 'rgba(12,6,20,0.92)';
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    const label = `${f.combo} HITS`;
    ctx.strokeText(label, 0, 0);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(label, 0, 0);
    ctx.restore();
    ctx.textAlign = 'left';
  }

  function drawBanner(game) {
    const b = game.banner;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, b.life / 18));
    ctx.textAlign = 'center';
    ctx.font = `bold ${b.size || 92}px ${FONT}`;
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(16,8,28,0.94)';
    ctx.lineJoin = 'round';
    const by = b.y || 300;
    ctx.strokeText(b.text, FIELD.width / 2, by);
    ctx.fillStyle = b.color || '#ffd166';
    ctx.fillText(b.text, FIELD.width / 2, by);
    if (b.sub) {
      ctx.font = `bold 26px ${FONT_UI}`;
      ctx.lineWidth = 7;
      ctx.strokeText(b.sub, FIELD.width / 2, by + 44);
      ctx.fillStyle = STAGE_COLORS.text;
      ctx.fillText(b.sub, FIELD.width / 2, by + 44);
    }
    ctx.restore();
    ctx.textAlign = 'left';
  }

  function drawMenu(game) {
    ctx.fillStyle = 'rgba(10, 6, 20, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = `bold 76px ${FONT}`;
    ctx.strokeStyle = 'rgba(16,8,28,0.95)';
    ctx.lineWidth = 12;
    ctx.lineJoin = 'round';
    ctx.strokeText('KERIS CLASH ARENA', FIELD.width / 2, 170);
    ctx.fillStyle = '#ffd166';
    ctx.fillText('KERIS CLASH ARENA', FIELD.width / 2, 170);
    ctx.font = `bold 22px ${FONT_UI}`;
    ctx.fillStyle = STAGE_COLORS.text;
    ctx.fillText('2 fighters, 8 moves each, best of 3 rounds, 60 second rounds', FIELD.width / 2, 212);
    const options = ['VERSUS 2 PLAYERS', 'VERSUS AI EASY', 'VERSUS AI NORMAL', 'VERSUS AI HARD'];
    options.forEach((label, i) => {
      const y = 290 + i * 62;
      const selected = game.menuIndex === i;
      panel(FIELD.width / 2 - 260, y - 38, 520, 52);
      ctx.font = `bold 27px ${FONT}`;
      ctx.fillStyle = selected ? '#ffd166' : STAGE_COLORS.text;
      ctx.fillText(`${selected ? '> ' : ''}${label}`, FIELD.width / 2, y);
    });
    ctx.font = `bold 17px ${FONT_UI}`;
    ctx.fillStyle = STAGE_COLORS.muted;
    ctx.fillText('W/S or arrows choose, Enter starts. P1: WASD + F/G/H. P2: arrows + K/L/;', FIELD.width / 2, 580);
    ctx.fillText('Hold away to block. Crouch block stops lows. F+G close up grabs.', FIELD.width / 2, 608);
    ctx.textAlign = 'left';
  }

  function drawSelect(game) {
    ctx.fillStyle = 'rgba(10, 6, 20, 0.38)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = `bold 54px ${FONT}`;
    ctx.strokeStyle = 'rgba(16,8,28,0.95)';
    ctx.lineWidth = 10;
    ctx.lineJoin = 'round';
    ctx.strokeText('VERSUS', FIELD.width / 2, 150);
    ctx.fillStyle = '#ffd166';
    ctx.fillText('VERSUS', FIELD.width / 2, 150);
    ctx.font = `bold 19px ${FONT_UI}`;
    ctx.fillStyle = STAGE_COLORS.text;
    ctx.fillText('P1 picks a fighter with A / D. Enter starts the match.', FIELD.width / 2, 182);
    ctx.textAlign = 'left';
    moveListPanel(game.fighters[0], 28, 205);
    moveListPanel(game.fighters[1], FIELD.width - 28 - 430, 205);
    ctx.textAlign = 'center';
    ctx.font = `bold 18px ${FONT_UI}`;
    ctx.fillStyle = STAGE_COLORS.muted;
    ctx.fillText('Range bar shows reach. Numbers show damage / startup / recovery frames.', FIELD.width / 2, 688);
    ctx.textAlign = 'left';
  }

  function moveListPanel(f, x, y) {
    const w = 430;
    const h = 452;
    panel(x, y, w, h);
    portrait(f, x + 16, y + 14, 56, f.side === 1);
    ctx.font = `bold 23px ${FONT}`;
    ctx.fillStyle = f.def.colors.trim;
    ctx.fillText(f.def.name, x + 84, y + 38);
    ctx.font = `bold 15px ${FONT_UI}`;
    ctx.fillStyle = STAGE_COLORS.muted;
    ctx.fillText(f.def.title, x + 84, y + 60);
    const moves = MOVESETS[f.id];
    moves.forEach((m, i) => {
      const rowY = y + 96 + i * 43;
      ctx.font = `bold 16px ${FONT_UI}`;
      ctx.fillStyle = STAGE_COLORS.text;
      ctx.fillText(m.name, x + 18, rowY);
      ctx.font = `bold 13px ${FONT_UI}`;
      ctx.fillStyle = STAGE_COLORS.muted;
      ctx.fillText(m.button, x + 18, rowY + 17);
      const stats = m.kind === 'block' ? 'chip only' : `${m.damage} dmg  ${m.startup}/${m.recovery}f`;
      ctx.textAlign = 'right';
      ctx.fillText(stats, x + w - 18, rowY);
      ctx.textAlign = 'left';
      const barX = x + 190;
      const barW = 150;
      ctx.fillStyle = '#241a33';
      ctx.fillRect(barX, rowY + 8, barW, 9);
      const reachFrac = Math.min(1, m.reach / 200);
      ctx.fillStyle = f.def.colors.accent;
      ctx.fillRect(barX, rowY + 8, barW * reachFrac, 9);
      ctx.strokeStyle = 'rgba(255,246,232,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(barX, rowY + 8, barW, 9);
      ctx.font = `bold 11px ${FONT_UI}`;
      ctx.fillStyle = STAGE_COLORS.muted;
      ctx.fillText(m.kind === 'projectile' ? 'FULL' : `${m.reach}`, barX + barW + 6, rowY + 17);
    });
  }

  function drawPause(game) {
    ctx.fillStyle = 'rgba(10, 6, 20, 0.66)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillStyle = STAGE_COLORS.text;
    ctx.fillText('PAUSED', FIELD.width / 2, 300);
    ctx.font = `bold 21px ${FONT_UI}`;
    ctx.fillStyle = STAGE_COLORS.muted;
    ctx.fillText('P resume   R restart match   Esc menu', FIELD.width / 2, 350);
    ctx.fillText(game.audioMuted ? 'Sound off (M)' : 'Sound on (M)', FIELD.width / 2, 384);
    ctx.textAlign = 'left';
  }

  function drawMatchEnd(game) {
    const winner = game.matchWinner;
    ctx.fillStyle = 'rgba(10, 6, 20, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = `bold 66px ${FONT}`;
    ctx.strokeStyle = 'rgba(16,8,28,0.95)';
    ctx.lineWidth = 12;
    ctx.lineJoin = 'round';
    const title = `${winner.def.name} WINS`;
    ctx.strokeText(title, FIELD.width / 2, 222);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(title, FIELD.width / 2, 222);
    ctx.font = `bold 32px ${FONT}`;
    ctx.fillStyle = STAGE_COLORS.text;
    ctx.fillText(`SCORE ${game.fighters[0].wins} - ${game.fighters[1].wins}`, FIELD.width / 2, 270);
    ctx.font = `bold 21px ${FONT_UI}`;
    ctx.fillStyle = STAGE_COLORS.muted;
    ctx.fillText('Enter rematch   Esc menu', FIELD.width / 2, 308);
    ctx.textAlign = 'left';
  }

  return { draw };
}
