// Duskwater — the lake itself. A fixed 1280x720 stage: gradient sky with a
// travelling sun, layered hills and a pine shore, water that carries the
// sky's colours back as sparkle and reflection, and the foreground the
// angler stands on (old dock, reed bay or deep raft). The whole palette
// breathes with the time of day: afternoon -> golden hour -> sunset -> dusk.

import { clamp, lerp, mulberry32, smoothstep } from './state.js';

export const STAGE = { w: 1280, h: 720, horizon: 428 };

// Palette keyframes across the day (dayT 0..1).
const KEYS = [
  { t: 0.00, skyTop: '#3d7ab8', skyMid: '#79b4d9', skyLow: '#cfe8ef', sun: '#fff3c4', waterTop: '#4d8fb5', waterDeep: '#1d4e6e', hillFar: '#5d84a0', hillNear: '#33566b', pine: '#22453c', glow: 0.25 },
  { t: 0.34, skyTop: '#4a6fb0', skyMid: '#c98d5e', skyLow: '#f6cf92', sun: '#ffd98a', waterTop: '#7d7f8e', waterDeep: '#274b63', hillFar: '#6b6a7d', hillNear: '#3c4257', pine: '#263d38', glow: 0.55 },
  { t: 0.62, skyTop: '#3c3f74', skyMid: '#b0526b', skyLow: '#ff9e5e', sun: '#ffb347', waterTop: '#8a5f6e', waterDeep: '#233d5c', hillFar: '#55496b', hillNear: '#2f3350', pine: '#1e3230', glow: 0.9 },
  { t: 0.86, skyTop: '#141c3d', skyMid: '#3a3566', skyLow: '#8a5570', sun: '#ff8a5c', waterTop: '#3d4a6e', waterDeep: '#12263f', hillFar: '#2c3050', hillNear: '#1c2138', pine: '#14261f', glow: 0.45 },
  { t: 1.00, skyTop: '#0d1430', skyMid: '#2a2c52', skyLow: '#5d4460', sun: '#e87a52', waterTop: '#2c3a5c', waterDeep: '#0c1d33', hillFar: '#22264a', hillNear: '#161a30', pine: '#101f1a', glow: 0.25 },
];

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mixColor(a, b, t) {
  const ca = hexRgb(a), cb = hexRgb(b);
  const r = Math.round(lerp(ca[0], cb[0], t));
  const g = Math.round(lerp(ca[1], cb[1], t));
  const bl = Math.round(lerp(ca[2], cb[2], t));
  return `rgb(${r},${g},${bl})`;
}

export function paletteAt(dayT) {
  let i = 0;
  while (i < KEYS.length - 2 && dayT > KEYS[i + 1].t) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const t = clamp((dayT - a.t) / (b.t - a.t), 0, 1);
  const out = { glow: lerp(a.glow, b.glow, t) };
  for (const k of ['skyTop', 'skyMid', 'skyLow', 'sun', 'waterTop', 'waterDeep', 'hillFar', 'hillNear', 'pine']) {
    out[k] = mixColor(a[k], b[k], t);
  }
  // Sun arcs from high right down to the horizon as the day runs out.
  out.sunX = lerp(980, 760, dayT);
  out.sunY = lerp(96, STAGE.horizon - 6, Math.pow(dayT, 1.25));
  out.sunR = lerp(34, 52, dayT);
  out.darkness = smoothstep(0.55, 1, dayT);
  return out;
}

// Deterministic scenery: same hills, pines and stars every load.
const rng = mulberry32(20261213);
const PINES = Array.from({ length: 90 }, () => ({ x: rng() * STAGE.w, s: 0.5 + rng() * 1.1, lean: (rng() - 0.5) * 0.06 }));
const STARS = Array.from({ length: 130 }, () => ({ x: rng() * STAGE.w, y: rng() * 300, r: 0.6 + rng() * 1.5, tw: rng() * Math.PI * 2 }));
const SPARKLES = Array.from({ length: 150 }, () => ({ x: rng(), y: Math.pow(rng(), 1.6), w: 6 + rng() * 26, ph: rng() * Math.PI * 2 }));
const REEDS = Array.from({ length: 70 }, () => ({ x: rng(), h: 40 + rng() * 90, lean: (rng() - 0.5) * 14, ph: rng() * Math.PI * 2 }));

export function drawScene(ctx, { dayT, time, spot }) {
  const pal = paletteAt(dayT);
  const { w, horizon } = STAGE;

  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, pal.skyTop);
  sky.addColorStop(0.55, pal.skyMid);
  sky.addColorStop(1, pal.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 2);

  // Stars fade in as dusk falls.
  if (pal.darkness > 0.05) {
    for (const s of STARS) {
      const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + s.tw);
      ctx.globalAlpha = pal.darkness * tw * (1 - s.y / 340);
      ctx.fillStyle = '#eef2ff';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // A slim moon rises opposite the setting sun, late in the day.
    if (pal.darkness > 0.38) {
      const mx = 196, my = lerp(190, 96, pal.darkness);
      ctx.save();
      ctx.globalAlpha = clamp((pal.darkness - 0.38) * 2.2, 0, 1);
      ctx.shadowColor = 'rgba(220,230,255,0.8)';
      ctx.shadowBlur = 22;
      ctx.fillStyle = '#e9edf7';
      ctx.beginPath(); ctx.arc(mx, my, 21, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = pal.skyMid;
      ctx.beginPath(); ctx.arc(mx + 13, my - 6, 18, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  // Sun with a warm halo, clipped by the horizon as it sets.
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, w, horizon + 1); ctx.clip();
  const halo = ctx.createRadialGradient(pal.sunX, pal.sunY, 0, pal.sunX, pal.sunY, 340);
  halo.addColorStop(0, `rgba(255,190,110,${0.55 * pal.glow + 0.12})`);
  halo.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(pal.sunX - 340, pal.sunY - 340, 680, 680);
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(pal.sunX, pal.sunY, pal.sunR, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Drifting cloud bands, lit from below.
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 263 + time * (4 + i)) % (w + 420)) - 210;
    const cy = 52 + i * 44 + Math.sin(time * 0.1 + i) * 4;
    const cw = 150 + (i % 3) * 80;
    ctx.globalAlpha = 0.07 + pal.glow * 0.06;
    ctx.fillStyle = i % 2 ? pal.skyLow : '#ffffff';
    for (const [ox, oy, r] of [[0, 0, 0.32], [-0.34, 0.10, 0.24], [0.36, 0.12, 0.26], [0.05, -0.16, 0.22]]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox * cw, cy + oy * cw * 0.4, r * cw, r * cw * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Far hills, then the pine shore.
  drawRidge(ctx, pal.hillFar, horizon - 118, 46, 0.9);
  drawRidge(ctx, pal.hillNear, horizon - 52, 30, 2.7);
  ctx.fillStyle = pal.pine;
  for (const p of PINES) {
    const baseY = horizon + 4 - Math.abs(Math.sin(p.x * 0.004 + 2.7)) * 14;
    drawPine(ctx, p.x, baseY, 34 * p.s, p.lean);
  }
  ctx.fillRect(0, horizon - 3, w, 6);

  // Water: sky colours carried down, deepening with depth.
  const water = ctx.createLinearGradient(0, horizon, 0, STAGE.h);
  water.addColorStop(0, pal.waterTop);
  water.addColorStop(0.35, mixColor('#2c5a78', '#1c3350', pal.darkness));
  water.addColorStop(1, pal.waterDeep);
  ctx.fillStyle = water;
  ctx.fillRect(0, horizon, w, STAGE.h - horizon);

  drawSunPath(ctx, pal, time);
  drawSparkles(ctx, pal, time);

  return pal;
}

function drawRidge(ctx, color, baseY, amp, phase) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, STAGE.horizon + 2);
  for (let x = 0; x <= STAGE.w; x += 16) {
    const y = baseY
      - Math.abs(Math.sin(x * 0.0021 + phase)) * amp
      - Math.sin(x * 0.006 + phase * 2) * amp * 0.32;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(STAGE.w, STAGE.horizon + 2);
  ctx.closePath();
  ctx.fill();
}

function drawPine(ctx, x, baseY, height, lean) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.rotate(lean);
  ctx.beginPath();
  for (let tier = 0; tier < 3; tier++) {
    const ty = -height * (0.32 + tier * 0.26);
    const tw = height * (0.34 - tier * 0.085);
    ctx.moveTo(-tw, ty);
    ctx.lineTo(0, ty - height * 0.42);
    ctx.lineTo(tw, ty);
    ctx.closePath();
  }
  ctx.fill();
  ctx.fillRect(-height * 0.03, -height * 0.34, height * 0.06, height * 0.34);
  ctx.restore();
}

// The glittering road of light under the sun (or moon at dusk).
function drawSunPath(ctx, pal, time) {
  const { horizon, h } = STAGE;
  const strength = pal.glow * (1 - pal.darkness * 0.55) + pal.darkness * 0.18;
  ctx.save();
  for (let i = 0; i < 46; i++) {
    const v = i / 46;
    const y = horizon + 4 + Math.pow(v, 1.35) * (h - horizon - 14);
    const spread = 26 + v * 190;
    const wobble = Math.sin(time * 1.9 + i * 1.7) * (6 + v * 22);
    const segW = spread * (0.35 + 0.65 * Math.abs(Math.sin(i * 12.9898)));
    ctx.globalAlpha = strength * (1 - v * 0.72) * (0.22 + 0.30 * Math.abs(Math.sin(time * 2.3 + i * 2.1)));
    ctx.fillStyle = pal.darkness > 0.75 ? '#cfdcff' : '#ffd9a0';
    roundRect(ctx, pal.sunX + wobble - segW / 2, y, segW, 1.6 + v * 2.4, 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSparkles(ctx, pal, time) {
  ctx.save();
  ctx.fillStyle = '#ffffff';
  for (const s of SPARKLES) {
    const y = STAGE.horizon + 6 + s.y * (STAGE.h - STAGE.horizon - 20);
    const tw = Math.max(0, Math.sin(time * 2.1 + s.ph));
    ctx.globalAlpha = tw * tw * (0.10 + pal.glow * 0.16);
    const wdt = s.w * (0.4 + s.y);
    roundRect(ctx, s.x * STAGE.w - wdt / 2, y, wdt, 1.6, 1);
    ctx.fill();
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// Foreground the angler stands on; returns the deck height (y of feet).
export function drawForeground(ctx, { spot, time, pal }) {
  const { w, h, horizon } = STAGE;
  if (spot === 'reeds') return drawReedBank(ctx, time, pal);
  if (spot === 'raft') return drawRaft(ctx, time, pal);
  return drawDock(ctx, pal);
}

function drawDock(ctx, pal) {
  const deckY = 596;
  // Pilings into the water.
  ctx.fillStyle = '#2c2119';
  for (const x of [70, 210, 350, 470]) {
    ctx.fillRect(x, deckY, 20, STAGE.h - deckY);
    ctx.globalAlpha = 0.25;
    ctx.fillRect(x - 4, deckY + 66, 28, 5);
    ctx.globalAlpha = 1;
  }
  // Planks with grain and gaps, catching the last light on their edge.
  for (let i = 0; i < 9; i++) {
    const x = -10 + i * 62;
    const shade = 0.9 + (i % 3) * 0.09;
    ctx.fillStyle = `rgb(${Math.round(96 * shade)},${Math.round(70 * shade)},${Math.round(48 * shade)})`;
    ctx.fillRect(x, deckY, 58, 26);
    ctx.strokeStyle = 'rgba(30,20,12,0.5)';
    ctx.lineWidth = 1;
    for (let g = 0; g < 3; g++) {
      ctx.beginPath();
      ctx.moveTo(x + 4, deckY + 6 + g * 7);
      ctx.bezierCurveTo(x + 20, deckY + 4 + g * 7, x + 38, deckY + 9 + g * 7, x + 54, deckY + 6 + g * 7);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,196,130,0.35)';
    ctx.fillRect(x, deckY, 58, 2.5);
  }
  // A lantern on a post, lit as darkness falls.
  const lx = 486, ly = deckY - 96;
  ctx.fillStyle = '#33261a';
  ctx.fillRect(lx - 4, ly, 8, 96);
  ctx.fillRect(lx - 4, ly, 34, 6);
  const lit = 0.25 + pal.darkness * 0.75;
  const glow = ctx.createRadialGradient(lx + 26, ly + 20, 0, lx + 26, ly + 20, 90);
  glow.addColorStop(0, `rgba(255,186,92,${0.5 * lit})`);
  glow.addColorStop(1, 'rgba(255,186,92,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lx - 64, ly - 70, 180, 180);
  ctx.fillStyle = '#1e1712';
  roundRect(ctx, lx + 15, ly + 6, 22, 30, 4); ctx.fill();
  ctx.fillStyle = `rgba(255,206,120,${lit})`;
  roundRect(ctx, lx + 19, ly + 11, 14, 20, 3); ctx.fill();
  // Creel and a spare bucket beside the angler's spot.
  drawCreel(ctx, 96, deckY);
  return deckY;
}

function drawReedBank(ctx, time, pal) {
  const bankY = 606;
  // Grassy bank sloping into the water.
  const g = ctx.createLinearGradient(0, bankY - 30, 0, STAGE.h);
  g.addColorStop(0, mixColor('#4a6741', '#26392c', pal.darkness));
  g.addColorStop(1, '#1c2b26');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, bankY - 26);
  ctx.quadraticCurveTo(300, bankY - 44, 520, bankY + 16);
  ctx.quadraticCurveTo(600, bankY + 40, 620, STAGE.h);
  ctx.lineTo(0, STAGE.h);
  ctx.closePath();
  ctx.fill();
  // Reeds swaying at the water's edge, some with seed heads.
  for (const r of REEDS) {
    const x = 330 + r.x * 420;
    const baseY = bankY + 6 + r.x * 40;
    const sway = Math.sin(time * 1.1 + r.ph) * 5;
    ctx.strokeStyle = mixColor('#5d7d4a', '#2e4636', pal.darkness);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + r.lean * 0.4, baseY - r.h * 0.6, x + r.lean + sway, baseY - r.h);
    ctx.stroke();
    if (r.h > 96) {
      ctx.fillStyle = '#6b4a2e';
      ctx.beginPath();
      ctx.ellipse(x + r.lean + sway, baseY - r.h - 8, 3.4, 11, r.lean * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Lily pads drifting near the bank.
  ctx.fillStyle = mixColor('#3f6b4a', '#243c30', pal.darkness);
  for (const [x, y, r] of [[700, 640, 30], [790, 668, 22], [640, 682, 18], [880, 646, 26]]) {
    ctx.beginPath();
    ctx.ellipse(x + Math.sin(time * 0.5 + x) * 3, y, r, r * 0.32, 0, 0.35, Math.PI * 2 - 0.35);
    ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
  }
  drawCreel(ctx, 110, bankY - 24);
  return bankY - 24;
}

function drawRaft(ctx, time, pal) {
  const bob = Math.sin(time * 0.9) * 3;
  const deckY = 600 + bob;
  // Barrels under a plank deck, rope lashings, a mooring line.
  for (const x of [60, 240, 420]) {
    ctx.fillStyle = '#5a3d28';
    roundRect(ctx, x, deckY + 22, 92, 58, 16); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(x, deckY + 38, 92, 5);
    ctx.fillRect(x, deckY + 62, 92, 5);
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 8, deckY + 82, 76, 3);
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < 9; i++) {
    const x = 6 + i * 62;
    const shade = 0.85 + (i % 4) * 0.08;
    ctx.fillStyle = `rgb(${Math.round(104 * shade)},${Math.round(78 * shade)},${Math.round(54 * shade)})`;
    ctx.fillRect(x, deckY, 58, 24);
    ctx.fillStyle = 'rgba(255,196,130,0.30)';
    ctx.fillRect(x, deckY, 58, 2.5);
  }
  ctx.strokeStyle = 'rgba(214,192,150,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(548, deckY + 16);
  ctx.quadraticCurveTo(640, deckY + 64, 760, STAGE.horizon + 120);
  ctx.stroke();
  // Anchor stone and a coiled rope.
  ctx.strokeStyle = 'rgba(190,168,128,0.9)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(452, deckY - 3 - i * 3, 30 - i * 6, 8 - i, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawCreel(ctx, 96, deckY);
  return deckY;
}

export function drawCreel(ctx, x, deckY) {
  // Wicker creel: trapezoid basket with weave lines and a lid.
  ctx.save();
  ctx.translate(x, deckY);
  ctx.fillStyle = '#8a6a3e';
  ctx.beginPath();
  ctx.moveTo(-30, -44); ctx.lineTo(30, -44); ctx.lineTo(22, 0); ctx.lineTo(-22, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,18,0.55)';
  ctx.lineWidth = 1.6;
  for (let i = 1; i < 5; i++) {
    const y = -44 + i * 9;
    const inset = i * 1.7;
    ctx.beginPath(); ctx.moveTo(-30 + inset, y); ctx.lineTo(30 - inset, y); ctx.stroke();
  }
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(i * 13, -44); ctx.lineTo(i * 10, 0); ctx.stroke();
  }
  ctx.fillStyle = '#a07c48';
  roundRect(ctx, -33, -54, 66, 12, 5); ctx.fill();
  ctx.strokeStyle = '#6e532e';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, -52, 17, Math.PI, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// Expanding ripple rings where the bobber sits or a fish splashes.
export function drawRipples(ctx, ripples) {
  ctx.save();
  for (const r of ripples) {
    const t = r.age / r.life;
    if (t >= 1) continue;
    ctx.globalAlpha = (1 - t) * 0.55;
    ctx.strokeStyle = '#eaf6ff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 6 + t * r.maxR, (6 + t * r.maxR) * 0.30, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// Splash droplets: small bright arcs with gravity, spawned by main.
export function drawDroplets(ctx, drops) {
  ctx.save();
  ctx.fillStyle = '#eaf6ff';
  for (const d of drops) {
    ctx.globalAlpha = clamp(1 - d.age / d.life, 0, 1) * 0.9;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
