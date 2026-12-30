// Dinge sichtbar von einem Ort zum anderen werfen: Chips, Scheine, Münzen.
import { calm } from './settings.js';

const centre = (node) => {
  const box = node.getBoundingClientRect();
  return [box.left + box.width / 2, box.top + box.height / 2];
};

/** Mehrere Bilder fliegen nacheinander im Bogen; sie liegen über der Seite und überstehen ein Neuzeichnen. */
export function fly(from, to, src, { count = 5, size = 34, sound } = {}) {
  if (calm() || !from || !to || !globalThis.document?.body?.animate) return;
  const [x, y] = centre(from);
  const [tx, ty] = centre(to);
  for (let k = 0; k < count; k++) {
    const piece = document.createElement('img');
    piece.src = src;
    piece.alt = '';
    piece.className = 'flying';
    piece.style.width = `${size}px`;
    document.body.append(piece);
    const side = (Math.random() - 0.5) * 90;
    const lift = 70 + Math.random() * 60;
    const at = (px, py, scale, turn) => ({ transform: `translate(${px}px, ${py}px) translate(-50%, -50%) scale(${scale}) rotate(${turn}deg)` });
    const flight = piece.animate([
      { ...at(x, y, 0.7, 0), opacity: 0 },
      { ...at(x, y, 1, 0), opacity: 1, offset: 0.08 },
      { ...at((x + tx) / 2 + side, Math.min(y, ty) - lift, 1.35, side * 3), opacity: 1, offset: 0.5 },
      // am Ziel kurz aufhüpfen
      { ...at(tx + side / 6, ty, 1, side * 5), opacity: 1, offset: 0.84 },
      { ...at(tx + side / 6, ty - 12, 1, side * 5), opacity: 1, offset: 0.92 },
      { ...at(tx + side / 6, ty, 0.85, side * 5), opacity: 0.9 },
    ], { duration: 850, delay: k * 90, easing: 'ease-in-out', fill: 'both' });
    flight.finished.then(() => piece.remove(), () => piece.remove());
    if (sound) setTimeout(() => sound('clink'), 720 + k * 90);
  }
}

/** Aus zwei Ständen ablesen, wer wem etwas gegeben hat. Schlüssel sind die Orte. */
export function transfers(before, now) {
  const delta = Object.keys(now).filter((key) => before[key] !== undefined && before[key] !== now[key])
    .map((key) => ({ key, left: now[key] - before[key] }));
  const gains = delta.filter((d) => d.left > 0);
  const moves = [];
  for (const source of delta.filter((d) => d.left < 0)) {
    for (const gain of gains) {
      const amount = Math.min(-source.left, gain.left);
      if (amount <= 0) continue;
      source.left += amount;
      gain.left -= amount;
      moves.push({ from: source.key, to: gain.key, amount });
    }
  }
  return moves;
}
