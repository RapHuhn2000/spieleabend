// Kniffel-Regeln (rein, ohne DOM).
import { RoomError } from '../../core/errors.js';

export const CATEGORIES_OF_SHEET = [
  ['n1', 'Einser'], ['n2', 'Zweier'], ['n3', 'Dreier'], ['n4', 'Vierer'], ['n5', 'Fünfer'], ['n6', 'Sechser'],
  ['p3', 'Dreierpasch'], ['p4', 'Viererpasch'], ['fh', 'Full House'], ['ks', 'Kleine Straße'], ['gs', 'Große Straße'],
  ['kn', 'Kniffel'], ['ch', 'Chance'],
];
const KEYS = CATEGORIES_OF_SHEET.map(([key]) => key);

export function score(cat, dice) {
  const count = [0, 0, 0, 0, 0, 0, 0];
  dice.forEach((d) => count[d]++);
  const sum = dice.reduce((a, b) => a + b, 0);
  const max = Math.max(...count);
  const run = (length) => {
    let r = 0;
    for (let v = 1; v <= 6; v++) {
      r = count[v] ? r + 1 : 0;
      if (r >= length) return true;
    }
    return false;
  };
  if (cat[0] === 'n') return Number(cat[1]) * count[Number(cat[1])];
  switch (cat) {
    case 'p3': return max >= 3 ? sum : 0;
    case 'p4': return max >= 4 ? sum : 0;
    case 'fh': return count.includes(3) && count.includes(2) ? 25 : 0;
    case 'ks': return run(4) ? 30 : 0;
    case 'gs': return run(5) ? 40 : 0;
    case 'kn': return max === 5 ? 50 : 0;
    case 'ch': return sum;
    default: throw new RoomError('Unbekanntes Feld.');
  }
}

export function totals(sheet) {
  const part = (keys) => keys.reduce((a, k) => a + (sheet.scores[k] ?? 0), 0);
  const upper = part(KEYS.slice(0, 6));
  const bonus = upper >= 63 ? 35 : 0;
  return { upper, bonus, extra: sheet.extra, total: upper + bonus + part(KEYS.slice(6)) + sheet.extra };
}

const newTurn = () => ({ dice: [1, 2, 3, 4, 5], held: [false, false, false, false, false], rolls: 0 });

export function create(ids, _rnd, settings = {}) {
  return {
    bonus: settings.rules !== 'ohne',
    order: [...ids],
    sheets: Object.fromEntries(ids.map((id) => [id, { scores: {}, extra: 0 }])),
    turn: 0,
    ...newTurn(),
    rolled: [],
    rollNo: 0,
    last: null,
    seq: 0,
    over: false,
  };
}

export const turnOf = (state) => (state.over ? null : state.order[state.turn]);
const allFull = (s) => s.order.every((id) => KEYS.every((k) => s.sheets[id].scores[k] !== undefined));

export function action(state, id, move, rnd) {
  if (state.over) throw new RoomError('Die Runde ist vorbei.');
  if (turnOf(state) !== id) throw new RoomError('Du bist nicht dran.');
  const s = structuredClone(state);
  s.seq += 1;
  if (move?.type === 'roll') {
    if (s.rolls >= 3) throw new RoomError('Kein Wurf mehr frei – trag etwas ein.');
    if (s.rolls === 0) s.held = [false, false, false, false, false];
    s.rolled = [0, 1, 2, 3, 4].filter((i) => !s.held[i]);
    for (const i of s.rolled) s.dice[i] = 1 + Math.floor(rnd() * 6);
    s.rolls += 1;
    s.rollNo += 1;
    s.last = null;
  } else if (move?.type === 'hold') {
    const die = move.die;
    if (!Number.isInteger(die) || die < 0 || die > 4 || s.rolls === 0 || s.rolls >= 3) {
      throw new RoomError('Halten geht gerade nicht.');
    }
    s.held[die] = !s.held[die];
  } else if (move?.type === 'enter') {
    const sheet = s.sheets[id];
    if (s.rolls === 0 || !KEYS.includes(move.cat) || sheet.scores[move.cat] !== undefined) {
      throw new RoomError('Dieses Feld geht nicht.');
    }
    // Hausregel: jeder weitere Kniffel bringt 50 extra, wenn das Kniffelfeld schon 50 hat
    if (s.bonus && score('kn', s.dice) === 50 && sheet.scores.kn === 50) sheet.extra += 50;
    sheet.scores[move.cat] = score(move.cat, s.dice);
    s.last = { by: id, cat: move.cat, points: sheet.scores[move.cat] };
    Object.assign(s, newTurn());
    s.over = allFull(s);
    if (!s.over) s.turn = (s.turn + 1) % s.order.length;
  } else {
    throw new RoomError('Unbekannter Zug.');
  }
  return s;
}

/** Einfacher Bot: häufigste Zahl halten, dann das wertvollste freie Feld nehmen. */
export function auto(state) {
  if (state.rolls === 0) return { type: 'roll' };
  const sheet = state.sheets[turnOf(state)];
  const free = KEYS.filter((k) => sheet.scores[k] === undefined);
  const value = (k) => score(k, state.dice);
  if (state.rolls < 3 && !free.some((k) => ['kn', 'gs', 'fh'].includes(k) && value(k) > 0)) {
    const count = (v) => state.dice.filter((d) => d === v).length;
    const target = [6, 5, 4, 3, 2, 1].reduce((best, v) => (count(v) > count(best) ? v : best), 6);
    const wrong = state.dice.findIndex((d, i) => state.held[i] !== (d === target));
    if (wrong >= 0) return { type: 'hold', die: wrong };
    return { type: 'roll' };
  }
  // Nichts Passendes: lieber ein schweres Feld streichen
  const sacrifice = ['n1', 'kn', 'n2', 'gs', 'p4', 'n3', 'fh', 'ks', 'n4', 'p3', 'n5', 'n6', 'ch'];
  const weight = (k) => (k[0] === 'n' ? value(k) - 3 * Number(k[1]) + 20 : value(k));
  const best = [...free].sort((a, b) => weight(b) - weight(a))[0];
  return { type: 'enter', cat: value(best) > 0 ? best : sacrifice.find((k) => free.includes(k)) };
}

export const view = (state) => state;

export function removePlayer(state, id) {
  const s = structuredClone(state);
  const index = s.order.indexOf(id);
  if (index < 0) return s;
  s.order.splice(index, 1);
  delete s.sheets[id];
  if (index === s.turn) Object.assign(s, newTurn());
  if (index < s.turn) s.turn -= 1;
  s.turn %= s.order.length;
  s.over = s.over || allFull(s);
  return s;
}
