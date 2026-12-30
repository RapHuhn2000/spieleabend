// UNO-Oberfläche: Ablagestapel, Nachziehstapel, eigene Hand, Farbwahl.
import { badge, tagged } from '../../ui/dom.js';
import { el } from '../../ui/dom.js';
import { allowed } from './logic.js';
import { showcase } from '../../ui/showcase.js';
import { motion } from '../../ui/motion.js';

const COLORS = [['#e5303f', 'Rot'], ['#f4b400', 'Gelb'], ['#27a046', 'Grün'], ['#1f6fe0', 'Blau']];
const SIGNS = { skip: '🚫', rev: '⇄', wild: '★', '+2': '+2', '+4': '+4' };
const NAMES = { skip: 'Aussetzen', rev: 'Richtungswechsel', wild: 'Farbwahl', '+2': 'Zieh zwei', '+4': 'Zieh vier' };

function face(card, tag = 'div') {
  const node = el(tag, 'uno');
  if (card.c === null) node.classList.add('black');
  else node.style.background = COLORS[card.c][0];
  const sign = SIGNS[card.v] ?? card.v;
  node.append(el('span', 'oval', sign), el('small', '', sign));
  node.setAttribute('aria-label', `${card.c === null ? '' : COLORS[card.c][1]} ${NAMES[card.v] ?? card.v}`);
  return node;
}

export default function mount(root, api) {
  const status = el('p', 'status');
  status.setAttribute('aria-live', 'polite');
  const others = el('ul', 'opponents');
  const stage = el('div', 'stage');
  const middle = el('div', 'piles');
  const stack = el('button', 'uno back', 'UNO');
  stack.type = 'button';
  stack.setAttribute('aria-label', 'Karte ziehen');
  const top = el('div', 'toppile');
  middle.append(stack, top);
  const colorLine = el('p', 'colorline');
  stage.append(middle, colorLine);
  const info = el('p', 'goal');
  const picker = el('div', 'colorpick');
  picker.hidden = true;
  const actions = el('div', 'controls');
  const hand = el('div', 'hand');
  root.append(status, others, stage, info, picker, actions, hand);
  stack.onclick = () => api.send({ type: 'draw' });

  let seq = null;
  let wasOver = null;
  const moving = motion(root);
  const reveal = showcase();

  function update({ state, players, me, isHost }) {
    const player = (id) => players.find((p) => p.id === id);
    const name = (id) => tagged(player(id));
    const turn = state.over ? null : state.order[state.turn];
    const offline = turn && player(turn)?.online === false;
    const myTurn = turn === me;
    const changed = seq !== null && state.seq !== seq;
    const last = state.last;
    moving.capture();

    if (state.seq !== seq) {
      picker.hidden = true;
      const card = face(state.top);
      if (changed && last?.type === 'play') card.classList.add('played');
      top.replaceChildren(card);
    }
    if (changed) api.sound(last?.type === 'catch' ? 'error' : last?.type === 'uno' ? 'join' : 'card');
    colorLine.textContent = `Farbe: ${COLORS[state.color][1]} · Richtung ${state.dir > 0 ? '↻' : '↺'}`;
    colorLine.style.background = COLORS[state.color][0];

    others.replaceChildren(...state.order.map((id) => {
      const item = el('li', id === turn ? 'active' : '');
      const who = el('span', '');
      who.append(badge(player(id)), player(id)?.name ?? 'Weg');
      item.append(who, el('b', '', `${state.sizes[id]} 🂠${state.target ? ` · ${state.points[id]} P` : ''}`));
      return item;
    }));

    if (state.over) {
      status.textContent = `🏆 ${name(state.winner)} gewinnt!`;
      if (wasOver === false) api.win();
    } else {
      status.textContent = myTurn ? 'Du bist dran!' : `${name(turn)} ist dran${offline ? ' (offline)' : ''}`;
    }
    status.classList.toggle('mine', myTurn);
    info.textContent = last?.type === 'uno' ? `📣 ${name(last.by)} ruft UNO!`
      : last?.type === 'catch' ? `🚨 ${name(last.target)} erwischt – 2 Strafkarten!`
        : last?.type === 'draw' ? `${name(last.by)} zieht eine Karte.`
          : last?.card?.v === '+2' || last?.card?.v === '+4' ? `💥 ${NAMES[last.card.v]}!`
            : last?.card?.v === 'skip' ? '🚫 Ausgesetzt!'
              : last?.card?.v === 'rev' ? '⇄ Richtungswechsel!' : '';

    stack.disabled = !myTurn || state.drawn;

    const buttons = [];
    const button = (text, className, move) => {
      const node = el('button', `btn ${className}`, text);
      node.onclick = () => api.send(move);
      buttons.push(node);
    };
    if (!state.over) {
      if (myTurn && !state.drawn) button(state.pending ? `${state.pending} Karten ziehen` : 'Karte ziehen', '', { type: 'draw' });
      if (myTurn && state.drawn) button('Behalten', '', { type: 'pass' });
      if (state.hand.length <= 2 && !state.said[me] && (myTurn || state.catchable === me)) button('UNO!', 'primary big', { type: 'uno' });
      if (state.catchable && state.catchable !== me) button(`Erwischt, ${name(state.catchable)}!`, 'gold', { type: 'catch' });
      if (isHost && offline) button(`Für ${name(turn)} ziehen`, '', { type: state.drawn ? 'pass' : 'draw' });
    }
    actions.replaceChildren(...buttons);

    hand.replaceChildren(...state.hand.map((card, index) => {
      const node = face(card, 'button');
      node.type = 'button';
      node.disabled = !myTurn || !allowed(state, card, state.hand) || (state.drawn && index !== state.hand.length - 1);
      node.onclick = () => {
        if (card.c !== null) return api.send({ type: 'play', index });
        picker.replaceChildren(el('p', '', 'Welche Farbe wünschst du dir?'), ...COLORS.map(([color, label], c) => {
          const choice = el('button', 'btn', label);
          choice.style.background = color;
          choice.style.color = '#fff';
          choice.onclick = () => { picker.hidden = true; api.send({ type: 'play', index, color: c }); };
          return choice;
        }));
        picker.hidden = false;
        picker.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      };
      return node;
    }));

    moving.play();
    reveal.update(state.show, { face: (card) => face(card), name, text: (value) => String(value ?? '').replace(/\{(p\d+)\}/g, (_, id) => name(id)) });
    seq = state.seq;
    wasOver = state.over;
  }

  return { update, destroy: () => { reveal.close(); root.replaceChildren(); } };
}
