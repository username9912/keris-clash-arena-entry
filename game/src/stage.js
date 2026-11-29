// The sunset arena stage, drawn in dark layers behind the fighters:
// gradient sky, sun disc, far mountains, near ridge, stone platform,
// crowd silhouettes and hanging lanterns. The stage stays darker
// than the sprites so the fighters always read first. Lantern sway
// and crowd bob are pure decoration, never gameplay.
import { FIELD, STAGE_COLORS } from './config.js';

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
  for (let i = 0; i < 90; i++) {
    crowd.push({ x: rng() * FIELD.width, y: 528 + rng() * 26, r: 7 + rng() * 7, bob: rng() * Math.PI * 2 });
  }
  const lanterns = [];
  for (let i = 0; i < 7; i++) {
    lanterns.push({ x: 90 + i * 183 + rng() * 40, y: 96 + rng() * 60, sway: rng() * Math.PI * 2 });
  }
  const stones = [];
  for (let i = 0; i < 26; i++) {
    stones.push({ x: rng() * FIELD.width, w: 30 + rng() * 70 });
  }
  return { crowd, lanterns, stones };
}

export function drawStage(ctx, stage, frame) {
  const W = FIELD.width;
  const H = FIELD.height;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, STAGE_COLORS.skyTop);
  sky.addColorStop(0.45, STAGE_COLORS.skyMid);
  sky.addColorStop(0.78, STAGE_COLORS.skyLow);
  sky.addColorStop(1, '#3a2340');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Sun disc low on the horizon.
  const sunX = W * 0.5;
  const sunY = 470;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 240);
  glow.addColorStop(0, 'rgba(255, 209, 102, 0.55)');
  glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 240, sunY - 240, 480, 480);
  ctx.fillStyle = STAGE_COLORS.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 74, 0, Math.PI * 2);
  ctx.fill();

  // Far mountains.
  ctx.fillStyle = STAGE_COLORS.mountainFar;
  ctx.beginPath();
  ctx.moveTo(0, 520);
  ctx.lineTo(180, 380); ctx.lineTo(330, 470); ctx.lineTo(520, 340);
  ctx.lineTo(700, 450); ctx.lineTo(900, 360); ctx.lineTo(1080, 460);
  ctx.lineTo(1280, 390); ctx.lineTo(1280, 540); ctx.lineTo(0, 540);
  ctx.closePath();
  ctx.fill();

  // Near ridge with gate silhouettes.
  ctx.fillStyle = STAGE_COLORS.mountainNear;
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.lineTo(240, 470); ctx.lineTo(480, 530); ctx.lineTo(760, 465);
  ctx.lineTo(1020, 535); ctx.lineTo(1280, 480); ctx.lineTo(1280, 580);
  ctx.lineTo(0, 580);
  ctx.closePath();
  ctx.fill();
  drawGate(ctx, 120, 470, 1);
  drawGate(ctx, 1080, 470, -1);

  // Crowd silhouettes behind the platform edge.
  ctx.fillStyle = STAGE_COLORS.crowd;
  for (const head of stage.crowd) {
    const bob = Math.sin(frame * 0.06 + head.bob) * 2;
    ctx.beginPath();
    ctx.arc(head.x, head.y + bob, head.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(head.x - head.r, head.y + bob + head.r - 2, head.r * 2, 16);
  }

  // Stone platform.
  ctx.fillStyle = STAGE_COLORS.ground;
  ctx.fillRect(0, FIELD.groundY, W, H - FIELD.groundY);
  ctx.fillStyle = STAGE_COLORS.groundLine;
  ctx.fillRect(0, FIELD.groundY, W, 5);
  ctx.strokeStyle = 'rgba(107, 77, 143, 0.5)';
  ctx.lineWidth = 2;
  for (const stone of stage.stones) {
    ctx.strokeRect(stone.x, FIELD.groundY + 22, stone.w, 34);
  }
  ctx.fillStyle = 'rgba(255, 176, 58, 0.10)';
  ctx.fillRect(0, FIELD.groundY + 5, W, 26);

  // Hanging lanterns with a warm pool of light.
  for (const lamp of stage.lanterns) {
    const sway = Math.sin(frame * 0.02 + lamp.sway) * 6;
    const lx = lamp.x + sway;
    ctx.strokeStyle = 'rgba(20, 12, 32, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lamp.x, 0);
    ctx.lineTo(lx, lamp.y);
    ctx.stroke();
    const pool = ctx.createRadialGradient(lx, lamp.y + 14, 4, lx, lamp.y + 14, 90);
    pool.addColorStop(0, 'rgba(255, 176, 58, 0.35)');
    pool.addColorStop(1, 'rgba(255, 176, 58, 0)');
    ctx.fillStyle = pool;
    ctx.fillRect(lx - 90, lamp.y - 76, 180, 180);
    ctx.fillStyle = STAGE_COLORS.lantern;
    ctx.beginPath();
    ctx.ellipse(lx, lamp.y + 14, 13, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a3b12';
    ctx.fillRect(lx - 8, lamp.y - 6, 16, 5);
    ctx.fillRect(lx - 8, lamp.y + 28, 16, 5);
  }
}

function drawGate(ctx, x, baseY, dir) {
  void dir;
  ctx.fillStyle = '#241539';
  ctx.fillRect(x, baseY - 120, 16, 120);
  ctx.fillRect(x + 64, baseY - 120, 16, 120);
  ctx.fillRect(x - 14, baseY - 142, 108, 16);
  ctx.fillRect(x - 6, baseY - 112, 92, 10);
}
