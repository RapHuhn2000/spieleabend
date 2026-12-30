// Ansichten: Mäxchen, Schocken, Mau-Mau, Schwarzer Peter, Schwimmen.
import { el, playingCard, standard } from './kit.js';
import { createDie } from '../../ui/die.js';
import { tokenStack } from '../../ui/figures.js';
import { CUP_REVEAL, cupImage, throwCup } from '../../ui/cup.js';
import { fly, transfers } from '../../ui/flight.js';
import { maexchen as mx, maumau as mm, schocken as so } from '../logic/tisch.js';

const CHIP = new URL('../../../assets/fig/chip-schock.webp', import.meta.url).href;
const SUITS = ['♣ Kreuz', '♠ Pik', '♥ Herz', '♦ Karo'];

const row = (cls, ...nodes) => {
  const node = el('div', cls);
  node.append(...nodes);
  return node;
};
const die = (value) => {
  const d = createDie();
  d.show(value, false);
  return d.node;
};
const chooser = (label, onClick) => {
  const node = el('button', 'btn', label);
  node.type = 'button';
  node.onclick = onClick;
  return node;
};

/** Kurz schütteln, ohne die Endlage zu verändern. */
const shake = (node) => node.animate([
  { translate: '0 0', rotate: '0deg' }, { translate: '-6px -16px', rotate: '-14deg' }, { translate: '7px -6px', rotate: '12deg' },
  { translate: '-4px 3px', rotate: '-6deg' }, { translate: '0 0', rotate: '0deg' },
], { duration: 620, easing: 'ease-out' });

export const maexchenView = standard(({ table, api }) => {
  const dice = [createDie(), createDie()];
  const cup = cupImage('cup');
  const holder = row('dice', ...dice.map((d) => d.node));
  table.classList.add('cup-table');
  table.append(cup, holder);
  let last = '';
  return ({ state, mine, stage, controls, button, send }) => {
    const shown = state.dice ?? state.reveal;
    const key = `${state.phase}|${state.claim}|${shown}|${state.msg}`;
    const changed = key !== last;
    last = key;
    table.hidden = false;
    // Deckt jemand auf, hebt sich nur der Becher; bei einem eigenen Wurf wird geschüttelt und gekippt
    const lifted = changed && !!state.reveal && !cup.hidden;
    holder.hidden = !shown;
    cup.hidden = !!shown;
    if (shown) {
      const source = changed && !lifted ? throwCup(holder) : null;
      const wait = source ? CUP_REVEAL : 0;
      if (source) { api.sound('rattle'); setTimeout(() => api.sound('roll'), wait); }
      dice.forEach((d, i) => d.show(shown[i], changed && !lifted, wait + i * 70, source));
      if (lifted) api.sound('roll');
    } else if (changed) { shake(cup); api.sound('rattle'); }
    if (state.claim) stage.append(el('p', 'bigcard claim-card', `Ansage: ${state.claim === 21 ? 'Mäxchen (21)' : state.claim}`));
    if (!mine) return;
    if (state.phase === 'roll') button('🎲 Würfeln', { type: 'roll' }, 'primary big');
    else if (state.phase === 'decide') {
      button('🔍 Aufdecken', { type: 'doubt' }, 'primary');
      if (state.claim !== 21) button('Glauben & würfeln', { type: 'roll' });
    } else {
      controls.append(el('p', 'goal', 'Was sagst du an?'));
      const from = state.claim === null ? 0 : mx.VALUES.indexOf(state.claim) + 1;
      for (const value of mx.VALUES.slice(from)) {
        controls.append(chooser(value === 21 ? 'Mäxchen' : String(value), () => send({ type: 'claim', value })));
      }
    }
  };
});

export const schockenView = standard(({ table, api }) => {
  const cubes = [0, 1, 2].map(() => {
    const die = createDie();
    const node = el('button', 'holder');
    node.type = 'button';
    const blank = el('span', 'blank', '?');
    node.append(die.node, blank);
    return { node, die, blank };
  });
  table.classList.add('cup-table');
  const tray = row('dice', ...cubes.map((c) => c.node));
  table.append(tray);
  let last = null;
  let chips = null;
  return ({ state, mine, name, player, actors, stage, button, send }) => {
    // Zwischen zwei Zügen bleibt der letzte Wurf liegen
    const old = !state.throws && state.lastThrow;
    const dice = old ? state.lastThrow.dice : state.dice;
    const key = old ? `alt${state.lastThrow.n}` : `${state.order[state.turn]}:${state.throws}:${state.dice}`;
    const seenBefore = last !== null;
    const thrown = seenBefore && key !== last && (!old || !last.startsWith(state.lastThrow.id));
    const fresh = old ? state.lastThrow.fresh : state.fresh;
    last = key;
    table.hidden = false;
    let rolled = false;
    const source = thrown && fresh?.some(Boolean) ? throwCup(tray) : null;
    const wait = source ? CUP_REVEAL : 0;
    cubes.forEach(({ node, die, blank }, i) => {
      const value = dice[i];
      die.node.hidden = !value;
      blank.hidden = !!value;
      node.classList.toggle('held', !old && !!state.held[i]);
      node.disabled = !(mine && !old && value);
      node.onclick = () => send({ type: 'hold', i });
      if (!value) return;
      const spin = thrown && !!fresh?.[i];
      die.show(value, spin, wait + i * 70, source);
      if (spin) rolled = true;
    });
    if (rolled) { api.sound('rattle'); setTimeout(() => api.sound('roll'), wait); }
    if (old) stage.append(el('p', 'bigcard claim-card', `${name(state.lastThrow.id)}: ${so.rate(state.lastThrow.dice).name}`));
    stage.append(row('seats', ...state.order.map((id) => {
      const seat = el('div', `seat${actors.includes(id) && !state.over ? ' turn' : ''}`);
      seat.style.setProperty('--c', player(id)?.color ?? '#888');
      seat.dataset.id = id;
      const result = state.results[id];
      seat.append(el('b', '', name(id)), tokenStack(state.chips[id]), el('span', 'sum', `${state.chips[id]} Chips`));
      if (result) seat.append(el('span', 'bet', so.rate(result.dice).name));
      else if (state.losers.includes(id)) seat.append(el('span', 'bet', '✗ Hälfte'));
      if (state.final && !state.final.includes(id)) seat.classList.add('out');
      return seat;
    })));
    stage.append(row('pot', tokenStack(state.stock)), el('p', 'caption', `${state.mode === 'party' ? '' : state.half === 3 ? 'Finale · ' : `${state.half}. Hälfte · `}Vorrat: ${state.stock} Chips · Wurf ${state.throws}/${state.max}`));
    // Chips wandern sichtbar vom Vorrat oder von Person zu Person
    const stacks = { ...state.chips, pot: state.stock };
    const moves = chips ? transfers(chips, stacks) : [];
    chips = stacks;
    if (moves.length) setTimeout(() => {
      const spot = (key) => stage.querySelector(key === 'pot' ? '.pot' : `.seat[data-id="${key}"]`);
      for (const m of moves) fly(spot(m.from), spot(m.to), CHIP, { count: Math.min(m.amount, 9), size: 40, sound: api.sound });
    }, 60);
    if (!mine) return;
    button(state.throws ? '🎲 Nochmal' : '🎲 Würfeln', { type: 'roll' }, 'primary big');
    if (so.turnable(state).length) button('🔄 Sechsen zu Eins drehen', { type: 'turn' }, 'primary');
    if (state.throws && state.dice.every(Boolean)) button('Stehen lassen', { type: 'stop' });
  };
});

export const maumauView = standard((parts) => {
  let ask = null;
  let mau = false;
  return (ctx) => {
    const { state, mine, stage, keep, button, send } = ctx;
    ask = null;
    mau = false;
    keep.replaceChildren();
    stage.append(row('cards', playingCard(null, { back: true }), playingCard(state.top)));
    if (state.wish !== null) stage.append(el('p', 'caption', `Gewünscht: ${SUITS[state.wish]}`));
    const hand = row('hand', ...state.hand.map((card, i) => playingCard(card, {
      disabled: !mine || !mm.fits({ ...state, pile: [state.top] }, card) || (state.drawn && i !== state.hand.length - 1),
      onClick: () => {
        if (card.r !== 'J') { send({ type: 'play', i, mau }); return; }
        ask = i;
        keep.replaceChildren(...SUITS.map((label, wish) => chooser(label, () => send({ type: 'play', i: ask, wish, mau }))));
      },
    })));
    stage.append(hand);
    if (!mine) return;
    if (state.drawn) button('Passen', { type: 'pass' });
    else button(state.pending ? `${state.pending} Karten ziehen` : 'Karte ziehen', { type: 'draw' }, 'primary');
    if (state.hand.length === 2) {
      const node = button('„Mau!“ sagen', () => { mau = !mau; node.classList.toggle('primary', mau); });
    }
  };
});

export const peterView = standard(() => ({ state, mine, name, stage, send }) => {
  if (state.from) {
    stage.append(el('p', 'caption', `Verdeckte Karten von ${name(state.from)}`));
    stage.append(row('hand', ...Array.from({ length: state.fromCount }, (_, i) => playingCard(null, { back: true, onClick: mine ? () => send({ i }) : null }))));
  }
  stage.append(el('p', 'caption', state.hand.length ? 'Deine Karten' : 'Du bist alle Karten los!'));
  stage.append(row('hand', ...state.hand.map((card) => playingCard(card))));
});

export const schwimmenView = standard(() => {
  let own = null;
  let data = null;
  const draw = () => {
    const { state, mine, stage, send, name } = data;
    stage.replaceChildren();
    stage.append(el('p', 'caption', 'Mitte'));
    stage.append(row('cards', ...state.middle.map((card, mid) => playingCard(card, {
      onClick: mine && own !== null ? () => send({ type: 'swap', own, mid }) : null,
    }))));
    if (state.hand.length) {
      stage.append(el('p', 'caption', mine ? `Deine Hand (${state.points} Punkte) – zum Tauschen antippen` : `Deine Hand (${state.points} Punkte)`));
      stage.append(row('cards', ...state.hand.map((card, i) => playingCard(card, {
        selected: own === i,
        onClick: mine ? () => { own = i; draw(); } : null,
      }))));
    }
    if (state.last) {
      stage.append(el('p', 'caption', 'Letzte Runde'));
      for (const entry of state.last) stage.append(el('p', 'goal', `${name(entry.id)}: ${entry.points} Punkte`));
    }
  };
  return (ctx) => {
    data = ctx;
    own = null;
    draw();
    if (!ctx.mine) return;
    ctx.button('Alle 3 tauschen', { type: 'all' });
    ctx.button('Schieben', { type: 'pass' });
    if (!ctx.state.knocked) ctx.button('✊ Klopfen', { type: 'knock' }, 'primary');
  };
});
