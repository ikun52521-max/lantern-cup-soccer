// audio.js — all sounds are synthesized with WebAudio in code; no sound files.
let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function unlockAudio() { ensureContext(); }
export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type, gain, when = 0, slideTo = null) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, gain, lowpass) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t0);
}

// A boot kicked the ball: short low thump.
export function playKick(power = 1) {
  tone(150 + power * 60, 0.09, 'sine', 0.25 + power * 0.2, 0, 70);
  noiseBurst(0.05, 0.12, 900);
}

// A firm pass: lighter tap than a shot.
export function playPass() { tone(220, 0.07, 'triangle', 0.16, 0, 120); }

// The ball bounced off a post or the frame.
export function playPost() { tone(1180, 0.16, 'square', 0.10, 0, 620); }

// Referee whistle: two blasts, or one long blast for full time.
export function playWhistle(blasts = 2) {
  for (let i = 0; i < blasts; i++) {
    tone(2350, 0.28, 'square', 0.07, i * 0.34);
    tone(2480, 0.28, 'square', 0.05, i * 0.34);
  }
}
export function playFullTimeWhistle() {
  playWhistle(1);
  tone(2350, 0.7, 'square', 0.07, 0.5);
  tone(2480, 0.7, 'square', 0.05, 0.5);
}

// A goal: the crowd roars and a little rising chant plays.
export function playGoalCheer() {
  noiseBurst(1.4, 0.30, 1600);
  noiseBurst(1.0, 0.18, 700);
  const notes = [523, 659, 784, 1047];
  notes.forEach((f, i) => tone(f, 0.22, 'triangle', 0.12, 0.1 + i * 0.11));
}

// Menu click / UI confirm.
export function playClick() { tone(880, 0.05, 'sine', 0.12); }
