// Boot, the fixed-step loop and round flow: menu, fighter select,
// best-of-3 rounds with a 60 second clock, pause, rematch.
// ?shot=cover|select|play|winner with &seed=N stages a frozen scene
// for screenshots and sets window.__shotReady. Hitstop freezes the
// fighters for a few frames on every landed hit, heavy hits longer.
import { FEEL, FIELD, ROUND, STEP } from './config.js';
import { createFighter, resetForRound, updateFighter, pushApart, attackBox, hurtbox, boxesOverlap, applyHit, startAttack, isBusy, isGrounded, STATE } from './fighters.js';
import { createInput, emptyCommand } from './input.js';
import { createAi } from './ai.js';
import { createStage } from './stage.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import { moveById } from './moves.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const autotest = params.get('autotest');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

let rngState = (seed >>> 0) || 1;
function rng() {
  rngState ^= rngState << 13; rngState ^= rngState >>> 17; rngState ^= rngState << 5;
  return (rngState >>> 0) / 4294967296;
}

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const input = createInput();
const audio = createAudio();
const renderer = createRenderer(canvas);

const MODES = [
  { key: 'versus', label: 'VERSUS 2 PLAYERS' },
  { key: 'easy', label: 'VERSUS AI EASY' },
  { key: 'normal', label: 'VERSUS AI NORMAL' },
  { key: 'hard', label: 'VERSUS AI HARD' },
];

const game = {
  screen: 'menu',
  menuIndex: 1,
  mode: MODES[1],
  modeLabel: MODES[1].label,
  fighters: [createFighter('wizard', 0), createFighter('dwarf', 1)],
  stage: createStage(seed),
  projectiles: [],
  sparks: [],
  rings: [],
  damageNumbers: [],
  banner: null,
  round: 1,
  timer: ROUND.seconds,
  frame: 0,
  hitstop: 0,
  shake: 0,
  flash: 0,
  phase: 'intro',
  phaseT: 0,
  matchWinner: null,
  roundWinner: null,
  shotMode: false,
  audioMuted: false,
  ai: null,
  aiP1: null,
  hitsLanded: 0,
};

function announce(text) {
  if (status) status.textContent = text;
}

function setBanner(text, sub, size, color, life) {
  game.banner = { text, sub: sub || '', size: size || 92, color: color || '#ffd166', life: life || 70 };
}

function startMatch() {
  for (const f of game.fighters) f.wins = 0;
  game.round = 1;
  game.matchWinner = null;
  if (game.mode.key !== 'versus') game.ai = createAi(game.mode.key, rng);
  else game.ai = null;
  startRound();
}

function startRound() {
  for (const f of game.fighters) resetForRound(f);
  game.projectiles = [];
  game.sparks = [];
  game.rings = [];
  game.damageNumbers = [];
  game.timer = ROUND.seconds;
  game.phase = 'intro';
  game.phaseT = 0;
  game.roundWinner = null;
  game.screen = 'fight';
  setBanner(`ROUND ${game.round}`, 'First to 2 rounds wins the match', 84, '#ffd166', ROUND.introFrames);
  announce(`Round ${game.round}. Fight.`);
}

function endRound(winner, reason) {
  game.phase = 'roundEnd';
  game.phaseT = 0;
  game.roundWinner = winner;
  if (winner) winner.wins += 1;
  if (reason === 'ko') {
    setBanner('K.O.', winner ? `${winner.def.name} takes the round` : '', 120, '#ff6b6b', ROUND.endFrames);
    audio.ko();
    game.shake = FEEL.shakeKo;
  } else {
    setBanner('TIME UP', winner ? `${winner.def.name} wins on health` : 'Draw round', 92, '#ffd166', ROUND.endFrames);
    audio.bell();
  }
  announce(reason === 'ko' ? 'Knock out.' : 'Time up.');
}

function endMatch(winner) {
  game.matchWinner = winner;
  game.screen = 'matchEnd';
  if (winner) winner.state = STATE.WIN;
  setBanner('', '', 92, '#ffd166', 1);
  game.banner = null;
  audio.win();
  announce(`${winner.def.name} wins the match.`);
}

function spawnProjectile(ownerFighter, move) {
  const dir = ownerFighter.facing;
  game.projectiles.push({
    x: ownerFighter.x + dir * 60,
    y: FIELD.groundY - ownerFighter.y - 225,
    vx: dir * move.projSpeed,
    owner: ownerFighter.side,
    size: move.projSize,
    move,
    life: 240,
  });
  audio.projectile();
}

function burst(x, y, color, n, power) {
  for (let i = 0; i < n; i++) {
    const angle = rng() * Math.PI * 2;
    const speed = (0.6 + rng() * 2.6) * (power || 1);
    game.sparks.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.6,
      life: 12 + Math.floor(rng() * 12),
      maxLife: 24,
      color,
    });
  }
}

function damageNumber(x, y, text, color, big) {
  game.damageNumbers.push({ x, y, text, life: 46, big: !!big, color });
}

function isBlocking(defender, move, attacker) {
  if (!defender.blocking || !isGrounded(defender)) return false;
  if (move.unblockable) return false;
  if (move.height === 'low' && !defender.crouching) return false;
  if (move.height === 'overhead' && defender.crouching) return false;
  return true;
}

function resolveHit(attacker, defender, move, atX, atY) {
  const blocked = isBlocking(defender, move, attacker);
  const heavy = move.damage >= 110;
  if (!blocked) game.hitsLanded += 1;
  applyHit(defender, attacker, move, blocked);
  if (blocked) {
    game.hitstop = FEEL.hitstopBlock;
    burst(atX, atY, '#7be0ff', 10, 0.8);
    damageNumber(defender.x, FIELD.groundY - defender.y - 385, `CHIP ${move.chip}`, '#ffffff', false);
    audio.block();
  } else {
    game.hitstop = heavy ? FEEL.hitstopHeavy : FEEL.hitstopLight;
    game.shake = Math.max(game.shake, heavy ? FEEL.shakeHeavy : FEEL.shakeHit);
    game.flash = FEEL.flashFrames;
    burst(atX, atY, '#ffd166', heavy ? 22 : 13, heavy ? 1.5 : 1);
    damageNumber(defender.x, FIELD.groundY - defender.y - 395, String(move.damage), heavy ? '#ffd166' : '#fff6e8', heavy);
    audio.hit(heavy);
    if (move.kind === 'grab') audio.grab();
  }
  if (defender.hp <= 0 && game.phase === 'fight') endRound(attacker, 'ko');
}

function tryAttack(fighter, cmd, foe) {
  if (isBusy(fighter) || game.phase !== 'fight') return;
  const grounded = isGrounded(fighter);
  const forward = fighter.facing === 1 ? cmd.right : cmd.left;
  let moveId = null;
  if (cmd.lightHeld && cmd.heavyHeld && (cmd.light || cmd.heavy)) moveId = 'grab';
  else if (cmd.special) moveId = fighter.meter >= ROUND.ultCost ? 'ult' : 'special';
  else if (cmd.heavy && forward && grounded) moveId = 'kick';
  else if (cmd.heavy) moveId = 'heavy';
  else if (cmd.light && cmd.crouch && grounded) moveId = 'sweep';
  else if (cmd.light && !grounded) moveId = 'jumpAtk';
  else if (cmd.light) moveId = 'light';
  if (!moveId) return;
  const move = moveById(fighter.id, moveId);
  if (moveId === 'special') {
    if (fighter.meter < ROUND.specialCost) return;
    fighter.meter -= ROUND.specialCost;
  }
  if (moveId === 'ult') {
    if (fighter.meter < ROUND.ultCost) return;
    fighter.meter -= ROUND.ultCost;
    setBanner(move.name, '', 84, '#ffb03a', 46);
    game.shake = Math.max(game.shake, 0.5);
  }
  if (startAttack(fighter, moveId)) {
    audio.swing();
    if (fighter.side === 0) input.consumeP1();
    else if (!game.ai || fighter.side === 0) input.consumeP2();
    void foe;
  }
}

function updateProjectiles() {
  for (let i = game.projectiles.length - 1; i >= 0; i--) {
    const p = game.projectiles[i];
    p.x += p.vx;
    p.life -= 1;
    if (p.life <= 0 || p.x < 10 || p.x > FIELD.width - 10) {
      game.projectiles.splice(i, 1);
      continue;
    }
    let clashed = false;
    for (let j = game.projectiles.length - 1; j >= 0; j--) {
      const q = game.projectiles[j];
      if (q !== p && q.owner !== p.owner && Math.abs(q.x - p.x) < 34 && Math.abs(q.y - p.y) < 30) {
        burst((p.x + q.x) / 2, p.y, '#fff6e8', 26, 1.6);
        game.rings.push({ x: (p.x + q.x) / 2, y: p.y, radius: 20, life: 14, maxLife: 14, color: '#ffd166' });
        game.shake = Math.max(game.shake, 0.4);
        audio.clash();
        game.projectiles.splice(Math.max(i, j), 1);
        game.projectiles.splice(Math.min(i, j), 1);
        clashed = true;
        break;
      }
    }
    if (clashed) break;
    const defender = game.fighters[1 - p.owner];
    const attacker = game.fighters[p.owner];
    const box = hurtbox(defender);
    if (p.x > box.x - p.size && p.x < box.x + box.w + p.size && p.y > box.y && p.y < box.y + box.h && p.move) {
      resolveHit(attacker, defender, p.move, p.x, p.y);
      game.projectiles.splice(i, 1);
    }
  }
}

function updateEffects() {
  for (let i = game.sparks.length - 1; i >= 0; i--) {
    const s = game.sparks[i];
    s.x += s.vx; s.y += s.vy; s.vy += 0.08; s.life -= 1;
    if (s.life <= 0) game.sparks.splice(i, 1);
  }
  for (let i = game.rings.length - 1; i >= 0; i--) {
    const r = game.rings[i];
    r.radius += 4.5; r.life -= 1;
    if (r.life <= 0) game.rings.splice(i, 1);
  }
  for (let i = game.damageNumbers.length - 1; i >= 0; i--) {
    const d = game.damageNumbers[i];
    d.y -= 0.9; d.life -= 1;
    if (d.life <= 0) game.damageNumbers.splice(i, 1);
  }
  if (game.banner) {
    game.banner.life -= 1;
    if (game.banner.life <= 0) game.banner = null;
  }
  if (game.shake > 0) game.shake = Math.max(0, game.shake - 0.03);
  if (game.flash > 0) game.flash -= 1;
}

function updateFight() {
  const [a, b] = game.fighters;
  game.phaseT += 1;

  if (game.phase === 'intro') {
    if (game.phaseT === Math.floor(ROUND.introFrames * 0.62)) {
      setBanner('FIGHT!', '', 110, '#ffd166', 36);
      audio.bell();
    }
    if (game.phaseT >= ROUND.introFrames) {
      game.phase = 'fight';
      game.phaseT = 0;
    }
    updateFighter(a, emptyCommand(), b);
    updateFighter(b, emptyCommand(), a);
    return;
  }

  if (game.phase === 'roundEnd') {
    updateFighter(a, emptyCommand(), b);
    updateFighter(b, emptyCommand(), a);
    if (game.phaseT >= ROUND.endFrames) {
      const winner = game.fighters.find((f) => f.wins >= ROUND.winsNeeded);
      if (winner) endMatch(winner);
      else {
        game.round += 1;
        startRound();
      }
    }
    return;
  }

  game.timer -= STEP;
  if (game.timer <= 0) {
    game.timer = 0;
    const winner = a.hp === b.hp ? null : (a.hp > b.hp ? a : b);
    if (winner) endRound(winner, 'time');
    else {
      game.phase = 'roundEnd';
      game.phaseT = 0;
      game.roundWinner = null;
      setBanner('DRAW', 'No round awarded', 92, '#ffd166', ROUND.endFrames);
    }
    return;
  }

  let cmdA = input.p1();
  if (game.aiP1) {
    cmdA = game.aiP1.command(a, b);
    game.aiP1.consumeOneShots();
  }
  let cmdB;
  if (game.ai) {
    cmdB = game.ai.command(b, a);
    game.ai.consumeOneShots();
  } else {
    cmdB = input.p2();
  }

  tryAttack(a, cmdA, b);
  tryAttack(b, cmdB, a);
  updateFighter(a, cmdA, b);
  updateFighter(b, cmdB, a);
  pushApart(a, b);

  for (const [attacker, defender] of [[a, b], [b, a]]) {
    if (attacker.state === STATE.ATTACK && attacker.attack && !attacker.attackHitDone) {
      const move = attacker.attack;
      if (move.kind === 'projectile' && attacker.stateT === move.startup) {
        spawnProjectile(attacker, move);
        attacker.attackHitDone = true;
      } else if (move.kind !== 'projectile') {
        const box = attackBox(attacker);
        if (box && boxesOverlap(box, hurtbox(defender))) {
          attacker.attackHitDone = true;
          resolveHit(attacker, defender, move, defender.x, FIELD.groundY - defender.y - 230);
        }
      }
    }
  }
  updateProjectiles();
}

function updateMenu() {
  if (input.pressed('KeyW') || input.pressed('ArrowUp')) {
    game.menuIndex = (game.menuIndex + MODES.length - 1) % MODES.length;
    audio.select();
    input.consume('KeyW'); input.consume('ArrowUp');
  }
  if (input.pressed('KeyS') || input.pressed('ArrowDown')) {
    game.menuIndex = (game.menuIndex + 1) % MODES.length;
    audio.select();
    input.consume('KeyS'); input.consume('ArrowDown');
  }
  if (input.pressed('Enter')) {
    game.mode = MODES[game.menuIndex];
    game.modeLabel = game.mode.label;
    game.screen = 'select';
    audio.select();
    input.consume('Enter');
    announce('Choose your fighter. Press enter to start.');
  }
}

function swapFighters() {
  const [a, b] = game.fighters;
  const winsA = a.wins;
  game.fighters = [createFighter(b.id, 0), createFighter(a.id, 1)];
  game.fighters[0].wins = winsA;
  game.fighters[0].showName = true;
  game.fighters[1].showName = true;
}

function updateSelect() {
  for (const f of game.fighters) f.showName = true;
  if (input.pressed('KeyA') || input.pressed('KeyD')) {
    swapFighters();
    audio.select();
    input.consume('KeyA'); input.consume('KeyD');
  }
  if (input.pressed('Enter')) {
    for (const f of game.fighters) f.showName = false;
    input.consume('Enter');
    startMatch();
  }
  if (input.pressed('Escape')) {
    game.screen = 'menu';
    input.consume('Escape');
  }
  const [a, b] = game.fighters;
  updateFighter(a, emptyCommand(), b);
  updateFighter(b, emptyCommand(), a);
}

function update() {
  input.tick();
  game.frame += 1;
  if (input.pressed('KeyM')) {
    game.audioMuted = audio.toggleMute();
    input.consume('KeyM');
  }
  if (game.screen === 'menu') { updateMenu(); updateEffects(); return; }
  if (game.screen === 'select') { updateSelect(); updateEffects(); return; }
  if (game.screen === 'pause') {
    if (input.pressed('KeyP')) { game.screen = 'fight'; input.consume('KeyP'); }
    if (input.pressed('KeyR')) { input.consume('KeyR'); startMatch(); }
    if (input.pressed('Escape')) { game.screen = 'menu'; input.consume('Escape'); }
    return;
  }
  if (game.screen === 'matchEnd') {
    const [a, b] = game.fighters;
    updateFighter(a, emptyCommand(), b);
    updateFighter(b, emptyCommand(), a);
    updateEffects();
    if (input.pressed('Enter')) { input.consume('Enter'); startMatch(); }
    if (input.pressed('Escape')) { game.screen = 'menu'; input.consume('Escape'); }
    return;
  }
  if (input.pressed('KeyP')) {
    game.screen = 'pause';
    input.consume('KeyP');
    return;
  }
  if (game.hitstop > 0) {
    game.hitstop -= 1;
    updateEffects();
    return;
  }
  updateFight();
  updateEffects();
}

canvas.addEventListener('pointerdown', () => audio.unlock());
window.addEventListener('keydown', () => audio.unlock(), { once: true });

if (shot) {
  stageShot(game, shot, seed);
  // V11: wait for sprite images so the frozen shot shows the AI
  // sprites, not the canvas fallback (timeout keeps shots robust).
  (async () => {
    const t0 = Date.now();
    while ((window.__spritesLoaded || 0) < (window.__spritesTotal || 0) && Date.now() - t0 < 4000) {
      await new Promise((r) => setTimeout(r, 50));
    }
    renderer.draw(game);
    renderer.draw(game);
    window.__shotReady = true;
  })();
} else if (autotest) {
  // Headless self-test: AI fights AI for a full match, fast and
  // deterministic, then reports the result for automated checks.
  game.mode = MODES[2];
  game.modeLabel = game.mode.label;
  game.aiP1 = createAi('normal', rng);
  startMatch();
  let steps = 0;
  while (game.screen !== 'matchEnd' && steps < 40000) {
    if (game.hitstop > 0) { game.hitstop -= 1; updateEffects(); }
    else { updateFight(); updateEffects(); }
    steps += 1;
  }
  window.__testResult = {
    done: game.screen === 'matchEnd',
    steps,
    rounds: game.round,
    wins: game.fighters.map((f) => f.wins),
    winner: game.matchWinner ? game.matchWinner.id : null,
    hitsLanded: game.hitsLanded,
    hp: game.fighters.map((f) => Math.ceil(f.hp)),
  };
  renderer.draw(game);
  window.__shotReady = true;
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    acc += Math.min(0.25, (now - last) / 1000);
    last = now;
    while (acc >= STEP) {
      update();
      acc -= STEP;
    }
    renderer.draw(game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
