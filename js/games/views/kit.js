// Gemeinsamer Rahmen für Spielansichten: Status, Spielfläche, Knöpfe, Punktestand.
import { badge, tagged } from '../../ui/dom.js';
import { el } from '../../ui/dom.js';
import { motion } from '../../ui/motion.js';
import { showcase } from '../../ui/showcase.js';

const SUITS = ['♣', '♠', '♥', '♦'];

export { el };

export function svg(tag, attrs = {}) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

/** Französisches Blatt: { s: 0..3 (♣♠♥♦), r: 'A', '10', 'J' ... } */
export function playingCard(card, { onClick, disabled, selected, back } = {}) {
  const node = el(onClick ? 'button' : 'div', 'pcard');
  if (onClick) {
    node.type = 'button';
    node.onclick = onClick;
    node.disabled = !!disabled;
  }
  if (back) {
    node.classList.add('back');
    node.textContent = '✦';
    return node;
  }
  if (card.s >= 2) node.classList.add('red');
  if (selected) node.classList.add('selected');
  if (card.s === null) node.classList.add('joker');
  const rank = card.s === null ? '★' : { J: 'B', Q: 'D' }[card.r] ?? card.r;
  node.append(el('b', '', rank), el('span', '', card.s === null ? 'Joker' : SUITS[card.s]));
  node.setAttribute('aria-label', card.s === null ? 'Joker' : `${SUITS[card.s]} ${rank}`);
  return node;
}

/** Raster aus antippbaren Feldern. cell(x, y) -> { text, className, onClick, label } */
export function grid(cols, rows, cell, className = '') {
  const node = el('div', `tiles ${className}`);
  node.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const info = cell(x, y);
      const item = el(info.onClick ? 'button' : 'div', `tile ${info.className ?? ''}`, info.text ?? '');
      if (info.onClick) { item.type = 'button'; item.onclick = info.onClick; }
      if (info.label) item.setAttribute('aria-label', info.label);
      node.append(item);
    }
  }
  return node;
}

/**
 * build(parts) wird einmal beim Start aufgerufen und liefert paint(ctx).
 * paint läuft nur, wenn sich der Spielstand ändert – Eingabefelder bleiben so erhalten.
 */
export function standard(build) {
  return function mount(root, api) {
    const status = el('p', 'status');
    status.setAttribute('aria-live', 'polite');
    const info = el('p', 'goal');
    // table bleibt beim Neuzeichnen stehen (Würfel), stage wird neu aufgebaut
    const table = el('div', 'stage tray');
    table.hidden = true;
    const stage = el('div', 'stage');
    const keep = el('div', 'keep');
    const controls = el('div', 'controls');
    const scores = el('ul', 'scores');
    root.append(status, info, table, stage, keep, controls, scores);
    const paint = build({ table, stage, keep, controls, api });
    const moving = motion(root);
    const reveal = showcase();

    let last = '';
    let message = null;
    let wasOver = null;
    let wasMine = false;

    // Auf breiten Bildschirmen steht die Spielerliste unter dem Chat, der Tisch bekommt den Platz
    const wide = globalThis.matchMedia?.('(min-width: 1024px)');
    const settle = () => {
      const side = wide?.matches && !globalThis.document?.body?.matches?.('.tv, .screen') ? globalThis.document?.querySelector?.('#room .side') : null;
      const place = side ?? root;
      if (scores.parentNode !== place) place.append(scores);
    };
    wide?.addEventListener?.('change', settle);

    let pending = null;
    paint.flush = () => {
      const data = pending;
      pending = null;
      if (data) update(data);
    };

    function update(data) {
      // Die Ansicht kann das Neuzeichnen kurz aufhalten (z. B. beim Ziehen einer Karte)
      if (paint.busy?.()) { pending = data; return; }
      pending = null;
      const key = JSON.stringify([data.state, data.actors, data.players.map((p) => [p.id, p.name, p.online])]);
      if (key === last) return;
      last = key;
      const { state, players, me, isHost, actors } = data;
      const player = (id) => players.find((p) => p.id === id);
      const name = (id) => tagged(player(id));
      const text = (value) => String(value ?? '').replace(/\{(p\d+)\}/g, (_, id) => name(id));
      const mine = !state.over && actors.includes(me);
      const button = (label, move, className = '') => {
        const node = el('button', `btn ${className}`, label);
        node.type = 'button';
        node.onclick = () => (typeof move === 'function' ? move() : api.send(move));
        controls.append(node);
        return node;
      };

      if (state.over) {
        status.textContent = state.winners.length === 0 ? '🤝 Unentschieden'
          : state.winners.length === 1 ? `🏆 ${name(state.winners[0])} gewinnt!`
            : `🏆 ${state.winners.map(name).join(' & ')} gewinnen!`;
        if (wasOver === false) api.win();
      } else if (mine) {
        status.textContent = 'Du bist dran!';
        if (!wasMine && wasOver !== null) api.sound('turn');
      } else {
        status.textContent = actors.length === 0 ? '…' : actors.length <= 3 ? `${actors.map(name).join(', ')} ist dran` : `Warten auf ${actors.length} Personen`;
      }
      status.classList.toggle('mine', mine);
      info.textContent = text(state.msg);
      if (message !== null && state.msg !== message) api.sound('card');

      moving.capture();
      stage.replaceChildren();
      controls.replaceChildren();
      paint({ state, me, players, isHost, actors, mine, name, player, text, button, send: api.send, sound: api.sound, stage, keep, controls });
      stage.hidden = !stage.childElementCount;

      const offline = actors.filter((id) => player(id)?.online === false);
      if (isHost && !state.over && offline.length) button(`Für ${offline.map(name).join(', ')} weiterspielen`, () => api.skip());

      settle();
      // Pokertisch zeigt die Mitspieler schon selbst
      scores.hidden = !!stage.querySelector?.('.seats');

      const ids = Object.keys(state.tally ?? {});
      scores.replaceChildren(...state.order.filter((id) => ids.includes(id)).map((id) => {
        const row = el('li', actors.includes(id) && !state.over ? 'active' : '');
        row.style.setProperty('--c', player(id)?.color ?? '#888');
        const who = el('span', '');
        who.append(badge(player(id)), player(id)?.name ?? 'Weg');
        row.append(who, el('b', '', text(state.tally[id])));
        return row;
      }));

      if (message !== null && state.msg !== message) info.animate([{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { duration: 300 });
      moving.play();
      reveal.update(state.show, { face: paint.face ?? ((card) => playingCard(card)), name, text });
      message = state.msg;
      wasOver = state.over;
      wasMine = mine;
    }

    return { update, destroy: () => { reveal.close(); paint.destroy?.(); wide?.removeEventListener?.('change', settle); scores.remove?.(); root.replaceChildren(); } };
  };
}
