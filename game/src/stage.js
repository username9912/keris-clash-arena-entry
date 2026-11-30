// The sunset arena stage, V13 edition (from RESEARCH_FIGHTING_V13:
// star field and crescent moon in the dusk sky, a larger castle
// keep with denser lit windows, a bigger varied crowd with hats
// and raised arms, perspective stone tile grid and a larger
// arcane rune circle with triangle). The stage is drawn
// with smooth canvas operations (linear/radial gradients, bezier
// silhouettes, rounded crowd figures) into the 640x360 world
// buffer, which the renderer upscales WITH smoothing, so the
// stage reads as painterly-cel in the same visual language as
// the full-res whole-figure fighters (the 2.5D pattern: soft
// painted stage, sharp characters). Grounding rule: every solid
// object stands on the floor line (LOW_GROUND) or on the crowd
// terrace whose base meets that line. Gates sit on stone bases,
// lanterns hang from ropes between grounded poles, trees rise
// from behind the terrace wall. Nothing floats. Six parallax
// layers driven by the camera midpoint, atmospheric haze on the
// far ridges, a smooth dusk sky gradient. The stage stays
// darker and quieter than the fighters.
import { STAGE_COLORS } from './config.js';
import { LOW_GROUND, LOW_H, LOW_W } from './pixel.js';

const GY = LOW_GROUND;
const TAU = Math.PI * 2;

function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

export function createStage(seed) {
  const rng = makeRng(seed);
  const crowd = [];
  for (let i = 0; i < 190; i++) {
    crowd.push({
      x: 6 + Math.floor(rng() * (LOW_W - 12)),
      row: i % 3,
      bob: rng() * Math.PI * 2,
      tone: rng(),
      shirt: Math.floor(rng() * 8),
      skin: Math.floor(rng() * 3),
      hat: rng() > 0.72 ? Math.floor(rng() * 3) : -1,
      tall: 0.85 + rng() * 0.4,
    });
  }
  const tiles = [];
  for (let i = 0; i < 18; i++) {
    tiles.push({ x: Math.floor(rng() * LOW_W), w: 20 + Math.floor(rng() * 32), crack: rng() > 0.5 });
  }
  const sparks = [];
  for (let i = 0; i < 30; i++) {
    sparks.push({ x: Math.floor(rng() * LOW_W), phase: rng() * Math.PI * 2, speed: 0.3 + rng() * 0.7 });
  }
  return { crowd, tiles, sparks };
}

const SHIRTS = ['#3a2a52', '#5c2e3e', '#274b5c', '#6b4a2a', '#43306b', '#2e5c46', '#7c3f58', '#31572c'];
const HATS = ['#8a6a2a', '#5c2e3e', '#274b5c'];
const SKINS = ['#8a5a3b', '#a66a3e', '#c98a5e'];

function grad(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [t, c] of stops) g.addColorStop(t, c);
  return g;
}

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

export function drawStage(ctx, stage, frame, camX = LOW_W / 2) {
  const C = STAGE_COLORS;
  const layer = (factor, fn) => {
    const shift = Math.round((camX - LOW_W / 2) * (1 - factor) * 0.35);
    ctx.save();
    ctx.translate(shift, 0);
    fn();
    ctx.restore();
  };

  // Sky (0.05): smooth dusk gradient, soft clouds, birds, sun.
  layer(0.05, () => {
    ctx.fillStyle = grad(ctx, 0, 0, 0, GY, [
      [0, '#160a30'], [0.3, '#2c1750'], [0.5, '#4d1f52'],
      [0.68, '#7c2753'], [0.82, '#b8433a'], [0.93, '#e05c2e'], [1, '#f07a3a'],
    ]);
    ctx.fillRect(-60, 0, LOW_W + 120, GY + 2);
    // Stars in the upper sky + crescent moon (V13).
    const starRng = makeRng(99);
    for (let i = 0; i < 70; i++) {
      const sx = starRng() * LOW_W;
      const sy = starRng() * 92;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(frame * 0.02 + i * 1.3));
      ctx.globalAlpha = tw * (1 - sy / 120);
      ctx.fillStyle = '#fff6e8';
      ctx.beginPath(); ctx.arc(sx, sy, starRng() > 0.85 ? 1.5 : 0.9, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const moonX = 148;
    const moonY = 58;
    const moonGlow = ctx.createRadialGradient(moonX, moonY, 4, moonX, moonY, 30);
    moonGlow.addColorStop(0, 'rgba(255, 246, 232, 0.35)');
    moonGlow.addColorStop(1, 'rgba(255, 246, 232, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath(); ctx.arc(moonX, moonY, 30, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f5ecd2';
    ctx.beginPath(); ctx.arc(moonX, moonY, 11, 0, TAU); ctx.fill();
    ctx.fillStyle = '#241243';
    ctx.beginPath(); ctx.arc(moonX + 5, moonY - 3, 9.5, 0, TAU); ctx.fill();
    // Soft cloud masses.
    const drift = Math.sin(frame * 0.004) * 4;
    for (const [cx, cy, w, tone] of [[112 + drift, 56, 76, '#8c4a5e'], [344, 40, 96, '#7c3f58'], [526, 68, 68, '#8c4a5e']]) {
      ctx.fillStyle = tone;
      ctx.beginPath(); ctx.ellipse(cx, cy, w / 2, 5, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx - w * 0.22, cy + 4, w / 3.4, 4, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + w * 0.2, cy + 3, w / 3.8, 3.4, 0, 0, TAU); ctx.fill();
    }
    // Birds: smooth wing strokes.
    ctx.strokeStyle = '#1d0f38';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const bx = 140 + i * 70 + Math.sin(frame * 0.01 + i) * 3;
      const by = 70 + (i % 3) * 12 + Math.sin(frame * 0.05 + i * 2) * 2;
      const flap = Math.sin(frame * 0.14 + i * 1.7) * 2;
      ctx.beginPath();
      ctx.moveTo(bx - 5, by - flap);
      ctx.quadraticCurveTo(bx, by + 1.5, bx + 5, by - flap);
      ctx.stroke();
    }
    // Sun disc with radial glow on the horizon.
    const sunX = LOW_W / 2;
    const sunY = GY - 84;
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 78);
    glow.addColorStop(0, 'rgba(255, 233, 168, 0.55)');
    glow.addColorStop(0.45, 'rgba(240, 122, 58, 0.28)');
    glow.addColorStop(1, 'rgba(240, 122, 58, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sunX, sunY, 78, 0, TAU); ctx.fill();
    ctx.fillStyle = grad(ctx, sunX, sunY - 42, sunX, sunY + 42, [[0, C.sunCore], [0.6, C.sun], [1, '#f07a3a']]);
    ctx.beginPath(); ctx.arc(sunX, sunY, 42, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255, 251, 232, 0.9)';
    ctx.beginPath(); ctx.arc(sunX - 9, sunY - 10, 11, 0, TAU); ctx.fill();
  });

  // Far ridge (0.3) with atmospheric haze wash at its base.
  layer(0.3, () => {
    ridge(ctx, '#5d3a6e', '#7a5290', [
      [-80, GY - 76], [84, GY - 132], [160, GY - 88], [260, GY - 148],
      [350, GY - 100], [450, GY - 136], [540, GY - 92], [720, GY - 124],
    ]);
    ctx.fillStyle = grad(ctx, 0, GY - 110, 0, GY - 40, [
      [0, 'rgba(156, 90, 110, 0)'], [1, 'rgba(156, 90, 110, 0.35)'],
    ]);
    ctx.fillRect(-60, GY - 110, LOW_W + 120, 70);
  });

  // Near ridge + castle keep + trees (0.5).
  layer(0.5, () => {
    ridge(ctx, C.mountainNear, C.mountainNearLight, [
      [-80, GY - 48], [116, GY - 84], [236, GY - 56], [380, GY - 88],
      [504, GY - 54], [720, GY - 80],
    ]);
    castleKeep(ctx, LOW_W / 2, GY - 96);
    tree(ctx, 152, 76, 1);
    tree(ctx, 492, 88, -1);
    tree(ctx, 320, 60, 1);
  });

  // Terrace + gates (0.75).
  layer(0.75, () => {
    terrace(ctx, stage, frame);
    gate(ctx, 48, frame);
    gate(ctx, LOW_W - 112, frame);
  });

  // Arena floor (1.0, world locked) + lantern rig.
  floor(ctx, stage);
  lanternRig(ctx, frame);

  // Ember motes drifting up.
  for (const mote of stage.sparks) {
    const rise = (frame * mote.speed + mote.phase * 24) % 148;
    const y = GY - 12 - rise;
    const x = mote.x + Math.sin(frame * 0.02 + mote.phase) * 6;
    if (Math.sin(frame * 0.03 + mote.phase) > -0.4) {
      ctx.fillStyle = '#ffb03a';
      ctx.beginPath(); ctx.arc(x, y, 1.4, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e05c2e';
      ctx.beginPath(); ctx.arc(x, y + 1.4, 1, 0, TAU); ctx.fill();
    }
  }

  // Foreground (1.12): dark framing rocks at the bottom corners.
  layer(1.12, () => {
    for (const rx of [-20, LOW_W - 40]) {
      blob(ctx, [
        { x: rx, y: LOW_H }, { x: rx, y: LOW_H - 22 }, { x: rx + 30, y: LOW_H - 30 },
        { x: rx + 52, y: LOW_H - 18 }, { x: rx + 60, y: LOW_H - 24 }, { x: rx + 60, y: LOW_H },
      ], '#0d0616');
      blob(ctx, [
        { x: rx, y: LOW_H - 22 }, { x: rx + 30, y: LOW_H - 30 },
        { x: rx + 52, y: LOW_H - 18 }, { x: rx + 30, y: LOW_H - 22 },
      ], '#1d1230');
      ctx.fillStyle = '#3a2560';
      ctx.beginPath(); ctx.arc(rx + 18, LOW_H - 24, 1.6, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(rx + 40, LOW_H - 20, 1.6, 0, TAU); ctx.fill();
    }
  });

  // Vignette: soft dark bottom corners, clear of the HUD band.
  const vgL = ctx.createLinearGradient(0, LOW_H, 70, LOW_H - 40);
  vgL.addColorStop(0, 'rgba(18, 8, 31, 0.55)');
  vgL.addColorStop(1, 'rgba(18, 8, 31, 0)');
  ctx.fillStyle = vgL;
  ctx.fillRect(0, LOW_H - 44, 70, 44);
  const vgR = ctx.createLinearGradient(LOW_W, LOW_H, LOW_W - 70, LOW_H - 40);
  vgR.addColorStop(0, 'rgba(18, 8, 31, 0.55)');
  vgR.addColorStop(1, 'rgba(18, 8, 31, 0)');
  ctx.fillStyle = vgR;
  ctx.fillRect(LOW_W - 70, LOW_H - 44, 70, 44);

  // V14: foreground silhouette pillars framing the arena (grounded
  // on the terrace line) + soft moonlight ray from upper left.
  // V16: stronger single-direction moonlight + darker pillars
  // with a moonlit inner edge, three clear depth zones.
  ctx.fillStyle = 'rgba(240, 236, 210, 0.09)';
  ctx.beginPath();
  ctx.moveTo(120, 40); ctx.lineTo(230, 40); ctx.lineTo(430, GY); ctx.lineTo(300, GY);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(240, 236, 210, 0.05)';
  ctx.beginPath();
  ctx.moveTo(250, 40); ctx.lineTo(310, 40); ctx.lineTo(520, GY); ctx.lineTo(440, GY);
  ctx.closePath(); ctx.fill();
  for (const px of [10, LOW_W - 26]) {
    ctx.fillStyle = '#120822';
    ctx.fillRect(px, 96, 16, GY - 96);
    ctx.fillStyle = '#2c1a52';
    ctx.fillRect(px + (px < LOW_W / 2 ? 12 : 0), 96, 3, GY - 96);
    ctx.fillStyle = '#241445';
    ctx.fillRect(px + 3, 96, 4, GY - 96);
    ctx.fillStyle = '#120822';
    ctx.fillRect(px - 3, 88, 22, 10);
    ctx.fillRect(px - 3, GY - 6, 22, 8);
  }
}

function ridge(ctx, dark, light, points) {
  const pts = [[-80, GY], ...points, [LOW_W + 80, GY]];
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  ctx.closePath();
  ctx.fillStyle = dark;
  ctx.fill();
  // Lit crest line along the ridge.
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length - 1; i++) {
    const mx = (points[i][0] + points[i + 1][0]) / 2;
    const my = (points[i][1] + points[i + 1][1]) / 2;
    ctx.quadraticCurveTo(points[i][0], points[i][1], mx, my);
  }
  ctx.lineTo(points[points.length - 1][0], points[points.length - 1][1]);
  ctx.strokeStyle = light;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // Snow caps on the tallest peaks.
  ctx.fillStyle = '#e8d8f0';
  for (const [x, y] of points) {
    if (y < GY - 116) {
      ctx.beginPath();
      ctx.moveTo(x - 5, y + 5);
      ctx.lineTo(x, y);
      ctx.lineTo(x + 5, y + 5);
      ctx.lineTo(x + 1, y + 3);
      ctx.lineTo(x - 2, y + 4);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function castleKeep(ctx, cx, baseY) {
  // Castle keep silhouette (V13, larger): four towers with
  // battlements, a central spire with a flag, dense lit
  // windows, side walls and a hanging banner. The keep body
  // sits on the near ridge line behind the terrace.
  const dark = '#1c1440';
  const lit = '#45347e';
  const win = '#ffb03a';
  // Side curtain walls.
  ctx.fillStyle = dark;
  ctx.fillRect(cx - 78, baseY + 16, 44, 20);
  ctx.fillRect(cx + 34, baseY + 16, 44, 20);
  ctx.fillStyle = lit;
  ctx.fillRect(cx - 78, baseY + 16, 44, 3);
  ctx.fillRect(cx + 34, baseY + 16, 44, 3);
  ctx.fillStyle = win;
  for (const wx of [cx - 66, cx - 52, cx + 48, cx + 62]) ctx.fillRect(wx, baseY + 23, 3, 4);
  // Main body.
  ctx.fillStyle = dark;
  ctx.fillRect(cx - 38, baseY - 4, 76, 40);
  ctx.fillStyle = lit;
  ctx.fillRect(cx - 38, baseY - 4, 5, 40);
  ctx.fillStyle = dark;
  for (let i = 0; i < 8; i++) ctx.fillRect(cx - 38 + i * 10, baseY - 10, 5, 6);
  ctx.fillStyle = win;
  for (const [wx, wy] of [[-26, 6], [-12, 6], [10, 6], [24, 6], [-19, 20], [17, 20]]) {
    ctx.fillRect(cx + wx, baseY + wy, 4, 6);
  }
  // Four towers.
  for (const [tx, th] of [[cx - 52, 34], [cx - 40, 26], [cx + 28, 26], [cx + 40, 34]]) {
    ctx.fillStyle = dark;
    ctx.fillRect(tx, baseY - th, 12, th + 36);
    ctx.fillStyle = lit;
    ctx.fillRect(tx, baseY - th, 3, th + 36);
    ctx.fillStyle = dark;
    for (let i = 0; i < 3; i++) ctx.fillRect(tx + i * 5, baseY - th - 6, 3, 6);
    ctx.fillStyle = win;
    ctx.fillRect(tx + 4.5, baseY - th + 12, 3, 4);
    ctx.fillRect(tx + 4.5, baseY - th + 26, 3, 4);
  }
  // Central spire + flag.
  ctx.fillStyle = dark;
  ctx.fillRect(cx - 10, baseY - 46, 20, 46);
  ctx.fillStyle = lit;
  ctx.fillRect(cx - 10, baseY - 46, 4, 46);
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(cx - 15, baseY - 46);
  ctx.lineTo(cx + 15, baseY - 46);
  ctx.lineTo(cx, baseY - 72);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(cx, baseY - 72); ctx.lineTo(cx, baseY - 80); ctx.stroke();
  blob(ctx, [
    { x: cx, y: baseY - 80 }, { x: cx + 11, y: baseY - 78 }, { x: cx + 8, y: baseY - 74 }, { x: cx, y: baseY - 74 },
  ], '#8c2f22');
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(cx, baseY - 73, 2, 0, TAU); ctx.fill();
  ctx.fillStyle = win;
  ctx.fillRect(cx - 3, baseY - 34, 6, 10);
  ctx.fillRect(cx - 2, baseY + 14, 5, 12);
  // Hanging banner.
  blob(ctx, [
    { x: cx - 7, y: baseY + 2 }, { x: cx + 7, y: baseY + 2 }, { x: cx + 5, y: baseY + 20 },
    { x: cx, y: baseY + 15 }, { x: cx - 5, y: baseY + 20 },
  ], '#8c2f22');
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(cx, baseY + 9, 2, 0, TAU); ctx.fill();
}

function tree(ctx, x, height, dir) {
  const C = STAGE_COLORS;
  const trunkTop = GY - height * 0.55;
  ctx.strokeStyle = C.treeDark;
  ctx.lineCap = 'round';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x, GY); ctx.lineTo(x, trunkTop); ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, GY - height * 0.5); ctx.lineTo(x + dir * 16, GY - height * 0.72); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, GY - height * 0.55); ctx.lineTo(x - dir * 13, GY - height * 0.7); ctx.stroke();
  const canopy = (cx, cy, r, tone) => {
    ctx.fillStyle = tone;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
  };
  canopy(x, GY - height * 0.86, 22, C.treeMid);
  canopy(x - 16 * dir, GY - height * 0.76, 16, C.treeMid);
  canopy(x + 16 * dir, GY - height * 0.78, 18, C.treeMid);
  canopy(x - 6, GY - height * 0.9, 8, '#33204d');
  ctx.fillStyle = '#4a3566';
  ctx.beginPath(); ctx.arc(x - 10, GY - height * 0.8, 1.8, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 8, GY - height * 0.84, 1.8, 0, TAU); ctx.fill();
}

function terrace(ctx, stage, frame) {
  const C = STAGE_COLORS;
  const topY = GY - 60;
  ctx.fillStyle = grad(ctx, 0, topY, 0, GY, [[0, C.terraceEdge], [0.15, C.terrace], [1, '#0d0820']]);
  ctx.fillRect(0, topY, LOW_W, GY - topY);
  ctx.fillStyle = C.terraceEdge;
  ctx.fillRect(0, topY, LOW_W, 3);
  ctx.fillStyle = 'rgba(74, 53, 102, 0.8)';
  ctx.fillRect(0, topY + 18, LOW_W, 1.5);
  ctx.fillRect(0, topY + 38, LOW_W, 1.5);
  for (const person of stage.crowd) {
    // V13 crowd: bigger figures, scale grows toward the front
    // row, varied heights, hats, and more raised arms.
    const rowScale = [0.85, 1, 1.2][person.row] * person.tall;
    const rowY = topY + 6 + person.row * 18;
    const bob = Math.sin(frame * 0.07 + person.bob) > 0.4 ? -1.5 : 0;
    const skin = SKINS[person.skin];
    const shirt = SHIRTS[person.shirt];
    const px = person.x;
    const py = rowY + bob;
    // V16: back rows fade so the crowd reads as texture and
    // never fights the fighters for contrast.
    ctx.globalAlpha = [0.7, 0.87, 1][person.row];
    const sw = 7.5 * rowScale;
    const headR = 4.2 * rowScale;
    // Rounded shoulders + torso.
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.ellipse(px, py + 13 * rowScale, sw, 5.5 * rowScale, 0, Math.PI, TAU);
    ctx.fill();
    ctx.fillRect(px - sw, py + 13 * rowScale, sw * 2, 5 * rowScale);
    // Head + hair cap or hat.
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(px, py + 4 * rowScale, headR, 0, TAU); ctx.fill();
    if (person.hat >= 0) {
      ctx.fillStyle = HATS[person.hat];
      ctx.beginPath(); ctx.ellipse(px, py + 1.5 * rowScale, headR * 1.25, headR * 0.32, 0, 0, TAU); ctx.fill();
      ctx.fillRect(px - headR * 0.55, py - headR * 0.75, headR * 1.1, headR * 0.75);
    } else {
      ctx.fillStyle = '#241414';
      ctx.beginPath(); ctx.arc(px, py + 2.4 * rowScale, headR, Math.PI, TAU); ctx.fill();
    }
    ctx.fillStyle = '#241414';
    ctx.fillRect(px - headR * 0.5, py + 4 * rowScale, 1.1, 1.1);
    ctx.fillRect(px + headR * 0.25, py + 4 * rowScale, 1.1, 1.1);
    if (person.tone > 0.72) {
      const lift = Math.sin(frame * 0.11 + person.bob) > 0 ? -2.5 : 0;
      ctx.strokeStyle = skin;
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px + sw * 0.7, py + 9 * rowScale);
      ctx.lineTo(px + sw * 1.35, py - 3 * rowScale + lift);
      ctx.stroke();
      if (person.tone > 0.88) {
        ctx.beginPath();
        ctx.moveTo(px - sw * 0.7, py + 9 * rowScale);
        ctx.lineTo(px - sw * 1.3, py - 2 * rowScale - lift);
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
  // Fence posts planted at the floor.
  ctx.fillStyle = C.fence;
  ctx.fillRect(0, GY - 22, LOW_W, 3);
  for (let x = 6; x < LOW_W; x += 22) ctx.fillRect(x, GY - 28, 3, 28);
}

function gate(ctx, x, frame) {
  const C = STAGE_COLORS;
  const stone = C.gateStone;
  const wood = C.gateWood;
  const w = 64;
  const h = 98;
  // Contact shadow + stone bases on the floor line.
  ctx.fillStyle = 'rgba(13, 6, 22, 0.6)';
  ctx.beginPath(); ctx.ellipse(x + w / 2, GY + 2, 40, 4, 0, 0, TAU); ctx.fill();
  for (const bx of [x - 4, x + w - 14]) {
    ctx.fillStyle = grad(ctx, bx, GY - 10, bx, GY, [[0, stone[2]], [1, stone[1]]]);
    ctx.fillRect(bx, GY - 10, 18, 10);
  }
  // Stone pillars with lit face + carved bands.
  for (const px of [x, x + w - 10]) {
    ctx.fillStyle = grad(ctx, px, GY - h, px + 10, GY - h, [[0, stone[2]], [0.4, stone[1]], [1, stone[0]]]);
    ctx.fillRect(px, GY - h, 10, h - 8);
    ctx.fillStyle = stone[3];
    ctx.fillRect(px, GY - h + 24, 10, 3);
    ctx.fillRect(px, GY - h + 52, 10, 3);
  }
  // Wooden lintels.
  ctx.fillStyle = grad(ctx, x - 8, GY - h - 12, x - 8, GY - h - 2, [[0, wood[3]], [0.4, wood[1]], [1, wood[0]]]);
  ctx.fillRect(x - 8, GY - h - 12, w + 16, 10);
  ctx.fillStyle = wood[1];
  ctx.fillRect(x - 4, GY - h + 14, w + 8, 5);
  ctx.fillStyle = wood[3];
  ctx.fillRect(x + w / 2 - 3, GY - h - 18, 6, 6);
  // Hanging sign with emblem.
  ctx.strokeStyle = wood[0];
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x + w / 2 - 8, GY - h + 19); ctx.lineTo(x + w / 2 - 8, GY - h + 30); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + w / 2 + 8, GY - h + 19); ctx.lineTo(x + w / 2 + 8, GY - h + 30); ctx.stroke();
  ctx.fillStyle = wood[2];
  ctx.fillRect(x + w / 2 - 12, GY - h + 30, 24, 16);
  ctx.strokeStyle = C.emblem;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + w / 2 - 12, GY - h + 30, 24, 16);
  ctx.fillStyle = C.emblem;
  ctx.beginPath(); ctx.arc(x + w / 2, GY - h + 38, 2.2, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x + w / 2 - 5, GY - h + 38, 1.4, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x + w / 2 + 5, GY - h + 38, 1.4, 0, TAU); ctx.fill();
  // Swaying banners.
  for (const bx of [x + 4, x + w - 14]) {
    const sway = Math.sin(frame * 0.03 + bx * 0.2) * 2;
    blob(ctx, [
      { x: bx, y: GY - h + 20 }, { x: bx + 10, y: GY - h + 20 }, { x: bx + 10 + sway, y: GY - h + 48 },
      { x: bx + 4 + sway, y: GY - h + 44 }, { x: bx + sway, y: GY - h + 48 },
    ], '#8c2f22');
    ctx.fillStyle = C.emblem;
    ctx.fillRect(bx + 2, GY - h + 24, 6, 2);
    ctx.beginPath(); ctx.arc(bx + 4 + sway, GY - h + 34, 1.6, 0, TAU); ctx.fill();
  }
}

function floor(ctx, stage) {
  const C = STAGE_COLORS;
  ctx.fillStyle = grad(ctx, 0, GY, 0, LOW_H, [[0, C.groundTop], [0.3, C.ground], [1, C.groundFront]]);
  ctx.fillRect(0, GY, LOW_W, LOW_H - GY);
  ctx.fillStyle = C.groundLine;
  ctx.fillRect(0, GY, LOW_W, 1.5);
  // Perspective seams.
  ctx.strokeStyle = '#1d1230';
  ctx.lineWidth = 1.2;
  for (let i = 0; i <= 10; i++) {
    const bx = (LOW_W / 10) * i;
    const tx = LOW_W / 2 + (bx - LOW_W / 2) * 0.82;
    ctx.beginPath(); ctx.moveTo(tx, GY + 2); ctx.lineTo(bx, GY + 16); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(0, GY + 8); ctx.lineTo(LOW_W, GY + 8); ctx.stroke();
  // Sun reflection streak down the arena centre.
  const refl = grad(ctx, 0, GY, 0, GY + 40, [
    [0, 'rgba(255, 209, 102, 0.30)'], [1, 'rgba(255, 209, 102, 0)'],
  ]);
  ctx.fillStyle = refl;
  ctx.beginPath();
  ctx.moveTo(LOW_W / 2 - 16, GY);
  ctx.lineTo(LOW_W / 2 + 16, GY);
  ctx.lineTo(LOW_W / 2 + 34, GY + 40);
  ctx.lineTo(LOW_W / 2 - 34, GY + 40);
  ctx.closePath();
  ctx.fill();
  // Arcane rune circle etched in the arena floor (V13, larger,
  // with an inner triangle and tick marks), softly lit.
  const runeGlow = ctx.createRadialGradient(LOW_W / 2, GY + 10, 6, LOW_W / 2, GY + 10, 120);
  runeGlow.addColorStop(0, 'rgba(255, 209, 102, 0.16)');
  runeGlow.addColorStop(1, 'rgba(255, 209, 102, 0)');
  ctx.fillStyle = runeGlow;
  ctx.beginPath(); ctx.ellipse(LOW_W / 2, GY + 10, 120, 16, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#8a6b2e';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(LOW_W / 2, GY + 10, 104, 10, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = '#5e4a9e';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(LOW_W / 2, GY + 10, 80, 7.5, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = '#8a6b2e';
  ctx.beginPath();
  for (let i = 0; i <= 3; i++) {
    const a = -Math.PI / 2 + (i / 3) * TAU;
    const tx = LOW_W / 2 + Math.cos(a) * 80;
    const ty = GY + 10 + Math.sin(a) * 7.5;
    if (i === 0) ctx.moveTo(tx, ty); else ctx.lineTo(tx, ty);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(107, 83, 34, 0.7)';
  ctx.beginPath(); ctx.ellipse(LOW_W / 2, GY + 10, 34, 3, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffd166';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    ctx.beginPath();
    ctx.arc(LOW_W / 2 + Math.cos(a) * 92, GY + 10 + Math.sin(a) * 8.5, 1.5, 0, TAU);
    ctx.fill();
  }
  // Stone tile grid with perspective rows and lit top edges,
  // plus cracked accent tiles (V13).
  for (const [rowY, rowH, inset] of [[GY + 20, 13, 0.9], [GY + 33, 17, 0.94], [GY + 50, 22, 0.98]]) {
    ctx.strokeStyle = '#2c1c44';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 12; i++) {
      const bx = (LOW_W / 12) * i;
      const tx = LOW_W / 2 + (bx - LOW_W / 2) * inset;
      ctx.beginPath(); ctx.moveTo(tx, rowY); ctx.lineTo(bx, rowY + rowH); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(0, rowY + rowH); ctx.lineTo(LOW_W, rowY + rowH); ctx.stroke();
    ctx.strokeStyle = 'rgba(122, 104, 200, 0.35)';
    ctx.beginPath(); ctx.moveTo(0, rowY + 1); ctx.lineTo(LOW_W, rowY + 1); ctx.stroke();
  }
  ctx.strokeStyle = '#2c1c44';
  ctx.lineWidth = 1;
  for (const tile of stage.tiles) {
    if (tile.crack) {
      ctx.beginPath();
      ctx.moveTo(tile.x + 6, GY + 26);
      ctx.lineTo(tile.x + tile.w * 0.45, GY + 32);
      ctx.lineTo(tile.x + tile.w * 0.6, GY + 28);
      ctx.stroke();
    }
  }
  // Front lip rocks.
  for (const rx of [0, LOW_W - 60]) {
    blob(ctx, [
      { x: rx, y: LOW_H }, { x: rx, y: LOW_H - 14 }, { x: rx + 26, y: LOW_H - 20 },
      { x: rx + 44, y: LOW_H - 12 }, { x: rx + 60, y: LOW_H - 16 }, { x: rx + 60, y: LOW_H },
    ], '#150c24');
    blob(ctx, [
      { x: rx, y: LOW_H - 14 }, { x: rx + 26, y: LOW_H - 20 },
      { x: rx + 44, y: LOW_H - 12 }, { x: rx + 28, y: LOW_H - 16 },
    ], '#241539');
  }
}

function lanternRig(ctx, frame) {
  const C = STAGE_COLORS;
  const leftX = 28;
  const rightX = LOW_W - 28;
  const topY = 64;
  for (const pxX of [leftX, rightX]) {
    ctx.fillStyle = 'rgba(13, 6, 22, 0.6)';
    ctx.beginPath(); ctx.ellipse(pxX, GY + 2, 14, 4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = C.gateStone[1];
    ctx.fillRect(pxX - 8, GY - 10, 16, 10);
    ctx.fillStyle = grad(ctx, pxX - 2, topY, pxX + 3, topY, [[0, C.gateWood[2]], [1, C.gateWood[1]]]);
    ctx.fillRect(pxX - 2, topY, 5, GY - 10 - topY);
    ctx.fillStyle = C.gateWood[1];
    ctx.fillRect(pxX - 10, topY - 4, 20, 4);
  }
  // Sagging rope.
  ctx.strokeStyle = '#140c20';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(leftX, topY);
  ctx.quadraticCurveTo(LOW_W / 2, topY + 44, rightX, topY);
  ctx.stroke();
  const drops = [0.08, 0.24, 0.4, 0.6, 0.76, 0.92];
  drops.forEach((t, i) => {
    const x = (1 - t) * (1 - t) * leftX + 2 * (1 - t) * t * (LOW_W / 2) + t * t * rightX;
    const y = (1 - t) * (1 - t) * topY + 2 * (1 - t) * t * (topY + 44) + t * t * topY;
    const sway = Math.sin(frame * 0.025 + i * 1.7) * 2;
    ctx.strokeStyle = '#140c20';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sway, y + 12); ctx.stroke();
    lantern(ctx, x + sway, y + 20, 6, 8);
  });
  for (const pxX of [76, LOW_W - 76]) {
    ctx.fillStyle = 'rgba(13, 6, 22, 0.6)';
    ctx.beginPath(); ctx.ellipse(pxX, GY + 2, 12, 4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = C.gateStone[1];
    ctx.fillRect(pxX - 6, GY - 8, 14, 8);
    ctx.fillStyle = C.gateStone[2];
    ctx.fillRect(pxX - 2, GY - 18, 4, 10);
    lantern(ctx, pxX, GY - 24, 6, 6);
  }
}

function lantern(ctx, x, y, rx, ry) {
  const C = STAGE_COLORS;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, rx * 3);
  glow.addColorStop(0, 'rgba(255, 176, 58, 0.4)');
  glow.addColorStop(1, 'rgba(255, 176, 58, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, rx * 3, 0, TAU); ctx.fill();
  ctx.fillStyle = grad(ctx, x - rx, y - ry, x + rx, y + ry, [[0, C.lanternCore], [0.5, C.lantern], [1, '#e08a1e']]);
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#7a3b12';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x, y - ry); ctx.lineTo(x, y + ry); ctx.stroke();
  ctx.fillStyle = '#7a3b12';
  ctx.fillRect(x - rx, y - ry - 2, rx * 2, 2);
  ctx.fillRect(x - rx, y + ry, rx * 2, 2);
  ctx.fillStyle = '#fffbe8';
  ctx.beginPath(); ctx.arc(x - 1.5, y - 2, 1.6, 0, TAU); ctx.fill();
}
