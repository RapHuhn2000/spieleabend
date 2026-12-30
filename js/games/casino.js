// Casino: Regeln in logic/casino.js, Oberfläche in views/casino.js.
import * as logic from './logic/casino.js';
import { turnOf } from './logic/kit.js';
import { casinoView } from './views/casino.js';

export default {
  id: 'casino',
  category: 'casino',
  name: 'Casino',
  emoji: '🎰',
  tagline: 'Slots, Roulette und Blackjack – nur Spielchips',
  min: 1,
  max: 8,
  options: [
    { key: 'bank', label: 'Chip-Konto', choices: [[1, 'gespeichert'], [0, 'jedes Mal frisch']], default: 1 },
    { key: 'chips', label: 'Start-Chips', choices: [[500, '500'], [1000, '1000'], [5000, '5000']], default: 1000 },
    { key: 'plays', label: 'Spiele je Person', choices: [[10, '10'], [25, '25'], [50, '50'], [100, '100']], default: 25 },
  ],
  create: logic.create,
  action: logic.action,
  auto: logic.auto,
  actors: logic.actors,
  view: logic.view,
  turnOf,
  timer: () => 0, // ohne Zeitdruck
  removePlayer: logic.removePlayer,
  mount: casinoView,
};
