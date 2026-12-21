// Ember Run entry point: canvas setup, main loop, phase transitions, shot poses.
import { VIEW } from './config.js';
import { newGame, startLevel, step } from './state.js';
import { draw } from './render.js';
import { makeInput } from './input.js';
import { initAudio, updateAudio, ringChime, missBuzz, crashSound, fanfare, starChime, nearMissWhoosh } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width; canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const g = newGame();
let lastPhase = g.phase;
let lastRings = 0, lastMissed = 0, lastStars = 0, lastNearMiss = 0;

function confirm() {
  initAudio();
  if (g.phase === 'title') startLevel(g, 1);
  else if (g.phase === 'crashed') { const s = g.score; Object.assign(g, newGame()); g.score = 0; startLevel(g, 1); void s; }
  else if (g.phase === 'cleared') startLevel(g, g.level + 1);
}
const input = makeInput(canvas, confirm);

// Screenshot poses: ?shot=title|play|boost|end freezes a composed scene.
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  startLevel(g, 2);
  g.score = 2450; g.hull = 82; g.combo = 3; g.starsGot = 5; g.time = 42;
  if (shot === 'title') { g.phase = 'title'; g.z = 240; g.y = 20; g.rival.z = 90; }
  if (shot === 'play') { g.z = g.rings[2].z - 88; g.x = g.rings[2].x - 4; g.y = g.rings[2].y + 2; g.speed = 88; g.bank = 0.35; g.rings[0].state = 'hit'; g.rings[1].state = 'hit'; g.ringsHit = 2; g.message = 'DEAD CENTRE +468  COMBO x1.75'; g.messageT = 2;
    g.rival.z = g.z + 175; g.rival.x = g.rings[2].x + 33; g.rival.y = g.rings[2].y + 9; }
  if (shot === 'boost') { g.z = g.rings[4].z - 210; g.x = g.rings[4].x + 4; g.y = 26; g.speed = 128; g.throttle = 1; g.bank = -0.5; g.ringsHit = 4; g.combo = 5; g.starsGot = 9;
    g.message = 'NEAR MISS +75'; g.messageT = 2;
    g.rival.z = g.z + 300; g.rival.x = g.rings[4].x - 20; g.rival.y = 30; }
  if (shot === 'end') { g.phase = 'cleared'; g.z = g.rings[7].z + 200; g.ringsHit = 8; g.score = 6120; g.starsGot = 17; g.bestCombo = 6; g.rival.z = g.z - 180; }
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
    lastStars = g.starsGot; lastNearMiss = g.nearMissT;
    if (g.phase === 'crashed' && lastPhase !== 'crashed') crashSound();
    if (g.phase === 'cleared' && lastPhase !== 'cleared') fanfare();
    lastRings = g.ringsHit; lastMissed = missed; lastPhase = g.phase;
    updateAudio(g);
    draw(ctx, g);
    status.textContent = g.phase === 'flying'
      ? `Level ${g.level}, score ${g.score}, rings ${g.ringsHit} of ${g.rings.length}, hull ${Math.round(g.hull)} percent`
      : g.phase;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
