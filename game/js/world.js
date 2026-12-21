// Deterministic canyon world: centreline curve, wall width and ring placement.
import { COURSE } from './config.js';

// Small seeded PRNG so every run of a level is the same course.
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// Canyon centreline x at distance z — gentle S-curves the pilot must follow.
export function centreX(z) {
  return Math.sin(z * 0.0016) * 22 + Math.sin(z * 0.00043 + 1.7) * 14;
}

// Half-width of the safe corridor; narrows as levels rise.
export function halfWidth(z, level) {
  return Math.max(17, 34 - level * 2.2 + Math.sin(z * 0.0021) * 4);
}

// Wall height either side of the corridor.
export function wallHeight(z) {
  return 26 + Math.sin(z * 0.0011 + 0.6) * 7;
}

// Build one level's rings: strung along the centreline with reachable offsets.
export function makeRings(level) {
  const rand = rng(1000 + level * 7919);
  const rings = [];
  for (let i = 0; i < COURSE.ringsPerLevel; i++) {
    const z = COURSE.firstRing + i * COURSE.ringGap + rand() * 60;
    rings.push({
      z,
      x: centreX(z) + (rand() * 2 - 1) * 13,
      y: 9 + rand() * 24,
      r: Math.max(8.5, 13.5 - level * 0.6),
      state: 'open', // open | hit | missed
    });
  }
  return rings;
}
