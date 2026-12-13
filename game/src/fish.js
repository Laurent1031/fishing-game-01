// Duskwater — the fish. Twelve species, each with its own body plan, paint,
// temper and price. The same painter draws the underwater shadow you watch
// while waiting and the prize held up on the catch card, so what you hook
// is what you see.

import { clamp, lerp } from './state.js';

export const RARITY = {
  common: { label: 'Common', color: '#b8c7c9', stars: 1 },
  uncommon: { label: 'Uncommon', color: '#7fd08c', stars: 2 },
  rare: { label: 'Rare', color: '#5fb6e8', stars: 3 },
  epic: { label: 'Epic', color: '#c792ea', stars: 4 },
  legendary: { label: 'Legendary', color: '#ffb84d', stars: 5 },
};

// body: length-to-depth plan; pattern: how the flank is painted.
// power: how hard it fights; stamina: how long the fight lasts.
// spots/phases/baits: preference weights (missing = neutral 1, 0 = never).
export const SPECIES = [
  {
    id: 'sunfish', name: 'Ember Sunfish', rarity: 'common',
    cm: [12, 24], kgPerCm: 0.011, pricePerKg: 26, power: 0.35, stamina: 0.5,
    body: { depth: 0.62, tail: 0.30, snout: 0.5 }, pattern: 'bands',
    colors: { back: '#7a4a2b', flank: '#e08a3c', belly: '#f6d9a8', fin: '#c96a2e', mark: '#8a3b1e' },
    spots: { dock: 3, reeds: 2, raft: 0.4 }, baits: { worm: 2, corn: 1.4, spoon: 0.3 },
  },
  {
    id: 'perch', name: 'Striped Perch', rarity: 'common',
    cm: [16, 34], kgPerCm: 0.014, pricePerKg: 30, power: 0.5, stamina: 0.65,
    body: { depth: 0.42, tail: 0.30, snout: 0.7 }, pattern: 'stripes',
    colors: { back: '#4d6338', flank: '#9db36a', belly: '#eef0d2', fin: '#d97742', mark: '#33482a' },
    spots: { dock: 3, reeds: 1.6, raft: 0.8 }, baits: { worm: 2, spoon: 1.2 },
  },
  {
    id: 'roach', name: 'Silver Roach', rarity: 'common',
    cm: [14, 30], kgPerCm: 0.010, pricePerKg: 22, power: 0.4, stamina: 0.55,
    body: { depth: 0.36, tail: 0.32, snout: 0.6 }, pattern: 'plain',
    colors: { back: '#5d707c', flank: '#b9cdd4', belly: '#f2f6f4', fin: '#c2543a', mark: '#7d97a3' },
    spots: { dock: 2.4, reeds: 2, raft: 0.6 }, baits: { worm: 1.8, corn: 1.8, spoon: 0.2 },
  },
  {
    id: 'bream', name: 'Bronze Bream', rarity: 'uncommon',
    cm: [26, 48], kgPerCm: 0.020, pricePerKg: 34, power: 0.62, stamina: 0.9,
    body: { depth: 0.58, tail: 0.28, snout: 0.45 }, pattern: 'scales',
    colors: { back: '#5c4a26', flank: '#b08d4f', belly: '#e8d5a8', fin: '#7a5c2e', mark: '#8a6c38' },
    spots: { dock: 1.2, reeds: 2.2, raft: 1.2 }, baits: { corn: 3, worm: 1.2 },
  },
  {
    id: 'trout', name: 'Dusk Trout', rarity: 'uncommon',
    cm: [24, 46], kgPerCm: 0.016, pricePerKg: 58, power: 0.85, stamina: 0.95,
    body: { depth: 0.34, tail: 0.30, snout: 0.85 }, pattern: 'spots',
    colors: { back: '#3f5a52', flank: '#8fb3a4', belly: '#f3e3d3', fin: '#d98a5a', mark: '#2e443d' },
    spots: { dock: 0.5, reeds: 1.4, raft: 2.2 }, phases: { golden: 1.6, sunset: 2, dusk: 1.4 },
    baits: { spoon: 2.2, worm: 1 },
  },
  {
    id: 'carp', name: 'Golden Carp', rarity: 'uncommon',
    cm: [34, 66], kgPerCm: 0.028, pricePerKg: 42, power: 0.95, stamina: 1.3,
    body: { depth: 0.46, tail: 0.34, snout: 0.55 }, pattern: 'scales',
    colors: { back: '#8a6420', flank: '#d9a83e', belly: '#f7e3ae', fin: '#b57e26', mark: '#a87c2a' },
    spots: { dock: 1, reeds: 2.4, raft: 1 }, baits: { corn: 3.2, worm: 0.8, spoon: 0.1 },
  },
  {
    id: 'pike', name: 'Reed Pike', rarity: 'rare',
    cm: [42, 84], kgPerCm: 0.018, pricePerKg: 66, power: 1.25, stamina: 1.15,
    body: { depth: 0.26, tail: 0.30, snout: 1.25 }, pattern: 'spots',
    colors: { back: '#3c5231', flank: '#7d9b57', belly: '#e6ecc9', fin: '#5c7a3e', mark: '#d8e6b0' },
    spots: { dock: 0.2, reeds: 3, raft: 0.8 }, phases: { sunset: 1.5, dusk: 1.3 },
    baits: { spoon: 3, worm: 0.5, corn: 0 },
  },
  {
    id: 'catfish', name: 'Mud Catfish', rarity: 'rare',
    cm: [44, 92], kgPerCm: 0.030, pricePerKg: 52, power: 1.35, stamina: 1.6,
    body: { depth: 0.38, tail: 0.36, snout: 0.8 }, pattern: 'plain',
    colors: { back: '#3a3f4a', flank: '#5d6675', belly: '#c9cdd4', fin: '#464e5c', mark: '#2c3038' },
    spots: { dock: 0.4, reeds: 1.2, raft: 2.6 }, phases: { dusk: 2.2, sunset: 1.4, afternoon: 0.4 },
    baits: { worm: 2.4, corn: 0.6 },
  },
  {
    id: 'sturgeon', name: 'Lake Sturgeon', rarity: 'epic',
    cm: [70, 130], kgPerCm: 0.034, pricePerKg: 96, power: 1.7, stamina: 2.1,
    body: { depth: 0.30, tail: 0.40, snout: 1.1 }, pattern: 'plates',
    colors: { back: '#4a4f45', flank: '#8a8f7d', belly: '#e3e0cd', fin: '#5d6252', mark: '#d8d2b8' },
    spots: { dock: 0, reeds: 0.25, raft: 2.4 }, phases: { dusk: 1.8, sunset: 1.2, afternoon: 0.3 },
    baits: { worm: 1.6, spoon: 0.8, corn: 0.4 },
  },
  {
    id: 'koi', name: 'Lantern Koi', rarity: 'epic',
    cm: [36, 62], kgPerCm: 0.024, pricePerKg: 150, power: 1.05, stamina: 1.25,
    body: { depth: 0.44, tail: 0.42, snout: 0.55 }, pattern: 'patches',
    colors: { back: '#e8e2d4', flank: '#f6f0e2', belly: '#fffaf0', fin: '#e8763a', mark: '#d94f2e' },
    spots: { dock: 0.5, reeds: 1.8, raft: 0.7 }, phases: { golden: 1.8, sunset: 1.6 },
    baits: { corn: 2.4, worm: 0.7 },
  },
  {
    id: 'eel', name: 'Glass Eel', rarity: 'rare',
    cm: [48, 96], kgPerCm: 0.008, pricePerKg: 88, power: 1.15, stamina: 1.45,
    body: { depth: 0.16, tail: 0.22, snout: 0.9 }, pattern: 'plain',
    colors: { back: '#5a6e63', flank: '#a8c4b2', belly: '#eef4e8', fin: '#7d9b8a', mark: '#48604f' },
    spots: { dock: 0.3, reeds: 1.6, raft: 1.8 }, phases: { dusk: 2.4, afternoon: 0.2 },
    baits: { worm: 2.6, spoon: 0.4 },
  },
  {
    id: 'moonfish', name: 'Moonfin', rarity: 'legendary',
    cm: [40, 72], kgPerCm: 0.020, pricePerKg: 320, power: 1.9, stamina: 2.4,
    body: { depth: 0.52, tail: 0.55, snout: 0.6 }, pattern: 'glow',
    colors: { back: '#2e3a6e', flank: '#5a6fc0', belly: '#dfe6ff', fin: '#9db4ff', mark: '#ffe9a8' },
    spots: { dock: 0, reeds: 0.3, raft: 1.6 }, phases: { dusk: 4, sunset: 0.6, afternoon: 0, golden: 0 },
    baits: { spoon: 2.6, worm: 0.4, corn: 0 },
  },
];

export const SPECIES_BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

const RARITY_WEIGHT = { common: 46, uncommon: 26, rare: 13, epic: 5, legendary: 0.55 };

// Weighted pick: rarity base rate, bent by spot, phase, bait and the
// spot's rare bonus (deep water and dusk are where legends live).
export function pickSpecies({ spot, bait, phase, rareBonus = 0 }, rng) {
  let total = 0;
  const weights = SPECIES.map((s) => {
    let w = RARITY_WEIGHT[s.rarity];
    w *= s.spots?.[spot] ?? 1;
    w *= s.phases?.[phase] ?? 1;
    w *= s.baits?.[bait] ?? 1;
    if (s.rarity === 'rare') w *= 1 + rareBonus * 0.5;
    if (s.rarity === 'epic') w *= 1 + rareBonus * 0.8;
    if (s.rarity === 'legendary') w *= 1 + rareBonus * 1.6;
    total += w;
    return w;
  });
  let roll = rng() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

// Roll one individual fish: size skews small, price follows weight with a
// trophy premium for the top of the size range.
export function rollFish(species, rng) {
  const t = Math.pow(rng(), 1.35);
  const cm = Math.round(lerp(species.cm[0], species.cm[1], t) * 10) / 10;
  const kg = Math.round(cm * species.kgPerCm * (0.85 + rng() * 0.4) * 100) / 100;
  const trophy = 1 + Math.max(0, t - 0.8) * 2.2;
  const price = Math.max(1, Math.round(kg * species.pricePerKg * trophy));
  return { speciesId: species.id, cm, kg, price, sizeT: t };
}

// Draw a fish centred at (0,0), head pointing +x, `len` pixels nose-to-tail.
// bend: -1..1 body curve while swimming/fighting; silhouette: flat shadow.
export function drawFish(ctx, species, len, { bend = 0, silhouette = false, alpha = 1, flip = false } = {}) {
  const { depth, tail, snout } = species.body;
  const L = len;
  const H = L * depth;
  const c = species.colors;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (flip) ctx.scale(-1, 1);

  // Spine points from tail joint to nose, bowed by `bend`.
  const spine = [];
  const N = 14;
  for (let i = 0; i <= N; i++) {
    const u = i / N;                       // 0 tail joint -> 1 nose
    const x = lerp(-L * (0.5 - tail * 0.5), L * 0.5, u);
    const y = Math.sin(u * Math.PI * 0.9) * bend * H * 0.55 * (1 - u * 0.55);
    spine.push({ x, y, u });
  }
  const halfAt = (u) => {
    // Deepest a third back from the head, tapering to a narrow tail joint.
    const profile = Math.sin(Math.pow(u, 0.72) * Math.PI * 0.92);
    return (H / 2) * clamp(profile, 0.06, 1) * (u > 0.92 ? lerp(1, 0.45, (u - 0.92) / 0.08) : 1);
  };

  const bodyPath = () => {
    ctx.beginPath();
    spine.forEach((p, i) => {
      const y = p.y - halfAt(p.u);
      if (i === 0) ctx.moveTo(p.x, y); else ctx.lineTo(p.x, y);
    });
    for (let i = N; i >= 0; i--) {
      const p = spine[i];
      ctx.lineTo(p.x, p.y + halfAt(p.u) * 0.92);
    }
    ctx.closePath();
  };

  // Tail fin: a forked fan behind the tail joint, sweeping with the bend.
  const joint = spine[0];
  const tailLen = L * tail;
  const tailH = Math.min(H * 0.58, L * 0.21);
  const sweep = bend * tailH * 1.1;
  ctx.fillStyle = silhouette ? '#16242e' : c.fin;
  ctx.beginPath();
  ctx.moveTo(joint.x + 2, joint.y - halfAt(0));
  ctx.quadraticCurveTo(joint.x - tailLen * 0.7, joint.y - tailH * 0.9 + sweep * 0.4, joint.x - tailLen, joint.y - tailH + sweep);
  ctx.quadraticCurveTo(joint.x - tailLen * 0.62, joint.y + sweep * 0.7, joint.x - tailLen, joint.y + tailH + sweep);
  ctx.quadraticCurveTo(joint.x - tailLen * 0.7, joint.y + tailH * 0.9 + sweep * 0.4, joint.x + 2, joint.y + halfAt(0));
  ctx.closePath();
  ctx.fill();

  // Body with a back-to-belly gradient.
  bodyPath();
  if (silhouette) {
    ctx.fillStyle = '#16242e';
  } else {
    const g = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
    g.addColorStop(0, c.back);
    g.addColorStop(0.45, c.flank);
    g.addColorStop(1, c.belly);
    ctx.fillStyle = g;
  }
  ctx.fill();

  if (!silhouette) {
    ctx.save();
    bodyPath();
    ctx.clip();
    paintPattern(ctx, species, spine, halfAt, L, H);
    // Sheen along the flank.
    const sheen = ctx.createLinearGradient(0, -H * 0.4, 0, H * 0.25);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.20)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(-L / 2, -H / 2, L, H);
    ctx.restore();
  }

  // Dorsal fin along the back.
  ctx.fillStyle = silhouette ? '#16242e' : c.fin;
  ctx.globalAlpha = alpha * (silhouette ? 1 : 0.85);
  ctx.beginPath();
  const d0 = spine[4], d1 = spine[9];
  ctx.moveTo(d0.x, d0.y - halfAt(d0.u) + 1);
  ctx.quadraticCurveTo((d0.x + d1.x) / 2, Math.min(d0.y, d1.y) - Math.min(H * 0.72, L * 0.20), d1.x, d1.y - halfAt(d1.u) + 1);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = alpha;

  if (!silhouette) {
    // Pectoral fin, gill curve, eye, mouth.
    const gill = spine[11];
    ctx.fillStyle = c.fin;
    ctx.beginPath();
    ctx.moveTo(gill.x - L * 0.03, gill.y + H * 0.08);
    ctx.quadraticCurveTo(gill.x - L * 0.16, gill.y + H * 0.42, gill.x - L * 0.05, gill.y + H * 0.44);
    ctx.quadraticCurveTo(gill.x + L * 0.02, gill.y + H * 0.24, gill.x - L * 0.03, gill.y + H * 0.08);
    ctx.fill();

    ctx.strokeStyle = 'rgba(20,30,35,0.35)';
    ctx.lineWidth = Math.max(1, L * 0.012);
    ctx.beginPath();
    ctx.arc(gill.x + L * 0.06, gill.y, H * 0.42, -1.15, 1.15);
    ctx.stroke();

    const eyeX = L * 0.5 - L * 0.10 * snout - L * 0.03;
    const eyeY = spine[N - 1].y - H * 0.10;
    ctx.fillStyle = '#fff8ea';
    ctx.beginPath(); ctx.arc(eyeX, eyeY, Math.max(1.4, L * 0.023), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#14202a';
    ctx.beginPath(); ctx.arc(eyeX + L * 0.005, eyeY, Math.max(0.9, L * 0.014), 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = 'rgba(20,30,35,0.55)';
    ctx.lineWidth = Math.max(1, L * 0.010);
    ctx.beginPath();
    ctx.moveTo(L * 0.5 - L * 0.015, spine[N].y + H * 0.05);
    ctx.quadraticCurveTo(L * 0.5 - L * 0.07, spine[N].y + H * 0.13, L * 0.5 - L * 0.12 * snout, spine[N].y + H * 0.10);
    ctx.stroke();

    if (species.id === 'catfish') {
      ctx.strokeStyle = 'rgba(230,235,240,0.75)';
      ctx.lineWidth = Math.max(1, L * 0.008);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(L * 0.47, spine[N].y + s * H * 0.08);
        ctx.quadraticCurveTo(L * 0.58, spine[N].y + s * H * 0.30, L * 0.52, spine[N].y + s * H * 0.52);
        ctx.stroke();
      }
    }
    if (species.pattern === 'glow') {
      ctx.save();
      ctx.shadowColor = 'rgba(255,233,168,0.9)';
      ctx.shadowBlur = L * 0.10;
      ctx.fillStyle = 'rgba(255,240,190,0.85)';
      for (let i = 0; i < 7; i++) {
        const p = spine[2 + i * 2];
        ctx.beginPath();
        ctx.arc(p.x, p.y - halfAt(p.u) * 0.25, Math.max(1.2, L * 0.016), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  ctx.restore();
}

function paintPattern(ctx, species, spine, halfAt, L, H) {
  const c = species.colors;
  ctx.fillStyle = c.mark;
  switch (species.pattern) {
    case 'stripes':
    case 'bands': {
      const count = species.pattern === 'stripes' ? 6 : 4;
      ctx.globalAlpha = 0.55;
      for (let i = 0; i < count; i++) {
        const p = spine[2 + Math.round((i / count) * 10)];
        const w = L * (species.pattern === 'stripes' ? 0.035 : 0.07);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, w, halfAt(p.u) * 1.02, 0.18, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'spots': {
      ctx.globalAlpha = 0.6;
      // Deterministic pseudo-random spots so the fish does not shimmer.
      let seed = species.id.length * 7919;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      for (let i = 0; i < 46; i++) {
        const p = spine[1 + Math.floor(rnd() * 12)];
        const y = p.y + (rnd() - 0.62) * halfAt(p.u) * 1.5;
        ctx.beginPath();
        ctx.arc(p.x + (rnd() - 0.5) * L * 0.05, y, Math.max(0.8, L * 0.011 * (0.6 + rnd())), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'scales': {
      ctx.strokeStyle = c.mark;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = Math.max(0.7, L * 0.006);
      const r = L * 0.045;
      for (let row = -3; row <= 3; row++) {
        for (let col = 0; col < 12; col++) {
          const x = -L * 0.34 + col * r * 1.15 + (row % 2) * r * 0.5;
          const y = row * r * 0.95;
          ctx.beginPath();
          ctx.arc(x, y, r, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'patches': {
      ctx.globalAlpha = 0.9;
      const blobs = [[-0.28, -0.10, 0.16], [-0.02, 0.08, 0.20], [0.24, -0.14, 0.15], [0.38, 0.10, 0.10]];
      for (const [fx, fy, fr] of blobs) {
        ctx.beginPath();
        ctx.ellipse(fx * L, fy * H, fr * L * 0.62, fr * H * 1.15, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'plates': {
      ctx.globalAlpha = 0.55;
      for (let i = 0; i < 9; i++) {
        const p = spine[2 + i];
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - halfAt(p.u) * 0.55, L * 0.013, H * 0.065, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + halfAt(p.u) * 0.25, L * 0.011, H * 0.05, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }
    default:
      break;
  }
}
