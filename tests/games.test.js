import * as bombe from '../js/games/logic/wortbombe.js';
import { phase10 } from '../js/games/logic/karten.js';
import { LIEDER } from '../js/games/logic/woerter.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, getGame } from '../js/games/registry.js';
import { actorsOf, createRoom, handle, join, snapshot } from '../js/core/room.js';
import { legal } from '../js/games/logic/stich.js';
import { cardPoints } from '../js/games/uno/logic.js';
import { doppelkopf } from '../js/games/logic/stich.js';
import ANLEITUNGEN from '../js/games/anleitungen.js';

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const ids = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const settings = (game) => Object.fromEntries((game.options ?? []).map((o) => [o.key, o.default]));

/** Lässt Bots ein ganzes Spiel spielen. */
function simulate(game, players, leaveAt = -1) {
  let state = game.create(ids(players), rnd, settings(game));
  for (let step = 0; step < 6000 && !state.over; step++) {
    if (step === leaveAt) {
      state = game.removePlayer(state, state.order[0]);
      if (state.over) break;
    }
    if (game.step) { state = game.step(state, rnd); if (state.over) break; }
    if (game.hideClock && step % 7 === 6) { state = game.expire(state, rnd); continue; }
    const actors = actorsOf(game, state);
    if (!actors.length) {
      assert.ok(game.expire, `${game.id}: niemand ist dran (${step})`);
      state = game.expire(state, rnd);
      continue;
    }
    const id = actors[Math.floor(rnd() * actors.length)];
    for (const p of state.order) JSON.stringify(game.view(state, p));
    state = game.action(state, id, game.auto(state, id, rnd), rnd);
  }
  return state;
}

for (const game of GAMES.filter((g) => !g.soon)) {
  test(`${game.name}: Runden laufen zu Ende, auch wenn jemand geht`, () => {
    const rounds = ['schach', 'halma'].includes(game.id) ? 3 : 25;
    for (const players of new Set([game.min, game.max])) {
      for (let i = 0; i < rounds; i++) {
        const state = simulate(game, players, i % 3 === 0 ? i + 1 : -1);
        assert.ok(state.over, `${game.id} mit ${players}: endet nicht`);
        const gone = game.removePlayer(state, state.order[0]);
        assert.ok(gone);
      }
    }
  });
}

test('Schach: Matt wird erkannt, Fesselung verbietet Züge', () => {
  const g = getGame('schach');
  let s = g.create(['p1', 'p2'], rnd);
  const sq = (name) => (8 - Number(name[1])) * 8 + 'abcdefgh'.indexOf(name[0]);
  for (const [who, a, b] of [['p1', 'f2', 'f3'], ['p2', 'e7', 'e5'], ['p1', 'g2', 'g4'], ['p2', 'd8', 'h4']]) {
    s = g.action(s, who, { from: sq(a), to: sq(b) });
  }
  assert.equal(s.over, true);
  assert.deepEqual(s.winners, ['p2']);
});

test('Schiffe versenken: fremde Flotte bleibt geheim', () => {
  const g = getGame('schiffe');
  const s = g.create(['p1', 'p2'], rnd);
  const view = g.view(s, 'p1');
  assert.equal(view.ships, undefined);
  assert.equal(view.fleets, undefined);
  assert.deepEqual(view.foeSunk, []);
});

test('Schocken: Sechsen zu Einsen drehen', () => {
  const g = getGame('schocken');
  const six = () => 0.99;
  let s = g.create(['p1', 'p2'], six);
  s = g.action(s, 'p1', { type: 'roll' }, six);
  s = g.action(s, 'p1', { type: 'turn' }, six);
  assert.deepEqual(s.dice, [1, 1, null]);
  assert.throws(() => g.action(s, 'p1', { type: 'stop' }, six));
  s = g.action(s, 'p1', { type: 'roll' }, () => 0);
  assert.deepEqual(s.dice, [1, 1, 1]);
  assert.equal(s.throws, 2);
  // Liegen gelassene Sechsen aus früheren Würfen zählen nicht
  let t = g.create(['p1', 'p2'], six);
  t = g.action(t, 'p1', { type: 'roll' }, six);
  t = g.action(t, 'p1', { type: 'hold', i: 0 }, six);
  t = g.action(t, 'p1', { type: 'hold', i: 1 }, six);
  t = g.action(t, 'p1', { type: 'roll' }, six);
  assert.throws(() => g.action(t, 'p1', { type: 'turn' }, six));
});

test('Werwolf: nachts verrät der Schnappschuss die Rollen nicht', () => {
  const room = createRoom('SPIEL-1111', { name: 'A' }, 't1');
  for (let i = 2; i <= 6; i++) join(room, { name: `P${i}` }, `token-nummer-${i}`, 0);
  handle(room, 'p1', { t: 'select', gameId: 'werwolf' }, 0, rnd);
  handle(room, 'p1', { t: 'start' }, 0, rnd);
  const villager = room.match.players.find((p) => room.match.state.roles[p] === 'villager');
  const snap = snapshot(room, villager);
  assert.deepEqual(snap.match.actors, []);
  assert.equal(Object.keys(snap.match.state.known).length, 1);
  assert.deepEqual(snap.match.state.votes, {});
});

test('Skat: wer den Stich gewinnt, spielt frei aus', () => {
  const state = {
    order: ['a', 'b', 'c'], contract: { kind: 'suit', suit: 0 },
    trick: [{ card: { s: 2, r: 'A' } }, { card: { s: 2, r: '7' } }, { card: { s: 2, r: '8' } }],
    hands: { a: [{ s: 2, r: 'K' }, { s: 1, r: '9' }] },
  };
  assert.deepEqual(legal(state, 'a'), [0, 1]);
});

test('Hitster: Widerspruch holt die Karte, Chips werden verrechnet', () => {
  const hitster = getGame('hitster');
  let s = hitster.create(['p1', 'p2'], rnd);
  const year = LIEDER[s.song][0];
  s.lines = { p1: [{ year: year - 1 }], p2: [{ year: 1900 }] };
  s = hitster.action(s, 'p1', { type: 'url', song: s.song, url: 'https://audio-ssl.itunes.apple.com/a.m4a', cover: 'https://is1-ssl.mzstatic.com/a.jpg' });
  assert.equal(hitster.view(s, 'p2').cover, undefined);
  s = hitster.action(s, 'p1', { type: 'place', i: 0 });
  assert.deepEqual(hitster.actors(s), ['p2']);
  assert.throws(() => hitster.action(s, 'p2', { type: 'hitster', i: 0 }));
  s = hitster.action(s, 'p2', { type: 'hitster', i: 1 });
  assert.deepEqual(s.lines.p2.map((c) => c.year), [1900, year]);
  assert.equal(s.lines.p2[1].cover, 'https://is1-ssl.mzstatic.com/a.jpg');
  assert.deepEqual(s.lines.p1.map((c) => c.year), [year - 1]);
  assert.equal(s.chips.p2, 1);
  assert.equal(s.last.cover, 'https://is1-ssl.mzstatic.com/a.jpg');
  assert.equal(s.turn, 1);
});

test('Phase 10: Joker steht in der Folge an seinem Platz', () => {
  const s = phase10.create(['a', 'b'], () => 0.5);
  const n = (v) => ({ n: v, c: 0 });
  s.phaseOf.a = 4;
  s.turn = 0;
  s.drawn = true;
  s.hands.a = [n(2), n(4), n(5), n(6), n(7), n(8), { wild: true }, { wild: true }, n(12)];
  let next = phase10.action(s, 'a', { type: 'lay' }, () => 0.5);
  const values = () => next.groups[0].cards.map((c) => c.as ?? c.n);
  assert.deepEqual(values(), [2, 3, 4, 5, 6, 7, 8]);
  next = phase10.action(next, 'a', { type: 'add', i: 0, group: 0, end: 'lo' }, () => 0.5);
  assert.deepEqual(values(), [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('Wortbombe: Silbe prüfen, Widerspruch und Knall', () => {
  let s = bombe.create(['a', 'b'], () => 0, { lives: 2 });
  assert.throws(() => bombe.action(s, 'a', { word: 'Haus' }, () => 0));
  s = bombe.action(s, 'a', { word: 'Dach' }, () => 0);
  assert.equal(bombe.turnOf(s), 'b');
  s = bombe.action(s, 'b', { type: 'veto' }, () => 0);
  assert.equal(s.lives.a, 1);
  s = bombe.expire(s, () => 0);
  s = bombe.expire(s, () => 0);
  assert.equal(s.over, true);
  assert.equal(bombe.view(s, 'a').fuse, undefined);
});

test('Regeltreue: Phase 10, +4, Schiffe', () => {
  const p10 = getGame('phase10');
  const s = p10.create(['a', 'b', 'c'], Math.random);
  const first = s.order[s.turn];
  s.drawn = true;
  s.hands[first] = [{ skip: true }, { n: 1, c: 0 }];
  const next = s.order[(s.turn + 1) % 3];
  const after = p10.action(s, first, { type: 'discard', i: 0 }, Math.random);
  assert.equal(p10.turnOf(after), s.order[(s.turn + 2) % 3], 'die nächste Person setzt aus');
  assert.match(after.msg, new RegExp(next));

  const uno = getGame('uno');
  const u = uno.create(['a', 'b'], Math.random);
  Object.assign(u, { top: { c: 0, v: '5' }, color: 0 });
  u.hands.a = [{ c: null, v: '+4' }, { c: 0, v: '1' }];
  assert.throws(() => uno.action(u, 'a', { type: 'play', index: 0, color: 1 }, Math.random));

  const sea = getGame('schiffe').create(['a', 'b'], Math.random);
  assert.deepEqual(sea.ships.a.map((x) => x.length), [5, 4, 4, 3, 3, 3, 2, 2, 2, 2]);
});

test('Regeltreue: Ruf-Sau, Null Hand, Poker-All-in, Hexe', () => {
  const ruf = { kind: 'ruf', suit: 0 };
  const state = (hand, extra = {}) => ({ contract: ruf, order: ['a', 'b', 'c', 'd'], trick: [], hands: { a: hand }, ...extra });
  const three = [{ s: 0, r: 'A' }, { s: 0, r: '7' }, { s: 0, r: '8' }, { s: 1, r: '9' }];
  assert.deepEqual(legal(state(three), 'a'), [0, 3], 'unter vieren nur die Sau anspielen');
  assert.deepEqual(legal(state([...three, { s: 0, r: '9' }]), 'a'), [0, 1, 2, 3, 4], 'mit vieren darf man davonlaufen');
  const led = { trick: [{ id: 'b', card: { s: 0, r: 'K' } }] };
  assert.deepEqual(legal(state(three, led), 'a'), [0]);
  assert.deepEqual(legal(state(three, { ...led, searched: true }), 'a'), [0, 1, 2], 'nach dem Suchen ist die Sau frei');

  const skat = getGame('skat');
  const s = skat.create(['a', 'b', 'c'], Math.random);
  Object.assign(s, { phase: 'play', handGame: true, contract: { kind: 'null', suit: null }, declarer: 'a', bid: 23, turn: 0, trick: [], lastTrick: null });
  s.tricks = { a: 0, b: 0, c: 0 };
  s.hands = { a: [{ s: 0, r: '7' }], b: [{ s: 0, r: '8' }], c: [{ s: 0, r: '9' }] };
  let n = s;
  for (const id of ['a', 'b', 'c']) n = skat.action(n, id, { i: 0 }, Math.random);
  assert.equal(n.score.a, 35);

  const poker = getGame('poker');
  const p = poker.create(['a', 'b', 'c'], Math.random);
  const first = p.order[p.turn];
  p.acted = { [first]: true };
  assert.throws(() => poker.action(p, first, { type: 'raise', to: 100 }, Math.random), /mitgehen/);

  const wolf = getGame('werwolf');
  const w = wolf.create(['a', 'b', 'c', 'd', 'e'], Math.random);
  const witch = w.order.find((id) => w.roles[id] === 'witch');
  const [x, y] = w.order.filter((id) => id !== witch && w.roles[id] !== 'wolf');
  Object.assign(w, { phase: 'witch', victim: x });
  const healed = wolf.action(w, witch, { type: 'heal' }, Math.random);
  assert.equal(healed.phase, 'witch');
  assert.ok(wolf.action(healed, witch, { type: 'poison', target: y }, Math.random).dead.includes(y));
});

test('Schocken: Original spielt zwei Hälften und Finale', () => {
  const g = getGame('schocken');
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    let s = g.create(['p1', 'p2', 'p3'], rnd, {});
    for (let step = 0; step < 3000 && !s.over; step++) {
      seen.add(s.half);
      const id = s.order[s.turn];
      s = g.action(s, id, g.auto(s), rnd);
    }
    assert.ok(s.over);
    assert.equal(s.winners.length, 2);
  }
  assert.ok(seen.has(2) && seen.has(3));
});

test('Skat: Mittelhand sagt, Vorhand hört, Hinterhand sagt weiter', () => {
  const g = getGame('skat');
  let s = g.create(['p1', 'p2', 'p3'], rnd, {});
  const who = () => s.order[s.turn];
  assert.equal(who(), 'p2');
  s = g.action(s, 'p2', { type: 'bid' }, rnd);
  assert.equal(who(), 'p1');
  s = g.action(s, 'p1', { type: 'bid' }, rnd);
  assert.equal(s.bid, 18);
  s = g.action(s, 'p2', { type: 'pass' }, rnd);
  assert.equal(who(), 'p3');
  s = g.action(s, 'p3', { type: 'pass' }, rnd);
  assert.equal(s.declarer, 'p1');
  assert.equal(s.phase, 'skat');
});

test('Skat: passen beide, darf Vorhand mit 18 spielen', () => {
  const g = getGame('skat');
  let s = g.create(['p1', 'p2', 'p3'], rnd, {});
  s = g.action(s, 'p2', { type: 'pass' }, rnd);
  s = g.action(s, 'p3', { type: 'pass' }, rnd);
  assert.equal(s.order[s.turn], 'p1');
  s = g.action(s, 'p1', { type: 'bid' }, rnd);
  assert.equal(s.bid, 18);
  assert.equal(s.declarer, 'p1');
});

test('Doppelkopf: Hochzeit, Ansagen und Punkte bleiben ausgeglichen', () => {
  const g = getGame('doppelkopf');
  let weddings = 0;
  let announced = 0;
  for (let i = 0; i < 200; i++) {
    let s = g.create(['p1', 'p2', 'p3', 'p4'], rnd, { rounds: 3 });
    for (let step = 0; step < 400 && !s.over; step++) {
      if (s.wedding) weddings++;
      const id = s.order[s.turn];
      if (g.view(s, id).announce && rnd() < 0.2) {
        s = g.action(s, id, { type: 'announce' }, rnd);
        announced++;
      }
      s = g.action(s, id, g.auto(s), rnd);
      assert.equal(Object.values(s.score).reduce((a, b) => a + b, 0), 0);
    }
    assert.ok(s.over);
  }
  assert.ok(weddings > 0 && announced > 0);
});

test('Anleitungen: jedes Spiel hat alle Abschnitte', async () => {
  const { GAMES } = await import('../js/games/registry.js');
  for (const game of GAMES) {
    for (const key of ['ziel', 'vorbereitung', 'ablauf', 'zuege', 'sonder', 'wertung', 'ende', 'sieger']) assert.ok(ANLEITUNGEN[game.id]?.[key], `${game.id}: ${key}`);
  }
});

const card = (s, r) => ({ s, r });

test('UNO: Wertung nach Kartenwerten, +2 stapeln nur im Party-Modus', () => {
  assert.equal(cardPoints({ c: 'r', v: '7' }), 7);
  const g = getGame('uno');
  const s = g.create(['p1', 'p2'], rnd, { stack: 1, target: 200 });
  s.turn = 0;
  s.hands.p1 = [{ c: s.color, v: '+2' }, { c: 'r', v: '1' }];
  s.hands.p2 = [{ c: 'b', v: '+2' }, { c: 'r', v: '2' }];
  let n = g.action(s, 'p1', { type: 'play', index: 0 }, rnd);
  n = g.action(n, 'p2', { type: 'play', index: 0 }, rnd);
  assert.equal(n.pending, 4);
});

test('Kniffel: Bonus für weitere Kniffel ist abschaltbar', () => {
  const g = getGame('kniffel');
  assert.equal(g.create(['p1', 'p2'], rnd, {}).bonus, true);
  assert.equal(g.create(['p1', 'p2'], rnd, { rules: 'ohne' }).bonus, false);
});

test('Doppelkopf: feste Abrechnungsfälle', () => {
  const { settle } = doppelkopf;
  const base = (re, extra = {}) => ({
    order: ['a', 'b', 'c', 'd'], hidden: { re }, said: { re: 0, kontra: 0 }, specials: [],
    points: { a: 0, b: 0, c: 0, d: 0 }, tricks: { a: 3, b: 3, c: 3, d: 3 }, ...extra,
  });
  const points = (a, b, c, d) => ({ a, b, c, d });
  // Kontra gewinnt normal: 1 + 1 gegen die Alten
  assert.equal(settle(base(['a', 'b'], { points: points(50, 60, 70, 60) })).value, -2);
  // Re mit Ansage, Kontra unter 90: 1 + 2 + 1
  assert.equal(settle(base(['a', 'b'], { points: points(90, 70, 40, 40), said: { re: 1, kontra: 0 } })).value, 4);
  // Absage „keine 90“ verfehlt: Kontra gewinnt trotz weniger Augen
  assert.equal(settle(base(['a', 'b'], { points: points(70, 70, 50, 50), said: { re: 2, kontra: 0 } })).winner, 'kontra');
  // Solo: keine Sonderpunkte
  assert.equal(settle(base(['a'], { points: points(160, 30, 30, 20), specials: [{ to: 'b', from: 'a', kind: 'Fuchs gefangen' }] })).value, 2);
  // Fuchs von der eigenen Seite zählt nicht, der gegnerische schon
  const fox = (from) => settle(base(['a', 'b'], { points: points(70, 60, 60, 50), specials: [{ to: 'a', from, kind: 'Fuchs gefangen' }] })).value;
  assert.equal(fox('b'), 1);
  assert.equal(fox('c'), 2);
});

test('Mensch ärgere dich nicht: alle starten im Haus, raus nur mit 6, drei Versuche', () => {
  const g = getGame('maedn');
  let s = g.create(['p1', 'p2'], rnd, {});
  assert.deepEqual(s.pieces.p1, [-1, -1, -1, -1]);
  const roll = (value) => () => (value - 0.5) / 6;
  s = g.action(s, 'p1', { type: 'roll' }, roll(5));
  s = g.action(s, 'p1', { type: 'roll' }, roll(2));
  assert.equal(g.turnOf(s), 'p1');
  s = g.action(s, 'p1', { type: 'roll' }, roll(6));
  assert.equal(s.phase, 'move');
  s = g.action(s, 'p1', { type: 'piece', index: s.legal[0] }, rnd);
  assert.ok(s.pieces.p1.includes(0));
});

test('Phase 10: eigene Anordnung bestimmt, wofür der Joker steht', () => {
  const needs = [['run', 4]];
  const hand = [{ wild: true }, { n: 5, c: 0 }, { n: 6, c: 1 }, { n: 7, c: 2 }, { n: 2, c: 0 }];
  assert.equal(phase10.check(hand, needs, [[0, 1, 2, 3]])[0].lo, 4);
  assert.equal(phase10.check(hand, needs, [[1, 2, 3, 0]])[0].lo, 5);
  assert.equal(phase10.check(hand, needs, [[1, 0, 2, 3]]), null);
  assert.equal(phase10.check(hand, needs, [[0, 1, 2, 2]]), null);
  assert.equal(phase10.suggest(hand, needs)[0].length, 4);
});

test('Phase 10: Aussetzen wirkt auch mehrmals hintereinander', () => {
  const game = getGame('phase10');
  let s = game.create(['a', 'b'], () => 0.5);
  s.turn = 0; s.skipped = [];
  s.hands.a = [{ skip: true }, { skip: true }, { n: 1, c: 0 }];
  for (let i = 0; i < 2; i++) {
    s.drawn = true;
    s = game.action(s, 'a', { type: 'discard', i: 0 }, () => 0.5);
    assert.equal(s.turn, 0, 'b setzt aus, a ist wieder dran');
    assert.equal(s.turns, i + 1);
  }
});

test('Phase 10: Aussetzen mit Zielwahl und Stapeln', () => {
  const game = getGame('phase10');
  const base = game.create(['a', 'b', 'c'], () => 0.5);
  Object.assign(base, { turn: 0, skipped: ['c'], drawn: true });
  base.hands.a = [{ skip: true }, { n: 1, c: 0 }];
  const s = game.action(base, 'a', { type: 'discard', i: 0, target: 'c' }, () => 0.5);
  assert.deepEqual(s.skipped, ['c', 'c']);
  assert.match(s.msg, /2×/);
  assert.throws(() => game.action(base, 'a', { type: 'discard', i: 0, target: 'a' }, () => 0.5));
  assert.throws(() => game.action({ ...base, stackSkips: 0 }, 'a', { type: 'discard', i: 0, target: 'c' }, () => 0.5));
});

test('UNO: Verlängern mit +2 und +4', () => {
  const g = getGame('uno');
  const s = g.create(['a', 'b'], Math.random, { stack: 1 });
  Object.assign(s, { turn: 0, top: { c: 0, v: '5' }, color: 0 });
  s.hands.a = [{ c: 0, v: '+2' }, { c: 1, v: '+2' }, { c: 0, v: '1' }];
  s.hands.b = [{ c: null, v: '+4' }, { c: 0, v: '2' }, { c: 0, v: '3' }];
  let n = g.action(s, 'a', { type: 'play', index: 0 }, Math.random);
  n = g.action(n, 'b', { type: 'play', index: 0, color: 0 }, Math.random);
  assert.equal(n.pending, 6);
  assert.throws(() => g.action(n, 'a', { type: 'play', index: 0 }, Math.random), 'auf +4 kein +2');
  n = g.action(n, 'a', { type: 'draw' }, Math.random);
  assert.equal(n.hands.a.length, 8);
  assert.equal(n.pending, 0);
});

test('Hausregeln: Mau-Mau, Dame, Mühle, Leiterspiel', () => {
  const mm = getGame('maumau');
  const s = mm.create(['a', 'b'], Math.random, { stack: 1, jacks: 1, eight: 0 });
  s.pile = [{ s: 0, r: '9' }];
  s.hands.a = [{ s: 0, r: '7' }, { s: 0, r: '8' }, { s: 0, r: 'K' }];
  s.hands.b = [{ s: 1, r: '7' }, { s: 0, r: 'A' }, { s: 0, r: 'Q' }];
  let n = mm.action(s, 'a', { type: 'play', i: 0 }, Math.random);
  assert.throws(() => mm.action(n, 'b', { type: 'play', i: 1 }, Math.random), 'bei offenem Stapel nur eine 7');
  n = mm.action(n, 'b', { type: 'play', i: 0 }, Math.random);
  n = mm.action(n, 'a', { type: 'draw' }, Math.random);
  assert.equal(n.hands.a.length, 6);
  assert.equal(n.pending, 0);

  const dame = getGame('dame');
  const d = dame.create(['a', 'b'], Math.random, { force: 0, backward: 1 });
  d.board = Array(64).fill(null);
  d.board[28] = { id: 'a', king: false };
  d.board[37] = { id: 'b', king: false };
  d.board[1] = { id: 'b', king: false };
  assert.equal(dame.action(d, 'a', { from: 28, to: 46 }, Math.random).board[37], null, 'rückwärts schlagen');
  assert.ok(dame.action(d, 'a', { from: 28, to: 19 }, Math.random).board[19], 'ohne Zwang darf man auch ziehen');
  assert.throws(() => dame.action(d, 'a', { from: 28, to: 35 }, Math.random), 'rückwärts nur schlagen');

  const leiter = getGame('leiterspiel');
  const l = leiter.create(['a', 'b'], Math.random, { over: 1, six: 1 });
  assert.equal(leiter.turnOf(leiter.action(l, 'a', { type: 'roll' }, () => 0.99)), 'a');
  l.pos.a = 99;
  assert.equal(leiter.action(l, 'a', { type: 'roll' }, () => 0.99).pos.a, 100);

  assert.equal(getGame('muehle').create(['a', 'b'], Math.random, { fly: 0 }).fly, false);
});

test('Siegertreppchen: Plätze nach Spielstand, ohne Sieger keins', async () => {
  const { podium } = await import('../js/core/stats.js');
  const state = { winners: ['b'], phaseOf: { a: 4, b: 10, c: 4, d: 2 }, score: { a: 50, b: 0, c: 20, d: 0 } };
  assert.deepEqual(podium('phase10', state, ['a', 'b', 'c', 'd']),
    [{ place: 1, ids: ['b'] }, { place: 2, ids: ['c'] }, { place: 3, ids: ['a'] }, { place: 4, ids: ['d'] }]);
  assert.deepEqual(podium('schach', { winners: ['a'] }, ['a', 'b']), [{ place: 1, ids: ['a'] }, { place: 2, ids: ['b'] }]);
  assert.deepEqual(podium('schach', { winners: [] }, ['a', 'b']), []);
});

test('Phase 10: Hand nach der Phase ordnen', () => {
  const c = (n, color = 0) => ({ n, c: color });
  const hand = [c(9), { skip: true }, c(4), c(7), { wild: true }, c(7, 1), c(5), c(2), c(6)];
  const order = phase10.byPhase(hand, [['set', 3], ['run', 4]]);
  assert.equal(new Set(order).size, hand.length);
  const shown = order.map((i) => (hand[i].wild ? 'J' : hand[i].skip ? 'X' : hand[i].n));
  // Die Folge 4 bis 7 steht zusammen, davor eine Zahl mit dem Joker zum Drilling
  assert.equal(shown.slice(1, 6).join(), 'J,4,5,6,7');
  assert.equal(order.map((i) => hand[i].n).filter(Boolean).length, 7);
  assert.equal(shown.at(-1), 'X');
});

test('Geo: jeder Ort hat ein geprüftes Foto', async () => {
  const { ORTE } = await import('../js/games/logic/orte.js');
  const { BILDER } = await import('../js/games/logic/bilder.js');
  for (const [title] of Object.values(ORTE).flat()) assert.match(BILDER[title] ?? "", /^https:..(upload|thumb)[.]wikimedia[.]org.*[.](jpe?g|png)$/i, title);
});

test('Straßenkönig: Kaufen, Versteigern, Bauen, Tauschen, Pleite', () => {
  const g = getGame('strassen');
  const dice = (a, b) => { const list = [a, b]; return () => (list.shift() - 1) / 6 + 0.01; };
  let s = g.create(['a', 'b'], Math.random, { parking: 1 });
  s = g.action(s, 'a', { type: 'roll' }, dice(1, 2));
  assert.equal(s.phase, 'buy');
  s = g.action(s, 'a', { type: 'decline' }, Math.random);
  s = g.action(s, 'a', { type: 'bid', amount: 20 }, Math.random);
  s = g.action(s, 'b', { type: 'pass' }, Math.random);
  assert.equal(s.owner[3], 'a');
  assert.equal(s.money.a, 1480);
  s.owner[1] = 'a';
  s = g.action(s, 'a', { type: 'build', field: 1 }, Math.random);
  assert.throws(() => g.action(s, 'a', { type: 'build', field: 1 }, Math.random), 'gleichmäßig bauen');
  s = g.action(s, 'a', { type: 'end' }, Math.random);
  s.money.b = 5;
  s = g.action(s, 'b', { type: 'roll' }, dice(1, 3));
  assert.equal(s.phase, 'debt');
  s = g.action(s, 'b', { type: 'bankrupt' }, Math.random);
  assert.deepEqual([s.over, s.winners], [true, ['a']]);
  assert.equal(s.phase, 'over');

  let t = g.create(['a', 'b', 'c'], Math.random);
  t.owner[1] = 'a';
  t.owner[3] = 'b';
  t = g.action(t, 'a', { type: 'offer', to: 'b', give: [], take: [3], money: 100 }, Math.random);
  assert.deepEqual(g.actors(t), ['b']);
  t = g.action(t, 'b', { type: 'accept' }, Math.random);
  assert.deepEqual([t.owner[3], t.money.a, t.money.b], ['a', 1400, 1600]);
});

test('Straßenkönig: viele Bot-Partien mit allen Hausregeln laufen zu Ende', () => {
  const g = getGame('strassen');
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let game = 0; game < 40; game++) {
    const ids = ['a', 'b', 'c', 'd'].slice(0, 2 + (game % 3));
    let s = g.create(ids, rnd, { rounds: game % 2 ? 30 : 0, auction: game % 4 ? 1 : 0, parking: game % 2, deal: game % 3 ? 4 : 0, even: game % 5 ? 1 : 0 });
    let steps = 0;
    while (!s.over && steps++ < 20000) {
      const [id] = g.actors(s);
      s = g.action(s, id, g.auto(s, id), rnd);
      for (const who of s.order) assert.ok(s.money[who] >= 0, 'kein Konto im Minus');
      if (game % 7 === 0 && steps === 60 && s.order.length > 2) s = g.removePlayer(s, s.order[1]);
    }
    assert.ok(s.over, `Partie ${game} hängt in ${s.phase}`);
  }
});

test('Straßenkönig: jedes Brett hat 28 eigene Namen', async () => {
  const { BOARD, BOARD_NAMES, nameOf } = await import('../js/games/logic/strassen.js');
  BOARD_NAMES.forEach((_, board) => {
    const names = BOARD.flatMap((f, i) => (f.price ? [nameOf({ rules: { board } }, i)] : []));
    assert.equal(new Set(names.filter(Boolean)).size, 28, BOARD_NAMES[board]);
  });
});

test('Casino: Auszahlungen, Konto und verdeckte Karte', async () => {
  const { pays, points, MACHINES, spin } = await import('../js/games/logic/casino.js');
  assert.deepEqual([pays('n7', 7), pays('red', 7), pays('red', 0), pays('d2', 13), pays('c3', 36)], [36, 2, 0, 3, 3]);
  assert.equal(points([{ r: 1 }, { r: 13 }]), 21);
  assert.equal(points([{ r: 1 }, { r: 1 }, { r: 9 }]), 21);
  assert.equal(spin(0, 10, () => 0).hits.length, 25);
  assert.equal(MACHINES.length, 3);
  const g = getGame('casino');
  let s = g.create(['p1', 'p2'], rnd, {});
  s = g.action(s, 'p1', { type: 'load', chips: 4200 }, rnd);
  assert.equal(s.chips.p1, 4200);
  assert.throws(() => g.action(s, 'p1', { type: 'load', chips: 9999 }, rnd));
  assert.equal(g.action(s, 'p2', { type: 'load', chips: 3 }, rnd).chips.p2, 1000);
  assert.throws(() => g.action(s, 'p1', { type: 'roulette', bets: { red: 5000 } }, rnd));
  const dealt = g.action(s, 'p1', { type: 'deal', bet: 10 }, () => 0.4);
  assert.equal(g.view(dealt, 'p1').hand.p1.dealer.length, 1);
});

test('Raum: nach Verbindungsabbruch zurück auf den Platz, Entfernen ohne Sperre', async () => {
  const { createRoom, join, handle, updatePresence } = await import('../js/core/room.js');
  const room = createRoom('ABCD', { name: 'Gast' }, 'host-token-1', 0);
  const anna = join(room, { name: 'Anna' }, 'token-anna-1', 0);
  join(room, { name: 'Ben' }, 'token-ben-01', 0);
  handle(room, 'p1', { t: 'start' }, 0, Math.random);
  assert.throws(() => join(room, { name: 'Anna' }, 'token-neu-01', 1000), /läuft gerade/);
  updatePresence(room, 60000);
  assert.equal(join(room, { name: 'anna' }, 'token-neu-01', 60000).id, anna.id);
  updatePresence(room, 200000);
  handle(room, 'p1', { t: 'kick', id: anna.id }, 200000, Math.random);
  assert.equal(room.banned.length, 0);
});
