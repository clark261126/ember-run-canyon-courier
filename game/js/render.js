// Canvas renderer: dusk sky, layered mesas, perspective canyon, rings, plane, HUD.
import { VIEW, PALETTE } from './config.js';
import { centreX, halfWidth, wallHeight } from './world.js';
import { heading } from './state.js';

const W = VIEW.width, H = VIEW.height, HORIZON = H * VIEW.horizon;

// Project a world point (x right, y up, z ahead of plane) to screen space.
function project(g, x, y, z) {
  const dz = Math.max(1, z - g.z);
  const s = VIEW.fov / dz;
  return { x: W / 2 + (x - g.x) * s, y: HORIZON - (y - g.y) * s, s, dz };
}

function sky(ctx, g) {
  const grad = ctx.createLinearGradient(0, 0, 0, HORIZON * 1.25);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.55, PALETTE.skyMid);
  grad.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Low sun with halo, drifting slowly against the course.
  const sunX = W * 0.68 - centreX(g.z) * 2, sunY = HORIZON - 58;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255,217,138,0.95)');
  halo.addColorStop(0.25, 'rgba(255,160,80,0.45)');
  halo.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
  // Stars fading in up top, cloud bands catching the light.
  ctx.fillStyle = 'rgba(255,240,210,0.8)';
  for (let i = 0; i < 70; i++) {
    const sx = (i * 173.3) % W, sy = (i * 97.7) % (HORIZON * 0.55);
    ctx.globalAlpha = 0.25 + ((i * 37) % 10) / 16;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 6; i++) {
    const cy = 52 + i * 44, cx = ((i * 331 - g.z * (0.6 + i * 0.22)) % (W + 420) + W + 420) % (W + 420) - 210;
    ctx.fillStyle = i % 2 ? 'rgba(255,150,110,0.35)' : 'rgba(90,40,90,0.45)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 150 - i * 12, 13 + i * 2, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 80, cy + 8, 100, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Flat-topped mesa silhouettes in three parallax layers.
function mesas(ctx, g) {
  const layers = [
    { color: PALETTE.mesaFar, base: HORIZON + 4, h: 92, par: 0.35, seed: 11 },
    { color: PALETTE.mesaMid, base: HORIZON + 16, h: 66, par: 0.7, seed: 29 },
    { color: PALETTE.mesaNear, base: HORIZON + 34, h: 44, par: 1.25, seed: 47 },
  ];
  for (const L of layers) {
    ctx.fillStyle = L.color;
    ctx.beginPath();
    ctx.moveTo(-40, L.base);
    const off = (g.z * L.par) % 360;
    for (let x = -40; x <= W + 360; x += 90) {
      const i = Math.round((x + off) / 90);
      const top = L.base - L.h * (0.45 + ((i * L.seed) % 10) / 14);
      ctx.lineTo(x - off + 26, top);
      ctx.lineTo(x - off + 74, top);
      ctx.lineTo(x - off + 90, L.base);
    }
    ctx.lineTo(W + 40, L.base);
    ctx.closePath(); ctx.fill();
  }
}

// Canyon floor strips, walls and the river ribbon, far to near.
function canyon(ctx, g) {
  const step = 46, far = 1500;
  for (let d = far; d > 0; d -= step) {
    const z1 = g.z + d, z0 = g.z + d - step;
    const c1 = centreX(z1), c0 = centreX(z0);
    const w1 = halfWidth(z1, g.level), w0 = halfWidth(z0, g.level);
    const h1 = wallHeight(z1), h0 = wallHeight(z0);
    const band = Math.floor(z0 / step) % 2 === 0;
    const fog = Math.min(0.82, d / far);
    const mix = (hex) => shade(hex, fog);
    // Floor
    poly(ctx, [project(g, c0 - w0 - 26, 0, z0), project(g, c0 + w0 + 26, 0, z0),
               project(g, c1 + w1 + 26, 0, z1), project(g, c1 - w1 - 26, 0, z1)],
         mix(band ? PALETTE.floor : PALETTE.floorDark));
    // Walls rising either side
    poly(ctx, [project(g, c0 - w0 - 26, 0, z0), project(g, c0 - w0, h0, z0),
               project(g, c1 - w1, h1, z1), project(g, c1 - w1 - 26, 0, z1)],
         mix(band ? PALETTE.mesaNear : '#83382a'));
    poly(ctx, [project(g, c0 + w0 + 26, 0, z0), project(g, c1 + w1 + 26, 0, z1),
               project(g, c1 + w1, h1, z1), project(g, c0 + w0, h0, z0)],
         mix(band ? '#a04a30' : PALETTE.mesaNear));
    // River ribbon winding along the floor
    const r1 = c1 + Math.sin(z1 * 0.004) * w1 * 0.45;
    const r0 = c0 + Math.sin(z0 * 0.004) * w0 * 0.45;
    poly(ctx, [project(g, r0 - 2.1, 0.15, z0), project(g, r0 + 2.1, 0.15, z0),
               project(g, r1 + 2.1, 0.15, z1), project(g, r1 - 2.1, 0.15, z1)],
         mix(band ? PALETTE.river : PALETTE.riverLight));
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

// Chase-view courier plane, banking with the stick.
function plane(ctx, g) {
  const bob = Math.sin(g.time * 2.1) * 4;
  const cx = W / 2 + g.bank * 60, cy = H * 0.74 + bob - g.pitch * 26;
  const shakeX = g.shake ? (Math.random() - 0.5) * 14 * g.shake : 0;
  const shakeY = g.shake ? (Math.random() - 0.5) * 10 * g.shake : 0;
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
  ctx.fillStyle = 'rgba(240,240,255,0.20)';
  ctx.beginPath(); ctx.ellipse(0, -52, 44, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.planeAccent;
  ctx.beginPath(); ctx.arc(0, -52, 6, 0, Math.PI * 2); ctx.fill();
  // Wingtip lights
  ctx.fillStyle = '#ff4d4d'; ctx.beginPath(); ctx.arc(-124, 20, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4dff88'; ctx.beginPath(); ctx.arc(124, 20, 4, 0, Math.PI * 2); ctx.fill();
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
  ctx.fillStyle = PALETTE.hudBg;
  ctx.strokeStyle = 'rgba(255,210,62,0.55)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
}

function hud(ctx, g) {
  ctx.textBaseline = 'middle';
  // Left instrument stack: altitude, speed, heading.
  panel(ctx, 22, 22, 218, 132);
  ctx.fillStyle = PALETTE.hudAccent; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('INSTRUMENTS', 38, 44);
  ctx.font = 'bold 25px ui-monospace, monospace'; ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(`ALT ${String(Math.round(g.y * 38)).padStart(4, '0')} ft`, 38, 76);
  ctx.fillText(`SPD ${String(Math.round(g.speed * 2.1)).padStart(3, '0')} kt`, 38, 106);
  ctx.fillText(`HDG ${String(Math.round(heading(g))).padStart(3, '0')}°`, 38, 130);
  // Right: score, level, rings.
  panel(ctx, W - 240, 22, 218, 132);
  ctx.fillStyle = PALETTE.hudAccent; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`LEVEL ${g.level}   RINGS ${g.ringsHit}/${g.rings.length}`, W - 224, 44);
  ctx.font = 'bold 34px ui-monospace, monospace'; ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(String(g.score).padStart(6, '0'), W - 224, 84);
  ctx.font = '14px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,233,196,0.75)';
  ctx.fillText('SCORE', W - 224, 118);
  // Bottom-left hull + throttle bars.
  panel(ctx, 22, H - 96, 262, 74);
  bar(ctx, 38, H - 72, 200, 'HULL', g.hull / 100, g.hull > 35 ? '#7dff8a' : '#ff5a5a');
  bar(ctx, 38, H - 40, 200, 'THR ', g.throttle, PALETTE.ring);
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
}

function bar(ctx, x, y, w, label, frac, color) {
  ctx.font = 'bold 14px ui-monospace, monospace'; ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(label, x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x + 52, y - 7, w - 52, 14, 7); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x + 52, y - 7, Math.max(0, (w - 52) * Math.min(1, frac)), 14, 7); ctx.fill();
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(14,8,24,0.58)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 92px Georgia, serif';
  ctx.fillStyle = accent;
  ctx.shadowColor = 'rgba(255,140,60,0.8)'; ctx.shadowBlur = 34;
  ctx.fillText(title, W / 2, H * 0.34);
  ctx.shadowBlur = 0;
  ctx.font = '24px system-ui, sans-serif'; ctx.fillStyle = PALETTE.hudText;
  lines.forEach((line, i) => ctx.fillText(line, W / 2, H * 0.34 + 66 + i * 38));
  ctx.textAlign = 'left';
}

export function draw(ctx, g) {
  sky(ctx, g);
  mesas(ctx, g);
  canyon(ctx, g);
  rings(ctx, g);
  plane(ctx, g);
  if (g.phase === 'title') {
    hud(ctx, g);
    overlay(ctx, 'EMBER RUN', [
      'Courier the last mail run through Ember Canyon at dusk.',
      'Thread every golden ring. Mind the walls. Bring her home.',
      '',
      'Mouse or WASD / arrows — fly      SHIFT — boost      SPACE — brake',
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
    overlay(ctx, 'DELIVERED!', [
      `Score ${g.score}   ·   Hull bonus banked   ·   Level ${g.level} clear`,
      'The canyon lights come on behind you.',
      '',
      `Press ENTER for level ${g.level + 1} — narrower, faster`,
    ], PALETTE.ringHit);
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
