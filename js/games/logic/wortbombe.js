// Wortbombe: reihum ein Wort mit der Silbe nennen, bevor die Bombe platzt.
import { base, copy, drop, end, fail, pick, turnOf } from './kit.js';

const SILBEN = ['ACH', 'AND', 'ANG', 'AUF', 'AUS', 'BAU', 'BER', 'CHE', 'CHT', 'DEN', 'DER', 'EIN', 'ELL', 'END', 'ENT', 'ERD', 'ERN', 'EST', 'GEL', 'GEN', 'HAL', 'HAU', 'HEI', 'ICH', 'IEL', 'IND', 'ING', 'IST', 'KEN', 'KOM', 'LAN', 'LEI', 'LER', 'LIN', 'MAN', 'MEN', 'MIT', 'NACH', 'NEN', 'NIE', 'OCH', 'ORT', 'REI', 'RIN', 'SCH', 'SEL', 'SPI', 'STE', 'TAG', 'TEN', 'TER', 'TUR', 'UNG', 'UNT', 'VER', 'WAS', 'ZEI', 'ZUG'];

const living = (s) => s.order.filter((id) => s.lives[id] > 0);

function tally(s) {
  for (const id of s.order) s.tally[id] = s.lives[id] > 0 ? '❤️'.repeat(s.lives[id]) : '💀';
}

/** Neue Bombe mit neuer Silbe und unbekannter Zündschnur. */
function arm(s, rnd) {
  s.bomb += 1;
  s.fuse = 8 + Math.floor(rnd() * 12);
  s.syllable = pick(SILBEN, rnd);
}

function pass(s) {
  for (let k = 0; k < s.order.length; k++) {
    s.turn = (s.turn + 1) % s.order.length;
    if (s.lives[s.order[s.turn]] > 0) return;
  }
}

function check(s) {
  const left = living(s);
  if (left.length <= 1) end(s, left, left.length ? `{${left[0]}} hat als Einzige Person überlebt!` : 'Niemand hat überlebt.');
}

function hurt(s, id) {
  s.lives[id] -= 1;
  check(s);
}

export const create = (ids, rnd, settings = {}) => {
  const s = { ...base(ids), lives: Object.fromEntries(ids.map((id) => [id, settings.lives ?? 3])), used: [], last: null, veto: [], bomb: 0 };
  arm(s, rnd);
  tally(s);
  return s;
};

export function action(state, id, move, rnd) {
  if (state.over) fail('Die Runde ist vorbei.');
  const s = copy(state);
  if (move?.type === 'veto') {
    if (!s.last || s.last.id === id || !(s.lives[id] > 0)) fail('Das geht gerade nicht.');
    if (s.veto.includes(id)) fail('Du hast schon abgestimmt.');
    s.veto.push(id);
    // Mindestens die Hälfte der anderen Lebenden muss dagegen sein
    if (s.veto.length >= living(s).filter((p) => p !== s.last.id).length / 2) {
      s.msg = `„${s.last.word}“ gilt nicht – {${s.last.id}} verliert ein Leben.`;
      hurt(s, s.last.id);
      s.last = null;
      s.veto = [];
      if (!s.over && !(s.lives[s.order[s.turn]] > 0)) pass(s);
    }
  } else {
    if (turnOf(s) !== id) fail('Du bist nicht dran.');
    const word = String(move?.word ?? '').trim().slice(0, 30);
    const key = word.toLocaleUpperCase('de-DE');
    if (!/^[A-ZÄÖÜẞß-]+$/.test(key)) fail('Bitte nur ein Wort aus Buchstaben.');
    if (!key.includes(s.syllable)) fail(`Im Wort muss „${s.syllable}“ vorkommen.`);
    if (key.length <= s.syllable.length) fail('Die Silbe allein reicht nicht.');
    if (s.used.includes(key)) fail('Das Wort gab es schon.');
    s.used.push(key);
    s.last = { id, word };
    s.veto = [];
    s.msg = `{${id}}: ${word}`;
    s.syllable = pick(SILBEN, rnd);
    pass(s);
  }
  tally(s);
  return s;
}

/** Die Zündschnur ist abgebrannt. */
export function expire(state, rnd) {
  const s = copy(state);
  const id = s.order[s.turn];
  s.msg = `💥 Die Bombe ist bei {${id}} geplatzt!`;
  s.last = null;
  s.veto = [];
  hurt(s, id);
  if (!s.over) pass(s);
  arm(s, rnd);
  tally(s);
  return s;
}

export const timer = (s) => s.fuse;
export const clockKey = (s) => String(s.bomb);
/** Niemand darf sehen, wie lang die Zündschnur noch ist. */
export const view = ({ fuse, ...state }) => state;
// Nur für die automatischen Durchläufe in den Tests; Bots sind bei diesem Spiel aus
export const auto = (s) => ({ type: 'word', word: `${s.syllable}Q${[...String(s.used.length)].map((d) => 'ABCDEFGHIJ'[d]).join('')}` });

export function removePlayer(state, id) {
  const s = copy(state);
  const was = drop(s, id);
  delete s.lives[id];
  if (s.last?.id === id) s.last = null;
  s.veto = s.veto.filter((x) => x !== id);
  check(s);
  if (!s.over && was && !(s.lives[s.order[s.turn]] > 0)) pass(s);
  tally(s);
  return s;
}

export { turnOf };
