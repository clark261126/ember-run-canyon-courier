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

// Golden stars strung in arcs between consecutive rings — optional pickups
// that reward leaving the racing line.
export function makeStars(level, rings) {
  const rand = rng(5000 + level * 104729);
  const stars = [];
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i], b = rings[i + 1];
    for (let k = 1; k <= 3; k++) {
      const t = k / 4;
      stars.push({
        z: a.z + (b.z - a.z) * t,
        x: a.x + (b.x - a.x) * t + Math.sin(t * Math.PI) * (rand() * 16 - 8),
        y: a.y + (b.y - a.y) * t + Math.sin(t * Math.PI) * (4 + rand() * 6),
        state: 'open', // open | got | missed
        spin: rand() * Math.PI * 2,
      });
    }
  }
  return stars;
}

// Deterministic scenery anchors (clouds, balloons) repeating along the course,
// so the canyon feels inhabited without any stored assets.
export function sceneryAt(z) {
  const span = 1900;
  const base = Math.floor(z / span) * span;
  const items = [];
  for (let rep = 0; rep < 2; rep++) {
    const rand = rng(900 + (base / span + rep) * 31);
    for (let i = 0; i < 5; i++) {
      items.push({ kind: 'cloud', z: base + rep * span + rand() * span,
        x: centreX(base + rep * span) + (rand() * 2 - 1) * 115,
        y: 48 + rand() * 24, size: 30 + rand() * 34, seed: rand() * 10 });
    }
    for (let i = 0; i < 3; i++) {
      const bz = base + rep * span + 500 + rand() * 1800;
      items.push({ kind: 'balloon', z: bz,
        x: centreX(bz) + (rand() < 0.5 ? -1 : 1) * (44 + rand() * 34),
        y: 36 + rand() * 16, size: 9 + rand() * 4, seed: rand() * 10 });
    }
  }
  return items;
}
