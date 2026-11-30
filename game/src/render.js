// All drawing, whole-figure edition (V13 HUD polish, from
// RESEARCH_FIGHTING_V13: name backing plates, gold diamond end
// caps on the health bars, a larger double-ring timer plate,
// thicker segmented meters, chamfered portrait frames, bigger
// HUD text for 390px readability). The stage, projectiles and sparks
// are drawn as true pixels into a 640x360 buffer, upscaled x2
// nearest to 1280x720, with six parallax depth layers and
// atmospheric haze. Fighters are drawn at FULL resolution as
// one unified figure each (fighterArt.js): smooth merged masses,
// gradient cel shading flowing across the body, and a single
// continuous silhouette outline, so they read as realistic 2.5D
// characters instead of assembled segment dolls. Pose keyframes
// (three per move, blended by frame data) still drive the
// animation. A dynamic camera zooms and pans with fighter
// distance. HUD, text and banners draw at full resolution after
// the upscale so they stay readable when the cover shrinks.
import { FIELD, FONT, FONT_SCRIPT, FONT_UI, ROUND, STAGE_COLORS } from './config.js';
import { STATE } from './fighters.js';
import { MOVESETS } from './moves.js';
import { drawStage } from './stage.js';
import { LOW_H, LOW_W, makePixel } from './pixel.js';
import { drawWholeFighter, makeFighterCanvases, makePortrait } from './fighterArt.js';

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
  // V16 proportions (from RESEARCH_FIGHTING_V16, KOF XIII):
  // sharper adult read, smaller heads, longer torso and legs.
  const seg = bulky
    ? { thigh: 56, shin: 52, upperArm: 60, foreArm: 52, torso: 104, headR: 38, chestHalf: 58, waistHalf: 44 }
    : { thigh: 92, shin: 88, upperArm: 70, foreArm: 62, torso: 158, headR: 28, chestHalf: 32, waistHalf: 22 };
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
  const fighterCanvases = [makeFighterCanvases(), makeFighterCanvases()];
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
    // V10: the stage is painted smooth, so the buffer upscales
    // WITH smoothing (painterly stage, sharp fighters).
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(buffer, dx + shX * 4 * scale, dy + shY * 4 * scale, drawW, FIELD.height * scale * zoom);

    // World overlay (whole-figure fighters, damage numbers,
    // name plates) follows the camera; HUD and menus stay in
    // screen space, unzoomed.
    ctx.setTransform(scale * zoom, 0, 0, scale * zoom, dx + shX * 4 * scale, dy + shY * 4 * scale);
    ctx.imageSmoothingEnabled = true;
    for (const idx of [1, 0]) {
      const f = game.fighters[idx];
      const rig = solveRig(f, currentPose(f));
      // V12: hand-drawn cel fighters, 100 percent code-drawn.
      drawWholeFighter(ctx, f, rig, { ...fighterCanvases[idx], groundY: FIELD.groundY });
      if (f.showName) namePlates.push(f);
    }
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

  // Smooth portrait bust (same head art as the fighters).
  function portrait(f, x, y, size, flip) {
    const key = f.id;
    if (!portraitCache.has(key)) portraitCache.set(key, makePortrait(f));
    // V10 polish: drop shadow behind the bust.
    ctx.fillStyle = 'rgba(6, 3, 12, 0.6)';
    ctx.fillRect(x + 4, y + 4, size, size);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    if (flip) {
      ctx.translate(x + size, y);
      ctx.scale(-1, 1);
      ctx.drawImage(portraitCache.get(key), 0, 0, size, size);
    } else {
      ctx.drawImage(portraitCache.get(key), x, y, size, size);
    }
    ctx.restore();
    // V13: chamfered double gold frame (cut corners).
    const cham = 12;
    const chamferPath = (inset) => {
      const x0 = x + inset;
      const y0 = y + inset;
      const s = size - inset * 2;
      const c = cham - inset * 0.5;
      ctx.beginPath();
      ctx.moveTo(x0 + c, y0);
      ctx.lineTo(x0 + s - c, y0);
      ctx.lineTo(x0 + s, y0 + c);
      ctx.lineTo(x0 + s, y0 + s - c);
      ctx.lineTo(x0 + s - c, y0 + s);
      ctx.lineTo(x0 + c, y0 + s);
      ctx.lineTo(x0, y0 + s - c);
      ctx.lineTo(x0, y0 + c);
      ctx.closePath();
    };
    ctx.strokeStyle = f.def.colors.trim;
    ctx.lineWidth = 3;
    chamferPath(0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 246, 232, 0.35)';
    ctx.lineWidth = 1;
    chamferPath(4);
    ctx.stroke();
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
    const tw = 144;
    const th = 104;
    const tx = tcx - tw / 2;
    const ty = 6;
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
    ctx.lineWidth = 3.5;
    traceP(plate, 0);
    ctx.stroke();
    // Double gold ring inside the plate (V13).
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.7)';
    ctx.lineWidth = 2;
    traceP(plate.map(([px, py]) => [tcx + (px - tcx) * 0.9, ty + th / 2 + (py - ty - th / 2) * 0.86]), 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 246, 232, 0.3)';
    ctx.lineWidth = 1;
    traceP(plate.map(([px, py]) => [tcx + (px - tcx) * 0.8, ty + th / 2 + (py - ty - th / 2) * 0.74]), 0);
    ctx.stroke();
    ctx.textAlign = 'center';
    // V16: text shadow so timer digits stay readable at 390px.
    ctx.shadowColor = 'rgba(10, 4, 24, 0.9)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    ctx.font = `bold 16px ${FONT_UI}`;
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`ROUND ${game.round}`, tcx, ty + 27);
    ctx.font = `bold 68px ${FONT}`;
    ctx.fillStyle = game.timer <= 10 ? '#ff6b6b' : STAGE_COLORS.text;
    ctx.fillText(String(Math.max(0, Math.ceil(game.timer))), tcx, ty + 86);
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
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
    const barH = 28;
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
    // Gold diamond end cap at the inner tip of the bar (V13).
    const capX = flip ? barX - skew / 2 : barX + barW - skew / 2;
    const capY = y + barH / 2;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(capX, capY - 11);
    ctx.lineTo(capX + 11, capY);
    ctx.lineTo(capX, capY + 11);
    ctx.lineTo(capX - 11, capY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8a6a2a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.moveTo(capX, capY - 5);
    ctx.lineTo(capX + 5, capY);
    ctx.lineTo(capX, capY + 5);
    ctx.lineTo(capX - 5, capY);
    ctx.closePath();
    ctx.fill();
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
    // Name backing plate (V13): dark angled plate behind the
    // script name so it stays readable over the stage.
    ctx.font = `30px ${FONT_SCRIPT}`;
    const nameW = ctx.measureText(f.def.name).width;
    const plateX = flip ? x + w - port - 8 - nameW - 18 : x + port + 8 - 10;
    const plateY = y + barH + 14;
    ctx.fillStyle = 'rgba(8, 4, 18, 0.78)';
    ctx.beginPath();
    ctx.moveTo(plateX + 10, plateY);
    ctx.lineTo(plateX + nameW + 28, plateY);
    ctx.lineTo(plateX + nameW + 18, plateY + 36);
    ctx.lineTo(plateX, plateY + 36);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = STAGE_COLORS.text;
    ctx.strokeStyle = 'rgba(10,6,20,0.85)';
    ctx.lineWidth = 4;
    ctx.textAlign = flip ? 'right' : 'left';
    const nameX = flip ? x + w - port - 8 : x + port + 8;
    ctx.strokeText(f.def.name, nameX, y + barH + 42);
    ctx.fillText(f.def.name, nameX, y + barH + 42);
    ctx.font = `bold 20px ${FONT_UI}`;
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
    const barH = 28;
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
    const gx = flip ? x - 38 : x + w + 38;
    const gy = y + barH / 2;
    const gr = 30;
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
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillStyle = ready ? '#ffe66d' : STAGE_COLORS.text;
    ctx.textAlign = 'center';
    ctx.fillText(String(stocks), gx, gy + 10);
    ctx.textAlign = 'left';
    ctx.font = `bold 15px ${FONT_UI}`;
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
    // Ink slash backing behind the counter (V13).
    ctx.fillStyle = 'rgba(5, 2, 10, 0.75)';
    ctx.beginPath();
    const bw = 230;
    const bx0 = flip ? -bw : -10;
    ctx.moveTo(bx0 + 14, -46);
    ctx.lineTo(bx0 + bw, -40);
    ctx.lineTo(bx0 + bw - 14, 12);
    ctx.lineTo(bx0, 8);
    ctx.closePath();
    ctx.fill();
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.font = `bold 58px ${FONT}`;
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
