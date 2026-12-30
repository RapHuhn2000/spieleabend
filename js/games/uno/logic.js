// UNO-Regeln (rein, ohne DOM). Karte: { c: Farbe 0..3 oder null, v: '0'..'9' | 'skip' | 'rev' | '+2' | 'wild' | '+4' }
import { RoomError } from '../../core/errors.js';

export function deck() {
  const cards = [];
  for (let c = 0; c < 4; c++) {
    cards.push({ c, v: '0' });
    for (const v of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'rev', '+2']) cards.push({ c, v }, { c, v });
  }
  for (let i = 0; i < 4; i++) cards.push({ c: null, v: 'wild' }, { c: null, v: '+4' });
  return cards;
}

function shuffle(list, rnd) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export const fits = (card, top, color) => card.c === null || card.c === color || card.v === top.v;

/** +4 darf nur legen, wer die aktuelle Farbe nicht auf der Hand hat. */
export const playable = (card, hand, top, color) => fits(card, top, color) && !(card.v === '+4' && hand.some((other) => other.c === color));

/** Punktwert einer Restkarte nach der offiziellen Zählweise. */
export const cardPoints = (card) => (card.c === null ? 50 : card.v.length === 1 ? Number(card.v) : 20);

function deal(ids, rnd, size) {
  const draw = shuffle(deck(), rnd);
  const hands = Object.fromEntries(ids.map((id) => [id, draw.splice(0, size)]));
  // Die erste offene Karte ist immer eine Zahl
  const start = draw.splice(draw.findIndex((card) => card.c !== null && card.v.length === 1), 1)[0];
  return { dir: 1, hands, deck: draw, used: [], top: start, color: start.c, drawn: false, said: {}, catchable: null, pending: 0 };
}

export function create(ids, rnd, options = {}) {
  const size = options.hand ?? 7;
  return {
    order: [...ids], turn: 0, ...deal(ids, rnd, size), last: null, seq: 0, over: false, winner: null,
    size, target: options.target ?? 0, stacking: !!options.stack, round: 1, points: Object.fromEntries(ids.map((id) => [id, 0])),
  };
}

/** Womit man einen offenen Stapel verlängern darf: +2 mit +2 oder +4, +4 nur mit +4. */
export const canExtend = (state, card) => card.v === '+4' || (card.v === '+2' && state.top.v === '+2');

/** Passt die Karte gerade? Bei offenem Stapel geht nur Verlängern. */
export const allowed = (state, card, hand) => (state.pending ? canExtend(state, card) : playable(card, hand, state.top, state.color));

export const turnOf = (state) => (state.over ? null : state.order[state.turn]);
const step = (s, count = 1) => {
  const n = s.order.length;
  s.turn = (((s.turn + s.dir * count) % n) + n) % n;
  s.turns = (s.turns ?? 0) + 1;
  s.drawn = false;
};

function give(s, id, count, rnd) {
  for (let i = 0; i < count; i++) {
    if (!s.deck.length) s.deck = shuffle(s.used.splice(0), rnd);
    if (!s.deck.length) return;
    s.hands[id].push(s.deck.pop());
  }
  s.said[id] = false;
}

export function action(state, id, move, rnd) {
  if (state.over) throw new RoomError('Die Runde ist vorbei.');
  if (!state.order.includes(id)) throw new RoomError('Du spielst nicht mit.');
  const s = structuredClone(state);
  s.seq += 1;

  // „UNO!“ und „Erwischt!“ gehen auch außerhalb des eigenen Zugs
  if (move?.type === 'uno') {
    if (s.hands[id].length > 2) throw new RoomError('Du hast noch zu viele Karten.');
    s.said[id] = true;
    if (s.catchable === id) s.catchable = null;
    s.last = { type: 'uno', by: id };
    return s;
  }
  if (move?.type === 'catch') {
    const target = s.catchable;
    if (!target || target === id) throw new RoomError('Da gibt es niemanden zu erwischen.');
    give(s, target, 2, rnd);
    s.catchable = null;
    s.last = { type: 'catch', by: id, target };
    return s;
  }

  if (turnOf(state) !== id) throw new RoomError('Du bist nicht dran.');
  s.catchable = null;

  if (move?.type === 'draw') {
    if (s.drawn) throw new RoomError('Du hast schon gezogen.');
    const before = s.hands[id].length;
    if (s.pending) {
      give(s, id, s.pending, rnd);
      s.pending = 0;
      s.last = { type: 'draw', by: id };
      step(s);
      return s;
    }
    give(s, id, 1, rnd);
    s.last = { type: 'draw', by: id };
    const card = s.hands[id][before];
    if (card && playable(card, s.hands[id], s.top, s.color)) s.drawn = true;
    else step(s);
    return s;
  }
  if (move?.type === 'pass') {
    if (!s.drawn) throw new RoomError('Zieh erst eine Karte.');
    s.last = { type: 'pass', by: id };
    step(s);
    return s;
  }
  if (move?.type !== 'play') throw new RoomError('Unbekannter Zug.');

  const hand = s.hands[id];
  const index = move.index;
  if (!Number.isInteger(index) || index < 0 || index >= hand.length) throw new RoomError('Diese Karte hast du nicht.');
  // Nach dem Ziehen darf nur die gezogene Karte gelegt werden
  if (s.drawn && index !== hand.length - 1) throw new RoomError('Jetzt nur die gezogene Karte.');
  const card = hand[index];
  if (s.pending) {
    // Beim Verlängern zählt weder die Farbe noch die Sperre für +4
    if (!canExtend(s, card)) throw new RoomError('Verlängere den Stapel oder zieh ihn.');
  } else if (!fits(card, s.top, s.color)) throw new RoomError('Die Karte passt nicht.');
  else if (!playable(card, hand, s.top, s.color)) throw new RoomError('+4 geht nur, wenn du die Farbe nicht hast.');
  if (card.c === null && ![0, 1, 2, 3].includes(move.color)) throw new RoomError('Wähle eine Farbe.');

  hand.splice(index, 1);
  s.used.push(s.top);
  s.top = card;
  s.color = card.c ?? move.color;
  s.last = { type: 'play', by: id, card };

  if (!hand.length) {
    // Eine letzte Ziehkarte wirkt noch, ihre Karten zählen mit
    if (card.v === '+2' || card.v === '+4') {
      step(s);
      give(s, turnOf(s), s.pending + (card.v === '+2' ? 2 : 4), rnd);
      s.pending = 0;
    }
    finishRound(s, id, card, rnd);
    return s;
  }
  if (hand.length === 1 && !s.said[id]) s.catchable = id;

  if (card.v === 'rev') {
    s.dir *= -1;
    // Zu zweit wirkt der Richtungswechsel wie Aussetzen
    step(s, s.order.length === 2 ? 2 : 1);
  } else if (card.v === 'skip') {
    step(s, 2);
  } else if ((card.v === '+2' || card.v === '+4') && s.stacking) {
    s.pending += card.v === '+2' ? 2 : 4;
    step(s);
  } else if (card.v === '+2' || card.v === '+4') {
    step(s);
    give(s, turnOf(s), card.v === '+2' ? 2 : 4, rnd);
    step(s);
  } else {
    step(s);
  }
  return s;
}

function finishRound(s, id, card, rnd) {
  const gain = s.order.reduce((sum, other) => sum + s.hands[other].reduce((n, c) => n + cardPoints(c), 0), 0);
  s.points[id] += gain;
  const done = !s.target || s.points[id] >= s.target;
  const title = s.target ? `{${id}} gewinnt Runde ${s.round} mit ${gain} Punkten` : `{${id}} hat keine Karten mehr!`;
  s.show = { n: s.round, title, rows: [{ id, label: 'letzte Karte', win: true, cards: [card] }] };
  if (done) {
    s.over = true;
    s.winner = id;
    return;
  }
  s.round += 1;
  s.turn = (s.round - 1) % s.order.length;
  Object.assign(s, deal(s.order, rnd, s.size));
}

/** Zug für Bots und bei abgelaufener Zeit. */
export function auto(state) {
  const id = turnOf(state);
  const hand = state.hands[id];
  if (hand.length <= 2 && !state.said[id]) return { type: 'uno' };
  const usable = hand.map((card, index) => ({ card, index }))
    .filter(({ card, index }) => allowed(state, card, hand) && (!state.drawn || index === hand.length - 1))
    .sort((a, b) => Number(a.card.c === null) - Number(b.card.c === null));
  if (!usable.length) return { type: state.drawn ? 'pass' : 'draw' };
  const count = (c) => hand.filter((card) => card.c === c).length;
  const color = [1, 2, 3].reduce((best, c) => (count(c) > count(best) ? c : best), 0);
  return { type: 'play', index: usable[0].index, color };
}

export function view(state, id) {
  const { hands, deck: hidden, used, ...open } = state;
  return {
    ...open,
    deckSize: hidden.length,
    hand: hands[id] ?? [],
    sizes: Object.fromEntries(Object.entries(hands).map(([pid, h]) => [pid, h.length])),
  };
}

export function removePlayer(state, id) {
  const s = structuredClone(state);
  const index = s.order.indexOf(id);
  if (index < 0) return s;
  s.used.push(...s.hands[id]);
  delete s.hands[id];
  delete s.points[id];
  s.order.splice(index, 1);
  if (index === s.turn) s.drawn = false;
  if (index < s.turn || (index === s.turn && s.dir === -1)) s.turn -= 1;
  s.turn = (s.turn + s.order.length) % s.order.length;
  if (s.catchable === id) s.catchable = null;
  return s;
}
