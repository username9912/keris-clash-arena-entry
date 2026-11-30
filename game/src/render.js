// All drawing, pixel pipeline edition. The world (stage,
// fighters, projectiles, sparks) is drawn as true pixels into a
// 320x180 buffer with integer coordinates and discrete palette
// tones, then upscaled x4 nearest to 1280x720. Fighters are
// posed skeletons (three key poses per move blended by frame
// data) rendered as ~48px pixel sprites with sel-out outline,
// cel shading and layered outfits: slim red-gold keris fighter
// with a wavy blade, bulky teal gate fighter with a long spear.
// HUD, text and banners draw at full resolution after the
// upscale (chunky hard-edged panels) so they stay readable when
// the cover is shrunk.
import { FIELD, FONT, FONT_UI, ROUND, STAGE_COLORS } from './config.js';
import { STATE } from './fighters.js';
import { MOVESETS, moveTotalFrames } from './moves.js';
import { drawStage } from './stage.js';
import { LOW_GROUND, LOW_H, LOW_W, makePixel } from './pixel.js';

const TAU = Math.PI * 2;
const OUT = STAGE_COLORS.outline;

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

// Key poses in logical pixels (converted to low-res when drawn).
const POSES = {
  idle: pose([0, 96], 0.16, [0.85, -1.25], [0.45, -1.05], [0.28, -0.38], [-0.32, -0.3], 0.05),
  walkA: pose([0, 94], 0.2, [0.7, -1.15], [0.6, -0.95], [0.55, -0.25], [-0.5, -0.55], 0.05),
  walkB: pose([0, 98], 0.14, [1.0, -1.35], [0.3, -1.1], [-0.45, -0.5], [0.5, -0.3], 0.05),
  crouch: pose([0, 58], 0.34, [0.9, -1.2], [0.5, -1.0], [1.05, -1.55], [-0.55, -1.2], 0.12),
  jump: pose([0, 100], 0.1, [0.6, -0.9], [0.2, -0.8], [0.5, -1.1], [-0.3, -1.3], 0),
  block: pose([-4, 92], 0.08, [1.15, -1.9], [0.9, -1.7], [0.3, -0.45], [-0.35, -0.35], 0.08),
  hurt: pose([-12, 94], -0.38, [1.5, -0.4], [-0.9, -0.5], [0.2, -0.3], [-0.5, -0.4], -0.35),
  win: pose([0, 100], -0.06, [3.0, -0.25], [0.5, -1.0], [0.25, -0.3], [-0.3, -0.3], -0.1),
  strikeWind: pose([-6, 94], -0.12, [-0.7, -0.9], [0.8, -1.2], [0.2, -0.4], [-0.45, -0.45], -0.05),
  strikeHit: pose([14, 92], 0.42, [1.62, -0.08], [0.15, -1.3], [0.45, -0.5], [-0.65, -0.25], 0.12),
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
  const bob = Math.sin(t * 0.09) * 2.2;
  const p = blendPose(POSES.idle, POSES.idle, 0);
  p.pelvis = [0, POSES.idle.pelvis[1] + bob];
  p.armF = [POSES.idle.armF[0] + Math.sin(t * 0.09 + 0.6) * 0.06, POSES.idle.armF[1]];
  return p;
}

// Forward kinematics in logical space, then snapped to low-res
// integer joints for pixel drawing. Local space: x toward
// facing, y down, ground at y=0, up is negative.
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
  if (f.y <= 0) {
    const lowest = Math.max(legF.ank.y, legB.ank.y);
    const dy = -lowest;
    for (const pt of [pelvis, chest, neck, head, armF.sh, armF.el, armF.wr, armB.sh, armB.el, armB.wr, legF.hip, legF.knee, legF.ank, legB.hip, legB.knee, legB.ank]) pt.y += dy;
  }
  return { seg, pelvis, chest, neck, head, perp, leanDir, armF, armB, legF, legB, bulky };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const buffer = document.createElement('canvas');
  buffer.width = LOW_W;
  buffer.height = LOW_H;
  const bctx = buffer.getContext('2d');
  const P = makePixel(bctx);
  const portraitCache = new Map();
  let namePlates = [];

  function resize() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = Math.max(320, Math.floor(FIELD.width * scale));
    canvas.height = Math.max(180, Math.floor(FIELD.height * scale));
  }
  window.addEventListener('resize', resize);
  resize();

  function draw(game) {
    // World pass into the pixel buffer.
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.clearRect(0, 0, LOW_W, LOW_H);
    namePlates = [];
    drawStage(bctx, game.stage, game.frame);
    drawProjectiles(game);
    drawFighter(game.fighters[1]);
    drawFighter(game.fighters[0]);
    drawSparks(game);

    // Present: integer upscale, shake snapped to low-res pixels.
    const trauma = game.shotMode ? 0 : game.shake;
    const shPx = trauma > 0 ? Math.round(trauma * trauma * 6) : 0;
    const shX = shPx ? Math.round((Math.random() * 2 - 1) * shPx) : 0;
    const shY = shPx ? Math.round((Math.random() * 2 - 1) * shPx * 0.7) : 0;
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#160f24';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buffer, ox + shX * 4 * scale, oy + shY * 4 * scale, FIELD.width * scale, FIELD.height * scale);

    // Overlay pass at logical resolution.
    ctx.setTransform(scale, 0, 0, scale, ox + shX * 4 * scale, oy + shY * 4 * scale);
    drawDamageNumbers(game);
    for (const plate of namePlates) drawNamePlate(plate);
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

  // ---------- pixel fighter ----------

  // Logical joint -> low-res world point for fighter f.
  function W(f, j) {
    return {
      x: Math.round(f.x / 4) + f.facing * Math.round(j.x / 4),
      y: LOW_GROUND - Math.round(f.y / 4) + Math.round(j.y / 4),
    };
  }

  function limb(a, b, w, ramp, tone) {
    P.thickLine(a.x, a.y, b.x, b.y, w + 1, OUT);
    P.thickLine(a.x, a.y, b.x, b.y, w, ramp[tone]);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = Math.round((-dy / len) * w);
    const ny = Math.round((dx / len) * w);
    P.line(a.x - nx, a.y - ny, b.x - nx, b.y - ny, ramp[Math.max(0, tone - 1)]);
    P.line(a.x + nx, a.y + ny, b.x + nx, b.y + ny, ramp[Math.min(3, tone + 1)]);
  }

  function fist(p, ramp, big = false) {
    const r = big ? 2 : 1;
    P.disc(p.x, p.y, r + 1, OUT);
    P.disc(p.x, p.y, r, ramp[2]);
    P.px(p.x - 1, p.y - 1, ramp[3]);
  }

  function shoe(p, ramp, dir) {
    P.poly([
      [p.x - 2 * dir, p.y - 2], [p.x + 4 * dir, p.y - 2],
      [p.x + 5 * dir, p.y], [p.x - 2 * dir, p.y],
    ], ramp[1]);
    P.line(p.x - 2 * dir, p.y - 1, p.x + 4 * dir, p.y - 1, ramp[3]);
  }

  function drawFighter(f) {
    const ramp = f.def.ramp;
    const c = f.def.colors;
    const dir = f.facing;
    const ko = f.state === STATE.KO || (f.state === STATE.KNOCKDOWN && f.hp <= 0);
    const down = f.state === STATE.KNOCKDOWN;
    const lx = Math.round(f.x / 4);
    const feetY = LOW_GROUND - Math.round(f.y / 4);

    const shadowScale = Math.max(0.35, 1 - f.y / 260);
    P.ellipse(lx, LOW_GROUND + 2, Math.round(f.def.width / 4 * (ko || down ? 1.9 : 1.05) * shadowScale), Math.max(1, Math.round(2.5 * shadowScale)), '#0d0616');
    P.ellipse(lx, LOW_GROUND + 2, Math.round(f.def.width / 4 * (ko || down ? 1.3 : 0.7) * shadowScale), 1, '#1d1230');

    const flashWhite = f.flash > 0;
    const lift = (r) => [r[3], r[3], r[3], r[3]];
    const skin = flashWhite ? lift(ramp.skin) : ramp.skin;
    const main = flashWhite ? lift(ramp.clothMain) : ramp.clothMain;
    const light = flashWhite ? lift(ramp.clothLight) : ramp.clothLight;
    const pants = flashWhite ? lift(ramp.pants) : ramp.pants;
    const metal = flashWhite ? lift(ramp.metal) : ramp.metal;

    if (ko || down) {
      drawDownBody(f, ramp, c, skin, main, pants, metal, flashWhite);
      if (f.showName) namePlates.push(f);
      return;
    }

    const rig = solveRig(f, currentPose(f));
    const { seg, pelvis, chest, neck, head, perp, armF, armB, legF, legB } = rig;
    const t = f.animT;
    const sway = Math.round(Math.sin(t * 0.07) * 1);
    const squash = f.squash > 0 ? 1 : 0;
    const w = (j) => {
      const p = W(f, j);
      if (squash) p.y += 1;
      return p;
    };
    const pw = Math.round((seg.waistHalf + 4) / 4);
    const cw = Math.round((seg.chestHalf + 5) / 4);

    // Back arm and leg (darker tones).
    limb(w(armB.sh), w(armB.el), 1, main, 1);
    limb(w(armB.el), w(armB.wr), 1, skin, 1);
    fist(w(armB.wr), skin);
    limb(w(legB.hip), w(legB.knee), 1, pants, 1);
    limb(w(legB.knee), w(legB.ank), 1, pants, 1);
    shoe(w(legB.ank), ramp.wood, dir);

    // Torso: base, lit front half, shadow back edge, outline.
    const pelvisW = w(pelvis);
    const chestW = w(chest);
    const torsoPts = [
      [pelvisW.x - dir * pw, pelvisW.y + 1],
      [chestW.x - dir * cw, chestW.y],
      [chestW.x + dir * cw, chestW.y],
      [pelvisW.x + dir * pw, pelvisW.y + 1],
    ];
    P.poly(torsoPts, main[2]);
    P.poly([[chestW.x, chestW.y], torsoPts[2], torsoPts[3], [pelvisW.x, pelvisW.y + 1]], main[3]);
    P.poly([torsoPts[0], torsoPts[1], [chestW.x - dir * (cw - 2), chestW.y], [pelvisW.x - dir * (pw - 1), pelvisW.y + 1]], main[1]);
    P.polyOutline(torsoPts, OUT);
    // Rim light on the sun side (front edge).
    P.line(chestW.x + dir * cw, chestW.y, pelvisW.x + dir * pw, pelvisW.y + 1, main[3]);

    if (rig.bulky) {
      // Pauldron, three armour bands, tassets.
      const shF = w(armF.sh);
      P.disc(shF.x, shF.y, 4, OUT);
      P.disc(shF.x, shF.y, 3, metal[2]);
      P.px(shF.x - 1, shF.y - 1, metal[3]);
      for (let i = 0; i < 3; i++) {
        const k = 0.18 + i * 0.26;
        const cx = Math.round(lerp(chestW.x, pelvisW.x, k));
        const cy = Math.round(lerp(chestW.y, pelvisW.y, k));
        const wHalf = Math.round(lerp(cw, pw, k)) - 1;
        P.poly([[cx - wHalf, cy], [cx + wHalf, cy], [cx + wHalf, cy + 2], [cx - wHalf, cy + 2]], metal[i === 1 ? 2 : 1]);
        P.line(cx - wHalf + 1, cy + 1, cx + wHalf - 1, cy + 1, i === 1 ? c.trim : metal[0]);
      }
      for (const sgn of [-1, 0, 1]) {
        P.poly([
          [pelvisW.x + sgn * 3 - 2, pelvisW.y + 1], [pelvisW.x + sgn * 3 + 2, pelvisW.y + 1],
          [pelvisW.x + sgn * 3 + 1 + sway, pelvisW.y + 6], [pelvisW.x + sgn * 3 - 1 + sway, pelvisW.y + 6],
        ], metal[1]);
      }
    } else {
      // Vest shadow, diagonal sash, sarong skirt with folds.
      P.poly([torsoPts[0], torsoPts[1], [chestW.x, chestW.y], [pelvisW.x, pelvisW.y + 1]], main[1]);
      P.thickLine(chestW.x - dir * cw, chestW.y + 2, chestW.x + dir * cw, chestW.y + 5, 1, light[2]);
      const hemY = pelvisW.y + 9;
      P.poly([
        [pelvisW.x - pw - 1, pelvisW.y], [pelvisW.x + pw + 1, pelvisW.y],
        [pelvisW.x + pw + 2 + sway, hemY], [pelvisW.x - pw - 2 + sway, hemY],
      ], light[2]);
      P.polyOutline([
        [pelvisW.x - pw - 1, pelvisW.y], [pelvisW.x + pw + 1, pelvisW.y],
        [pelvisW.x + pw + 2 + sway, hemY], [pelvisW.x - pw - 2 + sway, hemY],
      ], OUT);
      for (const fx of [-2, 0, 2]) P.line(pelvisW.x + fx, pelvisW.y + 2, pelvisW.x + fx + sway, hemY - 1, light[0]);
      P.rect(pelvisW.x - pw - 1, pelvisW.y - 1, (pw + 1) * 2, 2, c.trim);
    }
    // Belt and buckle.
    P.rect(pelvisW.x - pw, pelvisW.y - 1, pw * 2, 2, ramp.wood[1]);
    P.rect(pelvisW.x - 1, pelvisW.y - 1, 3, 2, c.trim);
    // Neck.
    limb(chestW, w(neck), 1, skin, 1);

    // Front leg.
    limb(w(legF.hip), w(legF.knee), 2, pants, 2);
    limb(w(legF.knee), w(legF.ank), 1, pants, 2);
    shoe(w(legF.ank), ramp.wood, dir);
    const move = f.state === STATE.ATTACK ? f.attack : null;
    const active = move && f.stateT >= move.startup && f.stateT < move.startup + move.active;
    if (move && move.id === 'kick' && active) {
      const hipW = w(legF.hip);
      for (let a = -0.6; a <= 0.3; a += 0.12) {
        P.px(hipW.x + dir * Math.round(Math.cos(a) * 21), hipW.y + Math.round(Math.sin(a) * 21), '#fff6dc');
      }
    }

    // Head.
    drawHead(f, w(head), skin, ramp, c, sway);

    // Front arm, block shield, weapon, fist.
    limb(w(armF.sh), w(armF.el), 1, main, 2);
    limb(w(armF.el), w(armF.wr), 1, skin, 2);
    if (f.blocking || f.state === STATE.BLOCKSTUN) {
      P.ellipseOutline(chestW.x + dir * 11, chestW.y + 7, 4, 14, '#b4f5ff');
      P.ellipse(chestW.x + dir * 11, chestW.y + 7, 3, 12, '#2a7d94');
      P.ellipseOutline(chestW.x + dir * 11, chestW.y + 7, 3, 12, '#4fd8e8');
    }
    drawWeapon(f, ramp, c, w(armF.wr), armF.a2, active, sway);
    fist(w(armF.wr), skin, true);

    if (f.showName) namePlates.push(f);
  }

  function drawHead(f, head, skin, ramp, c, sway) {
    const { x, y } = head;
    const r = 4;
    const dir = f.facing;
    P.disc(x, y, r + 1, OUT);
    P.disc(x, y, r, skin[2]);
    P.disc(x - dir * 2, y + 2, 2, skin[1]);
    P.px(x + dir * 1, y - 2, skin[3]);
    P.px(x + dir * 2, y - 1, skin[3]);
    const hurt = f.state === STATE.HITSTUN;
    // Eye, brow, mouth: single pixels read at this size.
    P.px(x + dir * 2, y, '#ffffff');
    P.px(x + dir * 3, y, '#160f20');
    P.line(x + dir * 1, y - 2 + (hurt ? 1 : 0), x + dir * 3, y - 2, '#160f20');
    if (hurt) P.line(x + dir * 2, y + 3, x + dir * 3, y + 2, '#160f20');
    else { P.px(x + dir * 2, y + 3, '#160f20'); P.px(x + dir * 3, y + 2, '#160f20'); }
    if (f.id === 'keris') {
      // Udeng head wrap: cap, gold band, knot, swaying tail.
      P.poly([[x - r, y - 1], [x - r, y - r], [x + r, y - r], [x + r, y - 1]], ramp.clothMain[2]);
      P.polyOutline([[x - r, y - 1], [x - r, y - r], [x + r, y - r], [x + r, y - 1]], OUT);
      P.rect(x - r, y - 2, r * 2 + 1, 1, c.trim);
      P.disc(x - 1, y - r - 1, 2, ramp.clothMain[3]);
      P.poly([
        [x - dir * (r + 1), y - 1], [x - dir * (r + 3) + sway, y + 3],
        [x - dir * (r + 1) + sway, y + 6], [x - dir * r, y + 1],
      ], ramp.clothMain[2]);
      P.rect(x - dir * r, y, 2, 2, ramp.hair[1]);
    } else {
      // Helmet: dome, shine, trim band, crest, cheek guards.
      P.disc(x, y - 1, r + 1, ramp.metal[2]);
      P.rect(x - r - 1, y, (r + 1) * 2, r, skin[2]);
      P.disc(x, y, r, skin[2]);
      P.disc(x - dir * 2, y + 2, 2, skin[1]);
      P.px(x + dir * 2, y, '#ffffff');
      P.px(x + dir * 3, y, '#160f20');
      P.px(x + dir * 1, y - 3, ramp.metal[3]);
      P.px(x + dir * 2, y - 2, ramp.metal[3]);
      P.rect(x - r - 1, y - 1, (r + 1) * 2, 1, c.trim);
      P.poly([[x - 1, y - r - 3], [x + 1, y - r - 3], [x + 1, y - r], [x - 1, y - r]], c.main);
      P.rect(x - r - 1, y, 2, 4, ramp.metal[1]);
      P.rect(x + r - 1, y, 2, 4, ramp.metal[1]);
    }
  }

  function drawDownBody(f, ramp, c, skin, main, pants, metal, flashWhite) {
    const dir = f.facing;
    const lx = Math.round(f.x / 4);
    const gy = LOW_GROUND;
    const seg = (x1, y1, x2, y2, wdt, r, tone) => limb({ x: lx + dir * x1, y: gy + y1 }, { x: lx + dir * x2, y: gy + y2 }, wdt, r, tone);
    seg(-8, -4, -17, -3, 2, pants, 1);
    seg(-17, -3, -25, -2, 1, pants, 2);
    shoe({ x: lx - dir * 26, y: gy - 1 }, ramp.wood, -dir);
    seg(-7, -6, -15, -6, 2, pants, 2);
    seg(-15, -6, -23, -5, 1, pants, 2);
    shoe({ x: lx - dir * 24, y: gy - 4 }, ramp.wood, -dir);
    P.poly([[lx - dir * 10, gy - 8], [lx + dir * 9, gy - 8], [lx + dir * 10, gy - 2], [lx - dir * 9, gy - 2]], main[2]);
    P.poly([[lx - dir * 10, gy - 8], [lx + dir * 9, gy - 8], [lx + dir * 9, gy - 6], [lx - dir * 9, gy - 6]], main[3]);
    if (f.id === 'gerbang') {
      P.poly([[lx - dir * 4, gy - 8], [lx + dir * 7, gy - 8], [lx + dir * 7, gy - 3], [lx - dir * 4, gy - 3]], metal[1]);
      P.line(lx - dir * 4, gy - 6, lx + dir * 7, gy - 6, c.trim);
    } else {
      P.poly([[lx - dir * 5, gy - 8], [lx + dir * 5, gy - 8], [lx + dir * 5, gy - 5], [lx - dir * 5, gy - 5]], ramp.clothLight[2]);
    }
    seg(6, -7, 12, -4, 1, main, 1);
    seg(12, -4, 17, -5, 1, skin, 2);
    fist({ x: lx + dir * 18, y: gy - 5 }, skin);
    const hx = lx + dir * 15;
    const hy = gy - 5;
    P.disc(hx, hy, 5, OUT);
    P.disc(hx, hy, 4, skin[2]);
    P.line(hx + 1, hy - 1, hx + 3, hy + 1, '#160f20');
    P.line(hx + 3, hy - 1, hx + 1, hy + 1, '#160f20');
    if (f.id === 'keris') {
      P.rect(hx - 4, hy - 4, 9, 2, main[2]);
    } else {
      P.disc(hx, hy - 1, 4, metal[2]);
      P.rect(hx - 4, hy - 1, 9, 2, skin[2]);
    }
    drawWeapon(f, ramp, c, { x: lx + dir * 18, y: gy - 5 }, Math.PI / 2, false, 0, true);
    void flashWhite;
  }

  function drawWeapon(f, ramp, c, handPos, foreAngle, active, sway, dropped = false) {
    const dir = f.facing;
    if (f.id === 'keris') {
      let angle = dropped ? 0.1 : foreAngle - Math.PI / 2 + 0.15;
      if (!dropped && f.state === STATE.WIN) angle = -1.35;
      else if (!dropped && !active) angle = Math.max(-0.55, Math.min(0.75, angle));
      const dx = Math.cos(angle) * dir;
      const dy = Math.sin(angle);
      const pxn = -dy;
      const pyn = dx * dir;
      const at = (t, off) => ({
        x: Math.round(handPos.x + dx * t + pxn * off),
        y: Math.round(handPos.y + dy * t + pyn * off),
      });
      if (active) {
        for (let a = -0.7; a <= 0.5; a += 0.15) {
          P.px(handPos.x + dir * Math.round(Math.cos(a) * 14), handPos.y + Math.round(Math.sin(a) * 14), '#fff6dc');
        }
      }
      // Carved handle, gold guard, wavy blade, centre ridge, glint.
      const h0 = at(-3, 0); const h1 = at(1, 0);
      P.thickLine(h0.x, h0.y, h1.x, h1.y, 1, ramp.wood[1]);
      const g = at(2, 0);
      P.rect(g.x - 1, g.y - 1, 2, 3, c.trim);
      const blade = [];
      for (let t = 3; t <= 19; t += 2) blade.push(at(t, Math.sin(t * 0.9) * 1.2 - 1));
      for (let t = 19; t >= 3; t -= 2) blade.push(at(t, Math.sin(t * 0.9) * 1.2 + 1));
      P.poly(blade.map((p) => [p.x, p.y]), ramp.metal[3]);
      P.polyOutline(blade.map((p) => [p.x, p.y]), ramp.metal[0]);
      for (let t = 4; t <= 18; t += 2) {
        const p = at(t, Math.sin(t * 0.9) * 1.2);
        P.px(p.x, p.y, ramp.metal[1]);
      }
      if (active) { const tip = at(19, 0); P.px(tip.x, tip.y, '#ffffff'); P.px(tip.x, tip.y - 1, '#fff6dc'); }
    } else {
      let angle = dropped ? 0.05 : foreAngle - Math.PI / 2 + 0.1;
      if (!dropped && f.state === STATE.WIN) angle = -1.15;
      else if (!dropped && !active) angle = 0.42;
      else if (!dropped) angle = Math.max(-0.35, Math.min(0.55, angle));
      const dx = Math.cos(angle) * dir;
      const dy = Math.sin(angle);
      const at = (t, off = 0) => ({
        x: Math.round(handPos.x + dx * t - dy * off),
        y: Math.round(handPos.y + dy * t + dx * dir * off),
      });
      if (active) {
        const s0 = at(16, -2); const s1 = at(40, -2);
        P.line(s0.x, s0.y, s1.x, s1.y, '#b4f5ff');
      }
      const butt = at(-22, 0); const tipBase = at(28, 0);
      P.thickLine(butt.x, butt.y, tipBase.x, tipBase.y, 1, ramp.wood[1]);
      P.line(butt.x, butt.y - 1, tipBase.x, tipBase.y - 1, ramp.wood[3]);
      const cap = at(-23, 0);
      P.rect(cap.x - 1, cap.y - 1, 2, 3, ramp.metal[1]);
      const collar = at(27, 0);
      P.rect(collar.x - 1, collar.y - 1, 2, 3, c.trim);
      // Leaf blade with centre ridge.
      const blade = [at(28, -2), at(36, -1), at(42, 0), at(36, 1), at(28, 2), at(31, 0)];
      P.poly(blade.map((p) => [p.x, p.y]), ramp.metal[3]);
      P.polyOutline(blade.map((p) => [p.x, p.y]), ramp.metal[0]);
      const r0 = at(29, 0); const r1 = at(41, 0);
      P.line(r0.x, r0.y, r1.x, r1.y, ramp.metal[1]);
      if (active) { const tip = at(42, 0); P.px(tip.x, tip.y, '#ffffff'); }
      // Tassel under the collar.
      const t0 = at(26, 1);
      P.poly([[t0.x, t0.y], [t0.x - dir * 3 + sway, t0.y + 5], [t0.x + dir * 1, t0.y + 4]], c.main);
    }
  }

  function drawProjectiles(game) {
    for (const p of game.projectiles) {
      const color = p.owner === 0 ? '#ffb03a' : '#4fd8e8';
      const core = p.owner === 0 ? '#ffe9a8' : '#dffbff';
      const dark = p.owner === 0 ? '#8a4a12' : '#1c7d94';
      const x = Math.round(p.x / 4);
      const y = Math.round(p.y / 4);
      const r = Math.max(2, Math.round(p.size / 4));
      const dir = p.vx >= 0 ? 1 : -1;
      // Trail squares behind the orb.
      P.rect(x - dir * (r + 3), y - 1, 2, 2, dark);
      P.rect(x - dir * (r + 6), y, 1, 1, dark);
      P.ditherDisc(x, y, r + 3, dark, 0.33);
      P.ellipse(x, y, r + 1, r, color);
      P.ellipse(x + dir, y, Math.max(1, r - 1), Math.max(1, r - 1), core);
      P.px(x + dir * 2, y - 1, '#ffffff');
    }
  }

  function drawSparks(game) {
    for (const s of game.sparks) {
      const x = Math.round(s.x / 4);
      const y = Math.round(s.y / 4);
      if (s.life > s.maxLife * 0.35) P.rect(x, y, 2, 1, s.color);
      else P.px(x, y, s.color);
    }
    for (const r of game.rings) {
      P.ellipseOutline(Math.round(r.x / 4), Math.round(r.y / 4), Math.max(1, Math.round(r.radius / 4)), Math.max(1, Math.round(r.radius * 0.72 / 4)), r.color);
    }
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

  function drawNamePlate(f) {
    ctx.font = `bold 17px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = STAGE_COLORS.text;
    ctx.strokeStyle = 'rgba(10,6,20,0.9)';
    ctx.lineWidth = 4;
    ctx.strokeText(f.def.name, f.x, FIELD.groundY + 46);
    ctx.fillText(f.def.name, f.x, FIELD.groundY + 46);
    ctx.textAlign = 'left';
  }

  // ---------- HUD (full-res, chunky hard edges) ----------

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(6, 3, 12, 0.85)';
    ctx.fillRect(x + 6, y + 6, w, h);
    ctx.fillStyle = STAGE_COLORS.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = STAGE_COLORS.panelEdge;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(255, 246, 232, 0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
    // Stepped gold corners.
    ctx.fillStyle = '#ffd166';
    for (const [cx, cy] of [[x, y], [x + w - 14, y], [x, y + h - 14], [x + w - 14, y + h - 14]]) {
      ctx.fillRect(cx, cy, 14, 4);
      ctx.fillRect(cx, cy, 4, 14);
    }
  }

  // Pixel portrait: head drawn on an 18x18 grid, blitted nearest.
  function portrait(f, x, y, size, flip) {
    const key = f.id;
    if (!portraitCache.has(key)) {
      const off = document.createElement('canvas');
      off.width = 18;
      off.height = 18;
      const octx = off.getContext('2d');
      const OP = makePixel(octx);
      const ramp = f.def.ramp;
      const c = f.def.colors;
      octx.fillStyle = c.dark;
      octx.fillRect(0, 0, 18, 18);
      OP.poly([[1, 18], [3, 12], [15, 12], [17, 18]], ramp.clothMain[2]);
      OP.disc(9, 8, 5, OUT);
      OP.disc(9, 8, 4, ramp.skin[2]);
      OP.disc(7, 10, 2, ramp.skin[1]);
      OP.px(11, 8, '#ffffff');
      OP.px(12, 8, '#160f20');
      OP.line(10, 6, 13, 6, '#160f20');
      OP.px(11, 11, '#160f20');
      if (f.id === 'keris') {
        OP.poly([[4, 7], [4, 3], [14, 3], [14, 7]], ramp.clothMain[2]);
        OP.rect(4, 6, 11, 1, c.trim);
        OP.disc(8, 2, 2, ramp.clothMain[3]);
      } else {
        OP.disc(9, 7, 5, ramp.metal[2]);
        OP.rect(4, 8, 11, 5, ramp.skin[2]);
        OP.px(11, 8, '#ffffff');
        OP.px(12, 8, '#160f20');
        OP.rect(4, 7, 11, 1, c.trim);
        OP.rect(8, 0, 2, 3, c.main);
        OP.rect(3, 8, 2, 4, ramp.metal[1]);
        OP.rect(13, 8, 2, 4, ramp.metal[1]);
      }
      portraitCache.set(key, off);
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (flip) {
      ctx.translate(x + size, y);
      ctx.scale(-1, 1);
      ctx.drawImage(portraitCache.get(key), 0, 0, size, size);
    } else {
      ctx.drawImage(portraitCache.get(key), x, y, size, size);
    }
    ctx.restore();
    ctx.strokeStyle = f.def.colors.trim;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, size, size);
  }

  function drawHud(game) {
    const [a, b] = game.fighters;
    healthBar(a, 24, 20, 500, false, game.frame);
    healthBar(b, FIELD.width - 24 - 500, 20, 500, true, game.frame);
    meterBar(a, 24, 126, 364, false, game.frame);
    meterBar(b, FIELD.width - 24 - 364, 126, 364, true, game.frame);

    const tw = 144;
    const tx = FIELD.width / 2 - tw / 2;
    const ty = 12;
    const oct = [
      [tx + 18, ty], [tx + tw - 18, ty], [tx + tw, ty + 20],
      [tx + tw, ty + 72], [tx + tw - 18, ty + 94], [tx + 18, ty + 94],
      [tx, ty + 72], [tx, ty + 20],
    ];
    ctx.fillStyle = 'rgba(6, 3, 12, 0.85)';
    ctx.beginPath();
    ctx.moveTo(oct[0][0] + 5, oct[0][1] + 5);
    for (let i = 1; i < oct.length; i++) ctx.lineTo(oct[i][0] + 5, oct[i][1] + 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(12, 8, 24, 0.95)';
    ctx.beginPath();
    ctx.moveTo(oct[0][0], oct[0][1]);
    for (let i = 1; i < oct.length; i++) ctx.lineTo(oct[i][0], oct[i][1]);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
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
    const trace = (pts) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
    };
    ctx.fillStyle = 'rgba(6, 3, 12, 0.85)';
    trace(framePts.map(([px, py]) => [px + 4, py + 4]));
    ctx.fill();
    ctx.fillStyle = STAGE_COLORS.hpBack;
    trace(framePts);
    ctx.fill();
    ctx.save();
    trace(framePts);
    ctx.clip();
    const chipW = barW * chip;
    ctx.fillStyle = STAGE_COLORS.hpChip;
    ctx.fillRect(flip ? barX + barW - chipW : barX, y, chipW, barH);
    const hpW = barW * frac;
    const low = frac < 0.25;
    const pulse = low ? 0.72 + 0.28 * Math.sin(frame * 0.3) : 1;
    // Stepped tones instead of a smooth gradient: three hard bands.
    ctx.globalAlpha = pulse;
    const bands = low ? ['#ff7b6b', STAGE_COLORS.hpLow, '#a81f1f'] : ['#ffe66d', STAGE_COLORS.hpFull, STAGE_COLORS.hpFullDark];
    const fillX = flip ? barX + barW - hpW : barX;
    ctx.fillStyle = bands[1];
    ctx.fillRect(fillX, y, hpW, barH);
    ctx.fillStyle = bands[0];
    ctx.fillRect(fillX, y, hpW, 10);
    ctx.fillStyle = bands[2];
    ctx.fillRect(fillX, y + barH - 9, hpW, 9);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(fillX, y + 3, hpW, 4);
    ctx.fillStyle = 'rgba(20, 10, 32, 0.6)';
    for (let i = 1; i < 10; i++) {
      ctx.fillRect(barX + (barW * i) / 10 - 1, y + 2, 3, barH - 4);
    }
    ctx.restore();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    trace(framePts);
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
    ctx.fillStyle = 'rgba(6, 3, 12, 0.85)';
    ctx.fillRect(x - 1, y - 1, w + 6, barH + 6);
    ctx.fillStyle = STAGE_COLORS.meterBack;
    ctx.fillRect(x - 3, y - 3, w + 6, barH + 6);
    const seg = 4;
    const segW = w / seg;
    for (let i = 0; i < seg; i++) {
      ctx.fillStyle = 'rgba(255,246,232,0.10)';
      ctx.fillRect(x + i * segW + 2, y + 2, segW - 4, barH - 4);
    }
    const mw = w * frac;
    const fillX = flip ? x + w - mw : x;
    ctx.save();
    if (ready) {
      ctx.shadowColor = STAGE_COLORS.meterFull;
      ctx.shadowBlur = 10 + 5 * Math.sin(frame * 0.2);
    }
    ctx.fillStyle = ready ? STAGE_COLORS.meterFull : STAGE_COLORS.meter;
    ctx.fillRect(fillX, y, mw, barH);
    ctx.restore();
    ctx.fillStyle = ready ? '#c9a514' : STAGE_COLORS.meterDark;
    ctx.fillRect(fillX, y + barH - 5, mw, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(fillX, y + 2, mw, 3);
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
