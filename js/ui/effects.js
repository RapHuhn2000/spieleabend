// Kleine Effekte: Hinweis, Konfetti, fliegende Reaktionen. Alles räumt sich per Timer selbst auf.
import { $, el } from './dom.js';

let toastTimer = 0;

export function toast(text) {
  const node = $('toast');
  node.textContent = text;
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.hidden = true; }, 3200);
}

export function confetti(count = 140) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#ff4d6d', '#ffc53d', '#2ec4a6', '#7aa8ff', '#ffffff'];
  for (let i = 0; i < count; i++) {
    const piece = el('i', 'confetti');
    piece.style.left = `${Math.random() * 100}vw`;
    piece.style.background = colors[i % colors.length];
    piece.style.setProperty('--dx', `${Math.random() * 200 - 100}px`);
    piece.style.animationDuration = `${1.8 + Math.random() * 2}s`;
    piece.style.animationDelay = `${Math.random() * 0.6}s`;
    document.body.append(piece);
    setTimeout(() => piece.remove(), 4600);
  }
}

export function floatReaction(emoji, name) {
  const node = el('div', 'reaction');
  node.append(el('span', '', emoji), el('small', '', name));
  node.style.left = `${10 + Math.random() * 75}vw`;
  document.body.append(node);
  setTimeout(() => node.remove(), 2600);
}
