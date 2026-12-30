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

/** Der Becher steht links neben den Würfeln, schüttelt und kippt sie nach rechts heraus. Liefert ihn als Startpunkt. */
export function throwCup(container) {
  if (calm() || !container.animate) return null;
  container.querySelector?.('.cup-fly')?.remove();
  const cup = cupImage('cup-fly');
  container.append(cup);
  const at = (x, y, turn) => ({ transform: `translate(${x}px, ${y}px) rotate(${turn}deg)` });
  const shake = Array.from({ length: 8 }, (_, k) => ({ ...at(k % 2 ? 9 : -9, k % 2 ? -22 : -6, k % 2 ? 20 : -20), offset: 0.1 + k * 0.055 }));
  const run = cup.animate([
    { ...at(-20, 0, 0), opacity: 0 },
    { ...at(0, -8, 0), opacity: 1, offset: 0.06 },
    ...shake,
    // ausholen, zu den Würfeln kippen, wieder aufstellen
    { ...at(-12, -18, -30), offset: 0.58 },
    { ...at(8, -12, 108), offset: 0.7 },
    { ...at(8, -12, 108), offset: 0.82 },
    { ...at(0, 0, 0), opacity: 1, offset: 0.93 },
    { ...at(0, 0, 0), opacity: 0 },
  ], { duration: 1400, easing: 'ease-in-out', fill: 'both' });
  run.finished.then(() => cup.remove(), () => cup.remove());
  return cup;
}
