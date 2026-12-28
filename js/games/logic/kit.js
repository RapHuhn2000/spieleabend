// Gemeinsames für alle Spielregeln (rein, ohne DOM).
// Jeder Stand hat: order, turn, over, winners[], msg (mit {p1} als Namensplatzhalter), tally {id: Text}.
import { RoomError } from '../../core/errors.js';

export const fail = (text) => { throw new RoomError(text); };
export const copy = (state) => structuredClone(state);
export const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
export const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];

export function shuffle(list, rnd) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export const base = (ids) => ({ order: [...ids], turn: 0, over: false, winners: [], msg: '', tally: {} });
export const turnOf = (s) => (s.over ? null : s.order[s.turn]);
export const next = (s, steps = 1) => { s.turn = (s.turn + steps) % s.order.length; };

export function must(s, id) {
  if (s.over) fail('Die Runde ist vorbei.');
  if (s.order[s.turn] !== id) fail('Du bist nicht dran.');
}

export function end(s, winners, msg) {
  s.over = true;
  s.winners = winners;
  if (msg !== undefined) s.msg = msg;
}

/** Sitzplatz aus der Reihenfolge nehmen; liefert, ob er gerade dran war. */
export function drop(s, id) {
  const index = s.order.indexOf(id);
  if (index < 0) return false;
  const was = index === s.turn;
  s.order.splice(index, 1);
  if (index < s.turn) s.turn -= 1;
  s.turn %= Math.max(1, s.order.length);
  delete s.tally[id];
  return was;
}

/** Alle mit dem höchsten Wert. */
export const best = (ids, value) => {
  const top = Math.max(...ids.map(value));
  return ids.filter((id) => value(id) === top);
};

/** Auflösung am Rundenende für alle sichtbar machen (siehe ui/showcase.js). */
export function showcase(s, title, rows) {
  s.show = { n: (s.show?.n ?? 0) + 1, title, rows: rows.filter((row) => row.cards.length) };
}
