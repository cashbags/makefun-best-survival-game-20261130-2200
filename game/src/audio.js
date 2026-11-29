// EMBERHOLD — sound: every effect is synthesized with WebAudio, so the
// game ships no audio files and makes no network request. The context is
// created on the first user gesture (browsers forbid it before one) and
// every call before that is a silent no-op.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (ctx) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    ctx = new AudioContext();
  } catch {
    ctx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
  amp.gain.setValueAtTime(gain, now);
  amp.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function noise(dur, gain, lowpass) {
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, now);
  amp.gain.exponentialRampToValueAtTime(0.001, now + dur);
  src.connect(filter);
  filter.connect(amp);
  amp.connect(ctx.destination);
  src.start(now);
}

export const sfx = {
  gather() { tone(520, 0.08, 'triangle', 0.12); tone(780, 0.06, 'triangle', 0.08); },
  pickup() { tone(660, 0.1, 'sine', 0.14, 990); },
  craft() { tone(440, 0.07, 'square', 0.08); tone(660, 0.09, 'square', 0.08); },
  build() { noise(0.12, 0.14, 900); tone(180, 0.12, 'triangle', 0.12, 120); },
  spear() { noise(0.16, 0.1, 2400); },
  hit() { noise(0.1, 0.16, 700); tone(140, 0.12, 'sawtooth', 0.1, 70); },
  hurt() { tone(220, 0.18, 'sawtooth', 0.14, 110); },
  eat() { tone(500, 0.09, 'sine', 0.12, 700); tone(700, 0.09, 'sine', 0.1, 900); },
  snare() { tone(900, 0.06, 'square', 0.1, 300); noise(0.08, 0.12, 1500); },
  dusk() { tone(196, 0.5, 'sine', 0.1, 98); tone(147, 0.6, 'sine', 0.08, 73); },
  dawn() { tone(262, 0.3, 'sine', 0.1); tone(392, 0.4, 'sine', 0.1); tone(523, 0.5, 'sine', 0.08); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.12), i * 140)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sine', 0.12), i * 170)); },
};
