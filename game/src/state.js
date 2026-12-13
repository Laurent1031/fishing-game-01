// Duskwater — shared state: seeded randomness, the three fishing spots,
// baits, upgrade ladders and the persistent save (coins, creel, journal).
// Everything the HUD, shop and journal draw reads from this one object.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SPOTS = [
  {
    id: 'dock', name: 'Old Dock', key: '1',
    blurb: 'Steady bites off the planks. Perch and sunfish all day.',
    biteRate: 1.0, depth: 0.45, rareBonus: 0,
  },
  {
    id: 'reeds', name: 'Reed Bay', key: '2',
    blurb: 'Shy fish hide in the reeds. Slower, but the pike hunt here.',
    biteRate: 0.78, depth: 0.3, rareBonus: 0.6,
  },
  {
    id: 'raft', name: 'Deep Raft', key: '3',
    blurb: 'Cold deep water. Long waits, heavy fish, dusk legends.',
    biteRate: 0.62, depth: 0.85, rareBonus: 1.4,
  },
];

export const BAITS = [
  { id: 'worm', name: 'Worm', price: 2, blurb: 'Everyone eats a worm. Reliable, ordinary.' },
  { id: 'corn', name: 'Sweet Corn', price: 5, blurb: 'Carp and bream cannot resist it.' },
  { id: 'spoon', name: 'Silver Spoon', price: 9, blurb: 'A flashing lure for hunters and rarities.' },
];

// Upgrade ladders: index 0 is what you start with; shop sells the next rung.
export const RODS = [
  { name: 'Bamboo Pole', cast: 0.72, tolerance: 1.0, price: 0 },
  { name: 'Fibreglass Rod', cast: 0.85, tolerance: 1.18, price: 60 },
  { name: 'Carbon Rod', cast: 0.96, tolerance: 1.38, price: 160 },
  { name: 'Duskwater Master Rod', cast: 1.08, tolerance: 1.65, price: 420 },
];

export const LINES = [
  { name: 'Cotton Line', strength: 1.0, price: 0 },
  { name: 'Braided Line', strength: 1.3, price: 45 },
  { name: 'Fluorocarbon Line', strength: 1.65, price: 130 },
  { name: 'Titanium Leader', strength: 2.1, price: 340 },
];

export const CREELS = [
  { name: 'Wicker Creel', capacity: 6, price: 0 },
  { name: 'Canvas Creel', capacity: 10, price: 50 },
  { name: 'Cold-Box Creel', capacity: 16, price: 140 },
  { name: 'Harbour Crate', capacity: 24, price: 320 },
];

const SAVE_KEY = 'duskwater-save-v1';

export function freshSave() {
  return {
    coins: 24,
    rod: 0, line: 0, creel: 0,
    baitStock: { worm: 12, corn: 4, spoon: 2 },
    creelFish: [],        // today's unsold catch: {speciesId, cm, kg, price}
    journal: [],          // every catch ever: {speciesId, cm, kg, price, phase}
    best: null,           // heaviest catch record
    totalCaught: 0,
    totalEarned: 0,
    muted: false,
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return freshSave();
    const parsed = JSON.parse(raw);
    return { ...freshSave(), ...parsed, baitStock: { ...freshSave().baitStock, ...parsed.baitStock } };
  } catch {
    return freshSave();
  }
}

export function storeSave(save) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode */ }
}

export function creelValue(save) {
  return save.creelFish.reduce((sum, f) => sum + f.price, 0);
}

export function sellCreel(save) {
  const value = creelValue(save);
  save.coins += value;
  save.totalEarned += value;
  save.creelFish = [];
  return value;
}

// Time of day runs 0..1 across one in-game day: afternoon to dusk, then
// the light resets for a new day. Phase names gate which fish bite.
export const PHASES = [
  { until: 0.30, name: 'Afternoon', key: 'afternoon' },
  { until: 0.55, name: 'Golden Hour', key: 'golden' },
  { until: 0.80, name: 'Sunset', key: 'sunset' },
  { until: 1.01, name: 'Dusk', key: 'dusk' },
];

export function phaseAt(dayT) {
  return PHASES.find((p) => dayT < p.until) ?? PHASES[PHASES.length - 1];
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
