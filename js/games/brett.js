// Brettspiele für die Spieleliste.
import * as regeln from './logic/brett.js';
import { turnOf } from './logic/kit.js';
import * as ansicht from './views/brett.js';

const spiel = (id, name, emoji, tagline, max, mount) => {
  const logic = regeln[id];
  return {
    id, name, emoji, tagline, category: 'brett', min: 2, max,
    create: logic.create,
    action: logic.action,
    auto: logic.auto,
    view: logic.view ?? ((state) => state),
    turnOf,
    actors: logic.actors,
    removePlayer: logic.removePlayer ?? ((state, player) => regeln.leave(state, player)),
    mount,
  };
};

export default [
  spiel('muehle', 'Mühle', '⚪', 'Drei in eine Reihe', 2, ansicht.muehleView),
  spiel('schach', 'Schach', '♞', 'Setz den König matt', 2, ansicht.schachView),
  spiel('dame', 'Dame', '⚫', 'Schlagen und überspringen', 2, ansicht.dameView),
  spiel('halma', 'Halma', '✳️', 'Quer über den Stern', 6, ansicht.halmaView),
  spiel('leiterspiel', 'Leiterspiel', '🪜', 'Hoch hinauf, schnell hinunter', 6, ansicht.leiterView),
  spiel('viergewinnt', 'Vier Gewinnt', '🔴', 'Vier in einer Reihe', 2, ansicht.viergewinntView),
  spiel('schiffe', 'Schiffe versenken', '🚢', 'Treffer und versenkt', 2, ansicht.schiffeView),
  spiel('kaesekaestchen', 'Käsekästchen', '⬜', 'Kästchen für Kästchen', 4, ansicht.kaeseView),
];
