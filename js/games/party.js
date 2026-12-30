// Wort-, Party- und Zeichenspiele für die Spieleliste.
import * as party from './logic/party.js';
import * as zeichnen from './logic/zeichnen.js';
import * as wortbombe from './logic/wortbombe.js';
import * as meme from './logic/meme.js';
import * as geo from './logic/geo.js';
import * as knall from './logic/knall.js';
import { knallView } from './views/knall.js';
import { geoView } from './views/geo.js';
import { turnOf } from './logic/kit.js';
import * as ansicht from './views/party.js';
import { ratenView, garticView } from './views/zeichnen.js';

const spiel = (logic, id, name, emoji, tagline, min, max, mount, extra = {}) => ({
  id, name, emoji, tagline, category: 'party', min, max, mount, turnOf,
  create: logic.create,
  action: logic.action,
  auto: logic.auto,
  view: logic.view ?? ((state) => state),
  actors: logic.actors,
  removePlayer: logic.removePlayer,
  secretTurns: logic.secretTurns,
  // Spiele mit eigener Uhr
  ...(logic.expire ? { ownClock: true, timer: logic.timer, expire: logic.expire, clockKey: logic.clockKey } : {}),
  ...extra,
});

const option = (key, label, choices, fallback) => ({ key, label, choices, default: fallback });
const runden = (label, values, fallback) => option('rounds', label, values.map((v) => [v, String(v)]), fallback);
const sekunden = (values, fallback) => option('seconds', 'Zeit', values.map((v) => [v, `${v} s`]), fallback);

export default [
  spiel(knall, 'knall', 'Knallkiste', '🧨', 'Laufen, legen, in Deckung', 2, 10, knallView, {
    ownClock: true,
    bots: false,
    step: knall.step,
    online: true,
    clockKey: knall.clockKey,
    options: [{ key: 'goal', label: 'Siege zum Gewinnen', choices: [[1, '1'], [3, '3'], [5, '5']], default: 3 }],
  }),
  spiel(geo, 'geo', 'Wo ist das?', '🌍', 'Foto ansehen, auf der Karte tippen', 2, 10, geoView, {
    ownClock: true,
    bots: false,
    timer: geo.timer,
    expire: geo.expire,
    clockKey: geo.clockKey,
    options: [
      { key: 'map', label: 'Karte', choices: [['welt', 'Welt'], ['europa', 'Europa'], ['deutschland', 'Deutschland']], default: 'welt' },
      { key: 'rounds', label: 'Runden', choices: [[3, '3'], [5, '5'], [10, '10']], default: 5 },
      { key: 'seconds', label: 'Ratezeit', choices: [[30, '30 s'], [60, '60 s'], [120, '120 s']], default: 60 },
    ],
  }),
  spiel(meme, 'meme', 'Meme-Schmiede', '🖼️', 'Bild, Spruch, Abstimmung', 3, 10, ansicht.memeView, {
    ownClock: true,
    timer: meme.timer,
    expire: meme.expire,
    clockKey: meme.clockKey,
    options: [
      { key: 'rounds', label: 'Runden', choices: [[2, '2'], [3, '3'], [5, '5']], default: 3 },
      { key: 'seconds', label: 'Schreibzeit', choices: [[60, '60 s'], [90, '90 s'], [150, '150 s']], default: 90 },
    ],
  }),
  spiel(wortbombe, 'wortbombe', 'Wortbombe', '💣', 'Schnell ein Wort, bevor es knallt', 2, 10, ansicht.bombeView, {
    bots: false,
    ownClock: true,
    hideClock: true,
    timer: wortbombe.timer,
    expire: wortbombe.expire,
    clockKey: wortbombe.clockKey,
    options: [{ key: 'lives', label: 'Leben', choices: [[2, '2'], [3, '3'], [5, '5']], default: 3 }],
  }),
  spiel(party.cah, 'cah', 'Cards Against Humanity', '😈', 'Die fieseste Antwort gewinnt', 3, 10, ansicht.cahView, {
    options: [
      option('pack', 'Kartenpack', [['alle', 'Alle'], ['alltag', 'Alltag'], ['party', 'Party'], ['buero', 'Büro']], 'alle'),
      option('goal', 'Punkte zum Sieg', [[3, '3'], [5, '5'], [8, '8']], 5),
    ],
  }),
  spiel(party.slf, 'slf', 'Stadt Land Fluss', '✏️', 'Schnell sein lohnt sich', 2, 10, ansicht.slfView, {
    options: [runden('Runden', [3, 5, 8], 5), sekunden([60, 90, 150], 90)],
  }),
  spiel(party.hitster, 'hitster', 'Hitster', '🎵', 'Songs von 1940 bis heute einordnen', 2, 10, ansicht.hitsterView, {
    options: [option('goal', 'Karten zum Sieg', [[5, '5'], [7, '7'], [10, '10']], 7)],
    online: true,
    hostMove: (move) => ['retry', 'art', 'url'].includes(move?.type),
  }),
  spiel(party.werwolf, 'werwolf', 'Werwolf', '🐺', 'Wer lügt im Dorf?', 6, 10, ansicht.werwolfView, {
    options: [sekunden([60, 120, 300], 120)],
  }),
  spiel(zeichnen.montagsmaler, 'montagsmaler', 'Montagsmaler', '🎨', 'Zeichnen und raten', 3, 10, ratenView, {
    bots: false, options: [runden('Runden', [1, 2, 3], 2), sekunden([45, 60, 90], 60)],
  }),
  spiel(zeichnen.gartic, 'gartic', 'Gartic Phone', '📞', 'Stille Post mit Zeichnen', 4, 10, garticView, { bots: false }),
  spiel(zeichnen.skribbl, 'skribbl', 'Skribbl.io', '🖌️', 'Zeichnen, raten, punkten', 2, 10, ratenView, {
    bots: false, options: [runden('Runden', [1, 2, 3], 2), sekunden([60, 80, 120], 80)],
  }),
  spiel(party.codenames, 'codenames', 'Codenames', '🕵️', 'Geheimagenten mit einem Wort finden', 4, 10, ansicht.codenamesView, { bots: false }),
  spiel(party.galgen, 'galgen', 'Galgenmännchen', '🔤', 'Buchstabe für Buchstabe', 2, 8, ansicht.galgenView, {
    options: [runden('Wörter', [3, 5, 8], 5)],
  }),
];
