// Straßenkönig: Brett, Würfel, Kaufen, Bauen und Tauschen.
import { badge } from '../../ui/dom.js';
import { createDie } from '../../ui/die.js';
import { el, standard } from './kit.js';
import { BOARD, BOARD_NAMES, COLORS, canBuild, canMortgage, canRedeem, canSell, houseCost, nameOf, redeemCost, rentOf, tradeable } from '../logic/strassen.js';

const ICONS = { start: '➡️', luck: '❓', hood: '🏘️', tax: '💶', station: '🚉', works: '💡', visit: '🚔', park: '🅿️', gojail: '👮' };

// Feld 0 liegt unten rechts, von dort geht es im Uhrzeigersinn
function place(i) {
  if (i <= 10) return [11, 11 - i];
  if (i <= 20) return [21 - i, 1];
  if (i <= 30) return [1, i - 19];
  return [i - 29, 11];
}

const act = (label, run, className = '') => {
  const node = el('button', `btn ${className}`, label);
  node.type = 'button';
  node.onclick = run;
  return node;
};

export const strassenView = standard(({ table }) => {
  const dice = [createDie(), createDie()];
  table.append(...dice.map((d) => d.node));
  table.classList.add('strassen-dice');
  let seen = null;
  let selected = null;
  let trade = null;
  let estateOpen = false;
  let ctx = null;

  // Besitzkarte eines Feldes mit Mieten
  const deed = (i) => {
    const { state, name } = ctx;
    const f = BOARD[i];
    const card = el('div', 'sk-card');
    const head = el('b', 'sk-head', nameOf(state, i));
    if (f.type === 'street') head.style.background = COLORS[f.group];
    card.append(head);
    if (!f.price) {
      if (f.amount) card.append(el('p', '', `Zahle ${f.amount} €.`));
      return card;
    }
    card.append(el('p', '', `Preis ${f.price} € · Hypothek ${f.price / 2} €`));
    if (f.type === 'street') {
      const list = el('ul');
      list.append(...['Miete', '1 Haus', '2 Häuser', '3 Häuser', '4 Häuser', 'Hotel'].map((label, k) => el('li', (state.houses[i] ?? 0) === k ? 'now' : '', `${label}: ${f.rent[k]} €`)));
      card.append(list, el('small', '', `Ganze Farbe ohne Häuser: doppelt · Haus ${houseCost(i)} €`));
    } else if (f.type === 'station') card.append(el('p', '', 'Miete je nach Bahnhöfen: 25 · 50 · 100 · 200 €'));
    else card.append(el('p', '', 'Miete: Würfel × 4, mit beiden Werken × 10'));
    if (state.owner[i]) card.append(el('small', '', `Gehört ${name(state.owner[i])}${state.mortgaged[i] ? ' · beliehen' : ` · Miete jetzt ${rentOf(state, i)} €`}`));
    return card;
  };

  const board = () => {
    const { state, player, name } = ctx;
    const node = el('div', 'sk-board');
    BOARD.forEach((f, i) => {
      const owner = state.owner[i] ? player(state.owner[i]) : null;
      const cell = el('button', `sk-field ${f.type}${selected === i ? ' selected' : ''}${state.mortgaged[i] ? ' pledged' : ''}`);
      cell.type = 'button';
      [cell.style.gridRow, cell.style.gridColumn] = place(i);
      if (f.type === 'street') {
        const houses = state.houses[i] ?? 0;
        const stripe = el('i', 'sk-stripe', houses === 5 ? '🏨' : '▪'.repeat(houses));
        stripe.style.background = COLORS[f.group];
        cell.append(stripe);
      } else cell.append(el('span', 'sk-icon', ICONS[f.type]));
      cell.append(el('span', 'sk-name', nameOf(state, i)));
      if (owner) {
        const mark = el('i', 'sk-owner');
        mark.style.background = owner.color;
        cell.append(mark);
      }
      const here = state.order.filter((id) => state.pos[id] === i);
      if (here.length) {
        const tokens = el('span', 'sk-tokens');
        tokens.append(...here.map((id) => {
          const token = badge(player(id));
          token.classList.add('sk-token');
          token.dataset.k = id;
          return token;
        }));
        cell.append(tokens);
      }
      cell.setAttribute('aria-label', `${nameOf(state, i)}${owner ? `, gehört ${owner.name}` : ''}`);
      cell.onclick = () => { selected = selected === i ? null : i; draw(); };
      node.append(cell);
    });
    const middle = el('div', 'sk-middle');
    const shown = selected ?? state.buy ?? state.auction?.field ?? null;
    if (shown !== null) middle.append(deed(shown));
    else if (state.card) {
      const card = el('div', 'sk-card');
      card.append(el('b', '', state.card.title), el('p', '', state.card.text), el('small', '', name(state.card.by)));
      middle.append(card);
    } else middle.append(el('b', 'sk-title', '👑 Straßenkönig'), el('span', '', BOARD_NAMES[state.rules.board]));
    const facts = [`Runde ${state.round}${state.rules.rounds ? `/${state.rules.rounds}` : ''}`];
    if (state.rules.parking) facts.push(`Jackpot ${state.pot} €`);
    middle.append(el('small', '', facts.join(' · ')));
    node.append(middle);
    return node;
  };

  // Eigene Grundstücke mit Bauen, Verkaufen, Hypothek
  const estate = () => {
    const { state, me, actors, send } = ctx;
    const mine = BOARD.flatMap((f, i) => (state.owner[i] === me ? [i] : []));
    if (!mine.length) return null;
    const may = actors.includes(me) && ['roll', 'end', 'debt'].includes(state.phase);
    const box = el('details', 'sk-estate');
    box.open = estateOpen || (may && state.phase === 'debt');
    box.addEventListener('toggle', () => { estateOpen = box.open; });
    box.append(el('summary', '', `🏠 Mein Besitz (${mine.length})`));
    for (const i of mine) {
      const f = BOARD[i];
      const line = el('div', 'sk-row');
      const dot = el('i', 'sk-dot');
      dot.style.background = f.type === 'street' ? COLORS[f.group] : '#64748b';
      const houses = state.houses[i] ?? 0;
      line.append(dot, el('span', '', `${nameOf(state, i)}${houses === 5 ? ' 🏨' : ' ▪'.repeat(houses)}${state.mortgaged[i] ? ' (beliehen)' : ''}`));
      if (may) {
        if (state.phase !== 'debt' && canBuild(state, me, i)) line.append(act(`+ Haus ${houseCost(i)} €`, () => send({ type: 'build', field: i })));
        if (canSell(state, me, i)) line.append(act(`− Haus ${houseCost(i) / 2} €`, () => send({ type: 'sell', field: i })));
        if (canMortgage(state, me, i)) line.append(act(`Beleihen ${f.price / 2} €`, () => send({ type: 'mortgage', field: i })));
        if (state.phase !== 'debt' && canRedeem(state, me, i)) line.append(act(`Auslösen ${redeemCost(i)} €`, () => send({ type: 'redeem', field: i })));
      }
      box.append(line);
    }
    return box;
  };

  const tradeForm = () => {
    const { state, me, name, send } = ctx;
    const box = el('div', 'sk-estate sk-trade');
    const others = state.order.filter((id) => id !== me);
    if (!others.includes(trade.to)) Object.assign(trade, { to: others[0], take: [] });
    // Was inzwischen nicht mehr geht (bebaut, verkauft, Geld ausgegeben), fällt aus dem Entwurf
    trade.give = trade.give.filter((i) => tradeable(state, me, i));
    trade.take = trade.take.filter((i) => tradeable(state, trade.to, i));
    trade.money = Math.max(-state.money[trade.to], Math.min(state.money[me], trade.money));
    box.append(el('p', 'goal', 'Mit wem?'));
    const who = el('div', 'cards');
    who.append(...others.map((id) => act(name(id), () => { Object.assign(trade, { to: id, take: [], money: 0 }); draw(); }, id === trade.to ? 'primary' : '')));
    box.append(who);
    for (const [title, owner, list] of [['Du gibst', me, trade.give], ['Du bekommst', trade.to, trade.take]]) {
      box.append(el('p', 'goal', title));
      const places = BOARD.flatMap((f, i) => (f.price && tradeable(state, owner, i) ? [i] : []));
      const row = el('div', 'cards');
      row.append(...places.map((i) => {
        const on = list.includes(i);
        const button = act(nameOf(state, i), () => { if (on) list.splice(list.indexOf(i), 1); else list.push(i); draw(); }, on ? 'primary' : '');
        if (BOARD[i].type === 'street') button.style.borderBottom = `5px solid ${COLORS[BOARD[i].group]}`;
        return button;
      }));
      box.append(places.length ? row : el('p', 'muted', 'Nichts zum Tauschen.'));
    }
    const money = el('div', 'cards');
    money.append(
      act('−50 €', () => { trade.money = Math.max(-state.money[trade.to], trade.money - 50); draw(); }),
      el('b', '', trade.money >= 0 ? `Du zahlst ${trade.money} €` : `Du verlangst ${-trade.money} €`),
      act('+50 €', () => { trade.money = Math.min(state.money[me], trade.money + 50); draw(); }),
    );
    const offer = act('Angebot senden', () => { const move = { type: 'offer', ...trade }; trade = null; send(move); }, 'primary big');
    offer.disabled = !trade.give.length && !trade.take.length;
    const buttons = el('div', 'cards');
    buttons.append(offer, act('Abbrechen', () => { trade = null; draw(); }));
    box.append(money, buttons);
    return box;
  };

  function draw() {
    const { state, me, mine, name, actors, send, stage, keep } = ctx;
    stage.replaceChildren();
    keep.replaceChildren();
    stage.append(board());
    const bar = el('div', 'cards sk-actions');
    const { phase } = state;
    if (phase === 'auction') {
      const { field, high, leader } = state.auction;
      keep.append(el('p', 'goal', `Versteigerung: ${nameOf(state, field)} · ${leader ? `${high} € von ${name(leader)}` : 'noch kein Gebot'}`));
    }
    if (phase === 'trade') {
      const { from, to, give, take, money } = state.offer;
      const list = (items) => items.map((i) => nameOf(state, i)).join(', ') || 'nichts';
      keep.append(el('p', 'goal', `${name(from)} gibt ${name(to)}: ${list(give)}${money > 0 ? ` und ${money} €` : ''} – und möchte: ${list(take)}${money < 0 ? ` und ${-money} €` : ''}`));
    }
    if (phase === 'debt') keep.append(el('p', 'goal', `${name(state.debts[0].who)} muss ${state.debts[0].amount} € aufbringen.`));
    if (mine) {
      const cash = state.money[me];
      if (phase === 'roll') {
        bar.append(act('🎲 Würfeln', () => send({ type: 'roll' }), 'primary big'));
        if (state.jail[me] !== undefined) {
          if (cash >= 50) bar.append(act('50 € zahlen', () => send({ type: 'bail' })));
          if (state.free[me]) bar.append(act('🔑 Freikarte', () => send({ type: 'card' })));
        }
      } else if (phase === 'buy') {
        const { price } = BOARD[state.buy];
        const buy = act(`Kaufen für ${price} €`, () => send({ type: 'buy' }), 'primary big');
        buy.disabled = cash < price;
        bar.append(buy, act(state.rules.auction ? 'Versteigern' : 'Nicht kaufen', () => send({ type: 'decline' })));
      } else if (phase === 'auction') {
        for (const step of [10, 50, 100]) {
          const bid = state.auction.high + step;
          if (bid <= cash) bar.append(act(`Biete ${bid} €`, () => send({ type: 'bid', amount: bid }), step === 10 ? 'primary' : ''));
        }
        bar.append(act('Passen', () => send({ type: 'pass' })));
      } else if (phase === 'trade') {
        bar.append(act('Annehmen', () => send({ type: 'accept' }), 'primary big'), act('Ablehnen', () => send({ type: 'reject' })));
      } else if (phase === 'debt') {
        const pay = act(`${state.debts[0].amount} € bezahlen`, () => send({ type: 'pay' }), 'primary big');
        pay.disabled = cash < state.debts[0].amount;
        bar.append(pay, act('Pleite erklären', () => { if (confirm('Wirklich aufgeben? Du scheidest aus.')) send({ type: 'bankrupt' }); }));
      } else if (phase === 'end') bar.append(act('✔ Zug beenden', () => send({ type: 'end' }), 'primary big'));
      if ((phase === 'roll' || phase === 'end') && !trade && state.offered < 3) {
        bar.append(act('🤝 Tauschen', () => { trade = { to: null, give: [], take: [], money: 0 }; draw(); }));
      }
    }
    keep.append(bar);
    if (trade && mine && (phase === 'roll' || phase === 'end')) keep.append(tradeForm());
    else if (!actors.includes(me)) trade = null;
    const own = estate();
    if (own) keep.append(own);
  }

  return (data) => {
    ctx = data;
    const { state, sound } = data;
    // Bei neuem Wurf drehen sich die Würfel, die Karte in der Mitte macht Platz
    const rolled = seen !== null && state.rollNo !== seen;
    if (rolled) { sound('dice'); selected = null; }
    seen = state.rollNo;
    table.hidden = false;
    state.dice.forEach((value, k) => dice[k].show(value, rolled));
    draw();
  };
});
