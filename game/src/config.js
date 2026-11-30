// Arcane Clash Arena: every tuning number and colour in one place.
// The arena is a fixed 1280x720 logical field; the renderer scales it
// to the window, so no rule here depends on the screen size. Round
// wins needed is 2 (best of 3), matching the move list promise.
// Colours are 6-tone cel ramps (deep/core, shadow, base, light,
// highlight, specular) with hue-shifted shadows leaning cool violet
// and highlights leaning warm, the 2.5D toon look: quantized bands,
// hard terminator, step specular.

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
  ultCost: 100,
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
  wizard: {
    id: 'wizard',
    name: 'ELDRIN THE WIZARD',
    title: 'Master of the Arcane',
    width: 104,
    height: 356,
    crouchHeight: 246,
    walkSpeed: 5.0,
    jumpVel: -19.0,
    gravity: 0.85,
    weight: 0.85,
    build: 'tall',
    colors: {
      main: '#4a35b8',
      trim: '#ffd166',
      dark: '#1c1440',
      skin: '#d9a06b',
      cloth: '#5a48c8',
      blade: '#aef4ff',
      accent: '#4fd8e8',
    },
    ramp: {
      skin: ['#4a2418', '#7c4a2a', '#a66a3e', '#d9a06b', '#eec39a', '#ffe9c8'],
      clothMain: ['#120a33', '#241457', '#37247e', '#4a35b8', '#6b56d8', '#9a86f0'],
      clothLight: ['#5a3d12', '#8a6a2a', '#b89a4a', '#ffd166', '#ffe9a8', '#ffffff'],
      pants: ['#0d0a24', '#1a1440', '#2c2260', '#40307e', '#5848a0', '#7a68c8'],
      metal: ['#2e3d4a', '#5f7285', '#93a9bd', '#cfdde9', '#ffffff', '#ffffff'],
      wood: ['#1a0f06', '#33200f', '#5a3a1a', '#7d5527', '#a5763d', '#d9a05a'],
      hair: ['#3a3a42', '#5c5c66', '#8a8a94', '#b8b8c0', '#dcdce2', '#ffffff'],
    },
  },
  dwarf: {
    id: 'dwarf',
    name: 'BRUNNAR THE DWARF',
    title: 'The Forge Hammer',
    width: 160,
    height: 262,
    crouchHeight: 196,
    walkSpeed: 4.4,
    jumpVel: -15.5,
    gravity: 0.95,
    weight: 1.4,
    build: 'short',
    colors: {
      main: '#7d99ad',
      trim: '#ffd166',
      dark: '#22303c',
      skin: '#c98a5e',
      cloth: '#8c2f22',
      blade: '#d7e6ee',
      accent: '#e8452c',
    },
    ramp: {
      skin: ['#4a2418', '#7c4a2a', '#a66a3e', '#c98a5e', '#e8b083', '#ffd9a8'],
      clothMain: ['#2a0a06', '#4a150c', '#6e2418', '#8c2f22', '#b8492e', '#e07a52'],
      clothLight: ['#5a3d12', '#8a6a2a', '#b89a4a', '#ffd166', '#ffe9a8', '#ffffff'],
      pants: ['#14100c', '#241c14', '#3a2c1e', '#52402c', '#6e563c', '#8f7452'],
      metal: ['#24333f', '#4d6474', '#7d99ad', '#b3c9d8', '#eef6fb', '#ffffff'],
      wood: ['#120a04', '#241708', '#4a2f18', '#6b4726', '#8f6538', '#c98a4a'],
      hair: ['#3a1506', '#6b2c0c', '#9a4a16', '#c66a24', '#e8933e', '#ffb066'],
    },
  },
};

export const STAGE_COLORS = {
  skyTop: '#0d0a2e',
  skyMid: '#2c1a5e',
  skyLow: '#6b2a6e',
  sun: '#ffd166',
  sunCore: '#fff3c4',
  mountainFar: '#2c2050',
  mountainFarLight: '#42306e',
  mountainNear: '#1c1440',
  mountainNearLight: '#2e2260',
  terrace: '#160f2e',
  terraceEdge: '#3d2c6e',
  fence: '#0d0820',
  gateStone: ['#1c1440', '#2e2260', '#45347e', '#5e4a9e'],
  gateWood: ['#2a1a10', '#4a2f1c', '#6b472c', '#8a5f3d'],
  treeDark: '#120a28',
  treeMid: '#1c1440',
  ground: '#1c1440',
  groundTop: '#33245e',
  groundLine: '#7a68c8',
  groundFront: '#120a24',
  emblem: '#ffd166',
  crowd: '#0d0820',
  crowdLight: '#241a44',
  lantern: '#ffb03a',
  lanternCore: '#ffe9a8',
  panel: 'rgba(10, 6, 26, 0.92)',
  panelEdge: '#7a68c8',
  panelInner: 'rgba(30, 20, 64, 0.95)',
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
  outline: '#0d0616',
};

export const FONT = '"Arial Black", Arial, Helvetica, sans-serif';
export const FONT_UI = 'Arial, Helvetica, sans-serif';
export const FONT_SCRIPT = 'italic bold Georgia, "Times New Roman", serif';
