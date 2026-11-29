// Sparring AI in three levels. Easy reacts slowly and mostly walks
// in, Normal mixes pokes and blocks, Hard reads range, anti-airs and
// spends meter. The AI only ever writes the same command shape a
// human player produces, so it plays by the same rules.
import { emptyCommand } from './input.js';
import { STATE } from './fighters.js';

export const AI_LEVELS = {
  easy: { label: 'AI Easy', react: 22, aggression: 0.35, blockChance: 0.15, jumpChance: 0.02, specialChance: 0.1 },
  normal: { label: 'AI Normal', react: 13, aggression: 0.6, blockChance: 0.4, jumpChance: 0.05, specialChance: 0.35 },
  hard: { label: 'AI Hard', react: 7, aggression: 0.85, blockChance: 0.65, jumpChance: 0.09, specialChance: 0.6 },
};

export function createAi(levelKey, rng) {
  const level = AI_LEVELS[levelKey] || AI_LEVELS.normal;
  let thinkT = 0;
  let plan = emptyCommand();
  let planFrames = 0;
  let planAge = 0;

  function decide(me, foe) {
    const cmd = emptyCommand();
    const dist = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 'right' : 'left';
    const away = toward === 'right' ? 'left' : 'right';
    const foeAttacking = foe.state === STATE.ATTACK;
    const foeAir = foe.y > 30;

    if (foeAttacking && dist < 240 && rng() < level.blockChance) {
      cmd[away] = true;
      if (foe.attack && foe.attack.height === 'low') cmd.crouch = true;
      return { cmd, frames: 10 };
    }
    if (foeAir && dist < 200 && rng() < level.aggression) {
      cmd.light = true;
      return { cmd, frames: 8 };
    }
    if (me.meter >= 35 && dist > 320 && rng() < level.specialChance) {
      cmd.special = true;
      return { cmd, frames: 10 };
    }
    if (dist > 190) {
      cmd[toward] = true;
      if (rng() < level.jumpChance) cmd.jump = true;
      return { cmd, frames: 12 };
    }
    if (dist > 110) {
      if (rng() < level.aggression) {
        cmd[toward] = true;
        cmd.heavy = true;
        return { cmd, frames: 10 };
      }
      cmd[toward] = true;
      return { cmd, frames: 8 };
    }
    const roll = rng();
    if (roll < 0.38) { cmd.light = true; return { cmd, frames: 7 }; }
    if (roll < 0.55) { cmd.crouch = true; cmd.light = true; return { cmd, frames: 9 }; }
    if (roll < 0.68) { cmd.heavy = true; return { cmd, frames: 10 }; }
    if (roll < 0.76) { cmd.lightHeld = true; cmd.heavyHeld = true; cmd.light = true; cmd.heavy = true; return { cmd, frames: 8 }; }
    if (roll < 0.86) { cmd[away] = true; return { cmd, frames: 9 }; }
    cmd[toward] = true;
    return { cmd, frames: 7 };
  }

  return {
    command(me, foe) {
      thinkT -= 1;
      planFrames -= 1;
      planAge += 1;
      if (thinkT <= 0 || planFrames <= 0) {
        const next = decide(me, foe);
        plan = next.cmd;
        planFrames = next.frames;
        planAge = 0;
        thinkT = level.react;
      }
      const out = { ...plan };
      // One-shot buttons only fire on the first frame of a plan, so
      // the AI never repeats a press it did not decide again.
      if (planAge > 0) {
        out.light = false;
        out.heavy = false;
        out.special = false;
        out.jump = false;
      }
      return out;
    },
    consumeOneShots() {
      plan = { ...plan, light: false, heavy: false, special: false, jump: false };
    },
  };
}
