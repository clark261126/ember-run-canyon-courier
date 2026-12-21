// Canvas renderer: dusk sky, layered mesas, perspective canyon, rings, plane, HUD.
import { VIEW, PALETTE } from './config.js';
import { centreX, halfWidth, wallHeight, sceneryAt, runwaySpan } from './world.js';
import { heading, livePace } from './state.js';

const W = VIEW.width, H = VIEW.height, HORIZON = H * VIEW.horizon;

// Project a world point (x right, y up, z ahead of plane) to screen space.
function project(g, x, y, z) {
  const dz = Math.max(1, z - g.z);
  const s = VIEW.fov / dz;
  return { x: W / 2 + (x - g.x) * s, y: HORIZON - (y - g.y) * s, s, dz };
}

function sky(ctx, g) {
  const grad = ctx.createLinearGradient(0, 0, 0, HORIZON * 1.25);
  grad.addColorStop(0, PALETTE.skyZenith);
  grad.addColorStop(0.34, PALETTE.skyTop);
  grad.addColorStop(0.62, PALETTE.skyMid);
  grad.addColorStop(0.86, PALETTE.skyLow);
  grad.addColorStop(1, PALETTE.skyHorizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Low sun with halo, drifting slowly against the course.
  const sunX = W * 0.585 - centreX(g.z) * 1.4, sunY = HORIZON - 112;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255,217,138,0.95)');
  halo.addColorStop(0.25, 'rgba(255,160,80,0.45)');
  halo.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.sunCore;
  ctx.beginPath(); ctx.arc(sunX, sunY, 24, 0, Math.PI * 2); ctx.fill();
  // God rays fanning from the sun over the rim.
  ctx.save(); ctx.translate(sunX, sunY);
  for (let i = 0; i < 9; i++) {
    const a = -0.72 + i * 0.30 + Math.sin(g.time * 0.05 + i) * 0.02;
    ctx.fillStyle = `rgba(255,190,110,${0.036 + (i % 3) * 0.018})`;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 1050, Math.sin(a) * 1050);
    ctx.lineTo(Math.cos(a + 0.13) * 1050, Math.sin(a + 0.13) * 1050);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // Stars fading in up top, cloud bands catching the light.
  ctx.fillStyle = 'rgba(255,240,210,0.8)';
  for (let i = 0; i < 150; i++) {
    const sx = (i * 173.3) % W, sy = (i * 97.7) % (HORIZON * 0.72);
    const tw = 0.55 + 0.45 * Math.sin(g.time * 2 + i * 1.7);
    ctx.globalAlpha = (0.12 + ((i * 37) % 10) / 15) * tw * Math.max(0, 1 - sy / (HORIZON * 0.8));
    const sz = i % 9 === 0 ? 3 : 2;
    ctx.fillRect(sx, sy, sz, sz);
    if (i % 23 === 0) { ctx.fillRect(sx - 4, sy + 1, 11, 1); ctx.fillRect(sx + 1, sy - 4, 1, 11); }
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 6; i++) {
    const cy = 52 + i * 44, cx = ((i * 331 - g.z * (0.6 + i * 0.22)) % (W + 420) + W + 420) % (W + 420) - 210;
    // Puffy clustered cloud: violet shadow base, pink body, lit rim on top.
    for (const [dy, col, shrink] of [[9, 'rgba(74,36,84,0.50)', 1], [0, i % 2 ? 'rgba(255,150,110,0.42)' : 'rgba(150,70,110,0.48)', 0.92], [-8, 'rgba(255,205,160,0.38)', 0.78]]) {
      ctx.fillStyle = col;
      for (let k = 0; k < 6; k++) {
        const ox = (k - 2.5) * (52 - i * 4) * shrink + Math.sin(i * 7 + k * 2.3) * 14;
        const rw = (58 - Math.abs(k - 2.5) * 9 - i * 3) * shrink;
        ctx.beginPath();
        ctx.ellipse(cx + ox, cy + dy - Math.abs(k - 2.5) * -3, rw, 15 + i * 1.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.strokeStyle = 'rgba(255,220,170,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, cy - 6, 128 - i * 10, 15 + i * 1.6, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  }
  // Lens flare: ghost discs marching from the sun toward frame centre.
  const fx = W / 2 - sunX, fy = H / 2 - sunY;
  for (const [t, r, a] of [[0.35, 46, 0.10], [0.62, 26, 0.14], [0.9, 64, 0.07], [1.25, 18, 0.16]]) {
    const gx = sunX + fx * t, gy = sunY + fy * t;
    const gg = ctx.createRadialGradient(gx, gy, 2, gx, gy, r);
    gg.addColorStop(0, `rgba(255,190,120,${a})`);
    gg.addColorStop(0.8, `rgba(255,140,160,${a * 0.5})`);
    gg.addColorStop(1, 'rgba(255,140,160,0)');
    ctx.fillStyle = gg;
    ctx.beginPath(); ctx.arc(gx, gy, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,210,150,0.20)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(sunX - 260, sunY); ctx.lineTo(sunX + 260, sunY); ctx.stroke();
  // Bird flocks crossing the dusk, wings beating.
  ctx.strokeStyle = 'rgba(24,12,36,0.92)'; ctx.lineCap = 'round';
  for (let flock = 0; flock < 3; flock++) {
    const bx = 330 + flock * 315 + Math.sin(g.time * 0.16 + flock * 2.1) * 46 - (g.z * 0.015 % 90);
    const by = 82 + flock * 56 + Math.sin(g.time * 0.7 + flock * 2) * 9;
    const sc = 1.25 - flock * 0.22;
    ctx.lineWidth = 3.2 * sc;
    for (let i = 0; i < 9; i++) {
      const ox = (i % 5) * 34 * sc - Math.floor(i / 5) * 18 * sc, oy = Math.abs(i - 4) * 8 * sc;
      const flap = Math.sin(g.time * 9 + i * 1.3 + flock) * 8 * sc;
      ctx.beginPath();
      ctx.moveTo(bx + ox - 16 * sc, by + oy - flap);
      ctx.quadraticCurveTo(bx + ox - 5 * sc, by + oy + 4 * sc, bx + ox, by + oy);
      ctx.quadraticCurveTo(bx + ox + 5 * sc, by + oy + 4 * sc, bx + ox + 16 * sc, by + oy - flap);
      ctx.stroke();
    }
  }
}

// Flat-topped mesa silhouettes in three parallax layers.
function mesas(ctx, g) {
  // Jagged far mountain range behind the flat-topped mesas.
  ctx.fillStyle = PALETTE.mtnFar;
  ctx.beginPath(); ctx.moveTo(-40, HORIZON + 2);
  const moff = (g.z * 0.16) % 180;
  for (let x = -40; x <= W + 180; x += 60) {
    const i = Math.round((x + moff) / 60);
    const peak = HORIZON - 78 - ((i * 53) % 10) * 11;
    ctx.lineTo(x - moff + 30, peak);
    ctx.lineTo(x - moff + 60, HORIZON - 26 - ((i * 31) % 7) * 6);
  }
  ctx.lineTo(W + 40, HORIZON + 2); ctx.closePath(); ctx.fill();
  // Sunlit rim along the far range crest.
  ctx.strokeStyle = 'rgba(255,180,120,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = -40; x <= W + 180; x += 60) {
    const i = Math.round((x + moff) / 60);
    const peak = HORIZON - 78 - ((i * 53) % 10) * 11;
    if (x === -40) ctx.moveTo(x - moff + 30, peak); else ctx.lineTo(x - moff + 30, peak);
    ctx.lineTo(x - moff + 60, HORIZON - 26 - ((i * 31) % 7) * 6);
  }
  ctx.stroke();
  const layers = [
    { color: '#6b2a58', rim: 'rgba(255,170,120,0.65)', base: HORIZON - 6, h: 118, par: 0.22, seed: 7 },
    { color: PALETTE.mtnMid, rim: 'rgba(255,160,110,0.55)', base: HORIZON + 4, h: 92, par: 0.35, seed: 11 },
    { color: PALETTE.mesaMid, rim: 'rgba(255,180,120,0.6)', base: HORIZON + 16, h: 66, par: 0.7, seed: 29 },
    { color: PALETTE.mesaNear, rim: 'rgba(255,200,140,0.7)', base: HORIZON + 34, h: 44, par: 1.25, seed: 47 },
  ];
  for (const L of layers) {
    const off = (g.z * L.par) % 360;
    const tops = [];
    ctx.fillStyle = L.color;
    ctx.beginPath();
    ctx.moveTo(-40, L.base);
    for (let x = -40; x <= W + 360; x += 90) {
      const i = Math.round((x + off) / 90);
      const top = L.base - L.h * (0.45 + ((i * L.seed) % 10) / 14);
      tops.push([x - off + 26, top, x - off + 74]);
      ctx.lineTo(x - off + 26, top);
      ctx.lineTo(x - off + 74, top);
      ctx.lineTo(x - off + 90, L.base);
    }
    ctx.lineTo(W + 40, L.base);
    ctx.closePath(); ctx.fill();
    // Lit plateau edge + cliff-face shading stripes for depth.
    ctx.strokeStyle = L.rim; ctx.lineWidth = 2.5;
    for (const [x0, top, x1] of tops) {
      ctx.beginPath(); ctx.moveTo(x0, top); ctx.lineTo(x1, top); ctx.stroke();
      ctx.strokeStyle = 'rgba(30,10,30,0.16)'; ctx.lineWidth = 3;
      for (let sLine = 1; sLine <= 2; sLine++) {
        const sx = x0 + (x1 - x0) * sLine / 3;
        ctx.beginPath(); ctx.moveTo(sx, top + 3); ctx.lineTo(sx - 7, L.base); ctx.stroke();
      }
      ctx.strokeStyle = L.rim; ctx.lineWidth = 2.5;
    }
  }
}

// Canyon floor strips, walls and the river ribbon, far to near.
function canyon(ctx, g) {
  const step = 46, far = 1500;
  for (let d = far; d > 0; d -= step) {
    const z1 = g.z + d, z0 = g.z + d - step;
    const c1 = centreX(z1), c0 = centreX(z0);
    const w1 = halfWidth(z1, g.level), w0 = halfWidth(z0, g.level);
    const h1L = wallHeight(z1, -1), h0L = wallHeight(z0, -1), h1 = wallHeight(z1, 1), h0 = wallHeight(z0, 1);
    const band = Math.floor(z0 / step) % 2 === 0;
    const fog = Math.min(0.82, d / far);
    const mix = (hex) => shade(hex, fog);
    // Floor
    poly(ctx, [project(g, c0 - w0 - 26, 0, z0), project(g, c0 + w0 + 26, 0, z0),
               project(g, c1 + w1 + 26, 0, z1), project(g, c1 - w1 - 26, 0, z1)],
         mix(band ? PALETTE.floor : PALETTE.floorDark));
    // Walls rising either side
    poly(ctx, [project(g, c0 - w0 - 26, 0, z0), project(g, c0 - w0, h0L, z0),
               project(g, c1 - w1, h1L, z1), project(g, c1 - w1 - 26, 0, z1)],
         mix(band ? PALETTE.wallShade : PALETTE.wallShadeDark));
    poly(ctx, [project(g, c0 + w0 + 26, 0, z0), project(g, c1 + w1 + 26, 0, z1),
               project(g, c1 + w1, h1, z1), project(g, c0 + w0, h0, z0)],
         mix(band ? PALETTE.wallSun : PALETTE.wallSunDark));
    // Rock strata: two shadow bands + a sunlit rim on each wall.
    for (const [f0, f1, col] of [[0.16, 0.24, 'rgba(255,170,110,0.16)'], [0.38, 0.5, 'rgba(70,26,34,0.38)'], [0.56, 0.62, 'rgba(255,190,130,0.22)'], [0.68, 0.78, 'rgba(255,170,110,0.20)'], [0.86, 0.92, 'rgba(70,26,34,0.30)']]) {
      poly(ctx, [project(g, c0 - w0 - 26 + 26 * f0, h0L * f0, z0), project(g, c0 - w0 - 26 + 26 * f1, h0L * f1, z0),
                 project(g, c1 - w1 - 26 + 26 * f1, h1L * f1, z1), project(g, c1 - w1 - 26 + 26 * f0, h1L * f0, z1)], col);
      poly(ctx, [project(g, c0 + w0 + 26 - 26 * f0, h0 * f0, z0), project(g, c1 + w1 + 26 - 26 * f0, h1 * f0, z1),
                 project(g, c1 + w1 + 26 - 26 * f1, h1 * f1, z1), project(g, c0 + w0 + 26 - 26 * f1, h0 * f1, z0)], col);
    }
    ctx.strokeStyle = `rgba(255,196,130,${0.5 * (1 - fog)})`; ctx.lineWidth = Math.max(1, 3 * (1 - fog));
    for (const side of [-1, 1]) {
      const a = project(g, c0 + side * w0, side < 0 ? h0L : h0, z0), b = project(g, c1 + side * w1, side < 0 ? h1L : h1, z1);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // Ember Outpost runway beyond the final ring, beacons blinking.
    const span = runwaySpan(g.rings);
    if (z1 > span.startZ && z0 < span.endZ) {
      const rc0 = centreX(z0), rc1 = centreX(z1);
      poly(ctx, [project(g, rc0 - 9, 0.3, z0), project(g, rc0 + 9, 0.3, z0),
                 project(g, rc1 + 9, 0.3, z1), project(g, rc1 - 9, 0.3, z1)], mix(PALETTE.runwayEdge));
      poly(ctx, [project(g, rc0 - 7, 0.34, z0), project(g, rc0 + 7, 0.34, z0),
                 project(g, rc1 + 7, 0.34, z1), project(g, rc1 - 7, 0.34, z1)], mix(PALETTE.runway));
      if (Math.floor(z0 / 46) % 2 === 0) {
        poly(ctx, [project(g, rc0 - 0.7, 0.38, z0), project(g, rc0 + 0.7, 0.38, z0),
                   project(g, rc1 + 0.7, 0.38, z1), project(g, rc1 - 0.7, 0.38, z1)], mix(PALETTE.runwayMark));
      }
      for (const side of [-1, 1]) {
        const bp = project(g, rc0 + side * 9.6, 1.2, z0);
        const on = Math.sin(g.time * 4 + z0 * 0.05 + side) > 0;
        ctx.fillStyle = on ? PALETTE.beaconGreen : PALETTE.beaconAmber;
        ctx.beginPath(); ctx.arc(bp.x, bp.y, Math.min(6, Math.max(1.5, bp.s * 0.9)), 0, Math.PI * 2); ctx.fill();
      }
    }
    // River ribbon winding along the floor
    const r1 = c1 + Math.sin(z1 * 0.004) * w1 * 0.45;
    const r0 = c0 + Math.sin(z0 * 0.004) * w0 * 0.45;
    poly(ctx, [project(g, r0 - 3.6, 0.12, z0), project(g, r0 + 3.6, 0.12, z0),
               project(g, r1 + 3.6, 0.12, z1), project(g, r1 - 3.6, 0.12, z1)],
         mix(PALETTE.riverBank));
    poly(ctx, [project(g, r0 - 2.6, 0.16, z0), project(g, r0 + 2.6, 0.16, z0),
               project(g, r1 + 2.6, 0.16, z1), project(g, r1 - 2.6, 0.16, z1)],
         mix(band ? PALETTE.riverDeep : PALETTE.river));
    poly(ctx, [project(g, r0 - 1.2, 0.2, z0), project(g, r0 + 1.2, 0.2, z0),
               project(g, r1 + 1.2, 0.2, z1), project(g, r1 - 1.2, 0.2, z1)],
         mix(band ? PALETTE.river : PALETTE.riverLight));
    // Sun glitter on the water: bright dashes that shimmer as you pass.
    const glint = Math.sin(z0 * 0.11 + g.time * 3.2) > 0.25;
    if (glint && d < 900) {
      const ga = project(g, r0 - 1.1, 0.22, z0), gb = project(g, r1 + 1.1, 0.22, z1);
      ctx.strokeStyle = `rgba(255,225,170,${0.55 * (1 - d / 900)})`;
      ctx.lineWidth = Math.max(1, 90 / d);
      ctx.beginPath(); ctx.moveTo(ga.x, ga.y); ctx.lineTo(gb.x, gb.y); ctx.stroke();
    }
    // Sun-reflection path + foam edges + sparkle dashes on the river.
    if (d < 1100) {
      const refl = project(g, r0 + 0.7, 0.24, z0), refl1 = project(g, r1 + 0.7, 0.24, z1);
      ctx.strokeStyle = `rgba(255,190,110,${0.5 * (1 - d / 1100)})`;
      ctx.lineWidth = Math.max(1, 130 / d);
      ctx.beginPath(); ctx.moveTo(refl.x, refl.y); ctx.lineTo(refl1.x, refl1.y); ctx.stroke();
      for (const side of [-1, 1]) {
        const fa = project(g, r0 + side * 2.55, 0.2, z0), fb = project(g, r1 + side * 2.55, 0.2, z1);
        ctx.strokeStyle = `rgba(240,255,250,${0.4 * (1 - d / 1100)})`;
        ctx.lineWidth = Math.max(1, 46 / d);
        ctx.beginPath(); ctx.moveTo(fa.x, fa.y); ctx.lineTo(fb.x, fb.y); ctx.stroke();
      }
      const seg = Math.floor(z0 / step);
      for (let k = 0; k < 3; k++) {
        const hsh = Math.sin(seg * 127.1 + k * 311.7) * 43758.5453;
        const fr = hsh - Math.floor(hsh);
        if (fr < 0.45) continue;
        const sp = project(g, r0 + (fr - 0.5) * 4.4, 0.26, z0 + fr * step);
        if (d < 170) continue;
        const sr = Math.min(7, Math.max(1, 260 / d) * (0.6 + fr));
        ctx.fillStyle = `rgba(255,246,214,${0.85 * (1 - d / 1100)})`;
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y - sr * 2.2); ctx.lineTo(sp.x + sr, sp.y);
        ctx.lineTo(sp.x, sp.y + sr * 2.2); ctx.lineTo(sp.x - sr, sp.y);
        ctx.closePath(); ctx.fill();
      }
    }
    // Floor detail: scattered rocks and scrub tufts either side of the river.
    if (d > 150 && d < 950) {
      const seg = Math.floor(z0 / step);
      for (let k = 0; k < 4; k++) {
        const hsh = Math.sin(seg * 269.5 + k * 183.3) * 28001.8384;
        const fr = hsh - Math.floor(hsh);
        const side = k % 2 === 0 ? -1 : 1;
        const fx = c0 + side * (7 + fr * (w0 - 4));
        const fp = project(g, fx, 0.3, z0 + fr * step);
        const fs = Math.min(13, Math.max(1.2, fp.s * (1.1 + fr * 1.6)));
        if (k % 3 === 2) {
          ctx.strokeStyle = `rgba(64,84,44,${0.85 * (1 - d / 950)})`;
          ctx.lineWidth = Math.max(1, fs * 0.32); ctx.lineCap = 'round';
          for (const lean of [-0.7, 0, 0.7]) {
            ctx.beginPath(); ctx.moveTo(fp.x, fp.y);
            ctx.lineTo(fp.x + lean * fs * 1.5, fp.y - fs * 2.4); ctx.stroke();
          }
        } else {
          ctx.fillStyle = shade(k % 2 ? '#8a4030' : '#a5502f', fog * 0.7);
          ctx.beginPath();
          ctx.moveTo(fp.x - fs * 1.6, fp.y); ctx.lineTo(fp.x - fs * 0.5, fp.y - fs * 1.5);
          ctx.lineTo(fp.x + fs * 0.9, fp.y - fs * 1.1); ctx.lineTo(fp.x + fs * 1.7, fp.y);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = `rgba(255,190,130,${0.5 * (1 - d / 950)})`;
          ctx.beginPath();
          ctx.moveTo(fp.x - fs * 0.5, fp.y - fs * 1.5); ctx.lineTo(fp.x + fs * 0.9, fp.y - fs * 1.1);
          ctx.lineTo(fp.x + fs * 0.2, fp.y - fs * 0.55); ctx.closePath(); ctx.fill();
        }
      }
    }
  }
}

function poly(ctx, pts, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fill();
}

// Blend a hex colour toward dusk haze by fog amount.
function shade(hex, fog) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
  const hr = 138, hg = 62, hb = 84;
  return `rgb(${Math.round(r + (hr - r) * fog)},${Math.round(gg + (hg - gg) * fog)},${Math.round(b + (hb - b) * fog)})`;
}

function rings(ctx, g) {
  const sorted = [...g.rings].sort((a, b) => b.z - a.z);
  for (const ring of sorted) {
    const dz = ring.z - g.z;
    if (dz < 42 || dz > 1500) continue;
    const p = project(g, ring.x, ring.y, ring.z);
    const r = ring.r * p.s;
    if (r < 2) continue;
    const color = ring.state === 'hit' ? PALETTE.ringHit
      : ring.state === 'missed' ? PALETTE.ringMiss : PALETTE.ring;
    ctx.save();
    ctx.globalAlpha = Math.max(0.25, Math.min(1, 1.25 - dz / 1300));
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, r * 0.09);
    ctx.shadowColor = color; ctx.shadowBlur = Math.min(26, r * 0.35);
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = Math.max(1, r * 0.03);
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.92, 0, Math.PI * 2); ctx.stroke();
    // Rotating tick marks so open rings read as live gates.
    if (ring.state === 'open' && r > 14) {
      ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, r * 0.045); ctx.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2 + g.time * 0.9;
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * r * 1.07, p.y + Math.sin(a) * r * 1.07);
        ctx.lineTo(p.x + Math.cos(a) * r * 1.18, p.y + Math.sin(a) * r * 1.18);
        ctx.stroke();
      }
    }
    // Chevron markers so the next ring reads at a glance.
    const next = g.rings.find((q) => q.state === 'open');
    if (ring === next) {
      ctx.fillStyle = color;
      for (const a of [-Math.PI / 2, Math.PI / 2]) {
        const mx = p.x + Math.cos(a) * (r + 14), my = p.y + Math.sin(a) * (r + 14);
        ctx.beginPath();
        ctx.moveTo(mx, my + (a < 0 ? 12 : -12));
        ctx.lineTo(mx - 10, my); ctx.lineTo(mx + 10, my);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  }
}


// Volumetric-feel cloud billboards + striped hot-air balloons drifting
// over the canyon rim. Drawn far-to-near between mesas and canyon.
function scenery(ctx, g) {
  const items = sceneryAt(g.z).filter((it) => it.z - g.z > 60 && it.z - g.z < 2400)
    .sort((a, b) => b.z - a.z);
  for (const it of items) {
    const p = project(g, it.x, it.y, it.z);
    const fogA = Math.max(0.15, Math.min(0.9, 1.35 - p.dz / 1700));
    if (it.kind === 'cloud') {
      const w = it.size * p.s * 2.3, h = w * 0.42;
      if (w < 8) continue;
      // Layered translucent puffs: dark violet base, lit pink top.
      for (let layer = 0; layer < 3; layer++) {
        const ly = p.y + h * (0.32 - layer * 0.30);
        const cols = ['rgba(74,36,84,', 'rgba(178,84,110,', 'rgba(255,176,138,'];
        ctx.fillStyle = cols[layer] + (fogA * (0.34 + layer * 0.13)) + ')';
        for (let k = 0; k < 5; k++) {
          const ox = (k - 2) * w * 0.21 + Math.sin(it.seed + k * 2.1) * w * 0.05;
          const rw = w * (0.30 - Math.abs(k - 2) * 0.045) * (1 - layer * 0.13);
          ctx.beginPath();
          ctx.ellipse(p.x + ox, ly - Math.abs(k - 2) * -h * 0.05, rw, h * (0.52 - layer * 0.08), 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (it.kind === 'spire') {
      const wdt = it.size * p.s, hgt = it.size * 2.6 * p.s;
      if (wdt < 4) continue;
      ctx.save(); ctx.globalAlpha = fogA;
      ctx.fillStyle = it.side > 0 ? PALETTE.wallSunDark : PALETTE.wallShade;
      ctx.beginPath();
      ctx.moveTo(p.x - wdt, p.y + hgt * 0.4); ctx.lineTo(p.x - wdt * 0.35, p.y - hgt * 0.55);
      ctx.lineTo(p.x, p.y - hgt); ctx.lineTo(p.x + wdt * 0.4, p.y - hgt * 0.5);
      ctx.lineTo(p.x + wdt, p.y + hgt * 0.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = it.side > 0 ? PALETTE.wallSunRim : PALETTE.wallShadeRim;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - hgt); ctx.lineTo(p.x + wdt * 0.4, p.y - hgt * 0.5);
      ctx.lineTo(p.x + wdt * 0.15, p.y + hgt * 0.4); ctx.lineTo(p.x - wdt * 0.1, p.y - hgt * 0.3);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    } else {
      const r = it.size * p.s;
      if (r < 3) continue;
      const bobY = Math.sin(g.time * 0.5 + it.seed) * r * 0.12;
      ctx.save(); ctx.globalAlpha = fogA; ctx.translate(p.x, p.y + bobY);
      // Striped envelope
      const stripes = ['#e63b2e', '#ffd23e', '#2e9db8', '#f4ead8'];
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = stripes[(i + Math.floor(it.seed)) % 4];
        ctx.beginPath();
        ctx.ellipse(0, 0, r * (1 - i * 0.22), r * 1.12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Envelope gore seams + equator band + burner flame.
      ctx.strokeStyle = 'rgba(60,24,30,0.4)'; ctx.lineWidth = Math.max(1, r * 0.045);
      for (const gx of [-0.62, -0.3, 0, 0.3, 0.62]) {
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.max(1, r * Math.sqrt(1 - gx * gx)), r * 1.12, 0, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,243,214,0.85)';
      ctx.fillRect(-r * 0.88, -r * 0.07, r * 1.76, r * 0.14);
      ctx.fillStyle = 'rgba(255,220,180,0.35)';
      ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.4, r * 0.3, r * 0.5, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffae4a';
      ctx.beginPath(); ctx.arc(0, r * 1.38, Math.max(1.4, r * 0.13), 0, Math.PI * 2); ctx.fill();
      // Ropes + basket
      ctx.strokeStyle = 'rgba(40,24,30,0.8)'; ctx.lineWidth = Math.max(1, r * 0.05);
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, r * 0.85); ctx.lineTo(-r * 0.22, r * 1.55);
      ctx.moveTo(r * 0.45, r * 0.85); ctx.lineTo(r * 0.22, r * 1.55);
      ctx.stroke();
      ctx.fillStyle = '#7a4a28';
      ctx.fillRect(-r * 0.26, r * 1.55, r * 0.52, r * 0.42);
      ctx.restore();
    }
  }
}

// Golden pickup stars, spinning with a halo; magnetised ones streak.
function stars(ctx, g) {
  const sorted = [...(g.stars || [])].sort((a, b) => b.z - a.z);
  for (const star of sorted) {
    if (star.state !== 'open') continue;
    const dz = star.z - g.z;
    if (dz < 18 || dz > 1300) continue;
    const p = project(g, star.x, star.y, star.z);
    const r = Math.max(3, 3.4 * p.s);
    const pulse = 1 + Math.sin(g.time * 5 + star.spin) * 0.16;
    ctx.save();
    ctx.globalAlpha = Math.max(0.3, Math.min(1, 1.3 - dz / 1100));
    const halo = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, r * 2.6);
    halo.addColorStop(0, 'rgba(255,220,110,0.55)');
    halo.addColorStop(1, 'rgba(255,220,110,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.translate(p.x, p.y);
    ctx.rotate(g.time * 1.8 + star.spin);
    ctx.fillStyle = '#ffd23e';
    ctx.shadowColor = '#ffbe3e'; ctx.shadowBlur = Math.min(18, r);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = (i % 2 === 0 ? r : r * 0.45) * pulse;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

// Thermal updraft columns: spiralling amber motes rising off the canyon floor.
function thermals(ctx, g) {
  for (const th of g.thermals || []) {
    const dz = th.z - g.z;
    if (dz < 30 || dz > 1400) continue;
    const base = project(g, th.x, 0, th.z);
    const top = project(g, th.x, 34, th.z);
    const rw = Math.max(6, th.r * base.s);
    ctx.save();
    ctx.globalAlpha = Math.max(0.2, Math.min(0.95, 1.3 - dz / 1200)) * (th.used ? 0.35 : 1);
    const grad = ctx.createLinearGradient(0, base.y, 0, top.y);
    grad.addColorStop(0, 'rgba(255,174,74,0.30)');
    grad.addColorStop(1, 'rgba(255,174,74,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(base.x - rw, base.y); ctx.lineTo(top.x - rw * 0.45, top.y);
    ctx.lineTo(top.x + rw * 0.45, top.y); ctx.lineTo(base.x + rw, base.y);
    ctx.closePath(); ctx.fill();
    for (let i = 0; i < 26; i++) {
      const t = ((i / 26) + g.time * 0.22 + th.phase) % 1;
      const a = th.phase + t * 9 + i;
      const px = base.x + (top.x - base.x) * t + Math.cos(a) * rw * (1 - t * 0.5);
      const py = base.y + (top.y - base.y) * t;
      ctx.fillStyle = `rgba(255,${190 - Math.round(t * 60)},110,${0.85 * (1 - t)})`;
      ctx.beginPath(); ctx.arc(px, py, Math.max(1.2, rw * 0.07 * (1 - t * 0.6)), 0, Math.PI * 2); ctx.fill();
    }
    if (!th.used && dz < 650 && th === (g.thermals || []).filter((q) => !q.used && q.z > g.z).sort((a, b) => a.z - b.z)[0]) {
      ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(16,12,28,0.6)';
      const label = `THERMAL ${Math.round(dz)}m`;
      const tw = ctx.measureText(label).width;
      ctx.beginPath(); ctx.roundRect(top.x - tw / 2 - 8, top.y - 30, tw + 16, 20, 6); ctx.fill();
      ctx.fillStyle = PALETTE.thermal;
      ctx.fillText(label, top.x, top.y - 19);
      ctx.textAlign = 'left';
    }
    ctx.restore();
  }
}

// Celebratory spark bursts (ring/star/thermal/near-miss feedback).
function sparks(ctx, g) {
  for (const sp of g.sparks || []) {
    const a = Math.max(0, sp.life / sp.maxLife);
    ctx.save(); ctx.globalAlpha = a;
    ctx.strokeStyle = sp.color; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sp.x * W, sp.y * H);
    ctx.lineTo(sp.x * W - sp.vx * 0.05, sp.y * H - sp.vy * 0.05);
    ctx.stroke(); ctx.restore();
  }
}

// The rival courier: a teal plane ahead (or astern) on the same course.
function rival(ctx, g) {
  const rv = g.rival;
  if (!rv) return;
  const dz = rv.z - g.z;
  if (dz < 25 || dz > 1500) return;
  const p = project(g, rv.x, rv.y, rv.z);
  const s = Math.max(0.12, p.s * 0.62);
  ctx.save();
  ctx.translate(p.x, p.y + Math.sin(g.time * 2.4) * 2 * s);
  ctx.rotate(Math.sin(rv.z * 0.004) * 0.35);
  ctx.scale(s, s);
  ctx.fillStyle = '#1f7a8c';
  ctx.beginPath();
  ctx.moveTo(-92, 12); ctx.lineTo(-14, -5); ctx.lineTo(14, -5); ctx.lineTo(92, 12);
  ctx.lineTo(80, 23); ctx.lineTo(12, 10); ctx.lineTo(-12, 10); ctx.lineTo(-80, 23);
  ctx.closePath(); ctx.fill();
  const body = ctx.createLinearGradient(0, -36, 0, 36);
  body.addColorStop(0, '#bfeef2'); body.addColorStop(1, '#5d97a3');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, 0, 16, 42, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(-3, 28); ctx.lineTo(0, 6); ctx.lineTo(5, 28); ctx.lineTo(40, 40);
  ctx.lineTo(35, 48); ctx.lineTo(0, 39); ctx.lineTo(-35, 48); ctx.lineTo(-40, 40);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.planeDark;
  ctx.beginPath(); ctx.ellipse(0, -18, 10, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(240,240,255,0.25)';
  ctx.beginPath(); ctx.ellipse(0, -42, 36, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (dz < 700) {
    ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(16,12,28,0.6)';
    const label = `RIVAL ${Math.round(dz)}m`;
    const tw = ctx.measureText(label).width;
    ctx.beginPath(); ctx.roundRect(p.x - tw / 2 - 8, p.y - 52 * s - 26, tw + 16, 20, 6); ctx.fill();
    ctx.fillStyle = '#8ef2ff';
    ctx.fillText(label, p.x, p.y - 52 * s - 15);
    ctx.textAlign = 'left';
  }
}

// Wind particles streaming past, denser and longer with speed.
function particles(ctx, g) {
  const n = Math.round(Math.max(0, (g.speed - 55)) * 0.55);
  if (n <= 0) return;
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const seed = i * 137.5;
    const cycle = ((seed + g.time * (0.55 + g.speed / 160)) % 1 + 1) % 1;
    const a = seed * 2.39996; // golden-angle spread
    const r0 = 60 + cycle * 620;
    const x = W / 2 + Math.cos(a) * r0 * 1.15;
    const y = H * 0.52 + Math.sin(a) * r0 * 0.66;
    const len = 8 + cycle * cycle * (g.speed * 0.55);
    ctx.strokeStyle = `rgba(255,232,205,${0.05 + cycle * 0.30})`;
    ctx.lineWidth = 1 + cycle * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len * 0.66);
    ctx.stroke();
  }
}

// Chase-view courier plane, banking with the stick.
function plane(ctx, g) {
  const bob = Math.sin(g.time * 2.1) * 4;
  const cx = W / 2 + g.bank * 60, cy = H * 0.74 + bob - g.pitch * 26;
  const shakeX = g.shake ? (Math.random() - 0.5) * 14 * g.shake : 0;
  const shakeY = g.shake ? (Math.random() - 0.5) * 10 * g.shake : 0;
  // Soft contact shadow cast on the canyon floor below.
  const shadowP = project(g, g.x + 3, 0.2, g.z + 26);
  ctx.fillStyle = 'rgba(40,14,24,0.34)';
  ctx.beginPath();
  ctx.ellipse(shadowP.x, shadowP.y, 150, 22, g.bank * 0.4, 0, Math.PI * 2);
  ctx.fill();
  // Turbo afterburner flames + drafting slipstream ribbons.
  if (g.boosting) {
    for (const fx of [-16, 16]) {
      const fl = 90 + Math.sin(g.time * 31 + fx) * 26;
      const fg = ctx.createLinearGradient(cx + fx, cy + 58, cx + fx - g.bank * 60, cy + 58 + fl);
      fg.addColorStop(0, 'rgba(255,246,214,0.95)');
      fg.addColorStop(0.35, 'rgba(255,174,74,0.85)');
      fg.addColorStop(1, 'rgba(255,90,60,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(cx + fx - 11, cy + 56); ctx.lineTo(cx + fx + 11, cy + 56);
      ctx.lineTo(cx + fx - g.bank * 60, cy + 58 + fl);
      ctx.closePath(); ctx.fill();
    }
  }
  if (g.drafting) {
    ctx.strokeStyle = 'rgba(142,242,255,0.55)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const sx of [-150, 150]) {
      ctx.beginPath();
      ctx.moveTo(cx + sx, cy - 190);
      ctx.quadraticCurveTo(cx + sx * 0.72, cy - 60, cx + sx * 0.82, cy + 90);
      ctx.stroke();
    }
  }
  // Exhaust trail streaming from the tail, longer at full throttle.
  for (let i = 0; i < 16; i++) {
    const t = i / 16;
    const ex = cx + Math.sin(g.time * 7 + i * 1.9) * 7 * t - g.bank * 90 * t;
    const ey = cy + 62 + t * (90 + g.throttle * 130);
    const er = 5 + t * 26;
    const eg = ctx.createRadialGradient(ex, ey, 1, ex, ey, er);
    eg.addColorStop(0, `rgba(255,${190 - i * 5},140,${0.20 * (1 - t)})`);
    eg.addColorStop(1, 'rgba(200,150,160,0)');
    ctx.fillStyle = eg;
    ctx.beginPath(); ctx.arc(ex, ey, er, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save();
  ctx.translate(cx + shakeX, cy + shakeY);
  ctx.rotate(g.bank * 0.55);
  const s = 1.55;
  ctx.scale(s, s);
  // Wings
  ctx.fillStyle = PALETTE.planeAccent;
  ctx.beginPath();
  ctx.moveTo(-128, 16); ctx.lineTo(-18, -6); ctx.lineTo(18, -6); ctx.lineTo(128, 16);
  ctx.lineTo(112, 30); ctx.lineTo(16, 12); ctx.lineTo(-16, 12); ctx.lineTo(-112, 30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(-128, 14, 256, 4);
  // Gold wing stripes + roundels
  ctx.fillStyle = PALETTE.planeStripe;
  ctx.fillRect(-104, 8, 34, 5); ctx.fillRect(70, 8, 34, 5);
  for (const sx of [-88, 88]) {
    ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.arc(sx, 17, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.planeAccent; ctx.beginPath(); ctx.arc(sx, 17, 4.5, 0, Math.PI * 2); ctx.fill();
  }
  // Fuselage
  const body = ctx.createLinearGradient(0, -46, 0, 44);
  body.addColorStop(0, '#fff6e2'); body.addColorStop(0.6, PALETTE.planeBody);
  body.addColorStop(1, '#c9b896');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 21, 52, 0, 0, Math.PI * 2); ctx.fill();
  // Tail fin + stabilisers
  ctx.fillStyle = PALETTE.planeAccent;
  ctx.beginPath();
  ctx.moveTo(-4, 34); ctx.lineTo(0, 6); ctx.lineTo(6, 34); ctx.lineTo(52, 48);
  ctx.lineTo(46, 58); ctx.lineTo(0, 48); ctx.lineTo(-46, 58); ctx.lineTo(-52, 48);
  ctx.closePath(); ctx.fill();
  // Canopy with lit instruments
  ctx.fillStyle = PALETTE.planeDark;
  ctx.beginPath(); ctx.ellipse(0, -22, 13, 22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8ef2ff';
  ctx.beginPath(); ctx.ellipse(-3, -30, 6, 11, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.ring;
  ctx.fillRect(-7, -12, 3, 3); ctx.fillRect(1, -12, 3, 3); ctx.fillRect(-3, -6, 3, 3);
  // Propeller blur + spinner
  ctx.fillStyle = 'rgba(240,240,255,0.16)';
  ctx.beginPath(); ctx.ellipse(0, -52, 52, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,220,0.35)'; ctx.lineWidth = 2;
  for (const rr of [30, 44]) {
    ctx.beginPath(); ctx.ellipse(0, -52, rr, rr * 0.16, 0, g.time * 9 % 6.28, g.time * 9 % 6.28 + 4.2); ctx.stroke();
  }
  ctx.fillStyle = PALETTE.planeAccent;
  ctx.beginPath(); ctx.arc(0, -52, 6, 0, Math.PI * 2); ctx.fill();
  // Wing panel lines + shaded underside.
  ctx.strokeStyle = 'rgba(90,18,18,0.45)'; ctx.lineWidth = 1.6;
  for (const wx of [-96, -62, 62, 96]) {
    ctx.beginPath(); ctx.moveTo(wx, 2); ctx.lineTo(wx + (wx < 0 ? -6 : 6), 24); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(70,10,20,0.28)';
  ctx.beginPath();
  ctx.moveTo(-112, 30); ctx.lineTo(112, 30); ctx.lineTo(16, 12); ctx.lineTo(-16, 12);
  ctx.closePath(); ctx.fill();
  // Wingtip lights with glow halos.
  for (const [lx, col] of [[-124, '255,77,77'], [124, '77,255,136']]) {
    const lg = ctx.createRadialGradient(lx, 20, 1, lx, 20, 11);
    lg.addColorStop(0, `rgba(${col},0.8)`); lg.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(lx, 20, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgb(${col})`; ctx.beginPath(); ctx.arc(lx, 20, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Speed streaks when boosting
  if (g.speed > 105) {
    ctx.strokeStyle = 'rgba(255,230,200,0.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + g.time * 0.7;
      const r0 = 330 + (i % 4) * 60;
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r0, H / 2 + Math.sin(a) * r0 * 0.62);
      ctx.lineTo(W / 2 + Math.cos(a) * (r0 + 90), H / 2 + Math.sin(a) * (r0 + 90) * 0.62);
      ctx.stroke();
    }
  }
}

function panel(ctx, x, y, w, h) {
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, 'rgba(26,18,44,0.88)');
  grad.addColorStop(1, 'rgba(10,7,22,0.86)');
  ctx.fillStyle = grad;
  ctx.strokeStyle = 'rgba(255,210,62,0.65)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,233,196,0.20)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w - 8, h - 8, 7); ctx.stroke();
  ctx.fillStyle = 'rgba(255,210,62,0.85)';
  for (const [cx2, cy2] of [[x + 10, y + 2], [x + w - 10, y + 2]]) {
    ctx.beginPath();
    ctx.moveTo(cx2, cy2 - 3); ctx.lineTo(cx2 + 4, cy2 + 2); ctx.lineTo(cx2, cy2 + 7); ctx.lineTo(cx2 - 4, cy2 + 2);
    ctx.closePath(); ctx.fill();
  }
}

function hud(ctx, g) {
  ctx.textBaseline = 'middle';
  // Left instrument stack: altitude, speed, heading.
  panel(ctx, 22, 22, 218, 164);
  ctx.fillStyle = PALETTE.hudAccent; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('INSTRUMENTS', 38, 44);
  ctx.font = 'bold 25px ui-monospace, monospace'; ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(`ALT ${String(Math.round(g.y * 38)).padStart(4, '0')} ft`, 38, 76);
  ctx.fillText(`SPD ${String(Math.round(g.speed * 2.1)).padStart(3, '0')} kt`, 38, 106);
  ctx.fillText(`HDG ${String(Math.round(heading(g))).padStart(3, '0')}°`, 38, 130);
  const wind = g.wind || { knots: 0, dir: 1, gusting: false };
  ctx.font = 'bold 17px ui-monospace, monospace';
  ctx.fillStyle = wind.gusting ? '#ff9a5a' : PALETTE.hudCyan;
  ctx.fillText(`WIND ${wind.dir > 0 ? '→' : '←'} ${wind.knots} kt${wind.gusting ? ' GUST!' : ''}`, 38, 162);
  // Right: score, level, rings.
  panel(ctx, W - 240, 22, 218, 196);
  ctx.fillStyle = PALETTE.hudAccent; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`${g.sector?.code || ''} · LV ${g.level} · RINGS ${g.ringsHit}/${g.rings.length}`, W - 224, 44);
  ctx.font = 'bold 34px ui-monospace, monospace'; ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(String(g.score).padStart(6, '0'), W - 224, 84);
  ctx.font = '14px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,233,196,0.75)';
  ctx.fillText('SCORE', W - 224, 112);
  // Combo multiplier + star haul.
  const mult = 1 + Math.min(g.combo || 0, 8) * 0.25;
  ctx.font = 'bold 20px ui-monospace, monospace';
  ctx.fillStyle = (g.combo || 0) >= 2 ? '#7dff8a' : 'rgba(255,233,196,0.55)';
  ctx.fillText(`COMBO x${mult.toFixed(2).replace(/0$/, '')}`, W - 224, 140);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.fillText(`★ ${g.starsGot || 0}/${(g.stars || []).length}  ♨ ${g.thermalsHit || 0}/${(g.thermals || []).length}`, W - 224, 168);
  const pace = livePace(g);
  ctx.font = 'bold 17px ui-monospace, monospace';
  ctx.fillStyle = pace.color;
  ctx.fillText(`PACE ${pace.grade}`, W - 224, 196);
  ctx.fillStyle = PALETTE.hudMuted; ctx.font = '14px ui-monospace, monospace';
  ctx.fillText(`BEST ${String(g.bestScore || 0).padStart(6, '0')}`, W - 140, 196);
  // Rival position, bottom-right.
  if (g.rival) {
    const dz = Math.round(g.rival.z - g.z);
    panel(ctx, W - 284, H - 96, 262, 74);
    ctx.font = 'bold 15px system-ui, sans-serif'; ctx.fillStyle = '#8ef2ff';
    ctx.fillText(g.rival.finished ? 'RIVAL — HOME ALREADY' : dz >= 0 ? `RIVAL ${dz}m AHEAD` : `RIVAL ${-dz}m BEHIND`, W - 268, H - 72);
    const frac = Math.max(0, Math.min(1, 0.5 - dz / 1600));
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(W - 268, H - 52, 230, 12, 6); ctx.fill();
    ctx.fillStyle = dz >= 0 ? '#ff9a5a' : '#7dff8a';
    ctx.beginPath(); ctx.roundRect(W - 268, H - 52, 230 * frac, 12, 6); ctx.fill();
    ctx.fillStyle = PALETTE.hudText; ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('beat her home: +400', W - 268, H - 30);
  }
  // Bottom-left hull + throttle bars.
  panel(ctx, 22, H - 124, 262, 102);
  bar(ctx, 38, H - 100, 200, 'HULL', g.hull / 100, g.hull > 35 ? '#7dff8a' : '#ff5a5a');
  bar(ctx, 38, H - 68, 200, 'TURBO', (g.turbo ?? 100) / 100,
      g.boosting ? '#ffae4a' : (g.turbo ?? 100) > 25 ? PALETTE.hudCyan : PALETTE.hudAlert);
  bar(ctx, 38, H - 36, 200, 'THR ', g.throttle, PALETTE.ring);
  if (g.drafting || g.boosting) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = g.drafting ? PALETTE.hudCyan : '#ffae4a';
    ctx.fillText(g.drafting ? '◈ DRAFTING — TURBO CHARGING' : '▲ TURBO BOOST', 38, H - 136);
  }
  if (g.muted) {
    ctx.font = 'bold 15px system-ui, sans-serif'; ctx.fillStyle = PALETTE.hudMuted;
    ctx.fillText('♪ MUTED (M)', W - 150, H - 136);
  }
  // Compass ribbon top-centre.
  const hdg = heading(g);
  panel(ctx, W / 2 - 150, 22, 300, 40);
  ctx.font = 'bold 16px ui-monospace, monospace'; ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const val = ((Math.round(hdg / 15) * 15 + d) % 360 + 360) % 360;
    const label = val === 0 ? 'N' : val === 90 ? 'E' : val === 180 ? 'S' : val === 270 ? 'W' : String(val / 10).padStart(2, '0');
    ctx.fillStyle = d === 0 ? PALETTE.hudAccent : 'rgba(255,233,196,0.7)';
    ctx.fillText(label, W / 2 + d * 2.2, 43);
  }
  ctx.fillStyle = PALETTE.planeAccent;
  ctx.beginPath();
  ctx.moveTo(W / 2, 58); ctx.lineTo(W / 2 - 7, 48); ctx.lineTo(W / 2 + 7, 48);
  ctx.closePath(); ctx.fill();
  ctx.textAlign = 'left';
  if (g.messageT > 0 && g.message) {
    ctx.font = 'bold 30px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(16,12,28,0.55)';
    const tw = ctx.measureText(g.message).width;
    ctx.beginPath(); ctx.roundRect(W / 2 - tw / 2 - 22, 84, tw + 44, 48, 12); ctx.fill();
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.fillText(g.message, W / 2, 109);
    ctx.textAlign = 'left';
  }
  // Course progress ribbon: rings as ticks, plane + rival markers, runway flag.
  const span = runwaySpan(g.rings);
  const rx = W / 2 - 230, rw = 460, ry = H - 34;
  panel(ctx, rx - 16, ry - 22, rw + 32, 44);
  ctx.strokeStyle = 'rgba(255,233,196,0.5)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + rw, ry); ctx.stroke();
  const frac = (z) => Math.max(0, Math.min(1, z / span.finishZ));
  for (const ring of g.rings) {
    ctx.fillStyle = ring.state === 'hit' ? PALETTE.ringHit : ring.state === 'missed' ? PALETTE.ringMiss : PALETTE.ring;
    ctx.beginPath(); ctx.arc(rx + rw * frac(ring.z), ry, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = PALETTE.beaconGreen;
  ctx.fillRect(rx + rw - 2, ry - 14, 3, 14);
  ctx.beginPath(); ctx.moveTo(rx + rw + 1, ry - 14); ctx.lineTo(rx + rw + 15, ry - 10); ctx.lineTo(rx + rw + 1, ry - 6); ctx.closePath(); ctx.fill();
  if (g.rival) {
    ctx.fillStyle = '#8ef2ff';
    const rvx = rx + rw * frac(g.rival.z);
    ctx.beginPath(); ctx.moveTo(rvx, ry + 12); ctx.lineTo(rvx - 6, ry + 20); ctx.lineTo(rvx + 6, ry + 20); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = PALETTE.planeAccent;
  const px2 = rx + rw * frac(g.z);
  ctx.beginPath(); ctx.moveTo(px2, ry - 12); ctx.lineTo(px2 - 7, ry - 21); ctx.lineTo(px2 + 7, ry - 21); ctx.closePath(); ctx.fill();
  // Sector intro banner.
  if (g.introT > 0 && g.sector) {
    const a = Math.min(1, g.introT / 0.8, (3.4 - g.introT) / 0.4 + 0.2);
    ctx.save(); ctx.globalAlpha = Math.max(0, a); ctx.textAlign = 'center';
    ctx.font = 'bold 46px Georgia, serif'; ctx.fillStyle = PALETTE.hudAccent;
    ctx.shadowColor = 'rgba(255,140,60,0.8)'; ctx.shadowBlur = 26;
    ctx.fillText(g.sector.name, W / 2, 196);
    ctx.shadowBlur = 0;
    ctx.font = '21px system-ui, sans-serif'; ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(`LEVEL ${g.level} — ${g.sector.subtitle}`, W / 2, 234);
    ctx.restore(); ctx.textAlign = 'left';
  }
}

function bar(ctx, x, y, w, label, frac, color) {
  ctx.font = 'bold 14px ui-monospace, monospace'; ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(label, x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x + 52, y - 7, w - 52, 14, 7); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x + 52, y - 7, Math.max(0, (w - 52) * Math.min(1, frac)), 14, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath(); ctx.roundRect(x + 54, y - 6, Math.max(0, (w - 56) * Math.min(1, frac)), 5, 3); ctx.fill();
  ctx.strokeStyle = 'rgba(12,9,24,0.55)'; ctx.lineWidth = 2;
  for (let i = 1; i < 5; i++) {
    const tx = x + 52 + (w - 52) * i / 5;
    ctx.beginPath(); ctx.moveTo(tx, y - 7); ctx.lineTo(tx, y + 7); ctx.stroke();
  }
  ctx.font = 'bold 13px ui-monospace, monospace'; ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(`${Math.round(Math.min(1, Math.max(0, frac)) * 100)}%`, x + w + 8, y);
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(14,8,24,0.52)';
  ctx.fillRect(0, 0, W, H);
  // Framed title card: gradient panel, double rule, diamond ornaments.
  const cardW = 1020, cardH = 196 + lines.length * 38;
  const cardX = W / 2 - cardW / 2, cardY = H * 0.34 - 132;
  const grad = ctx.createLinearGradient(0, cardY, 0, cardY + cardH);
  grad.addColorStop(0, 'rgba(30,16,46,0.72)');
  grad.addColorStop(1, 'rgba(12,8,26,0.78)');
  ctx.fillStyle = grad;
  ctx.strokeStyle = 'rgba(255,210,62,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(cardX, cardY, cardW, cardH, 18); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,233,196,0.22)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(cardX + 7, cardY + 7, cardW - 14, cardH - 14, 13); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px system-ui, sans-serif'; ctx.fillStyle = PALETTE.hudCyan;
  ctx.fillText('—  E M B E R   C A N Y O N   ·   D U S K   M A I L   R U N  —', W / 2, cardY + 34);
  ctx.font = 'bold 92px Georgia, serif';
  ctx.fillStyle = accent;
  ctx.shadowColor = 'rgba(255,140,60,0.8)'; ctx.shadowBlur = 34;
  ctx.fillText(title, W / 2, cardY + 138);
  ctx.shadowBlur = 0;
  const ruleY = cardY + 164;
  ctx.strokeStyle = 'rgba(255,210,62,0.75)'; ctx.lineWidth = 2;
  for (const [x0, x1] of [[W / 2 - 330, W / 2 - 26], [W / 2 + 26, W / 2 + 330]]) {
    ctx.beginPath(); ctx.moveTo(x0, ruleY); ctx.lineTo(x1, ruleY); ctx.stroke();
  }
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(W / 2, ruleY - 9); ctx.lineTo(W / 2 + 11, ruleY); ctx.lineTo(W / 2, ruleY + 9); ctx.lineTo(W / 2 - 11, ruleY);
  ctx.closePath(); ctx.fill();
  ctx.font = '24px system-ui, sans-serif'; ctx.fillStyle = PALETTE.hudText;
  lines.forEach((line, i) => ctx.fillText(line, W / 2, cardY + 202 + i * 38));
  ctx.textAlign = 'left';
}

export function draw(ctx, g) {
  sky(ctx, g);
  mesas(ctx, g);
  scenery(ctx, g);
  canyon(ctx, g);
  thermals(ctx, g);
  stars(ctx, g);
  rings(ctx, g);
  rival(ctx, g);
  particles(ctx, g);
  plane(ctx, g);
  sparks(ctx, g);
  if (g.phase === 'title') {
    hud(ctx, g);
    overlay(ctx, 'EMBER RUN', [
      'Courier the last mail run through Ember Canyon at dusk.',
      'Thread the rings, ride the thermals, draft the rival, beat her home.',
      '',
      'Mouse or WASD / arrows — fly   SHIFT — turbo   SPACE — brake   P — pause   M — mute',
      'Click or press ENTER to take off',
    ], PALETTE.ring);
  } else if (g.phase === 'crashed') {
    hud(ctx, g);
    overlay(ctx, 'DOWN IN THE CANYON', [
      `Score ${g.score}   ·   Rings ${g.ringsHit}/${g.rings.length}   ·   Level ${g.level}`,
      'The mail will have to wait for morning.',
      '',
      'Press ENTER to fly again',
    ], '#ff7a5a');
  } else if (g.phase === 'cleared') {
    hud(ctx, g);
    const rank = g.rank || { grade: 'B', title: 'BRONZE WINGS', color: '#ff9d5c', stars: 2 };
    overlay(ctx, 'DELIVERED!', [
      `${rank.grade} RANK — ${rank.title}   ${'★'.repeat(rank.stars)}${'☆'.repeat(3 - rank.stars)}`,
      `Score ${g.score}   ·   Rings ${g.ringsHit}/${g.rings.length} (${g.perfectRings || 0} perfect)   ·   ★ ${g.starsGot || 0}   ·   Thermals ${g.thermalsHit || 0}   ·   Near misses ${g.nearMissCount || 0}`,
      `Hull bonus +${g.hullBonus || 0}${g.beatRival ? `   ·   Beat the rival +${g.rivalBonus || 400}` : '   ·   Rival got home first'}   ·   Best ${g.bestScore || g.score}`,
      '',
      `Press ENTER for level ${g.level + 1} — narrower, faster, gustier`,
    ], rank.color);
  } else if (g.phase === 'paused') {
    hud(ctx, g);
    overlay(ctx, 'PAUSED', [
      `Score ${g.score}   ·   Rings ${g.ringsHit}/${g.rings.length}   ·   Turbo ${Math.round(g.turbo ?? 100)}%`,
      '',
      'Press P or ENTER to keep flying',
    ], PALETTE.hudCyan);
  } else {
    hud(ctx, g);
  }
  // Vignette to seat the scene.
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(10,4,18,0.42)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}
