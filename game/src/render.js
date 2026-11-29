// All drawing: the two code-drawn fighters, HUD, banners, sparks,
// damage numbers and menu panels. Fighters are drawn from body
// segments posed by state, so every move reads at a glance. The
// keris fighter is slim and gold-red, the spear fighter bulky and
// blue-green, so silhouettes stay distinct even when shrunk.
import { FIELD, FONT, FONT_UI, ROUND, STAGE_COLORS } from './config.js';
import { STATE } from './fighters.js';
import { MOVESETS } from './moves.js';
import { drawStage } from './stage.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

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

  function drawFighter(f) {
    const c = f.def.colors;
    const groundY = FIELD.groundY;
    const baseY = groundY - f.y;
    const dir = f.facing;
    const t = f.animT;
    const squash = f.squash > 0 ? 1 - f.squash * 0.012 : 1;
    const ko = f.state === STATE.KO || (f.state === STATE.KNOCKDOWN && f.hp <= 0);
    const down = f.state === STATE.KNOCKDOWN;

    // Contact shadow.
    ctx.fillStyle = 'rgba(8, 4, 16, 0.45)';
    ctx.beginPath();
    ctx.ellipse(f.x, groundY + 8, f.def.width * (ko ? 1.5 : 0.85), 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(f.x, baseY);
    ctx.scale(dir * squash, 1 / squash);
    if (f.flash > 0) ctx.globalAlpha = 0.75;

    if (ko || down) {
      drawDownBody(f, c);
      ctx.restore();
      return;
    }

    const crouch = f.crouching || f.state === STATE.CROUCH;
    const air = f.y > 0;
    const bounce = f.state === STATE.IDLE ? Math.sin(t * 0.12) * 3 : 0;
    const hipY = crouch ? -66 : -96 + bounce;
    const shoulderY = hipY - (crouch ? 40 : 52);
    const headY = shoulderY - 26;
    const lean = f.state === STATE.HITSTUN ? -10 : f.state === STATE.BLOCKSTUN ? -6 : 0;
    const win = f.state === STATE.WIN;

    // Legs.
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    const walkPhase = f.state === STATE.WALK ? Math.sin(t * 0.35) * 16 : 0;
    leg(-12, hipY, -16 - walkPhase, crouch ? -30 : -48, -18 - walkPhase, 0, air);
    leg(12, hipY, 18 + walkPhase, crouch ? -28 : -48, 22 + walkPhase, 0, air);

    // Torso.
    ctx.fillStyle = f.flash > 0 ? '#ffffff' : c.main;
    ctx.beginPath();
    ctx.moveTo(-20 + lean, hipY + 8);
    ctx.lineTo(-24 + lean, shoulderY);
    ctx.lineTo(24 + lean, shoulderY);
    ctx.lineTo(18 + lean, hipY + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = c.trim;
    ctx.fillRect(-21 + lean, hipY - 2, 42, 8);
    ctx.fillRect(-24 + lean, shoulderY, 48, 6);

    // Head with headband and face direction.
    ctx.fillStyle = f.flash > 0 ? '#ffffff' : c.skin;
    ctx.beginPath();
    ctx.arc(4 + lean, headY, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.main;
    ctx.fillRect(-13 + lean, headY - 14, 34, 9);
    ctx.fillRect(-20 + lean, headY - 6, 8, 22);
    ctx.fillStyle = '#1c1426';
    ctx.fillRect(10 + lean, headY - 2, 5, 5);

    drawArmsAndWeapon(f, c, shoulderY, lean, win);
    ctx.restore();

    // Name plate under the fighter during select and shots.
    if (f.showName) {
      ctx.font = `bold 17px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = STAGE_COLORS.text;
      ctx.strokeStyle = 'rgba(10,6,20,0.85)';
      ctx.lineWidth = 4;
      ctx.strokeText(f.def.name, f.x, groundY + 42);
      ctx.fillText(f.def.name, f.x, groundY + 42);
      ctx.textAlign = 'left';
    }
  }

  function leg(hipX, hipY, kneeX, kneeY, footX, footY, air) {
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kneeX, air ? kneeY + 18 : kneeY);
    ctx.lineTo(footX, air ? footY - 26 : footY);
    ctx.stroke();
  }

  function drawDownBody(f, c) {
    ctx.fillStyle = f.flash > 0 ? '#ffffff' : c.main;
    ctx.fillRect(-64, -26, 110, 24);
    ctx.fillStyle = f.flash > 0 ? '#ffffff' : c.skin;
    ctx.beginPath();
    ctx.arc(56, -16, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.main;
    ctx.fillRect(42, -30, 30, 8);
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-58, -14);
    ctx.lineTo(-92, -6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-50, -20);
    ctx.lineTo(-84, -24);
    ctx.stroke();
    drawWeapon(f, c, 20, -30, 'down');
  }

  function drawArmsAndWeapon(f, c, shoulderY, lean, win) {
    const move = f.state === STATE.ATTACK ? f.attack : null;
    const t = f.stateT;
    const active = move && t >= move.startup && t < move.startup + move.active;
    const windup = move && t < move.startup;
    let handX = 30 + lean;
    let handY = shoulderY + 22;
    let pose = 'guard';
    if (win) { pose = 'win'; handX = 26; handY = shoulderY - 52; }
    else if (f.state === STATE.HITSTUN) { pose = 'hurt'; handX = -6; handY = shoulderY + 30; }
    else if (f.blocking || f.state === STATE.BLOCKSTUN) { pose = 'block'; handX = 26; handY = shoulderY + 8; }
    else if (move) {
      if (move.id === 'sweep') { pose = 'sweep'; handX = active ? 58 : 18; handY = -34; }
      else if (move.id === 'grab') { pose = 'grab'; handX = active ? 62 : 34; handY = shoulderY + 16; }
      else if (move.id === 'special') { pose = 'special'; handX = active ? 52 : 10; handY = shoulderY + 18; }
      else if (move.id === 'kick') { pose = 'kick'; handX = 18; handY = shoulderY + 26; }
      else if (move.id === 'jumpAtk') { pose = 'jumpAtk'; handX = active ? 54 : 26; handY = shoulderY + 34; }
      else { pose = 'strike'; handX = active ? 66 : windup ? -8 : 30; handY = shoulderY + 14; }
    }

    // Back arm.
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-16 + lean, shoulderY + 6);
    ctx.lineTo(-30 + lean, shoulderY + 30);
    ctx.lineTo(-22 + lean, shoulderY + 48);
    ctx.stroke();

    // Front arm to the weapon hand.
    ctx.strokeStyle = c.skin;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(16 + lean, shoulderY + 6);
    ctx.lineTo(handX, handY);
    ctx.stroke();
    ctx.fillStyle = c.skin;
    ctx.beginPath();
    ctx.arc(handX, handY, 8, 0, Math.PI * 2);
    ctx.fill();

    if (pose === 'kick') {
      ctx.strokeStyle = c.dark;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(10, -92);
      ctx.lineTo(active ? 78 : 30, -70);
      ctx.lineTo(active ? 112 : 44, -62);
      ctx.stroke();
    }
    if (pose === 'block') {
      ctx.fillStyle = 'rgba(79, 216, 232, 0.35)';
      ctx.strokeStyle = 'rgba(155, 240, 255, 0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(44, shoulderY + 26, 16, 52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    drawWeapon(f, c, handX, handY, pose);
  }

  function drawWeapon(f, c, handX, handY, pose) {
    ctx.save();
    ctx.translate(handX, handY);
    if (f.id === 'keris') {
      const angle = pose === 'strike' ? -0.15 : pose === 'sweep' ? 0.5 : pose === 'win' ? -1.4 : 0.35;
      ctx.rotate(angle);
      ctx.fillStyle = '#5a3a1a';
      ctx.fillRect(-4, -3, 16, 7);
      ctx.fillStyle = c.blade;
      ctx.beginPath();
      ctx.moveTo(12, -4);
      ctx.quadraticCurveTo(30, -9, 44, -3);
      ctx.quadraticCurveTo(58, 2, 70, -1);
      ctx.quadraticCurveTo(52, 5, 36, 3);
      ctx.quadraticCurveTo(22, 6, 12, 3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#9fb3c8';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      const angle = pose === 'strike' ? 0 : pose === 'sweep' ? 0.85 : pose === 'win' ? -1.2 : 0.5;
      ctx.rotate(angle);
      ctx.fillStyle = '#4a2f18';
      ctx.fillRect(-70, -3, 150, 6);
      ctx.fillStyle = c.trim;
      ctx.fillRect(40, -5, 10, 10);
      ctx.fillStyle = c.blade;
      ctx.beginPath();
      ctx.moveTo(80, -8);
      ctx.lineTo(118, 0);
      ctx.lineTo(80, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = c.main;
      ctx.beginPath();
      ctx.moveTo(72, 0);
      ctx.lineTo(58, 16);
      ctx.lineTo(84, 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawProjectiles(game) {
    for (const p of game.projectiles) {
      const color = p.owner === 0 ? '#ffb03a' : '#4fd8e8';
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 1.7, p.size * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff6e8';
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 0.8, p.size * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawSparks(game) {
    for (const s of game.sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - 3, s.y - 3, 6, 6);
    }
    ctx.globalAlpha = 1;
    for (const r of game.rings) {
      ctx.globalAlpha = Math.max(0, r.life / r.maxLife);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawDamageNumbers(game) {
    ctx.textAlign = 'center';
    for (const d of game.damageNumbers) {
      ctx.globalAlpha = Math.max(0, Math.min(1, d.life / 30));
      ctx.font = `bold ${d.big ? 40 : 28}px ${FONT}`;
      ctx.strokeStyle = 'rgba(12,6,20,0.9)';
      ctx.lineWidth = 6;
      ctx.strokeText(d.text, d.x, d.y);
      ctx.fillStyle = d.color;
      ctx.fillText(d.text, d.x, d.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = STAGE_COLORS.panel;
    ctx.strokeStyle = STAGE_COLORS.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.stroke();
  }

  function drawHud(game) {
    const [a, b] = game.fighters;
    healthBar(a, 28, 26, 500, false);
    healthBar(b, FIELD.width - 28 - 500, 26, 500, true);
    meterBar(a, 28, 122, 330, false);
    meterBar(b, FIELD.width - 28 - 330, 122, 330, true);

    // Timer, the largest number on screen.
    panel(FIELD.width / 2 - 62, 18, 124, 78);
    ctx.textAlign = 'center';
    ctx.font = `bold 52px ${FONT}`;
    ctx.fillStyle = game.timer <= 10 ? '#ff6b6b' : STAGE_COLORS.text;
    ctx.fillText(String(Math.max(0, Math.ceil(game.timer))), FIELD.width / 2, 76);
    ctx.font = `bold 13px ${FONT_UI}`;
    ctx.fillStyle = STAGE_COLORS.muted;
    ctx.fillText(`ROUND ${game.round}`, FIELD.width / 2, 112);
    ctx.textAlign = 'left';

    comboCounter(a, 36, 190, false);
    comboCounter(b, FIELD.width - 36, 190, true);

    ctx.font = `bold 14px ${FONT_UI}`;
    ctx.fillStyle = 'rgba(255,246,232,0.85)';
    ctx.fillText(game.modeLabel, 28, FIELD.height - 18);
    ctx.textAlign = 'right';
    ctx.fillText('P pause   M mute', FIELD.width - 28, FIELD.height - 18);
    ctx.textAlign = 'left';
  }

  function healthBar(f, x, y, w, flip) {
    const frac = Math.max(0, f.hp / ROUND.maxHp);
    const chip = Math.max(0, f.chipHp / ROUND.maxHp);
    ctx.fillStyle = 'rgba(10,6,18,0.85)';
    ctx.fillRect(x - 3, y - 3, w + 6, 36);
    ctx.fillStyle = '#3a2430';
    ctx.fillRect(x, y, w, 30);
    const chipW = w * chip;
    ctx.fillStyle = STAGE_COLORS.hpChip;
    ctx.fillRect(flip ? x + w - chipW : x, y, chipW, 30);
    const hpW = w * frac;
    ctx.fillStyle = frac < 0.25 ? STAGE_COLORS.hpLow : STAGE_COLORS.hpFull;
    ctx.fillRect(flip ? x + w - hpW : x, y, hpW, 30);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, 30);
    ctx.font = `bold 19px ${FONT}`;
    ctx.fillStyle = STAGE_COLORS.text;
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillText(f.def.name, flip ? x + w : x, y + 56);
    ctx.font = `bold 15px ${FONT_UI}`;
    ctx.fillStyle = STAGE_COLORS.muted;
    ctx.textAlign = flip ? 'left' : 'right';
    ctx.fillText(`${Math.ceil(f.hp)} HP`, flip ? x : x + w, y + 56);
    ctx.textAlign = flip ? 'right' : 'left';
    // Round pips.
    for (let i = 0; i < ROUND.winsNeeded; i++) {
      const px = flip ? x + w - 16 - i * 26 : x + 16 + i * 26;
      ctx.fillStyle = i < f.wins ? '#ffd166' : 'rgba(255,246,232,0.25)';
      ctx.beginPath();
      ctx.arc(px, y + 78, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.stroke();
    }
    ctx.textAlign = 'left';
  }

  function meterBar(f, x, y, w, flip) {
    const frac = Math.max(0, Math.min(1, f.meter / ROUND.maxMeter));
    ctx.fillStyle = 'rgba(10,6,18,0.85)';
    ctx.fillRect(x - 2, y - 2, w + 4, 20);
    ctx.fillStyle = '#17303a';
    ctx.fillRect(x, y, w, 16);
    const mw = w * frac;
    ctx.fillStyle = f.meter >= ROUND.specialCost ? STAGE_COLORS.meterFull : STAGE_COLORS.meter;
    ctx.fillRect(flip ? x + w - mw : x, y, mw, 16);
    const costX = flip ? x + w - w * (ROUND.specialCost / ROUND.maxMeter) : x + w * (ROUND.specialCost / ROUND.maxMeter);
    ctx.fillStyle = '#fff6e8';
    ctx.fillRect(costX - 1, y - 2, 2, 20);
    ctx.font = `bold 12px ${FONT_UI}`;
    ctx.fillStyle = STAGE_COLORS.muted;
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillText(`SPECIAL ${Math.floor(f.meter)}`, flip ? x + w : x, y + 32);
    ctx.textAlign = 'left';
  }

  function comboCounter(f, x, y, flip) {
    if (f.combo < 2) return;
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.font = `bold 44px ${FONT}`;
    ctx.strokeStyle = 'rgba(12,6,20,0.9)';
    ctx.lineWidth = 7;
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
    ctx.strokeStyle = 'rgba(16,8,28,0.92)';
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
    ctx.fillStyle = 'rgba(10, 6, 20, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = `bold 54px ${FONT}`;
    ctx.strokeStyle = 'rgba(16,8,28,0.95)';
    ctx.lineWidth = 10;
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
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillStyle = f.def.colors.trim;
    ctx.fillText(f.def.name, x + 18, y + 38);
    ctx.font = `bold 15px ${FONT_UI}`;
    ctx.fillStyle = STAGE_COLORS.muted;
    ctx.fillText(f.def.title, x + 18, y + 62);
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
    ctx.font = `bold 84px ${FONT}`;
    ctx.strokeStyle = 'rgba(16,8,28,0.95)';
    ctx.lineWidth = 13;
    const title = `${winner.def.name} WINS`;
    ctx.strokeText(title, FIELD.width / 2, 190);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(title, FIELD.width / 2, 190);
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillStyle = STAGE_COLORS.text;
    ctx.fillText(`SCORE ${game.fighters[0].wins} - ${game.fighters[1].wins}`, FIELD.width / 2, 246);
    ctx.font = `bold 21px ${FONT_UI}`;
    ctx.fillStyle = STAGE_COLORS.muted;
    ctx.fillText('Enter rematch   Esc menu', FIELD.width / 2, 292);
    ctx.textAlign = 'left';
  }

  return { draw };
}
