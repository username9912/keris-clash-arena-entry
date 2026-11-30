// Deterministic screenshot scenes. Each shot stages a frozen,
// reproducible moment of the real game so the screenshots are
// renders of the game's own code, never edited images. Cover is a
// special clash mid-hit, select proves move ranges, play shows a
// projectile with chip damage, winner shows the K.O. and score.
import { FIELD, ROUND } from './config.js';
import { STATE, startAttack } from './fighters.js';

export const SHOT_NAMES = ['cover', 'select', 'play', 'winner', 'fight'];

function place(f, x, hp, meter, wins) {
  f.x = x;
  f.y = 0;
  f.hp = hp;
  f.chipHp = Math.min(ROUND.maxHp, hp + 90);
  f.meter = meter;
  f.wins = wins;
  f.state = STATE.IDLE;
  f.stateT = 0;
  f.attack = null;
  f.showName = false;
}

export function stageShot(game, name, seed) {
  game.shotMode = true;
  game.frame = 240 + (seed % 60);
  game.shake = 0;
  game.flash = 0;
  game.projectiles = [];
  game.sparks = [];
  game.rings = [];
  game.damageNumbers = [];
  game.banner = null;
  const [a, b] = game.fighters;

  if (name === 'cover') {
    game.screen = 'fight';
    game.round = 3;
    game.timer = 37;
    place(a, 425, 640, 100, 1);
    place(b, 815, 430, 48, 1);
    a.facing = 1;
    b.facing = -1;
    startAttack(a, 'ult');
    a.stateT = a.attack.startup + 2;
    b.state = STATE.HITSTUN;
    b.stateT = 3;
    b.flash = 0;
    a.combo = 7;
    a.comboTimer = 60;
    game.projectiles.push({ x: 650, y: FIELD.groundY - 250, vx: 0, owner: 0, size: 34, move: null, life: 99 });
    burst(game, 730, FIELD.groundY - 240, '#ffb03a', 30, seed);
    burst(game, 650, FIELD.groundY - 250, '#4fd8e8', 20, seed + 7);
    game.rings.push({ x: 720, y: FIELD.groundY - 240, radius: 48, life: 12, maxLife: 16, color: '#fff6e8' });
    game.damageNumbers.push({ x: 880, y: FIELD.groundY - 300, text: '230', life: 40, big: true, color: '#ffd166' });
    game.banner = { text: 'METEOR STORM', sub: 'Round 3, next hit takes the match', life: 60, size: 64, color: '#ffb03a', y: 215 };
    game.flash = 1;
  } else if (name === 'fight') {
    game.screen = 'fight';
    game.round = 1;
    game.timer = 99;
    place(a, 430, ROUND.maxHp, 0, 0);
    place(b, 850, ROUND.maxHp, 0, 0);
    a.facing = 1;
    b.facing = -1;
    game.banner = { text: 'FIGHT!', sub: '', life: 60, size: 190, color: '#ffb03a', y: 380 };
  } else if (name === 'select') {
    game.screen = 'select';
    game.round = 1;
    game.timer = ROUND.seconds;
    place(a, 525, ROUND.maxHp, 0, 0);
    place(b, 755, ROUND.maxHp, 0, 0);
    a.facing = 1;
    b.facing = -1;
    a.showName = false;
    b.showName = false;
  } else if (name === 'play') {
    game.screen = 'fight';
    game.round = 2;
    game.timer = 44;
    place(a, 330, 820, 58, 1);
    place(b, 880, 560, 80, 0);
    a.facing = 1;
    b.facing = -1;
    startAttack(b, 'special');
    b.stateT = b.attack.startup + 1;
    game.projectiles.push({ x: 560, y: FIELD.groundY - 228, vx: 0, owner: 1, size: 22, move: null, life: 99 });
    b.chipHp = 760;
    burst(game, 560, FIELD.groundY - 228, '#4fd8e8', 12, seed + 3);
    game.damageNumbers.push({ x: 900, y: FIELD.groundY - 230, text: 'CHIP 18', life: 40, big: false, color: '#ffffff' });
  } else if (name === 'winner') {
    game.screen = 'matchEnd';
    game.round = 3;
    game.timer = 12;
    place(a, 520, 380, 64, 2);
    place(b, 800, 0, 30, 1);
    a.facing = 1;
    b.facing = -1;
    a.state = STATE.WIN;
    a.stateT = 20;
    b.state = STATE.KO;
    b.stateT = 30;
    b.hp = 0;
    b.chipHp = 0;
    game.matchWinner = a;
    burst(game, 520, FIELD.groundY - 350, '#ffd166', 20, seed + 5);
    game.banner = { text: 'K.O.', sub: '', life: 60, size: 72, color: '#ff6b6b', y: 475 };
  } else {
    game.screen = 'fight';
    place(a, 420, ROUND.maxHp, 20, 0);
    place(b, 860, ROUND.maxHp, 20, 0);
  }
  return game;
}

function burst(game, x, y, color, n, seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const rnd = () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
  for (let i = 0; i < n; i++) {
    const angle = rnd() * Math.PI * 2;
    const speed = 1 + rnd() * 4;
    game.sparks.push({
      x: x + Math.cos(angle) * (8 + rnd() * 30),
      y: y + Math.sin(angle) * (8 + rnd() * 30),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 14 + Math.floor(rnd() * 10),
      maxLife: 24,
      color,
    });
  }
}
