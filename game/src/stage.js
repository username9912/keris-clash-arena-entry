// The sunset arena stage, drawn as true pixels into the 640x360
// world buffer (upscaled x2 by the renderer). Grounding rule:
// every solid object stands on the floor line (LOW_GROUND) or on
// the crowd terrace whose base meets that line. Gates sit on
// stone bases, lanterns hang from ropes between grounded poles,
// trees rise from behind the terrace wall. Nothing floats. V7
// adds 2.5D depth: six parallax layers driven by the camera
// midpoint, atmospheric haze on the far ridges (pre-blended
// toward the sky hue), a 24-band sky gradient, and dark
// foreground framing rocks. The stage stays darker and quieter
// than the sprites.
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
  for (let i = 0; i < 170; i++) {
    crowd.push({
      x: 6 + Math.floor(rng() * (LOW_W - 12)),
      row: i % 3,
      bob: rng() * Math.PI * 2,
      tone: rng(),
      shirt: Math.floor(rng() * 6),
      skin: Math.floor(rng() * 3),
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

const SKY_STOPS = ['#160a30', '#2c1750', '#4d1f52', '#7c2753', '#b8433a', '#e05c2e', '#f07a3a'];
function hexLerp(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const mix = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `#${mix.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
const SKY_BANDS = Array.from({ length: 24 }, (_, i) => {
  const t = (i / 23) * (SKY_STOPS.length - 1);
  const k = Math.min(SKY_STOPS.length - 2, Math.floor(t));
  return hexLerp(SKY_STOPS[k], SKY_STOPS[k + 1], t - k);
});
const SHIRTS = ['#3a2a52', '#5c2e3e', '#274b5c', '#6b4a2a', '#43306b', '#2e5c46'];
const SKINS = ['#8a5a3b', '#a66a3e', '#c98a5e'];

export function drawStage(ctx, stage, frame, camX = LOW_W / 2) {
  const P = makePixel(ctx);
  const C = STAGE_COLORS;
  // Parallax: far layers lag the camera, near layers follow.
  const layer = (factor, fn) => {
    const shift = Math.round((camX - LOW_W / 2) * (1 - factor) * 0.35);
    ctx.save();
    ctx.translate(shift, 0);
    fn();
    ctx.restore();
  };

  // Sky layer (0.05): 24-band dusk gradient, dithered seams.
  layer(0.05, () => {
    const bandH = Math.ceil(GY / SKY_BANDS.length);
    SKY_BANDS.forEach((tone, i) => {
      P.rect(-60, i * bandH, LOW_W + 120, bandH + 1, tone);
      if (i > 0) P.ditherRect(-60, i * bandH - 1, LOW_W + 120, 2, tone, 0.5);
    });
    // Pixel clouds: flat clusters drifting slowly.
    P.rect(80 + Math.floor(Math.sin(frame * 0.004) * 6), 52, 68, 6, '#8c4a5e');
    P.rect(96, 58, 40, 4, '#8c4a5e');
    P.rect(300, 36, 88, 6, '#7c3f58');
    P.rect(320, 42, 48, 4, '#7c3f58');
    P.rect(496, 64, 60, 6, '#8c4a5e');
    P.rect(508, 70, 36, 4, '#7c3f58');
    // Birds: wing marks.
    for (let i = 0; i < 6; i++) {
      const bx = 140 + i * 70 + Math.floor(Math.sin(frame * 0.01 + i) * 3);
      const by = 70 + (i % 3) * 12 + Math.floor(Math.sin(frame * 0.05 + i * 2) * 2);
      P.px(bx - 3, by, '#1d0f38'); P.px(bx - 2, by - 2, '#1d0f38'); P.px(bx - 1, by - 1, '#1d0f38');
      P.px(bx, by, '#1d0f38');
      P.px(bx + 1, by - 1, '#1d0f38'); P.px(bx + 2, by - 2, '#1d0f38'); P.px(bx + 3, by, '#1d0f38');
    }
    // Sun disc on the horizon with stepped dithered glow.
    const sunX = LOW_W / 2;
    const sunY = GY - 84;
    P.ditherDisc(sunX, sunY, 66, '#d97a36', 0.33);
    P.disc(sunX, sunY, 42, C.sun);
    P.disc(sunX, sunY, 29, C.sunCore);
    P.disc(sunX - 8, sunY - 8, 10, '#fffbe8');
  });

  // Far ridge (0.3) with atmospheric haze: tones pre-blended
  // toward the sky hue, plus a dithered haze wash at its base.
  layer(0.3, () => {
    ridge(P, '#5d3a6e', '#7a5290', [
      [-80, GY - 76], [84, GY - 132], [160, GY - 88], [260, GY - 148],
      [350, GY - 100], [450, GY - 136], [540, GY - 92], [720, GY - 124],
    ]);
    P.ditherRect(-60, GY - 96, LOW_W + 120, 30, '#9c5a6e', 0.33);
  });

  // Near ridge + pagoda + trees (0.5).
  layer(0.5, () => {
    ridge(P, C.mountainNear, C.mountainNearLight, [
      [-80, GY - 48], [116, GY - 84], [236, GY - 56], [380, GY - 88],
      [504, GY - 54], [720, GY - 80],
    ]);
    pagoda(P, LOW_W / 2, GY - 96);
    tree(P, 152, 76, 1);
    tree(P, 492, 88, -1);
    tree(P, 320, 60, 1);
  });

  // Terrace + gates (0.75).
  layer(0.75, () => {
    terrace(P, stage, frame);
    gate(P, 48, frame);
    gate(P, LOW_W - 112, frame);
  });

  // Arena floor (1.0, world locked) + lantern rig.
  floor(P, stage);
  lanternRig(P, frame);

  // Ember motes drifting up.
  for (const mote of stage.sparks) {
    const rise = (frame * mote.speed + mote.phase * 24) % 148;
    const y = GY - 12 - rise;
    const x = mote.x + Math.floor(Math.sin(frame * 0.02 + mote.phase) * 6);
    if (Math.sin(frame * 0.03 + mote.phase) > -0.4) { P.px(x, y, '#ffb03a'); P.px(x, y + 1, '#e05c2e'); }
  }

  // Foreground (1.12): dark framing rocks at the bottom
  // corners, drawn over the floor edge like a 2.5D stage lip.
  layer(1.12, () => {
    for (const rx of [-20, LOW_W - 40]) {
      P.poly([[rx, LOW_H], [rx, LOW_H - 22], [rx + 30, LOW_H - 30], [rx + 52, LOW_H - 18], [rx + 60, LOW_H - 24], [rx + 60, LOW_H]], '#0d0616');
      P.poly([[rx, LOW_H - 22], [rx + 30, LOW_H - 30], [rx + 52, LOW_H - 18], [rx + 30, LOW_H - 22]], '#1d1230');
      P.px(rx + 18, LOW_H - 24, '#3a2560');
      P.px(rx + 40, LOW_H - 20, '#3a2560');
    }
  });

  // Vignette: dithered dark corners, clear of the HUD band.
  P.ditherRect(0, LOW_H - 20, 44, 20, '#12081f', 0.5);
  P.ditherRect(LOW_W - 44, LOW_H - 20, 44, 20, '#12081f', 0.5);
}

function ridge(P, dark, light, points) {
  const polyPts = [[-80, GY], ...points, [LOW_W + 80, GY]];
  P.poly(polyPts, dark);
  for (let i = 0; i + 1 < points.length; i++) {
    P.line(points[i][0], points[i][1], points[i + 1][0], points[i + 1][1], light);
  }
  for (const [x, y] of points) {
    if (y < GY - 116) { P.px(x, y, '#e8d8f0'); P.px(x - 2, y + 2, '#c9a8d8'); P.px(x + 2, y + 2, '#c9a8d8'); P.px(x, y + 3, '#c9a8d8'); }
  }
}

function pagoda(P, cx, baseY) {
  // Castle keep silhouette: two towers with battlements, a
  // central spire, lit windows and a hanging banner.
  const dark = '#1c1440';
  const lit = '#45347e';
  P.rect(cx - 34, baseY, 68, 36, dark);
  P.rect(cx - 34, baseY, 5, 36, lit);
  for (const tx of [cx - 40, cx + 28]) {
    P.rect(tx, baseY - 22, 12, 58, dark);
    P.rect(tx, baseY - 22, 3, 58, lit);
    for (let i = 0; i < 3; i++) P.rect(tx + i * 5, baseY - 28, 3, 6, dark);
    P.px(tx + 6, baseY - 8, '#ffb03a');
    P.px(tx + 6, baseY + 8, '#ffb03a');
  }
  P.rect(cx - 9, baseY - 40, 18, 40, dark);
  P.poly([[cx - 13, baseY - 40], [cx + 13, baseY - 40], [cx, baseY - 62]], dark);
  P.px(cx, baseY - 63, '#ffd166');
  P.rect(cx - 3, baseY - 30, 6, 9, '#ffb03a');
  P.rect(cx - 2, baseY + 12, 5, 12, '#ffb03a');
  P.poly([[cx - 6, baseY + 4], [cx + 6, baseY + 4], [cx + 4, baseY + 18], [cx, baseY + 14], [cx - 4, baseY + 18]], '#8c2f22');
  P.px(cx, baseY + 10, '#ffd166');
}

function tree(P, x, height, dir) {
  const C = STAGE_COLORS;
  P.rect(x - 4, GY - Math.floor(height * 0.55), 8, Math.floor(height * 0.55), C.treeDark);
  P.thickLine(x, GY - Math.floor(height * 0.5), x + dir * 16, GY - Math.floor(height * 0.72), 2, C.treeDark);
  P.thickLine(x, GY - Math.floor(height * 0.55), x - dir * 13, GY - Math.floor(height * 0.7), 2, C.treeDark);
  P.disc(x, GY - Math.floor(height * 0.86), 22, C.treeMid);
  P.disc(x - 16 * dir, GY - Math.floor(height * 0.76), 16, C.treeMid);
  P.disc(x + 16 * dir, GY - Math.floor(height * 0.78), 18, C.treeMid);
  P.disc(x - 6, GY - Math.floor(height * 0.9), 8, '#33204d');
  P.px(x - 10, GY - Math.floor(height * 0.8), '#4a3566');
  P.px(x + 8, GY - Math.floor(height * 0.84), '#4a3566');
}

function terrace(P, stage, frame) {
  const C = STAGE_COLORS;
  const topY = GY - 60;
  P.rect(0, topY, LOW_W, GY - topY, C.terrace);
  P.rect(0, topY, LOW_W, 4, C.terraceEdge);
  P.rect(0, topY + 18, LOW_W, 2, '#4a3566');
  P.rect(0, topY + 38, LOW_W, 2, '#4a3566');
  for (const person of stage.crowd) {
    const rowY = topY + 8 + person.row * 18;
    const bob = Math.sin(frame * 0.07 + person.bob) > 0.4 ? -2 : 0;
    P.rect(person.x - 6, rowY + bob + 8, 13, 8, SHIRTS[person.shirt]);
    P.rect(person.x - 2, rowY + bob + 6, 5, 2, SKINS[person.skin]);
    P.rect(person.x - 4, rowY + bob, 8, 6, SKINS[person.skin]);
    P.rect(person.x - 4, rowY + bob, 8, 2, '#241414');
    P.px(person.x - 2, rowY + bob + 3, '#241414');
    P.px(person.x + 2, rowY + bob + 3, '#241414');
    P.px(person.x - 6, rowY + bob + 8, SHIRTS[person.shirt]);
    P.px(person.x + 6, rowY + bob + 8, SHIRTS[person.shirt]);
    if (person.tone > 0.82) {
      const lift = Math.sin(frame * 0.11 + person.bob) > 0 ? -2 : 0;
      P.line(person.x + 4, rowY + bob + 6, person.x + 8, rowY + bob - 4 + lift, SKINS[person.skin]);
    }
  }
  // Fence posts planted at the floor.
  P.rect(0, GY - 22, LOW_W, 4, C.fence);
  for (let x = 6; x < LOW_W; x += 22) P.rect(x, GY - 28, 4, 28, C.fence);
}

function gate(P, x, frame) {
  const C = STAGE_COLORS;
  const stone = C.gateStone;
  const wood = C.gateWood;
  const w = 64;
  const h = 98;
  P.ellipse(x + w / 2, GY + 2, 40, 4, '#0d0616');
  P.rect(x - 4, GY - 10, 18, 10, stone[1]);
  P.rect(x + w - 14, GY - 10, 18, 10, stone[1]);
  P.rect(x - 4, GY - 10, 18, 2, stone[2]);
  P.rect(x + w - 14, GY - 10, 18, 2, stone[2]);
  P.rect(x, GY - h, 10, h - 8, stone[1]);
  P.rect(x + w - 10, GY - h, 10, h - 8, stone[1]);
  P.rect(x, GY - h, 4, h - 8, stone[2]);
  P.rect(x + w - 10, GY - h, 4, h - 8, stone[2]);
  P.rect(x + 8, GY - h, 2, h - 8, stone[0]);
  P.rect(x + w - 2, GY - h, 2, h - 8, stone[0]);
  for (const by of [GY - h + 24, GY - h + 52]) {
    P.rect(x, by, 10, 4, stone[3]);
    P.rect(x + w - 10, by, 10, 4, stone[3]);
  }
  P.rect(x - 8, GY - h - 12, w + 16, 10, wood[1]);
  P.rect(x - 8, GY - h - 12, w + 16, 2, wood[3]);
  P.rect(x - 4, GY - h + 14, w + 8, 6, wood[1]);
  P.rect(x + w / 2 - 2, GY - h - 18, 6, 6, wood[3]);
  P.line(x + w / 2 - 8, GY - h + 20, x + w / 2 - 8, GY - h + 30, wood[0]);
  P.line(x + w / 2 + 8, GY - h + 20, x + w / 2 + 8, GY - h + 30, wood[0]);
  P.rect(x + w / 2 - 12, GY - h + 30, 24, 16, wood[2]);
  P.polyOutline([[x + w / 2 - 12, GY - h + 30], [x + w / 2 + 12, GY - h + 30], [x + w / 2 + 12, GY - h + 46], [x + w / 2 - 12, GY - h + 46]], C.emblem);
  P.px(x + w / 2, GY - h + 38, C.emblem);
  P.px(x + w / 2 - 4, GY - h + 38, C.emblem);
  P.px(x + w / 2 + 4, GY - h + 38, C.emblem);
  for (const bx of [x + 4, x + w - 14]) {
    const sway = Math.round(Math.sin(frame * 0.03 + bx * 0.2) * 2);
    P.poly([[bx, GY - h + 20], [bx + 10, GY - h + 20], [bx + 10 + sway, GY - h + 48], [bx + 4 + sway, GY - h + 44], [bx + sway, GY - h + 48]], '#8c2f22');
    P.rect(bx + 2, GY - h + 24, 6, 2, C.emblem);
    P.px(bx + 4 + sway, GY - h + 34, C.emblem);
  }
}

function floor(P, stage) {
  const C = STAGE_COLORS;
  P.rect(0, GY, LOW_W, LOW_H - GY, C.groundFront);
  P.rect(0, GY, LOW_W, 16, C.groundTop);
  P.rect(0, GY, LOW_W, 2, C.groundLine);
  P.ditherRect(0, GY + 2, LOW_W, 6, '#6b4d8f', 0.5);
  for (let i = 0; i <= 10; i++) {
    const bx = (LOW_W / 10) * i;
    const tx = LOW_W / 2 + (bx - LOW_W / 2) * 0.82;
    P.line(tx, GY + 2, bx, GY + 16, '#1d1230');
  }
  P.line(0, GY + 8, LOW_W, GY + 8, '#1d1230');
  // Arcane rune circle etched in the arena floor.
  P.ellipseOutline(LOW_W / 2, GY + 8, 66, 6, '#8a6b2e');
  P.ellipseOutline(LOW_W / 2, GY + 8, 48, 4, '#5e4a9e');
  P.ellipse(LOW_W / 2, GY + 8, 24, 2, '#6b5322');
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    P.px(LOW_W / 2 + Math.round(Math.cos(a) * 56), GY + 8 + Math.round(Math.sin(a) * 5), '#ffd166');
  }
  for (const tile of stage.tiles) {
    P.polyOutline([[tile.x, GY + 22], [tile.x + tile.w, GY + 22], [tile.x + tile.w, GY + 42], [tile.x, GY + 42]], '#2c1c44');
    if (tile.crack) {
      P.line(tile.x + 6, GY + 26, tile.x + Math.floor(tile.w * 0.45), GY + 32, '#2c1c44');
      P.line(tile.x + Math.floor(tile.w * 0.45), GY + 32, tile.x + Math.floor(tile.w * 0.6), GY + 28, '#2c1c44');
    }
  }
  for (const rx of [0, LOW_W - 60]) {
    P.poly([[rx, LOW_H], [rx, LOW_H - 14], [rx + 26, LOW_H - 20], [rx + 44, LOW_H - 12], [rx + 60, LOW_H - 16], [rx + 60, LOW_H]], '#150c24');
    P.poly([[rx, LOW_H - 14], [rx + 26, LOW_H - 20], [rx + 44, LOW_H - 12], [rx + 28, LOW_H - 16]], '#241539');
  }
}

function lanternRig(P, frame) {
  const C = STAGE_COLORS;
  const leftX = 28;
  const rightX = LOW_W - 28;
  const topY = 64;
  for (const pxX of [leftX, rightX]) {
    P.ellipse(pxX, GY + 2, 14, 4, '#0d0616');
    P.rect(pxX - 8, GY - 10, 16, 10, C.gateStone[1]);
    P.rect(pxX - 2, topY, 5, GY - 10 - topY, C.gateWood[1]);
    P.rect(pxX - 2, topY, 2, GY - 10 - topY, C.gateWood[2]);
    P.rect(pxX - 10, topY - 4, 20, 4, C.gateWood[1]);
  }
  let prev = null;
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const x = (1 - t) * (1 - t) * leftX + 2 * (1 - t) * t * (LOW_W / 2) + t * t * rightX;
    const y = (1 - t) * (1 - t) * topY + 2 * (1 - t) * t * (topY + 44) + t * t * topY;
    if (prev) P.line(prev[0], prev[1], x, y, '#140c20');
    prev = [x, y];
  }
  const drops = [0.08, 0.24, 0.4, 0.6, 0.76, 0.92];
  drops.forEach((t, i) => {
    const x = (1 - t) * (1 - t) * leftX + 2 * (1 - t) * t * (LOW_W / 2) + t * t * rightX;
    const y = (1 - t) * (1 - t) * topY + 2 * (1 - t) * t * (topY + 44) + t * t * topY;
    const sway = Math.round(Math.sin(frame * 0.025 + i * 1.7) * 2);
    P.line(x, y, x + sway, y + 12, '#140c20');
    lantern(P, x + sway, y + 20, 6, 8);
  });
  for (const pxX of [76, LOW_W - 76]) {
    P.ellipse(pxX, GY + 2, 12, 4, '#0d0616');
    P.rect(pxX - 6, GY - 8, 14, 8, C.gateStone[1]);
    P.rect(pxX - 2, GY - 18, 4, 10, C.gateStone[2]);
    lantern(P, pxX, GY - 24, 6, 6);
  }
}

function lantern(P, x, y, rx, ry) {
  const C = STAGE_COLORS;
  P.ditherDisc(x, y, rx * 2, '#8a5a1e', 0.33);
  P.ellipse(x, y, rx, ry, C.lantern);
  P.ellipse(x - 2, y - 2, Math.max(1, rx - 2), Math.max(1, ry - 2), C.lanternCore);
  P.line(x, y - ry, x, y + ry, '#7a3b12');
  P.rect(x - rx, y - ry - 2, rx * 2 + 1, 2, '#7a3b12');
  P.rect(x - rx, y + ry, rx * 2 + 1, 2, '#7a3b12');
  P.px(x, y, '#fffbe8');
}
