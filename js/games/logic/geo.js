// Wo ist das?: Foto ansehen, auf der Karte tippen – je näher, desto mehr Punkte.
import { base, best, copy, drop, end, fail, shuffle } from './kit.js';
import { ORTE } from './orte.js';

// Entfernung, bei der es noch etwa ein Drittel der Punkte gibt
const MASSSTAB = { welt: 2000, europa: 500, deutschland: 120 };

export function distance(a, b) {
  const rad = (g) => (g * Math.PI) / 180;
  const h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export const actors = (s) => (s.over ? [] : s.order.filter((id) => !s.ready.includes(id)));

function tally(s) {
  for (const id of s.order) s.tally[id] = `${s.score[id]} P`;
}

function deal(s) {
  const [title, lat, lon] = s.deck.pop();
  s.ort = { title, lat, lon };
  s.phase = 'guess';
  s.guesses = {};
  s.ready = [];
  s.msg = 'Wo wurde das aufgenommen?';
}

function reveal(s) {
  s.phase = 'reveal';
  s.ready = [];
  s.result = {};
  for (const id of s.order) {
    const guess = s.guesses[id];
    if (!guess) continue;
    const km = distance(guess, [s.ort.lat, s.ort.lon]);
    const points = Math.round(5000 * Math.exp(-km / MASSSTAB[s.map]));
    s.score[id] += points;
    s.result[id] = { km: Math.round(km), points };
  }
  s.msg = `Das war: ${s.ort.title}`;
  tally(s);
}

function advance(s) {
  if (s.round >= s.rounds) end(s, best(s.order, (id) => s.score[id]));
  else {
    s.round += 1;
    deal(s);
  }
}

export function create(ids, rnd, settings = {}) {
  const map = settings.map ?? 'welt';
  const s = { ...base(ids), map, round: 1, rounds: settings.rounds ?? 5, seconds: settings.seconds ?? 60, deck: shuffle([...ORTE[map]], rnd), score: Object.fromEntries(ids.map((id) => [id, 0])), result: {} };
  s.rounds = Math.min(s.rounds, s.deck.length);
  deal(s);
  tally(s);
  return s;
}

export function action(state, id, move) {
  if (!actors(state).includes(id)) fail('Du bist schon fertig.');
  const s = copy(state);
  if (s.phase === 'guess' && move?.type === 'guess') {
    const { lat, lon } = move;
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) fail('Tipp auf die Karte.');
    s.guesses[id] = [lat, lon];
  } else if (!(s.phase === 'reveal' && move?.type === 'next')) fail('Das geht gerade nicht.');
  s.ready.push(id);
  if (!actors(s).length) (s.phase === 'guess' ? reveal : advance)(s);
  return s;
}

export function expire(state) {
  const s = copy(state);
  (s.phase === 'guess' ? reveal : advance)(s);
  return s;
}

export const timer = (s) => (s.phase === 'guess' ? s.seconds : 30);
export const clockKey = (s) => `${s.round}|${s.phase}`;
export const auto = (state, _id, rnd = Math.random) => (state.phase === 'reveal' ? { type: 'next' } : { type: 'guess', lat: rnd() * 120 - 50, lon: rnd() * 300 - 150 });

/** Während des Ratens bleiben Lösung und fremde Tipps verborgen. */
export function view(state, id) {
  const { deck, ort, guesses, ...rest } = state;
  const open = state.phase === 'reveal' || state.over;
  return { ...rest, foto: ort.title, ort: open ? ort : null, guesses: open ? guesses : { [id]: guesses[id] } };
}

export function removePlayer(state, id) {
  const s = copy(state);
  drop(s, id);
  delete s.score[id];
  delete s.guesses[id];
  delete s.result[id];
  s.ready = s.ready.filter((x) => x !== id);
  return s;
}
