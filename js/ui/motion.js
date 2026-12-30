// Bewegung für alle Spielfelder: Karten fliegen, Steine gleiten, Neues ploppt auf.
// Vor dem Neuzeichnen capture(), danach play() – die Ansichten selbst wissen davon nichts.
import { calm } from './settings.js';

import { fitHands } from './fit.js';

const PIECES = '.pcard, .uno, .disc, .checker, .chessman, .pawn, .piece, .bigcard, .chip, .year, .letter:not(.blank), .tiles.water .tile:not(:empty), .sk-token, .stone, .claim, .drawn, .chips img';
const EASE = 'cubic-bezier(.22, 1, .36, 1)';
const BOUNCE = 'cubic-bezier(.34, 1.45, .64, 1)';

// Woran erkennt man dasselbe Stück wieder? Inhalt und Farbe, nicht der Ort.
const keyOf = (node) => [
  node.tagName,
  node.textContent,
  node.getAttribute('aria-label'),
  node.getAttribute('fill') ?? node.style.background ?? '',
  node.style?.color ?? '',
  node.getAttribute('data-k'),
  node.getAttribute('src') ?? node.getAttribute('href') ?? '',
  ['back', 'red', 'black', 'white'].filter((c) => node.classList.contains(c)).join(),
].join('|');

export function motion(root) {
  let before = null;

  const measure = () => {
    const origin = root.getBoundingClientRect();
    return [...root.querySelectorAll(PIECES)].map((node) => {
      const box = node.getBoundingClientRect();
      return { node, key: keyOf(node), x: box.left - origin.left, y: box.top - origin.top, w: box.width };
    }).filter((item) => item.w > 0);
  };

  function slide(item, dx, dy) {
    const { node } = item;
    if (node instanceof SVGElement) {
      // Bildschirmpixel in die Einheiten der Zeichnung umrechnen
      const m = node.parentNode.getScreenCTM()?.inverse();
      if (!m) return;
      const from = `translate(${m.a * dx + m.c * dy}px, ${m.b * dx + m.d * dy}px)`;
      node.animate([{ transform: from }, { transform: 'translate(0, 0)' }], { duration: 420, easing: EASE });
      return;
    }
    node.animate([
      { translate: `${dx}px ${dy}px`, scale: 1, rotate: '0deg', zIndex: 5 },
      // in der Mitte des Weges hebt das Stück ab und neigt sich in Flugrichtung
      { translate: `${dx / 2}px ${dy / 2 - 18}px`, scale: 1.12, rotate: `${dx > 0 ? -4 : 4}deg`, offset: 0.5, zIndex: 5 },
      { translate: '0 0', scale: 1, rotate: '0deg', zIndex: 5 },
    ], { duration: 480, easing: EASE });
  }

  function enter(item, index) {
    const { node } = item;
    const delay = Math.min(index * 60, 900);
    const board = node.matches('.tiles.four .disc') && node.closest('.tiles');
    if (board) {
      // Vier Gewinnt: der Stein fällt von oben in die Spalte
      const drop = node.getBoundingClientRect().top - board.getBoundingClientRect().top;
      node.animate([{ translate: `0 ${-drop - 20}px` }, { translate: '0 0' }], { duration: 520, easing: 'cubic-bezier(.5, .05, .65, 1.25)' });
      return;
    }
    // data-from nennt, woher ein neues Stück kommt (z. B. vom Stapel): hinfliegen und umdrehen
    const source = node.dataset?.from && root.querySelector(node.dataset.from);
    if (source) {
      const from = source.getBoundingClientRect();
      const to = node.getBoundingClientRect();
      node.animate([
        { translate: `${from.left - to.left}px ${from.top - to.top}px`, transform: 'rotateY(180deg)', zIndex: 6 },
        { scale: 1.25, offset: 0.55, zIndex: 6 },
        { translate: '0 0', transform: 'rotateY(0deg)', scale: 1, zIndex: 6 },
      ], { duration: 620, easing: EASE });
      return;
    }
    if (node instanceof SVGElement) {
      node.animate([{ opacity: 0, scale: 0.35 }, { opacity: 1, scale: 1 }], { duration: 420, delay, easing: BOUNCE, fill: 'backwards' });
      return;
    }
    // Karten werden ausgeteilt: von oben hereinfliegen und dabei umdrehen
    node.animate([
      { opacity: 0, scale: 0.7, translate: '0 -48px', rotate: '-7deg', transform: 'rotateY(110deg)' },
      { opacity: 1, scale: 1.05, translate: '0 3px', rotate: '1deg', transform: 'rotateY(0deg)', offset: 0.75 },
      { opacity: 1, scale: 1, translate: '0 0', rotate: '0deg', transform: 'rotateY(0deg)' },
    ], { duration: 560, delay, easing: EASE, fill: 'backwards' });
  }

  return {
    capture() {
      before = measure();
    },
    play() {
      if (!before || calm()) return;
      const pool = before;
      // Erst die Hände zusammenschieben, sonst wird an der falschen Stelle gemessen
      fitHands();
      const moved = [];
      // Erst alles abhaken, was liegen geblieben ist
      for (const item of measure()) {
        const same = pool.findIndex((old) => old.key === item.key && Math.hypot(old.x - item.x, old.y - item.y) < 5);
        if (same >= 0) pool.splice(same, 1);
        else moved.push(item);
      }
      let fresh = 0;
      for (const item of moved) {
        let best = -1;
        let nearest = Infinity;
        pool.forEach((old, i) => {
          const distance = Math.hypot(old.x - item.x, old.y - item.y);
          if (old.key === item.key && distance < nearest) { best = i; nearest = distance; }
        });
        // Chips zählen nicht mit, sonst kommen die Karten erst spät
        if (best < 0) { enter(item, item.node.closest('.chips') ? 0 : fresh++); continue; }
        const [old] = pool.splice(best, 1);
        slide(item, old.x - item.x, old.y - item.y);
      }
    },
  };
}
