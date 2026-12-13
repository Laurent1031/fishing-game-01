// Duskwater — every sound is synthesised with WebAudio: no audio files,
// nothing to load. The context wakes on the first user gesture (autoplay
// rules); each effect is a small recipe of oscillators and filtered noise.

let ctx = null;
let master = null;
let muted = false;
let ambienceStarted = false;

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.9;
}
export function isMuted() { return muted; }

function ensureContext() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(ctx.destination);
  return ctx;
}

export function unlockAudio() {
  if (ensureContext() && !ambienceStarted) {
    ambienceStarted = true;
    startAmbience();
  }
}

function noiseBuffer(seconds) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function playNoise({ seconds = 0.3, type = 'bandpass', from = 800, to = null, gain = 0.2, q = 1 }) {
  if (!ensureContext()) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(seconds);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, ctx.currentTime);
  if (to) filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), ctx.currentTime + seconds);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
  src.connect(filter).connect(g).connect(master);
  src.start();
}

function playTone({ freq = 440, to = null, seconds = 0.2, type = 'sine', gain = 0.15, delay = 0 }) {
  if (!ensureContext()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + seconds);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.05);
}

// Gentle looping water: slow-filtered noise breathing under everything.
function startAmbience() {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(4);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const g = ctx.createGain();
  g.gain.value = 0.035;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.14;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.016;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(filter).connect(g).connect(master);
  src.start();
  lfo.start();
}

export const sfx = {
  castWhoosh() {
    playNoise({ seconds: 0.45, from: 500, to: 2400, gain: 0.10, q: 2.5 });
  },
  splash(big = false) {
    playNoise({ seconds: big ? 0.55 : 0.3, type: 'lowpass', from: big ? 1600 : 1100, to: 300, gain: big ? 0.30 : 0.16 });
    playTone({ freq: big ? 210 : 320, to: 90, seconds: 0.22, type: 'sine', gain: 0.10 });
  },
  nibble() {
    playTone({ freq: 880, seconds: 0.07, type: 'triangle', gain: 0.05 });
  },
  bite() {
    playTone({ freq: 1320, seconds: 0.16, type: 'triangle', gain: 0.16 });
    playTone({ freq: 1760, seconds: 0.22, type: 'triangle', gain: 0.13, delay: 0.07 });
    playNoise({ seconds: 0.25, type: 'lowpass', from: 1400, to: 350, gain: 0.18 });
  },
  reelTick() {
    playNoise({ seconds: 0.045, type: 'highpass', from: 2600, gain: 0.05 });
  },
  strain() {
    playTone({ freq: 190, to: 240, seconds: 0.18, type: 'sawtooth', gain: 0.028 });
  },
  snap() {
    playNoise({ seconds: 0.16, type: 'highpass', from: 1800, gain: 0.22 });
    playTone({ freq: 520, to: 140, seconds: 0.3, type: 'triangle', gain: 0.12 });
  },
  caught(rarity = 'common') {
    const base = { common: 523, uncommon: 587, rare: 659, epic: 784, legendary: 880 }[rarity] ?? 523;
    [1, 1.25, 1.5, 2].forEach((mult, i) => {
      playTone({ freq: base * mult, seconds: 0.34, type: 'triangle', gain: 0.13, delay: i * 0.09 });
    });
    playNoise({ seconds: 0.5, type: 'lowpass', from: 1800, to: 400, gain: 0.20 });
  },
  coin() {
    playTone({ freq: 1568, seconds: 0.10, type: 'square', gain: 0.045 });
    playTone({ freq: 2093, seconds: 0.22, type: 'square', gain: 0.045, delay: 0.07 });
  },
  buy() {
    playTone({ freq: 988, seconds: 0.12, type: 'triangle', gain: 0.10 });
    playTone({ freq: 1319, seconds: 0.2, type: 'triangle', gain: 0.10, delay: 0.08 });
  },
  denied() {
    playTone({ freq: 220, to: 174, seconds: 0.22, type: 'triangle', gain: 0.09 });
  },
  uiClick() {
    playTone({ freq: 740, seconds: 0.05, type: 'triangle', gain: 0.05 });
  },
  birdChirp() {
    const f = 2400 + Math.random() * 900;
    playTone({ freq: f, to: f * 1.35, seconds: 0.09, type: 'sine', gain: 0.025 });
    playTone({ freq: f * 1.15, to: f * 0.9, seconds: 0.11, type: 'sine', gain: 0.02, delay: 0.13 });
  },
};
