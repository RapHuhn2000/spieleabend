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
  options: [{ key: 'hand', label: 'Startkarten', choices: [[5, '5'], [7, '7'], [10, '10']], default: 7 },
    { key: 'target', label: 'Wertung', choices: [[0, 'eine Runde'], [200, 'bis 200 Punkte'], [500, 'bis 500 Punkte']], default: 0 },
    { key: 'rules', label: 'Regeln', choices: [['original', 'Original'], ['party', 'Party: +2 stapeln']], default: 'original' }],
  create, action, auto, view, turnOf, removePlayer, mount,
};
