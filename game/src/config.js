// Keris Clash Arena: every tuning number and colour in one place.
// The arena is a fixed 1280x720 logical field; the renderer scales it
// to the window, so no rule here depends on the screen size. Round
// wins needed is 2 (best of 3), matching the move list promise.

export const FIELD = { width: 1280, height: 720, groundY: 612, wallLeft: 70, wallRight: 1210 };
export const STEP = 1 / 60;

export const ROUND = {
  seconds: 60,
  winsNeeded: 2,
  introFrames: 95,
  endFrames: 150,
  maxHp: 1000,
  maxMeter: 100,
  specialCost: 35,
  meterOnHit: 7,
  meterOnHurt: 5,
  meterOnBlock: 3,
};

export const FEEL = {
  hitstopLight: 3,
  hitstopHeavy: 6,
  hitstopBlock: 2,
  shakeHit: 0.35,
  shakeHeavy: 0.6,
  shakeKo: 1.0,
  flashFrames: 3,
  bufferFrames: 8,
  comboWindow: 70,
};

export const FIGHTERS = {
  keris: {
    id: 'keris',
    name: 'PENDEKAR KERIS',
    title: 'The Fast Blade',
    width: 62,
    height: 168,
    crouchHeight: 118,
    walkSpeed: 4.6,
    jumpVel: -15.5,
    gravity: 0.85,
    weight: 0.9,
    colors: {
      main: '#e8452c',
      trim: '#ffd166',
      dark: '#7a1f12',
      skin: '#c98a5e',
      cloth: '#f4e3c1',
      blade: '#f5f7fa',
      accent: '#ffb03a',
    },
  },
  gerbang: {
    id: 'gerbang',
    name: 'PENJAGA GERBANG',
    title: 'The Long Spear',
    width: 78,
    height: 188,
    crouchHeight: 132,
    walkSpeed: 3.4,
    jumpVel: -13.5,
    gravity: 0.9,
    weight: 1.25,
    colors: {
      main: '#1f7a8c',
      trim: '#7be0c3',
      dark: '#0d3b4c',
      skin: '#8a5a3b',
      cloth: '#dcefe8',
      blade: '#d7e6ee',
      accent: '#4fd8e8',
    },
  },
};

export const STAGE_COLORS = {
  skyTop: '#2b1b4d',
  skyMid: '#8c2f5b',
  skyLow: '#e8683a',
  sun: '#ffd166',
  mountainFar: '#4a2b5e',
  mountainNear: '#33204a',
  ground: '#241a33',
  groundLine: '#4a3566',
  crowd: '#160f24',
  lantern: '#ffb03a',
  panel: 'rgba(12, 8, 24, 0.86)',
  panelEdge: '#6b4d8f',
  text: '#fff6e8',
  muted: '#c9b8e0',
  hpFull: '#ffd23e',
  hpChip: '#ffffff',
  hpLow: '#ff4d4d',
  meter: '#4fd8e8',
  meterFull: '#ffe66d',
};

export const FONT = '"Arial Black", Arial, Helvetica, sans-serif';
export const FONT_UI = 'Arial, Helvetica, sans-serif';
