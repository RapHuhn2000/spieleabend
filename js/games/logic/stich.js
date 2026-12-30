// Stichspiele: Skat, Doppelkopf, Schafkopf. Farben: 0 ♣, 1 ♠, 2 ♥, 3 ♦.
import { base, best, copy, end, fail, isInt, must, shuffle, turnOf, showcase } from './kit.js';

const AUGEN = { A: 11, 10: 10, K: 4, Q: 3, J: 2 };
export const augen = (card) => AUGEN[card.r] ?? 0;
const PLAIN = ['7', '8', '9', 'J', 'Q', 'K', '10', 'A'];
const NULL_ORDER = ['7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const SKAT_VALUES = [18, 20, 22, 23, 24, 27, 30, 33, 35, 36, 40, 44, 45, 46, 48, 50, 54, 55, 59, 60, 63, 66, 70, 72, 77, 80, 81, 84, 88, 90, 96, 99, 100, 108, 110, 117, 120, 121, 126, 130, 132, 135, 140, 143, 144, 150, 153, 154, 156, 160, 162, 165, 168, 170, 176, 180, 187, 192, 198, 204, 216, 240, 264];
export const SUIT_VALUE = [12, 11, 10, 9]; // Kreuz, Pik, Herz, Karo

const cardsOf = (ranks, copies = 1) => {
  const list = [];
  for (let k = 0; k < copies; k++) for (let s = 0; s < 4; s++) for (const r of ranks) list.push({ s, r });
  return list;
};

/** Trumpfstärke eines Blatts je Spielart; null = keine Trumpfkarte. */
export function trumpPower(contract, card) {
  const { kind, suit } = contract;
  const jack = card.r === 'J' ? 100 + (3 - card.s) : null;
  if (kind === 'doko') {
    if (card.s === 2 && card.r === '10') return 200;
    if (card.r === 'Q') return 150 + (3 - card.s);
    if (jack !== null) return jack;
    return card.s === 3 ? PLAIN.indexOf(card.r) : null;
  }
  if (kind === 'ruf' || kind === 'solo') {
    if (card.r === 'Q') return 150 + (3 - card.s);
    if (jack !== null) return jack;
    return card.s === (kind === 'ruf' ? 2 : suit) ? PLAIN.indexOf(card.r) : null;
  }
  if (kind === 'wenz') return jack;
  if (kind === 'null') return null;
  if (jack !== null) return jack; // grand oder Farbspiel
  return kind === 'suit' && card.s === suit ? PLAIN.indexOf(card.r) : null;
}
const groupOf = (contract, card) => (trumpPower(contract, card) === null ? card.s : 'T');

/** Wer sticht? trick = [{ id, card }] */
export function trickWinner(contract, trick) {
  const lead = groupOf(contract, trick[0].card);
  const order = contract.kind === 'null' ? NULL_ORDER : PLAIN;
  const strength = ({ card }) => {
    const trump = trumpPower(contract, card);
    if (trump !== null) return 1000 + trump;
    return card.s === lead ? order.indexOf(card.r) : -1;
  };
  return trick.reduce((top, play) => (strength(play) > strength(top) ? play : top));
}

/** Positionen der Karten, die gerade gespielt werden dürfen. */
export function legal(state, id) {
  const hand = state.hands?.[id] ?? state.hand;
  const all = hand.map((_, i) => i);
  const c = state.contract;
  // Ein voller Stich ist abgeräumt: wer ihn gewonnen hat, spielt frei aus
  if (!state.trick.length || state.trick.length === state.order.length) {
    // Wer die Ruf-Sau hält, darf ihre Farbe nur mit ihr selbst anspielen – außer mit vier oder mehr davon
    if (c.kind === 'ruf' && !state.searched) {
      const suit = all.filter((i) => hand[i].s === c.suit && trumpPower(c, hand[i]) === null);
      if (suit.length < 4 && suit.some((i) => hand[i].r === 'A')) return all.filter((i) => !suit.includes(i) || hand[i].r === 'A');
    }
    return all;
  }
  const lead = groupOf(c, state.trick[0].card);
  const follow = all.filter((i) => groupOf(c, hand[i]) === lead);
  if (c.kind === 'ruf') {
    const ace = all.find((i) => hand[i].s === c.suit && hand[i].r === 'A');
    if (ace !== undefined && !state.searched) {
      // Die Ruf-Sau muss fallen, wenn ihre Farbe gesucht wird, und darf sonst nicht abgeworfen werden
      if (lead === c.suit) return [ace];
      if (!follow.length && all.length > 1) return all.filter((i) => i !== ace);
    }
  }
  return follow.length ? follow : all;
}

function dealHands(s, cards, each, rnd) {
  const stack = shuffle(cards, rnd);
  s.hands = Object.fromEntries(s.order.map((id) => [id, stack.splice(0, each)]));
  const rank = (c) => {
    const t = trumpPower(s.sortBy, c);
    return t !== null ? 1000 + t : (3 - c.s) * 20 + PLAIN.indexOf(c.r);
  };
  for (const id of s.order) s.hands[id].sort((a, b) => rank(b) - rank(a));
  return stack;
}

/** Gemeinsames Ausspielen. Liefert true, wenn alle Karten weg sind. */
function playCard(s, id, i) {
  const hand = s.hands[id];
  if (!isInt(i, 0, hand.length - 1) || !legal(s, id).includes(i)) fail('Du musst bedienen.');
  if (s.trick.length === s.order.length) s.trick = [];
  const [card] = hand.splice(i, 1);
  s.trick.push({ id, card });
  s.msg = '';
  if (s.trick.length < s.order.length) {
    s.turn = (s.turn + 1) % s.order.length;
    return false;
  }
  const win = trickWinner(s.contract, s.trick);
  const value = s.trick.reduce((n, p) => n + augen(p.card), 0);
  s.points[win.id] += value;
  s.tricks[win.id] += 1;
  s.msg = `Stich an {${win.id}} (${value} Augen).`;
  s.turn = s.order.indexOf(win.id);
  s.lastTrick = s.trick;
  return s.order.every((p) => !s.hands[p].length);
}

// Nach einem vollen Stich beginnt der nächste mit leerem Tisch
const lead = (s) => { if (s.trick.length === s.order.length) s.trick = []; };

const zero = (ids) => Object.fromEntries(ids.map((id) => [id, 0]));
const count = (s) => {
  for (const id of s.order) s.tally[id] = `${s.score[id]} Punkte${s.phase === 'play' ? ` · ${s.tricks[id]} Stiche` : ''}`;
};

/** Nach einer Runde: neu geben oder Sieger bestimmen. */
function nextRound(s, msg, rnd, deal) {
  if (s.lastTrick?.length) {
    const winner = s.order[s.turn];
    showcase(s, msg, [{ id: winner, label: 'letzter Stich', win: true, cards: s.lastTrick.map((p) => p.card) }]);
  }
  s.round += 1;
  if (s.round > s.rounds) {
    end(s, best(s.order, (id) => s.score[id]), msg);
    s.phase = 'done';
    count(s);
    return;
  }
  s.dealer = (s.dealer + 1) % s.order.length;
  deal(s, rnd);
  s.msg = msg;
  count(s);
}

function setup(ids, settings, rnd, deal) {
  const s = { ...base(ids), round: 1, rounds: settings.rounds ?? 6, dealer: ids.length - 1, score: zero(ids), redeals: 0, mode: settings.rules ?? 'original' };
  deal(s, rnd);
  count(s);
  return s;
}

function cheapest(state, id) {
  const hand = state.hands[id];
  const options = legal(state, id);
  const power = (i) => trumpPower(state.contract, hand[i]) ?? PLAIN.indexOf(hand[i].r) / 10;
  const open = state.trick.length < state.order.length ? state.trick : [];
  const wins = options.filter((i) => open.length && trickWinner(state.contract, [...open, { id, card: hand[i] }]).id === id);
  if (state.contract.kind === 'null' && id === state.declarer) {
    const safe = options.filter((i) => !wins.includes(i));
    const pool = safe.length && open.length ? safe : options;
    return pool.sort((a, b) => NULL_ORDER.indexOf(hand[a].r) - NULL_ORDER.indexOf(hand[b].r))[open.length ? pool.length - 1 : 0];
  }
  if (wins.length) return wins.sort((a, b) => power(a) - power(b))[0];
  if (!open.length) {
    const ace = options.find((i) => hand[i].r === 'A' && trumpPower(state.contract, hand[i]) === null);
    if (ace !== undefined) return ace;
  }
  return options.sort((a, b) => augen(hand[a]) - augen(hand[b]) || power(a) - power(b))[0];
}

const publicView = (state, id, extra = {}) => {
  const { hands, hidden, ...open } = state;
  return { ...open, hand: hands[id] ?? [], handCounts: Object.fromEntries(state.order.map((p) => [p, hands[p]?.length ?? 0])), ...extra };
};

/* ---------- Skat ---------- */
export const skat = (() => {
  function deal(s, rnd) {
    s.sortBy = { kind: 'grand' };
    s.hidden = dealHands(s, cardsOf(PLAIN), 10, rnd);
    Object.assign(s, { phase: 'bid', bid: 0, passed: [], declarer: null, contract: null, trick: [], lastTrick: null, points: zero(s.order), tricks: zero(s.order), handGame: true, full: null });
    s.turn = (s.dealer + 1) % s.order.length;
    if (s.mode === 'original') {
      // Mittelhand sagt, Vorhand hört; danach sagt Hinterhand
      const [vor, mittel, hinter] = [1, 2, 3].map((n) => s.order[(s.dealer + n) % 3]);
      s.auction = { hearer: vor, sayer: mittel, rear: hinter, role: 'say', stage: 1 };
      s.turn = s.order.indexOf(mittel);
    }
  }

  const nextBid = (s) => SKAT_VALUES.find((v) => v > s.bid);

  function matadors(cards, contract) {
    if (contract.kind === 'null') return 0;
    const trumps = cardsOf(PLAIN).filter((c) => trumpPower(contract, c) !== null).sort((a, b) => trumpPower(contract, b) - trumpPower(contract, a));
    const has = (t) => cards.some((c) => c.s === t.s && c.r === t.r);
    const first = has(trumps[0]);
    let n = 0;
    while (n < trumps.length && has(trumps[n]) === first) n += 1;
    return n;
  }

  function finish(s, rnd) {
    const d = s.declarer;
    let value;
    let won;
    let text;
    if (s.contract.kind === 'null') {
      const base = s.handGame ? 35 : 23;
      const over = s.bid > base;
      won = s.tricks[d] === 0 && !over;
      value = over ? base * Math.ceil(s.bid / base) : base;
      text = over ? 'Null überreizt' : won ? 'Null gewonnen' : 'Null verloren';
    } else {
      const eyes = s.points[d] + s.hidden.reduce((n, c) => n + augen(c), 0);
      const tricks = s.tricks[d];
      const schneider = eyes >= 90 || eyes <= 30;
      const schwarz = tricks === 10 || tricks === 0;
      const factor = matadors(s.full, s.contract) + 1 + (s.handGame ? 1 : 0) + (schneider ? 1 : 0) + (schwarz ? 1 : 0);
      value = factor * (s.contract.kind === 'grand' ? 24 : SUIT_VALUE[s.contract.suit]);
      const over = value < s.bid;
      won = eyes >= 61 && !over;
      if (over) value = Math.ceil(s.bid / (s.contract.kind === 'grand' ? 24 : SUIT_VALUE[s.contract.suit])) * (s.contract.kind === 'grand' ? 24 : SUIT_VALUE[s.contract.suit]);
      text = `${eyes} Augen${over ? ', überreizt' : ''}`;
    }
    s.score[d] += won ? value : -2 * value;
    nextRound(s, `{${d}} ${won ? 'gewinnt' : 'verliert'} (${text}): ${won ? '+' : '−'}${won ? value : 2 * value}.`, rnd, deal);
  }

  function redeal(s, rnd) {
    s.redeals += 1;
    if (s.redeals >= 3) { s.redeals = 0; nextRound(s, 'Alle passen – Runde verfällt.', rnd, deal); return; }
    s.dealer = (s.dealer + 1) % 3;
    deal(s, rnd);
    s.msg = 'Alle passen – neu gegeben.';
  }

  function toSkat(s, id) {
    s.declarer = id;
    s.phase = 'skat';
    s.turn = s.order.indexOf(id);
    s.msg = `{${id}} spielt (gereizt bis ${s.bid}).`;
  }

  /** Reizen nach den Skatregeln: eine Person nennt Werte, die andere sagt ja oder passt. */
  function auction(s, id, move, rnd) {
    const a = s.auction;
    if (move?.type === 'bid') {
      if (a.role === 'forehand') { s.bid = 18; toSkat(s, id); return; }
      if (a.role === 'say') {
        if (!nextBid(s)) fail('Höher geht es nicht.');
        s.bid = nextBid(s);
        a.role = 'hear';
        s.msg = `{${id}} sagt ${s.bid}.`;
        s.turn = s.order.indexOf(a.hearer);
      } else {
        a.role = 'say';
        s.msg = `{${id}} hält ${s.bid}.`;
        s.turn = s.order.indexOf(a.sayer);
      }
      return;
    }
    if (move?.type !== 'pass') fail('Unbekannter Zug.');
    s.passed.push(id);
    s.msg = `{${id}} passt.`;
    if (a.role === 'forehand') { redeal(s, rnd); return; }
    const winner = a.role === 'say' ? a.hearer : a.sayer;
    if (a.stage === 1) {
      Object.assign(a, { stage: 2, hearer: winner, sayer: a.rear, role: 'say' });
      s.turn = s.order.indexOf(a.sayer);
    } else if (s.bid > 0) toSkat(s, winner);
    else {
      a.role = 'forehand';
      s.turn = s.order.indexOf(winner);
    }
  }

  return {
    nextBid,
    create: (ids, rnd, settings = {}) => setup(ids, settings, rnd, deal),
    action(state, id, move, rnd) {
      must(state, id);
      const s = copy(state);
      s.msg = '';
      if (s.phase === 'bid' && s.auction && s.mode === 'original') auction(s, id, move, rnd);
      else if (s.phase === 'bid') {
        if (move?.type === 'bid' && nextBid(s)) {
          s.bid = nextBid(s);
          s.declarer = id;
          s.msg = `{${id}} reizt ${s.bid}.`;
        } else if (move?.type === 'pass') {
          s.passed.push(id);
          s.msg = `{${id}} passt.`;
        } else fail('Unbekannter Zug.');
        const active = s.order.filter((p) => !s.passed.includes(p));
        if (!active.length) {
          // Niemand will: neu geben, nach dreimal zählt die Runde
          s.redeals += 1;
          if (s.redeals >= 3) { s.redeals = 0; nextRound(s, 'Alle passen – Runde verfällt.', rnd, deal); }
          else { s.dealer = (s.dealer + 1) % 3; deal(s, rnd); s.msg = 'Alle passen – neu gegeben.'; }
        } else if (active.length === 1 && s.declarer === active[0]) {
          s.phase = 'skat';
          s.turn = s.order.indexOf(s.declarer);
          s.msg = `{${s.declarer}} spielt (gereizt bis ${s.bid}).`;
        } else {
          do s.turn = (s.turn + 1) % 3; while (s.passed.includes(s.order[s.turn]));
        }
      } else if (s.phase === 'skat') {
        if (move?.type === 'take' && s.handGame) {
          s.handGame = false;
          s.hands[id].push(...s.hidden);
          s.hidden = [];
        } else if (move?.type === 'declare') {
          if (!['suit', 'grand', 'null'].includes(move.kind) || (move.kind === 'suit' && !isInt(move.suit, 0, 3))) fail('Sag ein Spiel an.');
          const hand = s.hands[id];
          if (!s.handGame) {
            const [a, b] = move.discard ?? [];
            if (!isInt(a, 0, 11) || !isInt(b, 0, 11) || a === b) fail('Leg zuerst 2 Karten zurück.');
            s.hidden = [hand[a], hand[b]];
            s.hands[id] = hand.filter((_, i) => i !== a && i !== b);
          }
          s.contract = { kind: move.kind, suit: move.kind === 'suit' ? move.suit : null };
          s.full = [...s.hands[id], ...s.hidden];
          s.phase = 'play';
          s.redeals = 0;
          s.turn = (s.dealer + 1) % 3;
          s.msg = `{${id}} spielt ${move.kind === 'grand' ? 'Grand' : move.kind === 'null' ? 'Null' : ['Kreuz', 'Pik', 'Herz', 'Karo'][move.suit]}.`;
        } else fail('Unbekannter Zug.');
      } else {
        if (playCard(s, id, move?.i)) finish(s, rnd);
      }
      if (!s.over) count(s);
      return s;
    },
    auto(state) {
      const id = turnOf(state);
      const hand = state.hands[id];
      const strength = hand.filter((c) => c.r === 'J').length * 2
        + Math.max(...[0, 1, 2, 3].map((s) => hand.filter((c) => c.s === s && c.r !== 'J').length)) + hand.filter((c) => c.r === 'A').length;
      if (state.phase === 'bid') {
        const limit = strength >= 10 ? 48 : strength >= 9 ? 33 : strength >= 8 ? 24 : strength >= 7 ? 20 : 0;
        // Wer reizt, soll nicht alle drei Runden verfallen lassen
        const forced = state.redeals >= 2 && !state.declarer;
        const role = state.auction?.role;
        const value = role === 'hear' ? state.bid : role === 'forehand' ? 18 : skat.nextBid(state);
        return { type: value <= limit || (forced && state.bid === 0) ? 'bid' : 'pass' };
      }
      if (state.phase === 'skat') {
        const suit = [0, 1, 2, 3].map((s) => hand.filter((c) => c.s === s && c.r !== 'J').length);
        const top = suit.indexOf(Math.max(...suit));
        const kind = hand.filter((c) => c.r === 'J').length >= 3 ? 'grand' : 'suit';
        if (state.handGame) return { type: 'take' };
        const order = hand.map((c, i) => i).sort((a, b) => {
          const keep = (i) => (hand[i].r === 'J' ? 100 : hand[i].s === top ? 50 : hand[i].r === 'A' ? 40 : augen(hand[i]));
          return keep(a) - keep(b);
        });
        return { type: 'declare', kind, suit: top, discard: order.slice(0, 2) };
      }
      return { i: cheapest(state, id) };
    },
    view(state, id) {
      const { full, ...rest } = state;
      return publicView(rest, id, { skatCards: state.phase === 'done' ? state.hidden : null });
    },
    removePlayer(state, id) {
      const s = copy(state);
      if (!s.over) end(s, best(s.order.filter((p) => p !== id), (p) => s.score[p]), 'Zu dritt geht es nicht mehr weiter.');
      return s;
    },
  };
})();

/* ---------- Doppelkopf ---------- */
export const doppelkopf = (() => {
  function deal(s, rnd) {
    s.sortBy = { kind: 'doko' };
    dealHands(s, cardsOf(['9', '10', 'J', 'Q', 'K', 'A'], 2), 12, rnd);
    Object.assign(s, { phase: 'play', contract: { kind: 'doko' }, trick: [], lastTrick: null, points: zero(s.order), tricks: zero(s.order), shown: [] });
    s.hidden = { re: s.order.filter((id) => s.hands[id].some((c) => c.s === 0 && c.r === 'Q')) };
    Object.assign(s, { wedding: null, said: { re: 0, kontra: 0 }, specials: [], played: 0, clarified: 0 });
    // Beide Kreuz-Damen auf einer Hand: Hochzeit, der Partner wird noch gesucht
    if (s.mode === 'original' && s.hidden.re.length === 1) s.wedding = s.hidden.re[0];
    s.turn = (s.dealer + 1) % 4;
  }

  const LEVELS = ['', 'ansage', 'keine 90', 'keine 60', 'keine 30', 'schwarz'];
  const teamOf = (s, id) => (s.hidden.re.includes(id) ? 're' : 'kontra');

  /** Nächste Ansage, die diese Person jetzt machen darf, sonst null. */
  function announcement(s, id) {
    if (s.mode !== 'original' || s.phase !== 'play') return null;
    if (s.wedding && !s.clarified) return null;
    const team = teamOf(s, id);
    const level = s.said[team] + 1;
    if (level >= LEVELS.length) return null;
    // Erste Ansage bis 11 Karten, jede weitere eine Karte später; Antwort auf eine Ansage eine Karte länger
    const answer = level === 1 && s.said[team === 're' ? 'kontra' : 're'] > 0 ? 1 : 0;
    const need = 12 - level - answer - Math.max(0, s.clarified - 1);
    if (s.hands[id].length < need) return null;
    return { team, level, label: level === 1 ? (team === 're' ? 'Re' : 'Kontra') : LEVELS[level] };
  }

  /** Sonderpunkte und Partnersuche nach einem vollen Stich. */
  function trickDone(s) {
    const winner = s.order[s.turn];
    s.played += 1;
    const eyes = s.trick.reduce((n, p) => n + augen(p.card), 0);
    if (eyes >= 40) s.specials.push({ to: winner, kind: 'Doppelkopf' });
    for (const play of s.trick) {
      if (play.card.s === 3 && play.card.r === 'A') s.specials.push({ to: winner, from: play.id, kind: 'Fuchs gefangen' });
    }
    if (s.played === 12) {
      for (const play of s.trick) {
        if (play.card.s !== 0 || play.card.r !== 'J') continue;
        if (play.id === winner) s.specials.push({ to: winner, kind: 'Karlchen' });
        else s.specials.push({ to: winner, from: play.id, kind: 'Karlchen gefangen' });
      }
    }
    if (s.wedding && !s.clarified) {
      if (winner !== s.wedding) {
        s.hidden.re = [s.wedding, winner];
        s.clarified = s.played;
        s.msg = `Hochzeit geklärt: {${winner}} spielt mit {${s.wedding}}.`;
      } else if (s.played === 3) {
        s.clarified = 3;
        s.msg = `{${s.wedding}} spielt allein weiter.`;
      }
    }
  }

  /** Abrechnung nach den Turnierregeln: Grundwert, Ansagen, Augengrenzen, Sonderpunkte. */
  function settle(s) {
    const re = s.hidden.re;
    const eyes = { re: re.reduce((n, id) => n + s.points[id], 0) };
    eyes.kontra = 240 - eyes.re;
    const tricks = { re: re.reduce((n, id) => n + s.tricks[id], 0) };
    tricks.kontra = 12 - tricks.re;
    const other = (team) => (team === 're' ? 'kontra' : 're');
    // Mit einer Absage muss die Gegenseite unter der Grenze bleiben
    const reached = (team, level) => {
      if (level < 2) return true;
      if (level === 5) return tricks[other(team)] === 0;
      return eyes[other(team)] < [90, 60, 30][level - 2];
    };
    const reTarget = !s.said.re && s.said.kontra ? 120 : 121;
    let winner = eyes.re >= reTarget ? 're' : 'kontra';
    if (s.said.re >= 2 || s.said.kontra >= 2) {
      if (s.said.re >= 2 && reached('re', s.said.re)) winner = 're';
      else if (s.said.kontra >= 2 && reached('kontra', s.said.kontra)) winner = 'kontra';
      else if (s.said.re >= 2 && s.said.kontra >= 2) winner = null;
      else winner = s.said.re >= 2 ? 'kontra' : 're';
    }
    const solo = re.length === 1;
    let value = 0; // aus Sicht von Re
    if (winner) {
      const sign = winner === 're' ? 1 : -1;
      const loser = other(winner);
      let points = 1;
      if (winner === 'kontra' && !solo) points += 1; // gegen die Alten
      points += (s.said.re ? 2 : 0) + (s.said.kontra ? 2 : 0);
      points += [90, 60, 30].filter((limit) => eyes[loser] < limit).length + (tricks[loser] === 0 ? 1 : 0);
      points += Math.max(0, s.said.re - 1) + Math.max(0, s.said.kontra - 1);
      value = sign * points;
    }
    const extra = [];
    if (!solo) {
      for (const special of s.specials) {
        if (special.from && teamOf(s, special.from) === teamOf(s, special.to)) continue;
        value += teamOf(s, special.to) === 're' ? 1 : -1;
        extra.push(special.kind);
      }
    }
    return { winner, value, solo, eyes, extra };
  }

  function finish(s, rnd) {
    const re = s.hidden.re;
    if (s.mode === 'original') {
      const result = settle(s);
      for (const id of s.order) s.score[id] += (re.includes(id) ? result.value * (result.solo ? 3 : 1) : -result.value);
      const who = result.winner ? `${result.winner === 're' ? 'Re' : 'Kontra'} gewinnt` : 'Niemand erfüllt die Absage';
      const extra = result.extra.length ? `, Sonderpunkte: ${result.extra.join(', ')}` : '';
      nextRound(s, `${who} (${result.eyes.re} Augen für Re: ${re.map((id) => `{${id}}`).join(' & ')}${extra}). Wert ${Math.abs(result.value)}.`, rnd, deal);
      return;
    }
    const eyes = re.reduce((n, id) => n + s.points[id], 0);
    const reWins = eyes >= 121;
    const loserEyes = reWins ? 240 - eyes : eyes;
    let value = 1 + (loserEyes < 90 ? 1 : 0) + (loserEyes < 60 ? 1 : 0) + (loserEyes < 30 ? 1 : 0);
    if (!reWins && re.length === 2) value += 1; // gegen die Alten
    const solo = re.length === 1;
    for (const id of s.order) {
      const isRe = re.includes(id);
      s.score[id] += (isRe === reWins ? value : -value) * (solo && isRe ? 3 : 1);
    }
    nextRound(s, `${reWins ? 'Re' : 'Kontra'} gewinnt (${eyes} Augen für Re: ${re.map((id) => `{${id}}`).join(' & ')}).`, rnd, deal);
  }

  return {
    settle,
    create: (ids, rnd, settings = {}) => setup(ids, settings, rnd, deal),
    action(state, id, move, rnd) {
      must(state, id);
      const s = copy(state);
      if (move?.type === 'announce') {
        const next = announcement(s, id);
        if (!next) fail('Dafür ist es zu spät.');
        s.said[next.team] = next.level;
        s.msg = `{${id}} sagt ${next.label} an.`;
        return s;
      }
      lead(s);
      const card = s.hands[id][move?.i];
      const done = playCard(s, id, move?.i);
      if (card.s === 0 && card.r === 'Q' && !s.shown.includes(id)) s.shown.push(id);
      if (s.trick.length === s.order.length) trickDone(s);
      if (done) finish(s, rnd);
      if (!s.over) count(s);
      return s;
    },
    auto: (state) => ({ i: cheapest(state, turnOf(state)) }),
    view(state, id) {
      const { specials, ...rest } = state;
      return publicView(rest, id, {
        team: state.hidden.re.includes(id) ? 'Re' : 'Kontra',
        announce: state.order[state.turn] === id && state.hands[id] ? announcement(state, id)?.label ?? null : null,
      });
    },
    removePlayer: skat.removePlayer,
  };
})();

/* ---------- Schafkopf ---------- */
export const schafkopf = (() => {
  const RANK = { solo: 3, wenz: 2, ruf: 1 };

  function deal(s, rnd) {
    s.sortBy = { kind: 'ruf' };
    dealHands(s, cardsOf(PLAIN), 8, rnd);
    Object.assign(s, { phase: 'bid', asked: 0, offer: null, declarer: null, contract: null, trick: [], lastTrick: null, points: zero(s.order), tricks: zero(s.order), partner: null, searched: false });
    s.hidden = { team: [] };
    s.turn = (s.dealer + 1) % 4;
  }

  /** Farben, deren Ass gerufen werden darf. */
  const callable = (hand) => [0, 1, 3].filter((s) => {
    const plain = hand.filter((c) => c.s === s && c.r !== 'J' && c.r !== 'Q');
    return plain.length > 0 && !plain.some((c) => c.r === 'A');
  });

  function finish(s, rnd) {
    const team = s.hidden.team;
    const eyes = team.reduce((n, id) => n + s.points[id], 0);
    const won = eyes >= 61;
    const schneider = won ? eyes > 90 : eyes <= 30;
    const tricks = team.reduce((n, id) => n + s.tricks[id], 0);
    const schwarz = tricks === 0 || tricks === 8;
    const unit = (s.contract.kind === 'ruf' ? 1 : 2) + (schneider ? 1 : 0) + (schwarz ? 1 : 0);
    for (const id of s.order) {
      const mine = team.includes(id);
      s.score[id] += (mine === won ? unit : -unit) * (team.length === 1 && mine ? 3 : 1);
    }
    nextRound(s, `${team.map((id) => `{${id}}`).join(' & ')} ${won ? 'gewinnt' : 'verliert'} mit ${eyes} Augen.`, rnd, deal);
  }

  return {
    callable,
    create: (ids, rnd, settings = {}) => setup(ids, settings, rnd, deal),
    action(state, id, move, rnd) {
      must(state, id);
      const s = copy(state);
      if (s.phase === 'bid') {
        s.msg = `{${id}} passt.`;
        if (move?.type === 'play') {
          const { kind, suit } = move;
          const ok = kind === 'wenz' || (kind === 'solo' && isInt(suit, 0, 3)) || (kind === 'ruf' && callable(s.hands[id]).includes(suit));
          if (!ok || (s.offer && RANK[kind] <= RANK[s.offer.kind])) fail('Das geht nicht.');
          s.offer = { kind, suit: kind === 'wenz' ? null : suit, id };
          s.msg = `{${id}} will spielen.`;
        } else if (move?.type !== 'pass') fail('Unbekannter Zug.');
        s.asked += 1;
        if (s.asked < 4) s.turn = (s.turn + 1) % 4;
        else if (!s.offer) {
          s.redeals += 1;
          if (s.redeals >= 3) { s.redeals = 0; nextRound(s, 'Alle passen – Runde verfällt.', rnd, deal); }
          else { s.dealer = (s.dealer + 1) % 4; deal(s, rnd); s.msg = 'Alle passen – neu gegeben.'; }
        } else {
          const { id: declarer, ...contract } = s.offer;
          s.redeals = 0;
          s.declarer = declarer;
          s.contract = contract;
          s.phase = 'play';
          s.turn = (s.dealer + 1) % 4;
          const partner = contract.kind === 'ruf' ? s.order.find((p) => s.hands[p].some((c) => c.s === contract.suit && c.r === 'A')) : null;
          s.hidden.team = partner ? [declarer, partner] : [declarer];
          const suits = ['Eichel', 'Gras', 'Herz', 'Schellen'];
          s.msg = contract.kind === 'ruf' ? `{${declarer}} spielt mit der ${suits[contract.suit]}-Sau.` : `{${declarer}} spielt ${contract.kind === 'wenz' ? 'Wenz' : `${suits[contract.suit]}-Solo`}.`;
        }
      } else {
        lead(s);
        const card = s.hands[id][move?.i];
        const done = playCard(s, id, move?.i);
        // Erst der volle Stich zählt als „gesucht“; danach ist die Sau frei
        const first = s.trick[0]?.card;
        if (s.contract.kind === 'ruf' && s.trick.length === s.order.length && first.s === s.contract.suit && trumpPower(s.contract, first) === null) s.searched = true;
        if (s.contract.kind === 'ruf' && card.s === s.contract.suit && card.r === 'A') s.partner = id;
        if (done) finish(s, rnd);
      }
      if (!s.over) count(s);
      return s;
    },
    auto(state) {
      const id = turnOf(state);
      if (state.phase === 'play') return { i: cheapest(state, id) };
      const hand = state.hands[id];
      const high = hand.filter((c) => c.r === 'Q' || c.r === 'J').length;
      const trumps = high + hand.filter((c) => c.s === 2 && c.r !== 'Q' && c.r !== 'J').length;
      const call = callable(hand);
      const forced = state.redeals >= 2 && !state.offer;
      if (!state.offer && call.length && (trumps >= 5 || forced) && high >= 2) return { type: 'play', kind: 'ruf', suit: call[0] };
      if (!state.offer && forced) return { type: 'play', kind: 'solo', suit: 2 };
      return { type: 'pass' };
    },
    view(state, id) {
      return publicView(state, id, { team: state.phase === 'play' && state.hidden.team.includes(id) });
    },
    removePlayer: skat.removePlayer,
  };
})();
