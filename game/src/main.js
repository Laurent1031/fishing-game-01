// Duskwater — a dusk-lake fishing game. Aim with the mouse, hold to charge
// a cast, release in the gold band, watch the bobber, strike on the plunge,
// then work the tension needle while the fish runs. Sell the creel, upgrade
// the gear, and chase the Moonfin that only rises at dusk.
//
// This module is the conductor: state machine, input, HUD and the frame
// loop. The lake, fish, angler, line, fight, shop and sounds each live in
// their own module.

import {
  BAITS, CREELS, LINES, RODS, SPOTS,
  clamp, creelValue, lerp, loadSave, mulberry32, phaseAt, sellCreel, storeSave,
} from './state.js';
import { SPECIES_BY_ID, drawFish, pickSpecies, rollFish } from './fish.js';
import { STAGE, drawDroplets, drawForeground, drawRipples, drawScene, roundRect } from './scene.js';
import { drawAngler } from './angler.js';
import { castLanding, castQuality, drawBiteMark, drawBobber, drawLine, drawPowerMeter, flightPoint } from './cast.js';
import { Fight, drawTensionBar } from './fight.js';
import { drawCatchCard, drawCoinPill, drawJournal, drawShop, drawToast } from './shop.js';
import { setMuted, sfx, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = STAGE.w;
canvas.height = STAGE.h;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? (Date.now() % 2147483647));
const rng = mulberry32(seed);

const save = loadSave();
setMuted(save.muted);

const game = {
  mode: 'aim',            // aim | charge | fly | wait | bite | fight | card
  overlay: null,          // null | shop | journal
  dayT: 0.40,
  time: 0,
  spotIdx: 0,
  baitId: 'worm',
  mouse: { x: 760, y: 520, down: false },
  power: 0,
  chargeDir: 1,
  castFrom: null,
  castTo: null,
  flyT: 0,
  bobber: null,
  waitTimer: 0,
  nibbleTimer: 0,
  nibbleDip: 0,
  biteTimer: 0,
  hooked: null,           // {fish, species}
  fight: null,
  card: null,             // {fish, species, isBest, t}
  toast: null,            // {text, t}
  ripples: [],
  droplets: [],
  shadows: [],
  buttons: [],
  shopRegions: [],
  hoverId: null,
  rodAngle: -0.62,
  rodBend: 0.06,
  lean: 0,
  reelSoundT: 0,
  birdTimer: 6,
  leap: null,             // cover-shot leaping fish
};

function spot() { return SPOTS[game.spotIdx]; }
function phase() { return phaseAt(game.dayT); }

function toast(text) { game.toast = { text, t: 0 }; }

function spawnRipple(x, y, maxR = 46) {
  game.ripples.push({ x, y, maxR, age: 0, life: 1.6 });
}
function spawnSplash(x, y, count = 22, power = 1) {
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (rng() - 0.5) * 1.5;
    const v = (60 + rng() * 190) * power;
    game.droplets.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      r: 1.4 + rng() * 2.6, age: 0, life: 0.55 + rng() * 0.4,
    });
  }
  spawnRipple(x, y, 40 + power * 34);
}

// Ambient fish shadows cruising under the surface.
function seedShadows() {
  game.shadows = Array.from({ length: 6 }, () => ({
    x: 480 + rng() * 720,
    y: 500 + rng() * 150,
    dir: rng() > 0.5 ? 1 : -1,
    speed: 14 + rng() * 26,
    len: 46 + rng() * 64,
    species: SPECIES_BY_ID[['perch', 'roach', 'bream', 'trout', 'carp'][Math.floor(rng() * 5)]],
    ph: rng() * Math.PI * 2,
  }));
}
seedShadows();

// ---------------------------------------------------------------- input

function toStage(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * STAGE.w,
    y: (event.clientY - rect.top) / rect.height * STAGE.h,
  };
}

canvas.addEventListener('pointermove', (e) => {
  const p = toStage(e);
  game.mouse.x = p.x;
  game.mouse.y = p.y;
  game.hoverId = hitButton(p)?.id ?? null;
});

canvas.addEventListener('pointerdown', (e) => {
  unlockAudio();
  const p = toStage(e);
  game.mouse.x = p.x; game.mouse.y = p.y;
  press(p);
});
window.addEventListener('pointerup', () => release());

function hitButton(p) {
  const all = game.overlay === 'shop' ? [...game.shopRegions, ...game.buttons] : game.buttons;
  return all.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) ?? null;
}

function press(p) {
  const button = hitButton(p);
  if (button) {
    handleButton(button.id);
    return;
  }
  if (game.overlay) return;
  game.mouse.down = true;
  actionDown();
}

function release() {
  if (!game.mouse.down) return;
  game.mouse.down = false;
  actionUp();
}

let spaceDown = false;
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  unlockAudio();
  const key = e.key.toLowerCase();
  if (key === 'tab' || key === 'b') { e.preventDefault(); toggleOverlay('shop'); }
  else if (key === 'j') toggleOverlay('journal');
  else if (key === 'escape') game.overlay = null;
  else if (key === 'm') toggleMute();
  else if (key === '1' || key === '2' || key === '3') setSpot(Number(key) - 1);
  else if (key === 'q') cycleBait();
  else if (key === ' ') {
    e.preventDefault();
    if (!spaceDown) { spaceDown = true; if (!game.overlay) actionDown(); }
  }
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ') { spaceDown = false; actionUp(); }
});

function toggleOverlay(name) {
  game.overlay = game.overlay === name ? null : name;
  sfx.uiClick();
}
function toggleMute() {
  save.muted = !save.muted;
  setMuted(save.muted);
  storeSave(save);
}
function setSpot(idx) {
  if (game.mode !== 'aim' && game.mode !== 'card') { toast('Reel in before moving spots'); return; }
  game.spotIdx = idx;
  game.mode = 'aim';
  game.card = null;
  sfx.uiClick();
  toast(`${SPOTS[idx].name} — ${SPOTS[idx].blurb}`);
}
function cycleBait() {
  const i = BAITS.findIndex((b) => b.id === game.baitId);
  game.baitId = BAITS[(i + 1) % BAITS.length].id;
  sfx.uiClick();
}

function handleButton(id) {
  if (id.startsWith('spot:')) setSpot(Number(id.slice(5)));
  else if (id.startsWith('bait:')) { game.baitId = id.slice(5); sfx.uiClick(); }
  else if (id === 'shop') toggleOverlay('shop');
  else if (id === 'journal') toggleOverlay('journal');
  else if (id === 'mute') toggleMute();
  else if (id === 'sell') {
    const value = sellCreel(save);
    storeSave(save);
    sfx.coin();
    toast(`Sold the creel for ${value}c`);
  } else if (id === 'rod' || id === 'line' || id === 'creel') {
    const ladder = { rod: RODS, line: LINES, creel: CREELS }[id];
    const next = ladder[save[id] + 1];
    if (next && save.coins >= next.price) {
      save.coins -= next.price;
      save[id] += 1;
      storeSave(save);
      sfx.buy();
      toast(`${next.name} — yours.`);
    } else sfx.denied();
  } else if (id.startsWith('buy:')) {
    const bait = BAITS.find((b) => b.id === id.slice(4));
    if (bait && save.coins >= bait.price * 5) {
      save.coins -= bait.price * 5;
      save.baitStock[bait.id] += 5;
      storeSave(save);
      sfx.buy();
    } else sfx.denied();
  }
}

// ------------------------------------------------------------ game flow

function actionDown() {
  if (game.mode === 'aim') startCharge();
  else if (game.mode === 'bite') strike();
  else if (game.mode === 'card') { game.card = null; game.mode = 'aim'; }
  // fight: holding is read directly from mouse/space state
}

function actionUp() {
  if (game.mode === 'charge') releaseCast();
}

function startCharge() {
  if (save.creelFish.length >= CREELS[save.creel].capacity) {
    toast('Creel is full — sell it in the shop [Tab]');
    sfx.denied();
    return;
  }
  if (save.baitStock[game.baitId] <= 0) {
    toast(`Out of ${BAITS.find((b) => b.id === game.baitId).name} — buy more [Tab]`);
    sfx.denied();
    return;
  }
  game.mode = 'charge';
  game.power = 0;
  game.chargeDir = 1;
}

function releaseCast() {
  const quality = castQuality(game.power);
  const landing = castLanding(game.power, RODS[save.rod].cast, game.mouse.x);
  game.castTo = landing;
  game.flyT = 0;
  game.mode = 'fly';
  game.castQuality = quality;
  if (game.baitId !== 'spoon') save.baitStock[game.baitId] -= 1;
  storeSave(save);
  sfx.castWhoosh();
}

function landCast() {
  game.bobber = { ...game.castTo };
  game.mode = 'wait';
  spawnSplash(game.bobber.x, game.bobber.y, 16, 0.7);
  sfx.splash(false);
  const qualityBonus = { sweet: 0.55, ok: 1, short: 1.5, over: 1.7 }[game.castQuality];
  const phaseBonus = { afternoon: 1.15, golden: 0.9, sunset: 0.8, dusk: 0.95 }[phase().key];
  game.waitTimer = (2.2 + rng() * 4.6) * qualityBonus * phaseBonus / spot().biteRate;
  game.nibbleTimer = 0.8 + rng() * 1.6;
  if (game.castQuality === 'sweet') toast('Perfect cast — right where they feed');
  else if (game.castQuality === 'over') toast('Overshot! The splash scared the shallows');
  else if (game.castQuality === 'short') toast('Short cast — mostly minnows here');
}

function beginBite() {
  const species = pickSpecies(
    { spot: spot().id, bait: game.baitId, phase: phase().key, rareBonus: spot().rareBonus },
    rng,
  );
  game.hooked = { species, fish: rollFish(species, rng) };
  game.mode = 'bite';
  game.biteTimer = species.rarity === 'legendary' || species.rarity === 'epic' ? 0.72 : 0.95;
  spawnSplash(game.bobber.x, game.bobber.y, 20, 0.9);
  sfx.bite();
}

function strike() {
  const { species, fish } = game.hooked;
  game.fight = new Fight(fish, species, {
    rodTolerance: RODS[save.rod].tolerance,
    lineStrength: LINES[save.line].strength,
  }, rng);
  game.mode = 'fight';
  spawnSplash(game.bobber.x, game.bobber.y, 30, 1.25);
  sfx.splash(true);
}

function endFight(result) {
  const { species, fish } = game.hooked;
  if (result === 'caught') {
    const record = { ...fish, phase: phase().name };
    save.creelFish.push(record);
    save.journal.push(record);
    save.totalCaught += 1;
    const isBest = !save.best || fish.kg > save.best.kg;
    if (isBest) save.best = record;
    storeSave(save);
    game.card = { fish, species, isBest, t: 0 };
    game.mode = 'card';
    spawnSplash(430, 610, 34, 1.3);
    sfx.caught(species.rarity);
  } else if (result === 'snapped') {
    if (game.baitId === 'spoon' && rng() < 0.5) {
      save.baitStock.spoon = Math.max(0, save.baitStock.spoon - 1);
      storeSave(save);
      toast('The line snapped — and took your spoon with it!');
    } else {
      toast(`The line snapped! The ${species.name} is gone.`);
    }
    sfx.snap();
    game.mode = 'aim';
  } else {
    toast(`It shook the hook free. A ${species.name}, by the feel of it.`);
    sfx.splash(false);
    game.mode = 'aim';
  }
  game.fight = null;
  game.hooked = null;
  game.bobber = null;
}

// ---------------------------------------------------------------- update

function update(dt) {
  game.time += dt;
  if (!shot) {
    game.dayT += dt / 260;
    if (game.dayT >= 1) {
      game.dayT -= 1;
      toast('A new afternoon on the lake');
    }
  }
  if (game.toast) {
    game.toast.t += dt;
    if (game.toast.t > 3.4) game.toast = null;
  }
  for (const r of game.ripples) r.age += dt;
  game.ripples = game.ripples.filter((r) => r.age < r.life);
  for (const d of game.droplets) {
    d.age += dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vy += 620 * dt;
  }
  game.droplets = game.droplets.filter((d) => d.age < d.life);
  for (const s of game.shadows) {
    s.x += s.dir * s.speed * dt;
    if (s.x > 1300) { s.x = 1300; s.dir = -1; }
    if (s.x < 430) { s.x = 430; s.dir = 1; }
  }
  game.nibbleDip = Math.max(0, game.nibbleDip - dt * 2.4);
  game.birdTimer -= dt;
  if (game.birdTimer <= 0) {
    game.birdTimer = 7 + rng() * 12;
    if (phase().key === 'afternoon' || phase().key === 'golden') sfx.birdChirp();
  }

  if (game.overlay || shot) return;

  switch (game.mode) {
    case 'charge': {
      game.power += game.chargeDir * dt / 1.05;
      if (game.power >= 1) { game.power = 1; game.chargeDir = -1; }
      if (game.power <= 0.04 && game.chargeDir < 0) game.chargeDir = 1;
      break;
    }
    case 'fly': {
      game.flyT += dt / 0.85;
      if (game.flyT >= 1) landCast();
      break;
    }
    case 'wait': {
      game.waitTimer -= dt;
      game.nibbleTimer -= dt;
      if (game.nibbleTimer <= 0 && game.waitTimer > 0.5) {
        game.nibbleTimer = 0.9 + rng() * 2.0;
        game.nibbleDip = 0.45;
        spawnRipple(game.bobber.x, game.bobber.y, 30);
        sfx.nibble();
      }
      if (rng() < dt * 0.25) spawnRipple(game.bobber.x, game.bobber.y, 34);
      if (game.waitTimer <= 0) beginBite();
      break;
    }
    case 'bite': {
      game.biteTimer -= dt;
      if (game.biteTimer <= 0) {
        toast('Too slow — it spat the hook and left');
        sfx.splash(false);
        game.hooked = null;
        game.bobber = null;
        game.mode = 'aim';
      }
      break;
    }
    case 'fight': {
      const reeling = game.mouse.down || spaceDown;
      const events = game.fight.update(dt, reeling);
      if (reeling) {
        game.reelSoundT -= dt;
        if (game.reelSoundT <= 0) { game.reelSoundT = 0.09; sfx.reelTick(); }
      }
      const fp = fightFishPos();
      if (game.fight.surging && rng() < dt * 7) {
        spawnSplash(fp.x, fp.surfaceY, 8, 0.7);
      }
      for (const ev of events) {
        if (ev === 'strain') sfx.strain();
        else if (ev === 'surge') spawnSplash(fp.x, fp.surfaceY, 14, 0.9);
        else endFight(ev);
      }
      break;
    }
    case 'card': {
      if (game.card) game.card.t += dt;
      break;
    }
    default:
      break;
  }
}

// Where the hooked fish is: from the bobber point toward the dock edge
// as the fight distance closes, thrashing near the surface on a surge.
function fightFishPos() {
  const f = game.fight;
  const startX = game.bobber?.x ?? 900;
  const startY = game.bobber?.y ?? 540;
  const x = lerp(452, startX, f.distance);
  const surfaceY = lerp(622, startY, f.distance);
  const depth = lerp(26, 74, f.distance) * (f.surging ? 0.45 : 1);
  return { x, y: surfaceY + depth, surfaceY };
}

// ----------------------------------------------------------------- draw

function draw() {
  const pal = drawScene(ctx, { dayT: game.dayT, time: game.time, spot: spot().id });

  // Ambient shadows under the surface.
  for (const s of game.shadows) {
    ctx.save();
    ctx.translate(s.x, s.y + Math.sin(game.time * 0.9 + s.ph) * 5);
    drawFish(ctx, s.species, s.len, {
      bend: Math.sin(game.time * 2.6 + s.ph) * 0.5,
      silhouette: true, alpha: 0.34, flip: s.dir < 0,
    });
    ctx.restore();
  }

  const deckY = drawForeground(ctx, { spot: spot().id, time: game.time, pal });

  // Rod pose follows the action.
  const pose = rodPose();
  game.rodAngle = lerp(game.rodAngle, pose.angle, 0.16);
  game.rodBend = lerp(game.rodBend, pose.bend, 0.20);
  game.lean = lerp(game.lean, pose.lean, 0.12);
  const { tipX, tipY } = drawAngler(ctx, {
    deckY, rodAngle: game.rodAngle, rodBend: game.rodBend,
    lean: game.lean, time: game.time, pal,
  });
  const tip = { x: tipX, y: tipY };

  drawAction(tip);
  drawRipples(ctx, game.ripples);
  drawDroplets(ctx, game.droplets);

  game.buttons = [];
  drawHud(pal);

  if (game.mode === 'charge') drawPowerMeter(ctx, 372, 560, game.power);
  if (game.mode === 'fight' && game.fight) drawTensionBar(ctx, game.fight);
  if (game.mode === 'card' && game.card) {
    drawCatchCard(ctx, game.card.fish, game.card.species, {
      creelCount: save.creelFish.length,
      capacity: CREELS[save.creel].capacity,
      time: game.card.t,
      isBest: game.card.isBest,
    });
  }
  if (game.toast) {
    const t = game.toast.t;
    const alpha = clamp(Math.min(t / 0.25, (3.4 - t) / 0.5), 0, 1);
    drawToast(ctx, game.toast.text, alpha);
  }
  if (game.overlay === 'shop') {
    game.shopRegions = drawShop(ctx, save, game.hoverId)
      .map((r) => ({ ...r, id: r.id === 'sell' ? 'sell' : r.id.startsWith('bait:') ? `buy:${r.id.slice(5)}` : r.id }));
  } else if (game.overlay === 'journal') {
    drawJournal(ctx, save);
    game.shopRegions = [];
  }
}

function rodPose() {
  switch (game.mode) {
    case 'charge': return { angle: -1.85 + game.power * 0.25, bend: 0.25 + game.power * 0.5, lean: -0.5 };
    case 'fly': return { angle: -0.35, bend: 0.30, lean: 0.7 };
    case 'wait': return { angle: -0.55, bend: 0.10 + game.nibbleDip * 0.12, lean: 0.15 };
    case 'bite': return { angle: -0.72, bend: 0.55, lean: 0.35 };
    case 'fight': {
      const f = game.fight;
      return {
        angle: -1.02 + f.tension * 0.18,
        bend: 0.25 + f.tension * 0.95,
        lean: -0.25 + f.tension * 0.55,
      };
    }
    case 'card': return { angle: -0.85, bend: 0.08, lean: 0.1 };
    default: {
      // Idle: rod tip drifts toward the mouse, inviting the cast.
      const aim = clamp((game.mouse.y - 520) / 700, -0.25, 0.25);
      return { angle: -0.66 + aim, bend: 0.07, lean: 0.05 };
    }
  }
}

function drawAction(tip) {
  if (game.mode === 'fly' && game.castTo) {
    const from = game.castFrom ?? tip;
    const p = flightPoint(from, game.castTo, clamp(game.flyT, 0, 1), 150 + game.power * 130);
    drawLine(ctx, tip, p, { slack: 0.25, tension: 0.2, time: game.time });
    drawBobber(ctx, p.x, p.y, { time: game.time });
    return;
  }
  if ((game.mode === 'wait' || game.mode === 'bite') && game.bobber) {
    const dip = game.mode === 'bite' ? 1 : game.nibbleDip;
    drawLine(ctx, tip, { x: game.bobber.x, y: game.bobber.y - 8 }, {
      slack: 0.55, tension: game.mode === 'bite' ? 0.55 : 0.08, time: game.time,
    });
    drawBobber(ctx, game.bobber.x, game.bobber.y, {
      dip, tilt: game.mode === 'bite' ? 0.5 : 0, time: game.time,
    });
    if (game.mode === 'bite') {
      const pulse = 1 + Math.sin(game.time * 18) * 0.14;
      drawBiteMark(ctx, game.bobber.x, game.bobber.y - 52, pulse);
    }
    return;
  }
  if (game.leap) {
    // Cover scene: a fish frozen mid-leap at the end of a tight line.
    const { species, x, y, angle } = game.leap;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    drawFish(ctx, species, 268, { bend: 0.65 });
    ctx.restore();
    drawLine(ctx, tip, { x: x + 112, y: y - 48 }, { slack: 0.04, tension: 0.85, time: game.time });
    return;
  }
  if (game.mode === 'fight' && game.fight && game.hooked) {
    const f = game.fight;
    const fp = fightFishPos();
    const species = game.hooked.species;
    const drawLen = clamp(90 + game.hooked.fish.cm * 2.0, 110, 300);
    // The fish, visible through the water, thrashing against the line.
    ctx.save();
    ctx.translate(fp.x, fp.y);
    ctx.rotate(Math.sin(game.time * 7) * 0.16 * (f.surging ? 1.6 : 0.7));
    drawFish(ctx, species, drawLen, {
      bend: Math.sin(game.time * (f.surging ? 13 : 8)) * 0.85,
      alpha: 0.92, flip: true,
    });
    ctx.restore();
    // A soft water sheen over the fish so it reads as submerged.
    const sheen = ctx.createRadialGradient(fp.x, fp.y, 10, fp.x, fp.y, drawLen * 0.62);
    sheen.addColorStop(0, 'rgba(70,130,165,0.22)');
    sheen.addColorStop(1, 'rgba(70,130,165,0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.ellipse(fp.x, fp.y, drawLen * 0.62, drawLen * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    drawLine(ctx, tip, { x: fp.x - drawLen * 0.42, y: fp.y - 6 }, {
      slack: 0.05, tension: clamp(f.tension, 0, 1), time: game.time,
    });
    if (f.surging) spawnRippleThrottled(fp.x, fp.surfaceY);
    return;
  }
  // Idle: line hangs from the tip with the bobber ready.
  const hang = { x: tip.x + 26, y: tip.y + 118 + Math.sin(game.time * 1.8) * 4 };
  drawLine(ctx, tip, hang, { slack: 0.12, tension: 0, time: game.time });
  drawBobber(ctx, hang.x, hang.y, { time: game.time });
}

let rippleThrottle = 0;
function spawnRippleThrottled(x, y) {
  if (game.time - rippleThrottle > 0.4) {
    rippleThrottle = game.time;
    spawnRipple(x, y, 52);
  }
}

// ------------------------------------------------------------------- HUD

function drawHud(pal) {
  // Title block, top left.
  ctx.save();
  ctx.textAlign = 'left';
  ctx.shadowColor = 'rgba(6,12,20,0.65)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#f9efD8';
  ctx.font = '700 40px Georgia, serif';
  ctx.fillText('DUSKWATER', 30, 54);
  ctx.font = 'italic 16.5px Georgia, serif';
  ctx.fillStyle = 'rgba(249,239,216,0.88)';
  ctx.fillText('a dusk-lake fishing game', 33, 80);
  ctx.shadowBlur = 0;

  // Day progress: a small arc from afternoon to dusk with a sun dot.
  const arcX = 52, arcY = 128, arcR = 34;
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(arcX, arcY, arcR, Math.PI, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffb84d';
  ctx.beginPath(); ctx.arc(arcX, arcY, arcR, Math.PI, Math.PI + game.dayT * Math.PI); ctx.stroke();
  const sunA = Math.PI + game.dayT * Math.PI;
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(arcX + Math.cos(sunA) * arcR, arcY + Math.sin(sunA) * arcR, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '700 17px Georgia, serif';
  ctx.fillStyle = '#f9efd8';
  ctx.fillText(phase().name, arcX + 48, arcY - 8);
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillStyle = 'rgba(249,239,216,0.78)';
  ctx.fillText(phase().key === 'dusk' ? 'The Moonfin rises now…' : 'Rare fish stir as light fades', arcX + 48, arcY + 14);

  // Coins and creel, top right.
  drawCoinPill(ctx, 1250, 44, save.coins);
  const creelText = `Creel ${save.creelFish.length}/${CREELS[save.creel].capacity} · ${creelValue(save)}c`;
  ctx.font = '700 17px Georgia, serif';
  const cw = ctx.measureText(creelText).width + 40;
  ctx.fillStyle = 'rgba(10,20,30,0.55)';
  roundRect(ctx, 1250 - cw, 74, cw, 36, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.4)';
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f7ecd2';
  ctx.fillText(creelText, 1250 - cw / 2, 97);
  ctx.restore();

  drawSpotAndBaitButtons();
  drawMenuButtons();
  drawHint();
}

function pillButton(id, x, y, w, h, label, { active = false, sub = null } = {}) {
  const hovered = game.hoverId === id;
  ctx.save();
  ctx.fillStyle = active
    ? 'rgba(255,184,77,0.88)'
    : hovered ? 'rgba(30,50,70,0.82)' : 'rgba(12,24,36,0.62)';
  roundRect(ctx, x, y, w, h, 13);
  ctx.fill();
  ctx.strokeStyle = active ? 'rgba(255,230,180,0.95)' : 'rgba(255,255,255,0.20)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = active ? '#2c1e0e' : '#f4ead2';
  ctx.font = '700 16.5px Georgia, serif';
  ctx.fillText(label, x + w / 2, y + (sub ? 22 : h / 2 + 6));
  if (sub) {
    ctx.font = '13px Georgia, serif';
    ctx.fillStyle = active ? 'rgba(44,30,14,0.8)' : 'rgba(244,234,210,0.72)';
    ctx.fillText(sub, x + w / 2, y + 40);
  }
  ctx.restore();
  game.buttons.push({ id, x, y, w, h });
}

function drawSpotAndBaitButtons() {
  // Spots, bottom left.
  let x = 24;
  SPOTS.forEach((s, i) => {
    pillButton(`spot:${i}`, x, 648, 128, 50, s.name, {
      active: game.spotIdx === i, sub: `key ${s.key}`,
    });
    x += 138;
  });
  // Baits above the spots.
  x = 24;
  for (const bait of BAITS) {
    pillButton(`bait:${bait.id}`, x, 590, 128, 50, bait.name, {
      active: game.baitId === bait.id, sub: `× ${save.baitStock[bait.id]} in tin`,
    });
    x += 138;
  }
}

function drawMenuButtons() {
  pillButton('shop', 1256 - 128, 648, 128, 50, 'Tackle Shop', { sub: 'Tab', active: game.overlay === 'shop' });
  pillButton('journal', 1256 - 266, 648, 128, 50, 'Journal', { sub: 'J', active: game.overlay === 'journal' });
  pillButton('mute', 1256 - 404, 648, 128, 50, save.muted ? 'Sound Off' : 'Sound On', { sub: 'M' });
}

function drawHint() {
  const hints = {
    aim: 'Hold mouse / Space to charge the cast — release in the gold band',
    charge: 'Release in the gold band for the feeding zone…',
    fly: '',
    wait: 'Watch the bobber… small dips are nibbles. Wait for the plunge.',
    bite: 'STRIKE! Click or press Space NOW!',
    fight: '',
    card: 'Click or press Space to fish on',
  };
  const text = game.overlay ? '' : hints[game.mode];
  if (!text) return;
  ctx.save();
  ctx.font = game.mode === 'bite' ? '900 25px Georgia, serif' : 'italic 17.5px Georgia, serif';
  const w = ctx.measureText(text).width + 48;
  ctx.fillStyle = game.mode === 'bite' ? 'rgba(120,34,16,0.72)' : 'rgba(10,20,30,0.52)';
  roundRect(ctx, 640 - w / 2, 104, w, 42, 21);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = game.mode === 'bite' ? '#ffe9a8' : 'rgba(247,236,210,0.94)';
  ctx.fillText(text, 640, 131);
  ctx.restore();
}

// ------------------------------------------------------- screenshot scenes
// ?shot=cover|fight|catch|shop stages a deterministic moment for the
// entry screenshots: same seed, same light, same fish, every time.

function stageShot(name) {
  game.time = 12.5;
  if (name === 'cover') {
    game.dayT = 0.66;
    game.spotIdx = 0;
    game.mode = 'fight';
    const species = SPECIES_BY_ID.trout;
    const fish = { speciesId: 'trout', cm: 44, kg: 1.12, price: 65, sizeT: 0.85 };
    game.hooked = { species, fish };
    game.bobber = { x: 880, y: 520 };
    game.fight = new Fight(fish, species, { rodTolerance: 1.18, lineStrength: 1.3 }, mulberry32(7));
    game.fight.tension = 0.66;
    game.fight.stamina = game.fight.maxStamina * 0.55;
    game.fight.surging = true;
    game.leap = { species, x: 872, y: 428, angle: -0.42 };
    game.rodAngle = -1.0; game.rodBend = 0.85; game.lean = 0.3;
    save.coins = 137;
    save.creelFish = [
      { speciesId: 'perch', cm: 28, kg: 0.44, price: 13, phase: 'Golden Hour' },
      { speciesId: 'bream', cm: 39, kg: 0.86, price: 29, phase: 'Golden Hour' },
      { speciesId: 'carp', cm: 52, kg: 1.64, price: 69, phase: 'Sunset' },
    ];
    for (let i = 0; i < 26; i++) {
      game.droplets.push({
        x: 872 + (rng() - 0.5) * 190, y: 500 + rng() * 40,
        vx: 0, vy: 0, r: 1.6 + rng() * 2.6, age: 0, life: 99,
      });
    }
    spawnRipple(872, 528, 90);
    spawnRipple(872, 528, 58);
  } else if (name === 'fight') {
    game.dayT = 0.78;
    game.spotIdx = 2;
    game.mode = 'fight';
    const species = SPECIES_BY_ID.sturgeon;
    const fish = { speciesId: 'sturgeon', cm: 112, kg: 4.1, price: 430, sizeT: 0.8 };
    game.hooked = { species, fish };
    game.bobber = { x: 940, y: 512 };
    game.fight = new Fight(fish, species, { rodTolerance: 1.18, lineStrength: 1.3 }, mulberry32(11));
    game.fight.tension = 0.905;
    game.fight.redTime = 0.55;
    game.fight.distance = 0.82;
    game.fight.stamina = game.fight.maxStamina * 0.72;
    game.fight.surging = true;
    game.rodAngle = -0.9; game.rodBend = 1.1; game.lean = 0.5;
    save.coins = 137;
    save.creelFish = [
      { speciesId: 'perch', cm: 28, kg: 0.44, price: 13, phase: 'Golden Hour' },
      { speciesId: 'bream', cm: 39, kg: 0.86, price: 29, phase: 'Golden Hour' },
      { speciesId: 'carp', cm: 52, kg: 1.64, price: 69, phase: 'Sunset' },
    ];
    spawnRipple(930, 522, 84);
    for (let i = 0; i < 20; i++) {
      game.droplets.push({
        x: 930 + (rng() - 0.5) * 220, y: 492 + rng() * 36,
        vx: 0, vy: 0, r: 1.5 + rng() * 2.4, age: 0, life: 99,
      });
    }
  } else if (name === 'catch') {
    game.dayT = 0.58;
    game.spotIdx = 1;
    game.mode = 'card';
    const species = SPECIES_BY_ID.koi;
    const fish = { speciesId: 'koi', cm: 54, kg: 1.42, price: 213, sizeT: 0.82 };
    game.card = { fish, species, isBest: true, t: 0.6 };
    save.coins = 137;
    save.creelFish = [
      { speciesId: 'perch', cm: 28, kg: 0.44, price: 13, phase: 'Golden Hour' },
      { speciesId: 'bream', cm: 39, kg: 0.86, price: 29, phase: 'Golden Hour' },
      { speciesId: 'carp', cm: 52, kg: 1.64, price: 69, phase: 'Sunset' },
      { ...fish, phase: 'Sunset' },
    ];
    game.rodAngle = -0.8; game.rodBend = 0.12; game.lean = 0.12;
    spawnRipple(560, 606, 70);
  } else if (name === 'shop') {
    game.dayT = 0.62;
    game.spotIdx = 0;
    game.mode = 'aim';
    game.overlay = 'shop';
    save.coins = 214;
    save.rod = 1; save.line = 1; save.creel = 0;
    save.baitStock = { worm: 9, corn: 6, spoon: 3 };
    save.creelFish = [
      { speciesId: 'perch', cm: 28, kg: 0.44, price: 13, phase: 'Golden Hour' },
      { speciesId: 'bream', cm: 39, kg: 0.86, price: 29, phase: 'Golden Hour' },
      { speciesId: 'carp', cm: 52, kg: 1.64, price: 69, phase: 'Sunset' },
      { speciesId: 'trout', cm: 41, kg: 0.98, price: 57, phase: 'Sunset' },
    ];
    game.hoverId = 'sell';
  }
}

if (shot) stageShot(shot);

// ------------------------------------------------------------------ loop

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(shot ? dt * 0.25 : dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
