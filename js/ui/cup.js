// Würfelbecher: kommt herunter, wird geschüttelt, kippt und gibt die Würfel frei.
import { calm } from './settings.js';
import { el } from './dom.js';

export const CUP = new URL('../../assets/fig/becher.webp', import.meta.url).href;
/** So lange dauert es, bis der Becher die Würfel freigibt. */
export const CUP_REVEAL = 900;

export function cupImage(className) {
  const node = el('img', className);
  node.src = CUP;
  node.alt = 'Würfelbecher';
  node.draggable = false;
  return node;
}

export function throwCup(container) {
  if (calm() || !container.animate) return 0;
  const cup = cupImage('cup-fly');
  container.append(cup);
  const at = (x, y, turn, scale = 1) => ({ transform: `translate(calc(-50% + ${x}px), ${y}px) rotate(${turn}deg) scale(${scale})` });
  const shake = Array.from({ length: 8 }, (_, k) => ({ ...at(k % 2 ? 34 : -34, k % 2 ? -46 : -22, k % 2 ? 22 : -22, 1.08), offset: 0.14 + k * 0.06 }));
  const run = cup.animate([
    { ...at(0, -90, 0, 0.8), opacity: 0 },
    { ...at(0, -30, 0, 1.05), opacity: 1, offset: 0.08 },
    ...shake,
    // aufknallen, kurz liegen, dann weit anheben
    { ...at(0, 6, 0, 1.12), offset: 0.68 },
    { ...at(0, 0, 0, 1), opacity: 1, offset: 0.76 },
    { ...at(70, -120, 38, 1), opacity: 0 },
  ], { duration: 1250, easing: 'ease-in-out', fill: 'both' });
  run.finished.then(() => cup.remove(), () => cup.remove());
  return CUP_REVEAL;
}

/** Nur anheben: die Würfel darunter werden aufgedeckt. */
export function liftCup(container) {
  if (calm() || !container.animate) return;
  const cup = cupImage('cup-fly');
  container.append(cup);
  const run = cup.animate([
    { transform: 'translate(-50%, 0)', opacity: 1 },
    { transform: 'translate(-50%, 6px) scale(1.04)', opacity: 1, offset: 0.2 },
    { transform: 'translate(20%, -130px) rotate(40deg)', opacity: 0 },
  ], { duration: 700, easing: 'ease-in', fill: 'both' });
  run.finished.then(() => cup.remove(), () => cup.remove());
}
