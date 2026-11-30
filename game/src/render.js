// All drawing, 2.5D cel edition (V7, from RESEARCH_FIGHTING_25D).
// The world (stage, fighters, projectiles, sparks) is drawn as
// true pixels into a 640x360 buffer with integer coordinates,
// then upscaled x2 nearest to 1280x720. Fighters are posed
// skeletons (three key poses per move blended by frame data)
// shaded like 2.5D toon models: 6-tone quantized cel bands with
// hue-shifted shadows, hard outline (the 2D inverted hull),
// warm rim light on the edge away from the key, step specular
// on metal. A dynamic camera zooms and pans with fighter
// distance; the stage parallaxes in six depth layers with
// atmospheric haze on the far ones. HUD, text and banners draw
// at full resolution after the upscale (sleek angled bars,
// diamond timer) so they stay readable when the cover shrinks.
import { FIELD, FONT, FONT_SCRIPT, FONT_UI, ROUND, STAGE_COLORS } from './config.js';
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
    case 'ult': return [POSES.heavyWind, POSES.heavyHit];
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
  const bulky = f.def.build === 'short';
  const seg = bulky
    ? { thigh: 48, shin: 44, upperArm: 58, foreArm: 50, torso: 96, headR: 44, chestHalf: 62, waistHalf: 48 }
    : { thigh: 80, shin: 76, upperArm: 66, foreArm: 58, torso: 140, headR: 34, chestHalf: 36, waistHalf: 26 };
  const pelvis = { x: p.pelvis[0] * 1.55, y: -p.pelvis[1] * 1.55 };
  const leanDir = { x: Math.sin(p.lean), y: -Math.cos(p.lean) };
  const chest = { x: pelvis.x + leanDir.x * seg.torso, y: pelvis.y + leanDir.y * seg.torso };
  const neck = { x: chest.x + leanDir.x * 12, y: chest.y + leanDir.y * 12 };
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
  // Dynamic camera state: logical midpoint + zoom, smoothed.
  const cam = { x: FIELD.width / 2, zoom: 1 };

  function updateCamera(game) {
    const [a, b] = game.fighters;
    const mid = (a.x + b.x) / 2;
    const dist = Math.abs(a.x - b.x);
    const targetZoom = Math.max(1, Math.min(1.18, 1.24 - dist / 1600));
    if (game.shotMode || game.screen !== 'fight') {
      cam.x = mid;
      cam.zoom = game.screen === 'fight' ? targetZoom : 1;
    } else {
      cam.x += (mid - cam.x) * 0.08;
      cam.zoom += (targetZoom - cam.zoom) * 0.06;
    }
    return cam;
  }

  function resize() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = Math.max(320, Math.floor(FIELD.width * scale));
    canvas.height = Math.max(180, Math.floor(FIELD.height * scale));
  }
  window.addEventListener('resize', resize);
  resize();

  function draw(game) {
    updateCamera(game);
    // World pass into the pixel buffer. The stage receives the
    // camera midpoint in buffer pixels for parallax layering.
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.clearRect(0, 0, LOW_W, LOW_H);
    namePlates = [];
    drawStage(bctx, game.stage, game.frame, Math.round(cam.x / 2));
    drawProjectiles(game);
    drawFighter(game.fighters[1]);
    drawFighter(game.fighters[0]);
    drawSparks(game);

    // Present: integer upscale with camera zoom and pan, shake
    // snapped to low-res pixels. The ground line keeps its
    // screen height; the logical midpoint centres horizontally.
    const trauma = game.shotMode ? 0 : game.shake;
    const shPx = trauma > 0 ? Math.round(trauma * trauma * 6) : 0;
    const shX = shPx ? Math.round((Math.random() * 2 - 1) * shPx) : 0;
    const shY = shPx ? Math.round((Math.random() * 2 - 1) * shPx * 0.7) : 0;
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const oy = (canvas.height - FIELD.height * scale) / 2;
    const zoom = cam.zoom;
    const drawW = FIELD.width * scale * zoom;
    let dx = canvas.width / 2 - cam.x * scale * zoom;
    dx = Math.min(0, Math.max(canvas.width - drawW, dx));
    const dy = oy + FIELD.groundY * scale - FIELD.groundY * scale * zoom;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#160f24';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buffer, dx + shX * 4 * scale, dy + shY * 4 * scale, drawW, FIELD.height * scale * zoom);

    // World overlay (damage numbers, name plates) follows the
    // camera; HUD and menus stay in screen space, unzoomed.
    ctx.setTransform(scale * zoom, 0, 0, scale * zoom, dx + shX * 4 * scale, dy + shY * 4 * scale);
    drawDamageNumbers(game);
    for (const plate of namePlates) drawNamePlate(plate);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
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
      x: Math.round(f.x / 2) + f.facing * Math.round(j.x / 2),
      y: LOW_GROUND - Math.round(f.y / 2) + Math.round(j.y / 2),
    };
  }

  // Shaped limb segment, 2.5D cel style: tapered quad from
  // joint a (half-width wA) to joint b (half-width wB) with a
  // hard outline, quantized tones from the 6-tone ramp (base,
  // shadow half, deep core strip at the shadow edge, light
  // along the lit edge), a warm rim line on the edge facing
  // away from the sunset key, and a joint disc at b so elbows
  // and knees read as joints, never as sticks.
  const RIM = '#ffb03a';
  function segDraw(a, b, wA, wB, ramp, tone) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const quad = (wa, wb) => [
      [a.x + nx * wa, a.y + ny * wa], [b.x + nx * wb, b.y + ny * wb],
      [b.x - nx * wb, b.y - ny * wb], [a.x - nx * wa, a.y - ny * wa],
    ];
    P.poly(quad(wA + 1, wB + 1), OUT);
    P.poly(quad(wA, wB), ramp[tone]);
    // Shadow half: the side whose outward normal points down.
    const s = ny > 0 ? 1 : -1;
    const off = 0.18;
    P.poly([
      [a.x + nx * wA * off * s, a.y + ny * wA * off * s],
      [b.x + nx * wB * off * s, b.y + ny * wB * off * s],
      [b.x + nx * wB * s, b.y + ny * wB * s],
      [a.x + nx * wA * s, a.y + ny * wA * s],
    ], ramp[Math.max(0, tone - 1)]);
    // Deep core strip inset from the shadow edge.
    P.line(a.x + nx * wA * 0.8 * s, a.y + ny * wA * 0.8 * s, b.x + nx * wB * 0.8 * s, b.y + ny * wB * 0.8 * s, ramp[Math.max(0, tone - 2)]);
    // Lit edge: light tone, then the warm rim just outside it.
    P.line(a.x - nx * wA * s, a.y - ny * wA * s, b.x - nx * wB * s, b.y - ny * wB * s, ramp[Math.min(4, tone + 1)]);
    if (tone >= 3) {
      P.line(a.x - nx * (wA + 0.6) * s, a.y - ny * (wA + 0.6) * s, b.x - nx * (wB + 0.6) * s, b.y - ny * (wB + 0.6) * s, RIM);
    }
    // Joint disc at b with a step specular pixel.
    P.disc(b.x, b.y, Math.max(2, Math.round(wB)), ramp[tone]);
    P.px(b.x - Math.round(nx * wB * 0.5), b.y - Math.round(ny * wB * 0.5), ramp[Math.min(5, tone + 2)]);
  }

  // A slice of a segment (cuffs, pant flares, bands): quad from
  // t0 to t1 along a->b with its own half-widths and flat colour.
  function segPart(a, b, t0, t1, wA, wB, color, outline = true) {
    const p0 = { x: lerp(a.x, b.x, t0), y: lerp(a.y, b.y, t0) };
    const p1 = { x: lerp(a.x, b.x, t1), y: lerp(a.y, b.y, t1) };
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const quad = (wa, wb) => [
      [p0.x + nx * wa, p0.y + ny * wa], [p1.x + nx * wb, p1.y + ny * wb],
      [p1.x - nx * wb, p1.y - ny * wb], [p0.x - nx * wa, p0.y - ny * wa],
    ];
    if (outline) P.poly(quad(wA + 1, wB + 1), OUT);
    P.poly(quad(wA, wB), color);
  }

  function fist(p, ramp, big = false) {
    const r = big ? 4 : 3;
    P.disc(p.x, p.y, r + 1, OUT);
    P.disc(p.x, p.y, r, ramp[3]);
    P.disc(p.x - 1, p.y + 1, Math.max(1, r - 2), ramp[2]);
    P.px(p.x - 1, p.y - 1, ramp[5]);
    P.px(p.x + 1, p.y - 1, ramp[4]);
    P.px(p.x, p.y + 1, ramp[1]);
  }

  function shoe(p, ramp, dir) {
    // Sandal with sole, toe cap and strap, toe toward facing.
    P.poly([
      [p.x - 5 * dir, p.y - 5], [p.x + 9 * dir, p.y - 5],
      [p.x + 13 * dir, p.y - 2], [p.x + 13 * dir, p.y],
      [p.x - 5 * dir, p.y],
    ], ramp[2]);
    P.polyOutline([
      [p.x - 5 * dir, p.y - 5], [p.x + 9 * dir, p.y - 5],
      [p.x + 13 * dir, p.y - 2], [p.x + 13 * dir, p.y],
      [p.x - 5 * dir, p.y],
    ], OUT);
    P.line(p.x - 5 * dir, p.y, p.x + 13 * dir, p.y, ramp[1]);
    P.line(p.x + 2 * dir, p.y - 5, p.x + 9 * dir, p.y - 5, ramp[4]);
    P.px(p.x + 11 * dir, p.y - 2, ramp[5]);
  }

  function drawFighter(f) {
    const ramp = f.def.ramp;
    const c = f.def.colors;
    const dir = f.facing;
    const ko = f.state === STATE.KO || (f.state === STATE.KNOCKDOWN && f.hp <= 0);
    const down = f.state === STATE.KNOCKDOWN;
    const lx = Math.round(f.x / 2);
    const feetY = LOW_GROUND - Math.round(f.y / 2);

    const shadowScale = Math.max(0.35, 1 - f.y / 260);
    // Cast shadow falls toward the camera (sun low behind the
    // arena): a wide soft ellipse below the feet, then the
    // contact shadow darkest right at the feet.
    P.ellipse(lx, LOW_GROUND + 7, Math.round(f.def.width / 2 * (ko || down ? 2.1 : 1.25) * shadowScale), Math.max(1, Math.round(3 * shadowScale)), '#150a24');
    P.ellipse(lx, LOW_GROUND + 2, Math.round(f.def.width / 2 * (ko || down ? 1.9 : 1.05) * shadowScale), Math.max(1, Math.round(2.5 * shadowScale)), '#0d0616');
    P.ellipse(lx, LOW_GROUND + 2, Math.round(f.def.width / 2 * (ko || down ? 1.3 : 0.7) * shadowScale), 1, '#1d1230');
    // Sun reflection streak on the semi-polished floor.
    if (!ko && !down) {
      P.ditherRect(lx - Math.round(f.def.width / 4), LOW_GROUND + 4, Math.round(f.def.width / 2), 9, f.def.ramp.clothMain[1], 0.33);
    }

    const flashWhite = f.flash > 0;
    const lift = (r) => [r[5], r[5], r[5], r[5], r[5], r[5]];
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
    const pw = Math.round((seg.waistHalf + 8) / 2);
    const cw = Math.round((seg.chestHalf + 10) / 2);

    // Back arm and leg (darker tones, slightly slimmer).
    segDraw(w(armB.sh), w(armB.el), 4.2, 3.4, main, 2);
    segDraw(w(armB.el), w(armB.wr), 3.2, 2.5, skin, 2);
    segPart(w(armB.el), w(armB.wr), 0.72, 0.95, 3.2, 3.0, light[2]);
    fist(w(armB.wr), skin);
    segDraw(w(legB.hip), w(legB.knee), 6.2, 4.6, pants, 2);
    segDraw(w(legB.knee), w(legB.ank), 4.6, 3.2, pants, 2);
    segPart(w(legB.knee), w(legB.ank), 0.68, 1.0, 3.4, 4.8, pants[2]);
    shoe(w(legB.ank), ramp.wood, dir);

    // Torso: tapered hexagon, wide chest curving to a narrow
    // waist, lit front half, shadow back edge, hard outline.
    const pelvisW = w(pelvis);
    const chestW = w(chest);
    const cwT = cw + 1;
    const midY = Math.round(lerp(chestW.y, pelvisW.y, 0.58));
    const midX = Math.round(lerp(chestW.x, pelvisW.x, 0.58));
    const mw = Math.max(10, pw - 1);
    const torsoPts = [
      [chestW.x - dir * cwT, chestW.y],
      [chestW.x + dir * cwT, chestW.y],
      [midX + dir * mw, midY],
      [pelvisW.x + dir * (pw + 1), pelvisW.y + 1],
      [pelvisW.x - dir * (pw + 1), pelvisW.y + 1],
      [midX - dir * mw, midY],
    ];
    P.poly(torsoPts, main[3]);
    // Lit front half (facing side).
    P.poly([
      [chestW.x, chestW.y], torsoPts[1], torsoPts[2], torsoPts[3],
      [pelvisW.x, pelvisW.y + 1], [midX, midY],
    ], main[4]);
    // Shadow strip on the back edge with a deep core inset.
    P.poly([
      torsoPts[0], [chestW.x - dir * (cwT - 4), chestW.y],
      [midX - dir * (mw - 3), midY], [pelvisW.x - dir * (pw - 2), pelvisW.y + 1], torsoPts[4], torsoPts[5],
    ], main[2]);
    P.poly([
      torsoPts[0], [chestW.x - dir * (cwT - 2), chestW.y],
      [midX - dir * (mw - 1), midY], [pelvisW.x - dir * pw, pelvisW.y + 1], torsoPts[4], torsoPts[5],
    ], main[1]);
    P.polyOutline(torsoPts, OUT);
    // Shoulder caps at the real shoulder joints so arms grow
    // out of the torso, not beside it.
    const shB = w(armB.sh);
    const shF = w(armF.sh);
    P.disc(shB.x, shB.y, 6, OUT);
    P.disc(shB.x, shB.y, 4, main[3]);
    P.disc(shF.x, shF.y, 6, OUT);
    P.disc(shF.x, shF.y, 4, main[4]);
    P.px(shF.x + dir * 2, shF.y - 3, main[5]);
    // Warm rim light on the back edge (sun behind the arena)
    // and a light line down the front edge.
    P.line(chestW.x - dir * cwT, chestW.y, midX - dir * mw, midY, RIM);
    P.line(midX - dir * mw, midY, pelvisW.x - dir * (pw + 1), pelvisW.y + 1, RIM);
    P.line(chestW.x + dir * cwT, chestW.y, midX + dir * mw, midY, main[5]);
    P.line(midX + dir * mw, midY, pelvisW.x + dir * (pw + 1), pelvisW.y + 1, main[4]);

    if (rig.bulky) {
      // Layered pauldrons, chest plate with ridge, three
      // tapered armour bands, tassets with trim.
      for (const shP of [shB, shF]) {
        P.disc(shP.x, shP.y, 9, OUT);
        P.disc(shP.x, shP.y, 7, metal[2]);
        P.disc(shP.x, shP.y - 2, 5, metal[3]);
        P.px(shP.x - 2, shP.y - 4, metal[5]);
        P.px(shP.x + 2, shP.y - 3, metal[4]);
        P.px(shP.x - 6, shP.y + 2, RIM);
      }
      // Chest plate inset with a hard specular streak.
      const plateTop = chestW.y + 4;
      const plateBot = Math.round(lerp(chestW.y, pelvisW.y, 0.38));
      P.poly([
        [chestW.x - dir * (cwT - 8), plateTop], [chestW.x + dir * (cwT - 8), plateTop],
        [midX + dir * (mw - 6), plateBot], [midX - dir * (mw - 6), plateBot],
      ], metal[2]);
      P.polyOutline([
        [chestW.x - dir * (cwT - 8), plateTop], [chestW.x + dir * (cwT - 8), plateTop],
        [midX + dir * (mw - 6), plateBot], [midX - dir * (mw - 6), plateBot],
      ], metal[1]);
      P.line(chestW.x, plateTop + 1, midX, plateBot - 1, metal[3]);
      P.line(chestW.x - dir * 8, plateTop + 6, chestW.x - dir * 3, plateTop + 9, metal[3]);
      P.line(chestW.x + dir * 8, plateTop + 6, chestW.x + dir * 3, plateTop + 9, metal[5]);
      // Red clan rune on the chest plate.
      P.line(chestW.x - dir * 4, plateTop + 10, chestW.x + dir * 4, plateTop + 10, c.accent);
      P.line(chestW.x, plateTop + 8, chestW.x, plateTop + 14, c.accent);
      P.px(chestW.x, plateTop + 11, c.accent);
      // Long braided beard flowing over the plate to the belt.
      const bTop = chestW.y - 14;
      const bBot = pelvisW.y - 2;
      const beardPts = [
        [chestW.x - dir * 12, bTop], [chestW.x + dir * 12, bTop],
        [chestW.x + dir * 8, bBot], [chestW.x, bBot + 8], [chestW.x - dir * 8, bBot],
      ];
      P.poly(beardPts, ramp.hair[2]);
      P.poly([
        [chestW.x, bTop], beardPts[1], beardPts[2], beardPts[3],
      ], ramp.hair[3]);
      P.polyOutline(beardPts, ramp.hair[0]);
      for (let i = 0; i < 4; i++) {
        const by = Math.round(lerp(bTop + 8, bBot - 4, i / 3));
        P.line(chestW.x - dir * 7, by, chestW.x + dir * 7, by + 3, ramp.hair[1]);
        P.line(chestW.x - dir * 7, by + 3, chestW.x + dir * 7, by, ramp.hair[4]);
      }
      P.rect(chestW.x - 2, bBot - 2, 5, 4, metal[3]);
      P.px(chestW.x, bBot, metal[5]);
      for (let i = 0; i < 3; i++) {
        const k0 = 0.44 + i * 0.17;
        const k1 = k0 + 0.165;
        const cx0 = Math.round(lerp(chestW.x, pelvisW.x, k0));
        const cy0 = Math.round(lerp(chestW.y, pelvisW.y, k0));
        const cx1 = Math.round(lerp(chestW.x, pelvisW.x, k1));
        const cy1 = Math.round(lerp(chestW.y, pelvisW.y, k1));
        const w0 = Math.round(lerp(cwT, pw + 1, k0)) - 2;
        const w1 = Math.round(lerp(cwT, pw + 1, k1)) - 2;
        P.poly([
          [cx0 - dir * w0, cy0], [cx0 + dir * w0, cy0],
          [cx1 + dir * w1, cy1], [cx1 - dir * w1, cy1],
        ], i % 2 ? metal[1] : metal[2]);
        P.line(cx0 - dir * (w0 - 1), cy0 + 1, cx0 + dir * (w0 - 1), cy0 + 1, i === 1 ? c.trim : metal[3]);
        P.line(cx1 - dir * (w1 - 1), cy1 - 1, cx1 + dir * (w1 - 1), cy1 - 1, metal[1]);
      }
      for (const sgn of [-1, 0, 1]) {
        const tx = pelvisW.x + sgn * 8;
        P.poly([
          [tx - 5, pelvisW.y + 1], [tx + 5, pelvisW.y + 1],
          [tx + 3 + sway, pelvisW.y + 13], [tx - 3 + sway, pelvisW.y + 13],
        ], metal[2]);
        P.polyOutline([
          [tx - 5, pelvisW.y + 1], [tx + 5, pelvisW.y + 1],
          [tx + 3 + sway, pelvisW.y + 13], [tx - 3 + sway, pelvisW.y + 13],
        ], OUT);
        P.line(tx - 3 + sway, pelvisW.y + 11, tx + 3 + sway, pelvisW.y + 11, c.trim);
      }
    } else {
      // Wizard robe: gold-trim V collar over the chest, long
      // beard flowing over the robe front, wide robe skirt
      // flaring to the ankles with fold lines and a gold hem.
      const chestMidY = Math.round(lerp(chestW.y, pelvisW.y, 0.34));
      P.line(chestW.x - dir * 9, chestW.y + 1, chestW.x + dir * 1, chestMidY, c.trim);
      P.line(chestW.x + dir * 9, chestW.y + 1, chestW.x + dir * 1, chestMidY, c.trim);
      P.line(chestW.x - dir * 7, chestW.y + 3, chestW.x + dir * 1, chestMidY - 2, light[3]);
      P.line(chestW.x + dir * 7, chestW.y + 3, chestW.x + dir * 1, chestMidY - 2, light[3]);
      // Long grey beard over the chest, tapering to a point.
      const beardPts = [
        [chestW.x - dir * 10, chestW.y - 16], [chestW.x + dir * 10, chestW.y - 16],
        [chestW.x + dir * 7, chestMidY + 6], [chestW.x + dir * 1, chestMidY + 16],
        [chestW.x - dir * 6, chestMidY + 6],
      ];
      P.poly(beardPts, ramp.hair[3]);
      P.poly([
        [chestW.x, chestW.y - 16], beardPts[1], beardPts[2], beardPts[3],
      ], ramp.hair[4]);
      P.polyOutline(beardPts, ramp.hair[1]);
      P.line(chestW.x - dir * 4, chestW.y - 10, chestW.x - dir * 2, chestMidY + 8, ramp.hair[2]);
      P.line(chestW.x + dir * 4, chestW.y - 10, chestW.x + dir * 2, chestMidY + 8, ramp.hair[2]);
      P.px(chestW.x + dir * 1, chestMidY + 14, ramp.hair[5]);
      // Robe skirt to the ankles.
      const hemY = Math.round(lerp(pelvisW.y, feetY, 0.78));
      const robe = [
        [pelvisW.x - pw, pelvisW.y], [pelvisW.x + pw, pelvisW.y],
        [pelvisW.x + pw + 7 + sway, hemY], [pelvisW.x - pw - 7 + sway, hemY],
      ];
      P.poly(robe, main[2]);
      P.poly([
        [pelvisW.x, pelvisW.y], robe[1], robe[2], [pelvisW.x + sway, hemY],
      ], main[3]);
      P.polyOutline(robe, OUT);
      for (const fx of [-9, -3, 3, 9]) P.line(pelvisW.x + fx, pelvisW.y + 3, pelvisW.x + fx + sway, hemY - 3, main[1]);
      P.line(pelvisW.x - pw - 6 + sway, hemY - 2, pelvisW.x + pw + 6 + sway, hemY - 2, c.trim);
      P.line(pelvisW.x - pw - 6 + sway, hemY - 4, pelvisW.x + pw + 6 + sway, hemY - 4, main[4]);
      // Gem clasp at the belt.
      P.poly([
        [pelvisW.x, pelvisW.y - 6], [pelvisW.x + 5, pelvisW.y - 1],
        [pelvisW.x, pelvisW.y + 4], [pelvisW.x - 5, pelvisW.y - 1],
      ], c.accent);
      P.px(pelvisW.x, pelvisW.y - 2, '#ffffff');
    }
    // Belt and buckle.
    P.poly([
      [pelvisW.x - pw - 1, pelvisW.y - 2], [pelvisW.x + pw + 1, pelvisW.y - 2],
      [pelvisW.x + pw + 1, pelvisW.y + 2], [pelvisW.x - pw - 1, pelvisW.y + 2],
    ], ramp.wood[2]);
    P.rect(pelvisW.x - 3, pelvisW.y - 2, 6, 4, c.trim);
    P.px(pelvisW.x, pelvisW.y, ramp.wood[1]);
    // Neck: thick segment from chest up into the head disc so
    // the head never floats.
    const headW = w(head);
    segDraw(chestW, { x: headW.x, y: headW.y + 7 }, 4.8, 4.2, skin, 2);

    // Front leg: thigh, shin, pant flare at the ankle.
    segDraw(w(legF.hip), w(legF.knee), 7.0, 5.0, pants, 3);
    segDraw(w(legF.knee), w(legF.ank), 5.0, 3.6, pants, 3);
    segPart(w(legF.knee), w(legF.ank), 0.68, 1.0, 3.8, 5.4, pants[3]);
    shoe(w(legF.ank), ramp.wood, dir);
    const move = f.state === STATE.ATTACK ? f.attack : null;
    const active = move && f.stateT >= move.startup && f.stateT < move.startup + move.active;
    if (move && move.id === 'kick' && active) {
      const hipW = w(legF.hip);
      for (let a = -0.6; a <= 0.3; a += 0.12) {
        P.px(hipW.x + dir * Math.round(Math.cos(a) * 42), hipW.y + Math.round(Math.sin(a) * 42), '#fff6dc');
      }
    }

    // Head.
    drawHead(f, w(head), skin, ramp, c, sway);

    // Front arm: sleeved upper arm, skin forearm, cuff at wrist.
    segDraw(w(armF.sh), w(armF.el), 4.6, 3.6, main, 3);
    segPart(w(armF.sh), w(armF.el), 0.78, 1.0, 3.6, 3.4, main[4]);
    segDraw(w(armF.el), w(armF.wr), 3.4, 2.6, skin, 3);
    segPart(w(armF.el), w(armF.wr), 0.72, 0.95, 3.4, 3.2, light[3]);
    if (f.blocking || f.state === STATE.BLOCKSTUN) {
      P.ellipseOutline(chestW.x + dir * 22, chestW.y + 14, 8, 28, '#b4f5ff');
      P.ellipse(chestW.x + dir * 22, chestW.y + 14, 6, 24, '#2a7d94');
      P.ellipseOutline(chestW.x + dir * 22, chestW.y + 14, 6, 24, '#4fd8e8');
    }
    drawWeapon(f, ramp, c, w(armF.wr), armF.a2, active, sway);
    fist(w(armF.wr), skin, true);

    if (f.showName) namePlates.push(f);
  }

  function drawHead(f, head, skin, ramp, c, sway) {
    const { x, y } = head;
    const r = f.def.build === 'short' ? 16 : 12;
    const dir = f.facing;
    const hurt = f.state === STATE.HITSTUN;
    // Face: skull disc, jaw shadow, ear, cheek light, warm rim
    // along the top-back of the skull.
    P.disc(x, y, r + 1, OUT);
    P.disc(x, y, r, skin[3]);
    P.disc(x - dir * 6, y + 6, 6, skin[2]);
    P.disc(x + dir * 6, y + 4, 4, skin[4]);
    P.disc(x - dir * 10, y + 1, 3, skin[2]);
    P.px(x - dir * 10, y + 1, skin[1]);
    for (let a = -2.4; a <= -0.9; a += 0.22) {
      P.px(x + Math.round(Math.cos(a) * (r + 1)) * dir, y + Math.round(Math.sin(a) * (r + 1)), RIM);
    }
    // Eye with white, pupil and glint; angled brow; nose; mouth.
    P.rect(x + dir * 4, y - 2, 5, 4, '#ffffff');
    P.rect(x + dir * 7, y - 2, 3, 4, '#160f20');
    P.px(x + dir * 5, y - 1, '#ffffff');
    P.line(x + dir * 3, y - 6 + (hurt ? 2 : 0), x + dir * 9, y - 7 + (hurt ? 1 : 0), '#160f20');
    P.line(x + dir * 10, y + 1, x + dir * 9, y + 4, skin[1]);
    if (hurt) {
      P.line(x + dir * 5, y + 10, x + dir * 9, y + 8, '#160f20');
      P.line(x + dir * 5, y + 8, x + dir * 9, y + 10, '#160f20');
    } else {
      P.line(x + dir * 5, y + 9, x + dir * 9, y + 9, '#160f20');
      P.px(x + dir * 10, y + 8, '#160f20');
    }
    if (f.id === 'wizard') {
      // Pointed wizard hat: wide brim, tall cone bent at the
      // tip, gold band, grey hair and beard framing the face.
      P.poly([
        [x - r - 8, y - 3], [x - r - 2, y - 8], [x + r + 2, y - 8], [x + r + 8, y - 3],
        [x + r + 2, y - 1], [x - r - 2, y - 1],
      ], ramp.clothMain[2]);
      P.polyOutline([
        [x - r - 8, y - 3], [x - r - 2, y - 8], [x + r + 2, y - 8], [x + r + 8, y - 3],
        [x + r + 2, y - 1], [x - r - 2, y - 1],
      ], OUT);
      P.poly([
        [x - r + 1, y - 7], [x - 3, y - r - 14], [x - dir * 6, y - r - 22],
        [x + dir * 3, y - r - 20], [x + 5, y - r - 12], [x + r - 1, y - 7],
      ], ramp.clothMain[3]);
      P.poly([
        [x, y - 7], [x - 2, y - r - 13], [x + dir * 2, y - r - 19], [x + 5, y - r - 12], [x + r - 1, y - 7],
      ], ramp.clothMain[4]);
      P.polyOutline([
        [x - r + 1, y - 7], [x - 3, y - r - 14], [x - dir * 6, y - r - 22],
        [x + dir * 3, y - r - 20], [x + 5, y - r - 12], [x + r - 1, y - 7],
      ], OUT);
      P.rect(x - r + 1, y - 9, r * 2 - 1, 3, c.trim);
      P.px(x + dir * 6, y - 8, '#fff3c4');
      P.px(x - dir * 4, y - r - 16, ramp.clothMain[5]);
      // Grey side hair and moustache over the mouth line.
      P.rect(x - dir * r - 1, y - 1, 4, 9, ramp.hair[3]);
      P.poly([
        [x + dir * 2, y + 6], [x + dir * 11, y + 6], [x + dir * 10, y + 11], [x + dir * 3, y + 10],
      ], ramp.hair[3]);
      P.line(x + dir * 3, y + 8, x + dir * 10, y + 8, ramp.hair[2]);
      // Glowing arcane eye.
      P.px(x + dir * 8, y - 1, c.accent);
      P.px(x + dir * 5, y - 1, '#ffffff');
    } else {
      // Helmet: dome with ridge, tall crest, trim band,
      // tapered cheek guards with rivets, metal shine.
      P.disc(x, y - 4, r + 2, OUT);
      P.disc(x, y - 4, r + 1, ramp.metal[3]);
      P.rect(x - r - 1, y - 1, (r + 1) * 2, r + 2, skin[3]);
      P.disc(x, y, r, skin[3]);
      P.disc(x - dir * 6, y + 6, 6, skin[2]);
      P.rect(x + dir * 4, y - 2, 5, 4, '#ffffff');
      P.rect(x + dir * 7, y - 2, 3, 4, '#160f20');
      P.px(x + dir * 5, y - 1, '#ffffff');
      P.line(x + dir * 3, y - 6, x + dir * 9, y - 7, '#160f20');
      P.line(x + dir * 10, y + 1, x + dir * 9, y + 4, skin[1]);
      P.line(x + dir * 5, y + 9, x + dir * 9, y + 9, '#160f20');
      // Dome shading + ridge + hard specular streak.
      P.disc(x - dir * 6, y - 8, 6, ramp.metal[2]);
      P.line(x - dir * 10, y - 10, x + dir * 8, y - 13, ramp.metal[4]);
      P.px(x + dir * 2, y - 12, ramp.metal[5]);
      P.px(x + dir * 4, y - 10, ramp.metal[5]);
      P.px(x - dir * 12, y - 6, RIM);
      P.rect(x - r - 2, y - 3, (r + 2) * 2, 3, c.trim);
      P.rect(x - r - 2, y - 3, (r + 2) * 2, 1, '#dffbff');
      // Crest: red plume mohawk along the dome, brow gem,
      // big nose and beard sides framing the jaw.
      P.poly([
        [x - 3, y - r - 11], [x + 3, y - r - 11], [x + 3, y - r - 1], [x - 3, y - r - 1],
      ], c.accent);
      P.line(x - 1, y - r - 10, x - 1, y - r - 2, '#ff7a52');
      P.poly([
        [x + dir * 1, y - 8], [x + dir * 5, y - 4], [x + dir * 1, y], [x - dir * 3, y - 4],
      ], c.accent);
      P.px(x + dir * 1, y - 5, '#ffb08a');
      P.disc(x + dir * 9, y + 4, 3, skin[4]);
      P.px(x + dir * 10, y + 3, skin[5]);
      P.rect(x - r + 1, y + 6, 5, 10, ramp.hair[2]);
      P.rect(x + r - 5, y + 6, 5, 10, ramp.hair[2]);
      P.poly([
        [x + dir * 2, y + 7], [x + dir * 12, y + 7], [x + dir * 11, y + 12], [x + dir * 3, y + 11],
      ], ramp.hair[3]);
      P.line(x + dir * 3, y + 9, x + dir * 11, y + 9, ramp.hair[1]);
      P.polyOutline([
        [x - 3, y - r - 9], [x + 3, y - r - 9], [x + 3, y - r - 1], [x - 3, y - r - 1],
      ], OUT);
      P.line(x, y - r - 8, x, y - r - 2, c.trim);
      // Cheek guards.
      for (const sgn of [-1, 1]) {
        const gx = x + sgn * (r - 1);
        P.poly([
          [gx - 3, y - 1], [gx + 3, y - 1],
          [gx + 2, y + 11], [gx - 2, y + 11],
        ], ramp.metal[2]);
        P.polyOutline([
          [gx - 3, y - 1], [gx + 3, y - 1],
          [gx + 2, y + 11], [gx - 2, y + 11],
        ], OUT);
        P.px(gx, y + 3, ramp.metal[5]);
        P.px(gx, y + 8, ramp.metal[1]);
      }
    }
  }

  function drawDownBody(f, ramp, c, skin, main, pants, metal, flashWhite) {
    const dir = f.facing;
    const lx = Math.round(f.x / 2);
    const gy = LOW_GROUND;
    const S = 1.9;
    const X = (n) => Math.round(lx + dir * n * S);
    const Y = (n) => Math.round(gy + n * S);
    const dseg = (x1, y1, x2, y2, wA, wB, r, tone) => segDraw({ x: X(x1), y: Y(y1) }, { x: X(x2), y: Y(y2) }, wA, wB, r, tone);
    dseg(-16, -8, -34, -6, 5.4, 3.8, pants, 2);
    dseg(-34, -6, -50, -4, 4.0, 2.8, pants, 3);
    shoe({ x: X(-52), y: Y(-1) }, ramp.wood, -dir);
    dseg(-14, -12, -30, -12, 6.0, 4.2, pants, 3);
    dseg(-30, -12, -46, -10, 4.4, 3.0, pants, 3);
    shoe({ x: X(-48), y: Y(-4) }, ramp.wood, -dir);
    P.poly([[X(-20), Y(-15)], [X(18), Y(-17)], [X(20), Y(-5)], [X(-18), Y(-4)]], main[3]);
    P.poly([[X(-20), Y(-16)], [X(18), Y(-16)], [X(18), Y(-12)], [X(-18), Y(-12)]], main[4]);
    if (f.id === 'dwarf') {
      P.poly([[X(-8), Y(-16)], [X(14), Y(-16)], [X(14), Y(-6)], [X(-8), Y(-6)]], metal[2]);
      P.line(X(-8), Y(-12), X(14), Y(-12), c.trim);
      P.poly([[X(6), Y(-16)], [X(18), Y(-14)], [X(18), Y(-6)], [X(6), Y(-6)]], ramp.hair[2]);
    } else {
      P.poly([[X(-10), Y(-16)], [X(10), Y(-16)], [X(10), Y(-10)], [X(-10), Y(-10)]], ramp.clothLight[2]);
      P.poly([[X(8), Y(-16)], [X(20), Y(-14)], [X(20), Y(-8)], [X(8), Y(-8)]], ramp.hair[3]);
    }
    dseg(12, -14, 24, -8, 4.2, 3.2, main, 2);
    dseg(24, -8, 34, -10, 3.0, 2.4, skin, 3);
    fist({ x: X(36), y: Y(-5) }, skin);
    const hx = X(30);
    const hy = Y(-5);
    P.disc(hx, hy, 13, OUT);
    P.disc(hx, hy, 11, skin[3]);
    P.line(hx + 3, hy - 3, hx + 8, hy + 3, '#160f20');
    P.line(hx + 8, hy - 3, hx + 3, hy + 3, '#160f20');
    if (f.id === 'wizard') {
      P.poly([[hx - 14, hy - 8], [hx + 14, hy - 8], [hx + 4, hy - 20], [hx - 6, hy - 22]], main[3]);
      P.rect(hx - 11, hy - 11, 22, 4, main[4]);
    } else {
      P.disc(hx, hy - 3, 11, metal[3]);
      P.rect(hx - 11, hy - 3, 22, 5, skin[3]);
      P.rect(hx - 2, hy - 16, 5, 5, c.accent);
    }
    drawWeapon(f, ramp, c, { x: X(36), y: Y(-5) }, Math.PI / 2, false, 0, true);
    void flashWhite;
  }

  // Slash crescent: the 2.5D swing trail. Three nested arc
  // bands (accent outer, light mid, white core) sweeping from
  // the hand in the facing direction.
  function slashArc(cx, cy, dir, radius, accent, light) {
    const band = (r0, r1, color) => {
      const pts = [];
      for (let a = -1.15; a <= 0.55; a += 0.14) {
        pts.push([cx + dir * Math.round(Math.cos(a) * r1), cy + Math.round(Math.sin(a) * r1)]);
      }
      for (let a = 0.55; a >= -1.15; a -= 0.14) {
        pts.push([cx + dir * Math.round(Math.cos(a) * r0), cy + Math.round(Math.sin(a) * r0)]);
      }
      P.poly(pts, color);
    };
    band(radius - 12, radius, accent);
    band(radius - 8, radius - 3, light);
    band(radius - 5, radius - 4, '#ffffff');
  }

  function drawWeapon(f, ramp, c, handPos, foreAngle, active, sway, dropped = false) {
    const dir = f.facing;
    if (f.id === 'wizard') {
      // Arcane staff: long gnarled shaft held upright at rest,
      // gold claw holding a glowing cyan orb. Swings forward
      // on attacks with a cyan slash trail and rune ring.
      let angle = dropped ? 0.1 : foreAngle - Math.PI / 2 + 0.15;
      if (!dropped && f.state === STATE.WIN) angle = -1.5;
      else if (!dropped && !active) angle = -1.25;
      else if (!dropped) angle = Math.max(-1.1, Math.min(0.55, angle));
      const dx = Math.cos(angle) * dir;
      const dy = Math.sin(angle);
      const at = (t, off = 0) => ({
        x: Math.round(handPos.x + dx * t - dy * off),
        y: Math.round(handPos.y + dy * t + dx * dir * off),
      });
      if (active) {
        slashArc(handPos.x + dx * 30, handPos.y + dy * 30, dir, 34, '#1c7d94', '#4fd8e8');
        const ringC = at(58, 0);
        P.ellipseOutline(ringC.x, ringC.y, 12, 12, '#4fd8e8');
        P.ellipseOutline(ringC.x, ringC.y, 8, 8, '#aef4ff');
        for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
          P.px(ringC.x + Math.round(Math.cos(a) * 10), ringC.y + Math.round(Math.sin(a) * 10), '#ffffff');
        }
      }
      const butt = at(-34, 0); const top = at(52, 0);
      P.thickLine(butt.x, butt.y, top.x, top.y, 2, ramp.wood[2]);
      P.line(butt.x, butt.y - 1, top.x, top.y - 1, ramp.wood[4]);
      const knot = at(18, 0);
      P.px(knot.x, knot.y, ramp.wood[0]);
      const wrap = at(-4, 0);
      P.rect(wrap.x - 2, wrap.y - 2, 5, 5, c.trim);
      // Gold claw + glowing orb.
      const orb = at(58, 0);
      for (const sgn of [-1, 1]) {
        const claw = at(52, sgn * 6);
        P.line(claw.x, claw.y, orb.x, orb.y, c.trim);
      }
      P.ditherDisc(orb.x, orb.y, 11, '#1c7d94', 0.33);
      P.disc(orb.x, orb.y, 7, c.accent);
      P.disc(orb.x - 1, orb.y - 1, 4, '#aef4ff');
      P.px(orb.x - 2, orb.y - 3, '#ffffff');
      P.px(orb.x + 3, orb.y + 2, '#dffbff');
      if (active) { P.px(orb.x, orb.y, '#ffffff'); P.px(orb.x, orb.y - 8, '#ffffff'); P.px(orb.x - 8, orb.y, '#aef4ff'); P.px(orb.x + 8, orb.y, '#aef4ff'); }
    } else {
      let angle = dropped ? 0.05 : foreAngle - Math.PI / 2 + 0.1;
      if (!dropped && f.state === STATE.WIN) angle = -1.35;
      else if (!dropped && !active) angle = -0.5;
      else if (!dropped) angle = Math.max(-0.6, Math.min(0.85, angle));
      const dx = Math.cos(angle) * dir;
      const dy = Math.sin(angle);
      const at = (t, off = 0) => ({
        x: Math.round(handPos.x + dx * t - dy * off),
        y: Math.round(handPos.y + dy * t + dx * dir * off),
      });
      if (active) {
        slashArc(handPos.x + dx * 30, handPos.y + dy * 30, dir, 48, '#8c2f22', '#ffb03a');
        const s0 = at(36, -5); const s1 = at(66, -5);
        P.line(s0.x, s0.y, s1.x, s1.y, '#fff6dc');
      }
      // Warhammer: thick wooden haft, huge steel block head
      // with gold bands and a red clan rune.
      const butt = at(-16, 0); const headBase = at(40, 0);
      P.thickLine(butt.x, butt.y, headBase.x, headBase.y, 3, ramp.wood[2]);
      P.line(butt.x, butt.y - 2, headBase.x, headBase.y - 2, ramp.wood[4]);
      const grip = at(2, 0);
      P.rect(grip.x - 3, grip.y - 3, 6, 6, ramp.wood[0]);
      const headPts = [at(36, -13), at(60, -13), at(65, -7), at(65, 7), at(60, 13), at(36, 13), at(32, 7), at(32, -7)];
      P.poly(headPts.map((p) => [p.x, p.y]), ramp.metal[2]);
      const headHi = [at(38, -13), at(58, -13), at(62, -8), at(40, -8)];
      P.poly(headHi.map((p) => [p.x, p.y]), ramp.metal[3]);
      P.polyOutline(headPts.map((p) => [p.x, p.y]), ramp.metal[0]);
      const band0 = at(42, -11); const band1 = at(42, 11);
      P.line(band0.x, band0.y, band1.x, band1.y, c.trim);
      const band2 = at(56, -11); const band3 = at(56, 11);
      P.line(band2.x, band2.y, band3.x, band3.y, ramp.metal[1]);
      const face = at(49, 0);
      P.line(face.x - 4, face.y, face.x + 4, face.y, c.accent);
      P.line(face.x, face.y - 4, face.x, face.y + 4, c.accent);
      P.px(face.x, face.y, '#ffb08a');
      const glint = at(60, -5);
      P.px(glint.x, glint.y, ramp.metal[5]);
      if (active) { const tip = at(62, 0); P.px(tip.x, tip.y, '#ffffff'); P.px(tip.x, tip.y - 1, '#fff6dc'); }
    }
  }

  function drawProjectiles(game) {
    for (const p of game.projectiles) {
      const color = p.owner === 0 ? '#ffb03a' : '#4fd8e8';
      const core = p.owner === 0 ? '#ffe9a8' : '#dffbff';
      const dark = p.owner === 0 ? '#8a4a12' : '#1c7d94';
      const x = Math.round(p.x / 2);
      const y = Math.round(p.y / 2);
      const r = Math.max(3, Math.round(p.size / 2));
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
      const x = Math.round(s.x / 2);
      const y = Math.round(s.y / 2);
      if (s.life > s.maxLife * 0.35) P.rect(x, y, 2, 1, s.color);
      else P.px(x, y, s.color);
    }
    for (const r of game.rings) {
      P.ellipseOutline(Math.round(r.x / 2), Math.round(r.y / 2), Math.max(1, Math.round(r.radius / 2)), Math.max(1, Math.round(r.radius * 0.72 / 2)), r.color);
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
      OP.poly([[1, 18], [3, 12], [15, 12], [17, 18]], ramp.clothMain[3]);
      OP.disc(9, 8, 5, OUT);
      OP.disc(9, 8, 4, ramp.skin[3]);
      OP.disc(7, 10, 2, ramp.skin[2]);
      OP.px(11, 8, '#ffffff');
      OP.px(12, 8, '#160f20');
      OP.line(10, 6, 13, 6, '#160f20');
      OP.px(11, 11, '#160f20');
      OP.px(5, 5, RIM);
      if (f.id === 'wizard') {
        OP.poly([[2, 7], [4, 6], [14, 6], [16, 7], [14, 8], [4, 8]], ramp.clothMain[2]);
        OP.poly([[5, 6], [8, 0], [11, 1], [13, 6]], ramp.clothMain[3]);
        OP.rect(5, 5, 9, 1, c.trim);
        OP.poly([[6, 11], [12, 11], [11, 16], [9, 17], [7, 16]], ramp.hair[3]);
        OP.px(11, 8, c.accent);
      } else {
        OP.disc(9, 7, 5, ramp.metal[3]);
        OP.rect(4, 8, 11, 5, ramp.skin[3]);
        OP.px(11, 8, '#ffffff');
        OP.px(12, 8, '#160f20');
        OP.rect(4, 7, 11, 1, c.trim);
        OP.rect(8, 0, 2, 3, c.accent);
        OP.rect(3, 8, 2, 4, ramp.metal[2]);
        OP.rect(13, 8, 2, 4, ramp.metal[2]);
        OP.px(7, 4, ramp.metal[5]);
        OP.poly([[5, 11], [13, 11], [12, 16], [9, 17], [6, 16]], ramp.hair[2]);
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
    healthBar(a, 24, 20, 520, false, game.frame);
    healthBar(b, FIELD.width - 24 - 520, 20, 520, true, game.frame);
    meterBar(a, 24, FIELD.height - 72, 400, false, game.frame);
    meterBar(b, FIELD.width - 24 - 400, FIELD.height - 72, 400, true, game.frame);

    // Timer plate (SFIV pattern, upgraded): dark angled plate
    // with gold frame at top centre, ROUND label above the
    // number, win pips below.
    const tcx = FIELD.width / 2;
    const tw = 128;
    const th = 96;
    const tx = tcx - tw / 2;
    const ty = 8;
    const plate = [[tx + 14, ty], [tx + tw - 14, ty], [tx + tw, ty + th - 18], [tx + tw - 14, ty + th], [tx + 14, ty + th], [tx, ty + th - 18]];
    const traceP = (pts, off) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0] + off, pts[0][1] + off);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] + off, pts[i][1] + off);
      ctx.closePath();
    };
    ctx.fillStyle = 'rgba(6, 3, 12, 0.85)';
    traceP(plate, 5);
    ctx.fill();
    ctx.save();
    ctx.shadowColor = '#ffd166';
    ctx.shadowBlur = 12;
    ctx.fillStyle = 'rgba(12, 8, 24, 0.96)';
    traceP(plate, 0);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    traceP(plate, 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 246, 232, 0.3)';
    ctx.lineWidth = 1;
    traceP(plate.map(([px, py]) => [tcx + (px - tcx) * 0.88, ty + th / 2 + (py - ty - th / 2) * 0.82]), 0);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `bold 13px ${FONT_UI}`;
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`ROUND ${game.round}`, tcx, ty + 24);
    ctx.font = `bold 56px ${FONT}`;
    ctx.fillStyle = game.timer <= 10 ? '#ff6b6b' : STAGE_COLORS.text;
    ctx.fillText(String(Math.max(0, Math.ceil(game.timer))), tcx, ty + 78);
    ctx.textAlign = 'left';

    comboCounter(a, 36, 236, false);
    comboCounter(b, FIELD.width - 36, 236, true);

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
    const barH = 32;
    const skew = 16;
    const port = 96;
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
    // Metallic stepped gradient: four hard bands, specular top.
    ctx.globalAlpha = pulse;
    const bands = low ? ['#ffb0a0', '#ff7b6b', STAGE_COLORS.hpLow, '#a81f1f'] : ['#fff3a8', '#ffe66d', STAGE_COLORS.hpFull, STAGE_COLORS.hpFullDark];
    const fillX = flip ? barX + barW - hpW : barX;
    ctx.fillStyle = bands[2];
    ctx.fillRect(fillX, y, hpW, barH);
    ctx.fillStyle = bands[1];
    ctx.fillRect(fillX, y, hpW, 11);
    ctx.fillStyle = bands[3];
    ctx.fillRect(fillX, y + barH - 8, hpW, 8);
    ctx.globalAlpha = 1;
    ctx.fillStyle = bands[0];
    ctx.fillRect(fillX, y + 2, hpW, 3);
    ctx.fillStyle = 'rgba(20, 10, 32, 0.6)';
    for (let i = 1; i < 10; i++) {
      ctx.fillRect(barX + (barW * i) / 10 - 1, y + 2, 3, barH - 4);
    }
    ctx.restore();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    trace(framePts);
    ctx.stroke();
    // Charge gauge: thin secondary bar under health (SF6 drive
    // gauge style) showing special meter fill.
    const gaugeY = y + barH + 6;
    const gaugeH = 8;
    ctx.fillStyle = 'rgba(6, 3, 12, 0.85)';
    ctx.fillRect(barX - 2, gaugeY - 2, barW + 4, gaugeH + 4);
    ctx.fillStyle = STAGE_COLORS.meterBack;
    ctx.fillRect(barX, gaugeY, barW, gaugeH);
    const gFrac = Math.max(0, Math.min(1, f.meter / ROUND.maxMeter));
    const gW = barW * gFrac;
    ctx.fillStyle = f.meter >= ROUND.specialCost ? STAGE_COLORS.meterFull : STAGE_COLORS.meter;
    ctx.fillRect(flip ? barX + barW - gW : barX, gaugeY, gW, gaugeH);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(flip ? barX + barW - gW : barX, gaugeY + 1, gW, 2);
    ctx.strokeStyle = STAGE_COLORS.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX, gaugeY, barW, gaugeH);
    ctx.font = `26px ${FONT_SCRIPT}`;
    ctx.fillStyle = STAGE_COLORS.text;
    ctx.strokeStyle = 'rgba(10,6,20,0.85)';
    ctx.lineWidth = 4;
    ctx.textAlign = flip ? 'right' : 'left';
    const nameX = flip ? x + w - port - 8 : x + port + 8;
    ctx.strokeText(f.def.name, nameX, y + barH + 40);
    ctx.fillText(f.def.name, nameX, y + barH + 40);
    ctx.font = `bold 17px ${FONT_UI}`;
    ctx.fillStyle = '#ffd166';
    ctx.textAlign = flip ? 'left' : 'right';
    const hpX = flip ? x + 4 : x + w - 4;
    ctx.strokeText(`${Math.ceil(f.hp)} HP`, hpX, y + barH + 38);
    ctx.fillText(`${Math.ceil(f.hp)} HP`, hpX, y + barH + 38);
    for (let i = 0; i < ROUND.winsNeeded; i++) {
      const px = flip ? x + w - port / 2 : x + port / 2;
      const py = y + 108 + i * 22;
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
    const barH = 24;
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
    // Circular gauge at the outer end (SFIV pattern, upgraded):
    // gold ring, arc fill for meter, stock number in the middle.
    const stocks = Math.floor(f.meter / ROUND.specialCost);
    const gx = flip ? x - 34 : x + w + 34;
    const gy = y + barH / 2;
    const gr = 26;
    ctx.fillStyle = 'rgba(6, 3, 12, 0.85)';
    ctx.beginPath(); ctx.arc(gx + 3, gy + 3, gr + 4, 0, TAU); ctx.fill();
    ctx.fillStyle = STAGE_COLORS.meterBack;
    ctx.beginPath(); ctx.arc(gx, gy, gr + 4, 0, TAU); ctx.fill();
    ctx.strokeStyle = ready ? '#ffe66d' : STAGE_COLORS.panelEdge;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(gx, gy, gr + 4, 0, TAU); ctx.stroke();
    ctx.save();
    if (ready) { ctx.shadowColor = STAGE_COLORS.meterFull; ctx.shadowBlur = 10; }
    ctx.strokeStyle = ready ? STAGE_COLORS.meterFull : STAGE_COLORS.meter;
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(gx, gy, gr - 4, -Math.PI / 2, -Math.PI / 2 + TAU * frac); ctx.stroke();
    ctx.restore();
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillStyle = ready ? '#ffe66d' : STAGE_COLORS.text;
    ctx.textAlign = 'center';
    ctx.fillText(String(stocks), gx, gy + 9);
    ctx.textAlign = 'left';
    ctx.font = `bold 13px ${FONT_UI}`;
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillText(`SPECIAL ${Math.floor(f.meter)}%${ready ? ' READY' : ''}`, flip ? x + w : x, y - 8);
    ctx.textAlign = 'left';
  }

  function comboCounter(f, x, y, flip) {
    if (f.combo < 2) return;
    const pop = f.comboTimer > 60 ? 1.22 : 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pop, pop);
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.font = `bold 56px ${FONT}`;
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

  // Brush-stroke banner (SFIV FIGHT style): giant italic brush
  // letters with a fire gradient (red to orange to yellow) and
  // a thick black stroke, over a black ink slash sweeping
  // behind. Drawn entirely in code: skewed text, vertical
  // gradient fill, jagged ink polygon. No font downloads.
  function brushText(text, cx, cy, size) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.transform(1, 0, -0.18, 1, 0, 0);
    ctx.font = `italic bold ${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0a0512';
    ctx.lineWidth = Math.max(8, size * 0.16);
    ctx.strokeText(text, 0, 0);
    const grad = ctx.createLinearGradient(0, -size * 0.55, 0, size * 0.55);
    grad.addColorStop(0, '#ffe66d');
    grad.addColorStop(0.35, '#ffb03a');
    grad.addColorStop(0.65, '#ff5a1e');
    grad.addColorStop(1, '#c40000');
    ctx.fillStyle = grad;
    ctx.fillText(text, 0, 0);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(text, 0, -size * 0.06);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = grad;
    ctx.fillText(text, 0, -size * 0.03);
    ctx.restore();
    ctx.textBaseline = 'alphabetic';
  }

  function inkSlash(cx, cy, w, h) {
    ctx.save();
    ctx.fillStyle = 'rgba(5, 2, 10, 0.92)';
    ctx.beginPath();
    const pts = [
      [cx - w / 2, cy + h * 0.1], [cx - w * 0.32, cy - h * 0.42], [cx - w * 0.1, cy - h * 0.3],
      [cx + w * 0.14, cy - h * 0.46], [cx + w * 0.36, cy - h * 0.28], [cx + w / 2, cy - h * 0.05],
      [cx + w * 0.4, cy + h * 0.3], [cx + w * 0.12, cy + h * 0.44], [cx - w * 0.18, cy + h * 0.34],
      [cx - w * 0.42, cy + h * 0.42],
    ];
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawBanner(game) {
    const b = game.banner;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, b.life / 18));
    const by = b.y || 300;
    const brush = b.text === 'FIGHT!' || b.text.startsWith('ROUND') || b.text === 'K.O.' || b.text === 'METEOR STORM' || b.text === 'EARTHQUAKE' || b.text === 'SPECIAL CLASH';
    if (brush && b.text) {
      const size = b.text === 'FIGHT!' ? 190 : (b.size || 92) * 1.35;
      inkSlash(FIELD.width / 2, by - size * 0.32, Math.min(1120, size * b.text.length * 0.62), size * 1.15);
      brushText(b.text, FIELD.width / 2, by - size * 0.32, size);
    } else if (b.text) {
      ctx.textAlign = 'center';
      ctx.font = `bold ${b.size || 92}px ${FONT}`;
      ctx.lineWidth = 14;
      ctx.strokeStyle = 'rgba(16,8,28,0.94)';
      ctx.lineJoin = 'round';
      ctx.strokeText(b.text, FIELD.width / 2, by);
      ctx.fillStyle = b.color || '#ffd166';
      ctx.fillText(b.text, FIELD.width / 2, by);
    }
    if (b.sub) {
      ctx.textAlign = 'center';
      ctx.font = `bold 26px ${FONT_UI}`;
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(16,8,28,0.94)';
      ctx.lineJoin = 'round';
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
    ctx.strokeText('ARCANE CLASH ARENA', FIELD.width / 2, 170);
    ctx.fillStyle = '#ffd166';
    ctx.fillText('ARCANE CLASH ARENA', FIELD.width / 2, 170);
    ctx.font = `bold 22px ${FONT_UI}`;
    ctx.fillStyle = STAGE_COLORS.text;
    ctx.fillText('Wizard vs Dwarf, 9 moves each, best of 3 rounds, 60 second rounds', FIELD.width / 2, 212);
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
    ctx.fillText('Hold away to block. Crouch block stops lows. F+G grabs. Special at full meter unleashes the ultimate.', FIELD.width / 2, 608);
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
      const rowY = y + 92 + i * 39;
      ctx.font = `bold 16px ${FONT_UI}`;
      ctx.fillStyle = m.ult ? '#ffb03a' : STAGE_COLORS.text;
      ctx.fillText(m.ult ? `ULT ${m.name}` : m.name, x + 18, rowY);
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
      const reachFrac = Math.min(1, m.reach / 300);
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
