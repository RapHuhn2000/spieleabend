// Regeln: Phase 10, Rommé, Poker (Texas Hold'em).
import { base, best, copy, drop, end, fail, isInt, must, shuffle, turnOf, showcase } from './kit.js';

/* ---------- Phase 10 ---------- */
export const phase10 = (() => {
  // Karte: { n: 1–12, c: 0–3 } | { wild: true } | { skip: true }
  const PHASES = [
    [['set', 3], ['set', 3]], [['set', 3], ['run', 4]], [['set', 4], ['run', 4]], [['run', 7]], [['run', 8]],
    [['run', 9]], [['set', 4], ['set', 4]], [['color', 7]], [['set', 5], ['set', 2]], [['set', 5], ['set', 3]],
  ];
  // Wortlaut der gedruckten Phasenkarte
  const NAMEN = ['2 Drillinge', '1 Drilling + 1 Viererfolge', '1 Vierling + 1 Viererfolge', '1 Siebenerfolge', '1 Achterfolge', '1 Neunerfolge', '2 Vierlinge', '7 Karten einer Farbe', '1 Fünfling + 1 Zwilling', '1 Fünfling + 1 Drilling'];
  const phaseText = (p) => NAMEN[p - 1];

  function cards() {
    const list = [];
    for (let k = 0; k < 2; k++) for (let c = 0; c < 4; c++) for (let n = 1; n <= 12; n++) list.push({ n, c });
    for (let i = 0; i < 8; i++) list.push({ wild: true });
    for (let i = 0; i < 4; i++) list.push({ skip: true });
    return list;
  }

  /** Sucht in der Hand Karten für die Phase; liefert Gruppen mit Positionen oder null. */
  function find(hand, needs, used = new Set()) {
    if (!needs.length) return [];
    const [[type, size], ...rest] = needs;
    const free = hand.map((c, i) => i).filter((i) => !used.has(i) && !hand[i].skip);
    const wilds = free.filter((i) => hand[i].wild);
    const real = free.filter((i) => !hand[i].wild);
    const options = [];
    const offer = (picked, meta) => {
      const missing = size - picked.length;
      // Jede Gruppe braucht mindestens eine Zahlenkarte
      if (picked.length && missing <= wilds.length) options.push({ type, ...meta, idx: [...picked, ...wilds.slice(0, missing)] });
    };
    if (type === 'set') for (let n = 1; n <= 12; n++) offer(real.filter((i) => hand[i].n === n).slice(0, size), { n });
    if (type === 'color') for (let c = 0; c < 4; c++) offer(real.filter((i) => hand[i].c === c).slice(0, size), { c });
    if (type === 'run') {
      for (let lo = 1; lo + size - 1 <= 12; lo++) {
        const picked = [];
        for (let n = lo; n < lo + size; n++) {
          const i = real.find((k) => hand[k].n === n);
          if (i !== undefined) picked.push(i);
        }
        offer(picked, { lo, hi: lo + size - 1 });
      }
    }
    // Wenige Joker zuerst; bei Gleichstand hängt der Joker hinten statt vorn
    options.sort((a, b) => a.idx.filter((i) => hand[i].wild).length - b.idx.filter((i) => hand[i].wild).length || (b.lo ?? 0) - (a.lo ?? 0));
    for (const option of options) {
      const tail = find(hand, rest, new Set([...used, ...option.idx]));
      if (tail) return [option, ...tail];
    }
    return null;
  }

  // Folgen liegen in Zahlenreihenfolge; ein Joker trägt den Wert, für den er steht
  function arrange(group, list) {
    if (group.type !== 'run') return list;
    const wild = list.filter((c) => c.wild);
    return Array.from({ length: group.hi - group.lo + 1 }, (_, k) => list.find((c) => c.n === group.lo + k) ?? { ...wild.pop(), as: group.lo + k });
  }
  /** Selbst zusammengelegte Gruppen prüfen: bei Folgen gibt die Reihenfolge den Wert jedes Jokers vor. */
  function check(hand, needs, picks) {
    if (!Array.isArray(picks) || picks.length !== needs.length) return null;
    const used = new Set();
    const groups = [];
    for (let g = 0; g < needs.length; g++) {
      const [type, size] = needs[g];
      const idx = picks[g];
      if (!Array.isArray(idx) || idx.length !== size) return null;
      for (const i of idx) {
        if (!isInt(i, 0, hand.length - 1) || used.has(i) || hand[i].skip) return null;
        used.add(i);
      }
      const real = idx.filter((i) => !hand[i].wild);
      if (!real.length) return null;
      const first = hand[real[0]];
      if (type === 'set') {
        if (real.some((i) => hand[i].n !== first.n)) return null;
        groups.push({ type, n: first.n, idx: [...idx] });
      } else if (type === 'color') {
        if (real.some((i) => hand[i].c !== first.c)) return null;
        groups.push({ type, c: first.c, idx: [...idx] });
      } else {
        const lo = first.n - idx.indexOf(real[0]);
        const hi = lo + size - 1;
        if (lo < 1 || hi > 12 || real.some((i) => hand[i].n !== lo + idx.indexOf(i))) return null;
        groups.push({ type, lo, hi, idx: [...idx] });
      }
    }
    return groups;
  }
  /** Vorschlag zum Auslegen, Folgen schon in Zahlenreihenfolge. */
  function suggest(hand, needs) {
    const groups = find(hand, needs);
    return groups?.map((group) => {
      if (group.type !== 'run') return group.idx;
      const wild = group.idx.filter((i) => hand[i].wild);
      return Array.from({ length: group.hi - group.lo + 1 }, (_, k) => group.idx.find((i) => hand[i].n === group.lo + k) ?? wild.pop());
    }) ?? null;
  }
  /** Seiten, an denen ein Joker an eine Folge passt. */
  const ends = (group, card) => (group.type !== 'run' || !card.wild ? [] : [group.lo > 1 && 'lo', group.hi < 12 && 'hi'].filter(Boolean));

  function accepts(group, card) {
    if (card.skip) return false;
    if (group.type === 'set') return card.wild || card.n === group.n;
    if (group.type === 'color') return card.wild || card.c === group.c;
    if (card.wild) return group.hi < 12 || group.lo > 1;
    return card.n === group.lo - 1 || card.n === group.hi + 1;
  }
  const penalty = (c) => (c.wild ? 25 : c.skip ? 15 : c.n > 9 ? 10 : 5);

  const count = (s) => {
    for (const id of s.order) {
      const waits = s.skipped?.filter((x) => x === id).length ?? 0;
      s.tally[id] = `Phase ${Math.min(s.phaseOf[id], s.goal)} · ${s.score[id]} P · ${s.hands[id].length} Karten${waits ? ` · ⊘${waits > 1 ? `×${waits}` : ''}` : ''}`;
    }
  };

  function deal(s, rnd) {
    s.stack = shuffle(cards(), rnd);
    s.hands = Object.fromEntries(s.order.map((id) => [id, s.stack.splice(0, 10)]));
    const first = s.stack.pop();
    s.pile = [first];
    s.groups = [];
    s.laid = {};
    s.skipped = [];
    s.drawn = false;
    s.turns = 0;
    // Links vom Geber beginnt; eine offene Aussetzen-Karte trifft gleich diese Person
    s.turn = (s.dealer + 1) % s.order.length;
    if (first.skip) {
      s.turn = (s.turn + 1) % s.order.length;
    }
  }

  function finishRound(s, out, rnd) {
    for (const id of s.order) {
      s.score[id] += s.hands[id].reduce((n, c) => n + penalty(c), 0);
      if (s.laid[id]) s.phaseOf[id] += 1;
    }
    const done = s.order.filter((id) => s.phaseOf[id] > s.goal);
    s.msg = out ? `{${out}} hat die Runde beendet.` : 'Runde ohne Sieger beendet.';
    if (out) {
      const laid = s.groups.filter((g) => g.owner === out).flatMap((g) => g.cards);
      showcase(s, s.msg, [{ id: out, label: 'Gewinnerkarten', win: true, cards: laid.length ? laid : s.pile.slice(-1) }]);
    }
    if (done.length || s.round >= 40) {
      const pool = done.length ? done : best(s.order, (id) => s.phaseOf[id]);
      end(s, best(pool, (id) => -s.score[id]), s.msg);
      count(s);
      return;
    }
    s.round += 1;
    s.dealer = (s.dealer + 1) % s.order.length;
    deal(s, rnd);
    count(s);
  }

  function nextTurn(s, rnd) {
    s.drawn = false;
    s.turns += 1;
    if (s.turns > 250) { finishRound(s, null, rnd); return; }
    // Jeder Durchlauf verbraucht höchstens ein Aussetzen
    for (let k = s.skipped.length + 1; k > 0; k--) {
      s.turn = (s.turn + 1) % s.order.length;
      const at = s.skipped.indexOf(s.order[s.turn]);
      if (at < 0) return;
      s.skipped.splice(at, 1);
    }
  }

  const need = (s, id) => PHASES[s.phaseOf[id] - 1];

  /** Reihenfolge der Hand für die Phase: was schon passt nach vorn, gruppenweise; danach der Rest. */
  function byPhase(hand, needs) {
    const rank = (c) => (c.wild ? 13 : c.skip ? 14 : c.n);
    const all = [...hand.keys()].sort((a, b) => rank(hand[a]) - rank(hand[b]) || hand[a].c - hand[b].c);
    const plain = all.filter((i) => !hand[i].wild && !hand[i].skip);
    // Alle Möglichkeiten für eine Gruppe aus den noch freien Karten; null ist eine Lücke
    const options = ([type, size], free) => {
      if (type === 'run') {
        return Array.from({ length: 13 - size }, (_, lo) => Array.from({ length: size }, (_, k) => free.find((i) => hand[i].n === lo + 1 + k) ?? null));
      }
      const keys = type === 'color' ? [0, 1, 2, 3] : Array.from({ length: 12 }, (_, n) => n + 1);
      return keys.map((key) => {
        const found = free.filter((i) => (type === 'color' ? hand[i].c : hand[i].n) === key).slice(0, size);
        return [...found, ...Array(size - found.length).fill(null)];
      });
    };
    const filled = (slots) => slots.filter((i) => i !== null).length;
    let top = { full: -1, groups: [] };
    const walk = (list, g, free, groups, count) => {
      if (g === list.length) {
        // Bei gleich vielen Treffern lieber eine Gruppe möglichst voll
        const full = count * 1000 + groups.reduce((sum, slots) => sum + filled(slots) ** 2, 0);
        if (full > top.full) top = { full, groups };
        return;
      }
      for (const slots of options(list[g], free)) walk(list, g + 1, free.filter((i) => !slots.includes(i)), [...groups, slots], count + filled(slots));
    };
    // Beide Reihenfolgen: eine Folge darf eine Zahl bekommen, die sonst im Drilling steckt
    for (const list of [needs, [...needs].reverse()]) walk(list, 0, plain, [], 0);
    const wilds = all.filter((i) => hand[i].wild);
    const front = top.groups.flatMap((slots) => slots.map((i) => i ?? wilds.shift())).filter((i) => i !== undefined);
    return [...front, ...all.filter((i) => !front.includes(i))];
  }

  return {
    PHASES, find, check, suggest, byPhase, accepts, ends, phaseText, need,
    create(ids, rnd, settings = {}) {
      const s = { ...base(ids), goal: settings.goal ?? 10, stackSkips: settings.skips ?? 1, round: 1, dealer: ids.length - 1, phaseOf: Object.fromEntries(ids.map((id) => [id, 1])), score: Object.fromEntries(ids.map((id) => [id, 0])) };
      deal(s, rnd);
      count(s);
      return s;
    },
    action(state, id, move, rnd) {
      must(state, id);
      const s = copy(state);
      const hand = s.hands[id];
      if (move?.type === 'draw' && !s.drawn) {
        if (move.from === 'pile') {
          const top = s.pile[s.pile.length - 1];
          if (!top || top.skip) fail('Diese Karte kannst du nicht nehmen.');
          hand.push(s.pile.pop());
        } else {
          if (!s.stack.length) s.stack = shuffle(s.pile.splice(0, Math.max(0, s.pile.length - 1)), rnd);
          if (s.stack.length) hand.push(s.stack.pop());
        }
        s.drawn = true;
        s.msg = '';
      } else if (move?.type === 'lay' && s.drawn && !s.laid[id]) {
        // Mit eigener Anordnung zählt die, sonst (Bots) die gefundene
        const groups = move.groups ? check(hand, need(s, id), move.groups) : find(hand, need(s, id));
        if (!groups) fail(move.groups ? 'So ergibt das keine gültige Phase.' : 'Deine Phase ist noch nicht vollständig.');
        const used = new Set(groups.flatMap((g) => g.idx));
        for (const { idx, ...group } of groups) s.groups.push({ ...group, owner: id, cards: arrange(group, idx.map((i) => hand[i])) });
        s.hands[id] = hand.filter((_, i) => !used.has(i));
        s.laid[id] = true;
        s.msg = `{${id}} legt Phase ${s.phaseOf[id]} aus!`;
        if (!s.hands[id].length) finishRound(s, id, rnd);
      } else if (move?.type === 'add' && s.drawn && s.laid[id]) {
        const card = isInt(move.i, 0, hand.length - 1) ? hand[move.i] : null;
        const group = s.groups[move.group];
        if (!card || !group || !accepts(group, card)) fail('Das passt dort nicht.');
        hand.splice(move.i, 1);
        if (group.type !== 'run') group.cards.push(card);
        else if (card.wild ? (move.end === 'lo' && group.lo > 1) || group.hi >= 12 : card.n === group.lo - 1) {
          group.lo -= 1;
          group.cards.unshift(card.wild ? { ...card, as: group.lo } : card);
        } else {
          group.hi += 1;
          group.cards.push(card.wild ? { ...card, as: group.hi } : card);
        }
        if (!hand.length) finishRound(s, id, rnd);
      } else if (move?.type === 'discard' && s.drawn) {
        const card = isInt(move.i, 0, hand.length - 1) ? hand[move.i] : null;
        if (!card) fail('Welche Karte?');
        hand.splice(move.i, 1);
        s.pile.push(card);
        // Aussetzen darf jede andere Person treffen, ohne Wahl die nächste
        if (card.skip) {
          const free = (who) => who !== id && s.order.includes(who) && (s.stackSkips || !s.skipped.includes(who));
          const after = s.order.map((_, k) => s.order[(s.turn + 1 + k) % s.order.length]);
          if (move.target !== undefined && !free(move.target)) fail('Diese Person kannst du gerade nicht aussetzen lassen.');
          const target = move.target ?? after.find(free);
          if (target !== undefined) {
            s.skipped.push(target);
            const waits = s.skipped.filter((x) => x === target).length;
            s.msg = `{${target}} muss ${waits > 1 ? `${waits}× ` : ''}aussetzen.`;
          }
        }
        if (!hand.length) finishRound(s, id, rnd);
        else nextTurn(s, rnd);
      } else fail('Zieh zuerst, wirf zum Schluss eine Karte ab.');
      if (!s.over) count(s);
      return s;
    },
    auto(state) {
      const id = turnOf(state);
      const hand = state.hands[id];
      const value = (cards) => {
        const count = new Map();
        for (const c of cards) if (c.n) count.set(c.n, (count.get(c.n) ?? 0) + 1);
        return count;
      };
      if (!state.drawn) {
        const top = state.pile[state.pile.length - 1];
        const useful = top && !top.skip && (top.wild || (!state.laid[id] && (value(hand).get(top.n) ?? 0) >= 2) || (state.laid[id] && state.groups.some((g) => accepts(g, top))));
        return { type: 'draw', from: useful ? 'pile' : 'stack' };
      }
      if (!state.laid[id] && find(hand, need(state, id))) return { type: 'lay' };
      if (state.laid[id]) {
        for (let i = 0; i < hand.length; i++) {
          const group = state.groups.findIndex((g) => accepts(g, hand[i]));
          if (group >= 0) return { type: 'add', i, group };
        }
      }
      // Am wenigsten nützliche Karte abwerfen
      const needs = need(state, id);
      // Aussetzen geht an die Person, die am weitesten ist
      const lead = (who) => state.phaseOf[who] * 100 - state.hands[who].length;
      const target = state.order.filter((who) => who !== id && (state.stackSkips || !state.skipped.includes(who)))
        .sort((a, b) => lead(b) - lead(a))[0];
      const numbers = value(hand);
      const colors = [0, 1, 2, 3].map((c) => hand.filter((x) => x.c === c).length);
      const worth = (c) => {
        if (c.wild) return 1000;
        if (c.skip) return -100;
        if (state.laid[id]) return -c.n;
        let v = 0;
        if (needs.some(([t]) => t === 'set')) v += numbers.get(c.n) * 10;
        if (needs.some(([t]) => t === 'color')) v += colors[c.c] * 10;
        if (needs.some(([t]) => t === 'run')) {
          v += [-3, -2, -1, 1, 2, 3].filter((d) => numbers.has(c.n + d)).length * 3 - (numbers.get(c.n) > 1 ? 8 : 0);
        }
        return v;
      };
      let worst = 0;
      hand.forEach((c, i) => { if (worth(c) < worth(hand[worst])) worst = i; });
      return hand[worst].skip && target !== undefined ? { type: 'discard', i: worst, target } : { type: 'discard', i: worst };
    },
    view(state, id) {
      const { hands, stack, pile, ...open } = state;
      return { ...open, hand: hands[id] ?? [], top: pile[pile.length - 1] ?? null };
    },
    removePlayer(state, id) {
      const s = copy(state);
      if (!s.order.includes(id)) return s;
      s.stack.unshift(...s.hands[id]);
      delete s.hands[id];
      s.groups = s.groups.filter((g) => g.owner !== id);
      if (drop(s, id)) s.drawn = false;
      s.dealer %= s.order.length;
      if (!s.over && s.order.length < 2) end(s, [...s.order], 'Die anderen sind gegangen.');
      return s;
    },
  };
})();

/* ---------- Rommé ---------- */
export const romme = (() => {
  // Karte: { s: 0–3, r } oder Joker { s: null, r: 'Joker' }
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const joker = (c) => c.s === null;
  const points = (v) => (v === 14 || v === 1 ? (v === 14 ? 11 : 1) : Math.min(v, 10));
  const cardPoints = (c) => (joker(c) ? 20 : c.r === 'A' ? 11 : Math.min(RANKS.indexOf(c.r) + 1, 10));

  function cards() {
    const list = [];
    for (let k = 0; k < 2; k++) for (let s = 0; s < 4; s++) for (const r of RANKS) list.push({ s, r });
    for (let i = 0; i < 6; i++) list.push({ s: null, r: 'Joker' });
    return list;
  }

  /** Alle möglichen Sätze und Reihen aus der Hand (mindestens 2 echte Karten). */
  function candidates(hand) {
    const jokers = hand.map((c, i) => i).filter((i) => joker(hand[i]));
    const list = [];
    for (const r of RANKS) {
      const bySuit = [0, 1, 2, 3].map((s) => hand.findIndex((c) => c.s === s && c.r === r)).filter((i) => i >= 0);
      if (bySuit.length < 2) continue;
      const need = Math.max(0, 3 - bySuit.length);
      if (need > jokers.length) continue;
      const v = r === 'A' ? 14 : RANKS.indexOf(r) + 1;
      const idx = [...bySuit, ...jokers.slice(0, need)];
      list.push({ type: 'set', r, idx, points: points(v) * idx.length });
    }
    for (let s = 0; s < 4; s++) {
      for (let lo = 1; lo <= 12; lo++) {
        const idx = [];
        let used = 0;
        let real = 0;
        let total = 0;
        for (let v = lo; v <= 14; v++) {
          const r = RANKS[(v - 1) % 13];
          const i = hand.findIndex((c, k) => c.s === s && c.r === r && !idx.includes(k));
          if (i >= 0) { idx.push(i); real += 1; }
          else if (used < jokers.length && used < 1) idx.push(jokers[used++]);
          else break;
          total += points(v);
          if (idx.length >= 3 && real >= 2) list.push({ type: 'run', s, lo, hi: v, idx: [...idx], points: total });
        }
      }
    }
    return list;
  }

  /** Beste Kombination nicht überlappender Gruppen. */
  function find(hand, byPoints = false) {
    const better = (size, total, top) => (byPoints
      ? total > top.points || (total === top.points && size > top.size)
      : size > top.size || (size === top.size && total > top.points));
    const list = candidates(hand).sort((a, b) => (byPoints ? b.points - a.points : b.idx.length - a.idx.length || b.points - a.points)).slice(0, 80);
    let top = { groups: [], size: 0, points: 0 };
    let nodes = 0;
    const walk = (from, used, groups, size, total) => {
      if (better(size, total, top)) top = { groups: [...groups], size, points: total };
      for (let i = from; i < list.length && nodes < 4000; i++) {
        const g = list[i];
        if (g.idx.some((k) => used.has(k))) continue;
        nodes += 1;
        for (const k of g.idx) used.add(k);
        groups.push(g);
        walk(i + 1, used, groups, size + g.idx.length, total + g.points);
        groups.pop();
        for (const k of g.idx) used.delete(k);
      }
    };
    walk(0, new Set(), [], 0, 0);
    return top;
  }

  function accepts(g, c) {
    if (g.type === 'set') return g.cards.length < 4 && (joker(c) || (c.r === g.r && !g.cards.some((x) => x.s === c.s)));
    if (joker(c)) return g.hi < 14 || g.lo > 1;
    if (c.s !== g.s) return false;
    return (g.hi < 14 && c.r === RANKS[g.hi % 13]) || (g.lo > 1 && c.r === RANKS[g.lo - 2]);
  }

  const count = (s) => { for (const id of s.order) s.tally[id] = `${s.hands[id].length} Karten${s.opened[id] ? ' · ausgelegt' : ''}${s.rounds > 1 ? ` · ${s.minus[id]} Minus` : ''}`; };
  const canLay = (s, id) => {
    const found = find(s.hands[id], !s.opened[id]);
    return found.groups.length > 0 && (s.opened[id] || found.points >= s.first) ? found : null;
  };
  const left = (s, id) => s.hands[id].reduce((n, c) => n + cardPoints(c), 0);
  const byPoints = (s) => best(s.order, (id) => -(s.minus[id] + left(s, id)));

  function deal(s, rnd) {
    const stack = shuffle(cards(), rnd);
    const hands = Object.fromEntries(s.order.map((id) => [id, stack.splice(0, 13)]));
    Object.assign(s, { hands, stack, pile: [stack.pop()], groups: [], opened: {}, drawn: false, turns: 0 });
  }

  /** Runde abrechnen: Restkarten zählen als Minuspunkte. */
  function score(s, winner, msg, rnd) {
    for (const id of s.order) s.minus[id] += left(s, id);
    if (s.round >= s.rounds) {
      const winners = s.rounds === 1 && winner ? [winner] : best(s.order, (id) => -s.minus[id]);
      end(s, winners, msg);
      return;
    }
    s.round += 1;
    s.turn = (s.round - 1) % s.order.length;
    deal(s, rnd);
    s.msg = `${msg} Runde ${s.round} beginnt.`;
    count(s);
  }

  return {
    find, accepts, canLay,
    ends: (g, c) => (g.type !== 'run' || !joker(c) ? [] : [g.lo > 1 && 'lo', g.hi < 14 && 'hi'].filter(Boolean)),
    create(ids, rnd, settings = {}) {
      const s = { ...base(ids), first: settings.first ?? 30, round: 1, rounds: settings.rounds ?? 1, minus: Object.fromEntries(ids.map((id) => [id, 0])) };
      deal(s, rnd);
      count(s);
      return s;
    },
    action(state, id, move, rnd) {
      must(state, id);
      const s = copy(state);
      const hand = s.hands[id];
      if (move?.type === 'draw' && !s.drawn) {
        if (move.from === 'pile' && s.pile.length) hand.push(s.pile.pop());
        else {
          if (!s.stack.length) s.stack = shuffle(s.pile.splice(0, Math.max(0, s.pile.length - 1)), rnd);
          if (s.stack.length) hand.push(s.stack.pop());
        }
        s.drawn = true;
        s.msg = '';
      } else if (move?.type === 'lay' && s.drawn) {
        const found = canLay(s, id);
        if (!found) fail(s.opened[id] ? 'Keine fertige Gruppe auf der Hand.' : `Die erste Auslage braucht ${s.first} Punkte.`);
        const used = new Set(found.groups.flatMap((g) => g.idx));
        for (const { idx, ...group } of found.groups) s.groups.push({ ...group, owner: id, cards: idx.map((i, k) => (group.type === 'run' && joker(hand[i]) ? { ...hand[i], as: RANKS[(group.lo + k - 1) % 13] } : hand[i])) });
        s.hands[id] = hand.filter((_, i) => !used.has(i));
        s.opened[id] = true;
        s.msg = `{${id}} legt aus.`;
      } else if (move?.type === 'add' && s.drawn && s.opened[id]) {
        const card = isInt(move.i, 0, hand.length - 1) ? hand[move.i] : null;
        const group = s.groups[move.group];
        if (!card || !group || !accepts(group, card)) fail('Das passt dort nicht.');
        hand.splice(move.i, 1);
        if (group.type !== 'run') group.cards.push(card);
        else if (joker(card) ? (move.end === 'lo' && group.lo > 1) || group.hi >= 14 : !(group.hi < 14 && card.r === RANKS[group.hi % 13])) {
          group.lo -= 1;
          group.cards.unshift(joker(card) ? { ...card, as: RANKS[(group.lo - 1) % 13] } : card);
        } else {
          group.hi += 1;
          group.cards.push(joker(card) ? { ...card, as: RANKS[(group.hi - 1) % 13] } : card);
        }
      } else if (move?.type === 'discard' && s.drawn) {
        const card = isInt(move.i, 0, hand.length - 1) ? hand[move.i] : null;
        if (!card) fail('Welche Karte?');
        hand.splice(move.i, 1);
        s.pile.push(card);
        s.drawn = false;
        s.turns += 1;
        if (s.hands[id].length) s.turn = (s.turn + 1) % s.order.length;
      } else fail('Zieh zuerst, wirf zum Schluss eine Karte ab.');
      count(s);
      if (!s.hands[id].length) {
        const laid = s.groups.filter((g) => g.owner === id).flatMap((g) => g.cards);
        showcase(s, `{${id}} hat keine Karten mehr!`, [{ id, label: 'Gewinnerkarten', win: true, cards: [...laid, ...s.pile.slice(-1)] }]);
        score(s, id, `{${id}} hat keine Karten mehr!`, rnd);
      }
      else if (s.turns > 300) score(s, byPoints(s)[0], 'Sehr lange Runde – Restkarten zählen.', rnd);
      return s;
    },
    auto(state, _id, rnd = Math.random) {
      const id = turnOf(state);
      const hand = state.hands[id];
      if (!state.drawn) {
        const top = state.pile[state.pile.length - 1];
        const better = top && find([...hand, top]).size > find(hand).size;
        return { type: 'draw', from: better ? 'pile' : 'stack' };
      }
      if (canLay(state, id)) return { type: 'lay' };
      if (state.opened[id]) {
        for (let i = 0; i < hand.length; i++) {
          const group = state.groups.findIndex((g) => accepts(g, hand[i]));
          if (group >= 0) return { type: 'add', i, group };
        }
      }
      const worth = (c, i) => {
        if (joker(c)) return 1000;
        const v = RANKS.indexOf(c.r);
        let n = rnd() * 2;
        hand.forEach((x, k) => {
          if (k === i || joker(x)) return;
          if (x.r === c.r && x.s !== c.s) n += 10;
          if (x.s === c.s && Math.abs(RANKS.indexOf(x.r) - v) <= 2 && x.r !== c.r) n += 8;
        });
        return n;
      };
      const rated = hand.map(worth);
      return { type: 'discard', i: rated.indexOf(Math.min(...rated)) };
    },
    view(state, id) {
      const { hands, stack, pile, ...open } = state;
      return { ...open, hand: hands[id] ?? [], top: pile[pile.length - 1] ?? null };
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

/* ---------- Texas Hold'em ---------- */
export const poker = (() => {
  const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const NAMES = ['Höchste Karte', 'Paar', 'Zwei Paare', 'Drilling', 'Straße', 'Flush', 'Full House', 'Vierling', 'Straight Flush'];
  const value = (c) => RANKS.indexOf(c.r) + 2;

  function five(cards) {
    const v = cards.map(value).sort((a, b) => b - a);
    const flush = cards.every((c) => c.s === cards[0].s);
    const wheel = v.join() === '14,5,4,3,2';
    const straight = wheel || v.every((x, i) => i === 0 || v[i - 1] - x === 1);
    const groups = [...new Set(v)].map((x) => [v.filter((y) => y === x).length, x]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
    const kind = straight && flush ? 8 : groups[0][0] === 4 ? 7 : groups[0][0] === 3 && groups[1][0] === 2 ? 6 : flush ? 5 : straight ? 4
      : groups[0][0] === 3 ? 3 : groups[0][0] === 2 && groups[1][0] === 2 ? 2 : groups[0][0] === 2 ? 1 : 0;
    const order = straight ? [wheel ? 5 : v[0]] : groups.map((g) => g[1]);
    let power = kind;
    for (let i = 0; i < 5; i++) power = power * 15 + (order[i] ?? 0);
    return { power, name: NAMES[kind] };
  }

  /** Beste 5-Karten-Hand aus 5 bis 7 Karten. */
  function evaluate(cards) {
    if (cards.length === 5) return five(cards);
    let top = null;
    for (let i = 0; i < cards.length; i++) {
      const found = evaluate(cards.filter((_, k) => k !== i));
      if (!top || found.power > top.power) top = found;
    }
    return top;
  }

  const inHand = (s) => s.order.filter((id) => !s.folded[id]);
  const canAct = (s, id) => !s.folded[id] && s.chips[id] > 0;
  const toCall = (s, id) => Math.max(0, s.current - s.bets[id]);
  const count = (s) => {
    for (const id of s.order) {
      s.tally[id] = `${s.chips[id]} Chips${s.folded[id] ? (s.hands[id] ? ' · raus' : ' · pleite') : s.bets[id] ? ` · setzt ${s.bets[id]}` : ''}`;
    }
  };
  const put = (s, id, amount) => {
    const paid = Math.min(amount, s.chips[id]);
    s.chips[id] -= paid;
    s.bets[id] += paid;
    s.total[id] += paid;
    return paid;
  };
  const seatAfter = (s, from, ok) => {
    for (let k = 1; k <= s.order.length; k++) {
      const i = (from + k) % s.order.length;
      if (ok(s.order[i])) return i;
    }
    return -1;
  };

  function deal(s, rnd) {
    const players = s.order.filter((id) => s.chips[id] > 0);
    s.blind = 20 * 2 ** Math.floor((s.round - 1) / 8);
    const stack = shuffle(RANKS.flatMap((r) => [0, 1, 2, 3].map((c) => ({ s: c, r }))), rnd);
    s.hands = Object.fromEntries(players.map((id) => [id, stack.splice(0, 2)]));
    s.stack = stack;
    s.board = [];
    for (const id of s.order) {
      s.folded[id] = !s.hands[id];
      s.bets[id] = 0;
      s.total[id] = 0;
    }
    s.acted = {};
    const has = (id) => !!s.hands[id];
    s.dealer = seatAfter(s, s.dealer, has);
    // Zu zweit ist der Geber der kleine Blind
    const small = players.length === 2 ? s.dealer : seatAfter(s, s.dealer, has);
    const big = seatAfter(s, small, has);
    put(s, s.order[small], s.blind / 2);
    put(s, s.order[big], s.blind);
    s.current = s.blind;
    s.raise = s.blind;
    s.turn = seatAfter(s, big, (id) => canAct(s, id));
    if (s.turn < 0) s.turn = big;
    advanceStreet(s, rnd, false);
  }

  function showdown(s, rnd) {
    const live = inHand(s);
    const ranked = new Map(live.map((id) => [id, live.length > 1 ? evaluate([...s.hands[id], ...s.board]) : { power: 1, name: '' }]));
    // Nebentöpfe: in Stufen nach dem Einsatz auszahlen
    const paid = { ...s.total };
    const won = {};
    while (Object.values(paid).some((v) => v > 0)) {
      const eligible = live.filter((id) => paid[id] > 0);
      const level = Math.min(...(eligible.length ? eligible : s.order.filter((id) => paid[id] > 0)).map((id) => paid[id]));
      let pot = 0;
      for (const id of Object.keys(paid)) {
        const part = Math.min(level, paid[id]);
        paid[id] -= part;
        pot += part;
      }
      const winners = best(eligible.length ? eligible : live, (id) => ranked.get(id).power);
      winners.forEach((id, i) => {
        const share = Math.floor(pot / winners.length) + (i < pot % winners.length ? 1 : 0);
        s.chips[id] += share;
        won[id] = (won[id] ?? 0) + share;
      });
    }
    const top = best(live, (id) => ranked.get(id).power);
    s.msg = `${top.map((id) => `{${id}}`).join(' & ')} gewinnt ${top.reduce((n, id) => n + (won[id] ?? 0), 0)} Chips${live.length > 1 ? ` mit ${ranked.get(top[0]).name}` : ''}.`;
    s.last = live.length > 1 ? { board: s.board, hands: live.map((id) => ({ id, cards: s.hands[id], name: ranked.get(id).name })) } : null;
    showcase(s, s.msg, [
      ...[...live].sort((a, b) => ranked.get(b).power > ranked.get(a).power ? 1 : -1)
        .map((id) => ({ id, label: ranked.get(id).name, win: top.includes(id), cards: s.hands[id] })),
      { label: 'Tisch', cards: s.board },
    ]);
    s.round += 1;
    const rich = s.order.filter((id) => s.chips[id] > 0);
    if (rich.length < 2 || s.round > s.limit) {
      end(s, best(s.order, (id) => s.chips[id]), s.msg);
      for (const id of s.order) { s.bets[id] = 0; s.folded[id] = false; }
      count(s);
      return;
    }
    const msg = s.msg;
    deal(s, rnd);
    if (s.round <= s.limit && !s.over) s.msg = s.msg && s.msg !== msg ? s.msg : msg;
  }

  /** Nach einem Zug: nächste Person, nächste Karte oder Auswertung. */
  function advanceStreet(s, rnd, moved) {
    if (inHand(s).length < 2) { showdown(s, rnd); return; }
    const pending = (id) => canAct(s, id) && (!s.acted[id] || toCall(s, id) > 0);
    const able = inHand(s).filter((id) => canAct(s, id));
    const open = able.filter(pending);
    const done = !open.length || (able.length === 1 && toCall(s, able[0]) === 0);
    if (!done) {
      if (moved || !pending(s.order[s.turn])) s.turn = seatAfter(s, moved ? s.turn : s.turn - 1 + s.order.length, pending);
      count(s);
      return;
    }
    if (s.board.length === 5) { showdown(s, rnd); return; }
    s.board.push(...s.stack.splice(0, s.board.length ? 1 : 3));
    for (const id of s.order) s.bets[id] = 0;
    s.current = 0;
    s.raise = s.blind;
    s.acted = {};
    const first = seatAfter(s, s.dealer, (id) => canAct(s, id));
    if (first >= 0) s.turn = first;
    advanceStreet(s, rnd, false);
  }

  return {
    evaluate, toCall,
    create(ids, rnd, settings = {}) {
      const zero = () => Object.fromEntries(ids.map((id) => [id, 0]));
      const s = {
        ...base(ids), chips: Object.fromEntries(ids.map((id) => [id, settings.chips ?? 1000])),
        bets: zero(), total: zero(), folded: {}, round: 1, limit: settings.hands ?? 20, dealer: -1 + ids.length, last: null,
      };
      deal(s, rnd);
      count(s);
      return s;
    },
    action(state, id, move, rnd) {
      must(state, id);
      const s = copy(state);
      const call = toCall(s, id);
      s.msg = '';
      if (move?.type === 'fold') { s.folded[id] = true; s.msg = `{${id}} steigt aus.`; }
      else if (move?.type === 'call') {
        put(s, id, call);
        s.msg = call ? `{${id}} geht mit.` : `{${id}} schiebt.`;
      } else if (move?.type === 'raise') {
        if (s.acted[id]) fail('Du kannst nur noch mitgehen oder aussteigen.');
        const all = s.bets[id] + s.chips[id];
        const to = Math.min(all, Math.floor(move.to));
        if (!Number.isFinite(to) || to <= s.current || (to < s.current + s.raise && to < all)) fail('Zu wenig erhöht.');
        const by = to - s.current;
        put(s, id, to - s.bets[id]);
        s.current = to;
        if (by >= s.raise) {
          s.raise = by;
          s.acted = {};
        }
        s.msg = `{${id}} ${s.chips[id] ? `erhöht auf ${to}` : 'geht All-in'}.`;
      } else fail('Unbekannter Zug.');
      s.acted[id] = true;
      advanceStreet(s, rnd, true);
      return s;
    },
    auto(state, _id, rnd = Math.random) {
      const id = turnOf(state);
      const hand = state.hands[id];
      const call = toCall(state, id);
      let strength;
      if (!state.board.length) {
        const [a, b] = hand.map(value);
        strength = (a === b ? 0.5 + a / 30 : (a + b) / 40) + (hand[0].s === hand[1].s ? 0.08 : 0);
      } else {
        const kind = Math.floor(evaluate([...hand, ...state.board]).power / 15 ** 5);
        strength = [0.15, 0.45, 0.65, 0.75, 0.85, 0.9, 0.95, 1, 1][kind];
      }
      const all = state.bets[id] + state.chips[id];
      if (strength > 0.72 && !state.acted[id] && rnd() < 0.5 && all > state.current) return { type: 'raise', to: Math.min(all, state.current + state.raise * 2) };
      if (!call) return { type: 'call' };
      return { type: strength + rnd() * 0.35 > 0.4 + call / (state.chips[id] + 1) * 0.4 ? 'call' : 'fold' };
    },
    view(state, id) {
      const { hands, stack, ...open } = state;
      return { ...open, hand: hands[id] ?? [], pot: Object.values(state.total).reduce((a, b) => a + b, 0) };
    },
    removePlayer(state, id) {
      const s = copy(state);
      if (!s.order.includes(id)) return s;
      const was = s.order[s.turn] === id;
      // Der Einsatz bleibt im Topf und geht an die Verbliebenen
      const dead = s.total[id];
      drop(s, id);
      for (const map of [s.hands, s.chips, s.bets, s.total, s.folded, s.acted]) delete map[id];
      s.dealer %= s.order.length;
      if (s.over) return s;
      if (s.order.length < 2) { end(s, [...s.order], 'Die anderen sind gegangen.'); return s; }
      const heir = inHand(s)[0] ?? s.order[0];
      s.chips[heir] += dead;
      if (was) s.turn = (s.turn - 1 + s.order.length) % s.order.length;
      advanceStreet(s, Math.random, was);
      return s;
    },
  };
})();
