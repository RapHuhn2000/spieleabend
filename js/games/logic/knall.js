// Knallkiste: Echtzeit-Spiel auf einem Raster. Der Gastgeber rechnet in Schritten von 100 ms.
import { base, copy, drop, end, fail, shuffle } from './kit.js';

export const W = 15;
export const H = 11;
export const TICK = 100;
const FUSE = 22;
const FLAME = 5;
const SUDDEN = 900; // ab hier fallen Bomben vom Himmel
export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const SPAWNS = [[1, 1], [13, 9], [13, 1], [1, 9], [7, 1], [7, 9], [1, 5], [13, 5], [5, 5], [9, 5]];

const at = (x, y) => y * W + x;
const pillar = (x, y) => x === 0 || y === 0 || x === W - 1 || y === H - 1 || (x % 2 === 0 && y % 2 === 0);

function newRound(s, rnd) {
  s.round += 1;
  s.ticks = 0;
  s.pause = 0;
  s.bombs = [];
  s.flames = [];
  s.items = {};
  const spots = shuffle(SPAWNS.slice(0, Math.max(4, s.order.length)), rnd);
  s.men = Object.fromEntries(s.order.map((id, i) => [id, { x: spots[i][0], y: spots[i][1], dir: null, cool: 0, max: 1, range: 2, delay: 3, alive: true }]));
  // '#' Mauer, 'x' Kiste, '.' frei
  s.cells = Array.from({ length: W * H }, (_, i) => {
    const x = i % W;
    const y = Math.floor(i / W);
    if (pillar(x, y)) return '#';
    const nearStart = s.order.some((id) => Math.abs(s.men[id].x - x) + Math.abs(s.men[id].y - y) <= 1);
    return !nearStart && rnd() < 0.7 ? 'x' : '.';
  });
}

function tally(s) {
  for (const id of s.order) s.tally[id] = `${'🏆'.repeat(s.wins[id]) || '0'}${s.men[id]?.alive ? '' : ' 💀'}`;
}

export function create(ids, rnd, settings = {}) {
  const s = { ...base(ids), goal: settings.goal ?? 3, round: 0, wins: Object.fromEntries(ids.map((id) => [id, 0])) };
  newRound(s, rnd);
  s.msg = 'Sprengt euch den Weg frei!';
  tally(s);
  return s;
}

export const actors = (s) => (s.over ? [] : [...s.order]);

const blocked = (s, x, y) => s.cells[at(x, y)] !== '.' || s.bombs.some((b) => b.x === x && b.y === y);

function walk(s, id) {
  const m = s.men[id];
  if (!m.alive || !m.dir || m.cool > 0) return;
  const x = m.x + DIRS[m.dir][0];
  const y = m.y + DIRS[m.dir][1];
  if (blocked(s, x, y)) return;
  m.x = x;
  m.y = y;
  m.cool = m.delay;
  const item = s.items[at(x, y)];
  if (item) {
    if (item === 'bombe') m.max = Math.min(6, m.max + 1);
    else if (item === 'feuer') m.range = Math.min(7, m.range + 1);
    else m.delay = Math.max(1, m.delay - 1);
    delete s.items[at(x, y)];
  }
}

export function action(state, id, move) {
  if (state.over) fail('Die Runde ist vorbei.');
  const s = copy(state);
  const m = s.men[id];
  if (!m) fail('Du spielst nicht mit.');
  if (move?.type === 'dir') {
    m.dir = DIRS[move.d] ? move.d : null;
    walk(s, id);
  } else if (move?.type === 'bomb') {
    if (!m.alive || s.pause || blocked(s, m.x, m.y) || s.bombs.filter((b) => b.owner === id).length >= m.max) return s;
    s.bombs.push({ x: m.x, y: m.y, t: FUSE, range: m.range, owner: id });
  } else fail('Unbekannter Zug.');
  return s;
}

function explode(s, bomb, rnd) {
  s.bombs.splice(s.bombs.indexOf(bomb), 1);
  const burn = (x, y) => {
    s.flames.push({ x, y, t: FLAME });
    delete s.items[at(x, y)];
    const next = s.bombs.find((b) => b.x === x && b.y === y);
    if (next) explode(s, next, rnd); // Kettenreaktion
  };
  burn(bomb.x, bomb.y);
  for (const [dx, dy] of Object.values(DIRS)) {
    for (let k = 1; k <= bomb.range; k++) {
      const x = bomb.x + dx * k;
      const y = bomb.y + dy * k;
      const cell = s.cells[at(x, y)];
      if (cell === '#') break;
      burn(x, y);
      if (cell === 'x') {
        s.cells[at(x, y)] = '.';
        if (rnd() < 0.35) s.items[at(x, y)] = ['bombe', 'feuer', 'tempo'][Math.floor(rnd() * 3)];
        break;
      }
    }
  }
}

/** Ein Zeitschritt. */
export function step(state, rnd) {
  if (state.over) return state;
  const s = copy(state);
  if (s.pause) {
    s.pause -= 1;
    if (!s.pause) newRound(s, rnd);
    tally(s);
    return s;
  }
  s.ticks += 1;
  for (const id of s.order) {
    if (s.men[id].cool > 0) s.men[id].cool -= 1;
    walk(s, id);
  }
  s.flames = s.flames.filter((f) => --f.t > 0);
  for (const bomb of s.bombs) bomb.t -= 1;
  let ripe;
  while ((ripe = s.bombs.find((b) => b.t <= 0))) explode(s, ripe, rnd);
  if (s.ticks > SUDDEN && s.ticks % 4 === 0) {
    const x = 1 + Math.floor(rnd() * (W - 2));
    const y = 1 + Math.floor(rnd() * (H - 2));
    if (!blocked(s, x, y)) s.bombs.push({ x, y, t: 15, range: 3, owner: null });
  }
  for (const id of s.order) {
    const m = s.men[id];
    if (m.alive && s.flames.some((f) => f.x === m.x && f.y === m.y)) m.alive = false;
  }
  finishRound(s);
  tally(s);
  return s;
}

function finishRound(s) {
  const left = s.order.filter((id) => s.men[id].alive);
  if (left.length > 1 && s.ticks < SUDDEN * 2) return;
  const winner = left.length === 1 ? left[0] : null;
  if (winner) s.wins[winner] += 1;
  s.msg = winner ? `{${winner}} gewinnt Runde ${s.round}!` : `Runde ${s.round}: niemand hat überlebt.`;
  if (winner && s.wins[winner] >= s.goal) end(s, [winner]);
  else if (s.round >= 25) end(s, s.order.filter((id) => s.wins[id] === Math.max(...Object.values(s.wins))));
  else s.pause = 30;
}

export function removePlayer(state, id) {
  const s = copy(state);
  drop(s, id);
  delete s.men[id];
  delete s.wins[id];
  if (!s.over && s.order.length === 1) end(s, [...s.order]);
  return s;
}

export const clockKey = () => 'live';
export const auto = (state, id, rnd = Math.random) => (rnd() < 0.3 ? { type: 'bomb' } : { type: 'dir', d: Object.keys(DIRS)[Math.floor(rnd() * 4)] });
