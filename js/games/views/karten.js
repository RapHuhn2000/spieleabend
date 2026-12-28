// Ansichten: Phase 10, Rommé, Poker.
import { el, playingCard, standard } from './kit.js';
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
  const node = el(onClick ? 'button' : 'div', `pcard ${selected ? 'selected' : ''}`);
  if (onClick) act(node, onClick);
  if (!card) { node.classList.add('back'); node.textContent = '✦'; return node; }
  node.append(el('b', '', card.wild ? '★' : card.skip ? '⊘' : String(card.n)), el('span', '', card.wild ? 'Joker' : card.skip ? 'Aussetzen' : ''));
  node.style.color = card.n ? PFARBEN[card.c] : '#6b3fb5';
  return node;
}

/** Ablage-Spiele: ziehen, auslegen, Karte antippen und dann abwerfen oder anlegen. */
function meldView({ face, extra, accepts, canLay }) {
  return standard((parts) => {
    let chosen = null;
    let ctx = null;
    const draw = () => {
      const { state, mine, name, send } = ctx;
      const { stage, keep } = parts;
      stage.replaceChildren();
      keep.replaceChildren();
      stage.append(row('cards', face(null, mine && !state.drawn ? { onClick: () => send({ type: 'draw', from: 'stack' }) } : {}),
        state.top ? face(state.top, mine && !state.drawn ? { onClick: () => send({ type: 'draw', from: 'pile' }) } : {}) : el('div', 'pcard empty')));
      state.groups.forEach((group, i) => {
        const fits = mine && state.drawn && chosen !== null && state.hand[chosen] && canLay(ctx) && accepts(group, state.hand[chosen]);
        const line = row(`group ${fits ? 'fits' : ''}`, el('span', 'who', name(group.owner)), ...group.cards.map((c) => face(c)));
        if (fits) line.onclick = () => send({ type: 'add', i: chosen, group: i });
        stage.append(line);
      });
      stage.append(row('hand', ...state.hand.map((card, i) => face(card, {
        selected: chosen === i,
        onClick: mine && state.drawn ? () => { chosen = chosen === i ? null : i; draw(); } : undefined,
      }))));
      const hint = !mine ? '' : !state.drawn ? 'Zieh vom Stapel oder von der Ablage.' : chosen === null ? 'Karte antippen: abwerfen oder anlegen.' : 'Gruppe antippen zum Anlegen oder abwerfen.';
      if (hint) keep.append(el('p', 'goal', hint));
      if (mine && state.drawn && chosen !== null) keep.append(act(el('button', 'btn primary', 'Abwerfen'), () => send({ type: 'discard', i: chosen })));
    };
    return (data) => {
      ctx = data;
      chosen = null;
      draw();
      extra(data);
    };
  });
}

export const phaseView = meldView({
  face: p10Card,
  accepts: p10.accepts,
  canLay: ({ state, me }) => !!state.laid[me],
  extra: ({ state, me, mine, button, controls }) => {
    if (state.phaseOf[me]) controls.append(el('p', 'goal', `Deine Phase ${Math.min(state.phaseOf[me], 10)}: ${p10.phaseText(Math.min(state.phaseOf[me], 10))}`));
    if (mine && state.drawn && !state.laid[me] && p10.find(state.hand, p10.need(state, me))) button('✨ Phase auslegen', { type: 'lay' }, 'primary big');
  },
});

export const rommeView = meldView({
  face: (card, options = {}) => (card ? playingCard(card, options) : playingCard(null, { ...options, back: true })),
  accepts: rm.accepts,
  canLay: ({ state, me }) => !!state.opened[me],
  extra: ({ state, me, mine, button }) => {
    if (!mine || !state.drawn) return;
    const found = rm.find(state.hand);
    if (found.groups.length && (state.opened[me] || found.points >= state.first)) button(`✨ Auslegen (${found.points} Punkte)`, { type: 'lay' }, 'primary big');
  },
});

export const pokerView = standard(() => ({ state, mine, me, name, stage, button }) => {
  stage.append(el('p', 'caption', `Topf: ${state.pot} · Blind ${state.blind} · Hand ${Math.min(state.round, state.limit)}/${state.limit}`));
  stage.append(row('cards', ...Array.from({ length: 5 }, (_, i) => (state.board[i] ? playingCard(state.board[i]) : el('div', 'pcard empty')))));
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
  for (const to of steps) button(to === all ? `All-in (${to})` : `Erhöhen auf ${to}`, { type: 'raise', to });
});
