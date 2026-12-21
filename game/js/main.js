// Ember Run entry point: canvas setup, main loop, phase transitions, shot poses.
import { VIEW } from './config.js';
import { newGame, startLevel, step, computeRank } from './state.js';
import { centreX, runwaySpan } from './world.js';
import { draw } from './render.js';
import { makeInput } from './input.js';
import { initAudio, updateAudio, ringChime, missBuzz, crashSound, fanfare, starChime, nearMissWhoosh } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const g = newGame();
let lastPhase = g.phase;
let lastRings = 0, lastMissed = 0, lastStars = 0, lastNearMiss = 0;

function confirm() {
  initAudio();
  if (g.phase === 'title') startLevel(g, 1);
  else if (g.phase === 'crashed') { Object.assign(g, newGame()); startLevel(g, 1); }
  else if (g.phase === 'cleared') startLevel(g, g.level + 1);
}
const input = makeInput(canvas, confirm);

// Screenshot poses: ?shot=title|play|boost|end freezes a composed scene.
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  startLevel(g, 2);
  g.score = 2450; g.hull = 84; g.combo = 3; g.starsGot = 5; g.time = 42; g.introT = 0;
  if (shot === 'title') {
    g.phase = 'title';
    g.z = 190; g.x = centreX(190); g.y = 21; g.speed = 82; g.throttle = 0.62; g.bank = 0.08;
    g.rival = { z: 90, x: centreX(90), y: 20, speed: 78, finished: false };
    g.wind = { knots: 12, dir: 1, gusting: false, force: 0 };
  }
  if (shot === 'play') {
    g.z = g.rings[2].z - 82; g.x = g.rings[2].x - 3; g.y = g.rings[2].y + 1.5;
    g.speed = 92; g.throttle = 0.68; g.bank = 0.30; g.pitch = 0.06;
    g.rings[0].state = 'hit'; g.rings[1].state = 'hit'; g.ringsHit = 2; g.perfectRings = 2;
    g.introT = 2.1;
    g.message = 'DEAD CENTRE +468  COMBO x1.75'; g.messageT = 2;
    g.wind = { knots: 14, dir: 1, gusting: false, force: 6 };
    g.rival = { z: g.z + 265, x: g.rings[2].x + 58, y: g.rings[2].y + 17, speed: 84, finished: false };
  }
  if (shot === 'boost') {
    g.z = g.rings[6].z - 155; g.x = g.rings[6].x + 5; g.y = 24;
    g.speed = 132; g.throttle = 1.0; g.bank = -0.42; g.pitch = 0.1;
    for (let i = 0; i < 6; i++) g.rings[i].state = 'hit';
    g.ringsHit = 6; g.perfectRings = 4; g.combo = 5; g.starsGot = 13; g.score = 4680;
    g.nearMissCount = 2;
    g.message = 'NEAR MISS +75'; g.messageT = 2;
    g.wind = { knots: 24, dir: 1, gusting: true, force: 20 };
    g.rival = { z: g.z + 240, x: g.rings[6].x - 21, y: 27, speed: 88, finished: false };
  }
  if (shot === 'end') {
    const span = runwaySpan(g.rings);
    g.phase = 'cleared';
    g.z = span.startZ - 35; g.x = centreX(g.z); g.y = 14;
    g.speed = 76; g.throttle = 0.45; g.bank = 0; g.pitch = -0.05;
    for (const r of g.rings) r.state = 'hit';
    g.ringsHit = 8; g.perfectRings = 5; g.starsGot = 17; g.combo = 6; g.bestCombo = 6;
    g.nearMissCount = 3; g.hull = 82; g.hullBonus = 410; g.beatRival = true; g.rivalBonus = 400;
    g.score = 6120; g.rank = computeRank(g);
    g.wind = { knots: 11, dir: -1, gusting: false, force: -4 };
    g.rival = { z: g.z - 180, x: centreX(g.z - 180), y: 20, speed: 80, finished: false };
  }
  draw(ctx, g);
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(g, input.read(), dt);
    // Sound cues from state edges.
    const missed = g.rings.filter((r) => r.state === 'missed').length;
    if (g.ringsHit > lastRings) ringChime(g.message.startsWith('DEAD'));
    if (missed > lastMissed) missBuzz();
    if (g.starsGot > lastStars) starChime(g.combo);
    if (g.nearMissT > 2.9 && lastNearMiss <= 2.9) nearMissWhoosh();
    lastStars = g.starsGot;
    lastNearMiss = g.nearMissT;
    if (g.phase === 'crashed' && lastPhase !== 'crashed') crashSound();
    if (g.phase === 'cleared' && lastPhase !== 'cleared') fanfare();
    lastRings = g.ringsHit;
    lastMissed = missed;
    lastPhase = g.phase;
    updateAudio(g);
    draw(ctx, g);
    status.textContent = g.phase === 'flying'
      ? `Level ${g.level}, ${g.sector.name}, score ${g.score}, rings ${g.ringsHit} of ${g.rings.length}, hull ${Math.round(g.hull)} percent`
      : g.phase;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
