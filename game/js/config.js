// Ember Run — shared constants and the dusk palette.
export const VIEW = { width: 1280, height: 800, horizon: 0.46, fov: 340 };
export const PLANE = { minX: -46, maxX: 46, minY: 2, maxY: 42, startY: 18 };
export const COURSE = { ringsPerLevel: 8, ringGap: 260, firstRing: 420 };
export const PALETTE = {
  skyTop: '#2b1b4d', skyMid: '#8a2f5b', skyLow: '#e8703a', sun: '#ffd98a',
  mesaFar: '#5b2a4a', mesaMid: '#7a3348', mesaNear: '#93402f',
  floor: '#b85c33', floorDark: '#9c4a2c', river: '#3ec6c6', riverLight: '#9ff0e4',
  ring: '#ffd23e', ringHit: '#7dff8a', ringMiss: '#ff5a5a',
  planeBody: '#f4ead8', planeAccent: '#e63b2e', planeDark: '#26303e',
  hudBg: 'rgba(16,12,28,0.72)', hudText: '#ffe9c4', hudAccent: '#ffd23e',
};
