// Ansicht für Skat, Doppelkopf und Schafkopf.
import { el, playingCard, standard } from './kit.js';
import { legal, skat as sk, schafkopf as sf } from '../logic/stich.js';

const FRANZ = ['♣ Kreuz', '♠ Pik', '♥ Herz', '♦ Karo'];
const BAYR = ['Eichel ♣', 'Gras ♠', 'Herz ♥', 'Schellen ♦'];

const row = (cls, ...nodes) => {
  const node = el('div', cls);
  node.append(...nodes);
  return node;
};

export const stichView = standard((parts) => {
  let chosen = [];
  let ctx = null;

  const draw = () => {
    const { state, mine, me, name, send } = ctx;
    const { stage, keep } = parts;
    stage.replaceChildren();
    keep.replaceChildren();
    const button = (label, onClick, cls = '') => {
      const node = el('button', `btn ${cls}`, label);
      node.type = 'button';
      node.onclick = onClick;
      keep.append(node);
    };

    if (state.trick.length) {
      stage.append(row('cards', ...state.trick.map((play) => row(`played ${state.trick.length === state.order.length && play.id === state.order[state.turn] ? 'winner' : ''}`, playingCard(play.card), el('span', 'who', name(play.id))))));
    } else if (state.phase === 'play') stage.append(el('p', 'caption', 'Leerer Tisch'));
    if (state.team === 'Re' || state.team === 'Kontra') stage.append(el('p', 'caption', `Du spielst ${state.team}`));
    if (state.team === true) stage.append(el('p', 'caption', 'Du gehörst zum Spielerteam'));

    const discarding = state.phase === 'skat' && mine && !state.handGame;
    const playable = state.phase === 'play' && mine ? legal({ ...state, trick: state.trick.length === state.order.length ? [] : state.trick }, me) : [];
    stage.append(row('hand', ...state.hand.map((card, i) => playingCard(card, {
      selected: chosen.includes(i),
      disabled: state.phase === 'play' && !playable.includes(i),
      onClick: discarding ? () => {
        chosen = chosen.includes(i) ? chosen.filter((x) => x !== i) : [...chosen, i].slice(-2);
        draw();
      } : state.phase === 'play' && mine ? () => send({ i }) : undefined,
    }))));

    if (!mine) return;
    if (state.phase === 'bid' && state.order.length === 3) {
      button(`Reizen: ${sk.nextBid(state)}`, () => send({ type: 'bid' }), 'primary');
      button('Passen', () => send({ type: 'pass' }));
    } else if (state.phase === 'bid') {
      button('Passen', () => send({ type: 'pass' }), 'primary');
      const rank = { ruf: 1, wenz: 2, solo: 3 }[state.offer?.kind] ?? 0;
      if (rank < 1) for (const suit of sf.callable(state.hand)) button(`Rufspiel: ${BAYR[suit]}`, () => send({ type: 'play', kind: 'ruf', suit }));
      if (rank < 2) button('Wenz', () => send({ type: 'play', kind: 'wenz' }));
      if (rank < 3) BAYR.forEach((label, suit) => button(`Solo ${label}`, () => send({ type: 'play', kind: 'solo', suit })));
    } else if (state.phase === 'skat') {
      if (state.handGame) button('Skat aufnehmen', () => send({ type: 'take' }), 'primary');
      else keep.append(el('p', 'goal', 'Wähle 2 Karten zum Zurücklegen, dann sag an.'));
      const declare = (kind, suit) => send({ type: 'declare', kind, suit, discard: chosen });
      if (state.handGame || chosen.length === 2) {
        const tag = state.handGame ? ' (Hand)' : '';
        FRANZ.forEach((label, suit) => button(label + tag, () => declare('suit', suit)));
        button(`Grand${tag}`, () => declare('grand'));
        button(`Null${tag}`, () => declare('null'));
      }
    }
  };

  return (data) => {
    ctx = data;
    chosen = [];
    draw();
  };
});
