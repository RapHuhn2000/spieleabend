// Kurze Töne aus der Web Audio API – keine Audiodateien.
import { store } from './dom.js';

const TONES = {
  click: [[440, 0, 0.05]],
  join: [[523, 0, 0.09], [784, 0.09, 0.14]],
  chat: [[880, 0, 0.06]],
  turn: [[660, 0, 0.08], [990, 0.1, 0.12]],
  roll: [[190, 0, 0.05], [260, 0.07, 0.05], [220, 0.14, 0.05], [330, 0.22, 0.08]],
  card: [[300, 0, 0.04], [600, 0.03, 0.07]],
  win: [[523, 0, 0.14], [659, 0.13, 0.14], [784, 0.26, 0.14], [1047, 0.39, 0.4]],
  error: [[180, 0, 0.18]],
};

let context = null;
let muted = store.get('localStorage', 'spa-muted') === true;

// Browser erlauben Ton erst nach einer Berührung oder einem Klick
function unlock() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  context ??= new Audio();
  if (context.state === 'suspended') context.resume();
}
addEventListener('pointerdown', unlock);
addEventListener('keydown', unlock);

export const isMuted = () => muted;

export function toggleMute() {
  muted = !muted;
  store.set('localStorage', 'spa-muted', muted);
  return muted;
}

export function play(name) {
  if (muted || !context || context.state !== 'running') return;
  for (const [frequency, start, length] of TONES[name] ?? []) {
    const at = context.currentTime + start;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.12, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(at);
    oscillator.stop(at + length + 0.02);
  }
}
