// Mensch ärgere dich nicht: Regeln in maedn/logic.js, Brett in maedn/view.js.
import { create, action, auto, view, turnOf, removePlayer } from './maedn/logic.js';
import mount from './maedn/view.js';

export default {
  id: 'maedn',
  category: 'brett',
  name: 'Mensch ärgere dich nicht',
  emoji: '♟️',
  tagline: 'Rennen, schlagen, ankommen',
  min: 2,
  max: 4,
  options: [
    { key: 'start', label: 'Start', choices: [['haus', 'alle im Haus'], ['eins', 'eine Figur am Start']], default: 'haus' },
    { key: 'mustCapture', label: 'Schlagzwang', choices: [[false, 'aus'], [true, 'Pflicht']], default: false },
  ],
  create, action, auto, view, turnOf, removePlayer, mount,
};
