// Meme-Schmiede: Bild bekommen, Spruch dazuschreiben, die anderen stimmen ab.
import { base, best, copy, drop, end, fail, isInt, shuffle } from './kit.js';

// Eigene Motive aus Emojis: [Figuren, Farbe oben, Farbe unten]
export const MOTIVE = [
  ['🐱💻', '#3b0764', '#7c3aed'], ['🦆🚦', '#0c4a6e', '#38bdf8'], ['👵🏍️', '#7f1d1d', '#f97316'], ['🐶🍰', '#831843', '#f472b6'],
  ['🧑‍🍳🔥', '#450a0a', '#ef4444'], ['🦥⏰', '#064e3b', '#10b981'], ['🐧🏖️', '#075985', '#fde047'], ['🤖🧹', '#1e293b', '#64748b'],
  ['🦖🎂', '#14532d', '#84cc16'], ['👨‍🚀🥨', '#020617', '#4338ca'], ['🐷🏋️', '#500724', '#fb7185'], ['🧙‍♂️📱', '#2e1065', '#a78bfa'],
  ['🐔🕶️', '#713f12', '#facc15'], ['🦄📊', '#701a75', '#e879f9'], ['🐢🚀', '#042f2e', '#2dd4bf'], ['🤡📚', '#7c2d12', '#fb923c'],
  ['🐸☕', '#052e16', '#4ade80'], ['🧛🧄', '#18181b', '#9f1239'], ['🦔🎈', '#172554', '#60a5fa'], ['👶💼', '#422006', '#d97706'],
  ['🐙🎮', '#4a044e', '#d946ef'], ['🦝🗑️', '#111827', '#6b7280'], ['🧟📋', '#1a2e05', '#65a30d'], ['🐄🛸', '#030712', '#0891b2'],
];

const texting = (s) => s.order.filter((id) => !s.ready.includes(id));
export const actors = (s) => (s.over ? [] : texting(s));

function tally(s) {
  for (const id of s.order) s.tally[id] = `${s.score[id]} P`;
}

function deal(s, rnd) {
  if (s.deck.length < s.order.length) s.deck = shuffle(MOTIVE.map((_, i) => i), rnd);
  s.phase = 'write';
  s.ready = [];
  s.texts = {};
  s.votes = {};
  s.motive = Object.fromEntries(s.order.map((id) => [id, s.deck.pop()]));
}

function toVote(s, rnd) {
  const authors = s.order.filter((id) => s.texts[id]);
  if (!authors.length) return score(s, rnd);
  s.phase = 'vote';
  s.ready = [];
  s.sheet = shuffle(authors, rnd);
  s.msg = 'Welches Meme ist das beste?';
}

function score(s, rnd) {
  const votes = Object.values(s.votes);
  const count = (id) => votes.filter((v) => v === id).length;
  for (const id of s.order) s.score[id] += count(id) * 100;
  s.msg = 'Keine Stimmen in dieser Runde.';
  if (votes.length) {
    const top = best(s.order, count);
    s.msg = `Bestes Meme: ${top.map((id) => `{${id}}`).join(', ')}`;
    s.best = top.filter((id) => s.texts[id]).map((id) => ({ id, motive: s.motive[id], text: s.texts[id] }));
  }
  tally(s);
  if (s.round >= s.rounds) {
    end(s, best(s.order, (id) => s.score[id]), s.msg);
    return;
  }
  s.round += 1;
  deal(s, rnd);
}

export function create(ids, rnd, settings = {}) {
  const s = { ...base(ids), round: 1, rounds: settings.rounds ?? 3, seconds: settings.seconds ?? 90, deck: [], score: Object.fromEntries(ids.map((id) => [id, 0])), best: [] };
  deal(s, rnd);
  s.msg = 'Schreib einen Spruch zu deinem Bild!';
  tally(s);
  return s;
}

const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);

export function action(state, id, move, rnd) {
  if (!actors(state).includes(id)) fail('Du bist schon fertig.');
  const s = copy(state);
  if (s.phase === 'write' && move?.type === 'text') {
    const text = [clean(move.top), clean(move.bottom)];
    if (!text[0] && !text[1]) fail('Schreib mindestens eine Zeile.');
    s.texts[id] = text;
  } else if (s.phase === 'vote' && move?.type === 'vote') {
    if (move.who === id || !s.sheet.includes(move.who)) fail('Stimm für ein Meme von jemand anderem.');
    s.votes[id] = move.who;
  } else if (!(s.phase === 'vote' && move?.type === 'skip')) fail('Das geht gerade nicht.');
  s.ready.push(id);
  if (!actors(s).length) (s.phase === 'write' ? toVote : score)(s, rnd);
  return s;
}

export function expire(state, rnd) {
  const s = copy(state);
  (s.phase === 'write' ? toVote : score)(s, rnd);
  return s;
}

export const timer = (s) => (s.phase === 'write' ? s.seconds : 45);
export const clockKey = (s) => `${s.round}|${s.phase}`;

export function auto(state, id, rnd = Math.random) {
  if (state.phase === 'write') return { type: 'text', top: 'Wenn der Bot', bottom: 'auch mal witzig sein will' };
  const others = state.sheet.filter((who) => who !== id);
  return others.length ? { type: 'vote', who: others[Math.floor(rnd() * others.length)] } : { type: 'skip' };
}

/** Beim Schreiben sieht man nur das eigene Bild, beim Abstimmen keine Namen der Stimmen. */
export function view(state, id) {
  const { deck, votes, texts, ...rest } = state;
  return {
    ...rest,
    motive: state.phase === 'vote' ? state.motive : { [id]: state.motive[id] },
    texts: state.phase === 'vote' ? texts : { [id]: texts[id] },
    voted: votes[id] ?? null,
  };
}

export function removePlayer(state, id) {
  const s = copy(state);
  drop(s, id);
  delete s.score[id];
  delete s.texts[id];
  delete s.votes[id];
  s.ready = s.ready.filter((x) => x !== id);
  if (s.sheet) s.sheet = s.sheet.filter((x) => x !== id);
  s.best = s.best.filter((b) => b.id !== id);
  return s;
}
