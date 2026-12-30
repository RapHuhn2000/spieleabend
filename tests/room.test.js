import test from 'node:test';
import ANLEITUNGEN from '../js/games/anleitungen.js';
import assert from 'node:assert/strict';
import { actorsOf, createRoom, restore, tick, BOT_DELAY, join, handle, leave, snapshot, updatePresence, RoomError, MAX_PLAYERS } from '../js/core/room.js';
import { normalizeCode, newCode } from '../js/core/codes.js';
import { GAMES, CATEGORIES, getGame } from '../js/games/registry.js';

const rnd = Math.random;
const profile = (name) => ({ name, avatar: '🦊', color: '#ff4d6d' });
function room(count = 2) {
  const r = createRoom('SPIEL-1234', profile('Host'), 'token-host-1', 0);
  for (let i = 2; i <= count; i++) join(r, profile(`Gast ${i}`), `token-guest-${i}`, 0);
  return r;
}

test('Raumcodes werden normalisiert', () => {
  for (const input of ['4829', 'spiel-4829', 'SPIEL 4829', ' Spiel4829 ']) assert.equal(normalizeCode(input), 'SPIEL-4829');
  for (const input of ['', '48', 'ABCD', null, '48291']) assert.equal(normalizeCode(input), null);
  assert.match(newCode(), /^SPIEL-\d{4}$/);
});

test('Beitritt: eigener Platz, Rückkehr, gleiche Namen, volle Räume', () => {
  const r = room(2);
  assert.equal(join(r, profile('egal'), 'token-guest-2', 5).id, 'p2');
  assert.equal(r.players.length, 2);
  assert.equal(join(r, profile('Host'), 'token-guest-9', 5).name, 'Host 2');
  assert.throws(() => join(r, profile('x'), 'kurz', 0), RoomError);
  assert.throws(() => join(room(MAX_PLAYERS), profile('x'), 'token-zu-viel', 0), RoomError);
});

test('Nur der Gastgeber wählt und startet', () => {
  const r = room(2);
  assert.throws(() => handle(r, 'p2', { t: 'select', gameId: 'maedn' }, 0, rnd), RoomError);
  assert.throws(() => handle(r, 'p2', { t: 'start' }, 0, rnd), RoomError);
  handle(r, 'p1', { t: 'select', gameId: 'maedn' }, 0, rnd);
  assert.equal(snapshot(r, 'p2').gameId, 'maedn');
});

test('Spielerzahl wird geprüft', () => {
  assert.throws(() => handle(room(1), 'p1', { t: 'start' }, 0, rnd), RoomError);
  const r = room(5);
  handle(r, 'p1', { t: 'select', gameId: 'maedn' }, 0, rnd);
  assert.throws(() => handle(r, 'p1', { t: 'start' }, 0, rnd), RoomError);
});

test('Schlüssel und fremde Karten bleiben geheim', () => {
  const r = room(3);
  handle(r, 'p1', { t: 'select', gameId: 'uno' }, 0, rnd);
  handle(r, 'p1', { t: 'start' }, 0, rnd);
  const view = snapshot(r, 'p2');
  assert.ok(!JSON.stringify(view).includes('token'));
  assert.equal(view.match.state.hands, undefined);
  assert.deepEqual(view.match.state.hand, r.match.state.hands.p2);
  assert.equal(view.match.state.deck, undefined);
});

test('Jedes Spiel läuft bis zum Ende', () => {
  assert.equal(new Set(GAMES.map((g) => g.id)).size, GAMES.length);
  for (const game of GAMES) {
    assert.ok(CATEGORIES.some(([key]) => key === game.category), game.id);
    assert.ok(ANLEITUNGEN[game.id]?.length > 2, `Anleitung fehlt: ${game.id}`);
    const r = room(game.min);
    handle(r, 'p1', { t: 'select', gameId: game.id }, 0, rnd);
    if (game.soon) {
      assert.throws(() => handle(r, 'p1', { t: 'start' }, 0, rnd), RoomError);
      continue;
    }
    handle(r, 'p1', { t: 'start' }, 0, rnd);
    let steps = 0;
    while (!r.match.state.over && steps++ < 20000) {
      if (game.step) r.match.state = game.step(r.match.state, rnd);
      if (r.match.state.over) break;
      if (game.hideClock && steps % 7 === 0) { r.match.state = game.expire(r.match.state, rnd); continue; }
      const actors = actorsOf(game, r.match.state);
      const id = actors[0];
      const other = r.match.players.find((p) => !actors.includes(p));
      // Bei UNO darf man auch außer der Reihe rufen
      if (game.id !== 'uno' && other && other !== 'p1') assert.throws(() => handle(r, other, { t: 'move', move: game.auto(r.match.state, id, rnd) }, 0, rnd), RoomError, game.id);
      handle(r, id, { t: 'move', move: game.auto(r.match.state, id, rnd) }, 0, rnd);
    }
    assert.ok(r.match.state.over, game.id);
    handle(r, 'p1', { t: 'lobby' }, 0, rnd);
    assert.equal(r.match, null);
  }
});

test('Gastgeber spielt für Offline-Plätze, Austritt hält die Runde am Laufen', () => {
  const r = room(3);
  handle(r, 'p1', { t: 'start' }, 0, rnd);
  handle(r, 'p1', { t: 'move', move: { type: 'roll' } }, 0, rnd);
  handle(r, 'p1', { t: 'move', move: { type: 'enter', cat: 'ch' } }, 0, rnd);
  r.players[0].seen = 30000;
  r.players[2].seen = 30000;
  assert.ok(updatePresence(r, 30000));
  handle(r, 'p1', { t: 'move', move: { type: 'roll' } }, 30000, rnd);
  assert.equal(r.match.state.rolls, 1);
  leave(r, 'p2');
  assert.deepEqual(r.match.state.order, ['p1', 'p3']);
  assert.equal(getGame(r.match.gameId).turnOf(r.match.state), 'p3');
  leave(r, 'p3');
  assert.equal(r.match, null);
});

test('Chat wird gekürzt und gebremst', () => {
  const r = room(2);
  handle(r, 'p2', { t: 'chat', text: 'x'.repeat(500) }, 0, rnd);
  assert.equal(r.chat.at(-1).text.length, 200);
  for (let i = 0; i < 4; i++) handle(r, 'p2', { t: 'chat', text: 'hi' }, 0, rnd);
  assert.throws(() => handle(r, 'p2', { t: 'chat', text: 'zu viel' }, 0, rnd), RoomError);
  assert.throws(() => handle(r, 'p2', { t: 'react', emoji: '<b>' }, 0, rnd), RoomError);
  assert.throws(() => handle(r, 'p2', null, 0, rnd), RoomError);
});

test('Gespeicherter Raum mit unbekanntem Spiel bleibt benutzbar', () => {
  const r = room(2);
  r.gameId = 'weg';
  r.match = { gameId: 'weg' };
  restore(r);
  assert.ok(getGame(r.gameId));
  assert.equal(r.match, null);
});

test('Bots: nur der Gastgeber fügt sie hinzu, sie spielen allein bis zum Ende', () => {
  const r = room(1);
  handle(r, 'p1', { t: 'select', gameId: 'maedn' }, 0, rnd);
  for (let i = 0; i < 3; i++) handle(r, 'p1', { t: 'bot' }, 0, rnd);
  assert.ok(r.players.slice(1).every((p) => p.bot));
  assert.equal(updatePresence(r, 10 ** 9), false);
  handle(r, 'p1', { t: 'start' }, 0, rnd);
  handle(r, 'p1', { t: 'move', move: { type: 'roll' } }, 0, () => 0);
  handle(r, 'p1', { t: 'move', move: { type: 'roll' } }, 0, () => 0);
  handle(r, 'p1', { t: 'move', move: { type: 'roll' } }, 0, () => 0);
  let now = 0;
  for (let i = 0; i < 200000 && !r.match.state.over; i++) {
    if (getGame('maedn').turnOf(r.match.state) === 'p1') handle(r, 'p1', { t: 'move', move: getGame('maedn').auto(r.match.state) }, now, rnd);
    else tick(r, now += BOT_DELAY, rnd);
  }
  assert.ok(r.match.state.over);
});

test('Einstellungen und abgelaufene Zugzeit', () => {
  const r = room(2);
  assert.throws(() => handle(r, 'p2', { t: 'option', key: 'time', value: 20 }, 0, rnd), RoomError);
  assert.throws(() => handle(r, 'p1', { t: 'option', key: 'time', value: 7 }, 0, rnd), RoomError);
  handle(r, 'p1', { t: 'option', key: 'time', value: 20 }, 0, rnd);
  handle(r, 'p1', { t: 'start' }, 0, rnd);
  assert.equal(tick(r, 1000, rnd), false);
  assert.equal(tick(r, 20000, rnd), false);
  assert.equal(tick(r, 21000, rnd), true);
  assert.equal(Object.keys(r.match.state.sheets.p1.scores).length, 1);
});

test('Mensch ärgere dich nicht: Zugregeln', () => {
  const game = getGame('maedn');
  const six = () => 0.99;
  let s = game.create(['a', 'b'], rnd);
  for (let i = 0; i < 2; i++) s = game.action(s, 'a', { type: 'roll' }, () => 0);
  assert.equal(game.turnOf(s), 'a', 'drei Versuche');
  s = game.action(s, 'a', { type: 'roll' }, () => 0);
  assert.equal(game.turnOf(s), 'b');
  s = game.action(s, 'b', { type: 'roll' }, six);
  s = game.action(s, 'b', { type: 'piece', index: 0 }, six);
  assert.equal(s.pieces.b[0], 0);
  assert.equal(game.turnOf(s), 'b', 'nach der 6 nochmal');
  s = game.action(s, 'b', { type: 'roll' }, six);
  assert.deepEqual(s.legal, [0], 'Startfeld muss geräumt werden');

  // Rauswurf: b steht auf Feld 20, a kommt von Feld 17 mit einer 3
  s = game.create(['a', 'b'], rnd);
  s.pieces.a[0] = 17;
  s.pieces.b[0] = 0;
  s = game.action(s, 'a', { type: 'roll' }, () => 0.4);
  s = game.action(s, 'a', { type: 'piece', index: 0 }, rnd);
  assert.equal(s.pieces.b[0], -1);
  assert.deepEqual(s.last.captured, ['b']);

  // Im Ziel nicht überspringen
  s = game.create(['a', 'b'], rnd);
  s.pieces.a = [39, 41, -1, -1];
  s = game.action(s, 'a', { type: 'roll' }, () => 0.4);
  assert.ok(!s.legal.includes(0));
});

test('Verlassen nach einem Sieg stürzt nicht ab', () => {
  const game = getGame('maedn');
  const s = game.create(['a', 'b', 'c'], rnd);
  Object.assign(s, { over: true, winner: 'a', phase: 'move', die: 3 });
  assert.equal(game.removePlayer(s, 'c').order.length, 2);
  assert.equal(game.removePlayer(s, 'a').over, true);
});

test('UNO: Ablegen, Strafkarten, Erwischen', () => {
  const game = getGame('uno');
  const s = game.create(['a', 'b', 'c'], rnd);
  const all = () => s.hands.a.length + s.hands.b.length + s.hands.c.length + s.deck.length + 1;
  assert.equal(all(), 108);
  Object.assign(s, { top: { c: 0, v: '5' }, color: 0 });
  s.hands.a = [{ c: 0, v: '+2' }, { c: 3, v: '9' }];
  const played = game.action(s, 'a', { type: 'play', index: 0 }, rnd);
  assert.equal(played.hands.b.length, 9);
  assert.equal(game.turnOf(played), 'c');
  assert.equal(played.catchable, 'a');
  assert.equal(game.action(played, 'b', { type: 'catch' }, rnd).hands.a.length, 3);
  assert.equal(game.view(played, 'b').hands, undefined);
  assert.throws(() => game.action(s, 'a', { type: 'play', index: 1 }, rnd), RoomError);
});
