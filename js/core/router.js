// Spiel-Router: lädt das Modul zur laufenden Partie und hält es aktuell.
import { getGame } from '../games/registry.js';

export function createRouter(container, api) {
  let current = null; // { n, instance }

  function close() {
    current?.instance.destroy();
    current = null;
    container.replaceChildren();
  }

  function render(snapshot) {
    const match = snapshot.match;
    if (!match) return close();
    const game = getGame(match.gameId);
    if (!current || current.n !== match.n) {
      close();
      current = { n: match.n, instance: game.mount(container, api) };
    }
    current.instance.update({
      state: match.state,
      players: snapshot.players,
      seats: match.players,
      me: snapshot.me,
      actors: match.actors,
      isHost: snapshot.me === snapshot.host,
    });
  }

  return { render, close };
}
