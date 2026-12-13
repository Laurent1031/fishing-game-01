// Duskwater — casting and the line. The bobber flies on a real parabola,
// the line sags or sings tight depending on the moment, and the bobber
// itself is the game's heartbeat while waiting: gentle dips for nibbles,
// a plunge for the true bite.

import { clamp, lerp } from './state.js';

// Where a cast of `power` (0..1) lands, given the rod's reach. The sweet
// spot band is where fish are thickest; overshooting scares the shallows.
export function castLanding(power, rodCast, aimX) {
  const reach = 430 + 560 * rodCast;
  const x = clamp(430 + power * reach + (aimX - 760) * 0.18, 470, 1225);
  // Landing depth on screen: farther casts sit higher (nearer horizon).
  const y = lerp(648, 470, clamp((x - 470) / 755, 0, 1));
  return { x, y };
}

export const SWEET_SPOT = { lo: 0.58, hi: 0.82 };

export function castQuality(power) {
  if (power >= SWEET_SPOT.lo && power <= SWEET_SPOT.hi) return 'sweet';
  if (power > 0.94) return 'over';
  if (power < 0.3) return 'short';
  return 'ok';
}

// Parabola from rod tip to landing point; t 0..1.
export function flightPoint(from, to, t, arcHeight) {
  return {
    x: lerp(from.x, to.x, t),
    y: lerp(from.y, to.y, t) - Math.sin(t * Math.PI) * arcHeight,
  };
}

// The line from rod tip to bobber/fish. `slack` 0..1 sags the curve;
// `tension` 0..1 straightens it and brightens it toward white.
export function drawLine(ctx, tip, end, { slack = 0.4, tension = 0, time = 0 } = {}) {
  const dist = Math.hypot(end.x - tip.x, end.y - tip.y);
  const sag = slack * clamp(dist * 0.16, 0, 90) * (1 - tension);
  const midX = (tip.x + end.x) / 2;
  const midY = (tip.y + end.y) / 2 + sag + Math.sin(time * 2.2) * slack * 2;
  ctx.save();
  ctx.strokeStyle = tension > 0.72
    ? 'rgba(255,244,220,0.95)'
    : `rgba(235,242,248,${0.55 + tension * 0.4})`;
  ctx.lineWidth = 1.3 + tension * 0.7;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(midX, midY, end.x, end.y);
  ctx.stroke();
  ctx.restore();
}

// Red-and-white bobber, tilted by how hard something pulls from below.
export function drawBobber(ctx, x, y, { dip = 0, tilt = 0, time = 0 } = {}) {
  const bob = Math.sin(time * 2.4 + x * 0.01) * 1.6;
  const cy = y + bob + dip * 14;
  ctx.save();
  ctx.translate(x, cy);
  ctx.rotate(tilt + Math.sin(time * 2.4) * 0.05);
  // Stem.
  ctx.strokeStyle = '#e8e2d4';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(0, 8); ctx.stroke();
  ctx.fillStyle = '#e23b2e';
  ctx.beginPath(); ctx.arc(0, -17, 3.4, 0, Math.PI * 2); ctx.fill();
  // Body: white belly, red cap, waterline shadow.
  ctx.fillStyle = '#f4f1e8';
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e23b2e';
  ctx.beginPath(); ctx.arc(0, 0, 9, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(20,40,55,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 6.5, 9, 3.4, 0, 0, Math.PI); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-3.4, -4.6, 2.6, 1.7, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  return cy;
}

// The "!" that flashes over the bobber on a true bite.
export function drawBiteMark(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.font = '900 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(90,20,10,0.85)';
  ctx.strokeText('!', 0, 0);
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('!', 0, 0);
  ctx.restore();
}

// Power meter while charging a cast: a vertical gauge with the sweet
// spot band lit, filling from calm blue through gold to danger red.
export function drawPowerMeter(ctx, x, y, power) {
  const w = 26, h = 210;
  ctx.save();
  ctx.fillStyle = 'rgba(12,22,32,0.55)';
  roundRectPath(ctx, x - w / 2 - 6, y - h - 30, w + 12, h + 44, 12);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRectPath(ctx, x - w / 2, y - h, w, h, 8);
  ctx.fill();
  // Sweet spot band.
  const sy = y - SWEET_SPOT.hi * h;
  const sh = (SWEET_SPOT.hi - SWEET_SPOT.lo) * h;
  ctx.fillStyle = 'rgba(255,210,62,0.35)';
  ctx.fillRect(x - w / 2, sy, w, sh);
  ctx.strokeStyle = 'rgba(255,210,62,0.9)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x - w / 2, sy, w, sh);
  // Fill.
  const fh = power * h;
  const grad = ctx.createLinearGradient(0, y, 0, y - h);
  grad.addColorStop(0, '#4db6e8');
  grad.addColorStop(0.62, '#ffd23e');
  grad.addColorStop(0.9, '#ff7a3e');
  grad.addColorStop(1, '#e23b2e');
  ctx.fillStyle = grad;
  roundRectPath(ctx, x - w / 2, y - fh, w, fh, 8);
  ctx.fill();
  ctx.font = '700 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4ead2';
  ctx.fillText('POWER', x, y - h - 12);
  ctx.restore();
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
