// Keyboard input for two local players plus menu keys.
// Player 1: A/D move, W jump, S crouch, F light, G heavy, H special.
// Player 2: arrows move, K light, L heavy, Semicolon special.
// Presses are buffered for a few frames so inputs come out when meant.
// Menu keys (Enter, Escape, P, R, M) share the same buffer.
import { FEEL } from './config.js';

const P1_KEYS = {
  left: ['KeyA'],
  right: ['KeyD'],
  jump: ['KeyW'],
  crouch: ['KeyS'],
  light: ['KeyF'],
  heavy: ['KeyG'],
  special: ['KeyH'],
};

const P2_KEYS = {
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  jump: ['ArrowUp'],
  crouch: ['ArrowDown'],
  light: ['KeyK'],
  heavy: ['KeyL'],
  special: ['Semicolon'],
};

export function createInput() {
  const held = new Set();
  const pressedAt = new Map();
  let frame = 0;

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    pressedAt.set(event.code, frame);
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function anyHeld(codes) {
    return codes.some((c) => held.has(c));
  }
  function anyPressed(codes) {
    return codes.some((c) => {
      const at = pressedAt.get(c);
      return at !== undefined && frame - at <= FEEL.bufferFrames;
    });
  }
  function consume(codes) {
    for (const c of codes) pressedAt.delete(c);
  }

  function commandFor(keys) {
    const cmd = {
      left: anyHeld(keys.left),
      right: anyHeld(keys.right),
      jump: anyPressed(keys.jump),
      crouch: anyHeld(keys.crouch),
      light: anyPressed(keys.light),
      heavy: anyPressed(keys.heavy),
      special: anyPressed(keys.special),
      lightHeld: anyHeld(keys.light),
      heavyHeld: anyHeld(keys.heavy),
    };
    return cmd;
  }

  return {
    tick() { frame += 1; },
    p1() { return commandFor(P1_KEYS); },
    p2() { return commandFor(P2_KEYS); },
    consumeP1() { consume([...P1_KEYS.jump, ...P1_KEYS.light, ...P1_KEYS.heavy, ...P1_KEYS.special]); },
    consumeP2() { consume([...P2_KEYS.jump, ...P2_KEYS.light, ...P2_KEYS.heavy, ...P2_KEYS.special]); },
    pressed(code) {
      const at = pressedAt.get(code);
      return at !== undefined && frame - at <= FEEL.bufferFrames + 4;
    },
    consume(code) { pressedAt.delete(code); },
    held(code) { return held.has(code); },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },
  };
}

export function emptyCommand() {
  return {
    left: false, right: false, jump: false, crouch: false,
    light: false, heavy: false, special: false,
    lightHeld: false, heavyHeld: false,
  };
}
