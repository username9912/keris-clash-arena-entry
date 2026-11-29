// Fighter state and per-frame physics. A fighter is a plain object;
// main.js drives it with commands, render.js draws it from state.
// Chip health trails real health so blocked damage stays visible.
import { FIELD, FIGHTERS, ROUND } from './config.js';
import { moveById, moveTotalFrames } from './moves.js';

export const STATE = {
  IDLE: 'idle',
  WALK: 'walk',
  CROUCH: 'crouch',
  JUMP: 'jump',
  ATTACK: 'attack',
  HITSTUN: 'hitstun',
  BLOCKSTUN: 'blockstun',
  KNOCKDOWN: 'knockdown',
  KO: 'ko',
  WIN: 'win',
};

export function createFighter(fighterId, side) {
  const def = FIGHTERS[fighterId];
  return {
    id: fighterId,
    def,
    side,
    x: side === 0 ? 360 : 920,
    y: 0,
    vy: 0,
    facing: side === 0 ? 1 : -1,
    hp: ROUND.maxHp,
    chipHp: ROUND.maxHp,
    meter: 0,
    state: STATE.IDLE,
    stateT: 0,
    animT: Math.floor(Math.random() * 60),
    attack: null,
    attackHitDone: false,
    blocking: false,
    crouching: false,
    flash: 0,
    combo: 0,
    comboTimer: 0,
    wins: 0,
    walkDir: 0,
    squash: 0,
  };
}

export function resetForRound(fighter) {
  fighter.x = fighter.side === 0 ? 360 : 920;
  fighter.y = 0;
  fighter.vy = 0;
  fighter.facing = fighter.side === 0 ? 1 : -1;
  fighter.hp = ROUND.maxHp;
  fighter.chipHp = ROUND.maxHp;
  fighter.state = STATE.IDLE;
  fighter.stateT = 0;
  fighter.attack = null;
  fighter.attackHitDone = false;
  fighter.blocking = false;
  fighter.crouching = false;
  fighter.flash = 0;
  fighter.combo = 0;
  fighter.comboTimer = 0;
  fighter.walkDir = 0;
  fighter.squash = 0;
}

export function isGrounded(fighter) {
  return fighter.y <= 0;
}

export function isBusy(fighter) {
  return fighter.state === STATE.ATTACK || fighter.state === STATE.HITSTUN ||
    fighter.state === STATE.BLOCKSTUN || fighter.state === STATE.KNOCKDOWN ||
    fighter.state === STATE.KO;
}

export function hurtbox(fighter) {
  const h = fighter.crouching || fighter.state === STATE.CROUCH ? fighter.def.crouchHeight : fighter.def.height;
  const w = fighter.def.width;
  return {
    x: fighter.x - w / 2,
    y: FIELD.groundY - fighter.y - h,
    w,
    h,
  };
}

export function attackBox(fighter) {
  if (fighter.state !== STATE.ATTACK || !fighter.attack) return null;
  const move = fighter.attack;
  const t = fighter.stateT;
  if (t < move.startup || t >= move.startup + move.active) return null;
  if (move.kind === 'projectile' || move.kind === 'block') return null;
  const reach = move.reach;
  const front = fighter.x + fighter.facing * (fighter.def.width / 2);
  const x = fighter.facing === 1 ? front : front - reach;
  const baseY = FIELD.groundY - fighter.y;
  let y;
  let h;
  if (move.height === 'low') { y = baseY - 46; h = 40; }
  else if (move.height === 'overhead') { y = baseY - fighter.def.height - 6; h = 92; }
  else { y = baseY - fighter.def.height + 26; h = 74; }
  return { x, y, w: reach, h };
}

export function startAttack(fighter, moveId) {
  const move = moveById(fighter.id, moveId);
  if (!move || move.kind === 'block') return false;
  fighter.state = STATE.ATTACK;
  fighter.stateT = 0;
  fighter.attack = move;
  fighter.attackHitDone = false;
  fighter.walkDir = 0;
  return true;
}

export function applyHit(defender, attacker, move, blocked) {
  if (blocked) {
    defender.hp = Math.max(1, defender.hp - move.chip);
    defender.state = STATE.BLOCKSTUN;
    defender.stateT = 0;
    defender.stunFrames = move.blockstun;
    defender.flash = 2;
    defender.meter = Math.min(ROUND.maxMeter, defender.meter + ROUND.meterOnBlock);
  } else {
    defender.hp = Math.max(0, defender.hp - move.damage);
    defender.state = move.knockdown || defender.hp <= 0 ? STATE.KNOCKDOWN : STATE.HITSTUN;
    defender.stateT = 0;
    defender.stunFrames = move.hitstun;
    defender.flash = 3;
    defender.meter = Math.min(ROUND.maxMeter, defender.meter + ROUND.meterOnHurt);
    attacker.combo += 1;
    attacker.comboTimer = 70;
  }
  attacker.meter = Math.min(ROUND.maxMeter, attacker.meter + ROUND.meterOnHit);
  const push = move.knockback / defender.def.weight;
  defender.x += attacker.facing * push;
  attacker.x -= attacker.facing * push * 0.25;
  if (defender.hp <= 0) {
    defender.state = STATE.KO;
    defender.stateT = 0;
  }
}

export function updateFighter(fighter, cmd, opponent) {
  fighter.animT += 1;
  fighter.stateT += 1;
  if (fighter.flash > 0) fighter.flash -= 1;
  if (fighter.comboTimer > 0) {
    fighter.comboTimer -= 1;
    if (fighter.comboTimer === 0) fighter.combo = 0;
  }
  if (fighter.chipHp > fighter.hp) fighter.chipHp = Math.max(fighter.hp, fighter.chipHp - 2.2);
  else fighter.chipHp = fighter.hp;
  if (fighter.squash > 0) fighter.squash -= 1;

  if (!isBusy(fighter) && opponent && opponent.state !== STATE.KO) {
    fighter.facing = opponent.x >= fighter.x ? 1 : -1;
  }

  const grounded = isGrounded(fighter);
  fighter.blocking = false;
  fighter.crouching = false;

  if (fighter.state === STATE.ATTACK) {
    if (fighter.stateT >= moveTotalFrames(fighter.attack)) {
      fighter.state = grounded ? STATE.IDLE : STATE.JUMP;
      fighter.stateT = 0;
      fighter.attack = null;
    }
  } else if (fighter.state === STATE.HITSTUN || fighter.state === STATE.BLOCKSTUN) {
    if (fighter.stateT >= (fighter.stunFrames || 12)) {
      fighter.state = STATE.IDLE;
      fighter.stateT = 0;
    }
  } else if (fighter.state === STATE.KNOCKDOWN) {
    if (fighter.hp > 0 && fighter.stateT >= 42) {
      fighter.state = STATE.IDLE;
      fighter.stateT = 0;
    }
  } else if (fighter.state !== STATE.KO && fighter.state !== STATE.WIN) {
    if (grounded) {
      if (cmd.crouch) {
        fighter.crouching = true;
        fighter.state = STATE.CROUCH;
        fighter.walkDir = 0;
      } else if (cmd.left || cmd.right) {
        const dir = cmd.right ? 1 : -1;
        fighter.walkDir = dir;
        fighter.state = STATE.WALK;
        fighter.x += dir * fighter.def.walkSpeed;
        const away = (dir === 1 && fighter.facing === -1) || (dir === -1 && fighter.facing === 1);
        fighter.blocking = away;
      } else {
        fighter.state = STATE.IDLE;
        fighter.walkDir = 0;
      }
      if (cmd.jump && !fighter.crouching) {
        fighter.vy = fighter.def.jumpVel;
        fighter.y = 1;
        fighter.state = STATE.JUMP;
        fighter.stateT = 0;
      }
      if (cmd.crouch && (cmd.left || cmd.right)) {
        const dir = cmd.right ? 1 : -1;
        const away = (dir === 1 && fighter.facing === -1) || (dir === -1 && fighter.facing === 1);
        fighter.blocking = away;
      }
    } else {
      fighter.state = STATE.JUMP;
      if (cmd.left) fighter.x -= fighter.def.walkSpeed * 0.8;
      if (cmd.right) fighter.x += fighter.def.walkSpeed * 0.8;
    }
  }

  if (!grounded || fighter.vy !== 0) {
    fighter.y += -fighter.vy;
    fighter.vy += fighter.def.gravity;
    if (fighter.y <= 0) {
      fighter.y = 0;
      fighter.vy = 0;
      fighter.squash = 6;
      if (fighter.state === STATE.JUMP) {
        fighter.state = STATE.IDLE;
        fighter.stateT = 0;
      }
    }
  }

  fighter.x = Math.max(FIELD.wallLeft, Math.min(FIELD.wallRight, fighter.x));
}

export function pushApart(a, b) {
  const minGap = (a.def.width + b.def.width) / 2 + 4;
  const dx = b.x - a.x;
  if (Math.abs(dx) < minGap && a.y < 40 && b.y < 40) {
    const push = (minGap - Math.abs(dx)) / 2;
    const dir = dx >= 0 ? 1 : -1;
    a.x -= dir * push;
    b.x += dir * push;
    a.x = Math.max(FIELD.wallLeft, Math.min(FIELD.wallRight, a.x));
    b.x = Math.max(FIELD.wallLeft, Math.min(FIELD.wallRight, b.x));
  }
}

export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
