// All drawing: two fully bodied code-drawn fighters, HUD, banners,
// sparks, damage numbers and menu panels. Fighters are built from
// filled, shaded body parts (head, torso, arms, legs, outfit,
// weapon) posed per state, with a dark outline and a contact
// shadow, so every move reads at a glance. The keris fighter is
// slim in red and gold with a wavy blade; the gate fighter is bulky
// in teal armour with a long spear. Silhouettes stay distinct even
// when the frame is shrunk to judge size.
import { FIELD, FONT, FONT_UI, ROUND, STAGE_COLORS } from './config.js';
import { STATE } from './fighters.js';
import { MOVESETS } from './moves.js';
import { drawStage } from './stage.js';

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

  // ---------- small shape helpers ----------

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

  // A tapered limb segment between two joints, with a darker shade
  // strip along its lower edge. Filled, never a bare line.
  function limb(x1, y1, x2, y2, w1, w2, ramp, tone = 2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    poly([
      [x1 + nx * w1, y1 + ny * w1],
      [x2 + nx * w2, y2 + ny * w2],
      [x2 - nx * w2, y2 - ny * w2],
      [x1 - nx * w1, y1 - ny * w1],
    ], ramp[tone]);
    poly([
      [x1 - nx * w1 * 0.25, y1 - ny * w1 * 0.25],
      [x2 - nx * w2 * 0.25, y2 - ny * w2 * 0.25],
      [x2 - nx * w2, y2 - ny * w2],
      [x1 - nx * w1, y1 - ny * w1],
    ], ramp[Math.max(0, tone - 1)], false);
    ctx.fillStyle = ramp[tone];
    ctx.beginPath();
    ctx.arc(x1, y1, w1, 0, Math.PI * 2);
    ctx.arc(x2, y2, w2, 0, Math.PI * 2);
    ctx.fill();
  }

  function shoe(x, y, dirSign, ramp) {
    poly([
      [x - 8, y - 7], [x + 12 * dirSign, y - 6], [x + 16 * dirSign, y],
      [x - 9, y],
    ], ramp[1]);
    ctx.fillStyle = ramp[3];
    ctx.fillRect(x - 8, y - 3, 22, 3);
  }

  function hand(x, y, ramp) {
    ctx.fillStyle = ramp[2];
    ctx.beginPath();
    ctx.arc(x, y, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = ramp[3];
    ctx.beginPath();
    ctx.arc(x - 2, y - 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---------- fighter ----------

  function skeleton(f) {
    const bulky = f.def.build === 'bulky';
    const t = f.animT;
    const crouch = f.crouching || f.state === STATE.CROUCH;
    const air = f.y > 0;
    const bounce = f.state === STATE.IDLE ? Math.sin(t * 0.11) * 2.6 : 0;
    const hipY = (bulky ? -98 : -90) + (crouch ? 36 : 0) + bounce;
    const chestY = hipY - (bulky ? 44 : 40) + (crouch ? 8 : 0);
    const neckY = chestY - 12;
    const headR = bulky ? 17 : 15;
    const lean = f.state === STATE.HITSTUN ? -13 : f.state === STATE.BLOCKSTUN ? -7
      : f.state === STATE.ATTACK ? 7 : 0;
    const head = { x: 7 + lean, y: neckY - headR + 3, r: headR };
    const waistW = bulky ? 27 : 20;
    const chestW = bulky ? 32 : 24;

    const move = f.state === STATE.ATTACK ? f.attack : null;
    const active = move && f.stateT >= move.startup && f.stateT < move.startup + move.active;
    const windup = move && f.stateT < move.startup;
    const win = f.state === STATE.WIN;

    // Legs by pose.
    let legB = { hip: [-9, hipY], knee: [-18, hipY + 44], foot: [-24, 0] };
    let legF = { hip: [11, hipY], knee: [20, hipY + 44], foot: [28, 0] };
    if (f.state === STATE.WALK) {
      const s = Math.sin(t * 0.34);
      legB = { hip: [-9, hipY], knee: [-16 - s * 12, hipY + 42], foot: [-22 - s * 20, -Math.max(0, s) * 7] };
      legF = { hip: [11, hipY], knee: [18 + s * 12, hipY + 42], foot: [26 + s * 20, -Math.max(0, -s) * 7] };
    } else if (crouch) {
      legB = { hip: [-9, hipY], knee: [6, hipY + 26], foot: [-14, 0] };
      legF = { hip: [11, hipY], knee: [34, hipY + 24], foot: [30, 0] };
    } else if (air) {
      legB = { hip: [-9, hipY], knee: [-6, hipY + 38], foot: [-16, -30] };
      legF = { hip: [11, hipY], knee: [26, hipY + 34], foot: [20, -18] };
    }
    if (move && move.id === 'kick') {
      legF = active
        ? { hip: [11, hipY], knee: [62, hipY + 18], foot: [112, hipY + 24] }
        : { hip: [11, hipY], knee: [34, hipY + 30], foot: [30, -8] };
    }
    if (move && move.id === 'sweep') {
      legF = active
        ? { hip: [11, hipY + 22], knee: [64, -12], foot: [116, -4] }
        : { hip: [11, hipY + 22], knee: [30, -16], foot: [28, 0] };
    }

    // Arms by pose.
    let armB = { sh: [-chestW + 4 + lean, chestY + 8], el: [-chestW - 8 + lean, chestY + 30], hand: [-chestW + 2 + lean, chestY + 46] };
    let armF = { sh: [chestW - 5 + lean, chestY + 8], el: [chestW + 8 + lean, chestY + 26], hand: [chestW + 14 + lean, chestY + 18] };
    let pose = 'guard';
    if (win) {
      pose = 'win';
      armF = { sh: [chestW - 5, chestY + 6], el: [chestW + 10, chestY - 22], hand: [chestW + 6, chestY - 48] };
    } else if (f.state === STATE.HITSTUN) {
      pose = 'hurt';
      armF = { sh: [chestW - 5 + lean, chestY + 8], el: [chestW + 16 + lean, chestY + 6], hand: [chestW + 22 + lean, chestY - 12] };
      armB = { sh: [-chestW + 4 + lean, chestY + 8], el: [-chestW - 14 + lean, chestY + 18], hand: [-chestW - 18 + lean, chestY + 2] };
    } else if (f.blocking || f.state === STATE.BLOCKSTUN) {
      pose = 'block';
      armF = { sh: [chestW - 5 + lean, chestY + 8], el: [chestW + 12 + lean, chestY + 30], hand: [chestW + 10 + lean, chestY - 6] };
    } else if (move) {
      if (move.id === 'sweep') {
        pose = 'sweep';
        armF = { sh: [chestW - 5 + lean, chestY + 8], el: [30, chestY + 44], hand: [active ? 52 : 24, -26] };
      } else if (move.id === 'grab') {
        pose = 'grab';
        armF = { sh: [chestW - 5 + lean, chestY + 8], el: [chestW + 22 + lean, chestY + 16], hand: [active ? 74 : 46, chestY + 14] };
        armB = { sh: [-chestW + 4 + lean, chestY + 8], el: [10, chestY + 24], hand: [active ? 58 : 34, chestY + 28] };
      } else if (move.id === 'special') {
        pose = 'special';
        armF = { sh: [chestW - 5 + lean, chestY + 8], el: [chestW + 14 + lean, chestY + 24], hand: [active ? 58 : 18, chestY + 20] };
        armB = { sh: [-chestW + 4 + lean, chestY + 8], el: [6, chestY + 30], hand: [active ? 48 : 8, chestY + 30] };
      } else if (move.id === 'jumpAtk') {
        pose = 'jumpAtk';
        armF = { sh: [chestW - 5 + lean, chestY + 8], el: [chestW + 16 + lean, chestY + 30], hand: [active ? 62 : 34, chestY + 42] };
      } else if (move.id === 'kick') {
        pose = 'kick';
      } else {
        pose = 'strike';
        armF = active
          ? { sh: [chestW - 5 + lean, chestY + 8], el: [chestW + 30 + lean, chestY + 12], hand: [78 + lean, chestY + 10] }
          : windup
            ? { sh: [chestW - 5 + lean, chestY + 8], el: [chestW - 16 + lean, chestY + 22], hand: [-6 + lean, chestY + 26] }
            : { sh: [chestW - 5 + lean, chestY + 8], el: [chestW + 14 + lean, chestY + 20], hand: [40 + lean, chestY + 16] };
      }
    }
    return { bulky, hipY, chestY, neckY, head, waistW, chestW, lean, legB, legF, armB, armF, pose, move, active, crouch, air };
  }

  function drawFighter(f) {
    const ramp = f.def.ramp;
    const c = f.def.colors;
    const groundY = FIELD.groundY;
    const baseY = groundY - f.y;
    const dir = f.facing;
    const squash = f.squash > 0 ? 1 - f.squash * 0.012 : 1;
    const ko = f.state === STATE.KO || (f.state === STATE.KNOCKDOWN && f.hp <= 0);
    const down = f.state === STATE.KNOCKDOWN;

    // Contact shadow, wider when down.
    const shadowScale = Math.max(0.35, 1 - f.y / 260);
    ctx.fillStyle = 'rgba(8, 4, 16, 0.5)';
    ctx.beginPath();
    ctx.ellipse(f.x, groundY + 9, f.def.width * (ko || down ? 1.7 : 0.95) * shadowScale, 10 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(f.x, baseY);
    ctx.scale(dir * squash, 1 / squash);
    const flashWhite = f.flash > 0;

    if (ko || down) {
      drawDownBody(f, ramp, c, flashWhite);
      ctx.restore();
      drawNamePlate(f, groundY);
      return;
    }

    const s = skeleton(f);
    // Hit flash lifts every material to its lightest tone instead of
    // pure white, so the fighter stays coloured and readable.
    const lift = (r) => [r[3], r[3], r[3], r[3]];
    const skin = flashWhite ? lift(ramp.skin) : ramp.skin;
    const main = flashWhite ? lift(ramp.clothMain) : ramp.clothMain;
    const light = flashWhite ? lift(ramp.clothLight) : ramp.clothLight;
    const pants = flashWhite ? lift(ramp.pants) : ramp.pants;

    // Back arm (sleeve + skin forearm).
    limb(s.armB.sh[0], s.armB.sh[1], s.armB.el[0], s.armB.el[1], 9, 7, main, 1);
    limb(s.armB.el[0], s.armB.el[1], s.armB.hand[0], s.armB.hand[1], 6.5, 5, skin, 2);
    hand(s.armB.hand[0], s.armB.hand[1], skin);

    // Back leg (pants + shoe).
    limb(s.legB.hip[0], s.legB.hip[1], s.legB.knee[0], s.legB.knee[1], 10, 7.5, pants, 1);
    limb(s.legB.knee[0], s.legB.knee[1], s.legB.foot[0], s.legB.foot[1] - 4, 7, 5.5, pants, 2);
    shoe(s.legB.foot[0], s.legB.foot[1], 1, ramp.wood);

    // Torso: waist to chest, shaded, with belt and chest detail.
    const lean = s.lean;
    poly([
      [-s.waistW + lean, s.hipY + 10], [-s.chestW + lean, s.chestY],
      [s.chestW + lean, s.chestY], [s.waistW + lean, s.hipY + 10],
    ], main[2]);
    poly([
      [lean - 2, s.chestY], [s.chestW + lean, s.chestY],
      [s.waistW + lean, s.hipY + 10], [lean + 2, s.hipY + 10],
    ], main[3], false);
    poly([
      [-s.waistW + lean, s.hipY + 10], [-s.chestW + lean, s.chestY],
      [-s.chestW + 8 + lean, s.chestY], [-s.waistW + 7 + lean, s.hipY + 10],
    ], main[1], false);
    if (s.bulky) {
      // Armour chest plate: dark steel, lit top edge, two bands.
      poly([
        [-s.chestW + 6 + lean, s.chestY + 7], [s.chestW - 5 + lean, s.chestY + 7],
        [s.chestW - 9 + lean, s.hipY - 7], [-s.chestW + 10 + lean, s.hipY - 7],
      ], ramp.metal[1]);
      poly([
        [-s.chestW + 6 + lean, s.chestY + 7], [s.chestW - 5 + lean, s.chestY + 7],
        [s.chestW - 6 + lean, s.chestY + 13], [-s.chestW + 7 + lean, s.chestY + 13],
      ], ramp.metal[3], false);
      ctx.fillStyle = c.trim;
      ctx.fillRect(-s.chestW + 7 + lean, s.chestY + 20, s.chestW * 2 - 13, 3.5);
      ctx.fillRect(-s.chestW + 8 + lean, s.hipY - 16, s.chestW * 2 - 15, 3.5);
      ctx.strokeStyle = ramp.metal[0];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lean, s.chestY + 14);
      ctx.lineTo(lean, s.hipY - 9);
      ctx.stroke();
      ctx.fillStyle = ramp.metal[3];
      for (const rx of [-13, 13]) {
        ctx.beginPath();
        ctx.arc(rx + lean, s.chestY + 28, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Sash across the chest and a cream waist cloth.
      poly([
        [-s.chestW + 3 + lean, s.chestY + 16], [s.chestW - 2 + lean, s.chestY + 4],
        [s.chestW - 2 + lean, s.chestY + 16], [-s.chestW + 3 + lean, s.chestY + 28],
      ], light[2], false);
      poly([
        [-s.waistW - 2 + lean, s.hipY - 4], [s.waistW + 2 + lean, s.hipY - 4],
        [s.waistW - 3 + lean, s.hipY + 16], [-s.waistW + 3 + lean, s.hipY + 16],
      ], light[2]);
      ctx.fillStyle = c.trim;
      ctx.fillRect(-s.waistW - 2 + lean, s.hipY - 7, s.waistW * 2 + 4, 5);
    }
    // Belt with buckle.
    ctx.fillStyle = ramp.wood[1];
    ctx.fillRect(-s.waistW + lean, s.hipY + 2, s.waistW * 2, 8);
    ctx.fillStyle = c.trim;
    ctx.fillRect(-6 + lean, s.hipY + 3, 12, 6);
    // Neck.
    ctx.fillStyle = skin[1];
    ctx.fillRect(s.head.x - 6, s.neckY - 4, 12, 12);

    // Front leg.
    limb(s.legF.hip[0], s.legF.hip[1], s.legF.knee[0], s.legF.knee[1], 10.5, 8, pants, 2);
    limb(s.legF.knee[0], s.legF.knee[1], s.legF.foot[0], s.legF.foot[1] - 4, 7.5, 5.5, pants, 2);
    shoe(s.legF.foot[0], s.legF.foot[1], 1, ramp.wood);
    if (s.pose === 'kick' && s.active) {
      ctx.strokeStyle = 'rgba(255, 246, 220, 0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(40, s.hipY + 20, 74, -0.5, 0.35);
      ctx.stroke();
    }

    // Head.
    drawHead(f, s, skin, ramp, c, flashWhite);

    // Front arm + weapon.
    limb(s.armF.sh[0], s.armF.sh[1], s.armF.el[0], s.armF.el[1], 9.5, 7, main, 2);
    limb(s.armF.el[0], s.armF.el[1], s.armF.hand[0], s.armF.hand[1], 6.5, 5, skin, 2);
    if (s.pose === 'block') {
      ctx.fillStyle = 'rgba(79, 216, 232, 0.30)';
      ctx.strokeStyle = 'rgba(180, 245, 255, 0.95)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(s.chestW + 26 + lean, s.chestY + 26, 15, 54, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    drawWeapon(f, ramp, c, s.armF.hand[0], s.armF.hand[1], s.pose, s.active);
    hand(s.armF.hand[0], s.armF.hand[1], skin);

    ctx.restore();
    drawNamePlate(f, groundY);
  }

  function drawHead(f, s, skin, ramp, c, flashWhite) {
    const { x, y, r } = s.head;
    // Jaw and skull.
    ctx.fillStyle = skin[2];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = skin[1];
    ctx.beginPath();
    ctx.arc(x - r * 0.45, y + r * 0.35, r * 0.55, 0.4, 2.4);
    ctx.fill();
    ctx.fillStyle = skin[3];
    ctx.beginPath();
    ctx.ellipse(x + r * 0.3, y - r * 0.35, r * 0.42, r * 0.3, -0.4, 0, Math.PI * 2);
    ctx.fill();
    // Ear.
    ctx.fillStyle = skin[1];
    ctx.beginPath();
    ctx.arc(x - r * 0.55, y + 1, 4, 0, Math.PI * 2);
    ctx.fill();
    // Eye, brow, mouth (face turns toward the opponent).
    const hurt = f.state === STATE.HITSTUN;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.42, y - 1, 4.6, hurt ? 2 : 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#160f20';
    ctx.beginPath();
    ctx.arc(x + r * 0.55, y - 1, 2.1, 0, Math.PI * 2);
    ctx.fill();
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
    void flashWhite;
    if (f.id === 'keris') {
      // Udeng headband with knot and tail.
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
      ctx.beginPath();
      ctx.arc(x - r * 0.2, y - r * 1.02, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = OUT;
      ctx.stroke();
      poly([
        [x - r - 2, y - r * 0.3], [x - r - 10, y + r * 0.5],
        [x - r - 3, y + r * 0.95], [x - r + 4, y + r * 0.1],
      ], ramp.clothMain[2]);
      ctx.fillStyle = ramp.hair[1];
      ctx.beginPath();
      ctx.arc(x - r * 0.55, y - r * 0.1, r * 0.4, Math.PI * 0.7, Math.PI * 1.5);
      ctx.fill();
    } else {
      // Gate helm: dome, brim, crest and cheek guards.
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
      ctx.beginPath();
      ctx.ellipse(x + r * 0.25, y - r * 0.72, r * 0.5, r * 0.24, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c.trim;
      ctx.fillRect(x - r - 4, y - r * 0.12, r * 2 + 8, 5);
      poly([
        [x - 3, y - r * 1.35], [x + 3, y - r * 1.35],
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
    // Legs stretched along the floor.
    limb(-30, -16, -66, -12, 9, 7, pants, 1);
    limb(-66, -12, -96, -8, 6.5, 5, pants, 2);
    shoe(-100, -4, -1, ramp.wood);
    limb(-26, -22, -58, -24, 9, 7, pants, 2);
    limb(-58, -24, -88, -18, 6.5, 5, pants, 2);
    shoe(-92, -14, -1, ramp.wood);
    // Torso lying flat with belt and outfit detail.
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
    // Arm flopped out.
    limb(22, -26, 48, -14, 8, 6, main, 1);
    limb(48, -14, 66, -20, 5.5, 4.5, skin, 2);
    hand(68, -21, skin);
    // Head on the floor with closed eye.
    ctx.fillStyle = skin[2];
    ctx.beginPath();
    ctx.arc(56, -18, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(58, -20);
    ctx.lineTo(66, -16);
    ctx.moveTo(66, -20);
    ctx.lineTo(58, -16);
    ctx.stroke();
    if (f.id === 'keris') {
      ctx.fillStyle = main[2];
      ctx.fillRect(43, -31, 27, 7);
    } else {
      ctx.fillStyle = ramp.metal[2];
      ctx.beginPath();
      ctx.arc(56, -21, 15, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = OUT;
      ctx.stroke();
    }
    drawWeapon(f, ramp, c, 68, -21, 'down', false);
  }

  function drawWeapon(f, ramp, c, handX, handY, pose, active) {
    ctx.save();
    ctx.translate(handX, handY);
    if (f.id === 'keris') {
      const angle = pose === 'strike' ? -0.12 : pose === 'sweep' ? 0.55 : pose === 'win' ? -1.5
        : pose === 'down' ? 0.15 : pose === 'hurt' ? 0.75 : pose === 'special' ? -0.3 : 0.15;
      ctx.rotate(angle);
      if (active && (pose === 'strike' || pose === 'special')) {
        ctx.strokeStyle = 'rgba(255, 246, 220, 0.75)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(30, 0, 52, -0.7, 0.5);
        ctx.stroke();
      }
      // Wooden hilt with gold collar.
      ctx.fillStyle = ramp.wood[1];
      ctx.fillRect(-12, -3.5, 18, 7);
      ctx.fillStyle = c.trim;
      ctx.fillRect(5, -4.5, 5, 9);
      // Wavy keris blade with centre ridge.
      ctx.fillStyle = ramp.metal[3];
      ctx.beginPath();
      ctx.moveTo(10, -4);
      ctx.quadraticCurveTo(26, -10, 40, -4);
      ctx.quadraticCurveTo(54, 2, 72, -1);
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
      ctx.quadraticCurveTo(58, 2, 70, -1);
      ctx.stroke();
    } else {
      const angle = pose === 'strike' ? -0.04 : pose === 'sweep' ? 0.8 : pose === 'win' ? -1.25
        : pose === 'down' ? 0.06 : pose === 'hurt' ? 0.9 : pose === 'special' ? -0.2 : 0.3;
      ctx.rotate(angle);
      if (active && pose === 'strike') {
        ctx.strokeStyle = 'rgba(180, 245, 255, 0.7)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(60, -6);
        ctx.lineTo(150, -6);
        ctx.stroke();
      }
      // Long shaft through both hands.
      ctx.fillStyle = ramp.wood[1];
      ctx.fillRect(-86, -3, 196, 6);
      ctx.fillStyle = ramp.wood[3];
      ctx.fillRect(-86, -3, 196, 2);
      ctx.fillStyle = ramp.metal[1];
      ctx.fillRect(-88, -4, 8, 8);
      // Leaf blade with ridge and tassel.
      ctx.fillStyle = ramp.metal[3];
      ctx.beginPath();
      ctx.moveTo(108, -9);
      ctx.quadraticCurveTo(140, -3, 160, 0);
      ctx.quadraticCurveTo(140, 3, 108, 9);
      ctx.quadraticCurveTo(118, 0, 108, -9);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ramp.metal[0];
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(112, 0);
      ctx.lineTo(156, 0);
      ctx.stroke();
      ctx.fillStyle = c.trim;
      ctx.fillRect(100, -5, 9, 10);
      poly([[100, 4], [86, 20], [104, 16]], c.main);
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
      ctx.ellipse(0, 0, p.size * 1.8, p.size * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.ellipse(2, -1, p.size * 0.9, p.size * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 246, 220, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-p.size * 1.1, 0, p.size * 0.7, p.size * 0.4, 0, 0, Math.PI * 2);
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
      ctx.ellipse(r.x, r.y, r.radius, r.radius * 0.72, 0, 0, Math.PI * 2);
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

  // Mini head portrait inside the HUD frame, drawn with the same
  // headgear language as the fighter so the bar owner is obvious.
  function portrait(f, x, y, size, flip) {
    const ramp = f.def.ramp;
    const c = f.def.colors;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, 8);
    ctx.clip();
    ctx.fillStyle = STAGE_COLORS.panelInner;
    ctx.fillRect(x, y, size, size);
    ctx.translate(x + size / 2, y + size * 0.62);
    ctx.scale(flip ? -1 : 1, 1);
    // Shoulders.
    poly([[-size * 0.42, size * 0.4], [-size * 0.3, size * 0.08], [size * 0.3, size * 0.08], [size * 0.42, size * 0.4]], ramp.clothMain[2], false);
    const s = { head: { x: 2, y: -size * 0.18, r: size * 0.3 } };
    drawHead(f, s, ramp.skin, ramp, c, false);
    ctx.restore();
    ctx.strokeStyle = c.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, 8);
    ctx.stroke();
  }

  function drawHud(game) {
    const [a, b] = game.fighters;
    healthBar(a, 24, 22, 492, false);
    healthBar(b, FIELD.width - 24 - 492, 22, 492, true);
    meterBar(a, 24, 118, 356, false);
    meterBar(b, FIELD.width - 24 - 356, 118, 356, true);

    // Timer plate: chamfered, centred, number is the largest text.
    const tw = 136;
    const tx = FIELD.width / 2 - tw / 2;
    const ty = 14;
    poly([
      [tx + 16, ty], [tx + tw - 16, ty], [tx + tw, ty + 18],
      [tx + tw, ty + 66], [tx + tw - 16, ty + 86], [tx + 16, ty + 86],
      [tx, ty + 66], [tx, ty + 18],
    ], 'rgba(12, 8, 24, 0.94)');
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(tx + 16, ty); ctx.lineTo(tx + tw - 16, ty); ctx.lineTo(tx + tw, ty + 18);
    ctx.lineTo(tx + tw, ty + 66); ctx.lineTo(tx + tw - 16, ty + 86); ctx.lineTo(tx + 16, ty + 86);
    ctx.lineTo(tx, ty + 66); ctx.lineTo(tx, ty + 18);
    ctx.closePath();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `bold 56px ${FONT}`;
    ctx.fillStyle = game.timer <= 10 ? '#ff6b6b' : STAGE_COLORS.text;
    ctx.fillText(String(Math.max(0, Math.ceil(game.timer))), FIELD.width / 2, ty + 58);
    ctx.font = `bold 14px ${FONT_UI}`;
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`ROUND ${game.round}`, FIELD.width / 2, ty + 78);
    ctx.textAlign = 'left';

    comboCounter(a, 36, 196, false);
    comboCounter(b, FIELD.width - 36, 196, true);

    ctx.font = `bold 14px ${FONT_UI}`;
    ctx.fillStyle = 'rgba(255,246,232,0.9)';
    ctx.fillText(game.modeLabel, 28, FIELD.height - 16);
    ctx.textAlign = 'right';
    ctx.fillText('P pause   M mute', FIELD.width - 28, FIELD.height - 16);
    ctx.textAlign = 'left';
  }

  function healthBar(f, x, y, w, flip) {
    const frac = Math.max(0, f.hp / ROUND.maxHp);
    const chip = Math.max(0, f.chipHp / ROUND.maxHp);
    const barH = 30;
    const skew = 14;
    const barX = flip ? x : x + 66;
    const barW = w - 66;
    portrait(f, flip ? x + w - 58 : x, y - 2, 58, flip);
    // Angled frame.
    const frame = flip
      ? [[barX, y], [barX + barW, y], [barX + barW - skew, y + barH], [barX - skew, y + barH]]
      : [[barX + skew, y], [barX + barW, y], [barX + barW - skew, y + barH], [barX, y + barH]];
    poly(frame, STAGE_COLORS.hpBack);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(frame[0][0], frame[0][1]);
    for (let i = 1; i < frame.length; i++) ctx.lineTo(frame[i][0], frame[i][1]);
    ctx.closePath();
    ctx.clip();
    const chipW = barW * chip;
    ctx.fillStyle = STAGE_COLORS.hpChip;
    ctx.fillRect(flip ? barX + barW - chipW : barX, y, chipW, barH);
    const hpW = barW * frac;
    const low = frac < 0.25;
    ctx.fillStyle = low ? STAGE_COLORS.hpLow : STAGE_COLORS.hpFull;
    ctx.fillRect(flip ? barX + barW - hpW : barX, y, hpW, barH);
    ctx.fillStyle = low ? '#a81f1f' : STAGE_COLORS.hpFullDark;
    ctx.fillRect(flip ? barX + barW - hpW : barX, y + barH - 9, hpW, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(flip ? barX + barW - hpW : barX, y + 3, hpW, 5);
    // Segment ticks every 100 HP.
    ctx.fillStyle = 'rgba(20, 10, 32, 0.55)';
    for (let i = 1; i < 10; i++) {
      ctx.fillRect(barX + (barW * i) / 10 - 1, y + 3, 2, barH - 6);
    }
    ctx.restore();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(frame[0][0], frame[0][1]);
    for (let i = 1; i < frame.length; i++) ctx.lineTo(frame[i][0], frame[i][1]);
    ctx.closePath();
    ctx.stroke();
    // Name and HP number under the bar.
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillStyle = STAGE_COLORS.text;
    ctx.strokeStyle = 'rgba(10,6,20,0.85)';
    ctx.lineWidth = 4;
    ctx.textAlign = flip ? 'right' : 'left';
    const nameX = flip ? x + w - 66 : x + 66;
    ctx.strokeText(f.def.name, nameX, y + barH + 26);
    ctx.fillText(f.def.name, nameX, y + barH + 26);
    ctx.font = `bold 16px ${FONT_UI}`;
    ctx.fillStyle = '#ffd166';
    ctx.textAlign = flip ? 'left' : 'right';
    const hpX = flip ? x + 4 : x + w - 4;
    ctx.strokeText(`${Math.ceil(f.hp)} HP`, hpX, y + barH + 26);
    ctx.fillText(`${Math.ceil(f.hp)} HP`, hpX, y + barH + 26);
    // Round pips as diamonds beside the portrait.
    for (let i = 0; i < ROUND.winsNeeded; i++) {
      const px = flip ? x + w - 29 : x + 29;
      const py = y + 64 + i * 18;
      ctx.fillStyle = i < f.wins ? '#ffd166' : 'rgba(255,246,232,0.22)';
      ctx.beginPath();
      ctx.moveTo(px, py - 8);
      ctx.lineTo(px + 8, py);
      ctx.lineTo(px, py + 8);
      ctx.lineTo(px - 8, py);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.textAlign = 'left';
  }

  function meterBar(f, x, y, w, flip) {
    const frac = Math.max(0, Math.min(1, f.meter / ROUND.maxMeter));
    const barH = 16;
    const ready = f.meter >= ROUND.specialCost;
    poly([[x - 3, y - 3], [x + w + 3, y - 3], [x + w + 3, y + barH + 3], [x - 3, y + barH + 3]], STAGE_COLORS.meterBack);
    const seg = 4;
    const segW = w / seg;
    for (let i = 0; i < seg; i++) {
      const sx = x + i * segW;
      ctx.fillStyle = 'rgba(255,246,232,0.10)';
      ctx.fillRect(sx + 2, y + 2, segW - 4, barH - 4);
    }
    const mw = w * frac;
    ctx.fillStyle = ready ? STAGE_COLORS.meterFull : STAGE_COLORS.meter;
    ctx.fillRect(flip ? x + w - mw : x, y, mw, barH);
    ctx.fillStyle = ready ? '#c9a514' : STAGE_COLORS.meterDark;
    ctx.fillRect(flip ? x + w - mw : x, y + barH - 5, mw, 5);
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
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.font = `bold 46px ${FONT}`;
    ctx.strokeStyle = 'rgba(12,6,20,0.92)';
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    const label = `${f.combo} HITS`;
    ctx.strokeText(label, x, y);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(label, x, y);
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
    portrait(f, x + 16, y + 14, 52, f.side === 1);
    ctx.font = `bold 23px ${FONT}`;
    ctx.fillStyle = f.def.colors.trim;
    ctx.fillText(f.def.name, x + 80, y + 38);
    ctx.font = `bold 15px ${FONT_UI}`;
    ctx.fillStyle = STAGE_COLORS.muted;
    ctx.fillText(f.def.title, x + 80, y + 60);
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
