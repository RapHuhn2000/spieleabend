// Straßenkönig: Brett, Würfel, Kaufen, Bauen und Tauschen.
import { badge } from '../../ui/dom.js';
import { createDie } from '../../ui/die.js';
import { calm } from '../../ui/settings.js';
import { showMoment } from '../../ui/moment.js';
import { el, standard } from './kit.js';
import { BOARD, BOARD_NAMES, COLORS, canBuild, canMortgage, canRedeem, canSell, houseCost, nameOf, redeemCost, rentOf, tradeable } from '../logic/strassen.js';

// Jedes Brett hat eigene Farben und ein eigenes Wahrzeichen
const THEMES = [['classic', '👑'], ['pott', '⚒️'], ['bochum', '⛏️'], ['night', '💋']];

const ABOUT = {
  start: 'Wer hier vorbeikommt, bekommt 200 €.', luck: 'Zieh eine Glückskarte.', hood: 'Zieh eine Nachbarschaftskarte.',
  visit: 'Nur zu Besuch – oder hinter Gittern.', park: 'Kurz durchatmen.', gojail: 'Ab ins Gefängnis, ohne Startgeld.',
};

// Lange Namen nur an sinnvollen Stellen trennen
const asset = (name) => new URL(`../../../assets/fig/${name}.webp`, import.meta.url).href;
const picture = (name, className) => {
  const node = el('img', className);
  node.src = asset(name);
  node.alt = '';
  node.draggable = false;
  return node;
};
/** Spielfigur mit Ring in der Spielerfarbe und kleinem Spielerzeichen. */
const figure = (id, player) => {
  const node = el('span', 'sk-token');
  node.dataset.k = id;
  node.style.setProperty('--c', player?.color ?? '#888');
  node.append(picture(`figur-${(Number(id.slice(1)) || 0) % 8}`), el('small', '', player?.avatar ?? '?'));
  return node;
};

const soft = (text) => text.replace(/(?<=\p{L}{3})(straße|gasse|weg|platz|bahnhof|steuer|werk|schaft|garten|hügel|warte|promenade|turmweg)/gu, '­$1');

/** Ragt ein Text aus seinem Feld, wird nur in diesem Feld alles kleiner. */
const fit = (board) => {
  for (const label of board.querySelectorAll('.sk-label')) {
    const parts = [...label.children];
    for (const part of parts) part.style.fontSize = '';
    const name = label.querySelector('.sk-name');
    if (!label.clientWidth || !name) continue;
    for (let n = 0; n < 12 && (name.scrollWidth > name.clientWidth || label.scrollHeight > label.clientHeight); n++) {
      for (const part of parts) part.style.fontSize = `${parseFloat(getComputedStyle(part).fontSize) * 0.93}px`;
    }
  }
};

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

export const strassenView = standard(() => {
  const dice = [createDie(), createDie()];
  const tray = el('div', 'sk-dice');
  tray.append(...dice.map((d) => d.node));
  let seen = null;
  let selected = null;
  let trade = null;
  let estateOpen = false;
  // Auf kleinen Bildschirmen: Brett vergrößern und darin wischen
  let zoom = false;
  let ctx = null;
  // Stand beim letzten Zeichnen, damit nur Neues animiert wird
  let last = null;

  /** Die Figur hüpft Feld für Feld vom alten zum neuen Platz. */
  const hop = (node, id, from, to) => {
    const cells = node.querySelectorAll('.sk-field');
    const token = cells[to]?.querySelector(`.sk-token[data-k="${id}"]`);
    if (!token || !node.animate) return;
    const origin = node.getBoundingClientRect();
    const middle = (k) => { const box = cells[k].getBoundingClientRect(); return [box.left - origin.left + box.width / 2, box.top - origin.top + box.height / 2]; };
    // Rückwärts nur bei „3 Felder zurück“, Sprünge ins Gefängnis gehen direkt
    const back = (from - to + 40) % 40 === 3;
    const jumps = to === 10 && ctx.state.jail[id] !== undefined;
    const path = [from];
    while (!jumps && path.at(-1) !== to) path.push((path.at(-1) + (back ? 39 : 1)) % 40);
    if (jumps) path.push(to);
    const ghost = figure(id, ctx.player(id));
    ghost.classList.add('sk-ghost');
    node.append(ghost);
    token.style.visibility = 'hidden';
    const frames = path.flatMap((k, n) => {
      const [x, y] = middle(k);
      const at = (dy, scale) => ({ transform: `translate(${x}px, ${y + dy}px) translate(-50%, -50%) scale(${scale})` });
      if (!n) return [at(0, 1.3)];
      const [px, py] = middle(path[n - 1]);
      return [{ transform: `translate(${(px + x) / 2}px, ${(py + y) / 2 - 18}px) translate(-50%, -50%) scale(1.7)` }, at(0, 1.3)];
    });
    const done = () => { ghost.remove(); token.style.visibility = ''; cells[to].classList.add('landed'); };
    const duration = Math.min(2200, 190 * (path.length - 1) + 200);
    for (let n = 1; n < path.length; n++) setTimeout(() => ctx.sound('step'), (duration / (path.length - 1)) * n);
    ghost.animate(frames, { duration, easing: 'linear', fill: 'forwards' }).finished.then(done, done);
    return duration;
  };

  /** Große Anzeige und fliegende Scheine. Liegt über der Seite, damit der nächste Zug sie nicht abschneidet. */
  const pay = (node, { from, to, amount }, n) => {
    const { player, me } = ctx;
    if (!globalThis.document?.body || !node.animate) return;
    const who = (id, other) => {
      const box = el('span', 'sk-who');
      if (id) box.append(badge(player(id)), el('small', '', player(id)?.name ?? 'Weg'));
      else box.append(el('span', 'sk-bank', '🏦'), el('small', '', other));
      return box;
    };
    const note = el('div', `sk-pay ${to === me ? 'plus' : from === me ? 'minus' : ''}`);
    note.append(who(from, 'Bank'), el('b', '', `${amount} €`), el('span', 'sk-arrow', '➜'), who(to, 'Bank'));
    note.style.top = `${22 + n * 14}vh`;
    document.body.append(note);
    setTimeout(() => note.remove(), 2600);
    // Scheine von Figur zu Figur, die Bank sitzt in der Brettmitte
    const spot = (id) => {
      const at = (id && node.querySelector(`.sk-token[data-k="${id}"]`)) || node.querySelector('.sk-middle') || node;
      const box = at.getBoundingClientRect();
      return [box.left + box.width / 2, box.top + box.height / 2];
    };
    const [x, y] = spot(from);
    const [tx, ty] = spot(to);
    for (let k = 0; k < Math.min(9, 3 + Math.floor(amount / 40)); k++) {
      const bill = el('img', 'sk-bill');
      bill.src = asset(k % 3 === 2 ? 'muenze' : 'schein');
      bill.alt = '';
      document.body.append(bill);
      const side = (k % 2 ? 1 : -1) * (20 + k * 9);
      bill.animate([
        { transform: `translate(${x}px, ${y}px) translate(-50%, -50%) scale(.5) rotate(0deg)`, opacity: 0 },
        { transform: `translate(${(x + tx) / 2 + side}px, ${(y + ty) / 2 - 70}px) translate(-50%, -50%) scale(1.5) rotate(${side}deg)`, opacity: 1 },
        { transform: `translate(${tx}px, ${ty}px) translate(-50%, -50%) scale(.8) rotate(0deg)`, opacity: .9 },
      ], { duration: 900, delay: k * 90, easing: 'ease-in-out', fill: 'both' }).finished.then(() => bill.remove(), () => bill.remove());
    }
  };

  /** Kauf, Hotel, volle Farbe, Gefängnis und Jackpot bekommen ihren Auftritt. */
  const highlights = (before, now) => {
    const { state, player, sound } = ctx;
    const who = (id) => player(id)?.name ?? 'Weg';
    for (let i = 0; i < BOARD.length; i++) {
      const id = now.owner[i];
      if (id && !before.owner[i]) {
        const f = BOARD[i];
        const complete = f.type === 'street' && BOARD.every((g, k) => g.group !== f.group || g.type !== 'street' || now.owner[k] === id);
        sound('buy');
        showMoment(complete
          ? { icon: '🌈', title: 'Ganze Farbe!', text: `${who(id)} darf jetzt bauen`, color: COLORS[f.group] }
          : { icon: '🔑', title: 'Gekauft!', text: `${nameOf(state, i)} gehört ${who(id)}`, color: player(id)?.color });
      }
      if ((now.houses[i] ?? 0) > (before.houses[i] ?? 0)) {
        sound('build');
        if (now.houses[i] === 5) showMoment({ image: asset('hotel'), title: 'Hotel!', text: nameOf(state, i), color: '#f04438' });
      }
    }
    for (const id of state.order) {
      if (now.jail[id] !== undefined && before.jail[id] === undefined) {
        sound('jail');
        showMoment({ icon: '🚔', title: 'Ab ins Gefängnis!', text: who(id), color: '#3b82f6' });
      }
    }
    if (state.rules.parking && before.pot > 0 && now.pot === 0) {
      sound('jackpot');
      showMoment({ icon: '💰', title: 'Jackpot geknackt!', text: `${before.pot} €` });
    }
  };

  const animate = (node) => {
    const { state, player } = ctx;
    const now = { pos: { ...state.pos }, money: { ...state.money }, owner: { ...state.owner }, houses: { ...state.houses }, jail: { ...state.jail }, pot: state.pot };
    const before = last;
    last = now;
    if (!before || calm()) return;
    let wait = 0;
    for (const id of state.order) if (before.pos[id] !== undefined && before.pos[id] !== now.pos[id]) wait = Math.max(wait, hop(node, id, before.pos[id], now.pos[id]) ?? 0);
    const cells = node.querySelectorAll('.sk-field');
    BOARD.forEach((f, i) => {
      if (before.owner[i] !== now.owner[i] && now.owner[i]) cells[i]?.classList.add('bought');
      if ((now.houses[i] ?? 0) > (before.houses[i] ?? 0)) cells[i]?.classList.add('built');
    });
    // Wer hat wem wie viel gezahlt? Gleich große Beträge gehören zusammen
    const changes = state.order.filter((id) => before.money[id] !== undefined && before.money[id] !== now.money[id])
      .map((id) => ({ id, diff: now.money[id] - before.money[id] }));
    const gains = changes.filter((c) => c.diff > 0);
    const deals = [];
    for (const lose of changes.filter((c) => c.diff < 0)) {
      const k = gains.findIndex((g) => g.diff === -lose.diff);
      deals.push({ from: lose.id, to: k < 0 ? null : gains.splice(k, 1)[0].id, amount: -lose.diff });
    }
    for (const gain of gains) deals.push({ from: null, to: gain.id, amount: gain.diff });
    if (deals.length) setTimeout(() => { ctx.sound('cash'); deals.forEach((deal, n) => pay(node, deal, n)); }, wait);
    setTimeout(() => highlights(before, now), wait);
  };

  // Besitzkarte eines Feldes mit Mieten
  const deed = (i) => {
    const { state, name } = ctx;
    const f = BOARD[i];
    const card = el('div', 'sk-card');
    const head = el('b', 'sk-head', nameOf(state, i));
    if (f.type === 'street') head.style.background = COLORS[f.group];
    card.append(head);
    if (!f.price) {
      card.append(el('p', '', f.amount ? `Zahle ${f.amount} €.` : ABOUT[f.type]));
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
    const [theme, emblem] = THEMES[state.rules.board] ?? THEMES[0];
    const node = el('div', `sk-board ${theme}`);
    // Damit lange Namen sauber getrennt werden
    node.lang = 'de';
    const turn = state.order[state.turn];
    BOARD.forEach((f, i) => {
      const owner = state.owner[i] ? player(state.owner[i]) : null;
      const side = i % 10 === 0 ? 'corner' : ['bottom', 'left', 'top', 'right'][Math.floor(i / 10)];
      const cell = el('button', `sk-field ${side} ${f.type}${selected === i ? ' selected' : ''}${state.mortgaged[i] ? ' pledged' : ''}`);
      cell.type = 'button';
      [cell.style.gridRow, cell.style.gridColumn] = place(i);
      if (f.type === 'street') {
        const houses = state.houses[i] ?? 0;
        const stripe = el('i', 'sk-stripe');
        if (houses === 5) stripe.append(picture('hotel', 'sk-hotel'));
        else for (let n = 0; n < houses; n++) stripe.append(picture('haus', 'sk-house'));
        if (houses) cell.classList.add('has-houses');
        stripe.style.background = COLORS[f.group];
        cell.append(stripe);
      }
      const label = el('span', 'sk-label');
      if (f.type !== 'street') label.append(el('span', 'sk-icon', ICONS[f.type]));
      label.append(el('span', 'sk-name', soft(nameOf(state, i))));
      if (f.price || f.amount) label.append(el('span', 'sk-price', `${f.price ?? f.amount} €`));
      cell.append(label);
      if (owner) {
        const mark = el('i', 'sk-owner');
        mark.style.background = owner.color;
        cell.append(mark);
        cell.classList.add('mine-of');
        cell.style.setProperty('--own', owner.color);
      }
      if (!state.over && state.pos[turn] === i) {
        cell.classList.add('here');
        cell.style.setProperty('--turn', player(turn)?.color ?? '#ffc53d');
      }
      const here = state.order.filter((id) => state.pos[id] === i);
      if (here.length) {
        const tokens = el('span', 'sk-tokens');
        tokens.append(...here.map((id) => {
          const token = figure(id, player(id));
          if (id === turn && !state.over) token.classList.add('active');
          return token;
        }));
        cell.append(tokens);
      }
      cell.setAttribute('aria-label', `${nameOf(state, i)}${owner ? `, gehört ${owner.name}` : ''}`);
      cell.onclick = () => { selected = selected === i ? null : i; draw(); };
      // Beim angetippten Feld leuchtet die ganze Farbgruppe mit
      if (selected !== null && f.type === 'street' && BOARD[selected].group === f.group) cell.classList.add('group');
      node.append(cell);
    });
    const middle = el('div', 'sk-middle');
    const head = el('div', 'sk-head-line');
    head.append(el('span', 'sk-emblem', emblem), el('b', 'sk-title', 'Monopoly'), el('span', 'sk-theme', BOARD_NAMES[state.rules.board]));
    const facts = [`Runde ${state.round}${state.rules.rounds ? `/${state.rules.rounds}` : ''}`];
    if (state.rules.parking) facts.push(`Jackpot ${state.pot} €`);
    head.append(el('small', '', facts.join(' · ')));
    middle.append(head, tray);
    if (state.card && selected === null) {
      const card = el('div', 'sk-card');
      card.append(el('b', '', state.card.title), el('p', '', state.card.text), el('small', '', name(state.card.by)));
      middle.append(card);
    } else {
      const shown = selected ?? state.buy ?? state.auction?.field ?? state.pos[turn] ?? 0;
      const card = deed(shown);
      const tools = manage(shown);
      if (tools.length) {
        const row = el('div', 'sk-tools');
        row.append(...tools);
        card.append(row);
      }
      if (selected !== null) {
        middle.classList.add('detail');
        card.append(act('✕ Schließen', () => { selected = null; draw(); }, 'sk-close'));
      }
      middle.append(card);
    }
    node.append(middle);
    return node;
  };

  // Eigene Grundstücke mit Bauen, Verkaufen, Hypothek
  /** Was ich mit einem eigenen Feld gerade tun darf, als Knöpfe. */
  const manage = (i) => {
    const { state, me, actors, send } = ctx;
    if (state.owner[i] !== me || !actors.includes(me) || !['roll', 'end', 'debt'].includes(state.phase)) return [];
    const { price } = BOARD[i];
    const open = state.phase !== 'debt';
    return [
      open && canBuild(state, me, i) && act(`🏠 Bauen ${houseCost(i)} €`, () => send({ type: 'build', field: i }), 'primary'),
      canSell(state, me, i) && act(`Haus weg +${houseCost(i) / 2} €`, () => send({ type: 'sell', field: i })),
      canMortgage(state, me, i) && act(`Beleihen +${price / 2} €`, () => send({ type: 'mortgage', field: i })),
      open && canRedeem(state, me, i) && act(`Auslösen ${redeemCost(i)} €`, () => send({ type: 'redeem', field: i })),
    ].filter(Boolean);
  };

  const estate = () => {
    const { state, me, actors, send } = ctx;
    const mine = BOARD.flatMap((f, i) => (state.owner[i] === me ? [i] : []));
    if (!mine.length) return null;
    const may = actors.includes(me) && state.phase === 'debt';
    const box = el('details', 'sk-estate');
    box.open = estateOpen || may;
    box.addEventListener('toggle', () => { estateOpen = box.open; });
    box.append(el('summary', '', `🏠 Mein Besitz (${mine.length})`));
    for (const i of mine) {
      const f = BOARD[i];
      const line = el('div', 'sk-row');
      const dot = el('i', 'sk-dot');
      dot.style.background = f.type === 'street' ? COLORS[f.group] : '#64748b';
      const houses = state.houses[i] ?? 0;
      line.append(dot, el('span', '', `${nameOf(state, i)}${houses === 5 ? ' 🏨' : ' ▪'.repeat(houses)}${state.mortgaged[i] ? ' (beliehen)' : ''}`));
      line.append(...manage(i));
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
    const table = board();
    const frame = el('div', `sk-frame${zoom ? ' zoomed' : ''}`);
    frame.append(table);
    const inside = !globalThis.innerWidth || globalThis.matchMedia?.('(min-width: 700px)').matches;
    stage.append(act(zoom ? '🔍 Ganzes Brett' : '🔍 Brett vergrößern', () => { zoom = !zoom; draw(); }, 'sk-zoom'), frame);
    animate(table);
    if (globalThis.ResizeObserver) new ResizeObserver(() => fit(table)).observe(table);
    // Vergrößert zur Figur hinscrollen, die dran ist
    if (zoom) frame.querySelector('.here')?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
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
    if (phase === 'debt' && state.debts.length) keep.append(el('p', 'goal', `${name(state.debts[0].who)} muss ${state.debts[0].amount} € aufbringen.`));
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
    // Auf großen Bildschirmen wird direkt auf dem Brett gespielt
    if (inside) table.querySelector('.sk-middle')?.append(bar);
    else keep.append(bar);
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
    if (rolled && !calm()) tray.animate?.([{ transform: 'translateY(-14px) rotate(-4deg)' }, { transform: 'translateY(4px) rotate(3deg)' }, { transform: 'none' }], { duration: 600 });
    if (rolled) { sound('roll'); selected = null; }
    seen = state.rollNo;
    draw();
    // Erst wenn die Würfel im Brett liegen, drehen sie sich sichtbar
    setTimeout(() => state.dice.forEach((value, k) => dice[k].show(value, rolled)), 40);
  };
});
