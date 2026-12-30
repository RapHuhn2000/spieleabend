// Straßenkönig: Regeln in logic/strassen.js, Oberfläche in views/strassen.js.
import * as logic from './logic/strassen.js';
import { turnOf } from './logic/kit.js';
import { strassenView } from './views/strassen.js';

const choice = (key, label, choices, standard) => ({ key, label, choices, default: standard });
const onOff = (key, label, standard) => choice(key, label, [[0, 'aus'], [1, 'an']], standard);

export default {
  id: 'strassen',
  category: 'brett',
  name: 'Straßenkönig',
  emoji: '👑',
  tagline: 'Kaufen, bauen, Miete kassieren',
  min: 2,
  max: 8,
  options: [
    choice('board', 'Brett', [[0, 'Klassisch'], [1, 'Ruhrpott'], [2, 'Bochum'], [3, 'Nachtleben 18+']], 0),
    choice('money', 'Startgeld', [[1000, '1000 €'], [1500, '1500 €'], [2500, '2500 €']], 1500),
    choice('rounds', 'Ende', [[0, 'bis einer übrig ist'], [15, 'nach 15 Runden'], [30, 'nach 30 Runden']], 0),
    choice('deal', 'Grundstücke zum Start', [[0, 'keine'], [2, '2 je Person'], [4, '4 je Person']], 0),
    onOff('auction', 'Nicht gekauft wird versteigert', 1),
    onOff('parking', 'Jackpot auf Frei Parken', 0),
    onOff('double', 'Genau auf Start: doppelt', 0),
    onOff('jailrent', 'Miete auch im Gefängnis', 1),
    onOff('even', 'Gleichmäßig bauen', 1),
  ],
  create: logic.create,
  action: logic.action,
  auto: logic.auto,
  actors: logic.actors,
  view: (state) => { const { luck, hood, ...open } = state; return open; },
  turnOf,
  removePlayer: logic.removePlayer,
  mount: strassenView,
};
