// Pure game rules — no DOM, so the course can be simulated headlessly.
import { PLANE } from './config.js';
import { centreX, halfWidth, wallHeight, makeRings, makeStars, makeThermals, sectorFor, windAt, runwaySpan } from './world.js';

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

// Live projected wing-rank pace shown on the HUD during flight.
export function livePace(g) {
  const span = runwaySpan(g.rings);
  const progress = Math.max(0.18, Math.min(1, g.z / span.finishZ));
  const projected = g.score / progress + Math.round(g.hull) * 5 + (g.rival && g.z >= g.rival.z ? 350 : 0);
  if (projected >= 5000 && g.rings.every((r) => r.state !== 'missed')) return { grade: 'S', color: '#ffd23e' };
  if (projected >= 3400) return { grade: 'A', color: '#8ef2ff' };
  if (projected >= 2100) return { grade: 'B', color: '#ff9d5c' };
  return { grade: 'C', color: '#c4b5d6' };
}

export function newGame(bestScore = 0) {
  const rings = makeRings(1);
  return {
    phase: 'title', // title | flying | paused | crashed | cleared
    level: 1,
    sector: sectorFor(1),
    score: 0,
    bestScore,
    hull: 100,
    turbo: 100,
    boosting: false,
    drafting: false,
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
    thermals: makeThermals(1, rings),
    thermalsHit: 0,
    sparks: [],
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
    muted: false,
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
  g.turbo = 100;
  g.boosting = false;
  g.drafting = false;
  g.rings = makeRings(level);
  g.ringsHit = 0;
  g.perfectRings = 0;
  g.stars = makeStars(level, g.rings);
  g.starsGot = 0;
  g.thermals = makeThermals(level, g.rings);
  g.thermalsHit = 0;
  g.sparks = [];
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
  g.introT = 3.2;
  g.message = '';
  g.messageT = 0;
}

function addSparks(g, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (g.time % 1);
    const sp = 110 + ((i * 53) % 140);
    g.sparks.push({
      x: 0.5 + Math.cos(a) * 0.02,
      y: 0.56 + Math.sin(a) * 0.02,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp * 0.72,
      life: 0.55 + (i % 4) * 0.1,
      maxLife: 0.85,
      color,
    });
  }
}

// input: {left,right,up,down,boost,brake,mouseX,mouseY} mouse in -1..1 or null.
export function step(g, input, dt) {
  if (g.phase === 'title') {
    g.time += dt;
    return;
  }
  if (g.phase !== 'flying') return;
  g.time += dt;
  if (g.messageT > 0) g.messageT = Math.max(0, g.messageT - dt);
  if (g.introT > 0) g.introT = Math.max(0, g.introT - dt);
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 2.2);

  // Update celebratory spark bursts.
  for (let i = g.sparks.length - 1; i >= 0; i--) {
    const sp = g.sparks[i];
    sp.life -= dt;
    if (sp.life <= 0) { g.sparks.splice(i, 1); continue; }
    sp.x += (sp.vx / 1280) * dt;
    sp.y += (sp.vy / 800) * dt;
    sp.vx *= Math.pow(0.25, dt);
    sp.vy *= Math.pow(0.25, dt);
  }

  // Turbo reserve powers afterburner boost; recharges in cruise, rings, stars, thermals & drafting.
  const canBoost = input.boost && g.turbo > 4;
  g.boosting = canBoost;
  if (canBoost) g.turbo = Math.max(0, g.turbo - 28 * dt);
  else g.turbo = Math.min(100, g.turbo + (input.brake ? 14 : 8) * dt);

  // Rival slipstream drafting check.
  const rv = g.rival;
  const dzRival = rv && !rv.finished ? rv.z - g.z : 9999;
  g.drafting = dzRival > 35 && dzRival < 175 && Math.hypot(g.x - rv.x, g.y - rv.y) < 13;
  if (g.drafting) g.turbo = Math.min(100, g.turbo + 16 * dt);

  const cruise = 62 + g.level * 6;
  const boostMult = canBoost ? 1.52 : input.brake ? 0.62 : 1;
  const draftBonus = g.drafting ? 1.12 : 1;
  const target = cruise * boostMult * draftBonus;
  g.speed += (target - g.speed) * Math.min(1, dt * 1.8);
  g.throttle = Math.min(1, g.speed / (cruise * 1.52));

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
      g.turbo = Math.min(100, g.turbo + (perfect ? 22 : 12));
      const mult = 1 + Math.min(g.combo, 8) * 0.25;
      const bonus = Math.round((100 + (1 - d / ring.r) * 150 + g.speed) * mult);
      g.score += bonus;
      addSparks(g, perfect ? '#ffd23e' : '#7dff8a', perfect ? 18 : 12);
      g.message = perfect
        ? `DEAD CENTRE +${bonus}${g.combo > 1 ? ` · COMBO x${mult.toFixed(2).replace(/0$/, '')}` : ''}`
        : `RING +${bonus}`;
    } else {
      ring.state = 'missed';
      g.hull -= 6;
      g.combo = 0;
      g.message = 'MISSED — hull stress';
    }
    g.messageT = 1.6;
  }

  // Canyon thermal updrafts: lift the aircraft, recharge turbo, and award a swift bonus.
  for (const th of g.thermals || []) {
    if (th.used) continue;
    const dz = Math.abs(th.z - g.z);
    if (dz < 16 && Math.abs(g.x - th.x) < th.r + 3.5) {
      th.used = true;
      g.thermalsHit++;
      g.vy += 18;
      g.turbo = Math.min(100, g.turbo + 26);
      g.score += 60;
      addSparks(g, '#ffae4a', 12);
      if (g.messageT <= 0.3) { g.message = 'THERMAL LIFT +60 · TURBO +26%'; g.messageT = 1.3; }
    }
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
      g.turbo = Math.min(100, g.turbo + 8);
      const pts = 50 + Math.min(g.combo, 8) * 10;
      g.score += pts;
      addSparks(g, '#fff2b0', 8);
      if (g.messageT <= 0) { g.message = `STAR +${pts}`; g.messageT = 1.1; }
    }
  }

  // Rival courier flying the same course — beat her to Ember Outpost.
  const span = runwaySpan(g.rings);
  if (rv && !rv.finished) {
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
  const sideNow = g.x >= centreX(g.z) ? 1 : -1;
  if (g.nearMissT <= 0 && offNow > hwNow - 4.5 && offNow <= hwNow &&
      g.y < wallHeight(g.z, sideNow) && g.speed > 78) {
    g.nearMissT = 3;
    g.nearMissCount++;
    g.turbo = Math.min(100, g.turbo + 18);
    g.score += 75;
    addSparks(g, '#ffae4a', 10);
    if (g.messageT <= 0) { g.message = 'NEAR MISS +75 · TURBO +18%'; g.messageT = 1.3; }
  }

  // Canyon walls and floor bite when you stray low and wide.
  const off = Math.abs(g.x - centreX(g.z));
  if (off > halfWidth(g.z, g.level) && g.y < wallHeight(g.z, sideNow)) {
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
    g.bestScore = Math.max(g.bestScore || 0, g.score);
    g.rank = computeRank(g);
    g.phase = 'cleared';
  }
}

export function heading(g) {
  const dx = centreX(g.z + 120) - centreX(g.z);
  return ((Math.atan2(dx, 120) * 180 / Math.PI) + 360) % 360;
}
