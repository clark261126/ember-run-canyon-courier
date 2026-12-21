// WebAudio-synthesised sound: prop engine, wind, ring/star/thermal chimes, scrape and crash.
let ctx = null, engine = null, wind = null, master = null, muted = false;

export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
  // Engine: sawtooth + sub oscillator through a lowpass, pitch follows throttle.
  const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 72;
  const sub = ctx.createOscillator(); sub.type = 'square'; sub.frequency.value = 36;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
  const gain = ctx.createGain(); gain.gain.value = 0.0;
  osc.connect(filter); sub.connect(filter); filter.connect(gain); gain.connect(master);
  osc.start(); sub.start();
  engine = { osc, sub, gain };
  // Wind: filtered noise, louder with speed and crosswind gusts.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource(); noise.buffer = buffer; noise.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.6;
  const wGain = ctx.createGain(); wGain.gain.value = 0.0;
  noise.connect(bp); bp.connect(wGain); wGain.connect(master);
  noise.start();
  wind = { gain: wGain };
}

export function setMuted(isMuted) {
  muted = Boolean(isMuted);
  if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.04);
}

export function updateAudio(g) {
  if (!ctx || !engine) return;
  const t = ctx.currentTime;
  const flying = g.phase === 'flying';
  const boostPitch = g.boosting ? 18 : 0;
  engine.osc.frequency.setTargetAtTime(58 + g.throttle * 66 + boostPitch, t, 0.08);
  engine.sub.frequency.setTargetAtTime(29 + g.throttle * 33 + boostPitch * 0.5, t, 0.08);
  engine.gain.gain.setTargetAtTime(flying ? 0.05 + g.throttle * 0.055 : 0.01, t, 0.15);
  const gustBoost = g.wind && g.wind.gusting ? 0.045 : 0;
  wind.gain.gain.setTargetAtTime(flying ? Math.max(0, (g.speed - 56)) * 0.0017 + gustBoost : 0, t, 0.2);
}

function tone(freq, dur, type = 'sine', vol = 0.18, slideTo = null) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), gn = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  gn.gain.setValueAtTime(vol, ctx.currentTime);
  gn.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  o.connect(gn); gn.connect(master);
  o.start(); o.stop(ctx.currentTime + dur);
}

export function ringChime(centre) {
  tone(centre ? 1318 : 1046, 0.35, 'sine', 0.22);
  tone(centre ? 1975 : 1568, 0.5, 'sine', 0.14);
}
export function missBuzz() { tone(196, 0.28, 'square', 0.08, 147); }
export function crashSound() {
  tone(120, 0.9, 'sawtooth', 0.3, 34);
  tone(64, 1.1, 'square', 0.24, 28);
}
export function fanfare() {
  [523, 659, 784, 1046].forEach((f, i) =>
    setTimeout(() => tone(f, 0.5, 'triangle', 0.2), i * 130));
}
export function starChime(combo) {
  const base = 1568 + Math.min(combo, 8) * 110;
  tone(base, 0.22, 'triangle', 0.16);
  tone(base * 1.5, 0.34, 'sine', 0.12);
}
export function thermalWhoosh() {
  tone(360, 0.42, 'sine', 0.14, 920);
  tone(540, 0.38, 'triangle', 0.09, 1240);
}
export function nearMissWhoosh() { tone(880, 0.3, 'sine', 0.1, 220); }
