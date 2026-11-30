// Keris Clash Arena: every tuning number and colour in one place.
// The arena is a fixed 1280x720 logical field; the renderer scales it
// to the window, so no rule here depends on the screen size. Round
// wins needed is 2 (best of 3), matching the move list promise.
// Colours are 6-tone cel ramps (deep/core, shadow, base, light,
// highlight, specular) with hue-shifted shadows leaning cool violet
// and highlights leaning warm, the 2.5D toon look from the V7
// research: quantized bands, hard terminator, step specular.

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
    width: 118,
    height: 330,
    crouchHeight: 232,
    walkSpeed: 5.6,
    jumpVel: -19.5,
    gravity: 0.85,
    weight: 0.9,
    build: 'slim',
    colors: {
      main: '#e8452c',
      trim: '#ffd166',
      dark: '#7a1f12',
      skin: '#c98a5e',
      cloth: '#f4e3c1',
      blade: '#f5f7fa',
      accent: '#ffb03a',
    },
    ramp: {
      skin: ['#4a2418', '#7c4a2a', '#a66a3e', '#c98a5e', '#e8b083', '#ffd9a8'],
      clothMain: ['#3d0a06', '#5e150b', '#a52a16', '#e8452c', '#ff7a52', '#ffb08a'],
      clothLight: ['#6b5322', '#b89a6a', '#d9bc8a', '#f4e3c1', '#fff3d9', '#ffffff'],
      pants: ['#120a1e', '#241a33', '#3a2a52', '#54406e', '#6f5a8f', '#9a86bd'],
      metal: ['#2e3d4a', '#5f7285', '#93a9bd', '#cfdde9', '#ffffff', '#ffffff'],
      wood: ['#1a0f06', '#33200f', '#5a3a1a', '#7d5527', '#a5763d', '#d9a05a'],
      hair: ['#0a0505', '#140c0c', '#241414', '#382222', '#4d3333', '#6b4a4a'],
    },
  },
  gerbang: {
    id: 'gerbang',
    name: 'PENJAGA GERBANG',
    title: 'The Long Spear',
    width: 148,
    height: 368,
    crouchHeight: 260,
    walkSpeed: 4.2,
    jumpVel: -17.5,
    gravity: 0.9,
    weight: 1.25,
    build: 'bulky',
    colors: {
      main: '#1f7a8c',
      trim: '#7be0c3',
      dark: '#0d3b4c',
      skin: '#8a5a3b',
      cloth: '#dcefe8',
      blade: '#d7e6ee',
      accent: '#4fd8e8',
    },
    ramp: {
      skin: ['#2a1608', '#4a2c18', '#6b4226', '#8a5a3b', '#ad7c52', '#e0aa7a'],
      clothMain: ['#04141c', '#07242f', '#0d4a5c', '#1f7a8c', '#3ba7bd', '#7be0c3'],
      clothLight: ['#4a6b60', '#8fb3a8', '#b5d3c9', '#dcefe8', '#f4fffa', '#ffffff'],
      pants: ['#0a121c', '#14202e', '#22354a', '#344e68', '#4a6a8a', '#7a9aba'],
      metal: ['#24333f', '#4d6474', '#7d99ad', '#b3c9d8', '#eef6fb', '#ffffff'],
      wood: ['#120a04', '#241708', '#4a2f18', '#6b4726', '#8f6538', '#c98a4a'],
      hair: ['#06060a', '#0c0c10', '#1c1c24', '#2e2e3a', '#42424f', '#5c5c6e'],
    },
  },
};

export const STAGE_COLORS = {
  skyTop: '#241243',
  skyMid: '#7c2753',
  skyLow: '#e05c2e',
  sun: '#ffd166',
  sunCore: '#fff3c4',
  mountainFar: '#45265c',
  mountainFarLight: '#5d3578',
  mountainNear: '#2c1a44',
  mountainNearLight: '#3f2860',
  terrace: '#1d1230',
  terraceEdge: '#4a3566',
  fence: '#120a20',
  gateStone: ['#241539', '#3a2560', '#543d7d', '#71569e'],
  gateWood: ['#2a1a10', '#4a2f1c', '#6b472c', '#8a5f3d'],
  treeDark: '#170d28',
  treeMid: '#241539',
  ground: '#241a33',
  groundTop: '#3d2b57',
  groundLine: '#8a6bb5',
  groundFront: '#170f26',
  emblem: '#ffd166',
  crowd: '#120a20',
  crowdLight: '#2c1c44',
  lantern: '#ffb03a',
  lanternCore: '#ffe9a8',
  panel: 'rgba(12, 8, 24, 0.90)',
  panelEdge: '#8a6bb5',
  panelInner: 'rgba(38, 24, 64, 0.95)',
  text: '#fff6e8',
  muted: '#d8c8f0',
  hpFull: '#ffd23e',
  hpFullDark: '#c78f14',
  hpChip: '#ffffff',
  hpLow: '#ff4d4d',
  hpBack: '#2a1420',
  meter: '#4fd8e8',
  meterDark: '#1c7d94',
  meterFull: '#ffe66d',
  meterBack: '#0f2530',
  outline: '#140a20',
};

export const FONT = '"Arial Black", Arial, Helvetica, sans-serif';
export const FONT_UI = 'Arial, Helvetica, sans-serif';
