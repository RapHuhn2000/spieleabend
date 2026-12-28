// UNO: Regeln in uno/logic.js, Oberfläche in uno/view.js.
import { create, action, auto, view, turnOf, removePlayer } from './uno/logic.js';
import mount from './uno/view.js';

export default {
  id: 'uno',
  category: 'karten',
  name: 'UNO',
  emoji: '🃏',
  tagline: 'Karten ablegen und ärgern',
  min: 2,
  max: 10,
  options: [{ key: 'hand', label: 'Startkarten', choices: [[5, '5'], [7, '7'], [10, '10']], default: 7 }],
  create, action, auto, view, turnOf, removePlayer, mount,
};
