// Ansichten: Phase 10, Rommé, Poker.
import { el, playingCard, standard } from './kit.js';
import { motion } from '../../ui/motion.js';
import { calm } from '../../ui/settings.js';
import { chipStack } from '../../ui/figures.js';
import { fly, transfers } from '../../ui/flight.js';
import { phase10 as p10, romme as rm, poker as pk } from '../logic/karten.js';

const PFARBEN = ['#d0213b', '#1f6fd1', '#178a4a', '#c78100'];

const row = (cls, ...nodes) => {
  const node = el('div', cls);
  node.append(...nodes);
  return node;
};
const act = (node, onClick) => {
  node.type = 'button';
  node.onclick = onClick;
  return node;
};

function p10Card(card, { onClick, selected } = {}) {
  const node = el(onClick ? 'button' : 'div', `pcard p10 ${selected ? 'selected' : ''}`);
  if (onClick) act(node, onClick);
  if (!card) {
    node.classList.add('back');
    node.append(el('b', '', '10'), el('span', '', 'Phase'));
    node.setAttribute('aria-label', 'Stapel');
    return node;
  }
  const sign = card.wild ? '★' : card.skip ? '⊘' : String(card.n);
  const label = card.wild ? 'Joker' : card.skip ? 'Aussetzen' : '';
  node.classList.add(card.wild ? 'wild' : card.skip ? 'skip' : `c${card.c}`);
  node.dataset.k = card.wild ? 'wild' : card.skip ? 'skip' : String(card.c);
  node.append(el('i', 'corner', sign), el('b', '', sign), el('span', '', label), el('i', 'corner end', sign));
  node.setAttribute('aria-label', label || `${['Rot', 'Blau', 'Grün', 'Gelb'][card.c]} ${sign}`);
  return node;
}

/** Phasenkarte wie in der Schachtel: eigene Phase hervorgehoben, dazu wo die anderen stehen. */
function phaseCard({ state, me, players }) {
  const card = el('div', 'phasecard');
  card.append(el('b', 'title', 'Die 10 Phasen sind:'));
  const list = el('ol');
  const own = state.phaseOf[me];
  for (let p = 1; p <= state.goal; p++) {
    const item = el('li', p === own ? 'now' : own > p ? 'done' : '');
    if (p === own) item.setAttribute('aria-current', 'step');
    const who = players.filter((pl) => state.phaseOf[pl.id] === p && pl.id !== me).map((pl) => pl.avatar).join('');
    item.append(el('i', '', own > p ? '✓' : '①②③④⑤⑥⑦⑧⑨⑩'[p - 1]), el('span', '', p10.phaseText(p)), el('em', '', who));
    list.append(item);
  }
  card.append(list);
  if (state.laid[me]) card.append(el('small', '', '✓ Diese Runde ausgelegt'));
  return card;
}

/**
 * Eigene Reihenfolge der Handkarten, nur auf diesem Gerät. Züge nennen weiter die Stelle im
 * Spielstand; gemerkt wird, welche Karte wo liegen soll. Neue Karten kommen rechts dazu.
 */
function handOrder() {
  let wanted = [];
  const key = (card) => JSON.stringify(card);
  return {
    sort(hand) {
      const free = new Set(hand.keys());
      const order = [];
      for (const k of wanted) {
        const i = [...free].find((n) => key(hand[n]) === k);
        if (i !== undefined) { order.push(i); free.delete(i); }
      }
      order.push(...free);
      wanted = order.map((i) => key(hand[i]));
      return order;
    },
    move(from, to) { wanted.splice(to, 0, ...wanted.splice(from, 1)); },
    /** Einmal nach rank (Liste je Karte) ordnen; danach kann man weiter selbst ziehen. */
    by(hand, rank) {
      const sorted = [...hand].sort((a, b) => {
        const [x, y] = [rank(a), rank(b)];
        return x[0] - y[0] || x[1] - y[1];
      });
      wanted = sorted.map(key);
    },
    set(hand, indices) { wanted = indices.map((i) => key(hand[i])); },
  };
}

/**
 * Karte mit Finger oder Maus ziehen: auf die Ablage, an eine Gruppe oder innerhalb der Hand.
 * Kurzes Antippen bleibt ein Klick. targets() -> [{ node, drop() }]
 */
function draggable(node, hand, { start: begin, end, sort, targets }) {
  let dragged = false;
  const near = (box, x, y, pad) => x >= box.left - pad && x <= box.right + pad && y >= box.top - pad && y <= box.bottom + pad;
  // Plätze der Hand beim Anheben; sie bleiben fest, auch während die Karten ausweichen
  let spots = [];
  const measure = () => { spots = [...hand.children].map((child) => child.getBoundingClientRect()); };
  const slot = (x, y) => {
    const far = spots.map((box) => Math.hypot(x - (box.left + box.width / 2), y - (box.top + box.height / 2)));
    return far.indexOf(Math.min(...far));
  };
  // Die anderen Karten rücken zur Seite und lassen dort eine Lücke, wo losgelassen würde
  const gap = (to) => {
    const from = [...hand.children].indexOf(node);
    [...hand.children].forEach((child, k) => {
      if (child === node) return;
      let at = k;
      if (to !== null && k > from && k <= to) at = k - 1;
      else if (to !== null && k < from && k >= to) at = k + 1;
      child.style.translate = at === k ? '' : `${spots[at].left - spots[k].left}px ${spots[at].top - spots[k].top}px`;
    });
  };
  node.addEventListener('pointerdown', (first) => {
    if (first.button > 0) return;
    dragged = false;
    let marked = null;
    const mark = (next) => {
      marked?.classList.remove('droptarget');
      marked = next;
      marked?.classList.add('droptarget');
    };
    const aim = (event) => targets().find((t) => near(t.node.getBoundingClientRect(), event.clientX, event.clientY, 18));
    const move = (event) => {
      if (event.pointerId !== first.pointerId) return;
      const dx = event.clientX - first.clientX;
      const dy = event.clientY - first.clientY;
      if (!dragged) {
        if (Math.hypot(dx, dy) < 8) return;
        dragged = true;
        measure();
        node.classList.add('dragging');
        hand.classList.add('dragsort');
        begin();
      }
      node.style.translate = `${dx}px ${dy}px`;
      const target = aim(event);
      const inHand = near(hand.getBoundingClientRect(), event.clientX, event.clientY, 50);
      gap(!target && inHand ? slot(event.clientX, event.clientY) : null);
      mark(target?.node ?? null);
    };
    const stop = (event) => {
      if (event.pointerId !== first.pointerId) return;
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', stop);
      removeEventListener('pointercancel', stop);
      mark(null);
      if (!dragged) return;
      const done = event.type === 'pointerup';
      const target = done ? aim(event) : null;
      const place = done && !target && near(hand.getBoundingClientRect(), event.clientX, event.clientY, 50)
        ? slot(event.clientX, event.clientY) : null;
      end(() => {
        if (target) target.drop();
        else if (place !== null) sort(place);
        hand.classList.remove('dragsort');
        node.classList.remove('dragging');
        for (const child of hand.children) child.style.translate = '';
      });
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', stop);
    addEventListener('pointercancel', stop);
  });
  // Nach dem Ziehen darf der Klick die Karte nicht auswählen
  const tap = node.onclick;
  if (tap) node.onclick = () => { if (!dragged) tap(); dragged = false; };
}

/** Ablage-Spiele: ziehen, auslegen, Karte antippen und dann abwerfen oder anlegen. */
function meldView({ face, extra, accepts, ends, canLay, aside, staging, sorts }) {
  return standard((parts) => {
    let chosen = null;
    // Aussetzen-Karte, für die noch jemand ausgesucht wird
    let aim = null;
    let ctx = null;
    const order = handOrder();
    // Solange eine Karte in der Luft ist, wird nicht neu gezeichnet
    let dragging = false;
    let paint = null;
    let targets = [];
    // Bewegung auch beim Auswählen und Sortieren, also ohne neuen Spielstand
    const moving = motion(parts.stage);
    const redraw = () => { moving.capture(); draw(); moving.play(); };
    let known = null;
    // Vor dem Auslegen: Karten zur Probe zusammengelegt, noch nicht gespielt
    let staged = null;
    let pick = null;
    let before = null;
    let fromPile = false;
    const tapStaged = (spot) => {
      if (!pick) pick = spot;
      else {
        // Zwei angetippte Karten tauschen den Platz (auch mit der Hand)
        const read = (p) => (p.hand !== undefined ? p.hand : staged[p.g][p.k]);
        const [a, b] = [read(pick), read(spot)];
        if (pick.hand === undefined) staged[pick.g][pick.k] = b;
        if (spot.hand === undefined) staged[spot.g][spot.k] = a;
        pick = null;
      }
      redraw();
    };
    const release = (act) => { dragging = false; act(); paint.flush?.(); };
    const stagingBoard = (board) => {
      const { state, me, send } = ctx;
      const needs = staging.need(state, me);
      const valid = staging.check(state.hand, needs, staged);
      const box = el('div', 'staging');
      box.append(el('p', 'goal', 'Ordne deine Phase: ziehen verschiebt, zwei Karten antippen tauscht sie.'));
      staged.forEach((idx, g) => {
        const [type] = needs[g];
        const info = valid?.[g] ?? staging.check(state.hand, [needs[g]], [idx])?.[0];
        const title = `${staging.title(needs[g])}${!info ? ' – passt so nicht' : type === 'run' ? ` · ${info.lo} bis ${info.hi}` : ''}`;
        const line = row('stagedline');
        idx.forEach((i, k) => {
          const node = face(state.hand[i], { selected: pick?.g === g && pick.k === k, onClick: () => tapStaged({ g, k }) });
          if (type === 'run' && info && state.hand[i].wild) node.append(el('span', 'as', `= ${info.lo + k}`));
          draggable(node, line, {
            start: () => { dragging = true; },
            end: release,
            sort: (to) => { idx.splice(to, 0, ...idx.splice(k, 1)); pick = null; redraw(); },
            targets: () => [],
          });
          line.append(node);
        });
        box.append(row(`staged ${info ? '' : 'bad'}`, el('span', 'who', title), line));
      });
      const ok = act(el('button', 'btn primary big', '✓ So auslegen'), () => send({ type: 'lay', groups: staged }));
      ok.disabled = !valid;
      box.append(row('cards', ok, act(el('button', 'btn', 'Abbrechen'), () => { staged = null; pick = null; redraw(); })));
      board.append(box);
    };
    // Gut sichtbar: eine große Karte fliegt, wenn jemand anderes zieht oder abwirft
    const fly = () => {
      const { state, me, name } = ctx;
      const last = before;
      before = { turn: state.order[state.turn], drawn: state.drawn, round: state.round, top: JSON.stringify(state.top ?? null) };
      if (!last || calm() || state.over || last.round !== state.round) return;
      const drew = !last.drawn && state.drawn && last.turn === before.turn;
      const threw = last.drawn && !state.drawn && last.turn !== before.turn;
      if (drew) fromPile = last.top !== before.top;
      const who = drew ? before.turn : threw ? last.turn : null;
      if (!who || who === me) return;
      const [stack, pile] = parts.stage.querySelector('.piles')?.children ?? [];
      const spot = drew && !fromPile ? stack : pile;
      if (!spot) return;
      const box = spot.getBoundingClientRect();
      const card = face(threw || fromPile ? (threw ? state.top : JSON.parse(last.top)) : null);
      const ghost = el('div', 'flycard');
      ghost.append(card, el('b', '', `${name(who)} ${drew ? (fromPile ? 'nimmt von der Ablage' : 'zieht eine Karte') : 'wirft ab'}`));
      Object.assign(ghost.style, { left: `${box.left + box.width / 2}px`, top: `${box.top + box.height / 2}px` });
      document.body.append(ghost);
      const away = `translate(-50%, -50%) translate(0, ${-Math.min(box.top, 220)}px)`;
      const here = 'translate(-50%, -50%)';
      const frames = [
        { transform: `${drew ? here : away} scale(1)`, opacity: drew ? 1 : 0 },
        { transform: `translate(-50%, -50%) translate(0, ${drew ? -40 : -60}px) scale(1.9)`, opacity: 1, offset: 0.35 },
        { transform: `translate(-50%, -50%) translate(0, ${drew ? -40 : -60}px) scale(1.9)`, opacity: 1, offset: 0.65 },
        { transform: `${drew ? away : here} scale(1)`, opacity: drew ? 0 : 1 },
      ];
      if (threw) spot.style.visibility = 'hidden';
      const done = () => { ghost.remove(); spot.style.visibility = ''; };
      ghost.animate(frames, { duration: 1300, easing: 'ease-in-out' }).finished.then(done, done);
    };
    const draw = () => {
      const { state, mine, name, send } = ctx;
      const { stage, keep } = parts;
      stage.replaceChildren();
      keep.replaceChildren();
      targets = [];
      // Mit Seitenkarte liegt alles Spielbare rechts daneben
      let board = stage;
      if (aside) {
        board = el('div', 'playarea');
        stage.append(row('withaside', aside(ctx), board));
      }
      const needsStage = staging && mine && state.drawn && !state.laid[ctx.me];
      if (!needsStage) staged = null;
      const others = state.order.filter((id) => id !== ctx.me);
      const discard = (i) => {
        if (state.hand[i].skip && state.skipped && others.length > 1) { chosen = i; aim = i; redraw(); } else send({ type: 'discard', i });
      };
      const stack = face(null, mine && !state.drawn ? { onClick: () => send({ type: 'draw', from: 'stack' }) } : {});
      stack.classList.add('stack');
      board.append(row(`cards piles ${mine && !state.drawn ? 'ready' : ''}`, stack,
        state.top ? face(state.top, mine && !state.drawn ? { onClick: () => send({ type: 'draw', from: 'pile' }) } : {}) : el('div', 'pcard empty')));
      let melds = null;
      state.groups.forEach((group, i) => {
        const fits = mine && state.drawn && chosen !== null && state.hand[chosen] && canLay(ctx) && accepts(group, state.hand[chosen]);
        const line = row(`group ${fits ? 'fits' : ''}`, el('span', 'who', name(group.owner)), ...group.cards.map((c) => {
          const node = face(c);
          if (c.as) node.append(el('span', 'as', `= ${c.as}`));
          return node;
        }));
        // Passt ein Joker vorne und hinten, wählt man die Seite
        if (fits && ends(group, state.hand[chosen]).length > 1) {
          line.children[0].after(act(el('button', 'btn', '◀ vorne'), () => send({ type: 'add', i: chosen, group: i, end: 'lo' })));
          line.append(act(el('button', 'btn', 'hinten ▶'), () => send({ type: 'add', i: chosen, group: i, end: 'hi' })));
        } else if (fits) line.onclick = () => send({ type: 'add', i: chosen, group: i });
        // Ziel zum Hinziehen: passt die Karte, wird sie angelegt
        targets.push({ node: line, add: (card) => (canLay(ctx) && accepts(group, card) ? { type: 'add', group: i } : null) });
        if (!melds) board.append((melds = row('melds')));
        melds.append(line);
      });
      if (staged) stagingBoard(board);
      const hand = row('hand sortable');
      const full = order.sort(state.hand);
      const used = new Set(staged?.flat() ?? []);
      const shown = full.filter((i) => !used.has(i));
      shown.forEach((i, place) => {
        const node = face(state.hand[i], {
          selected: staged ? pick?.hand === i : chosen === i,
          onClick: staged ? () => tapStaged({ hand: i }) : mine && state.drawn ? () => { chosen = chosen === i ? null : i; redraw(); } : undefined,
        });
        // Eine gerade gezogene Karte fliegt vom Stapel in die Hand
        if (known && state.hand.length === known.length + 1 && i === state.hand.length - 1) node.dataset.from = '.stack';
        draggable(node, hand, {
          start: () => { dragging = true; },
          end: (act) => {
            dragging = false;
            act();
            // Was währenddessen passiert ist, jetzt nachholen
            paint.flush?.();
          },
          sort: (to) => {
            order.move(full.indexOf(i), full.indexOf(shown[to]));
            // Die Auswahl gilt der Karte, nicht dem Platz, und bleibt deshalb stehen
            redraw();
          },
          targets: () => (mine && state.drawn && !staged ? targets.flatMap((t) => {
            const action = t.add(state.hand[i]);
            if (!action) return [];
            const two = action.type === 'add' && ends(state.groups[action.group], state.hand[i]).length > 1;
            return [{ node: t.node, drop: two ? () => { chosen = i; redraw(); } : action.type === 'discard' ? () => discard(i) : () => send({ ...action, i }) }];
          }) : []),
        });
        hand.append(node);
      });
      stage.append(hand);
      if (sorts && state.hand.length > 1) {
        const buttons = sorts.map(([label, rank]) => act(el('button', 'btn', label), () => { order.by(state.hand, rank); redraw(); }));
        // Vor dem Auslegen: passende Karten der eigenen Phase nach vorn
        if (staging && !state.laid[ctx.me] && !staged) {
          buttons.unshift(act(el('button', 'btn', '🎯 Nach meiner Phase'), () => { order.set(state.hand, staging.byPhase(state.hand, staging.need(state, ctx.me))); redraw(); }));
        }
        stage.append(row('cards sorts', ...buttons));
      }
      // Die Ablage ist immer Ziel zum Abwerfen
      const pile = stage.querySelector('.piles').children[1];
      targets.push({ node: pile, add: () => ({ type: 'discard' }) });
      if (state.hand.length > 1) keep.append(el('p', 'caption', mine && state.drawn ? 'Karte auf die Ablage oder an eine Gruppe ziehen' : '↔ Karten ziehen zum Sortieren'));
      const hint = !mine ? '' : !state.drawn ? 'Zieh vom Stapel oder von der Ablage.' : chosen === null ? 'Karte antippen: abwerfen oder anlegen.' : 'Gruppe antippen zum Anlegen oder abwerfen.';
      if (staged) return;
      if (mine && state.drawn && aim !== null && chosen === aim) {
        keep.append(el('p', 'goal', 'Wen soll das Aussetzen treffen?'), row('cards', ...others.map((id) => {
          const button = act(el('button', 'btn primary'), () => send({ type: 'discard', i: aim, target: id }));
          const waits = state.skipped.filter((x) => x === id).length;
          button.append(name(id), waits ? ` ⊘×${waits}` : '');
          button.disabled = !state.stackSkips && waits > 0;
          return button;
        }), act(el('button', 'btn', 'Abbrechen'), () => { aim = null; chosen = null; redraw(); })));
        // Haben schon alle ein Aussetzen, darf die Karte einfach weg
        if (!state.stackSkips && others.every((id) => state.skipped.includes(id))) keep.append(act(el('button', 'btn primary', 'Nur abwerfen'), () => send({ type: 'discard', i: aim })));
        return;
      }
      if (needsStage && staging.suggest(state.hand, staging.need(state, ctx.me))) {
        keep.append(act(el('button', 'btn primary big', '✨ Phase auslegen'), () => {
          staged = staging.suggest(state.hand, staging.need(state, ctx.me));
          chosen = null;
          pick = null;
          redraw();
        }));
      }
      if (hint) keep.append(el('p', 'goal', hint));
      if (mine && state.drawn && chosen !== null) keep.append(act(el('button', 'btn primary', 'Abwerfen'), () => discard(chosen)));
    };
    paint = (data) => {
      // Die Probeauslage bleibt, solange sich die eigene Hand nicht ändert
      if (JSON.stringify(data.state.hand) !== JSON.stringify(known)) { staged = null; pick = null; }
      ctx = data;
      chosen = null;
      aim = null;
      draw();
      known = data.state.hand;
      extra?.(data);
      fly();
    };
    // Auflösung am Rundenende mit den Karten dieses Spiels
    paint.face = (card) => face(card);
    paint.busy = () => dragging;
    return paint;
  });
}

export const phaseView = meldView({
  face: p10Card,
  accepts: p10.accepts,
  ends: p10.ends,
  canLay: ({ state, me }) => !!state.laid[me],
  aside: phaseCard,
  // Joker und Aussetzen stehen immer rechts
  sorts: [
    ['🔢 Nach Zahlen', (c) => (c.wild ? [13, 0] : c.skip ? [14, 0] : [c.n, c.c])],
    ['🎨 Nach Farbe', (c) => (c.wild ? [4, 0] : c.skip ? [5, 0] : [c.c, c.n])],
  ],
  staging: {
    need: p10.need, check: p10.check, suggest: p10.suggest, byPhase: p10.byPhase,
    title: ([type, size]) => (type === 'color' ? `${size} Karten einer Farbe` : type === 'run' ? `Folge aus ${size}` : `${size} gleiche`),
  },
});

export const rommeView = meldView({
  face: (card, options = {}) => (card ? playingCard(card, options) : playingCard(null, { ...options, back: true })),
  accepts: rm.accepts,
  ends: rm.ends,
  canLay: ({ state, me }) => !!state.opened[me],
  extra: ({ state, me, mine, button }) => {
    if (!mine || !state.drawn) return;
    const found = rm.find(state.hand, !state.opened[me]);
    if (found.groups.length && (state.opened[me] || found.points >= state.first)) button(`✨ Auslegen (${found.points} Punkte)`, { type: 'lay' }, 'primary big');
  },
});

export const pokerView = standard(({ api }) => {
  let chips = null;
  const chip = new URL('../../../assets/fig/chip-100.webp', import.meta.url).href;
  return ({ state, mine, me, name, player, actors, stage, button }) => {
  // Einsätze fliegen in die Mitte, der Topf zum Gewinner
  const stacks = { ...state.chips, pot: state.pot };
  const moves = chips ? transfers(chips, stacks) : [];
  chips = stacks;
  if (moves.length) setTimeout(() => {
    const spot = (key) => stage.querySelector(key === 'pot' ? '.pot, .community' : `.seat[data-id="${key}"]`);
    for (const m of moves) fly(spot(m.from), spot(m.to), chip, { count: Math.min(2 + Math.floor(m.amount / 40), 9), sound: api.sound });
  }, 60);
  stage.append(el('p', 'caption', `Topf: ${state.pot} · Blind ${state.blind} · Hand ${Math.min(state.round, state.limit)}/${state.limit}`));
  stage.append(row('seats', ...state.order.map((id, i) => {
    const out = state.folded[id];
    const seat = el('div', `seat${id === me ? ' me' : ''}${out ? ' out' : ''}${actors.includes(id) && !state.over ? ' turn' : ''}`);
    seat.style.setProperty('--c', player(id)?.color ?? '#888');
    seat.dataset.id = id;
    seat.append(el('b', '', `${name(id)}${i === state.dealer ? ' Ⓓ' : ''}`), chipStack(state.chips[id]), el('span', 'sum', String(state.chips[id])));
    if (state.bets[id]) seat.append(row('bet', chipStack(state.bets[id]), el('span', '', String(state.bets[id]))));
    else if (out) seat.append(el('span', 'bet', state.chips[id] ? 'raus' : 'pleite'));
    return seat;
  })));
  if (state.pot) stage.append(row('pot', chipStack(state.pot)));
  stage.append(row('cards community', ...Array.from({ length: 5 }, (_, i) => (state.board[i] ? playingCard(state.board[i]) : el('div', 'pcard empty')))));
  if (state.hand.length) {
    const seen = [...state.hand, ...state.board];
    stage.append(el('p', 'caption', seen.length >= 5 ? `Deine Karten – ${pk.evaluate(seen).name}` : 'Deine Karten'));
    stage.append(row('cards', ...state.hand.map((c) => playingCard(c))));
  }
  if (state.last) {
    stage.append(el('p', 'goal', 'Letzte Hand:'));
    for (const entry of state.last.hands) stage.append(row('group', el('span', 'who', `${name(entry.id)} · ${entry.name}`), ...entry.cards.map((c) => playingCard(c))));
  }
  if (!mine) return;
  const call = pk.toCall(state, me);
  const all = state.bets[me] + state.chips[me];
  button(call ? `Mitgehen (${Math.min(call, state.chips[me])})` : 'Schieben', { type: 'call' }, 'primary');
  if (call) button('Aussteigen', { type: 'fold' });
  const steps = [...new Set([state.current + state.raise, state.current + Math.max(state.raise, state.pot), all])].filter((to) => to > state.current && to <= all);
  for (const to of state.acted[me] ? [] : steps) button(to === all ? `All-in (${to})` : `Erhöhen auf ${to}`, { type: 'raise', to });
  };
});
