import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES } from '../js/games/registry.js';
import { actorsOf, optionsOf, RoomError } from '../js/core/room.js';

let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const ids = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const defaults = (game) => Object.fromEntries((game.options ?? []).map((o) => [o.key, o.default]));
const playable = GAMES.filter((g) => !g.soon);

const TYPES = ['roll', 'hold', 'move', 'play', 'draw', 'pass', 'stop', 'turn', 'claim', 'doubt', 'bid', 'discard', 'add', 'lay', 'call', 'raise', 'fold', 'allin', 'score', 'shoot', 'ready', 'place', 'guess', 'word', 'submit', 'vote', 'pick', 'choose', 'answer', 'hint', 'bomb', 'line', 'wish', 'announce', 'trade', 'knock', 'swap', 'uno', 'catch', 'announce', 'heal', 'poison', 'done', 'skip'];
const VALUES = [undefined, null, -1, 0, 1, 2.5, 999, NaN, '0', 'x', '__proto__', 'constructor', '<img src=x>', 'a'.repeat(5000), [], [0, 0], [-1], {}, true];
const some = (list) => list[Math.floor(rnd() * list.length)];
const KEYS = ['i', 'x', 'y', 'from', 'to', 'n', 'value', 'text', 'target', 'card', 'cards', 'cell', 'cells', 'id', 'col', 'group', 'end', 'word', 'letter', 'dir', 'amount', 'color', 'field', 'suit', 'a', 'b'];
const garbage = () => {
  if (rnd() < 0.08) return some([null, undefined, 0, 'roll', [], {}, true]);
  const move = { type: some(TYPES) };
  for (let i = Math.floor(rnd() * 4); i > 0; i--) move[some(KEYS)] = some(VALUES);
  return move;
};

/** Spielt ein Stück weit mit Bot-Zügen. */
function advance(game, state, steps) {
  for (let step = 0; step < steps && !state.over; step++) {
    if (game.step) { state = game.step(state, rnd); continue; }
    if (game.hideClock && step % 7 === 6) { state = game.expire(state, rnd); continue; }
    const actors = actorsOf(game, state);
    if (!actors.length) { state = game.expire(state, rnd); continue; }
    const id = some(actors);
    state = game.action(state, id, game.auto(state, id, rnd), rnd);
  }
  return state;
}

for (const game of playable) {
  test(`${game.name}: unsinnige Züge werden abgelehnt und ändern nichts`, () => {
    for (const depth of [0, 3, 11, 30, 80]) {
      let state = advance(game, game.create(ids(game.max), rnd, defaults(game)), depth);
      for (let i = 0; i < 400 && !state.over; i++) {
        const actor = rnd() < 0.8 ? some(actorsOf(game, state).concat(state.order[0])) : some([...state.order, 'fremd']);
        const move = garbage();
        const before = JSON.stringify(state);
        let next = null;
        try {
          next = game.action(state, actor, move, rnd);
        } catch (error) {
          assert.ok(error instanceof RoomError, `${game.id}: ${JSON.stringify(move)} -> ${error.stack}`);
        }
        assert.equal(JSON.stringify(state), before, `${game.id}: ${JSON.stringify(move)} verändert den alten Stand`);
        // Angenommene Züge dürfen die Runde nicht unbrauchbar machen
        if (next && !next.over) advance(game, next, 3);
      }
    }
  });

  test(`${game.name}: jede Einstellung läuft durch`, () => {
    for (const option of optionsOf(game).filter((o) => o.key !== 'time')) {
      for (const [value] of option.choices) {
        let state = game.create(ids(game.min), rnd, { ...defaults(game), [option.key]: value });
        state = advance(game, state, 1200);
        for (const id of state.order) JSON.stringify(game.view(state, id));
        JSON.stringify(game.view(state, 'zuschauer'));
      }
    }
  });
}

test('Zuschauer und Mitspielende sehen keine fremden Handkarten', () => {
  for (const game of playable) {
    const state = advance(game, game.create(ids(game.min), rnd, defaults(game)), 6);
    if (!state.hands || state.over) continue;
    for (const viewer of ['zuschauer', ...state.order]) {
      const view = game.view(state, viewer);
      for (const other of state.order.filter((id) => id !== viewer)) {
        const hand = state.hands[other];
        if (!Array.isArray(hand) || hand.length < 3) continue;
        assert.notDeepEqual(view.hands?.[other], hand, `${game.id}: ${viewer} sieht die Hand von ${other}`);
      }
    }
  }
});
