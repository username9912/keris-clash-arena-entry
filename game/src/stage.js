// The sunset arena stage, drawn as true pixels into the 320x180
// world buffer (upscaled x4 by the renderer). Grounding rule:
// every solid object stands on the floor line (LOW_GROUND) or on
// the crowd terrace whose base meets that line. Gates sit on
// stone bases, lanterns hang from ropes between grounded poles,
// trees rise from behind the terrace wall. Nothing floats. The
// stage stays darker and quieter than the sprites: banded dusk
// sky, stepped ridges, dithered light pools, pixel crowd.
import { STAGE_COLORS } from './config.js';
import { LOW_GROUND, LOW_H, LOW_W, makePixel } from './pixel.js';

const GY = LOW_GROUND;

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
  for (let i = 0; i < 120; i++) {
    crowd.push({
      x: 3 + Math.floor(rng() * (LOW_W - 6)),
      row: i % 3,
      bob: rng() * Math.PI * 2,
      tone: rng(),
      shirt: Math.floor(rng() * 6),
      skin: Math.floor(rng() * 3),
    });
  }
  const tiles = [];
  for (let i = 0; i < 14; i++) {
    tiles.push({ x: Math.floor(rng() * LOW_W), w: 10 + Math.floor(rng() * 16), crack: rng() > 0.5 });
  }
  const sparks = [];
  for (let i = 0; i < 22; i++) {
    sparks.push({ x: Math.floor(rng() * LOW_W), phase: rng() * Math.PI * 2, speed: 0.3 + rng() * 0.7 });
  }
  return { crowd, tiles, sparks };
}

const SKY_BANDS = ['#1d0f38', '#2c1750', '#421e55', '#5c2150', '#7c2753', '#a83a44', '#cf4e30', '#e05c2e', '#f07a3a'];
const SHIRTS = ['#3a2a52', '#5c2e3e', '#274b5c', '#6b4a2a', '#43306b', '#2e5c46'];
const SKINS = ['#8a5a3b', '#a66a3e', '#c98a5e'];

export function drawStage(ctx, stage, frame) {
  const P = makePixel(ctx);
  const C = STAGE_COLORS;

  // Banded dusk sky with dithered seams between bands.
  const bandH = Math.ceil(GY / SKY_BANDS.length);
  SKY_BANDS.forEach((tone, i) => {
    P.rect(0, i * bandH, LOW_W, bandH + 1, tone);
    if (i > 0) P.ditherRect(0, i * bandH - 1, LOW_W, 2, tone, 0.5);
  });

  // Pixel clouds: flat clusters drifting slowly.
  P.rect(40 + Math.floor(Math.sin(frame * 0.004) * 3), 26, 34, 3, '#8c4a5e');
  P.rect(48, 29, 20, 2, '#8c4a5e');
  P.rect(150, 18, 44, 3, '#7c3f58');
  P.rect(160, 21, 24, 2, '#7c3f58');
  P.rect(248, 32, 30, 3, '#8c4a5e');

  // Birds: 3px wing marks.
  for (let i = 0; i < 5; i++) {
    const bx = 70 + i * 44 + Math.floor(Math.sin(frame * 0.01 + i) * 2);
    const by = 36 + (i % 3) * 6 + Math.floor(Math.sin(frame * 0.05 + i * 2));
    P.px(bx - 2, by, '#1d0f38'); P.px(bx - 1, by - 1, '#1d0f38');
    P.px(bx, by, '#1d0f38');
    P.px(bx + 1, by - 1, '#1d0f38'); P.px(bx + 2, by, '#1d0f38');
  }

  // Sun disc on the horizon with a dithered glow.
  const sunX = 160;
  const sunY = GY - 40;
  P.ditherDisc(sunX, sunY, 30, '#e08a3a', 0.33);
  P.disc(sunX, sunY, 20, C.sun);
  P.disc(sunX, sunY, 14, C.sunCore);
  P.disc(sunX - 4, sunY - 4, 5, '#fffbe8');

  // Stepped mountain ridges, bases at the floor line.
  ridge(P, C.mountainFar, C.mountainFarLight, [
    [0, GY - 38], [42, GY - 66], [80, GY - 44], [130, GY - 74],
    [175, GY - 50], [225, GY - 68], [270, GY - 46], [320, GY - 62],
  ]);
  ridge(P, C.mountainNear, C.mountainNearLight, [
    [0, GY - 24], [58, GY - 42], [118, GY - 28], [190, GY - 44],
    [252, GY - 27], [320, GY - 40],
  ]);

  // Trees behind the terrace, trunks planted at the floor.
  tree(P, 76, 38, 1);
  tree(P, 246, 44, -1);
  tree(P, 160, 30, 1);

  // Crowd terrace with pixel people.
  terrace(P, stage, frame);

  // Stone gates on bases at the floor.
  gate(P, 24, frame);
  gate(P, LOW_W - 56, frame);

  // Arena floor.
  floor(P, stage);

  // Lantern poles, rope, hanging lanterns, floor lanterns.
  lanternRig(P, frame);

  // Ember motes: single pixels drifting up.
  for (const mote of stage.sparks) {
    const rise = (frame * mote.speed + mote.phase * 12) % 74;
    const y = GY - 6 - rise;
    const x = mote.x + Math.floor(Math.sin(frame * 0.02 + mote.phase) * 3);
    if (Math.sin(frame * 0.03 + mote.phase) > -0.4) P.px(x, y, '#ffb03a');
  }

  // Vignette: small dithered dark corners, clear of the HUD band.
  P.ditherRect(0, LOW_H - 10, 22, 10, '#12081f', 0.5);
  P.ditherRect(LOW_W - 22, LOW_H - 10, 22, 10, '#12081f', 0.5);
}

function ridge(P, dark, light, points) {
  const polyPts = [[0, GY], ...points, [LOW_W, GY]];
  P.poly(polyPts, dark);
  for (let i = 0; i + 1 < points.length; i++) {
    P.line(points[i][0], points[i][1], points[i + 1][0], points[i + 1][1], light);
  }
  // Snow-lit crest pixels near the peaks.
  for (const [x, y] of points) {
    if (y < GY - 58) { P.px(x, y, '#e8d8f0'); P.px(x - 1, y + 1, '#c9a8d8'); P.px(x + 1, y + 1, '#c9a8d8'); }
  }
}

function tree(P, x, height, dir) {
  const C = STAGE_COLORS;
  P.rect(x - 2, GY - Math.floor(height * 0.55), 4, Math.floor(height * 0.55), C.treeDark);
  P.thickLine(x, GY - Math.floor(height * 0.5), x + dir * 8, GY - Math.floor(height * 0.72), 1, C.treeDark);
  P.disc(x, GY - Math.floor(height * 0.86), 11, C.treeMid);
  P.disc(x - 8 * dir, GY - Math.floor(height * 0.76), 8, C.treeMid);
  P.disc(x + 8 * dir, GY - Math.floor(height * 0.78), 9, C.treeMid);
  P.disc(x - 3, GY - Math.floor(height * 0.9), 4, '#33204d');
}

function terrace(P, stage, frame) {
  const C = STAGE_COLORS;
  const topY = GY - 30;
  P.rect(0, topY, LOW_W, GY - topY, C.terrace);
  P.rect(0, topY, LOW_W, 2, C.terraceEdge);
  P.rect(0, topY + 9, LOW_W, 1, '#4a3566');
  P.rect(0, topY + 19, LOW_W, 1, '#4a3566');
  for (const person of stage.crowd) {
    const rowY = topY + 4 + person.row * 9;
    const bob = Math.sin(frame * 0.07 + person.bob) > 0.4 ? -1 : 0;
    // Shoulders, neck, head, hair cap, occasional raised arm.
    P.rect(person.x - 3, rowY + bob + 4, 7, 4, SHIRTS[person.shirt]);
    P.rect(person.x - 1, rowY + bob + 3, 3, 1, SKINS[person.skin]);
    P.rect(person.x - 2, rowY + bob, 4, 3, SKINS[person.skin]);
    P.rect(person.x - 2, rowY + bob, 4, 1, '#241414');
    P.px(person.x - 3, rowY + bob + 4, SHIRTS[person.shirt]);
    P.px(person.x + 3, rowY + bob + 4, SHIRTS[person.shirt]);
    if (person.tone > 0.82) {
      const lift = Math.sin(frame * 0.11 + person.bob) > 0 ? -1 : 0;
      P.line(person.x + 2, rowY + bob + 3, person.x + 4, rowY + bob - 2 + lift, SKINS[person.skin]);
    }
  }
  // Fence posts planted at the floor.
  P.rect(0, GY - 11, LOW_W, 2, C.fence);
  for (let x = 3; x < LOW_W; x += 11) P.rect(x, GY - 14, 2, 14, C.fence);
}

function gate(P, x, frame) {
  const C = STAGE_COLORS;
  const stone = C.gateStone;
  const wood = C.gateWood;
  const w = 32;
  const h = 49;
  P.ellipse(x + w / 2, GY + 1, 20, 2, '#0d0616');
  // Stone bases.
  P.rect(x - 2, GY - 5, 9, 5, stone[1]);
  P.rect(x + w - 7, GY - 5, 9, 5, stone[1]);
  P.rect(x - 2, GY - 5, 9, 1, stone[2]);
  P.rect(x + w - 7, GY - 5, 9, 1, stone[2]);
  // Pillars with lit and shadow faces.
  P.rect(x, GY - h, 5, h - 4, stone[1]);
  P.rect(x + w - 5, GY - h, 5, h - 4, stone[1]);
  P.rect(x, GY - h, 2, h - 4, stone[2]);
  P.rect(x + w - 5, GY - h, 2, h - 4, stone[2]);
  P.rect(x + 4, GY - h, 1, h - 4, stone[0]);
  P.rect(x + w - 1, GY - h, 1, h - 4, stone[0]);
  // Carved bands on pillars.
  for (const by of [GY - h + 12, GY - h + 26]) {
    P.rect(x, by, 5, 2, stone[3]);
    P.rect(x + w - 5, by, 5, 2, stone[3]);
  }
  // Roof beam and cap.
  P.rect(x - 4, GY - h - 6, w + 8, 5, wood[1]);
  P.rect(x - 4, GY - h - 6, w + 8, 1, wood[3]);
  P.rect(x - 2, GY - h + 7, w + 4, 3, wood[1]);
  P.rect(x + w / 2 - 1, GY - h - 9, 3, 3, wood[3]);
  // Hanging sign on ropes.
  P.line(x + w / 2 - 4, GY - h + 10, x + w / 2 - 4, GY - h + 15, wood[0]);
  P.line(x + w / 2 + 4, GY - h + 10, x + w / 2 + 4, GY - h + 15, wood[0]);
  P.rect(x + w / 2 - 6, GY - h + 15, 12, 8, wood[2]);
  P.polyOutline([[x + w / 2 - 6, GY - h + 15], [x + w / 2 + 6, GY - h + 15], [x + w / 2 + 6, GY - h + 23], [x + w / 2 - 6, GY - h + 23]], C.emblem);
  P.px(x + w / 2, GY - h + 19, C.emblem);
  // Cloth banners with sway.
  for (const bx of [x + 2, x + w - 7]) {
    const sway = Math.round(Math.sin(frame * 0.03 + bx * 0.2) * 1);
    P.poly([[bx, GY - h + 10], [bx + 5, GY - h + 10], [bx + 5 + sway, GY - h + 24], [bx + 2 + sway, GY - h + 22], [bx + sway, GY - h + 24]], '#8c2f22');
    P.rect(bx + 1, GY - h + 12, 3, 1, C.emblem);
    P.px(bx + 2 + sway, GY - h + 17, C.emblem);
  }
}

function floor(P, stage) {
  const C = STAGE_COLORS;
  P.rect(0, GY, LOW_W, LOW_H - GY, C.groundFront);
  P.rect(0, GY, LOW_W, 8, C.groundTop);
  P.rect(0, GY, LOW_W, 1, C.groundLine);
  P.ditherRect(0, GY + 1, LOW_W, 3, '#6b4d8f', 0.5);
  // Perspective tile seams.
  for (let i = 0; i <= 10; i++) {
    const bx = (LOW_W / 10) * i;
    const tx = LOW_W / 2 + (bx - LOW_W / 2) * 0.82;
    P.line(tx, GY + 1, bx, GY + 8, '#1d1230');
  }
  P.line(0, GY + 4, LOW_W, GY + 4, '#1d1230');
  // Centre emblem.
  P.ellipseOutline(LOW_W / 2, GY + 4, 33, 3, '#8a6b2e');
  P.ellipse(LOW_W / 2, GY + 4, 12, 1, '#6b5322');
  // Front face tiles and cracks.
  for (const tile of stage.tiles) {
    P.polyOutline([[tile.x, GY + 11], [tile.x + tile.w, GY + 11], [tile.x + tile.w, GY + 21], [tile.x, GY + 21]], '#2c1c44');
    if (tile.crack) {
      P.line(tile.x + 3, GY + 13, tile.x + Math.floor(tile.w * 0.45), GY + 16, '#2c1c44');
      P.line(tile.x + Math.floor(tile.w * 0.45), GY + 16, tile.x + Math.floor(tile.w * 0.6), GY + 14, '#2c1c44');
    }
  }
  // Foreground corner rocks.
  for (const rx of [0, LOW_W - 30]) {
    P.poly([[rx, LOW_H], [rx, LOW_H - 7], [rx + 13, LOW_H - 10], [rx + 22, LOW_H - 6], [rx + 30, LOW_H - 8], [rx + 30, LOW_H]], '#150c24');
    P.poly([[rx, LOW_H - 7], [rx + 13, LOW_H - 10], [rx + 22, LOW_H - 6], [rx + 14, LOW_H - 8]], '#241539');
  }
}

function lanternRig(P, frame) {
  const C = STAGE_COLORS;
  const leftX = 14;
  const rightX = LOW_W - 14;
  const topY = 32;
  for (const pxX of [leftX, rightX]) {
    P.ellipse(pxX, GY + 1, 7, 2, '#0d0616');
    P.rect(pxX - 4, GY - 5, 8, 5, C.gateStone[1]);
    P.rect(pxX - 1, topY, 3, GY - 5 - topY, C.gateWood[1]);
    P.rect(pxX - 1, topY, 1, GY - 5 - topY, C.gateWood[2]);
    P.rect(pxX - 5, topY - 2, 10, 2, C.gateWood[1]);
  }
  // Sagging rope, stepped.
  let prev = null;
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const x = (1 - t) * (1 - t) * leftX + 2 * (1 - t) * t * (LOW_W / 2) + t * t * rightX;
    const y = (1 - t) * (1 - t) * topY + 2 * (1 - t) * t * (topY + 22) + t * t * topY;
    if (prev) P.line(prev[0], prev[1], x, y, '#140c20');
    prev = [x, y];
  }
  const drops = [0.08, 0.24, 0.4, 0.6, 0.76, 0.92];
  drops.forEach((t, i) => {
    const x = (1 - t) * (1 - t) * leftX + 2 * (1 - t) * t * (LOW_W / 2) + t * t * rightX;
    const y = (1 - t) * (1 - t) * topY + 2 * (1 - t) * t * (topY + 22) + t * t * topY;
    const sway = Math.round(Math.sin(frame * 0.025 + i * 1.7));
    P.line(x, y, x + sway, y + 6, '#140c20');
    lantern(P, x + sway, y + 10, 3, 4);
  });
  for (const pxX of [38, LOW_W - 38]) {
    P.ellipse(pxX, GY + 1, 6, 2, '#0d0616');
    P.rect(pxX - 3, GY - 4, 7, 4, C.gateStone[1]);
    P.rect(pxX - 1, GY - 9, 2, 5, C.gateStone[2]);
    lantern(P, pxX, GY - 12, 3, 3);
  }
}

function lantern(P, x, y, rx, ry) {
  const C = STAGE_COLORS;
  P.ditherDisc(x, y, rx * 2, '#8a5a1e', 0.33);
  P.ellipse(x, y, rx, ry, C.lantern);
  P.ellipse(x - 1, y - 1, Math.max(1, rx - 1), Math.max(1, ry - 1), C.lanternCore);
  P.line(x, y - ry, x, y + ry, '#7a3b12');
  P.rect(x - rx, y - ry - 1, rx * 2 + 1, 1, '#7a3b12');
  P.rect(x - rx, y + ry, rx * 2 + 1, 1, '#7a3b12');
  P.px(x, y, '#fffbe8');
}
