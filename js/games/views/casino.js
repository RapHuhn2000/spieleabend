// Casino: Walzenautomaten, Roulette und Blackjack mit eigenem Chip-Konto.
import { store } from '../../ui/dom.js';
import { calm } from '../../ui/settings.js';
import { showMoment } from '../../ui/moment.js';
import { el, standard } from './kit.js';
import { BANK_LIMIT, BETS, FREE_SPINS, MACHINES, MIN_BET, PAYS, RED, WHEEL, WILD, points } from '../logic/casino.js';

const BANK = 'spa-casino';
const TABLES = [['slot', '🎰 Automaten'], ['roulette', '🎡 Roulette'], ['jack', '🃏 Blackjack']];
const OUTSIDE = [['d1', '1–12'], ['d2', '13–24'], ['d3', '25–36'], ['low', '1–18'], ['even', 'Gerade'], ['red', 'Rot'], ['black', 'Schwarz'], ['odd', 'Ungerade'], ['high', '19–36']];
const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'D', 'K'];
const asset = (path) => new URL(`../../../assets/${path}.webp`, import.meta.url).href;
/** Gerendertes Walzensymbol; das Zeichen bleibt als Ersatztext. */
const symbol = (m, k) => {
  const node = el('img', 'cs-symbol');
  node.src = asset(`casino/m${m}-${k}`);
  node.alt = MACHINES[m].symbols[k];
  node.draggable = false;
  return node;
};
const colorOf = (n) => (n === 0 ? 'green' : RED.includes(n) ? 'red' : 'black');

const act = (label, run, className = '') => {
  const node = el('button', `btn ${className}`, label);
  node.type = 'button';
  node.onclick = run;
  return node;
};

export const casinoView = standard(() => {
  let ctx = null;
  let tab = 'slot';
  let machine = 0;
  let bet = MIN_BET;
  let chip = MIN_BET;
  let bets = {};
  let lastBets = {};
  let seen = null;
  let spinning = false;
  let loading = false;
  let timer = null;

  // ---------- Geräte, die beim Neuzeichnen stehen bleiben ----------
  const reels = Array.from({ length: 5 }, () => {
    const window_ = el('div', 'cs-reel');
    const strip = el('div', 'cs-strip');
    window_.append(strip);
    return { window_, strip, shown: [0, 1, 2], machine: -1 };
  });
  const cabinet = el('div', 'cs-reels');
  cabinet.append(...reels.map((r) => r.window_));

  const wheel = el('div', 'cs-wheel');
  const disc = el('div', 'cs-disc');
  const slice = 360 / WHEEL.length;
  const paint = { red: '#c4202f', black: '#17171c', green: '#0f8a43' };
  disc.style.background = `conic-gradient(from ${-slice / 2}deg, ${WHEEL.map((n, k) => `${paint[colorOf(n)]} ${k * slice}deg ${(k + 1) * slice}deg`).join(', ')})`;
  WHEEL.forEach((n, k) => {
    const number = el('span', 'cs-number', String(n));
    number.style.transform = `rotate(${k * slice}deg)`;
    disc.append(number);
  });
  const ball = el('div', 'cs-ball');
  ball.append(el('i'));
  const hub = el('b', 'cs-hub', '?');
  wheel.append(disc, ball, hub, el('span', 'cs-marker', '▼'));

  const banner = el('div', 'cs-banner');

  const fill = (reel, m, column) => {
    reel.strip.replaceChildren(...column.map((s) => {
      const cell = el('span', s === WILD ? 'wild' : '');
      cell.append(symbol(m, s));
      return cell;
    }));
  };
  const lever = el('div', 'cs-lever');
  lever.append(el('i'));

  /** Walzen laufen nacheinander aus, danach leuchten die Treffer. */
  const rollReels = (result) => {
    ctx.sound('reels');
    const { symbols } = MACHINES[result.machine];
    let longest = 0;
    lever.firstChild?.animate?.([{ transform: 'translateY(0)' }, { transform: 'translateY(5.5rem)' }, { transform: 'translateY(0)' }], { duration: 650, easing: 'ease-in-out' });
    reels.forEach((reel, x) => {
      const filler = Array.from({ length: 14 + x * 6 }, () => Math.floor(Math.random() * symbols.length));
      fill(reel, result.machine, [...result.grid[x], ...filler, ...reel.shown]);
      reel.shown = result.grid[x];
      reel.machine = result.machine;
      const distance = filler.length + 3;
      const duration = calm() ? 1 : 900 + x * 320;
      longest = Math.max(longest, duration);
      setTimeout(() => ctx.sound('stop'), duration);
      reel.strip.animate?.([{ transform: `translateY(calc(var(--cell) * -${distance}))` }, { transform: 'translateY(0)' }],
        { duration, easing: 'cubic-bezier(.2, .75, .25, 1.06)' });
    });
    return longest;
  };

  const rollWheel = (number) => {
    ctx.sound('wheel');
    const angle = WHEEL.indexOf(number) * slice;
    const duration = calm() ? 1 : 4200;
    hub.textContent = '…';
    hub.className = 'cs-hub';
    disc.style.transform = `rotate(${-angle}deg)`;
    disc.animate?.([{ transform: 'rotate(0deg)' }, { transform: `rotate(${360 * 5 - angle}deg)` }], { duration, easing: 'cubic-bezier(.15, .6, .2, 1)' });
    ball.animate?.([{ transform: 'rotate(0deg)' }, { transform: `rotate(${-360 * 8}deg)` }], { duration, easing: 'cubic-bezier(.2, .5, .25, 1)' });
    return duration;
  };

  const celebrate = (result) => {
    if (result.table === 'slot') {
      const cells = reels.map((r) => r.strip.children);
      for (const [x, y] of result.hits) cells[x][y]?.classList.add('hit');
    }
    if (result.table === 'roulette') {
      hub.textContent = String(result.number);
      hub.className = `cs-hub ${colorOf(result.number)}`;
    }
    const big = result.win >= result.bet * 5;
    const push = result.table === 'jack' && result.win === result.bet;
    banner.className = `cs-banner show ${result.win > result.bet ? (big ? 'big' : 'won') : ''}`;
    banner.textContent = result.free ? `🎁 ${FREE_SPINS} Freispiele!${result.win ? ` +${result.win}` : ''}`
      : push ? '🤝 Unentschieden – Einsatz zurück'
        : result.win ? (result.win < result.bet ? `${result.win} Chips zurück` : `${big ? '🎉 Großgewinn! ' : ''}+${result.win} Chips`) : 'Leider nichts';
    if (result.win > result.bet) ctx.sound(big ? 'jackpot' : 'coins');
    const blackjack = result.table === 'jack' && result.cards.length === 2 && points(result.cards) === 21 && result.win > result.bet;
    if (result.free) showMoment({ icon: '🎁', title: 'Freispiele!', text: `${FREE_SPINS} Drehungen geschenkt` });
    else if (blackjack) showMoment({ icon: '🃏', title: 'Blackjack!', text: `+${result.win} Chips` });
    else if (big) showMoment({ icon: '🎉', title: 'Großgewinn!', text: `+${result.win} Chips` });
    if (big && !calm() && globalThis.document?.body) {
      for (let k = 0; k < 24; k++) {
        const coin = el('img', 'cs-coin');
        coin.src = asset('fig/muenze');
        coin.alt = '';
        coin.style.left = `${Math.random() * 100}vw`;
        coin.style.animationDelay = `${Math.random() * 0.8}s`;
        document.body.append(coin);
        setTimeout(() => coin.remove(), 3200);
      }
    }
  };

  const betRow = (label, current, set, cash) => {
    const row = el('div', 'cs-bets');
    row.append(el('span', '', label));
    for (const value of BETS) {
      const node = act(String(value), () => { set(value); draw(); }, `cs-chip c${value}${current === value ? ' on' : ''}`);
      node.disabled = value > cash;
      row.append(node);
    }
    return row;
  };

  const slotTable = (box, cash, open) => {
    const { state, me, send } = ctx;
    const free = state.free[me];
    if (free) machine = free.machine;
    const picker = el('div', 'cs-picker');
    MACHINES.forEach((m, k) => {
      const node = act(`${m.emoji} ${m.name}`, () => { machine = k; banner.className = 'cs-banner'; draw(); }, k === machine ? 'primary' : '');
      node.disabled = !!free || spinning;
      picker.append(node);
    });
    const { symbols } = MACHINES[machine];
    for (const reel of reels) {
      if (reel.machine !== machine) {
        reel.machine = machine;
        reel.shown = [0, 1, 2].map(() => Math.floor(Math.random() * symbols.length));
        fill(reel, machine, reel.shown);
      }
    }
    const frame = el('div', `cs-machine m${machine}`);
    frame.append(el('div', 'cs-marquee', `${MACHINES[machine].emoji} ${MACHINES[machine].name}`), cabinet, banner, lever);
    lever.onclick = () => go.click();
    box.append(picker, frame);
    if (!free) box.append(betRow('Einsatz', bet, (v) => { bet = v; }, cash));
    const go = act(free ? `🎁 Freispiel drehen (noch ${free.n})` : '🎰 Drehen', () => send(free ? { type: 'slot' } : { type: 'slot', machine, bet }), 'primary big cs-go');
    go.disabled = !open || spinning || (!free && bet > cash);
    box.append(go);
    const table = el('details', 'cs-paytable');
    table.append(el('summary', '', 'Gewinntabelle (3 · 4 · 5 Gleiche, mal Einsatz)'));
    symbols.forEach((_, k) => {
      const row = el('div', 'cs-payrow');
      row.append(symbol(machine, k), el('span', '', PAYS[k].map((p) => `×${Math.round(p * MACHINES[machine].rate * 10) / 10}`).join('  ·  ')));
      table.append(row);
    });
    table.append(el('p', '', MACHINES[machine].free ? `${symbols[WILD]} ersetzt alles; 3 davon irgendwo geben ${FREE_SPINS} Freispiele.` : `${symbols[WILD]} ersetzt jedes Symbol.`));
    box.append(table);
  };

  const rouletteTable = (box, cash, open) => {
    const { send } = ctx;
    const total = Object.values(bets).reduce((a, b) => a + b, 0);
    const top = el('div', 'cs-roulette');
    const side = el('div', 'cs-side');
    side.append(wheel, banner);
    const felt = el('div', 'cs-felt');
    const field = (key, label, className) => {
      const node = el('button', `cs-field ${className}`, label);
      node.type = 'button';
      if (bets[key]) node.append(el('i', 'cs-stack', String(bets[key])));
      node.disabled = !open || spinning;
      node.onclick = () => {
        if (total + chip > cash) return;
        bets[key] = (bets[key] ?? 0) + chip;
        ctx.sound('card');
        draw();
      };
      return node;
    };
    const numbers = el('div', 'cs-numbers');
    numbers.append(field('n0', '0', 'green zero'));
    for (let n = 1; n <= 36; n++) {
      const node = field(`n${n}`, String(n), colorOf(n));
      node.style.gridColumn = String(Math.ceil(n / 3) + 1);
      node.style.gridRow = String(3 - ((n - 1) % 3));
      numbers.append(node);
    }
    [3, 2, 1].forEach((c, row) => {
      const node = field(`c${c}`, '2:1', 'column');
      node.style.gridColumn = '14';
      node.style.gridRow = String(row + 1);
      numbers.append(node);
    });
    const outside = el('div', 'cs-outside');
    for (const [key, label] of OUTSIDE) outside.append(field(key, label, key));
    felt.append(numbers, outside);
    top.append(side, felt);
    box.append(top, betRow('Jeton', chip, (v) => { chip = v; }, cash));
    const bar = el('div', 'cs-bar');
    const go = act(total ? `🎡 Drehen (${total} Chips)` : '🎡 Erst Jetons legen', () => { lastBets = { ...bets }; send({ type: 'roulette', bets }); bets = {}; }, 'primary big');
    go.disabled = !open || spinning || !total || total > cash;
    const again = act('↺ Wie eben', () => { bets = { ...lastBets }; draw(); });
    again.disabled = spinning || !Object.keys(lastBets).length || Object.values(lastBets).reduce((a, b) => a + b, 0) > cash;
    const clear = act('✕ Abräumen', () => { bets = {}; draw(); });
    clear.disabled = !total;
    bar.append(go, again, clear);
    box.append(bar);
  };

  const cards = (list, hidden, fresh) => {
    const row = el('div', 'cs-cards');
    list.forEach((c, k) => {
      const node = el('div', `cs-card${c.s === 1 || c.s === 2 ? ' redsuit' : ''}${fresh ? ' deal' : ''}`);
      node.style.animationDelay = `${k * 0.18}s`;
      node.append(el('b', '', RANKS[c.r - 1]), el('span', '', SUITS[c.s]));
      row.append(node);
    });
    if (hidden) row.append(el('div', `cs-card back${fresh ? ' deal' : ''}`));
    return row;
  };

  const jackTable = (box, cash, open) => {
    const { state, me, send } = ctx;
    const hand = state.hand[me];
    const last = state.last[me]?.table === 'jack' ? state.last[me] : null;
    const shown = hand ?? last;
    const felt = el('div', 'cs-felt cs-jack');
    if (shown) {
      felt.append(el('small', '', hand ? 'Bank' : `Bank · ${points(shown.dealer)}`), cards(shown.dealer, !!hand, !hand),
        banner, el('small', '', `Du · ${points(shown.cards)}`), cards(shown.cards, false, false));
    } else felt.append(el('p', '', 'Näher an 21 als die Bank, ohne drüber zu kommen.'), banner);
    box.append(felt);
    const bar = el('div', 'cs-bar');
    if (hand) {
      const double = act('Verdoppeln', () => send({ type: 'double' }));
      double.disabled = hand.cards.length !== 2 || cash < hand.bet;
      bar.append(act('➕ Karte', () => send({ type: 'hit' }), 'primary big'), act('✋ Bleiben', () => send({ type: 'stand' }), 'big'), double);
    } else {
      box.append(betRow('Einsatz', bet, (v) => { bet = v; }, cash));
      const go = act('🃏 Geben', () => send({ type: 'deal', bet }), 'primary big');
      go.disabled = !open || spinning || bet > cash;
      bar.append(go);
    }
    box.append(bar);
  };

  function draw() {
    const { state, me, stage, keep, actors } = ctx;
    stage.replaceChildren();
    keep.replaceChildren();
    if (!state.order.includes(me)) { stage.append(el('p', '', '🎰 Die anderen spielen – hier siehst du die Kontostände.')); return; }
    const cash = state.chips[me];
    const open = actors.includes(me);
    if (bet > cash) bet = BETS.findLast((v) => v <= cash) ?? MIN_BET;
    const head = el('div', 'cs-head');
    const tabs = el('div', 'cs-tabs');
    for (const [key, label] of TABLES) {
      const node = act(label, () => { tab = key; banner.className = 'cs-banner'; draw(); }, tab === key ? 'primary' : '');
      node.disabled = spinning || (!!state.hand[me] && key !== 'jack') || (!!state.free[me] && key !== 'slot');
      tabs.append(node);
    }
    // Während es sich dreht, wird der Gewinn noch nicht verraten
    const hidden = spinning ? state.last[me]?.win ?? 0 : 0;
    head.append(tabs, el('div', 'cs-account', `${state.rules.bank ? '🏦 Konto' : '🪙 Chips'}: ${cash - hidden} · ${state.left[me]} Spiele übrig`));
    const box = el('div', 'cs-room');
    box.append(head);
    if (!open && !spinning) box.append(el('p', 'goal', 'Für dich ist Feierabend – warte auf die anderen.'));
    ({ slot: slotTable, roulette: rouletteTable, jack: jackTable })[tab](box, cash - hidden, open);
    stage.append(box);
  }

  const render = (data) => {
    ctx = data;
    const { state, me, send } = ctx;
    const playing = state.order.includes(me);
    if (playing && state.rules.bank && !state.loaded[me] && state.left[me] === state.rules.plays) {
      // Einmal das gespeicherte Konto anmelden
      const saved = store.get('localStorage', BANK);
      if (!loading) {
        loading = true;
        setTimeout(() => send({ type: 'load', chips: Number.isInteger(saved) ? Math.min(Math.max(saved, 0), BANK_LIMIT) : state.rules.chips }), 0);
      }
    } else if (playing && state.rules.bank && (state.loaded[me] || state.left[me] < state.rules.plays)) {
      store.set('localStorage', BANK, state.chips[me]);
    }
    const result = state.last[me];
    const fresh = seen !== null && result && result.n !== seen;
    seen = result?.n ?? 0;
    let wait = 0;
    if (fresh) {
      tab = result.table;
      banner.className = 'cs-banner';
      banner.textContent = '';
      if (result.table === 'slot') { machine = result.machine; wait = rollReels(result); }
      else if (result.table === 'roulette') wait = rollWheel(result.number);
      else wait = calm() ? 1 : 700;
      spinning = true;
    }
    draw();
    if (fresh) {
      clearTimeout(timer);
      timer = setTimeout(() => { spinning = false; celebrate(result); draw(); render.self.flush?.(); }, wait + 60);
    }
  };
  render.busy = () => spinning;
  render.destroy = () => clearTimeout(timer);
  render.self = render;
  return render;
});
