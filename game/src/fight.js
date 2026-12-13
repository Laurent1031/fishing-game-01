// Duskwater — the fight. Hooking is only half the game: hold to reel,
// release to give line, and keep the tension needle in the green while
// the fish surges. Red for too long snaps the line; slack for too long
// lets the hook fall out. The fish tires faster when you work it in
// the green, so patience beats panic.

import { clamp, lerp } from './state.js';
import { roundRectPath } from './cast.js';

export class Fight {
  constructor(fish, species, { rodTolerance, lineStrength }, rng) {
    this.fish = fish;
    this.species = species;
    this.rodTolerance = rodTolerance;
    this.lineStrength = lineStrength;
    this.rng = rng;
    this.tension = 0.42;          // 0 slack .. 1 snapping
    this.stamina = species.stamina * (0.8 + fish.sizeT * 0.7);
    this.maxStamina = this.stamina;
    this.distance = 1;            // 1 far .. 0 at the dock
    this.redTime = 0;             // seconds spent in the red
    this.slackTime = 0;           // seconds spent near-slack
    this.surge = 0;               // current surge strength 0..1
    this.surgeTimer = 0.7 + rng() * 0.8;
    this.surging = false;
    this.time = 0;
    this.done = null;             // 'caught' | 'snapped' | 'escaped'
  }

  // reeling: player holding. Returns events for sound/visuals.
  update(dt, reeling) {
    if (this.done) return [];
    const events = [];
    this.time += dt;

    // Surge cycle: the fish rests, then runs. Stronger fish run harder
    // and more often; a tired fish barely runs at all.
    this.surgeTimer -= dt;
    const tired = 1 - this.stamina / this.maxStamina;
    if (this.surgeTimer <= 0) {
      this.surging = !this.surging;
      if (this.surging) {
        this.surgeTimer = (0.55 + this.rng() * 0.75) * (1 - tired * 0.35);
        events.push('surge');
      } else {
        this.surgeTimer = (0.8 + this.rng() * 1.1) * (0.7 + tired * 0.7);
      }
    }
    const surgeTarget = this.surging
      ? clamp(this.species.power * (0.55 + this.fish.sizeT * 0.5) * (1 - tired * 0.55), 0, 1.15)
      : 0.08;
    this.surge = lerp(this.surge, surgeTarget, 1 - Math.pow(0.02, dt));

    // Tension physics: reeling winds it up, the fish's run winds it up,
    // giving line lets it fall. Better rods forgive a wider band.
    const reelRate = reeling ? 0.62 : -0.85;
    const fishRate = this.surge * 0.52 * this.species.power / this.lineStrength;
    const settle = (0.30 - this.tension) * 0.55;
    this.tension = clamp(this.tension + (reelRate + fishRate + settle) * dt, 0, 1.12);

    // Distance: reeling in the green pulls the fish closer; a surge
    // while you hold on drags line back out.
    if (reeling && this.tension < 0.92) {
      this.distance -= dt * 0.16 * (1.15 - this.surge * 0.7);
    }
    if (this.surging && reeling) this.distance += dt * 0.05 * this.surge;
    if (!reeling && this.surging) this.distance += dt * 0.10 * this.surge;
    this.distance = clamp(this.distance, 0, 1);

    // Stamina drains when worked under load, fastest in the green band.
    const inGreen = this.tension >= 0.38 && this.tension <= 0.78;
    const drain = (reeling ? 0.16 : 0.05) * (inGreen ? 1.9 : 1) * (0.7 + this.tension * 0.6);
    this.stamina = Math.max(0, this.stamina - drain * dt);

    // Danger clocks, softened by gear.
    const redLine = 0.86 + (this.rodTolerance - 1) * 0.10;
    if (this.tension > redLine) {
      this.redTime += dt;
      if (this.redTime > 0.25) events.push('strain');
      if (this.redTime >= 1.15 * this.lineStrength) {
        this.done = 'snapped';
        events.push('snapped');
      }
    } else {
      this.redTime = Math.max(0, this.redTime - dt * 1.6);
    }
    if (this.tension < 0.16 && this.surge < 0.35) {
      this.slackTime += dt;
      if (this.slackTime >= 1.2) {
        this.done = 'escaped';
        events.push('escaped');
      }
    } else {
      this.slackTime = Math.max(0, this.slackTime - dt * 0.5);
    }

    if (!this.done && (this.stamina <= 0 || this.distance <= 0.02)) {
      this.done = 'caught';
      events.push('caught');
    }
    return events;
  }

  get staminaFrac() { return clamp(this.stamina / this.maxStamina, 0, 1); }
  get inGreen() { return this.tension >= 0.38 && this.tension <= 0.78; }
  get inRed() { return this.tension > 0.86; }
}

// The tension gauge: a horizontal bar with slack / green / red zones, a
// needle, the fish's stamina underneath, and plain instructions.
export function drawTensionBar(ctx, fight, { x = 640, y = 178, w = 560 } = {}) {
  const h = 26;
  const left = x - w / 2;
  ctx.save();
  // Glass backing.
  ctx.fillStyle = 'rgba(10,20,30,0.58)';
  roundRectPath(ctx, left - 16, y - 44, w + 32, 104, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = '700 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4ead2';
  ctx.fillText('LINE TENSION', left, y - 18);
  ctx.textAlign = 'right';
  ctx.fillStyle = fight.surging ? '#ffb84d' : 'rgba(244,234,210,0.75)';
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillText(fight.surging ? 'It runs — give line!' : 'Hold to reel · release to give line', left + w, y - 18);

  // Zones.
  const zones = [
    [0, 0.13, '#5a7d9b', 'SLACK'],
    [0.13, 0.38, '#8fb3a4', ''],
    [0.38, 0.78, '#57b96a', 'SWEET'],
    [0.78, 0.86, '#e8b23e', ''],
    [0.86, 1, '#e23b2e', 'SNAP'],
  ];
  for (const [a, b, color, label] of zones) {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.88;
    const zx = left + a * w, zw = (b - a) * w;
    roundRectPath(ctx, zx + 1, y, zw - 2, h, 6);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (label) {
      ctx.font = '700 11px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(10,20,26,0.85)';
      ctx.fillText(label, zx + zw / 2, y + h / 2 + 4);
    }
  }

  // Danger fill creeping from the red end while the clock runs.
  if (fight.redTime > 0.05) {
    ctx.fillStyle = 'rgba(255,60,40,0.45)';
    const dw = clamp(fight.redTime / 1.15, 0, 1) * w * 0.14;
    roundRectPath(ctx, left + w - dw, y - 5, dw, h + 10, 7);
    ctx.fill();
  }

  // Needle.
  const nx = left + clamp(fight.tension, 0, 1) * w;
  ctx.fillStyle = '#fff8ea';
  ctx.strokeStyle = 'rgba(10,20,26,0.7)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(nx, y - 8);
  ctx.lineTo(nx - 8, y - 20);
  ctx.lineTo(nx + 8, y - 20);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillRect(nx - 2, y - 6, 4, h + 12);

  // Fish stamina.
  const sy = y + h + 12;
  ctx.font = '700 12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(244,234,210,0.85)';
  ctx.fillText('FISH STAMINA', left, sy + 11);
  const barX = left + 118, barW = w - 118;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRectPath(ctx, barX, sy, barW, 12, 6); ctx.fill();
  const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  grad.addColorStop(0, '#e8763a');
  grad.addColorStop(1, '#ffd23e');
  ctx.fillStyle = grad;
  if (fight.staminaFrac > 0.01) {
    roundRectPath(ctx, barX, sy, barW * fight.staminaFrac, 12, 6); ctx.fill();
  }
  ctx.restore();
}
