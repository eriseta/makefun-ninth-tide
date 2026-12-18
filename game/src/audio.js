// Tiny WebAudio chimes — no audio files, everything is synthesized.
// Sound starts on the first user gesture, as browsers require.

let context = null;
let muted = false;

export function unlockAudio() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (AudioCtor) context = new AudioCtor();
  }
  if (context?.state === "suspended") context.resume();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, start, length, type = "sine", gainPeak = 0.12) {
  if (!context || muted) return;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(context.destination);
  osc.start(start);
  osc.stop(start + length + 0.05);
}

const SUIT_NOTES = { ember: 392, tide: 330, leaf: 440, star: 587 };

export function playCardSound(suit) {
  if (!context) return;
  const now = context.currentTime;
  tone(SUIT_NOTES[suit] ?? 440, now, 0.22, "triangle", 0.14);
  tone((SUIT_NOTES[suit] ?? 440) * 1.5, now + 0.05, 0.18, "sine", 0.07);
}

export function flipSound() {
  if (!context) return;
  tone(720, context.currentTime, 0.08, "square", 0.03);
}

export function damageSound() {
  if (!context) return;
  const now = context.currentTime;
  tone(160, now, 0.3, "sawtooth", 0.08);
  tone(110, now + 0.06, 0.34, "triangle", 0.12);
}

export function healSound() {
  if (!context) return;
  const now = context.currentTime;
  tone(523, now, 0.25, "sine", 0.1);
  tone(784, now + 0.09, 0.3, "sine", 0.1);
}

export function fanfareSound(won) {
  if (!context) return;
  const now = context.currentTime;
  const notes = won ? [523, 659, 784, 1047] : [392, 330, 262, 196];
  notes.forEach((freq, i) => tone(freq, now + i * 0.16, 0.42, "triangle", 0.13));
}
