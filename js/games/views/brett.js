// Ansichten der Brettspiele.
import { el, grid, standard, svg } from './kit.js';
import { checker, chessPiece, pegName, sprite, stoneName, svgSprite } from '../../ui/figures.js';
import { createDie } from '../../ui/die.js';
import { viergewinnt as vg, kaesekaestchen as kk, leiterspiel as lt, muehle as mu, dame as da, schach as sc, halma as ha, schiffe as sf } from '../logic/brett.js';

const color = (player, id) => player(id)?.color ?? '#888';

export const viergewinntView = standard(() => ({ state, mine, player, stage, send }) => {
  stage.append(grid(vg.W, vg.H, (x, y) => {
    const i = y * vg.W + x;
    return { className: `slot ${state.win?.includes(i) ? 'hint' : state.last === i ? 'last' : ''}`, onClick: mine && !state.board[x] ? () => send({ col: x }) : null, label: `Spalte ${x + 1}` };
  }, 'four'));
  [...stage.firstChild.children].forEach((node, i) => {
    if (state.board[i]) node.append(sprite(stoneName(color(player, state.board[i])), 'disc'));
  });
});

export const kaeseView = standard(() => ({ state, mine, player, stage, send }) => {
  const N = kk.N;
  const root = svg('svg', { viewBox: '-4 -4 108 108', class: 'board' });
  const step = 100 / N;
  state.boxes.forEach((owner, i) => {
    if (owner) root.append(svg('rect', { x: (i % N) * step, y: Math.floor(i / N) * step, width: step, height: step, fill: color(player, owner), opacity: 0.55, class: 'claim', 'data-k': i }));
  });
  for (const o of ['h', 'v']) {
    state[o].forEach((owner, i) => {
      const cols = o === 'h' ? N : N + 1;
      const x = (i % cols) * step;
      const y = Math.floor(i / cols) * step;
      const to = o === 'h' ? { x2: x + step, y2: y } : { x2: x, y2: y + step };
      root.append(svg('line', { x1: x, y1: y, ...to, class: owner ? 'drawn' : '', 'data-k': `${o}${i}`, stroke: owner ? color(player, owner) : '#ffffff26', 'stroke-width': 2.4, 'stroke-linecap': 'round' }));
      if (!owner && mine) {
        const hit = svg('line', { x1: x, y1: y, ...to, class: 'hit' });
        hit.onclick = () => send({ o, i });
        root.append(hit);
      }
    });
  }
  for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) root.append(svg('circle', { cx: x * step, cy: y * step, r: 2.2, fill: '#fff' }));
  stage.append(root);
});

/** Leitern und Schlangen quer über das Brett, Koordinaten in Zehnteln der Kante. */
function jumpsDrawing() {
  const root = svg('svg', { viewBox: '0 0 100 100', class: 'jumps' });
  const spot = (n) => {
    const row = Math.floor((n - 1) / 10);
    const col = row % 2 ? 9 - ((n - 1) % 10) : (n - 1) % 10;
    return [col * 10 + 5, (9 - row) * 10 + 5];
  };
  for (const [from, to] of Object.entries(lt.JUMPS)) {
    const [x1, y1] = spot(Number(from));
    const [x2, y2] = spot(to);
    const length = Math.hypot(x2 - x1, y2 - y1);
    const [nx, ny] = [-(y2 - y1) / length, (x2 - x1) / length];
    if (to > Number(from)) {
      for (const side of [-1.8, 1.8]) root.append(svg('line', { x1: x1 + nx * side, y1: y1 + ny * side, x2: x2 + nx * side, y2: y2 + ny * side, class: 'holm' }));
      for (let d = 3; d < length - 1; d += 3.4) {
        const [x, y] = [x1 + ((x2 - x1) * d) / length, y1 + ((y2 - y1) * d) / length];
        root.append(svg('line', { x1: x - nx * 1.8, y1: y - ny * 1.8, x2: x + nx * 1.8, y2: y + ny * 1.8, class: 'sprosse' }));
      }
    } else {
      // Schlange: Kopf oben (Startfeld), Schwanz unten
      const bend = (t, s) => [x1 + (x2 - x1) * t + nx * s, y1 + (y2 - y1) * t + ny * s];
      const d = `M ${x1} ${y1} C ${bend(0.3, 7)} ${bend(0.65, -7)} ${x2} ${y2}`;
      root.append(svg('path', { d, class: 'schlange' }), svg('path', { d, class: 'muster' }), svg('circle', { cx: x1, cy: y1, r: 2.4, class: 'kopf' }),
        svg('circle', { cx: x1 - 0.9, cy: y1 - 0.7, r: 0.55, fill: '#fff' }), svg('circle', { cx: x1 + 0.9, cy: y1 - 0.7, r: 0.55, fill: '#fff' }));
    }
  }
  return root;
}

export const leiterView = standard(({ keep }) => {
  const die = createDie();
  let last = '';
  return ({ state, mine, player, stage, button }) => {
  stage.append(grid(10, 10, (x, y) => {
    const row = 9 - y;
    const n = row * 10 + (row % 2 ? 10 - x : x + 1);
    const jump = lt.JUMPS[n];
    return { className: `field ${jump ? (jump > n ? 'up' : 'down') : ''}`, text: String(n) };
  }, 'ladder'));
  const cells = stage.firstChild.children;
  for (const id of state.order) {
    const n = state.pos[id];
    if (!n) continue;
    const row = Math.floor((n - 1) / 10);
    const col = row % 2 ? 9 - ((n - 1) % 10) : (n - 1) % 10;
    cells[(9 - row) * 10 + col].append(sprite(pegName(color(player, id)), 'pawn'));
  }
  stage.firstChild.append(jumpsDrawing());
  if (state.die) {
    if (!keep.childElementCount) keep.append(die.node);
    if (state.msg !== last) die.show(state.die, true);
    last = state.msg;
  }
  if (mine) button('🎲 Würfeln', { type: 'roll' }, 'primary big');
  };
});

/** Gemeinsames Muster: erst Figur antippen, dann Ziel. */
function picker(paint) {
  return standard((parts) => {
    let from = null;
    let data = null;
    const draw = () => {
      parts.stage.replaceChildren();
      parts.keep.replaceChildren();
      paint({ ...data, from, select: (value) => { from = value; draw(); }, keep: parts.keep });
    };
    return (ctx) => {
      data = ctx;
      from = null;
      draw();
    };
  });
}

export const muehleView = picker(({ state, mine, player, stage, send, from, select }) => {
  const moves = mine ? mu.moves(state) : [];
  const root = svg('svg', { viewBox: '-9 -9 78 78', class: 'board wood' });
  for (const [a, , c] of mu.MILLS) {
    const [x1, y1] = mu.POINTS[a];
    const [x2, y2] = mu.POINTS[c];
    root.append(svg('line', { x1: x1 * 10, y1: y1 * 10, x2: x2 * 10, y2: y2 * 10, stroke: '#4a3420', 'stroke-width': 0.9 }));
  }
  mu.POINTS.forEach(([x, y], i) => {
    const owner = state.board[i];
    const place = moves.find((m) => m.to === i && m.from === undefined);
    const take = moves.find((m) => m.take === i);
    const movable = moves.some((m) => m.from === i);
    const target = from !== null && moves.some((m) => m.from === from && m.to === i);
    root.append(svg('circle', { cx: x * 10, cy: y * 10, r: target ? 3 : 1.7, fill: target ? '#1fa88c' : '#4a3420' }));
    if (owner) {
      if (from === i || take) root.append(svg('circle', { cx: x * 10, cy: y * 10, r: 4.9, fill: 'none', stroke: '#d0213b', 'stroke-width': 1.1 }));
      root.append(svgSprite(stoneName(color(player, owner)), x * 10 - 5.2, y * 10 - 5.2, 10.4, 10.4, 'stone'));
    }
    const act = place ? () => send(place) : take ? () => send(take) : target ? () => send({ from, to: i }) : movable ? () => select(i) : null;
    if (act) {
      const hit = svg('circle', { cx: x * 10, cy: y * 10, r: 5, class: 'hit' });
      hit.onclick = act;
      root.append(hit);
    }
  });
  stage.append(root);
});

/** 8×8-Brett, für die zweite Person gedreht. */
function squares(state, me, cell) {
  const flip = state.order[1] === me;
  return grid(8, 8, (x, y) => {
    const i = flip ? 63 - (y * 8 + x) : y * 8 + x;
    const info = cell(i);
    return { ...info, className: `${(x + y) % 2 ? 'dark' : ''} ${state.last?.includes(i) ? 'last' : ''} ${info.className ?? ''}` };
  }, 'chess');
}

export const dameView = picker(({ state, mine, me, player, stage, send, from, select }) => {
  const moves = mine ? da.moves(state) : [];
  const chosen = state.chain ?? from;
  stage.append(squares(state, me, (i) => {
    const target = moves.find((m) => m.from === chosen && m.to === i);
    const movable = moves.some((m) => m.from === i);
    return {
      className: `${chosen === i ? 'sel' : ''} ${target ? 'hint' : ''}`,
      onClick: target ? () => send({ from: chosen, to: i }) : movable ? () => select(i) : null,
    };
  }));
  const flip = state.order[1] === me;
  [...stage.firstChild.children].forEach((node, k) => {
    const piece = state.board[flip ? 63 - k : k];
    if (!piece) return;
    node.append(checker(color(player, piece.id), piece.king));
  });
});

const NAMEN = { q: 'Dame', r: 'Turm', b: 'Läufer', n: 'Springer' };

export const schachView = standard((parts) => {
  let from = null;
  let ask = null;
  let ctx = null;
  const draw = () => {
    const { state, mine, me } = ctx;
    const { stage, keep, api } = parts;
    stage.replaceChildren();
    keep.replaceChildren();
    const moves = mine ? sc.moves(state) : [];
    stage.append(squares(state, me, (i) => {
      const target = moves.find((m) => m.from === from && m.to === i);
      const own = moves.some((m) => m.from === i);
      const piece = state.board[i];
      return {
        text: '',
        label: piece ?? undefined,
        className: `${piece ? (piece[1] === 'w' ? 'white' : 'black') : ''} ${from === i ? 'sel' : ''} ${target ? 'hint' : ''}`,
        onClick: target ? () => {
          if (state.board[from][0] === 'p' && (i < 8 || i > 55)) { ask = { from, to: i }; draw(); } else api.send({ from, to: i });
        } : own ? () => { from = i; ask = null; draw(); } : null,
      };
    }));
    const turned = state.order[1] === me;
    [...stage.firstChild.children].forEach((node, k) => {
      const piece = state.board[turned ? 63 - k : k];
      if (piece) node.append(chessPiece(piece[0], piece[1]));
    });
    if (ask) {
      for (const [promo, label] of Object.entries(NAMEN)) {
        const node = el('button', 'btn', label);
        node.type = 'button';
        node.onclick = () => api.send({ ...ask, promo });
        keep.append(node);
      }
    }
  };
  return (data) => {
    ctx = data;
    from = null;
    ask = null;
    draw();
  };
});

export const halmaView = picker(({ state, mine, me, player, stage, send, from, select }) => {
  const root = svg('svg', { viewBox: '-72 -74 144 148', class: 'board wood' });
  const targets = from === null ? [] : ha.targets(state.board, from);
  // Die eigene Ecke liegt unten
  const turn = (((state.seat[me] ?? 0) * 60) + 120) % 360;
  const group = svg('g', { transform: `rotate(${turn})` });
  const pegs = [];
  ha.CELLS.forEach(([x, y], i) => {
    const cx = (x + y / 2) * 8.4;
    const cy = y * 7.3;
    const owner = state.board[i];
    const target = targets.includes(i);
    group.append(svg('circle', {
      cx, cy, r: 3.6,
      fill: target ? '#1fa88c' : '#c8b896',
      stroke: from === i ? '#ff4d6d' : state.last?.includes(i) ? '#ffc53d' : '#4a3420', 'stroke-width': from === i || state.last?.includes(i) ? 1.3 : 0.4,
    }));
    if (owner) pegs.push({ cx, cy, owner });
    const act = target ? () => send({ from, to: i }) : mine && owner === me ? () => select(i) : null;
    if (act) {
      const hit = svg('circle', { cx, cy, r: 4.4, class: 'hit' });
      hit.onclick = act;
      group.append(hit);
    }
  });
  root.append(group);
  // Figuren stehen aufrecht, egal wie das Brett gedreht ist; hintere zuerst zeichnen
  const rad = (turn * Math.PI) / 180;
  pegs.map((peg) => ({ ...peg, x: peg.cx * Math.cos(rad) - peg.cy * Math.sin(rad), y: peg.cx * Math.sin(rad) + peg.cy * Math.cos(rad) }))
    .sort((a, b) => a.y - b.y)
    .forEach(({ x, y, owner }) => root.append(svgSprite(pegName(color(player, owner)), x - 4.6, y - 8.6, 9.2, 11.5, 'stone peg')));
  stage.append(root);
});

/** Schiff über seinen Feldern; hochkant wird das Bild gedreht. */
function ship(cells, N) {
  const sorted = [...cells].sort((a, b) => a - b);
  const across = sorted[1] - sorted[0] === 1;
  const x = sorted[0] % N;
  const y = Math.floor(sorted[0] / N);
  const n = sorted.length;
  const node = sprite(`schiff-${n}`, 'ship-model');
  const cell = 100 / N;
  Object.assign(node.style, { width: `${n * cell}%`, height: `${cell}%` });
  // Gedreht wird um die Mitte, deshalb erst dorthin schieben
  node.style.left = `${across ? x * cell : (x + 0.5 - n / 2) * cell}%`;
  node.style.top = `${across ? y * cell : (y + n / 2 - 0.5) * cell}%`;
  if (!across) node.style.rotate = '90deg';
  return node;
}

export const schiffeView = standard(() => ({ state, mine, me, stage, button, send }) => {
  const N = sf.N;
  const own = new Set((state.own ?? []).flat());
  const foe = state.order.find((o) => o !== me);
  const sunk = new Set((state.foeSunk ?? []).flat());
  const sea = (cell, label, small, fleet = []) => {
    const wrap = el('div', small ? 'sea small' : 'sea');
    const water = grid(N, N, (x, y) => cell(y * N + x), 'water');
    for (const cells of fleet) water.append(ship(cells, N));
    wrap.append(el('p', 'caption', label), water);
    return wrap;
  };
  const mineBoard = sea((i) => {
    const hit = state.shots[foe]?.includes(i);
    return { className: own.has(i) ? 'ship' : '', text: hit ? (own.has(i) ? '💥' : '•') : '' };
  }, 'Deine Flotte', state.phase === 'shoot', state.own ?? []);
  if (state.phase === 'place') {
    stage.append(mineBoard);
    if (mine) {
      button('🔀 Neu verteilen', { type: 'shuffle' });
      button('Fertig', { type: 'ready' }, 'primary big');
    }
    return;
  }
  const revealed = new Set((state.fleets?.[foe] ?? []).flat());
  stage.append(sea((i) => {
    const shot = state.shots[me]?.includes(i);
    const hit = state.hits[me]?.includes(i);
    return {
      className: sunk.has(i) ? 'sunk' : revealed.has(i) ? 'ship' : '',
      text: hit ? '💥' : shot ? '•' : '',
      onClick: mine && !shot ? () => send({ cell: i }) : null,
      label: `Feld ${i + 1}`,
    };
  }, 'Gegnerisches Meer', false, state.fleets?.[foe] ?? state.foeSunk ?? []), mineBoard);
});
