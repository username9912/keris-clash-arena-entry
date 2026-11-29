// The sunset arena stage, drawn in dark layers behind the fighters.
// Grounding rule: every solid object stands on the arena floor line
// (FIELD.groundY) or on the crowd terrace whose base also meets that
// line. Gates sit on stone bases, lanterns hang from ropes strung
// between grounded poles, trees rise from behind the terrace wall.
// Nothing floats. The stage stays darker and quieter than the
// sprites so the fighters always read first.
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
  for (let i = 0; i < 110; i++) {
    const row = i % 3;
    crowd.push({
      x: 14 + rng() * (FIELD.width - 28),
      row,
      r: 8 + rng() * 6,
      bob: rng() * Math.PI * 2,
      tone: rng(),
    });
  }
  const tiles = [];
  for (let i = 0; i < 30; i++) {
    tiles.push({ x: rng() * FIELD.width, w: 34 + rng() * 74, crack: rng() > 0.55 });
  }
  const sparks = [];
  for (let i = 0; i < 26; i++) {
    sparks.push({ x: rng() * FIELD.width, y: 300 + rng() * 280, phase: rng() * Math.PI * 2, speed: 0.3 + rng() * 0.7 });
  }
  return { crowd, tiles, sparks };
}

export function drawStage(ctx, stage, frame) {
  const W = FIELD.width;
  const H = FIELD.height;
  const GY = FIELD.groundY;

  // Sky gradient down to the floor line.
  const sky = ctx.createLinearGradient(0, 0, 0, GY);
  sky.addColorStop(0, STAGE_COLORS.skyTop);
  sky.addColorStop(0.5, STAGE_COLORS.skyMid);
  sky.addColorStop(0.85, STAGE_COLORS.skyLow);
  sky.addColorStop(1, '#8c3a2e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, GY);

  // Thin dusk clouds and distant birds above the ridges.
  ctx.fillStyle = 'rgba(255, 180, 120, 0.16)';
  for (const [cx, cy, cw] of [[220, 120, 260], [620, 84, 320], [1020, 140, 240]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw / 2, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + 40, cy + 14, cw / 3, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(24, 12, 36, 0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const bx = 300 + i * 170 + Math.sin(frame * 0.01 + i) * 8;
    const by = 150 + (i % 3) * 22 + Math.sin(frame * 0.05 + i * 2) * 3;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by);
    ctx.quadraticCurveTo(bx - 3, by - 5, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 5, bx + 9, by);
    ctx.stroke();
  }

  // Sun disc resting on the horizon, half hidden by the far ridge.
  const sunX = W * 0.5;
  const sunY = GY - 96;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  glow.addColorStop(0, 'rgba(255, 209, 102, 0.50)');
  glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
  ctx.fillStyle = STAGE_COLORS.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 72, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = STAGE_COLORS.sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
  ctx.fill();

  // Far mountains: bases run all the way down to the floor line.
  ridge(ctx, STAGE_COLORS.mountainFar, STAGE_COLORS.mountainFarLight, [
    [0, GY - 150], [170, GY - 262], [320, GY - 176], [520, GY - 292],
    [700, GY - 196], [900, GY - 272], [1080, GY - 184], [1280, GY - 244],
  ], GY);
  // Near ridge, darker, also grounded at the floor line.
  ridge(ctx, STAGE_COLORS.mountainNear, STAGE_COLORS.mountainNearLight, [
    [0, GY - 92], [230, GY - 168], [470, GY - 108], [760, GY - 176],
    [1010, GY - 104], [1280, GY - 156],
  ], GY);

  // Trees behind the terrace: trunks start below the terrace top so
  // they read as planted behind the wall, never floating.
  tree(ctx, 300, GY, 150, 1);
  tree(ctx, 985, GY, 176, -1);
  tree(ctx, 640, GY, 120, 1);

  // Crowd terrace: three riser rows on a solid base at the floor.
  terrace(ctx, stage, frame);

  // Stone gates flanking the arena, bases planted on the floor.
  gate(ctx, 96, GY, frame);
  gate(ctx, 1104, GY, frame);

  // Arena floor: top surface, front face, tile seams, centre mark.
  floor(ctx, stage);

  // Lantern poles planted at the arena edges with a rope of small
  // lanterns strung between them, plus two floor lanterns on stone
  // bases. Every rope and pole is drawn, so nothing hangs in air.
  lanternRig(ctx, frame);

  // Slow ember motes drifting up from the floor (life layer).
  ctx.fillStyle = 'rgba(255, 176, 58, 0.55)';
  for (const mote of stage.sparks) {
    const rise = (frame * mote.speed + mote.phase * 40) % 300;
    const y = GY - 20 - rise;
    const x = mote.x + Math.sin(frame * 0.02 + mote.phase) * 10;
    ctx.globalAlpha = 0.25 + 0.4 * Math.abs(Math.sin(frame * 0.03 + mote.phase));
    ctx.fillRect(x, y, 3, 3);
  }
  ctx.globalAlpha = 1;
}

function ridge(ctx, dark, light, points, baseY) {
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.lineTo(FIELD.width, baseY);
  ctx.closePath();
  ctx.fill();
  // Lit edge along the crest.
  ctx.strokeStyle = light;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.stroke();
}

function tree(ctx, x, baseY, height, dir) {
  ctx.fillStyle = STAGE_COLORS.treeDark;
  // Trunk from the floor up into the canopy.
  ctx.beginPath();
  ctx.moveTo(x - 9, baseY);
  ctx.lineTo(x - 4, baseY - height * 0.55);
  ctx.lineTo(x + 4, baseY - height * 0.55);
  ctx.lineTo(x + 9, baseY);
  ctx.closePath();
  ctx.fill();
  // Branch.
  ctx.strokeStyle = STAGE_COLORS.treeDark;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, baseY - height * 0.5);
  ctx.lineTo(x + dir * 34, baseY - height * 0.72);
  ctx.stroke();
  // Canopy blobs overlapping the trunk top.
  ctx.fillStyle = STAGE_COLORS.treeMid;
  const blobs = [[0, 0.86, 46], [-30, 0.76, 34], [30, 0.78, 36], [0, 0.68, 38]];
  for (const [dx, fy, r] of blobs) {
    ctx.beginPath();
    ctx.arc(x + dx * dir, baseY - height * fy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function terrace(ctx, stage, frame) {
  const GY = FIELD.groundY;
  const topY = GY - 118;
  // Solid base block from terrace top down to the floor.
  ctx.fillStyle = STAGE_COLORS.terrace;
  ctx.fillRect(0, topY, FIELD.width, GY - topY);
  ctx.fillStyle = STAGE_COLORS.terraceEdge;
  ctx.fillRect(0, topY, FIELD.width, 6);
  // Riser steps.
  ctx.fillStyle = 'rgba(74, 53, 102, 0.55)';
  ctx.fillRect(0, topY + 36, FIELD.width, 4);
  ctx.fillRect(0, topY + 74, FIELD.width, 4);
  // Crowd seated on the risers: varied shirts, heads and the odd
  // raised arm, bodies cut by the next riser.
  const shirts = ['#3a2a52', '#5c2e3e', '#274b5c', '#6b4a2a', '#43306b', '#2e5c46'];
  for (const head of stage.crowd) {
    const rowY = topY + 16 + head.row * 36;
    const bob = Math.sin(frame * 0.07 + head.bob) * 2.4;
    ctx.fillStyle = shirts[Math.floor(head.tone * shirts.length) % shirts.length];
    ctx.fillRect(head.x - head.r - 3, rowY + bob + head.r - 2, head.r * 2 + 6, 20);
    ctx.fillStyle = head.tone > 0.6 ? STAGE_COLORS.crowdLight : STAGE_COLORS.crowd;
    ctx.beginPath();
    ctx.arc(head.x, rowY + bob, head.r, 0, Math.PI * 2);
    ctx.fill();
    if (head.tone > 0.82) {
      ctx.strokeStyle = shirts[Math.floor(head.tone * shirts.length) % shirts.length];
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(head.x + head.r, rowY + bob + head.r);
      ctx.lineTo(head.x + head.r + 7, rowY + bob - head.r - 6 + Math.sin(frame * 0.11 + head.bob) * 2);
      ctx.stroke();
    }
  }
  // Fence in front of the crowd, posts planted at the floor.
  ctx.fillStyle = STAGE_COLORS.fence;
  ctx.fillRect(0, GY - 44, FIELD.width, 6);
  for (let x = 10; x < FIELD.width; x += 42) {
    ctx.fillRect(x, GY - 58, 7, 58);
  }
}

function gate(ctx, x, baseY, frame = 0) {
  const stone = STAGE_COLORS.gateStone;
  const wood = STAGE_COLORS.gateWood;
  const w = 128;
  const h = 196;
  // Contact shadow and stone base blocks on the floor.
  ctx.fillStyle = 'rgba(8, 4, 16, 0.5)';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, baseY + 6, w * 0.62, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = stone[1];
  ctx.fillRect(x - 8, baseY - 20, 34, 20);
  ctx.fillRect(x + w - 26, baseY - 20, 34, 20);
  ctx.fillStyle = stone[2];
  ctx.fillRect(x - 8, baseY - 20, 34, 5);
  ctx.fillRect(x + w - 26, baseY - 20, 34, 5);
  // Pillars rising from the bases.
  ctx.fillStyle = stone[1];
  ctx.fillRect(x, baseY - h, 20, h - 16);
  ctx.fillRect(x + w - 20, baseY - h, 20, h - 16);
  ctx.fillStyle = stone[2];
  ctx.fillRect(x, baseY - h, 6, h - 16);
  ctx.fillRect(x + w - 20, baseY - h, 6, h - 16);
  ctx.fillStyle = stone[0];
  ctx.fillRect(x + 14, baseY - h, 6, h - 16);
  ctx.fillRect(x + w - 6, baseY - h, 6, h - 16);
  // Cross beams and roof cap.
  ctx.fillStyle = wood[1];
  ctx.fillRect(x - 16, baseY - h - 24, w + 32, 18);
  ctx.fillStyle = wood[2];
  ctx.fillRect(x - 16, baseY - h - 24, w + 32, 5);
  ctx.fillStyle = wood[1];
  ctx.fillRect(x - 8, baseY - h + 26, w + 16, 12);
  ctx.fillStyle = wood[3];
  ctx.fillRect(x + w / 2 - 5, baseY - h - 38, 10, 14);
  // Hanging sign between the pillars, rope drawn to the beam.
  ctx.strokeStyle = wood[0];
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 14, baseY - h + 38);
  ctx.lineTo(x + w / 2 - 14, baseY - h + 58);
  ctx.moveTo(x + w / 2 + 14, baseY - h + 38);
  ctx.lineTo(x + w / 2 + 14, baseY - h + 58);
  ctx.stroke();
  ctx.fillStyle = wood[2];
  ctx.fillRect(x + w / 2 - 22, baseY - h + 58, 44, 30);
  ctx.strokeStyle = STAGE_COLORS.emblem;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + w / 2 - 22, baseY - h + 58, 44, 30);
  // Cloth banners hanging from the cross beam, hems swaying.
  for (const bx of [x + 8, x + w - 26]) {
    const sway = Math.sin(frame * 0.03 + bx * 0.05) * 3;
    ctx.fillStyle = '#8c2f22';
    ctx.beginPath();
    ctx.moveTo(bx, baseY - h + 38);
    ctx.lineTo(bx + 18, baseY - h + 38);
    ctx.lineTo(bx + 18 + sway, baseY - h + 92);
    ctx.lineTo(bx + 9 + sway, baseY - h + 84);
    ctx.lineTo(bx + sway, baseY - h + 92);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = STAGE_COLORS.emblem;
    ctx.fillRect(bx + 2, baseY - h + 44, 14, 3);
    ctx.beginPath();
    ctx.arc(bx + 9 + sway * 0.5, baseY - h + 62, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function floor(ctx, stage) {
  const GY = FIELD.groundY;
  const H = FIELD.height;
  // Front face below the fighting surface.
  ctx.fillStyle = STAGE_COLORS.groundFront;
  ctx.fillRect(0, GY, FIELD.width, H - GY);
  // Fighting surface strip with a bright edge line.
  ctx.fillStyle = STAGE_COLORS.groundTop;
  ctx.fillRect(0, GY, FIELD.width, 30);
  ctx.fillStyle = STAGE_COLORS.groundLine;
  ctx.fillRect(0, GY, FIELD.width, 4);
  ctx.fillStyle = 'rgba(255, 176, 58, 0.12)';
  ctx.fillRect(0, GY + 4, FIELD.width, 12);
  // Stone tile seams on the fighting surface, narrowing with depth.
  ctx.strokeStyle = 'rgba(20, 12, 36, 0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 10; i++) {
    const bx = (FIELD.width / 10) * i;
    const tx = FIELD.width / 2 + (bx - FIELD.width / 2) * 0.82;
    ctx.beginPath();
    ctx.moveTo(tx, GY + 4);
    ctx.lineTo(bx, GY + 30);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, GY + 16);
  ctx.lineTo(FIELD.width, GY + 16);
  ctx.stroke();
  // Foreground corner rocks, low and grounded, clear of the fight.
  ctx.fillStyle = '#150c24';
  for (const [rx, rw] of [[0, 120], [FIELD.width - 120, 120]]) {
    ctx.beginPath();
    ctx.moveTo(rx, FIELD.height);
    ctx.lineTo(rx, FIELD.height - 26);
    ctx.lineTo(rx + rw * 0.45, FIELD.height - 40);
    ctx.lineTo(rx + rw * 0.75, FIELD.height - 24);
    ctx.lineTo(rx + rw, FIELD.height - 32);
    ctx.lineTo(rx + rw, FIELD.height);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#241539';
    ctx.beginPath();
    ctx.moveTo(rx, FIELD.height - 26);
    ctx.lineTo(rx + rw * 0.45, FIELD.height - 40);
    ctx.lineTo(rx + rw * 0.75, FIELD.height - 24);
    ctx.lineTo(rx + rw * 0.5, FIELD.height - 30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#150c24';
  }
  // Tile seams and cracks on the front face.
  ctx.strokeStyle = 'rgba(107, 77, 143, 0.55)';
  ctx.lineWidth = 2;
  for (const tile of stage.tiles) {
    ctx.strokeRect(tile.x, GY + 44, tile.w, 40);
    if (tile.crack) {
      ctx.beginPath();
      ctx.moveTo(tile.x + 10, GY + 50);
      ctx.lineTo(tile.x + tile.w * 0.45, GY + 62);
      ctx.lineTo(tile.x + tile.w * 0.6, GY + 56);
      ctx.stroke();
    }
  }
  // Centre emblem painted on the surface.
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(FIELD.width / 2, GY + 16, 130, 11, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 209, 102, 0.20)';
  ctx.beginPath();
  ctx.ellipse(FIELD.width / 2, GY + 16, 46, 5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function lanternRig(ctx, frame) {
  const GY = FIELD.groundY;
  const leftX = 58;
  const rightX = FIELD.width - 58;
  const topY = 128;
  // Poles planted on stone bases at the floor.
  for (const px of [leftX, rightX]) {
    ctx.fillStyle = 'rgba(8, 4, 16, 0.5)';
    ctx.beginPath();
    ctx.ellipse(px, GY + 6, 26, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = STAGE_COLORS.gateStone[1];
    ctx.fillRect(px - 16, GY - 18, 32, 18);
    ctx.fillStyle = STAGE_COLORS.gateWood[1];
    ctx.fillRect(px - 5, topY, 10, GY - 18 - topY);
    ctx.fillStyle = STAGE_COLORS.gateWood[2];
    ctx.fillRect(px - 5, topY, 3, GY - 18 - topY);
    ctx.fillStyle = STAGE_COLORS.gateWood[1];
    ctx.fillRect(px - 18, topY - 6, 36, 8);
  }
  // Sagging rope between pole tops with lanterns on short drops.
  ctx.strokeStyle = 'rgba(20, 12, 32, 0.95)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(leftX, topY);
  ctx.quadraticCurveTo(FIELD.width / 2, topY + 88, rightX, topY);
  ctx.stroke();
  const drops = [0.08, 0.24, 0.4, 0.6, 0.76, 0.92];
  drops.forEach((t, i) => {
    const x = (1 - t) * (1 - t) * leftX + 2 * (1 - t) * t * (FIELD.width / 2) + t * t * rightX;
    const y = (1 - t) * (1 - t) * topY + 2 * (1 - t) * t * (topY + 88) + t * t * topY;
    const sway = Math.sin(frame * 0.025 + i * 1.7) * 4;
    ctx.strokeStyle = 'rgba(20, 12, 32, 0.95)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + sway, y + 22);
    ctx.stroke();
    lantern(ctx, x + sway, y + 36, 11, 15);
  });
  // Floor lanterns on stone bases inside the arena corners.
  for (const px of [150, FIELD.width - 150]) {
    ctx.fillStyle = 'rgba(8, 4, 16, 0.5)';
    ctx.beginPath();
    ctx.ellipse(px, GY + 5, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = STAGE_COLORS.gateStone[1];
    ctx.fillRect(px - 13, GY - 16, 26, 16);
    ctx.fillStyle = STAGE_COLORS.gateStone[2];
    ctx.fillRect(px - 4, GY - 34, 8, 18);
    lantern(ctx, px, GY - 46, 12, 13);
  }
}

function lantern(ctx, x, y, rx, ry) {
  const pool = ctx.createRadialGradient(x, y, 3, x, y, 74);
  pool.addColorStop(0, 'rgba(255, 176, 58, 0.32)');
  pool.addColorStop(1, 'rgba(255, 176, 58, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(x - 74, y - 74, 148, 148);
  ctx.fillStyle = STAGE_COLORS.lantern;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = STAGE_COLORS.lanternCore;
  ctx.beginPath();
  ctx.ellipse(x - rx * 0.25, y - ry * 0.2, rx * 0.5, ry * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(122, 59, 18, 0.8)';
  ctx.lineWidth = 1.5;
  for (const k of [-0.55, 0, 0.55]) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.abs(rx * k) + 2, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#7a3b12';
  ctx.fillRect(x - rx * 0.6, y - ry - 4, rx * 1.2, 5);
  ctx.fillRect(x - rx * 0.6, y + ry - 1, rx * 1.2, 5);
}
