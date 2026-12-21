// Pure game rules — no DOM, so the course can be simulated headlessly.
import { PLANE, COURSE } from './config.js';
import { centreX, halfWidth, wallHeight, makeRings, makeStars, sectorFor, windAt, runwaySpan } from './world.js';

export function computeRank(g) {
  const allRings = g.ringsHit >= g.rings.length;
  const beat = g.beatRival ?? !g.rival?.finished;
  if (g.score >= 5200 || (allRings && beat && g.score >= 4200)) {
    return { grade: 'S', title: 'GOLD WINGS', color: '#ffd23e', stars: 3 };
  }
  if (g.score >= 3500 || (g.ringsHit >= 6 && beat)) {
    return { grade: 'A', title: 'SILVER WINGS', color: '#8ef2ff', stars: 3 };
  }
  if (g.score >= 2200 || g.ringsHit >= 5) {
    return { grade: 'B', title: 'BRONZE WINGS', color: '#ff9d5c', stars: 2 };
  }
  return { grade: 'C', title: 'COURIER BADGE', color: '#c4b5d6', stars: 1 };
}

export function newGame() {
  const rings = makeRings(1);
  return {
    phase: 'title', // title | flying | crashed | cleared
    level: 1,
    sector: sectorFor(1),
    score: 0,
    hull: 100,
    x: centreX(0),
    y: PLANE.startY,
    z: 0,
    vx: 0,
    vy: 0,
    speed: 74,
    throttle: 0.55,
    bank: 0,
    pitch: 0,
    rings,
    ringsHit: 0,
    perfectRings: 0,
    message: '',
    messageT: 0,
    introT: 0,
    stars: makeStars(1, rings),
    starsGot: 0,
    combo: 0,
    bestCombo: 0,
    nearMissT: 0,
    nearMissCount: 0,
    wind: { knots: 10, dir: 1, gusting: false, force: 0 },
    rival: { z: -60, x: centreX(0), y: 20, speed: 0, finished: false },
    beatRival: false,
    hullBonus: 0,
    rivalBonus: 0,
    rank: null,
    shake: 0,
    time: 0,
  };
}

export function startLevel(g, level) {
  g.level = level;
  g.sector = sectorFor(level);
  g.phase = 'flying';
  g.x = centreX(0);
  g.y = PLANE.startY;
  g.z = 0;
  g.vx = 0;
  g.vy = 0;
  g.speed = 62 + level * 6;
  g.rings = makeRings(level);
  g.ringsHit = 0;
  g.perfectRings = 0;
  g.stars = makeStars(level, g.rings);
  g.starsGot = 0;
  g.combo = 0;
  g.bestCombo = 0;
  g.nearMissT = 0;
  g.nearMissCount = 0;
  g.beatRival = false;
  g.hullBonus = 0;
  g.rivalBonus = 0;
  g.rank = null;
  g.wind = windAt(0, g.time, level);
  g.rival = { z: -60, x: centreX(0), y: PLANE.startY, speed: 0, finished: false };
  g.introT = 3.4;
  g.message = '';
  g.messageT = 0;
}

// input: {left,right,up,down,boost,brake,mouseX,mouseY} mouse in -1..1 or null.
export function step(g, input, dt) {
  if (g.phase !== 'flying') return;
  g.time += dt;
  if (g.messageT > 0) g.messageT = Math.max(0, g.messageT - dt);
  if (g.introT > 0) g.introT = Math.max(0, g.introT - dt);
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 2.2);

  const cruise = 62 + g.level * 6;
  const target = cruise * (input.boost ? 1.48 : input.brake ? 0.62 : 1);
  g.speed += (target - g.speed) * Math.min(1, dt * 1.6);
  g.throttle = g.speed / (cruise * 1.48);

  // Dynamic canyon crosswinds gently drift the plane laterally.
  g.wind = windAt(g.z, g.time, g.level);

  const ax = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const ay = (input.up ? 1 : 0) - (input.down ? 1 : 0);
  g.vx += (ax * 95 + g.wind.force) * dt;
  g.vy += ay * 80 * dt;
  if (input.mouseX !== null) {
    g.vx += (input.mouseX * 34 - (g.x - centreX(g.z))) * 2.4 * dt;
    g.vy += ((1 - (input.mouseY + 1) / 2) * 36 + 4 - g.y) * 2.0 * dt;
  }
  g.vx *= Math.pow(0.12, dt);
  g.vy *= Math.pow(0.12, dt);
  g.x += g.vx * dt;
  g.y += g.vy * dt;
  g.bank += (Math.max(-1, Math.min(1, g.vx / 26)) - g.bank) * Math.min(1, dt * 7);
  g.pitch += (Math.max(-1, Math.min(1, g.vy / 22)) - g.pitch) * Math.min(1, dt * 7);
  g.x = Math.max(PLANE.minX, Math.min(PLANE.maxX, g.x));
  g.y = Math.max(PLANE.minY, Math.min(PLANE.maxY, g.y));
  const prevZ = g.z;
  g.z += g.speed * dt;

  // Rings: judged the moment the plane crosses their plane.
  for (const ring of g.rings) {
    if (ring.state !== 'open' || prevZ >= ring.z || g.z < ring.z) continue;
    const d = Math.hypot(g.x - ring.x, g.y - ring.y);
    if (d <= ring.r) {
      ring.state = 'hit';
      g.ringsHit++;
      if (d < ring.r * 0.55) {
        g.combo++;
        g.bestCombo = Math.max(g.bestCombo, g.combo);
      }
      const perfect = d < ring.r * 0.35;
      if (perfect) g.perfectRings++;
      const mult = 1 + Math.min(g.combo, 8) * 0.25;
      const bonus = Math.round((100 + (1 - d / ring.r) * 150 + g.speed) * mult);
      g.score += bonus;
      g.message = perfect
        ? `DEAD CENTRE +${bonus}${g.combo > 1 ? `  COMBO x${mult.toFixed(2).replace(/0$/, '')}` : ''}`
        : `RING +${bonus}`;
    } else {
      ring.state = 'missed';
      g.hull -= 6;
      g.combo = 0;
      g.message = 'MISSED — hull stress';
    }
    g.messageT = 1.6;
  }

  // Golden stars: a magnet pulls nearby stars in; crossing one banks it.
  for (const star of g.stars) {
    if (star.state !== 'open') continue;
    const dz = star.z - g.z;
    if (dz < -30) { star.state = 'missed'; continue; }
    const dxy = Math.hypot(g.x - star.x, g.y - star.y);
    if (dz > 0 && dz < 110 && dxy < 20) {
      const pull = Math.min(1, dt * 3.2) * (1 - dxy / 22);
      star.x += (g.x - star.x) * pull;
      star.y += (g.y - star.y) * pull;
    }
    if (Math.abs(dz) < 14 && dxy < 6.5) {
      star.state = 'got';
      g.starsGot++;
      const pts = 50 + Math.min(g.combo, 8) * 10;
      g.score += pts;
      if (g.messageT <= 0) { g.message = `STAR +${pts}`; g.messageT = 1.1; }
    }
  }

  // Rival courier flying the same course — beat her to Ember Outpost.
  const span = runwaySpan(g.rings);
  const rv = g.rival;
  if (!rv.finished) {
    const rvTarget = (66 + g.level * 7) * (1 + Math.sin(g.time * 0.35) * 0.045);
    rv.speed += (rvTarget - rv.speed) * Math.min(1, dt * 0.8);
    rv.z += rv.speed * dt;
    const next = g.rings.find((r) => r.z > rv.z) || g.rings[g.rings.length - 1];
    rv.x += ((next.x + Math.sin(rv.z * 0.004) * 5) - rv.x) * Math.min(1, dt * 0.9);
    rv.y += ((next.y + Math.cos(rv.z * 0.003) * 3) - rv.y) * Math.min(1, dt * 0.9);
    if (rv.z > span.finishZ) rv.finished = true;
  }

  // Near-miss: skimming a canyon wall at speed pays once every few seconds.
  if (g.nearMissT > 0) g.nearMissT -= dt;
  const offNow = Math.abs(g.x - centreX(g.z));
  const hwNow = halfWidth(g.z, g.level);
  if (g.nearMissT <= 0 && offNow > hwNow - 4.5 && offNow <= hwNow &&
      g.y < wallHeight(g.z) && g.speed > 78) {
    g.nearMissT = 3;
    g.nearMissCount++;
    g.score += 75;
    if (g.messageT <= 0) { g.message = 'NEAR MISS +75'; g.messageT = 1.3; }
  }

  // Canyon walls and floor bite when you stray low and wide.
  const off = Math.abs(g.x - centreX(g.z));
  if (off > halfWidth(g.z, g.level) && g.y < wallHeight(g.z)) {
    g.hull -= 34 * dt;
    g.shake = Math.min(1, g.shake + dt * 3);
    g.vx += (centreX(g.z) - g.x) * 2.2 * dt;
    if (g.messageT <= 0) { g.message = 'WALL SCRAPE — climb or centre!'; g.messageT = 1.2; }
  }
  if (g.y <= PLANE.minY + 0.01) {
    g.hull -= 26 * dt;
    g.shake = Math.min(1, g.shake + dt * 2);
  }

  if (g.hull <= 0) {
    g.hull = 0;
    g.phase = 'crashed';
    return;
  }

  if (g.z > span.finishZ) {
    g.hullBonus = Math.round(g.hull) * 5;
    g.beatRival = !g.rival.finished;
    g.rivalBonus = g.beatRival ? 400 : 0;
    g.score += g.hullBonus + g.rivalBonus;
    g.rank = computeRank(g);
    g.phase = 'cleared';
  }
}

export function heading(g) {
  const dx = centreX(g.z + 120) - centreX(g.z);
  return ((Math.atan2(dx, 120) * 180 / Math.PI) + 360) % 360;
}
