// Räumlich gerenderte Figuren, Steine und Chips (assets/fig) und kleine Bausteine dafür.
import { COLORS } from '../core/room.js';
import { el } from './dom.js';

const url = (name) => new URL(`../../assets/fig/${name}.webp`, import.meta.url).href;
/** Nummer der Spielerfarbe; unbekannte Farben bekommen die erste. */
const nr = (color) => Math.max(0, COLORS.indexOf(color));

export function sprite(name, className) {
  const node = el('img', className);
  node.src = url(name);
  node.alt = '';
  node.draggable = false;
  return node;
}

/** Dasselbe Bild in einer SVG-Zeichnung. */
export function svgSprite(name, x, y, width, height, className = '') {
  const node = document.createElementNS('http://www.w3.org/2000/svg', 'image');
  for (const [key, value] of Object.entries({ href: url(name), x, y, width, height, class: className })) node.setAttribute(key, value);
  return node;
}

export const stoneName = (color) => `stein-${nr(color)}`;
export const pegName = (color) => `kegel-${nr(color)}`;
export const chessPiece = (type, side) => sprite(`schach-${type}${side}`, 'chessman');

/** Damestein; als Dame liegen zwei Steine übereinander und tragen eine Krone. */
export function checker(color, king = false) {
  const node = el('span', `checker${king ? ' king' : ''}`);
  node.dataset.k = `${stoneName(color)}${king ? '-dame' : ''}`;
  node.append(sprite(stoneName(color)));
  if (king) node.append(sprite(stoneName(color)), el('b', '', '♛\uFE0E'));
  return node;
}

/** Ein Betrag als Chipstapel, große Werte zuerst. */
export function chipStack(amount) {
  const node = el('span', 'chips');
  let rest = amount;
  for (const value of [1000, 500, 100, 25, 10, 5]) {
    const count = Math.floor(rest / value);
    if (!count) continue;
    rest -= count * value;
    const pile = el('span', 'pile');
    for (let i = 0; i < Math.min(count, 8); i++) pile.append(sprite(`chip-${value}`));
    node.append(pile);
  }
  return node;
}

/** Schockchips: je fünf in einem Stapel. */
export function tokenStack(count) {
  const node = el('span', 'chips');
  for (let left = count; left > 0; left -= 5) {
    const pile = el('span', 'pile');
    for (let i = 0; i < Math.min(left, 5); i++) pile.append(sprite('chip-schock'));
    node.append(pile);
  }
  return node;
}

// Alle Bilder im Hintergrund holen: kein Nachladen im Spiel und auch ohne Netz vorhanden.
const NAMES = [
  ...['p', 'r', 'n', 'b', 'q', 'k'].flatMap((type) => [`schach-${type}w`, `schach-${type}b`]),
  ...Array.from({ length: 10 }, (_, i) => [`stein-${i}`, `kegel-${i}`]).flat(),
  ...[5, 10, 25, 100, 500, 1000, 'schock'].map((value) => `chip-${value}`),
  ...[2, 3, 4, 5].map((n) => `schiff-${n}`),
  'bombe',
];
if (globalThis.document) setTimeout(() => NAMES.forEach((name) => fetch(url(name)).catch(() => {})), 3000);
