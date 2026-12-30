// Regeln der Brettspiele. Jedes Spiel ist ein Objekt { create, action, auto, ... } ohne DOM.
import { base, best, copy, drop, end, fail, isInt, must, next, pick, shuffle, turnOf } from './kit.js';

/** Verlässt jemand die Runde und bleiben zu wenige, gewinnt der Rest. */
export function leave(state, id, min = 2) {
  const s = copy(state);
  if (!s.order.includes(id)) return s;
  drop(s, id);
  if (!s.over && s.order.length < min) end(s, [...s.order], 'Die Gegenseite ist gegangen.');
  return s;
}

/* ---------- Vier Gewinnt ---------- */
export const viergewinnt = (() => {
  const W = 7;
  const H = 6;
  const landing = (board, col) => {
    for (let y = H - 1; y >= 0; y--) if (!board[y * W + col]) return y * W + col;
    return -1;
  };
  function line(board, at) {
    const id = board[at];
    const x0 = at % W;
    const y0 = Math.floor(at / W);
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      const cells = [at];
      for (const sign of [1, -1]) {
        for (let k = 1; k < 4; k++) {
          const x = x0 + dx * k * sign;
          const y = y0 + dy * k * sign;
          if (x < 0 || x >= W || y < 0 || y >= H || board[y * W + x] !== id) break;
          cells.push(y * W + x);
        }
      }
      if (cells.length >= 4) return cells;
    }
    return null;
  }
  return {
    W, H,
    create: (ids) => ({ ...base(ids), board: Array(W * H).fill(null), last: null }),
    action(state, id, move) {
      must(state, id);
      if (!isInt(move?.col, 0, W - 1)) fail('Diese Spalte gibt es nicht.');
      const s = copy(state);
      const at = landing(s.board, move.col);
      if (at < 0) fail('Die Spalte ist voll.');
      s.board[at] = id;
      s.last = at;
      const win = line(s.board, at);
      if (win) {
        s.win = win;
        end(s, [id], 'Vier in einer Reihe!');
      } else if (s.board.every(Boolean)) end(s, [], 'Das Feld ist voll.');
      else next(s);
      return s;
    },
    auto(state, _id, rnd = Math.random) {
      const me = turnOf(state);
      const open = [3, 2, 4, 1, 5, 0, 6].filter((c) => landing(state.board, c) >= 0);
      // Erst selbst gewinnen, dann blocken
      for (const who of [me, ...state.order.filter((o) => o !== me)]) {
        for (const col of open) {
          const board = [...state.board];
          const at = landing(board, col);
          board[at] = who;
          if (line(board, at)) return { col };
        }
      }
      return { col: open[Math.floor(rnd() * rnd() * open.length)] };
    },
  };
})();

/* ---------- Käsekästchen ---------- */
export const kaesekaestchen = (() => {
  const N = 5;
  const count = (s) => {
    for (const id of s.order) s.tally[id] = `${s.boxes.filter((b) => b === id).length} Kästchen`;
  };
  const sides = (s, x, y) => [s.h[y * N + x], s.h[(y + 1) * N + x], s.v[y * (N + 1) + x], s.v[y * (N + 1) + x + 1]];
  function draw(s, id, { o, i }) {
    s[o][i] = id;
    let closed = 0;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if (!s.boxes[y * N + x] && sides(s, x, y).every(Boolean)) {
          s.boxes[y * N + x] = id;
          closed += 1;
        }
      }
    }
    return closed;
  }
  return {
    N,
    create(ids) {
      // h: waagerechte Linien (N Spalten, N+1 Zeilen), v: senkrechte (N+1 Spalten, N Zeilen)
      const s = { ...base(ids), h: Array(N * (N + 1)).fill(null), v: Array((N + 1) * N).fill(null), boxes: Array(N * N).fill(null) };
      count(s);
      return s;
    },
    action(state, id, move) {
      must(state, id);
      if ((move?.o !== 'h' && move?.o !== 'v') || !isInt(move.i, 0, N * (N + 1) - 1) || state[move.o][move.i]) fail('Diese Linie geht nicht.');
      const s = copy(state);
      const closed = draw(s, id, move);
      count(s);
      if (s.boxes.every(Boolean)) end(s, best(s.order, (p) => s.boxes.filter((b) => b === p).length), 'Alle Kästchen sind vergeben.');
      else if (closed) s.msg = `{${id}} schließt ein Kästchen und ist nochmal dran.`;
      else {
        s.msg = '';
        next(s);
      }
      return s;
    },
    auto(state, _id, rnd = Math.random) {
      const free = ['h', 'v'].flatMap((o) => state[o].map((used, i) => (used ? null : { o, i })).filter(Boolean));
      const rate = (move) => {
        const s = copy(state);
        if (draw(s, turnOf(state), move)) return 2;
        for (let y = 0; y < N; y++) {
          for (let x = 0; x < N; x++) {
            if (!s.boxes[y * N + x] && sides(s, x, y).filter(Boolean).length === 3) return 0;
          }
        }
        return 1;
      };
      const rated = free.map((move) => [move, rate(move)]);
      const top = Math.max(...rated.map(([, r]) => r));
      return pick(rated.filter(([, r]) => r === top), rnd)[0];
    },
  };
})();

/* ---------- Leiterspiel ---------- */
export const leiterspiel = (() => {
  const JUMPS = { 3: 22, 8: 26, 20: 41, 28: 55, 36: 57, 51: 72, 63: 81, 71: 92, 17: 4, 34: 12, 47: 19, 66: 45, 87: 49, 95: 68, 98: 77 };
  const GOAL = 100;
  const count = (s) => { for (const id of s.order) s.tally[id] = `Feld ${s.pos[id]}`; };
  return {
    JUMPS,
    create(ids, _rnd, settings = {}) {
      const s = { ...base(ids), pos: Object.fromEntries(ids.map((id) => [id, 0])), die: null, over100: !!settings.over, six: !!settings.six };
      count(s);
      return s;
    },
    action(state, id, move, rnd) {
      must(state, id);
      const s = copy(state);
      const die = 1 + Math.floor(rnd() * 6);
      s.die = die;
      let to = s.pos[id] + die;
      if (to > GOAL && s.over100) to = GOAL;
      if (to > GOAL) {
        s.msg = `{${id}} würfelt ${die} – zu hoch, stehen bleiben.`;
        to = s.pos[id];
      } else {
        s.msg = `{${id}} würfelt ${die}.`;
        if (JUMPS[to]) {
          s.msg += JUMPS[to] > to ? ' 🪜 Die Leiter hinauf!' : ' 🛝 Abgerutscht!';
          to = JUMPS[to];
        }
      }
      s.pos[id] = to;
      count(s);
      if (to === GOAL) end(s, [id]);
      else if (s.six && die === 6) s.msg += ' Nochmal!';
      else next(s);
      return s;
    },
    auto: () => ({ type: 'roll' }),
  };
})();

/* ---------- Mühle ---------- */
export const muehle = (() => {
  // 24 Punkte auf einem 7×7-Raster
  const POINTS = [
    [0, 0], [3, 0], [6, 0], [1, 1], [3, 1], [5, 1], [2, 2], [3, 2], [4, 2],
    [0, 3], [1, 3], [2, 3], [4, 3], [5, 3], [6, 3],
    [2, 4], [3, 4], [4, 4], [1, 5], [3, 5], [5, 5], [0, 6], [3, 6], [6, 6],
  ];
  const MILLS = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11], [12, 13, 14], [15, 16, 17], [18, 19, 20], [21, 22, 23],
    [0, 9, 21], [3, 10, 18], [6, 11, 15], [1, 4, 7], [16, 19, 22], [8, 12, 17], [5, 13, 20], [2, 14, 23],
  ];
  const near = POINTS.map((_, i) => new Set(MILLS.flatMap((m) => {
    const k = m.indexOf(i);
    return k < 0 ? [] : [m[k - 1], m[k + 1]].filter((v) => v !== undefined);
  })));
  const stones = (s, id) => s.board.filter((v) => v === id).length;
  const inMill = (board, at) => MILLS.some((m) => m.includes(at) && m.every((i) => board[i] === board[at]));
  const count = (s) => {
    for (const id of s.order) s.tally[id] = `${stones(s, id)} am Brett · ${s.hand[id]} übrig`;
  };

  function moves(s) {
    const id = turnOf(s);
    if (!id) return [];
    const foe = s.order.find((o) => o !== id);
    if (s.phase === 'take') {
      const all = s.board.map((v, i) => (v === foe ? i : -1)).filter((i) => i >= 0);
      const open = all.filter((i) => !inMill(s.board, i));
      return (open.length ? open : all).map((take) => ({ take }));
    }
    const empty = s.board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
    if (s.hand[id] > 0) return empty.map((to) => ({ to }));
    const fly = s.fly !== false && stones(s, id) === 3;
    return s.board.flatMap((v, from) => (v === id ? empty.filter((to) => fly || near[from].has(to)).map((to) => ({ from, to })) : []));
  }

  return {
    POINTS, MILLS, moves,
    create(ids, _rnd, settings = {}) {
      const s = { ...base(ids), fly: settings.fly !== 0, board: Array(24).fill(null), hand: Object.fromEntries(ids.map((id) => [id, 9])), phase: 'move', quiet: 0, ply: 0 };
      count(s);
      return s;
    },
    action(state, id, move) {
      must(state, id);
      const legal = moves(state).some((m) => m.to === move?.to && m.from === move?.from && m.take === move?.take);
      if (!legal) fail('Dieser Zug geht nicht.');
      const s = copy(state);
      const foe = s.order.find((o) => o !== id);
      s.msg = '';
      s.ply += 1;
      if (s.phase === 'take') {
        s.board[move.take] = null;
        s.quiet = 0;
      } else {
        if (move.from === undefined) s.hand[id] -= 1;
        else s.board[move.from] = null;
        s.board[move.to] = id;
        s.quiet += 1;
        if (inMill(s.board, move.to)) {
          s.phase = 'take';
          s.msg = `Mühle! {${id}} darf einen Stein nehmen.`;
          count(s);
          return s;
        }
      }
      s.phase = 'move';
      next(s);
      count(s);
      if (s.hand[foe] === 0 && stones(s, foe) < 3) end(s, [id], 'Nur noch zwei Steine.');
      else if (!moves(s).length) end(s, [id], 'Kein Zug mehr möglich.');
      else if (s.quiet >= 100 || s.ply >= 400) end(s, [], 'Zu lange ohne Fortschritt – unentschieden.');
      return s;
    },
    auto(state, _id, rnd = Math.random) {
      const me = turnOf(state);
      const foe = state.order.find((o) => o !== me);
      const options = moves(state);
      if (state.phase === 'take') return pick(options, rnd);
      const mills = (move, who) => {
        const board = [...state.board];
        if (move.from !== undefined) board[move.from] = null;
        board[move.to] = who;
        return inMill(board, move.to);
      };
      return options.find((m) => mills(m, me)) ?? options.find((m) => mills({ to: m.to }, foe)) ?? pick(options, rnd);
    },
  };
})();

/* ---------- Dame (8×8, Steine schlagen vorwärts, Dame zieht weit, Schlagzwang) ---------- */
export const dame = (() => {
  const DIRS = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
  const inside = (x, y) => x >= 0 && x < 8 && y >= 0 && y < 8;
  const count = (s) => {
    for (const id of s.order) s.tally[id] = `${s.board.filter((p) => p?.id === id).length} Steine`;
  };
  function pieceMoves(s, from) {
    const piece = s.board[from];
    const x = from % 8;
    const y = Math.floor(from / 8);
    const forward = piece.id === s.order[0] ? -1 : 1;
    const steps = [];
    const jumps = [];
    for (const [dx, dy] of DIRS) {
      // Rückwärts darf ein Stein höchstens schlagen, und nur mit der Hausregel
      const back = !piece.king && dy !== forward;
      if (back && !s.backward) continue;
      let captured = null;
      for (let k = 1; k < 8; k++) {
        const tx = x + dx * k;
        const ty = y + dy * k;
        if (!inside(tx, ty)) break;
        const to = ty * 8 + tx;
        const other = s.board[to];
        if (other) {
          if (other.id === piece.id || captured !== null) break;
          captured = to;
          if (!piece.king && k !== 1) break;
        } else if (captured !== null) {
          jumps.push({ from, to, take: captured });
          if (!piece.king) break;
        } else {
          if (piece.king || (k === 1 && !back)) steps.push({ from, to });
          if (!piece.king) break;
        }
      }
    }
    return { steps, jumps };
  }
  function moves(s) {
    const id = turnOf(s);
    if (!id) return [];
    if (s.chain !== null) return pieceMoves(s, s.chain).jumps;
    const all = s.board.flatMap((p, i) => (p?.id === id ? [pieceMoves(s, i)] : []));
    const jumps = all.flatMap((m) => m.jumps);
    const steps = all.flatMap((m) => m.steps);
    if (s.force === false) return [...jumps, ...steps];
    return jumps.length ? jumps : steps;
  }
  return {
    moves,
    create(ids, _rnd, settings = {}) {
      const board = Array(64).fill(null);
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          if ((x + y) % 2 === 1 && (y < 3 || y > 4)) board[y * 8 + x] = { id: ids[y > 4 ? 0 : 1], king: false };
        }
      }
      const s = { ...base(ids), board, chain: null, last: null, quiet: 0, ply: 0, force: settings.force !== 0, backward: !!settings.backward };
      count(s);
      return s;
    },
    action(state, id, move) {
      must(state, id);
      const found = moves(state).find((m) => m.from === move?.from && m.to === move?.to);
      if (!found) fail(state.force === false ? 'Dieser Zug geht nicht.' : 'Dieser Zug geht nicht (Schlagen ist Pflicht).');
      const s = copy(state);
      const piece = s.board[found.from];
      s.board[found.from] = null;
      s.board[found.to] = piece;
      s.msg = '';
      s.ply += 1;
      s.last = [found.from, found.to];
      s.quiet = found.take !== undefined || !piece.king ? 0 : s.quiet + 1;
      if (found.take !== undefined) s.board[found.take] = null;
      const row = Math.floor(found.to / 8);
      const crowned = !piece.king && row === (id === s.order[0] ? 0 : 7);
      if (crowned) piece.king = true;
      count(s);
      if (found.take !== undefined && !crowned && pieceMoves(s, found.to).jumps.length) {
        s.chain = found.to;
        s.msg = `{${id}} schlägt weiter.`;
        return s;
      }
      s.chain = null;
      next(s);
      if (!moves(s).length) end(s, [id], 'Die Gegenseite kann nicht mehr ziehen.');
      else if (s.quiet >= 60 || s.ply >= 400) end(s, [], 'Zu lange ohne Fortschritt – unentschieden.');
      return s;
    },
    auto(state, _id, rnd = Math.random) {
      const options = moves(state);
      // Möglichst nicht in einen Schlag laufen
      const safe = options.filter((m) => {
        const s = copy(state);
        s.board[m.to] = s.board[m.from];
        s.board[m.from] = null;
        if (m.take !== undefined) s.board[m.take] = null;
        s.chain = null;
        next(s);
        return !moves(s).some((x) => x.take === m.to);
      });
      const { from, to } = pick(safe.length ? safe : options, rnd);
      return { from, to };
    },
  };
})();

/* ---------- Schach ---------- */
export const schach = (() => {
  const KNIGHT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  const LINE = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const inside = (x, y) => x >= 0 && x < 8 && y >= 0 && y < 8;
  // Figur = Typ + Farbe, z. B. "kw"; Weiß ist order[0] und steht unten
  const colorOf = (s) => (s.turn === 0 ? 'w' : 'b');

  function attacked(board, at, by) {
    const x = at % 8;
    const y = Math.floor(at / 8);
    const is = (tx, ty, types) => inside(tx, ty) && board[ty * 8 + tx]?.[1] === by && types.includes(board[ty * 8 + tx][0]);
    const pawnRow = by === 'w' ? 1 : -1;
    if (is(x - 1, y + pawnRow, 'p') || is(x + 1, y + pawnRow, 'p')) return true;
    if (KNIGHT.some(([dx, dy]) => is(x + dx, y + dy, 'n'))) return true;
    if ([...LINE, ...DIAG].some(([dx, dy]) => is(x + dx, y + dy, 'k'))) return true;
    for (const [dirs, types] of [[LINE, 'rq'], [DIAG, 'bq']]) {
      for (const [dx, dy] of dirs) {
        for (let k = 1; k < 8; k++) {
          const tx = x + dx * k;
          const ty = y + dy * k;
          if (!inside(tx, ty)) break;
          if (board[ty * 8 + tx]) {
            if (is(tx, ty, types)) return true;
            break;
          }
        }
      }
    }
    return false;
  }

  function pseudo(s, color) {
    const list = [];
    s.board.forEach((piece, from) => {
      if (piece?.[1] !== color) return;
      const type = piece[0];
      const x = from % 8;
      const y = Math.floor(from / 8);
      const add = (to, extra) => list.push({ from, to, ...extra });
      if (type === 'p') {
        const dir = color === 'w' ? -1 : 1;
        if (!inside(x, y + dir)) return;
        const one = (y + dir) * 8 + x;
        if (!s.board[one]) {
          add(one);
          if (y === (color === 'w' ? 6 : 1) && !s.board[one + dir * 8]) add(one + dir * 8, { double: true });
        }
        for (const dx of [-1, 1]) {
          if (!inside(x + dx, y + dir)) continue;
          const to = one + dx;
          if (s.board[to] && s.board[to][1] !== color) add(to);
          else if (to === s.ep) add(to, { passant: to - dir * 8 });
        }
        return;
      }
      const dirs = type === 'n' ? KNIGHT : type === 'r' ? LINE : type === 'b' ? DIAG : [...LINE, ...DIAG];
      const slide = 'rbq'.includes(type);
      for (const [dx, dy] of dirs) {
        for (let k = 1; k < 8; k++) {
          const tx = x + dx * k;
          const ty = y + dy * k;
          if (!inside(tx, ty)) break;
          const to = ty * 8 + tx;
          if (s.board[to]?.[1] === color) break;
          add(to);
          if (s.board[to] || !slide) break;
        }
      }
      if (type === 'k') {
        const foe = color === 'w' ? 'b' : 'w';
        const row = color === 'w' ? 7 : 0;
        if (from !== row * 8 + 4 || attacked(s.board, from, foe)) return;
        const [long, short] = s.castle[color];
        const free = (...cols) => cols.every((c) => !s.board[row * 8 + c]);
        const calm = (...cols) => cols.every((c) => !attacked(s.board, row * 8 + c, foe));
        if (short && s.board[row * 8 + 7] === `r${color}` && free(5, 6) && calm(5, 6)) add(from + 2, { rook: [row * 8 + 7, row * 8 + 5] });
        if (long && s.board[row * 8] === `r${color}` && free(1, 2, 3) && calm(2, 3)) add(from - 2, { rook: [row * 8, row * 8 + 3] });
      }
    });
    return list;
  }

  function apply(board, m, promo = 'q') {
    const after = [...board];
    let piece = after[m.from];
    after[m.from] = null;
    if (piece[0] === 'p' && (m.to < 8 || m.to > 55)) piece = promo + piece[1];
    after[m.to] = piece;
    if (m.passant !== undefined) after[m.passant] = null;
    if (m.rook) {
      after[m.rook[1]] = after[m.rook[0]];
      after[m.rook[0]] = null;
    }
    return after;
  }

  function moves(s) {
    if (s.over) return [];
    const color = colorOf(s);
    const foe = color === 'w' ? 'b' : 'w';
    return pseudo(s, color).filter((m) => {
      const after = apply(s.board, m);
      return !attacked(after, after.indexOf(`k${color}`), foe);
    });
  }

  // Stellung für die Wiederholungsregel; en passant zählt nur, wenn man wirklich schlagen könnte
  const position = (s) => `${s.board.join()}${colorOf(s)}${moves(s).some((m) => m.passant !== undefined) ? s.ep : '-'}${JSON.stringify(s.castle)}`;
  // Damit lässt sich nicht mehr mattsetzen: blanke Könige, eine Leichtfigur oder nur gleichfarbige Läufer
  const dead = (board, rest) => (rest.length === 1 && 'nb'.includes(rest[0][0]))
    || (rest.every((p) => p[0] === 'b') && new Set(board.flatMap((p, i) => (p?.[0] === 'b' ? [(i % 8 + Math.floor(i / 8)) % 2] : []))).size < 2);

  return {
    moves, attacked,
    create(ids) {
      const back = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
      const board = [
        ...back.map((t) => `${t}b`), ...Array(8).fill('pb'), ...Array(32).fill(null),
        ...Array(8).fill('pw'), ...back.map((t) => `${t}w`),
      ];
      const s = {
        ...base(ids), board, castle: { w: [true, true], b: [true, true] }, ep: null,
        half: 0, ply: 0, seen: {}, last: null, check: false,
        msg: `{${ids[0]}} spielt Weiß und beginnt.`,
      };
      s.seen[position(s)] = 1;
      return s;
    },
    action(state, id, move) {
      must(state, id);
      const found = moves(state).find((m) => m.from === move?.from && m.to === move?.to);
      if (!found) fail('Dieser Zug ist nicht erlaubt.');
      const s = copy(state);
      const color = colorOf(s);
      const piece = s.board[found.from];
      const capture = s.board[found.to] !== null || found.passant !== undefined;
      s.board = apply(s.board, found, ['q', 'r', 'b', 'n'].includes(move.promo) ? move.promo : 'q');
      s.ep = found.double ? (found.from + found.to) / 2 : null;
      if (piece[0] === 'k') s.castle[color] = [false, false];
      for (const [square, c, side] of [[56, 'w', 0], [63, 'w', 1], [0, 'b', 0], [7, 'b', 1]]) {
        if (found.from === square || found.to === square) s.castle[c][side] = false;
      }
      s.half = capture || piece[0] === 'p' ? 0 : s.half + 1;
      s.ply += 1;
      s.last = [found.from, found.to];
      next(s);
      const foe = colorOf(s);
      s.check = attacked(s.board, s.board.indexOf(`k${foe}`), color);
      const key = position(s);
      s.seen[key] = (s.seen[key] ?? 0) + 1;
      const rest = s.board.filter((p) => p && p[0] !== 'k');
      s.msg = s.check ? 'Schach!' : '';
      if (!moves(s).length) end(s, s.check ? [id] : [], s.check ? 'Schachmatt!' : 'Patt – unentschieden.');
      else if (s.half >= 100) end(s, [], '50 Züge ohne Schlag oder Bauernzug – unentschieden.');
      else if (s.seen[key] >= 3) end(s, [], 'Dreimal dieselbe Stellung – unentschieden.');
      else if (dead(s.board, rest)) end(s, [], 'Zu wenig Material – unentschieden.');
      else if (s.ply >= 300) end(s, [], 'Sehr lange Partie – unentschieden.');
      return s;
    },
    /** Einfacher Computergegner: gute Schläge, Schach, keine hängenden Figuren. */
    auto(state, _id, rnd = Math.random) {
      const color = colorOf(state);
      const foe = color === 'w' ? 'b' : 'w';
      const rate = (m) => {
        const after = apply(state.board, m);
        const piece = state.board[m.from];
        let value = state.board[m.to] ? VALUE[state.board[m.to][0]] * 10 : 0;
        if (attacked(after, m.to, foe)) value -= VALUE[piece[0]] * 9;
        if (piece[0] === 'p') value += m.to < 8 || m.to > 55 ? 60 : 1;
        if (m.rook) value += 5;
        if (attacked(after, after.indexOf(`k${foe}`), color)) value += 3;
        return value + rnd() * 2;
      };
      const [{ from, to }] = moves(state).map((m) => [m, rate(m)]).sort((a, b) => b[1] - a[1])[0];
      return { from, to };
    },
  };
})();

/* ---------- Sternhalma ---------- */
export const halma = (() => {
  // Würfelkoordinaten x+y+z=0; der Stern ist die Vereinigung zweier Dreiecke
  const CELLS = [];
  for (let x = -8; x <= 8; x++) {
    for (let y = -8; y <= 8; y++) {
      const z = -x - y;
      if ((x <= 4 && y <= 4 && z <= 4) || (x >= -4 && y >= -4 && z >= -4)) CELLS.push([x, y, z]);
    }
  }
  const INDEX = new Map(CELLS.map(([x, y], i) => [`${x},${y}`, i]));
  const STEPS = [[1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1]];
  // Sechs Ecken ringsum; die gegenüberliegende ist jeweils +3
  const CORNERS = [(c) => c[0] > 4, (c) => c[1] < -4, (c) => c[2] > 4, (c) => c[0] < -4, (c) => c[1] > 4, (c) => c[2] < -4];
  const corner = (k) => CELLS.map((c, i) => (CORNERS[k](c) ? i : -1)).filter((i) => i >= 0);
  const SEATS = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] };
  const dist = (a, b) => Math.max(...[0, 1, 2].map((k) => Math.abs(CELLS[a][k] - CELLS[b][k])));
  const center = INDEX.get('0,0');
  const tip = (k) => corner(k).reduce((far, i) => (dist(i, center) > dist(far, center) ? i : far));
  const inGoal = (s, id) => corner((s.seat[id] + 3) % 6).filter((i) => s.board[i] === id).length;
  const count = (s) => { for (const id of s.order) s.tally[id] = `${inGoal(s, id)}/10 im Ziel`; };

  function targets(board, from) {
    const step = (i, [dx, dy], k = 1) => INDEX.get(`${CELLS[i][0] + dx * k},${CELLS[i][1] + dy * k}`);
    const found = new Set();
    for (const dir of STEPS) {
      const to = step(from, dir);
      if (to !== undefined && !board[to]) found.add(to);
    }
    const queue = [from];
    const seen = new Set([from]);
    while (queue.length) {
      const at = queue.pop();
      for (const dir of STEPS) {
        const over = step(at, dir);
        const to = step(at, dir, 2);
        if (over === undefined || to === undefined || !board[over] || over === from) continue;
        if (board[to] || seen.has(to)) continue;
        seen.add(to);
        found.add(to);
        queue.push(to);
      }
    }
    return [...found];
  }

  return {
    CELLS, corner, targets,
    create(ids) {
      const board = Array(CELLS.length).fill(null);
      const seat = Object.fromEntries(ids.map((id, i) => [id, SEATS[ids.length][i]]));
      for (const id of ids) for (const i of corner(seat[id])) board[i] = id;
      const s = { ...base(ids), board, seat, ply: 0, last: null };
      count(s);
      return s;
    },
    action(state, id, move) {
      must(state, id);
      if (state.board[move?.from] !== id || !targets(state.board, move.from).includes(move.to)) fail('Dieser Zug geht nicht.');
      const s = copy(state);
      s.board[move.from] = null;
      s.board[move.to] = id;
      s.last = [move.from, move.to];
      s.ply += 1;
      count(s);
      const goal = corner((s.seat[id] + 3) % 6);
      // Gewonnen, wenn das Ziel voll ist (fremde Blockierer zählen mit) und mindestens 5 eigene drin sind
      if (goal.every((i) => s.board[i]) && inGoal(s, id) >= 5) end(s, [id], 'Alle Figuren sind drüben.');
      else if (s.ply >= s.order.length * 150) end(s, best(s.order, (p) => inGoal(s, p)), 'Zuglimit erreicht.');
      else next(s);
      return s;
    },
    auto(state, _id, rnd = Math.random) {
      const id = turnOf(state);
      const k = (state.seat[id] + 3) % 6;
      const goal = new Set(corner(k));
      const aim = corner(k).filter((i) => state.board[i] !== id).sort((a, b) => dist(b, tip(state.seat[id])) - dist(a, tip(state.seat[id])))[0] ?? tip(k);
      let chosen = null;
      state.board.forEach((owner, from) => {
        if (owner !== id) return;
        for (const to of targets(state.board, from)) {
          let value = (dist(from, aim) - dist(to, aim)) * 10 + dist(from, aim) + rnd() * 3;
          if (goal.has(from) && !goal.has(to)) value -= 100;
          if (!chosen || value > chosen.value) chosen = { from, to, value };
        }
      });
      return { from: chosen.from, to: chosen.to };
    },
    removePlayer(state, id) {
      const s = leave(state, id);
      s.board = s.board.map((v) => (v === id ? null : v));
      return s;
    },
  };
})();

/* ---------- Schiffe versenken ---------- */
export const schiffe = (() => {
  const N = 10;
  const FLEET = [5, 4, 4, 3, 3, 3, 2, 2, 2, 2];

  /** Zufällige Flotte; Schiffe berühren sich nicht. */
  function fleet(rnd) {
    for (let attempt = 0; attempt < 500; attempt++) {
      const taken = new Set();
      const ships = [];
      for (const length of FLEET) {
        const spots = [];
        for (const across of [true, false]) {
          for (let y = 0; y < N; y++) {
            for (let x = 0; x < N; x++) {
              const cells = Array.from({ length }, (_, k) => (across ? [x + k, y] : [x, y + k]));
              if (cells.every(([cx, cy]) => cx < N && cy < N && !taken.has(cy * N + cx))) spots.push(cells);
            }
          }
        }
        if (!spots.length) break;
        const cells = pick(spots, rnd);
        ships.push(cells.map(([x, y]) => y * N + x));
        for (const [x, y] of cells) {
          for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
              if (x + dx >= 0 && x + dx < N && y + dy >= 0 && y + dy < N) taken.add((y + dy) * N + x + dx);
            }
          }
        }
      }
      if (ships.length === FLEET.length) return ships;
    }
    throw new Error('Flotte passt nicht auf das Feld.');
  }

  const actors = (s) => (s.over ? [] : s.phase === 'place' ? s.order.filter((id) => !s.ready.includes(id)) : [s.order[s.turn]]);
  const sunk = (ship, shots) => ship.every((c) => shots.includes(c));
  const count = (s) => {
    for (const id of s.order) {
      const foe = s.order.find((o) => o !== id);
      s.tally[id] = `${s.ships[foe].filter((ship) => sunk(ship, s.shots[id])).length}/${FLEET.length} versenkt`;
    }
  };

  return {
    N, FLEET, actors,
    create: (ids, rnd) => ({
      ...base(ids), phase: 'place',
      ships: Object.fromEntries(ids.map((id) => [id, fleet(rnd)])),
      shots: Object.fromEntries(ids.map((id) => [id, []])),
      ready: [], msg: 'Stellt eure Flotte auf.',
    }),
    action(state, id, move, rnd) {
      if (state.over) fail('Die Runde ist vorbei.');
      if (!actors(state).includes(id)) fail('Du bist nicht dran.');
      const s = copy(state);
      if (s.phase === 'place') {
        if (move?.type === 'shuffle') s.ships[id] = fleet(rnd);
        else if (move?.type === 'ready') s.ready.push(id);
        else fail('Unbekannter Zug.');
        if (s.ready.length === s.order.length) {
          s.phase = 'shoot';
          s.msg = `{${s.order[0]}} schießt zuerst.`;
          count(s);
        }
        return s;
      }
      const cell = move?.cell;
      if (!isInt(cell, 0, N * N - 1) || s.shots[id].includes(cell)) fail('Dorthin kannst du nicht schießen.');
      s.shots[id].push(cell);
      const foe = s.order.find((o) => o !== id);
      const ship = s.ships[foe].find((c) => c.includes(cell));
      count(s);
      if (!ship) {
        s.msg = '💦 Wasser.';
        next(s);
      } else if (sunk(ship, s.shots[id])) {
        s.msg = `💥 Versenkt! {${id}} ist nochmal dran.`;
        if (s.ships[foe].every((c) => sunk(c, s.shots[id]))) end(s, [id], 'Die ganze Flotte ist versenkt.');
      } else {
        s.msg = `🎯 Treffer! {${id}} ist nochmal dran.`;
      }
      return s;
    },
    auto(state, id, rnd = Math.random) {
      if (state.phase === 'place') return { type: 'ready' };
      const me = id ?? state.order[state.turn];
      const foe = state.order.find((o) => o !== me);
      const shots = state.shots[me];
      const open = (c) => c >= 0 && c < N * N && !shots.includes(c);
      // Nur mit Wissen über eigene Treffer: daneben weiterschießen
      const hits = state.ships[foe].filter((ship) => !sunk(ship, shots)).flat().filter((c) => shots.includes(c));
      const beside = hits.flatMap((c) => [c - N, c + N, c % N ? c - 1 : -1, c % N < N - 1 ? c + 1 : -1]).filter(open);
      if (beside.length) return { cell: pick(beside, rnd) };
      const all = shuffle([...Array(N * N).keys()].filter(open), rnd);
      return { cell: all.find((c) => (c % N + Math.floor(c / N)) % 2 === 0) ?? all[0] };
    },
    /** Eigene Flotte sehen, fremde nur dort, wo sie versenkt ist. */
    view(state, id) {
      const { ships, ...open } = state;
      const foe = state.order.find((o) => o !== id);
      return {
        ...open,
        own: ships[id] ?? [],
        foeSunk: ships[foe] ? ships[foe].filter((ship) => sunk(ship, state.shots[id] ?? [])) : [],
        hits: Object.fromEntries(state.order.map((p) => {
          const other = state.order.find((o) => o !== p);
          const cells = new Set((ships[other] ?? []).flat());
          return [p, state.shots[p].filter((c) => cells.has(c))];
        })),
        fleets: state.over ? ships : undefined,
      };
    },
  };
})();
