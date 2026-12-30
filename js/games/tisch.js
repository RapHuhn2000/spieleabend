// Würfel- und Kartenspiele für die Spieleliste.
import * as regeln from './logic/tisch.js';
import { turnOf } from './logic/kit.js';
import * as ansicht from './views/tisch.js';

const spiel = (id, category, name, emoji, tagline, max, mount, options) => {
  const logic = regeln[id];
  return {
    id, category, name, emoji, tagline, min: 2, max, options, mount,
    create: logic.create,
    action: logic.action,
    auto: logic.auto,
    view: logic.view ?? ((state) => state),
    turnOf,
    removePlayer: logic.removePlayer,
  };
};

const leben = { key: 'lives', label: 'Leben', choices: [[2, '2'], [3, '3'], [5, '5']], default: 3 };
const hand = { key: 'hand', label: 'Startkarten', choices: [[5, '5'], [6, '6'], [7, '7']], default: 5 };

export default [
  spiel('maumau', 'karten', 'Mau-Mau', '7️⃣', 'Der Klassiker zum Ablegen', 8, ansicht.maumauView, [hand,
    { key: 'stack', label: '7er verlängern', choices: [[0, 'aus'], [1, 'an']], default: 0 },
    { key: 'eight', label: '8 = Aussetzen', choices: [[0, 'aus'], [1, 'an']], default: 1 },
    { key: 'jacks', label: 'Bube auf Bube', choices: [[0, 'verboten'], [1, 'erlaubt']], default: 0 }]),
  spiel('schwimmen', 'karten', 'Schwimmen', '🏊', 'Wer kommt auf 31?', 8, ansicht.schwimmenView, [leben]),
  spiel('schwarzerpeter', 'karten', 'Schwarzer Peter', '🐈‍⬛', 'Bloß nicht behalten', 8, ansicht.peterView),
  spiel('maexchen', 'wuerfel', 'Mäxchen', '🤥', 'Würfeln und bluffen', 10, ansicht.maexchenView, [leben]),
  spiel('schocken', 'wuerfel', 'Schocken', '🍺', 'Kneipenwürfeln', 8, ansicht.schockenView, [
    { key: 'rules', label: 'Regeln', choices: [['original', 'Zwei Hälften + Finale'], ['party', 'Kurz: eine Hälfte']], default: 'original' },
  ]),
];
