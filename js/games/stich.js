// Skat, Doppelkopf und Schafkopf für die Spieleliste.
import * as regeln from './logic/stich.js';
import { turnOf } from './logic/kit.js';
import { stichView } from './views/stich.js';

const spiel = (id, name, emoji, tagline, players, rounds, modes) => {
  const logic = regeln[id];
  return {
    id, name, emoji, tagline, category: 'karten', min: players, max: players, turnOf, mount: stichView,
    options: [
      { key: 'rounds', label: 'Spiele', choices: [[3, '3'], [6, '6'], [12, '12']], default: rounds },
      ...(modes ? [{ key: 'rules', label: 'Regeln', choices: [['original', 'Original'], ['party', modes]], default: 'original' }] : []),
    ],
    create: logic.create, action: logic.action, auto: logic.auto, view: logic.view, removePlayer: logic.removePlayer,
  };
};

export default [
  spiel('skat', 'Skat', '♣️', 'Reizen, stechen, gewinnen', 3, 6, 'Vereinfachtes Reizen'),
  spiel('doppelkopf', 'Doppelkopf', '👑', 'Re gegen Kontra', 4, 6, 'Ohne Ansagen und Sonderpunkte'),
  spiel('schafkopf', 'Schafkopf', '🐑', 'Bayerns Stichspiel', 4, 6),
];
