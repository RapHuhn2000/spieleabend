// Brett und Figuren von „Mensch ärgere dich nicht“ (nur Darstellung).
import { badge, tagged } from '../../ui/dom.js';
import { el } from '../../ui/dom.js';
import { createDie } from '../../ui/die.js';
import { HOME, TRACK_LENGTH, fieldOf } from './logic.js';

const SVG = 'http://www.w3.org/2000/svg';
const SEAT_COLORS = ['#e53950', '#2f7ae5', '#2eab57', '#f2bd1d'];
// Koordinaten im 11×11-Raster: [Spalte, Zeile]
const TRACK = [
  [0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [4, 3], [4, 2], [4, 1], [4, 0], [5, 0],
  [6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [7, 4], [8, 4], [9, 4], [10, 4], [10, 5],
  [10, 6], [9, 6], [8, 6], [7, 6], [6, 6], [6, 7], [6, 8], [6, 9], [6, 10], [5, 10],
  [4, 10], [4, 9], [4, 8], [4, 7], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6], [0, 5],
];
const GOALS = [
  [[1, 5], [2, 5], [3, 5], [4, 5]],
  [[5, 1], [5, 2], [5, 3], [5, 4]],
  [[9, 5], [8, 5], [7, 5], [6, 5]],
  [[5, 9], [5, 8], [5, 7], [5, 6]],
];
const HOMES = [
  [[0, 0], [1, 0], [0, 1], [1, 1]],
  [[9, 0], [10, 0], [9, 1], [10, 1]],
  [[9, 9], [10, 9], [9, 10], [10, 10]],
  [[0, 9], [1, 9], [0, 10], [1, 10]],
];
const xy = ([col, row]) => [30 + col * 50, 30 + row * 50];

const svg = (tag, attrs = {}) => {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
};

function drawBoard() {
  const root = svg('svg', { viewBox: '0 0 560 560', class: 'maedn', role: 'img', 'aria-label': 'Spielbrett' });
  root.append(svg('rect', { x: 0, y: 0, width: 560, height: 560, rx: 26, class: 'wood' }));
  root.append(svg('polyline', { points: [...TRACK, TRACK[0]].map((p) => xy(p).join(',')).join(' '), class: 'path' }));
  const field = (point, fill, extra = '') => {
    const [cx, cy] = xy(point);
    const circle = svg('circle', { cx, cy, r: 21, class: `spot ${extra}` });
    if (fill) circle.style.fill = fill;
    root.append(circle);
    return [cx, cy];
  };
  TRACK.forEach((point, i) => {
    const start = i % 10 === 0 ? i / 10 : null;
    const [cx, cy] = field(point, start === null ? null : SEAT_COLORS[start]);
    if (start !== null) {
      const mark = svg('text', { x: cx, y: cy + 7, class: 'startmark' });
      mark.textContent = 'A';
      root.append(mark);
    }
  });
  GOALS.forEach((goal, seat) => goal.forEach((point) => field(point, SEAT_COLORS[seat], 'goal')));
  HOMES.forEach((home, seat) => home.forEach((point) => field(point, SEAT_COLORS[seat], 'home')));
  return root;
}

// Klassische Holzfigur als Zeichnung: auch klein klar zu erkennen
function createPiece(color) {
  const group = svg('g', { class: 'piece' });
  const body = svg('g', { class: 'kegel' });
  const foot = svg('path', { d: 'M -6 -5 C -6 3 -15 10 -15 16 C -15 23 15 23 15 16 C 15 10 6 3 6 -5 Z' });
  const head = svg('circle', { cx: 0, cy: -12, r: 9.5 });
  for (const part of [foot, head]) part.style.fill = color;
  const shape = svg('g', { transform: 'scale(0.78)' });
  body.append(shape);
  shape.append(foot, head, svg('ellipse', { cx: -3.5, cy: -15, rx: 3, ry: 2.2, class: 'glanz' }), svg('path', { d: 'M -8 12 Q -6 6 -3 2', class: 'glanz strich' }));
  group.append(svg('circle', { r: 24, class: 'halo' }), body);
  return group;
}

export default function mount(root, api) {
  const status = el('p', 'status');
  status.setAttribute('aria-live', 'polite');
  const board = drawBoard();
  const die = createDie();
  const button = el('button', 'btn primary big', 'Würfeln');
  const hint = el('p', 'goal');
  const side = el('div', 'controls items-center');
  side.append(die.node, button);
  const table = el('ul', 'scores');
  root.append(status, board, side, hint, table);
  button.onclick = () => api.send({ type: 'roll' });

  const pieces = new Map(); // "id:index" -> { node, pos, timer }
  let seq = null;
  let wasOver = null;
  let data = null;

  const place = (node, seat, pos, index) => {
    const point = pos === HOME ? HOMES[seat][index] : pos >= TRACK_LENGTH ? GOALS[seat][pos - TRACK_LENGTH] : TRACK[fieldOf(seat, pos)];
    const [x, y] = xy(point);
    node.style.transform = `translate(${x}px, ${y}px)`;
  };

  /** Läuft Feld für Feld; der Endstand steht fest, auch wenn der Tab im Hintergrund ist. */
  function moveTo(piece, seat, pos, index) {
    clearTimeout(piece.timer);
    const from = piece.pos;
    piece.pos = pos;
    if (from === null || from === HOME || pos === HOME || pos <= from) {
      if (from !== null && from !== HOME && pos === HOME) {
        piece.node.classList.add('kicked');
        piece.timer = setTimeout(() => piece.node.classList.remove('kicked'), 900);
      }
      place(piece.node, seat, pos, index);
      return;
    }
    let at = from;
    const step = () => {
      at += 1;
      place(piece.node, seat, at, index);
      if (at < pos) piece.timer = setTimeout(step, 170);
    };
    step();
  }

  function choose(id, index) {
    const state = data.state;
    const turn = state.order[state.turn];
    const offline = data.players.find((p) => p.id === turn)?.online === false;
    if (id !== turn || (turn !== data.me && !(data.isHost && offline))) return;
    if (state.phase === 'move' && state.legal.includes(index)) api.send({ type: 'piece', index });
  }

  function update(next) {
    data = next;
    const { state, players, me } = next;
    const name = (id) => tagged(players.find((p) => p.id === id));
    const turn = state.over ? null : state.order[state.turn];
    const offline = turn && players.find((p) => p.id === turn)?.online === false;
    const mine = turn === me || (next.isHost && offline);
    const changed = seq !== null && state.seq !== seq;

    if (state.die) die.show(state.die, changed && state.last?.type === 'roll');
    if (changed && state.last?.type === 'roll') api.sound('roll');
    if (changed && state.last?.type === 'piece') api.sound(state.last.captured.length ? 'error' : 'card');

    for (const id of state.order) {
      const seat = state.seats[id];
      state.pieces[id].forEach((pos, index) => {
        const key = `${id}:${index}`;
        let piece = pieces.get(key);
        if (!piece) {
          piece = { node: createPiece(SEAT_COLORS[seat]), pos: null, timer: 0 };
          piece.node.onclick = () => choose(id, index);
          piece.node.onkeydown = (e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(id, index); }
          };
          pieces.set(key, piece);
          board.append(piece.node);
        }
        if (piece.pos !== pos) moveTo(piece, seat, pos, index);
        const movable = id === turn && mine && state.phase === 'move' && state.legal.includes(index);
        piece.node.classList.toggle('movable', movable);
        piece.node.setAttribute('tabindex', movable ? '0' : '-1');
        piece.node.setAttribute('aria-label', `Figur ${index + 1} von ${name(id)}`);
        if (movable) board.append(piece.node); // nach oben, damit antippbar
      });
    }
    for (const [key, piece] of pieces) {
      if (!state.order.includes(key.split(':')[0])) { piece.node.remove(); pieces.delete(key); }
    }

    if (state.over) {
      status.textContent = `🏆 ${name(state.winner)} gewinnt!`;
      if (wasOver === false) api.win();
    } else {
      status.textContent = turn === me ? 'Du bist dran!' : `${name(turn)} ist dran${offline ? ' (offline)' : ''}`;
    }
    status.classList.toggle('mine', turn === me);
    button.hidden = state.over;
    button.disabled = !mine || state.phase !== 'roll';
    button.textContent = turn !== me && mine ? `Für ${name(turn)} würfeln` : 'Würfeln';

    const last = state.last;
    hint.textContent = state.over ? ''
      : state.phase === 'move' ? `${mine ? 'Tippe auf eine leuchtende Figur' : `${name(turn)} wählt eine Figur`} – ${state.die} Augen.`
        : last?.captured?.length ? `💥 ${name(last.by)} hat ${last.captured.map(name).join(' & ')} rausgeworfen!`
          : last?.type === 'roll' && state.tries ? `${name(turn)}: noch ${3 - state.tries} Versuch(e) für eine 6.`
            : last?.type === 'roll' ? `${name(last.by)} würfelte ${last.die} – kein Zug möglich.`
              : last?.die === 6 ? 'Eine 6: nochmal würfeln!' : '';

    table.replaceChildren(...state.order.map((id) => {
      const row = el('li', id === turn ? 'active' : '');
      row.style.setProperty('--c', SEAT_COLORS[state.seats[id]]);
      const done = state.pieces[id].filter((p) => p >= TRACK_LENGTH).length;
      const who = el('span', '');
      const seat = players.find((p) => p.id === id);
      who.append(badge(seat), seat?.name ?? 'Weg');
      row.append(who, el('b', '', `${done}/4 im Ziel`));
      return row;
    }));

    seq = state.seq;
    wasOver = state.over;
  }

  return {
    update,
    destroy() {
      for (const piece of pieces.values()) clearTimeout(piece.timer);
      root.replaceChildren();
    },
  };
}
