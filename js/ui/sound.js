// Kurze Töne aus der Web Audio API – keine Audiodateien.
import { store } from './dom.js';

// [Tonhöhe, Beginn, Dauer, Lautstärke] – leise, kurz und weich
const TONES = {
  click: [[520, 0, 0.05, 0.03]],
  join: [[523, 0, 0.14, 0.05], [784, 0.08, 0.22, 0.04]],
  chat: [[740, 0, 0.09, 0.025]],
  turn: [[587, 0, 0.16, 0.05], [880, 0.1, 0.3, 0.035]],
  win: [[523, 0, 0.3, 0.06], [659, 0.12, 0.3, 0.06], [784, 0.24, 0.3, 0.05], [1047, 0.36, 0.7, 0.04]],
  error: [[220, 0, 0.14, 0.05], [185, 0.1, 0.18, 0.04]],
  step: [[330, 0, 0.05, 0.035]],
  coins: [[1760, 0, 0.09, 0.03], [2349, 0.06, 0.09, 0.025], [1976, 0.13, 0.09, 0.025], [2637, 0.2, 0.16, 0.022]],
  cash: [[988, 0, 0.08, 0.045], [1319, 0.09, 0.3, 0.04]],
  buy: [[523, 0, 0.12, 0.05], [659, 0.09, 0.12, 0.05], [1047, 0.18, 0.3, 0.04]],
  build: [[196, 0, 0.09, 0.07], [196, 0.14, 0.09, 0.07], [784, 0.3, 0.25, 0.035]],
  jail: [[294, 0, 0.18, 0.05], [262, 0.18, 0.18, 0.05], [196, 0.36, 0.45, 0.05]],
  jackpot: [[523, 0, 0.14, 0.05], [659, 0.1, 0.14, 0.05], [784, 0.2, 0.14, 0.05], [1047, 0.3, 0.14, 0.05], [784, 0.42, 0.14, 0.04], [1319, 0.52, 0.6, 0.045]],
  stop: [[150, 0, 0.07, 0.08]],
  clink: [[2900, 0, 0.04, 0.02], [4100, 0.01, 0.05, 0.015]],
};
// Walzen und Kugel: viele kurze Klicks hintereinander, die Kugel wird dabei langsamer
const clicks = (count, gap, slow, pitch, level) => {
  let at = 0;
  return Array.from({ length: count }, () => {
    const start = at;
    at += gap;
    gap *= slow;
    return [start, 0.025, pitch, level];
  });
};
// Karten und Würfel klingen als gefiltertes Rauschen: [Beginn, Dauer, Filter in Hz, Lautstärke]
const NOISE = {
  card: [[0, 0.09, 2600, 0.06]],
  rattle: clicks(16, 0.045, 1.0, 1400, 0.09),
  reels: clicks(26, 0.07, 1.0, 2200, 0.05),
  wheel: clicks(46, 0.035, 1.052, 3200, 0.06),
  roll: [[0, 0.05, 1500, 0.09], [0.07, 0.045, 1900, 0.07], [0.15, 0.05, 1300, 0.08], [0.24, 0.07, 1700, 0.06]],
};

// Welcher Ton zu welcher Gruppe gehört; jede lässt sich einzeln abschalten
const GROUPS = { join: 'alerts', chat: 'alerts', turn: 'alerts' };
const DEFAULTS = { volume: 80, effects: true, alerts: true, music: false };

let context = null;
let master = null;
let muted = store.get('localStorage', 'spa-muted') === true;
const prefs = { ...DEFAULTS, ...store.get('localStorage', 'spa-sound') };

// Browser erlauben Ton erst nach einer Berührung oder einem Klick
function unlock() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  if (!context) {
    context = new Audio();
    master = context.createGain();
    master.gain.value = prefs.volume / 100;
    master.connect(context.destination);
    setInterval(music, 4000);
  }
  if (context.state === 'suspended') context.resume();
}
globalThis.addEventListener?.('pointerdown', unlock);
globalThis.addEventListener?.('keydown', unlock);

export const isMuted = () => muted;

export const soundPrefs = () => ({ ...prefs, muted });

export function setSound(key, value) {
  if (key === 'muted') {
    muted = value;
    store.set('localStorage', 'spa-muted', muted);
    return;
  }
  prefs[key] = value;
  store.set('localStorage', 'spa-sound', prefs);
  if (master) master.gain.value = prefs.volume / 100;
}

function envelope(at, length, level) {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(master);
  return gain;
}

let noise = null;
const lastPlayed = {};

export function play(name) {
  if (muted || !prefs[GROUPS[name] ?? 'effects'] || !context || context.state !== 'running') return;
  // Derselbe Ton nicht mehrmals auf einmal
  if (context.currentTime - (lastPlayed[name] ?? -1) < 0.15) return;
  lastPlayed[name] = context.currentTime;
  for (const [frequency, start, length, level] of TONES[name] ?? []) {
    const at = context.currentTime + start;
    const oscillator = context.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    oscillator.connect(envelope(at, length, level));
    oscillator.start(at);
    oscillator.stop(at + length + 0.02);
  }
  for (const [start, length, frequency, level] of NOISE[name] ?? []) {
    if (!noise) {
      noise = context.createBuffer(1, context.sampleRate / 2, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const at = context.currentTime + start;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    source.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    source.connect(filter).connect(envelope(at, length, level));
    source.start(at);
    source.stop(at + length + 0.02);
  }
}

// Eigene, ruhige Hintergrundmusik: vier weiche Akkorde im Wechsel
const CHORDS = [[220, 261.6, 329.6], [174.6, 220, 261.6], [261.6, 329.6, 392], [196, 246.9, 293.7]];
let chord = 0;

function music() {
  // Nicht über die Songs von Hitster spielen und nicht im Hintergrund
  if (muted || !prefs.music || context.state !== 'running' || document.hidden || document.querySelector('#game:not([hidden])[data-game="hitster"]')) return;
  const at = context.currentTime;
  CHORDS[chord++ % CHORDS.length].forEach((frequency, i) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(0.012, at + 1.2 + i * 0.3);
    gain.gain.linearRampToValueAtTime(0.0001, at + 4.6);
    oscillator.connect(gain).connect(master);
    oscillator.start(at);
    oscillator.stop(at + 4.7);
  });
}
