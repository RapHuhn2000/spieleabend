// Ansicht der Knallkiste: Spielfeld, Figuren und Steuerung für Finger und Tastatur.
import { standard, el } from './kit.js';
import { W, H } from '../logic/knall.js';

const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
import { sprite } from '../../ui/figures.js';

const ITEMS = { bombe: '💣', feuer: '🔥', tempo: '👟' };

const place = (node, x, y) => {
  node.style.left = `${(x / W) * 100}%`;
  node.style.top = `${(y / H) * 100}%`;
};

export const knallView = standard(({ keep, api }) => {
  const field = el('div', 'knall');
  const cells = Array.from({ length: W * H }, () => el('i'));
  const sprites = el('div', 'sprites');
  const grid = el('div', 'grund');
  grid.append(...cells);
  field.append(grid, sprites);

  let held = null;
  const steer = (d) => { if (d !== held) { held = d; api.send({ type: 'dir', d }); } };
  const boom = () => api.send({ type: 'bomb' });

  const pad = el('div', 'steuer');
  const cross = el('div', 'kreuz');
  for (const [d, label] of [['up', '▲'], ['left', '◀'], ['right', '▶'], ['down', '▼']]) {
    const key = el('button', `taste ${d}`, label);
    key.type = 'button';
    key.setAttribute('aria-label', d);
    key.onpointerdown = (event) => { event.preventDefault(); key.releasePointerCapture?.(event.pointerId); steer(d); };
    key.onpointerup = key.onpointercancel = key.onpointerleave = () => { if (held === d) steer(null); };
    cross.append(key);
  }
  const bomb = el('button', 'taste bombe', '💣');
  bomb.type = 'button';
  bomb.setAttribute('aria-label', 'Bombe legen');
  bomb.onpointerdown = (event) => { event.preventDefault(); boom(); };
  pad.append(cross, bomb);
  keep.append(field, pad, el('p', 'caption', 'Pfeile oder WASD laufen · Leertaste legt eine Bombe'));

  const typing = (event) => event.target.closest?.('input, textarea');
  const down = (event) => {
    if (typing(event) || pad.hidden || !field.isConnected) return;
    const d = KEYS[event.key];
    if (d) { event.preventDefault(); steer(d); } else if (event.key === ' ') { event.preventDefault(); if (!event.repeat) boom(); }
  };
  const up = (event) => { if (KEYS[event.key] === held) steer(null); };
  addEventListener('keydown', down);
  addEventListener('keyup', up);

  const men = new Map();
  let items = [];
  const paint = ({ state, me, player }) => {
    pad.hidden = state.over || !state.men[me];
    state.cells.forEach((c, i) => {
      const kind = state.flames.some((f) => f.y * W + f.x === i) ? 'feuer' : c === '#' ? 'mauer' : c === 'x' ? 'kiste' : '';
      if (cells[i].className !== kind) cells[i].className = kind;
      const icon = ITEMS[state.items[i]] ?? '';
      if (cells[i].textContent !== icon) cells[i].textContent = icon;
    });
    for (const [id, man] of Object.entries(state.men)) {
      let node = men.get(id);
      if (!node) {
        node = el('div', 'figur', player(id)?.avatar ?? '🙂');
        men.set(id, node);
        sprites.append(node);
      }
      node.style.background = player(id)?.color ?? '#fff';
      node.style.transitionDuration = `${man.delay * 100}ms`;
      node.classList.toggle('tot', !man.alive);
      node.classList.toggle('ich', id === me);
      place(node, man.x, man.y);
    }
    for (const [id, node] of men) if (!state.men[id]) { node.remove(); men.delete(id); }
    for (const node of items) node.remove();
    items = state.bombs.map((b) => {
      const node = el('div', 'bombchen');
      node.append(sprite('bombe'));
      place(node, b.x, b.y);
      sprites.append(node);
      return node;
    });
  };
  paint.destroy = () => {
    removeEventListener('keydown', down);
    removeEventListener('keyup', up);
  };
  return paint;
});
