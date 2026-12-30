// Regeln: Mäxchen, Schocken, Mau-Mau, Schwarzer Peter, Schwimmen.
import { base, best, copy, drop, end, fail, isInt, must, pick, shuffle, turnOf, showcase } from './kit.js';
import { leave } from './brett.js';

const roll = (rnd) => 1 + Math.floor(rnd() * 6);
const deck = (ranks) => ranks.flatMap((r) => [0, 1, 2, 3].map((s) => ({ s, r })));
const SKAT = ['7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

/** Zur nächsten Person, die noch mitspielt. */
function advance(s, active, from = s.turn) {
  for (let k = 1; k <= s.order.length; k++) {
    const i = (from + k) % s.order.length;
    if (active(s.order[i])) { s.turn = i; return; }
  }
}
const seat = (s, id) => s.order.indexOf(id);

/* ---------- Mäxchen ---------- */
export const maexchen = (() => {
  // Aufsteigend: gemischte Würfe, Pasche, Mäxchen
  const VALUES = [31, 32, 41, 42, 43, 51, 52, 53, 54, 61, 62, 63, 64, 65, 11, 22, 33, 44, 55, 66, 21];
  const value = ([a, b]) => Math.max(a, b) * 10 + Math.min(a, b);
  const rank = (v) => VALUES.indexOf(v);
  const alive = (s) => (id) => s.lives[id] > 0;
  const count = (s) => { for (const id of s.order) s.tally[id] = s.lives[id] > 0 ? '❤️'.repeat(s.lives[id]) : 'raus'; };
  const fresh = (s) => Object.assign(s, { phase: 'roll', claim: null, claimer: null, dice: null });

  function lose(s, id, msg) {
    s.lives[id] -= 1;
    count(s);
    s.msg = msg;
    s.reveal = s.dice;
    fresh(s);
    const left = s.order.filter(alive(s));
    if (left.length < 2) end(s, left, msg);
    else if (s.lives[id] > 0) s.turn = seat(s, id);
    else advance(s, alive(s), seat(s, id));
  }

  return {
    VALUES,
    create(ids, _rnd, settings = {}) {
      const s = fresh({ ...base(ids), lives: Object.fromEntries(ids.map((id) => [id, settings.lives ?? 3])), reveal: null });
      count(s);
      return s;
    },
    action(state, id, move, rnd) {
      must(state, id);
      const s = copy(state);
      if (s.phase === 'roll' && move?.type === 'roll') {
        s.dice = [roll(rnd), roll(rnd)];
        s.reveal = null;
        s.phase = 'claim';
      } else if (s.phase === 'claim' && move?.type === 'claim') {
        if (rank(move.value) < 0 || (s.claim !== null && rank(move.value) <= rank(s.claim))) fail('Die Ansage muss höher sein.');
        s.claim = move.value;
        s.claimer = id;
        s.phase = 'decide';
        s.msg = `{${id}} sagt ${move.value === 21 ? 'Mäxchen' : move.value}.`;
        advance(s, alive(s));
      } else if (s.phase === 'decide' && move?.type === 'doubt') {
        const truth = rank(value(s.dice)) >= rank(s.claim);
        const loser = truth ? id : s.claimer;
        lose(s, loser, `Es war ${value(s.dice)} – ${truth ? 'stimmt!' : 'geblufft!'} {${loser}} verliert ein Leben.`);
      } else if (s.phase === 'decide' && move?.type === 'roll' && s.claim !== 21) {
        s.dice = [roll(rnd), roll(rnd)];
        s.phase = 'claim';
      } else fail('Das geht gerade nicht.');
      return s;
    },
    auto(state, _id, rnd = Math.random) {
      if (state.phase === 'roll') return { type: 'roll' };
      if (state.phase === 'decide') {
        const doubt = state.claim === 21 || rnd() < rank(state.claim) / VALUES.length - 0.15;
        return { type: doubt ? 'doubt' : 'roll' };
      }
      const real = value(state.dice);
      const floor = state.claim === null ? -1 : rank(state.claim);
      return { type: 'claim', value: rank(real) > floor ? real : VALUES[Math.min(VALUES.length - 1, floor + 1 + Math.floor(rnd() * 2))] };
    },
    view(state, id) {
      const own = state.phase === 'claim' && turnOf(state) === id;
      return { ...state, dice: own ? state.dice : null };
    },
    removePlayer(state, id) {
      const s = copy(state);
      if (!s.order.includes(id)) return s;
      const was = drop(s, id);
      delete s.lives[id];
      if (s.over) return s;
      const left = s.order.filter(alive(s));
      if (was || s.claimer === id) fresh(s);
      if (left.length < 2) end(s, left, 'Die anderen sind gegangen.');
      else if (s.lives[s.order[s.turn]] <= 0) advance(s, alive(s));
      return s;
    },
  };
})();

/* ---------- Schocken ---------- */
export const schocken = (() => {
  const CHIPS = 13;
  /** Wertung eines Wurfs: Stärke zum Vergleichen, Chips als Strafe, Name. */
  function rate(dice) {
    const d = [...dice].sort((a, b) => b - a);
    const ones = d.filter((v) => v === 1).length;
    if (ones === 3) return { power: 10000, chips: CHIPS, name: 'Schock aus' };
    if (ones === 2) return { power: 9000 + d[0], chips: d[0], name: `Schock ${d[0]}` };
    if (d[0] === d[2]) return { power: 8000 + d[0], chips: 3, name: `General ${d[0]}` };
    if (d[0] - d[1] === 1 && d[1] - d[2] === 1) return { power: 7000 + d[0], chips: 2, name: `Straße ${[...d].reverse().join('-')}` };
    return { power: d[0] * 100 + d[1] * 10 + d[2], chips: 1, name: d.join('-') };
  }
  // Im Finale würfeln nur noch die beiden Verlierer der Hälften
  const active = (s) => (id) => (!s.final || s.final.includes(id)) && !(s.stock === 0 && s.chips[id] === 0);
  const count = (s) => {
    for (const id of s.order) {
      const lost = s.losers.includes(id) ? ' · Hälfte verloren' : '';
      s.tally[id] = `${s.chips[id]} Chips${s.results[id] ? ` · ${rate(s.results[id].dice).name}` : ''}${lost}`;
    }
  };
  const clearTurn = (s) => Object.assign(s, { dice: [null, null, null], held: [false, false, false], fresh: [false, false, false], throws: 0 });

  /** Sechsen aus dem letzten Wurf, die umgedreht werden dürfen (nur wenn noch ein Wurf folgt). */
  function turnable(s) {
    const sixes = [0, 1, 2].filter((i) => s.fresh[i] && s.dice[i] === 6);
    return s.throws < s.max && sixes.length >= 2 ? sixes : [];
  }

  function finishRound(s) {
    const played = Object.keys(s.results);
    const power = (id) => rate(s.results[id].dice).power;
    // Bei Gleichstand: weniger Würfe sind besser, sonst zählt, wer zuerst dran war
    const sorted = [...played].sort((a, b) => power(b) - power(a) || s.results[a].throws - s.results[b].throws || s.results[a].nr - s.results[b].nr);
    const winner = sorted[0];
    const loser = sorted[sorted.length - 1];
    const prize = rate(s.results[winner].dice);
    const from = s.stock > 0 ? s.stock : s.chips[winner];
    let moved = winner === loser ? 0 : Math.min(prize.chips, from);
    if (prize.chips === CHIPS && winner !== loser) {
      // Schock aus: der Verlierer bekommt alle Chips und hat die Hälfte verloren
      moved = CHIPS - s.chips[loser];
      for (const id of s.order) s.chips[id] = id === loser ? CHIPS : 0;
      s.stock = 0;
    } else {
      if (s.stock > 0) s.stock -= moved;
      else s.chips[winner] -= moved;
      s.chips[loser] += moved;
    }
    s.msg = `${prize.name} von {${winner}}: {${loser}} bekommt ${moved} Chips.`;
    s.round += 1;
    count(s);
    const full = s.order.find((id) => s.chips[id] === CHIPS);
    let starter = loser;
    if (full || s.round > 40) {
      const worst = full ?? best(s.order.filter((id) => !s.final || s.final.includes(id)), (id) => s.chips[id])[0];
      if (s.mode === 'party' || s.half === 3) {
        const why = s.half === 3 ? 'verliert das Finale' : `hat ${full ? 'alle' : 'die meisten'} Chips`;
        end(s, s.order.filter((id) => id !== worst), `{${worst}} ${why} und zahlt die Runde.`);
        return;
      }
      s.losers.push(worst);
      if (s.half === 2 && s.losers[0] === worst) {
        count(s);
        end(s, s.order.filter((id) => id !== worst), `Blattschuss: {${worst}} verliert beide Hälften und zahlt die Runde.`);
        return;
      }
      s.msg = `{${worst}} verliert die ${s.half}. Hälfte.`;
      if (s.half === 2) {
        s.final = [...s.losers];
        s.msg += ' Jetzt kommt das Finale!';
      }
      s.half += 1;
      s.round = 1;
      s.stock = CHIPS;
      for (const id of s.order) s.chips[id] = 0;
      starter = worst;
      s.results = {};
      count(s);
    }
    s.results = {};
    s.max = 3;
    s.first = active(s)(starter) ? starter : winner;
    s.turn = seat(s, s.first);
    if (!active(s)(s.first)) advance(s, active(s));
    s.first = s.order[s.turn];
    clearTurn(s);
  }

  function stop(s, id) {
    s.results[id] = { dice: [...s.dice], throws: s.throws, nr: Object.keys(s.results).length };
    s.lastThrow = { id, dice: [...s.dice], fresh: [...s.fresh], n: (s.lastThrow?.n ?? 0) + 1 };
    if (id === s.first) s.max = s.throws;
    count(s);
    const waiting = (p) => active(s)(p) && !s.results[p];
    if (s.order.some(waiting)) {
      s.msg = `{${id}} hat ${rate(s.dice).name}.`;
      advance(s, waiting);
      clearTurn(s);
    } else finishRound(s);
  }

  return {
    rate, turnable,
    create(ids, _rnd, settings = {}) {
      const s = clearTurn({ ...base(ids), mode: settings.rules ?? 'original', half: 1, losers: [], final: null, stock: CHIPS, chips: Object.fromEntries(ids.map((id) => [id, 0])), results: {}, max: 3, first: ids[0], round: 1 });
      count(s);
      return s;
    },
    action(state, id, move, rnd) {
      must(state, id);
      const s = copy(state);
      if (move?.type === 'roll' && s.throws < s.max) {
        s.fresh = s.dice.map((v, i) => !(s.held[i] && v));
        s.dice = s.dice.map((v, i) => (s.fresh[i] ? roll(rnd) : v));
        s.throws += 1;
        if (s.throws >= s.max) stop(s, id);
      } else if (move?.type === 'turn' && turnable(s).length) {
        // Zwei Sechsen -> eine Eins, drei Sechsen -> zwei Einsen; der übrige Würfel wird neu geworfen
        const sixes = turnable(s);
        const again = sixes.pop();
        for (const i of sixes) { s.dice[i] = 1; s.held[i] = true; }
        s.dice[again] = null;
        s.held[again] = false;
        s.fresh = [false, false, false];
        s.msg = `{${id}} dreht ${sixes.length === 1 ? 'zwei Sechsen zu einer Eins' : 'drei Sechsen zu zwei Einsen'}.`;
      } else if (move?.type === 'hold' && s.throws > 0 && isInt(move.i, 0, 2) && s.dice[move.i]) s.held[move.i] = !s.held[move.i];
      else if (move?.type === 'stop' && s.throws > 0 && s.dice.every(Boolean)) stop(s, id);
      else fail('Das geht gerade nicht.');
      return s;
    },
    auto(state) {
      if (!state.throws || !state.dice.every(Boolean)) return { type: 'roll' };
      if (turnable(state).length) return { type: 'turn' };
      if (rate(state.dice).power >= 7000) return { type: 'stop' };
      const keep = state.dice.findIndex((v, i) => v === 1 && !state.held[i]);
      return keep >= 0 ? { type: 'hold', i: keep } : { type: 'roll' };
    },
    removePlayer(state, id) {
      const s = copy(state);
      if (!s.order.includes(id)) return s;
      s.stock += s.chips[id];
      const was = drop(s, id);
      delete s.chips[id];
      delete s.results[id];
      if (s.over) return s;
      if (s.order.length < 2) { end(s, [...s.order], 'Die anderen sind gegangen.'); return s; }
      s.losers = s.losers.filter((p) => p !== id);
      if (s.final?.includes(id)) {
        end(s, [...s.order], 'Eine Person aus dem Finale ist gegangen.');
        return s;
      }
      if (s.first === id) s.first = s.order[s.turn];
      if (was) {
        clearTurn(s);
        if (!s.order.some((p) => active(s)(p) && !s.results[p])) finishRound(s);
        else if (s.results[s.order[s.turn]] || !active(s)(s.order[s.turn])) advance(s, (p) => active(s)(p) && !s.results[p]);
      }
      return s;
    },
  };
})();

/* ---------- Mau-Mau ---------- */
export const maumau = (() => {
  const count = (s) => { for (const id of s.order) s.tally[id] = `${s.hands[id].length} Karten`; };
  const top = (s) => s.pile[s.pile.length - 1];
  const fits = (s, c) => {
    // Bei offenem Stapel geht nur eine weitere 7
    if (s.pending) return c.r === '7';
    if (c.r === 'J') return s.jacks || top(s).r !== 'J';
    return c.s === (s.wish ?? top(s).s) || (c.r === top(s).r && c.r !== 'J');
  };

  function take(s, id, n, rnd) {
    let got = 0;
    for (let i = 0; i < n; i++) {
      if (!s.stack.length) s.stack = shuffle(s.pile.splice(0, s.pile.length - 1), rnd);
      if (!s.stack.length) break;
      s.hands[id].push(s.stack.pop());
      got += 1;
    }
    return got;
  }

  return {
    fits,
    create(ids, rnd, settings = {}) {
      const stack = shuffle([...deck(SKAT), ...(ids.length > 4 ? deck(SKAT) : [])], rnd);
      const hands = Object.fromEntries(ids.map((id) => [id, stack.splice(0, settings.hand ?? 5)]));
      const s = { ...base(ids), hands, stack, pile: [stack.pop()], wish: null, drawn: false, ply: 0,
        stacking: !!settings.stack, eight: settings.eight !== 0, jacks: !!settings.jacks, pending: 0 };
      count(s);
      return s;
    },
    action(state, id, move, rnd) {
      must(state, id);
      const s = copy(state);
      const hand = s.hands[id];
      s.ply += 1;
      s.msg = '';
      if (move?.type === 'play') {
        const card = isInt(move.i, 0, hand.length - 1) ? hand[move.i] : null;
        if (!card || !fits(s, card)) fail('Diese Karte passt nicht.');
        if (card.r === 'J' && !isInt(move.wish, 0, 3)) fail('Wünsch dir eine Farbe.');
        hand.splice(move.i, 1);
        s.pile.push(card);
        s.wish = card.r === 'J' ? move.wish : null;
        s.drawn = false;
        if (!hand.length) {
          count(s);
          showcase(s, `{${id}} ruft Mau-Mau!`, [{ id, label: 'letzte Karte', win: true, cards: [card] }]);
          end(s, [id], 'Mau-Mau!');
          return s;
        }
        if (hand.length === 1) {
          if (move.mau) s.msg = `{${id}} ruft „Mau!“`;
          else { take(s, id, 2, rnd); s.msg = `{${id}} hat „Mau“ vergessen und zieht 2.`; }
        }
        let steps = 1;
        const nextId = s.order[(s.turn + 1) % s.order.length];
        if (card.r === '7' && s.stacking) { s.pending += 2; s.msg = `{${nextId}}: ${s.pending} ziehen oder eine 7 legen.`; }
        else if (card.r === '7') { take(s, nextId, 2, rnd); s.msg = `{${nextId}} zieht 2.`; }
        if (card.r === '8' && s.eight !== false) { steps = 2; s.msg = `{${nextId}} setzt aus.`; }
        s.turn = (s.turn + steps) % s.order.length;
        s.turns = (s.turns ?? 0) + 1;
      } else if (move?.type === 'draw' && s.pending) {
        take(s, id, s.pending, rnd);
        s.msg = `{${id}} zieht ${s.pending}.`;
        s.pending = 0;
        s.turn = (s.turn + 1) % s.order.length;
        s.turns = (s.turns ?? 0) + 1;
      } else if (move?.type === 'draw' && !s.drawn) {
        // Nach dem Ziehen darf nur die gezogene Karte noch gelegt werden
        if (take(s, id, 1, rnd) && fits(s, hand[hand.length - 1])) s.drawn = true;
        else s.turn = (s.turn + 1) % s.order.length;
      } else if (move?.type === 'pass' && s.drawn) {
        s.drawn = false;
        s.turn = (s.turn + 1) % s.order.length;
      } else fail('Das geht gerade nicht.');
      count(s);
      if (s.ply > 600) {
        const fewest = Math.min(...s.order.map((p) => s.hands[p].length));
        end(s, s.order.filter((p) => s.hands[p].length === fewest), 'Sehr lange Runde – die wenigsten Karten gewinnen.');
      }
      return s;
    },
    auto(state) {
      const hand = state.hands[turnOf(state)];
      const i = hand.findIndex((c, k) => fits(state, c) && (!state.drawn || k === hand.length - 1));
      if (i < 0) return { type: state.drawn ? 'pass' : 'draw' };
      const counts = [0, 1, 2, 3].map((s) => hand.filter((c, k) => c.s === s && k !== i).length);
      return { type: 'play', i, wish: counts.indexOf(Math.max(...counts)), mau: true };
    },
    view(state, id) {
      const { hands, stack, pile, ...open } = state;
      return { ...open, hand: hands[id] ?? [], top: pile[pile.length - 1] };
    },
    removePlayer(state, id) {
      const s = copy(state);
      if (!s.order.includes(id)) return s;
      s.stack.unshift(...s.hands[id]);
      delete s.hands[id];
      if (drop(s, id)) s.drawn = false;
      if (!s.over && s.order.length < 2) end(s, [...s.order], 'Die anderen sind gegangen.');
      return s;
    },
  };
})();

/* ---------- Schwarzer Peter ---------- */
export const schwarzerpeter = (() => {
  const holding = (s) => (id) => s.hands[id].length > 0;
  const count = (s) => { for (const id of s.order) s.tally[id] = s.hands[id].length ? `${s.hands[id].length} Karten` : 'fertig'; };
  function pairs(hand) {
    for (let i = 0; i < hand.length; i++) {
      const j = hand.findIndex((c, k) => k > i && c.r === hand[i].r && c.s !== null);
      if (j > 0 && hand[i].s !== null) {
        hand.splice(j, 1);
        hand.splice(i, 1);
        i -= 1;
      }
    }
    return hand;
  }
  /** Die nächste Person mit Karten – bei ihr wird gezogen. */
  const source = (s) => {
    for (let k = 1; k < s.order.length; k++) {
      const id = s.order[(s.turn + k) % s.order.length];
      if (s.hands[id].length) return id;
    }
    return null;
  };
  function settle(s, rnd) {
    const left = s.order.filter(holding(s));
    if (left.length <= 1) {
      if (left.length) showcase(s, `{${left[0]}} hat den Schwarzen Peter!`, [{ id: left[0], label: 'bleibt sitzen', cards: [...s.hands[left[0]]] }]);
      end(s, s.order.filter((id) => id !== left[0]), left.length ? `{${left[0]}} hat den Schwarzen Peter!` : 'Alle Paare sind weg.');
    } else if (!s.hands[s.order[s.turn]].length) advance(s, holding(s));
  }
  return {
    source,
    create(ids, rnd) {
      const cards = shuffle([...deck(SKAT), { s: null, r: 'J' }], rnd);
      const hands = Object.fromEntries(ids.map((id) => [id, []]));
      cards.forEach((c, i) => hands[ids[i % ids.length]].push(c));
      for (const id of ids) pairs(hands[id]);
      const s = { ...base(ids), hands, ply: 0 };
      count(s);
      settle(s, rnd);
      return s;
    },
    action(state, id, move, rnd) {
      must(state, id);
      const s = copy(state);
      const from = source(s);
      if (!from || !isInt(move?.i, 0, s.hands[from].length - 1)) fail('Zieh eine der Karten.');
      const [card] = s.hands[from].splice(move.i, 1);
      s.hands[id].push(card);
      const before = s.hands[id].length;
      shuffle(pairs(s.hands[id]), rnd);
      s.msg = s.hands[id].length < before ? `{${id}} legt ein Paar ab.` : `{${id}} zieht bei {${from}}.`;
      s.ply += 1;
      advance(s, holding(s));
      count(s);
      settle(s, rnd);
      if (!s.over && s.ply > 1500) {
        const loser = s.order.find((p) => s.hands[p].some((c) => c.s === null));
        end(s, s.order.filter((p) => p !== loser), `{${loser}} hat den Schwarzen Peter!`);
      }
      return s;
    },
    auto: (state, _id, rnd = Math.random) => ({ i: Math.floor(rnd() * state.hands[source(state)].length) }),
    view(state, id) {
      const { hands, ...open } = state;
      const from = state.over ? null : source(state);
      return { ...open, hand: hands[id] ?? [], from, fromCount: from ? hands[from].length : 0 };
    },
    removePlayer(state, id) {
      const s = copy(state);
      if (!s.order.includes(id)) return s;
      const cards = s.hands[id];
      delete s.hands[id];
      drop(s, id);
      if (s.over) return s;
      cards.forEach((c, i) => s.hands[s.order[i % s.order.length]].push(c));
      for (const p of s.order) pairs(s.hands[p]);
      count(s);
      settle(s, Math.random);
      return s;
    },
  };
})();

/* ---------- Schwimmen (31) ---------- */
export const schwimmen = (() => {
  const WORTH = { A: 11, K: 10, Q: 10, J: 10 };
  const worth = (c) => WORTH[c.r] ?? Number(c.r);
  function score(hand) {
    if (hand.every((c) => c.r === 'A')) return 33;
    if (hand.every((c) => c.r === hand[0].r)) return 30.5;
    return Math.max(...[0, 1, 2, 3].map((s) => hand.filter((c) => c.s === s).reduce((n, c) => n + worth(c), 0)));
  }
  // lives: 3..1, 0 = schwimmt, -1 = raus
  const alive = (s) => (id) => s.lives[id] >= 0;
  const count = (s) => {
    for (const id of s.order) s.tally[id] = s.lives[id] > 0 ? '❤️'.repeat(s.lives[id]) : s.lives[id] === 0 ? '🏊 schwimmt' : 'raus';
  };

  function deal(s, rnd) {
    const stack = shuffle(deck(SKAT), rnd);
    s.hands = Object.fromEntries(s.order.filter(alive(s)).map((id) => [id, stack.splice(0, 3)]));
    s.middle = stack.splice(0, 3);
    s.stack = stack;
    Object.assign(s, { knocked: null, passes: 0, moves: 0 });
  }

  // Liegt schon beim Geben 31 oder Feuer auf der Hand, wird sofort aufgedeckt
  function start(s, rnd) {
    deal(s, rnd);
    if (Object.values(s.hands).some((hand) => score(hand) >= 31)) reveal(s, rnd);
  }

  function reveal(s, rnd) {
    const players = s.order.filter(alive(s));
    const points = Object.fromEntries(players.map((id) => [id, score(s.hands[id])]));
    const fire = players.find((id) => points[id] === 33);
    const low = Math.min(...Object.values(points));
    const losers = fire ? players.filter((id) => id !== fire) : players.filter((id) => points[id] === low);
    s.last = players.map((id) => ({ id, points: points[id], hand: s.hands[id] }));
    for (const id of losers) s.lives[id] -= 1;
    s.msg = `${losers.map((id) => `{${id}}`).join(' & ')} ${losers.length > 1 ? 'verlieren' : 'verliert'} ein Leben.`;
    showcase(s, s.msg, [...players].sort((a, b) => points[b] - points[a])
      .map((id) => ({ id, label: `${points[id]} Punkte`, win: !losers.includes(id), cards: [...s.hands[id]] })));
    s.round += 1;
    count(s);
    const left = s.order.filter(alive(s));
    if (left.length === 1) end(s, left);
    else if (!left.length) end(s, best(players, (id) => points[id]));
    else if (s.round > 40) end(s, best(left, (id) => s.lives[id]), 'Genug geschwommen!');
    else {
      s.dealer = (s.dealer + 1) % s.order.length;
      advance(s, alive(s), s.dealer);
      start(s, rnd);
    }
  }

  function pass(s, rnd) {
    const playing = s.order.filter(alive(s)).length;
    advance(s, alive(s));
    if (s.knocked === s.order[s.turn]) { reveal(s, rnd); return; }
    if (s.passes >= playing) {
      if (s.stack.length < 3) reveal(s, rnd);
      else { s.middle = s.stack.splice(0, 3); s.passes = 0; s.msg = 'Neue Karten in der Mitte.'; }
    }
  }

  return {
    score,
    create(ids, rnd, settings = {}) {
      const s = { ...base(ids), lives: Object.fromEntries(ids.map((id) => [id, settings.lives ?? 3])), round: 1, dealer: 0, last: null };
      count(s);
      start(s, rnd);
      return s;
    },
    action(state, id, move, rnd) {
      must(state, id);
      const s = copy(state);
      const hand = s.hands[id];
      s.moves += 1;
      s.msg = '';
      if (move?.type === 'swap' && isInt(move.own, 0, 2) && isInt(move.mid, 0, 2)) {
        [hand[move.own], s.middle[move.mid]] = [s.middle[move.mid], hand[move.own]];
        s.passes = 0;
      } else if (move?.type === 'all') {
        [s.hands[id], s.middle] = [s.middle, hand];
        s.passes = 0;
      } else if (move?.type === 'pass') {
        s.passes += 1;
        s.msg = `{${id}} schiebt.`;
      } else if (move?.type === 'knock' && !s.knocked) {
        s.knocked = id;
        s.msg = `{${id}} klopft – noch eine Runde!`;
      } else fail('Das geht gerade nicht.');
      if (score(s.hands[id]) >= 31 || s.moves >= s.order.length * 12) reveal(s, rnd);
      else pass(s, rnd);
      return s;
    },
    auto(state, _id, rnd = Math.random) {
      const hand = state.hands[turnOf(state)];
      let top = { value: score(hand), move: null };
      for (let own = 0; own < 3; own++) {
        for (let mid = 0; mid < 3; mid++) {
          const trial = [...hand];
          trial[own] = state.middle[mid];
          if (score(trial) > top.value) top = { value: score(trial), move: { type: 'swap', own, mid } };
        }
      }
      if (score(state.middle) > top.value) return { type: 'all' };
      if (!state.knocked && score(hand) >= 26) return { type: 'knock' };
      if (top.move) return top.move;
      if (!state.knocked && (state.moves > state.order.length * 3 || rnd() < 0.08)) return { type: 'knock' };
      return { type: 'pass' };
    },
    view(state, id) {
      const { hands, stack, ...open } = state;
      return { ...open, hand: hands[id] ?? [], points: hands[id] ? score(hands[id]) : null };
    },
    removePlayer(state, id) {
      const s = copy(state);
      if (!s.order.includes(id)) return s;
      const was = drop(s, id);
      delete s.lives[id];
      delete s.hands[id];
      s.dealer %= s.order.length;
      if (s.over) return s;
      if (s.knocked === id) s.knocked = null;
      const left = s.order.filter(alive(s));
      if (left.length < 2) end(s, left, 'Die anderen sind gegangen.');
      else if (was && !alive(s)(s.order[s.turn])) advance(s, alive(s));
      return s;
    },
  };
})();

export { leave, pick };
