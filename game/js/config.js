// Ember Run — shared constants, sector definitions and the dusk palette.
export const VIEW = { width: 1280, height: 800, horizon: 0.45, fov: 340 };
export const PLANE = { minX: -46, maxX: 46, minY: 2.5, maxY: 42, startY: 18 };
export const COURSE = { ringsPerLevel: 8, ringGap: 260, firstRing: 420 };

export const SECTORS = [
  { name: 'SUNSET NARROWS', subtitle: 'Warm-up run · light canyon breeze', gustBase: 10 },
  { name: 'REDROCK GORGE', subtitle: 'Narrowing walls · crosswind gusts active', gustBase: 16 },
  { name: 'CRIMSON SPIRES', subtitle: 'High-speed bends · strong ridge shear', gustBase: 22 },
  { name: 'EMBER ABYSS', subtitle: 'Master corridor · fierce dusk gusts', gustBase: 28 },
];

export const PALETTE = {
  skyZenith: '#120826',
  skyTop: '#2c1654',
  skyMid: '#8e2e5e',
  skyLow: '#e86a38',
  skyHorizon: '#ffb85c',
  sunCore: '#fff6d6',
  sun: '#ffd57a',
  mtnFar: '#391b4c',
  mtnMid: '#58254d',
  mesaMid: '#793148',
  mesaNear: '#943f31',
  wallSun: '#b95634',
  wallSunDark: '#9e452c',
  wallShade: '#762f38',
  wallShadeDark: '#632734',
  floor: '#b85c34',
  floorDark: '#9d4a2d',
  riverDeep: '#1d5d7a',
  river: '#2fa2b0',
  riverLight: '#88e4da',
  riverBank: '#c97a46',
  runway: '#2a2434',
  runwayEdge: '#433850',
  runwayMark: '#f7ead0',
  beaconAmber: '#ffae38',
  beaconGreen: '#6eff92',
  ring: '#ffd23e',
  ringHit: '#7dff8a',
  ringMiss: '#ff5a5a',
  planeBody: '#f6ecd8',
  planeAccent: '#dc3528',
  planeStripe: '#ffd23e',
  planeDark: '#1f2938',
  hudBg: 'rgba(14,10,26,0.78)',
  hudText: '#ffecd0',
  hudAccent: '#ffd23e',
  hudCyan: '#8ef2ff',
};
