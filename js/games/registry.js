// Neues Spiel = neue Datei + ein Eintrag hier.
// Schnittstelle: id, name, emoji, tagline, category, min, max,
//   create(ids, rnd), action(state, id, move, rnd), view(state, id),
//   turnOf(state), removePlayer(state, id), mount(root, api) -> { update(data), destroy() }
import kniffel from './kniffel.js';
import uno from './uno.js';
import maedn from './maedn.js';
import brett from './brett.js';
import tisch from './tisch.js';
import karten from './karten.js';
import stich from './stich.js';
import party from './party.js';
import katalog from './katalog.js';
import strassen from './strassen.js';
import casino from './casino.js';

export const CATEGORIES = [
  ['karten', 'Kartenspiele'],
  ['wuerfel', 'Würfelspiele'],
  ['brett', 'Brettspiele'],
  ['party', 'Wörter & Party'],
  ['casino', 'Casino'],
];
export const GAMES = [kniffel, uno, maedn, ...brett, ...tisch, ...karten, ...stich, ...party, ...katalog, strassen, casino];
export const DEFAULT_GAME = kniffel.id;
export const getGame = (id) => GAMES.find((g) => g.id === id);
