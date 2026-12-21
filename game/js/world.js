// Deterministic canyon world: centreline curve, walls, rings, thermals, wind gusts, runway and scenery.
import { COURSE, SECTORS } from './config.js';

// Small seeded PRNG so every run of a level is the same course.
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// Named sector metadata for level intro banners and debrief screens.
export function sectorFor(level) {
  const idx = Math.max(0, Math.min(SECTORS.length - 1, level - 1));
  return SECTORS[idx];
}

// Canyon centreline x at distance z — gentle S-curves the pilot must follow.
export function centreX(z) {
  return Math.sin(z * 0.0016) * 22 + Math.sin(z * 0.00043 + 1.7) * 14;
}

// Half-width of the safe corridor; narrows as levels rise.
export function halfWidth(z, level) {
  return Math.max(17, 34 - level * 2.2 + Math.sin(z * 0.0021) * 4);
}

// Wall height either side of the corridor with natural stepped mesa ridges.
export function wallHeight(z, side = 1) {
  const ridge = Math.sin(z * 0.0011 + 0.6) * 7 + Math.sin(z * 0.0033 + side * 1.4) * 3.2;
  return 27 + ridge;
}

// Crosswind gust field through the canyon: swells periodically into strong gusts.
export function windAt(z, time, level) {
  const base = sectorFor(level).gustBase;
  const wave = Math.sin(z * 0.0019 + time * 0.45) * 0.65 + Math.sin(z * 0.0047 - time * 0.9) * 0.35;
  const dir = wave >= 0 ? 1 : -1;
  const mag = Math.abs(wave);
  const knots = Math.round(base * (0.45 + mag * 1.15));
  const gusting = mag > 0.62 && knots >= 15;
  const force = dir * (gusting ? 18 + level * 2.5 : 5 + level * 0.8) * mag;
  return { knots, dir, gusting, force };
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
      y: 9 + rand() * 22,
      r: Math.max(8.5, 13.5 - level * 0.6),
      state: 'open', // open | hit | missed
    });
  }
  return rings;
}

// Ember Outpost landing strip span beyond the final ring.
export function runwaySpan(rings) {
  const lastZ = rings && rings.length ? rings[rings.length - 1].z : COURSE.firstRing + COURSE.ringsPerLevel * COURSE.ringGap;
  return { startZ: lastZ + 90, endZ: lastZ + 520, finishZ: lastZ + 320 };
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
        x: a.x + (b.x - a.x) * t + Math.sin(t * Math.PI) * (rand() * 14 - 7),
        y: a.y + (b.y - a.y) * t + Math.sin(t * Math.PI) * (3.5 + rand() * 4.5),
        state: 'open', // open | got | missed
        spin: rand() * Math.PI * 2,
      });
    }
  }
  return stars;
}

// Rising warm canyon thermal updrafts — flying through refills turbo and lifts the aircraft.
export function makeThermals(level, rings) {
  const rand = rng(8200 + level * 4211);
  const thermals = [];
  for (let i = 1; i < rings.length - 1; i += 2) {
    const a = rings[i], b = rings[i + 1];
    const z = (a.z + b.z) * 0.5;
    const hw = halfWidth(z, level);
    const side = i % 4 === 1 ? -1 : 1;
    thermals.push({
      z,
      x: centreX(z) + side * (hw * 0.36 + rand() * 4),
      r: 7.5,
      used: false,
      phase: rand() * Math.PI * 2,
    });
  }
  return thermals;
}

// Deterministic scenery anchors (clouds, hot-air balloons, rim rock spires) repeating along the course,
// so the canyon sky feels alive without any stored assets.
export function sceneryAt(z) {
  const span = 1800;
  const base = Math.floor(z / span) * span;
  const items = [];
  for (let rep = 0; rep < 2; rep++) {
    const rand = rng(900 + (base / span + rep) * 31);
    for (let i = 0; i < 8; i++) {
      const cz = base + rep * span + rand() * span;
      items.push({
        kind: 'cloud',
        z: cz,
        x: centreX(cz) + (rand() * 2 - 1) * 155,
        y: 50 + rand() * 34,
        size: 30 + rand() * 36,
        seed: rand() * 10,
      });
    }
    for (let i = 0; i < 6; i++) {
      const bz = base + rep * span + 180 + i * 285 + rand() * 110;
      const side = (i % 2 === 0 ? -1 : 1);
      items.push({
        kind: 'balloon',
        z: bz,
        x: centreX(bz) + side * (30 + rand() * 34),
        y: 34 + rand() * 19,
        size: 8.5 + rand() * 4.2,
        seed: rand() * 10,
      });
    }
    for (let i = 0; i < 6; i++) {
      const sz = base + rep * span + 140 + i * 290 + rand() * 90;
      const side = (i % 2 === 0 ? 1 : -1);
      items.push({
        kind: 'spire',
        z: sz,
        side,
        x: centreX(sz) + side * (40 + rand() * 16),
        y: wallHeight(sz, side) - 2,
        size: 10 + rand() * 9,
        seed: rand() * 10,
      });
    }
  }
  return items;
}
