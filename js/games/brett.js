// Brettspiele für die Spieleliste.
import * as regeln from './logic/brett.js';
import { turnOf } from './logic/kit.js';
import * as ansicht from './views/brett.js';

const spiel = (id, name, emoji, tagline, max, mount, options) => {
  const logic = regeln[id];
  return {
    id, name, emoji, tagline, category: 'brett', min: 2, max,
    create: logic.create,
    action: logic.action,
    auto: logic.auto,
    view: logic.view ?? ((state) => state),
    turnOf,
    options,
    actors: logic.actors,
    removePlayer: logic.removePlayer ?? ((state, player) => regeln.leave(state, player)),
    mount,
  };
};

const schalter = (key, label, aus, an, standard = 0) => ({ key, label, choices: [[0, aus], [1, an]], default: standard });

export default [
  spiel('muehle', 'Mühle', '⚪', 'Drei in eine Reihe', 2, ansicht.muehleView,
    [schalter('fly', 'Mit drei Steinen springen', 'aus', 'an', 1)]),
  spiel('schach', 'Schach', '♞', 'Setz den König matt', 2, ansicht.schachView),
  spiel('dame', 'Dame', '⚫', 'Schlagen und überspringen', 2, ansicht.dameView,
    [schalter('force', 'Schlagzwang', 'aus', 'an', 1), schalter('backward', 'Steine schlagen rückwärts', 'aus', 'an')]),
  spiel('halma', 'Halma', '✳️', 'Quer über den Stern', 6, ansicht.halmaView),
  spiel('leiterspiel', 'Leiterspiel', '🪜', 'Hoch hinauf, schnell hinunter', 6, ansicht.leiterView,
    [schalter('over', 'Ins Ziel', 'genau würfeln', 'auch mit mehr'), schalter('six', 'Nach einer 6', 'weiter', 'nochmal')]),
  spiel('viergewinnt', 'Vier Gewinnt', '🔴', 'Vier in einer Reihe', 2, ansicht.viergewinntView),
  spiel('schiffe', 'Schiffe versenken', '🚢', 'Treffer und versenkt', 2, ansicht.schiffeView),
  spiel('kaesekaestchen', 'Käsekästchen', '⬜', 'Kästchen für Kästchen', 4, ansicht.kaeseView),
];
