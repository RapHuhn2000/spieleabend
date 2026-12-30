// Phase 10, Rommé und Poker für die Spieleliste.
import * as regeln from './logic/karten.js';
import { turnOf } from './logic/kit.js';
import * as ansicht from './views/karten.js';

const spiel = (id, name, emoji, tagline, max, mount, options) => {
  const logic = regeln[id];
  return {
    id, name, emoji, tagline, category: 'karten', min: 2, max, options, mount, turnOf,
    create: logic.create, action: logic.action, auto: logic.auto, view: logic.view, removePlayer: logic.removePlayer,
  };
};

export default [
  spiel('poker', 'Poker', '♠️', 'Bluffen um Spielchips', 10, ansicht.pokerView, [
    { key: 'chips', label: 'Startchips', choices: [[500, '500'], [1000, '1000'], [2000, '2000']], default: 1000 },
    { key: 'hands', label: 'Runden', choices: [[10, '10'], [20, '20'], [50, '50']], default: 20 },
  ]),
  spiel('phase10', 'Phase 10', '🔟', 'Zehn Phasen bis zum Sieg', 6, ansicht.phaseView, [
    { key: 'goal', label: 'Phasen', choices: [[3, '3 (kurz)'], [5, '5'], [10, '10']], default: 10 },
    { key: 'skips', label: 'Aussetzer stapeln', choices: [[1, 'an'], [0, 'aus']], default: 1 },
  ]),
  spiel('romme', 'Rommé', '♦️', 'Sätze und Reihen legen', 6, ansicht.rommeView, [
    { key: 'first', label: 'Erstauslage', choices: [[0, 'frei'], [30, '30 Punkte'], [40, '40 Punkte']], default: 30 },
    { key: 'rounds', label: 'Runden', choices: [[1, '1'], [3, '3'], [5, '5']], default: 1 },
  ]),
];
