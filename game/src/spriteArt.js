// AI sprite fighters (V11): pre-rendered realistic 2.5D character
// sprites (generated images, background cut out with rembg) drawn
// pose-to-pose in place of the procedural canvas figures. Poses:
// idle, jab, heavy, special, ult, hit, block, win, ko. Sprites face
// right; facing flips them. Falls back to the V10 canvas art in
// render.js while images load or if an asset is missing.
import { STATE } from './fighters.js';

const POSES = ['idle', 'jab', 'heavy', 'special', 'ult', 'hit', 'block', 'win', 'ko'];
const CHARS = ['wizard', 'dwarf'];
const images = new Map();
const whiteCache = new Map();

function loadImage(src) {
  const img = new Image();
  img.src = src;
  return img;
}

for (const c of CHARS) {
  for (const p of POSES) images.set(`${c}-${p}`, loadImage(`assets/${c}-${p}.png`));
  images.set(`${c}-portrait`, loadImage(`assets/${c}-portrait.png`));
}
window.__spritesLoaded = 0;
for (const img of images.values()) {
  if (img.complete) window.__spritesLoaded++;
  else img.addEventListener('load', () => { window.__spritesLoaded++; });
}
window.__spritesTotal = images.size;

export function spriteReady(char, pose) {
  const img = images.get(`${char}-${pose}`);
  return !!(img && img.complete && img.naturalWidth > 0);
}

function whiteVersion(img) {
  if (whiteCache.has(img)) return whiteCache.get(img);
  const cv = document.createElement('canvas');
  cv.width = img.naturalWidth;
  cv.height = img.naturalHeight;
  const c = cv.getContext('2d');
  c.drawImage(img, 0, 0);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, cv.width, cv.height);
  whiteCache.set(img, cv);
  return cv;
}

function pickPose(f) {
  if (f.state === STATE.KO || f.state === STATE.KNOCKDOWN) return 'ko';
  if (f.state === STATE.WIN) return 'win';
  if (f.state === STATE.HITSTUN || f.state === STATE.BLOCKSTUN) return 'hit';
  if (f.blocking) return 'block';
  if (f.state === STATE.ATTACK && f.attack) {
    const m = f.attack;
    if (f.stateT < m.startup) return 'idle';
    switch (m.id) {
      case 'ult': return 'ult';
      case 'special': return 'special';
      case 'heavy': case 'kick': case 'sweep': case 'jumpAtk': return 'heavy';
      default: return 'jab';
    }
  }
  return 'idle';
}

export function drawSpriteFighter(ctx, f, groundY) {
  const poseName = pickPose(f);
  const img = images.get(`${f.id}-${poseName}`);
  if (!img || !img.complete || img.naturalWidth === 0) return false;

  const down = poseName === 'ko';
  const targetH = down ? f.def.height * 0.34 : f.def.height;
  const scale = targetH / img.naturalHeight;
  const w = img.naturalWidth * scale;
  const h = targetH;

  let bob = 0;
  let squashY = 1;
  let leanX = 0;
  if (!down && f.state !== STATE.ATTACK) {
    if (f.state === STATE.WALK) bob = Math.abs(Math.sin(f.animT * 0.32)) * 5;
    else if (f.state === STATE.IDLE) bob = Math.sin(f.animT * 0.09) * 2.2;
  }
  if (f.state === STATE.ATTACK && f.attack && f.stateT < f.attack.startup) leanX = -7;
  if (f.crouching || f.state === STATE.CROUCH) squashY = 0.84;
  if (f.squash > 0) squashY *= 0.96;

  ctx.save();
  ctx.translate(f.x, groundY - f.y);
  ctx.scale(f.facing, 1);

  // Contact shadow (shrinks while airborne).
  const shadowScale = Math.max(0.35, 1 - f.y / 260);
  ctx.fillStyle = 'rgba(13, 6, 22, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 10, f.def.width * (down ? 1.9 : 0.95) * shadowScale, 12 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Some AI poses carry effects (magic swirl, dragging hammer)
  // below the feet inside the sprite box; sink those poses so the
  // feet land on the ground line.
  const SINK = {
    'wizard-ult': 22, 'wizard-special': 6, 'wizard-jab': 4,
    'dwarf-hit': 12, 'dwarf-block': 8, 'dwarf-special': 6, 'dwarf-jab': 4,
    'wizard-ko': 6, 'dwarf-ko': 6,
  };
  const sink = SINK[`${f.id}-${poseName}`] || 0;
  ctx.translate(leanX, -bob + sink);
  ctx.scale(1, squashY);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, -w / 2, -h, w, h);
  if (f.flash > 0) {
    ctx.globalAlpha = Math.min(0.85, f.flash * 0.3);
    ctx.drawImage(whiteVersion(img), -w / 2, -h, w, h);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  return true;
}

// Portrait bust from the sprite head crop on a dark plate. The
// canvas is returned immediately and repainted once the image
// loads, so the HUD cache never sticks on a blank bust.
export function makeSpritePortrait(f) {
  const size = 192;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');
  const img = images.get(`${f.id}-portrait`);
  function paint() {
    ctx.fillStyle = f.def.colors.dark;
    ctx.fillRect(0, 0, size, size);
    const g = ctx.createRadialGradient(size * 0.6, size * 0.35, 10, size / 2, size / 2, size * 0.75);
    g.addColorStop(0, 'rgba(255, 233, 168, 0.25)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    if (img && img.complete && img.naturalWidth > 0) {
      const s = Math.max(size / img.naturalWidth, size / img.naturalHeight);
      const w = img.naturalWidth * s;
      const h = img.naturalHeight * s;
      ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
    }
  }
  paint();
  if (img && !img.complete) img.addEventListener('load', paint);
  return cv;
}
