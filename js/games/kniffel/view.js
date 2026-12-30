// Kniffel-Oberfläche: fünf Würfel zum Festhalten und der Spielblock.
import { tagged } from '../../ui/dom.js';
import { el } from '../../ui/dom.js';
import { createDie } from '../../ui/die.js';
import { CATEGORIES_OF_SHEET, score, totals } from './logic.js';

export default function mount(root, api) {
  const status = el('p', 'status');
  status.setAttribute('aria-live', 'polite');
  const stage = el('div', 'stage');
  const row = el('div', 'dice');
  const dice = [0, 1, 2, 3, 4].map((i) => {
    const die = createDie();
    const button = el('button', 'holder');
    button.type = 'button';
    button.append(die.node, el('span', 'holdtag', 'HALTEN'));
    button.onclick = () => api.send({ type: 'hold', die: i });
    row.append(button);
    return { die, button };
  });
  stage.append(row);
  const info = el('p', 'goal');
  const roll = el('button', 'btn primary big', 'Würfeln');
  roll.onclick = () => api.send({ type: 'roll' });
  const controls = el('div', 'controls');
  controls.append(roll);
  const sheet = el('div', 'sheet');
  const table = el('table');
  sheet.append(table);
  root.append(status, stage, info, controls, sheet);

  let rollNo = null;
  let wasOver = null;

  function update({ state, players, me, isHost }) {
    const player = (id) => players.find((p) => p.id === id);
    const name = (id) => tagged(player(id));
    const turn = state.over ? null : state.order[state.turn];
    const offline = turn && player(turn)?.online === false;
    const mine = turn === me || (isHost && offline);
    const fresh = rollNo !== null && state.rollNo !== rollNo;

    dice.forEach(({ die, button }, i) => {
      if (state.rolls) die.show(state.dice[i], fresh && state.rolled.includes(i));
      button.classList.toggle('held', state.held[i]);
      button.disabled = !mine || state.rolls === 0 || state.rolls >= 3;
      button.setAttribute('aria-pressed', state.held[i]);
      button.setAttribute('aria-label', `Würfel ${i + 1}: ${state.rolls ? state.dice[i] : 'noch nicht gewürfelt'}`);
    });
    if (fresh) {
      api.sound('roll');
      if (score('kn', state.dice)) api.win();
    }

    roll.hidden = state.over;
    roll.disabled = !mine || state.rolls >= 3;
    info.textContent = state.over ? ''
      : state.rolls === 0 ? (state.last ? `${name(state.last.by)}: ${state.last.points} Punkte bei „${CATEGORIES_OF_SHEET.find(([k]) => k === state.last.cat)[1]}“.` : 'Los geht’s: würfeln!')
        : state.rolls < 3 ? `Noch ${3 - state.rolls} Würfe. Tippe Würfel an, um sie zu halten, oder trag ein.`
          : 'Jetzt ein Feld antippen.';

    if (state.over) {
      const best = Math.max(...state.order.map((id) => totals(state.sheets[id]).total));
      const winners = state.order.filter((id) => totals(state.sheets[id]).total === best);
      status.textContent = winners.length > 1 ? `🤝 Gleichstand: ${winners.map(name).join(' & ')}` : `🏆 ${name(winners[0])} gewinnt!`;
      if (wasOver === false) api.win();
    } else {
      status.textContent = turn === me ? 'Du bist dran!' : `${name(turn)} ist dran${offline ? ' (offline)' : ''}`;
    }
    status.classList.toggle('mine', turn === me);

    const head = el('tr');
    head.append(el('th', '', 'Feld'), ...state.order.map((id) => el('th', id === turn ? 'now' : '', name(id))));
    const line = (label, cell, className = '') => {
      const tr = el('tr', className);
      tr.append(el('th', '', label), ...state.order.map(cell));
      return tr;
    };
    const sum = (label, key) => line(label, (id) => el('td', id === turn ? 'now' : '', String(totals(state.sheets[id])[key])), 'sum');
    const category = ([key, label]) => line(label, (id) => {
      const value = state.sheets[id].scores[key];
      const td = el('td', id === turn ? 'now' : '');
      if (value !== undefined) td.textContent = value;
      else if (id === turn && mine && state.rolls > 0) {
        const points = score(key, state.dice);
        const pick = el('button', points ? 'pickscore' : 'pickscore zero', String(points));
        pick.setAttribute('aria-label', `${label}: ${points} Punkte eintragen`);
        pick.onclick = () => api.send({ type: 'enter', cat: key });
        td.append(pick);
      }
      return td;
    });
    const x = sheet.scrollLeft;
    table.replaceChildren(
      head,
      ...CATEGORIES_OF_SHEET.slice(0, 6).map(category),
      sum('Summe oben (ab 63)', 'upper'),
      sum('Bonus', 'bonus'),
      ...CATEGORIES_OF_SHEET.slice(6).map(category),
      sum('Extra-Kniffel', 'extra'),
      sum('GESAMT', 'total'),
    );
    sheet.scrollLeft = x;

    rollNo = state.rollNo;
    wasOver = state.over;
  }

  return { update, destroy: () => root.replaceChildren() };
}
