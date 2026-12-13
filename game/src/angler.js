// Duskwater — the angler: a warm-rimmed silhouette on the dock, rod in both
// hands. The rod is a quadratic curve whose bend tells the story — slack
// while waiting, arched hard while a fish runs. drawAngler returns the rod
// tip so the line can be drawn from exactly there.

import { clamp, lerp } from './state.js';

export const ANGLER_X = 268;

export function drawAngler(ctx, { deckY, rodAngle, rodBend, lean = 0, time = 0, pal }) {
  const x = ANGLER_X;
  const feetY = deckY;
  const breathe = Math.sin(time * 1.6) * 1.2;
  const hipY = feetY - 86 + breathe * 0.3;
  const shoulderY = hipY - 58 + breathe;
  const shoulderX = x + lean * 14;
  const headX = shoulderX + 6 + lean * 6;
  const headY = shoulderY - 26;

  const ink = '#1d2733';
  const cloth = '#27374a';
  const rim = `rgba(255,${Math.round(lerp(190, 150, pal?.darkness ?? 0))},105,0.85)`;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Soft shadow on the deck.
  ctx.fillStyle = 'rgba(10,16,22,0.35)';
  ctx.beginPath();
  ctx.ellipse(x + 8, feetY + 3, 52, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs: front leg braced, back leg relaxed, boots on the planks.
  ctx.strokeStyle = ink;
  ctx.lineWidth = 15;
  limb(ctx, x + 2, hipY, x + 26, feetY - 40, x + 34, feetY - 4);
  limb(ctx, x - 4, hipY, x - 24, feetY - 38, x - 30, feetY - 4);
  // Boots.
  ctx.fillStyle = '#141c24';
  boot(ctx, x + 30, feetY);
  boot(ctx, x - 34, feetY);

  // Torso: a jacket leaning into the work, rim light down the back.
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.moveTo(x - 17, hipY + 8);
  ctx.quadraticCurveTo(shoulderX - 19, shoulderY + 16, shoulderX - 13, shoulderY - 6);
  ctx.quadraticCurveTo(shoulderX + 4, shoulderY - 15, shoulderX + 17, shoulderY - 4);
  ctx.quadraticCurveTo(x + 20, hipY - 6, x + 17, hipY + 8);
  ctx.quadraticCurveTo(x, hipY + 16, x - 17, hipY + 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rim;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(shoulderX - 13, shoulderY - 6);
  ctx.quadraticCurveTo(shoulderX - 19, shoulderY + 16, x - 17, hipY + 8);
  ctx.stroke();
  // Belt and a tackle pouch.
  ctx.fillStyle = '#3a2c1e';
  ctx.fillRect(x - 17, hipY + 2, 35, 7);
  ctx.fillStyle = '#57432c';
  ctx.fillRect(x - 26, hipY + 8, 17, 20);

  // Head with a wide-brim hat; face in shadow, brim catching the light.
  ctx.fillStyle = '#caa07e';
  ctx.beginPath(); ctx.arc(headX, headY, 14.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(20,28,38,0.35)';
  ctx.beginPath(); ctx.arc(headX + 5, headY + 2, 12.5, -0.6, 1.7); ctx.fill();
  ctx.fillStyle = '#4c3a26';
  ctx.beginPath();
  ctx.ellipse(headX + 2, headY - 9, 27, 6.5, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(headX - 13, headY - 10);
  ctx.quadraticCurveTo(headX - 11, headY - 27, headX + 2, headY - 28);
  ctx.quadraticCurveTo(headX + 16, headY - 27, headX + 16, headY - 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(headX + 2, headY - 9, 27, 6.5, -0.06, Math.PI * 0.95, Math.PI * 1.75);
  ctx.stroke();

  // Arms reaching to the rod grip; hands stacked on the handle.
  const gripX = shoulderX + 44 + lean * 10;
  const gripY = shoulderY + 30;
  ctx.strokeStyle = cloth;
  ctx.lineWidth = 12.5;
  limb(ctx, shoulderX + 10, shoulderY + 4, shoulderX + 34, shoulderY + 30, gripX + 16, gripY - 4);
  limb(ctx, shoulderX + 2, shoulderY + 8, shoulderX + 22, shoulderY + 42, gripX - 2, gripY + 8);
  ctx.fillStyle = '#caa07e';
  ctx.beginPath(); ctx.arc(gripX + 16, gripY - 4, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(gripX - 2, gripY + 8, 6.5, 0, Math.PI * 2); ctx.fill();

  // The rod: cork handle, reel, then a tapering blank that bends toward
  // the fish. Bend is applied as curvature along the blank.
  const rodLen = 318;
  const dirX = Math.cos(rodAngle), dirY = Math.sin(rodAngle);
  const buttX = gripX - dirX * 34, buttY = gripY - dirY * 34;
  ctx.strokeStyle = '#8a6844';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(buttX, buttY); ctx.lineTo(gripX + dirX * 26, gripY + dirY * 26); ctx.stroke();
  // Reel under the grip.
  ctx.fillStyle = '#39434e';
  ctx.beginPath(); ctx.arc(gripX + dirX * 8 - dirY * -9, gripY + dirY * 8 + dirX * -9 + 10, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c8cfd6';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(gripX + dirX * 8, gripY + dirY * 8 + 10, 6, 0.4, 2.6); ctx.stroke();

  const bend = clamp(rodBend, 0, 1.25);
  const points = [];
  const SEG = 22;
  let px = gripX, py = gripY, ang = rodAngle;
  points.push({ x: px, y: py });
  for (let i = 1; i <= SEG; i++) {
    const u = i / SEG;
    // Curvature grows toward the tip, the way a real blank loads.
    ang += bend * 0.052 * (0.35 + u * 1.15);
    const step = rodLen / SEG;
    px += Math.cos(ang) * step;
    py += Math.sin(ang) * step;
    points.push({ x: px, y: py });
  }
  for (let i = 0; i < SEG; i++) {
    const u = i / SEG;
    ctx.strokeStyle = i % 5 === 4 ? '#d8dee6' : '#2e3d4d';
    ctx.lineWidth = lerp(4.6, 1.1, u);
    ctx.beginPath();
    ctx.moveTo(points[i].x, points[i].y);
    ctx.lineTo(points[i + 1].x, points[i + 1].y);
    ctx.stroke();
  }
  // Guide rings.
  ctx.strokeStyle = 'rgba(216,222,230,0.85)';
  ctx.lineWidth = 1.4;
  for (const idx of [6, 11, 16, 20, 22]) {
    const p = points[idx];
    ctx.beginPath(); ctx.arc(p.x, p.y + 3.5, 3.2 - idx * 0.06, 0, Math.PI * 2); ctx.stroke();
  }

  ctx.restore();
  return { tipX: points[SEG].x, tipY: points[SEG].y, gripX, gripY };
}

function limb(ctx, x0, y0, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(x1, y1, x2, y2);
  ctx.stroke();
}

function boot(ctx, x, feetY) {
  ctx.beginPath();
  ctx.moveTo(x - 7, feetY - 12);
  ctx.lineTo(x + 6, feetY - 12);
  ctx.lineTo(x + 15, feetY - 2);
  ctx.quadraticCurveTo(x + 16, feetY + 2, x + 10, feetY + 2);
  ctx.lineTo(x - 7, feetY + 2);
  ctx.closePath();
  ctx.fill();
}
