// Ember Run entry point: canvas setup, main loop, phase transitions, shot poses.
import { VIEW } from './config.js';
import { newGame, startLevel, step, computeRank } from './state.js';
import { centreX, runwaySpan } from './world.js';
import { draw } from './render.js';
import { makeInput } from './input.js';
import {
  initAudio, setMuted, updateAudio,
  ringChime, missBuzz, crashSound, fanfare, starChime, thermalWhoosh, nearMissWhoosh,
} from './audio.js';

const BEST_KEY = 'ember_run_best_v4';
function loadBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
}
function saveBest(score) {
  try { localStorage.setItem(BEST_KEY, String(Math.round(score))); } catch { /* ignore storage restrictions */ }
}

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const g = newGame(loadBest());
let lastPhase = g.phase;
let lastRings = 0, lastMissed = 0, lastStars = 0, lastThermals = 0, lastNearMiss = 0;

function confirm() {
  initAudio();
  if (g.phase === 'title') {
    startLevel(g, 1);
  } else if (g.phase === 'paused') {
    g.phase = 'flying';
  } else if (g.phase === 'crashed') {
    const muted = g.muted;
    const best = Math.max(g.bestScore || 0, loadBest());
    Object.assign(g, newGame(best));
    g.muted = muted;
    startLevel(g, 1);
  } else if (g.phase === 'cleared') {
    startLevel(g, g.level + 1);
  }
}

function togglePause() {
  if (g.phase === 'flying') g.phase = 'paused';
  else if (g.phase === 'paused') g.phase = 'flying';
}

function toggleMute() {
  initAudio();
  g.muted = !g.muted;
  setMuted(g.muted);
}

const input = makeInput(canvas, confirm, togglePause, toggleMute);

// Screenshot poses: ?shot=title|play|boost|end freezes a composed scene matching tools/make_screenshots.py.
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  startLevel(g, 2);
  g.score = 2450; g.bestScore = 6120; g.hull = 84; g.turbo = 86; g.combo = 3; g.starsGot = 5; g.time = 42; g.introT = 0;
  if (shot === 'title') {
    g.phase = 'title';
    g.z = 190; g.x = centreX(190); g.y = 21; g.speed = 82; g.throttle = 0.62; g.turbo = 100; g.bank = 0.08;
    g.rival = { z: 380, x: centreX(380) + 12, y: 24, speed: 78, finished: false };
    g.wind = { knots: 12, dir: 1, gusting: false, force: 0 };
  }
  if (shot === 'play') {
    g.z = g.rings[2].z - 92; g.x = g.rings[2].x - 3.5; g.y = g.rings[2].y + 1.2;
    g.speed = 92; g.throttle = 0.68; g.turbo = 84; g.boosting = false; g.bank = 0.28; g.pitch = 0.05;
    g.rings[0].state = 'hit'; g.rings[1].state = 'hit'; g.ringsHit = 2; g.perfectRings = 2; g.thermalsHit = 1;
    g.introT = 2.0;
    g.message = 'DEAD CENTRE +468 · COMBO x1.75'; g.messageT = 2;
    g.wind = { knots: 14, dir: 1, gusting: false, force: 6 };
    g.rival = { z: g.z + 255, x: g.rings[2].x + 36, y: g.rings[2].y + 11, speed: 84, finished: false };
    if (g.thermals[0]) { g.thermals[0].z = g.z + 235; g.thermals[0].x = centreX(g.thermals[0].z) - 18; g.thermals[0].used = false; }
  }
  if (shot === 'boost') {
    g.z = g.rings[6].z - 150; g.x = g.rings[6].x + 4; g.y = 22.5;
    g.speed = 134; g.throttle = 1.0; g.turbo = 64; g.boosting = true; g.drafting = true;
    g.bank = -0.38; g.pitch = 0.08;
    for (let i = 0; i < 6; i++) g.rings[i].state = 'hit';
    g.ringsHit = 6; g.perfectRings = 4; g.combo = 5; g.starsGot = 13; g.thermalsHit = 2; g.score = 4680;
    g.nearMissCount = 2;
    g.message = 'NEAR MISS +75 · TURBO +18%'; g.messageT = 2;
    g.wind = { knots: 24, dir: 1, gusting: true, force: 20 };
    g.rival = { z: g.z + 150, x: g.x - 6, y: g.y + 3.5, speed: 88, finished: false };
    if (g.thermals[2]) { g.thermals[2].z = g.z + 280; g.thermals[2].x = centreX(g.thermals[2].z) + 16; g.thermals[2].used = false; }
  }
  if (shot === 'end') {
    const span = runwaySpan(g.rings);
    g.phase = 'cleared';
    g.z = span.startZ - 35; g.x = centreX(g.z); g.y = 14;
    g.speed = 76; g.throttle = 0.45; g.turbo = 92; g.bank = 0; g.pitch = -0.05;
    for (const r of g.rings) r.state = 'hit';
    g.ringsHit = 8; g.perfectRings = 5; g.starsGot = 17; g.thermalsHit = 2; g.combo = 6; g.bestCombo = 6;
    g.nearMissCount = 3; g.hull = 82; g.hullBonus = 410; g.beatRival = true; g.rivalBonus = 400;
    g.score = 6120; g.bestScore = 6120; g.rank = computeRank(g);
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
    if (g.thermalsHit > lastThermals) thermalWhoosh();
    if (g.nearMissT > 2.9 && lastNearMiss <= 2.9) nearMissWhoosh();
    lastStars = g.starsGot;
    lastThermals = g.thermalsHit;
    lastNearMiss = g.nearMissT;
    if (g.phase === 'crashed' && lastPhase !== 'crashed') crashSound();
    if (g.phase === 'cleared' && lastPhase !== 'cleared') {
      saveBest(g.bestScore);
      fanfare();
    }
    lastRings = g.ringsHit;
    lastMissed = missed;
    lastPhase = g.phase;
    updateAudio(g);
    draw(ctx, g);
    status.textContent = g.phase === 'flying'
      ? `Level ${g.level}, ${g.sector.name}, score ${g.score}, rings ${g.ringsHit} of ${g.rings.length}, turbo ${Math.round(g.turbo)} percent, hull ${Math.round(g.hull)} percent`
      : g.phase;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
