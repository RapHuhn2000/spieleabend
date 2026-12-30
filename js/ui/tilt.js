// Karten neigen sich räumlich zum Mauszeiger (nur mit Maus, nicht bei „weniger Bewegung“).
import { calm } from './settings.js';
const CARDS = '.pcard, .uno, .bigcard, .meme, .songcard';

if (matchMedia('(pointer: fine)').matches) {
  let card = null;
  const rest = () => { if (card) card.style.rotate = card.style.scale = ''; card = null; };
  addEventListener('pointermove', (event) => {
    if (calm()) return;
    const next = event.buttons ? null : event.target.closest?.(CARDS);
    if (next !== card) rest();
    if (!next) return;
    card = next;
    const box = card.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    const angle = Math.min(1, Math.hypot(x, y) * 2) * 18;
    card.style.rotate = `${-y} ${x} 0 ${angle}deg`;
    card.style.scale = '1.05';
  }, { passive: true });
  addEventListener('pointerdown', rest, { passive: true });
}
