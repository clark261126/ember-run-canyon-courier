// Pure game rules — no DOM, so the course can be simulated headlessly.
import { PLANE, COURSE } from './config.js';
import { centreX, halfWidth, wallHeight, makeRings } from './world.js';

export function newGame() {
  return {
    phase: 'title', // title | flying | crashed | cleared
    level: 1, score: 0, hull: 100,
    x: 0, y: PLANE.startY, z: 0, vx: 0, vy: 0,
    speed: 0, throttle: 0.55, bank: 0, pitch: 0,
    rings: makeRings(1), ringsHit: 0, message: '', messageT: 0,
    shake: 0, time: 0,
  };
}

export function startLevel(g, level) {
  g.level = level; g.phase = 'flying';
  g.x = centreX(0); g.y = PLANE.startY; g.z = 0; g.vx = 0; g.vy = 0;
  g.speed = 62 + level * 6; g.rings = makeRings(level); g.ringsHit = 0;
  g.message = `LEVEL ${level} — thread ${COURSE.ringsPerLevel} rings`;
  g.messageT = 3;
}

// input: {left,right,up,down,boost,brake,mouseX,mouseY} mouse in -1..1 or null.
export function step(g, input, dt) {
  if (g.phase !== 'flying') return;
  g.time += dt;
  if (g.messageT > 0) g.messageT -= dt;
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 2.2);

  const cruise = 62 + g.level * 6;
  const target = cruise * (input.boost ? 1.45 : input.brake ? 0.62 : 1);
  g.speed += (target - g.speed) * Math.min(1, dt * 1.6);
  g.throttle = g.speed / (cruise * 1.45);

  const ax = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const ay = (input.up ? 1 : 0) - (input.down ? 1 : 0);
  g.vx += ax * 95 * dt; g.vy += ay * 80 * dt;
  if (input.mouseX !== null) {
    g.vx += (input.mouseX * 34 - (g.x - centreX(g.z))) * 2.4 * dt;
    g.vy += ((1 - (input.mouseY + 1) / 2) * 36 + 4 - g.y) * 2.0 * dt;
  }
  g.vx *= Math.pow(0.12, dt); g.vy *= Math.pow(0.12, dt);
  g.x += g.vx * dt; g.y += g.vy * dt;
  g.bank += ((Math.max(-1, Math.min(1, g.vx / 26))) - g.bank) * Math.min(1, dt * 7);
  g.pitch += ((Math.max(-1, Math.min(1, g.vy / 22))) - g.pitch) * Math.min(1, dt * 7);
  g.x = Math.max(PLANE.minX, Math.min(PLANE.maxX, g.x));
  g.y = Math.max(PLANE.minY, Math.min(PLANE.maxY, g.y));
  const prevZ = g.z;
  g.z += g.speed * dt;

  // Rings: judged the moment the plane crosses their plane.
  for (const ring of g.rings) {
    if (ring.state !== 'open' || prevZ >= ring.z || g.z < ring.z) continue;
    const d = Math.hypot(g.x - ring.x, g.y - ring.y);
    if (d <= ring.r) {
      ring.state = 'hit'; g.ringsHit++;
      const bonus = Math.round(100 + (1 - d / ring.r) * 150 + g.speed);
      g.score += bonus;
      g.message = d < ring.r * 0.35 ? `DEAD CENTRE +${bonus}` : `RING +${bonus}`;
    } else {
      ring.state = 'missed'; g.hull -= 6;
      g.message = 'MISSED — hull stress';
    }
    g.messageT = 1.6;
  }

  // Canyon walls and floor bite when you stray low and wide.
  const off = Math.abs(g.x - centreX(g.z));
  if (off > halfWidth(g.z, g.level) && g.y < wallHeight(g.z)) {
    g.hull -= 34 * dt; g.shake = Math.min(1, g.shake + dt * 3);
    g.vx += (centreX(g.z) - g.x) * 2.2 * dt;
    if (g.messageT <= 0) { g.message = 'WALL SCRAPE — climb or centre!'; g.messageT = 1.2; }
  }
  if (g.y <= PLANE.minY + 0.01) { g.hull -= 26 * dt; g.shake = Math.min(1, g.shake + dt * 2); }

  if (g.hull <= 0) { g.hull = 0; g.phase = 'crashed'; return; }
  const last = g.rings[g.rings.length - 1];
  if (g.z > last.z + 320) {
    g.score += Math.round(g.hull) * 5;
    g.phase = 'cleared';
  }
}

export function heading(g) {
  const dx = centreX(g.z + 120) - centreX(g.z);
  return ((Math.atan2(dx, 120) * 180 / Math.PI) + 360) % 360;
}
