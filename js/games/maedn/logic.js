// Regeln von „Mensch ärgere dich nicht“ (rein, ohne DOM).
// Position einer Figur, aus Sicht des eigenen Sitzes: -1 Haus, 0..39 Laufbahn, 40..43 Ziel.
import { RoomError } from '../../core/errors.js';

export const HOME = -1;
export const TRACK_LENGTH = 40;
const LAST = 43;
const SEATS = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };

/** Laufbahnfeld (0..39) auf dem Brett für die Position eines Sitzes. */
export const fieldOf = (seat, pos) => (seat * 10 + pos) % TRACK_LENGTH;

function canMove(state, id, index, die) {
  const mine = state.pieces[id];
  const pos = mine[index];
  if (pos === HOME) return die === 6 && !mine.includes(0);
  const target = pos + die;
  // Überspringen ist überall erlaubt, nur stehen dürfen zwei eigene nicht auf einem Feld
  return target <= LAST && !mine.includes(target);
}

function captures(state, id, index, die) {
  const pos = state.pieces[id][index];
  const target = pos === HOME ? 0 : pos + die;
  if (target >= TRACK_LENGTH) return [];
  const field = fieldOf(state.seats[id], target);
  const hit = [];
  for (const other of state.order) {
    if (other === id) continue;
    state.pieces[other].forEach((p, i) => {
      if (p >= 0 && p < TRACK_LENGTH && fieldOf(state.seats[other], p) === field) hit.push([other, i]);
    });
  }
  return hit;
}

/** Figuren, die mit dieser Augenzahl gezogen werden dürfen (inkl. Zugzwänge). */
export function legalMoves(state, id, die) {
  const mine = state.pieces[id];
  const all = [0, 1, 2, 3].filter((i) => canMove(state, id, i, die));
  if (mine.includes(HOME)) {
    // Mit einer 6 muss eine Figur aus dem Haus, sonst muss das Startfeld geräumt werden
    const leaving = all.filter((i) => mine[i] === HOME);
    if (leaving.length) return leaving;
    const onStart = all.filter((i) => mine[i] === 0);
    if (onStart.length) return onStart;
  }
  if (state.mustCapture) {
    const hitting = all.filter((i) => captures(state, id, i, die).length);
    if (hitting.length) return hitting;
  }
  return all;
}

/** Drei Versuche gibt es, wenn nichts auf der Bahn steht und das Ziel aufgerückt ist. */
function stuck(mine) {
  const inGoal = mine.filter((p) => p >= TRACK_LENGTH).sort((a, b) => b - a);
  return mine.every((p) => p === HOME || p >= TRACK_LENGTH) && inGoal.every((p, i) => p === LAST - i);
}

function nextTurn(s) {
  s.turn = (s.turn + 1) % s.order.length;
  s.phase = 'roll';
  s.tries = 0;
}

export function create(ids, rnd, options = {}) {
  const seats = SEATS[ids.length];
  return {
    order: [...ids],
    seats: Object.fromEntries(ids.map((id, i) => [id, seats[i]])),
    // Alle beginnen im Haus und brauchen eine 6; wahlweise steht eine Figur schon am Start
    pieces: Object.fromEntries(ids.map((id) => [id, [options.start === 'eins' ? 0 : HOME, HOME, HOME, HOME]])),
    turn: 0,
    phase: 'roll',
    die: null,
    tries: 0,
    legal: [],
    mustCapture: !!options.mustCapture,
    last: null,
    seq: 0,
    over: false,
    winner: null,
  };
}

export const turnOf = (state) => (state.over ? null : state.order[state.turn]);

export function action(state, id, move, rnd) {
  if (state.over) throw new RoomError('Die Runde ist vorbei.');
  if (turnOf(state) !== id) throw new RoomError('Du bist nicht dran.');
  const s = structuredClone(state);

  if (move?.type === 'roll') {
    if (s.phase !== 'roll') throw new RoomError('Zieh erst eine Figur.');
    const die = 1 + Math.floor(rnd() * 6);
    s.die = die;
    s.seq += 1;
    s.last = { type: 'roll', by: id, die };
    s.legal = legalMoves(s, id, die);
    if (s.legal.length) {
      s.phase = 'move';
    } else if (die === 6) {
      s.tries = 0;
    } else if (stuck(s.pieces[id]) && s.tries < 2) {
      s.tries += 1;
    } else {
      nextTurn(s);
    }
    return s;
  }

  if (move?.type === 'piece') {
    if (s.phase !== 'move') throw new RoomError('Erst würfeln.');
    const index = move.index;
    if (!s.legal.includes(index)) throw new RoomError('Diese Figur darf gerade nicht ziehen.');
    const hit = captures(s, id, index, s.die);
    for (const [other, i] of hit) s.pieces[other][i] = HOME;
    const pos = s.pieces[id][index];
    s.pieces[id][index] = pos === HOME ? 0 : pos + s.die;
    s.seq += 1;
    s.last = { type: 'piece', by: id, die: s.die, captured: hit.map(([other]) => other) };
    s.legal = [];
    if (s.pieces[id].every((p) => p >= TRACK_LENGTH)) {
      s.over = true;
      s.winner = id;
    } else if (s.die === 6) {
      s.phase = 'roll';
      s.tries = 0;
    } else {
      nextTurn(s);
    }
    return s;
  }

  throw new RoomError('Unbekannter Zug.');
}

/** Zug für Bots und bei abgelaufener Zeit: rauswerfen, sonst ins Ziel, sonst die vorderste Figur. */
export function auto(state) {
  if (state.phase === 'roll') return { type: 'roll' };
  const id = turnOf(state);
  const mine = state.pieces[id];
  const value = (i) => (captures(state, id, i, state.die).length ? 1000 : 0)
    + (mine[i] !== HOME && mine[i] + state.die >= TRACK_LENGTH ? 500 : 0)
    + mine[i];
  const index = [...state.legal].sort((a, b) => value(b) - value(a))[0];
  return { type: 'piece', index };
}

export const view = (state) => state;

export function removePlayer(state, id) {
  const s = structuredClone(state);
  const index = s.order.indexOf(id);
  if (index < 0) return s;
  const wasTurn = index === s.turn;
  s.order.splice(index, 1);
  delete s.pieces[id];
  delete s.seats[id];
  if (index < s.turn) s.turn -= 1;
  s.turn %= s.order.length;
  if (s.over) return s;
  if (wasTurn) {
    s.phase = 'roll';
    s.tries = 0;
    s.legal = [];
  } else if (s.phase === 'move') {
    s.legal = legalMoves(s, turnOf(s), s.die);
    if (!s.legal.length) s.phase = 'roll';
  }
  return s;
}
