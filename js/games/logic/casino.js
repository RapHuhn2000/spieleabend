// Casino (nur Spielchips): drei Walzenautomaten, Roulette und Blackjack.
// Alle spielen gleichzeitig und unabhängig; gewertet wird, wer am Ende die meisten Chips hat.
import { base, best, copy, drop, end, fail, isInt } from './kit.js';

export const BETS = [10, 50, 100, 500];
export const MIN_BET = BETS[0];
export const FREE_SPINS = 8;

// Symbol 6 ist der Joker; bei „free“ löst er ab drei Stück Freispiele aus
export const MACHINES = [
  { name: 'Fruchtfest', emoji: '🍒', symbols: ['🍒', '🍋', '🍇', '🍉', '🔔', '7️⃣', '⭐'], free: false, rate: 1 },
  { name: 'Schatz der Sphinx', emoji: '🔺', symbols: ['🏺', '🐫', '🪲', '👁️', '👑', '🦁', '🔺'], free: true, rate: 0.69 },
  { name: 'Tiefseefieber', emoji: '🐙', symbols: ['🐚', '🦀', '🐠', '🐙', '🐬', '🐳', '💎'], free: true, rate: 0.69 },
];
export const WILD = 6;
const WEIGHTS = [9, 8, 7, 6, 4, 3, 2];
// Gewinn je Linie als Vielfaches des Einsatzes: 3, 4 und 5 Gleiche von links
export const PAYS = [[0.8, 2.5, 7], [0.8, 3.5, 10], [1.5, 5, 13], [2.5, 7, 20], [5, 16, 50], [8, 33, 125], [16, 66, 250]];
// Fünf Gewinnlinien, je Walze die Zeile
export const LINES = [[1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2]];

export const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
export const RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];

/** Auszahlung samt Einsatz, falls die Wette auf die Zahl gewinnt, sonst 0. */
export function pays(key, n) {
  if (key === `n${n}`) return 36;
  if (n === 0) return 0;
  const hit = {
    red: RED.includes(n), black: !RED.includes(n), even: n % 2 === 0, odd: n % 2 === 1, low: n <= 18, high: n >= 19,
  };
  if (hit[key]) return 2;
  const third = { d1: n <= 12, d2: n > 12 && n <= 24, d3: n > 24, c1: n % 3 === 1, c2: n % 3 === 2, c3: n % 3 === 0 };
  return third[key] ? 3 : 0;
}
const isBet = (key) => /^(n([0-9]|[12][0-9]|3[0-6])|red|black|even|odd|low|high|d[123]|c[123])$/.test(key);

/** Würfelt ein Bild (5 Walzen × 3 Zeilen) und rechnet die Linien ab. */
export function spin(machine, bet, rnd) {
  const total = WEIGHTS.reduce((a, b) => a + b, 0);
  const symbol = () => {
    let r = rnd() * total;
    return WEIGHTS.findIndex((w) => (r -= w) < 0);
  };
  const grid = Array.from({ length: 5 }, () => [symbol(), symbol(), symbol()]);
  let win = 0;
  const hits = [];
  for (const line of LINES) {
    const row = line.map((y, x) => grid[x][y]);
    const sym = row.find((v) => v !== WILD) ?? WILD;
    let n = 0;
    while (n < 5 && (row[n] === sym || row[n] === WILD)) n++;
    if (n < 3) continue;
    win += Math.round(bet * PAYS[sym][n - 3] * MACHINES[machine].rate);
    for (let x = 0; x < n; x++) hits.push([x, line[x]]);
  }
  const scatters = MACHINES[machine].free ? grid.flat().filter((v) => v === WILD).length : 0;
  return { grid, win, hits, free: scatters >= 3 ? FREE_SPINS : 0 };
}

const card = (rnd) => ({ r: 1 + Math.floor(rnd() * 13), s: Math.floor(rnd() * 4) });
export function points(cards) {
  let sum = cards.reduce((a, c) => a + Math.min(c.r, 10), 0);
  if (sum <= 11 && cards.some((c) => c.r === 1)) sum += 10;
  return sum;
}
const natural = (cards) => cards.length === 2 && points(cards) === 21;

const DEFAULTS = { chips: 1000, plays: 25, bank: 1 };
export const BANK_LIMIT = 10_000_000;

export function create(ids, rnd, settings = {}) {
  const rules = { ...DEFAULTS, ...settings };
  const s = { ...base(ids), rules, chips: {}, start: {}, loaded: {}, left: {}, hand: {}, free: {}, last: {}, count: 0, msg: 'Faites vos jeux – viel Glück!' };
  for (const id of ids) { s.chips[id] = rules.chips; s.start[id] = rules.chips; s.left[id] = rules.plays; }
  score(s);
  return s;
}

function score(s) {
  for (const id of s.order) s.tally[id] = `${s.chips[id]} Chips · ${s.left[id]} Spiele`;
}

const playing = (s, id) => !!(s.hand[id] || s.free[id]) || (s.left[id] > 0 && s.chips[id] >= MIN_BET);
export const actors = (s) => (s.over ? [] : s.order.filter((id) => playing(s, id)));

function finish(s) {
  score(s);
  if (actors(s).length) return;
  // Wer mit Konto spielt, bringt unterschiedlich viel mit: es zählt der Gewinn des Abends
  const winners = best(s.order, (id) => s.chips[id] - s.start[id]);
  end(s, winners, 'Die Bank schließt – abgerechnet wird.');
}

function stake(s, id, amount) {
  if (s.left[id] <= 0) fail('Du hast keine Spiele mehr.');
  if (amount > s.chips[id]) fail('So viele Chips hast du nicht.');
  s.chips[id] -= amount;
  s.left[id] -= 1;
}

const report = (s, id, data) => { s.last[id] = { n: ++s.count, ...data }; };

/** Die Bank zieht bis 17, dann wird ausgezahlt. */
function settle(s, id, rnd) {
  const hand = s.hand[id];
  const mine = points(hand.cards);
  if (mine <= 21 && !natural(hand.cards)) while (points(hand.dealer) < 17) hand.dealer.push(card(rnd));
  const bank = points(hand.dealer);
  let back = 0;
  if (mine > 21) back = 0;
  else if (natural(hand.cards)) back = natural(hand.dealer) ? hand.bet : Math.floor(hand.bet * 2.5);
  else if (natural(hand.dealer)) back = 0;
  else if (bank > 21 || mine > bank) back = hand.bet * 2;
  else if (mine === bank) back = hand.bet;
  s.chips[id] += back;
  delete s.hand[id];
  report(s, id, { table: 'jack', cards: hand.cards, dealer: hand.dealer, bet: hand.bet, win: back });
}

export function action(state, id, move, rnd) {
  if (state.over) fail('Die Runde ist vorbei.');
  if (!move || typeof move !== 'object') fail('Ungültiger Zug.');
  // Gespeichertes Konto vom eigenen Gerät, nur vor dem ersten Spiel
  if (move.type === 'load') {
    if (!state.rules.bank || !state.order.includes(id) || state.loaded[id] || state.left[id] !== state.rules.plays) fail('Das Konto ist schon geladen.');
    if (!isInt(move.chips, 0, BANK_LIMIT)) fail('Ungültiger Kontostand.');
    const s = copy(state);
    s.loaded[id] = true;
    // Unter 100 Chips spendiert die Bank neues Startgeld
    s.chips[id] = s.start[id] = move.chips >= 100 ? move.chips : s.rules.chips;
    score(s);
    return s;
  }
  if (!actors(state).includes(id)) fail('Für dich ist Schluss.');
  const s = copy(state);
  const hand = s.hand[id];
  if (hand && !['hit', 'stand', 'double'].includes(move.type)) fail('Erst das Blatt zu Ende spielen.');
  if (move.type === 'slot') {
    const free = s.free[id];
    const machine = free ? free.machine : move.machine;
    const bet = free ? free.bet : move.bet;
    if (!isInt(machine, 0, MACHINES.length - 1)) fail('Diesen Automaten gibt es nicht.');
    if (free) { free.n -= 1; if (!free.n) delete s.free[id]; }
    else {
      if (!BETS.includes(bet)) fail('Ungültiger Einsatz.');
      stake(s, id, bet);
    }
    const result = spin(machine, bet, rnd);
    s.chips[id] += result.win;
    if (result.free) s.free[id] = { machine, bet, n: (s.free[id]?.n ?? 0) + result.free };
    report(s, id, { table: 'slot', machine, bet, ...result });
  } else if (move.type === 'roulette') {
    if (s.free[id]) fail('Erst die Freispiele drehen.');
    const bets = Object.entries(move.bets ?? {});
    if (!bets.length || bets.some(([key, v]) => !isBet(key) || !isInt(v, MIN_BET, s.chips[id]))) fail('Ungültige Wette.');
    const total = bets.reduce((a, [, v]) => a + v, 0);
    stake(s, id, total);
    const n = Math.floor(rnd() * 37);
    const win = bets.reduce((a, [key, v]) => a + v * pays(key, n), 0);
    s.chips[id] += win;
    report(s, id, { table: 'roulette', number: n, bet: total, win });
  } else if (move.type === 'deal') {
    if (s.free[id]) fail('Erst die Freispiele drehen.');
    if (!BETS.includes(move.bet)) fail('Ungültiger Einsatz.');
    stake(s, id, move.bet);
    s.hand[id] = { bet: move.bet, cards: [card(rnd), card(rnd)], dealer: [card(rnd), card(rnd)] };
    if (natural(s.hand[id].cards) || natural(s.hand[id].dealer)) settle(s, id, rnd);
  } else if (hand && move.type === 'hit') {
    hand.cards.push(card(rnd));
    if (points(hand.cards) >= 21) settle(s, id, rnd);
  } else if (hand && move.type === 'stand') settle(s, id, rnd);
  else if (hand && move.type === 'double') {
    if (hand.cards.length !== 2 || s.chips[id] < hand.bet) fail('Verdoppeln geht gerade nicht.');
    s.chips[id] -= hand.bet;
    hand.bet *= 2;
    hand.cards.push(card(rnd));
    settle(s, id, rnd);
  } else fail('Das geht gerade nicht.');
  finish(s);
  return s;
}

/** Zug für Bots und abwesende Personen. */
export function auto(state, seat, rnd = Math.random) {
  const id = seat ?? actors(state)[0];
  const hand = state.hand[id];
  if (hand) return { type: points(hand.cards) < 17 ? 'hit' : 'stand' };
  if (state.free[id]) return { type: 'slot' };
  const bet = state.chips[id] >= 200 && rnd() < 0.3 ? 50 : MIN_BET;
  const roll = rnd();
  if (roll < 0.6) return { type: 'slot', machine: Math.floor(rnd() * MACHINES.length), bet };
  if (roll < 0.8) return { type: 'roulette', bets: { [['red', 'black', 'even', 'd2'][Math.floor(rnd() * 4)]]: bet } };
  return { type: 'deal', bet };
}

/** Die verdeckte Karte der Bank bleibt geheim. */
export function view(state) {
  const hand = Object.fromEntries(Object.entries(state.hand).map(([id, h]) => [id, { ...h, dealer: h.dealer.slice(0, 1) }]));
  return { ...state, hand };
}

export function removePlayer(state, id) {
  const s = copy(state);
  if (!s.order.includes(id)) return s;
  drop(s, id);
  for (const map of [s.chips, s.start, s.loaded, s.left, s.hand, s.free, s.last]) delete map[id];
  if (!s.over) {
    if (s.order.length) finish(s);
    else end(s, [], 'Alle sind gegangen.');
  }
  return s;
}
