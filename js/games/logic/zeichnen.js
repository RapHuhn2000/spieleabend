// Regeln der Zeichenspiele: Montagsmaler, Skribbl.io-Art, Gartic-Phone-Art.
// Strich: { c: Farbe 0–7, w: Breite 1–3, p: [x, y, x, y, …] } mit Werten 0–1000.
import { base, best, copy, drop, end, fail, isInt, pick, shuffle } from './kit.js';
import { BEGRIFFE } from './woerter.js';
import { simple } from './party.js';

const MAX_STROKES = 250;
const MAX_POINTS = 9000;

function stroke(list, raw) {
  const p = raw?.p;
  if (!Array.isArray(p) || p.length < 2 || p.length > 400 || p.length % 2 || !p.every((v) => isInt(v, 0, 1000)) || !isInt(raw.c, 0, 7) || !isInt(raw.w, 1, 3)) fail('Ungültiger Strich.');
  const used = list.reduce((n, s) => n + s.p.length, 0);
  if (list.length >= MAX_STROKES || used + p.length > MAX_POINTS) fail('Das Bild ist voll.');
  list.push({ c: raw.c, w: raw.w, p: [...p] });
}

/** Ein Spiel „eine Person zeichnet, die anderen raten“. */
function guessing({ seconds, choose, winnerOnly }) {
  const tally = (s) => { for (const id of s.order) s.tally[id] = `${s.score[id]} Punkte${s.order[s.drawer] === id ? ' · ✏️' : ''}`; };
  const actors = (s) => {
    if (s.over) return [];
    if (s.phase === 'choose') return [s.order[s.drawer]];
    return s.order.filter((id, i) => i !== s.drawer && !s.solved.includes(id));
  };

  function begin(s, rnd) {
    const open = shuffle(BEGRIFFE.filter((w) => !s.used.includes(w)), rnd);
    Object.assign(s, { strokes: [], solved: [], feed: [], misses: 0 });
    if (choose) Object.assign(s, { phase: 'choose', options: open.slice(0, 3), word: null });
    else Object.assign(s, { phase: 'draw', options: [], word: open[0] });
    if (s.word) s.used.push(s.word);
  }

  function finish(s, rnd) {
    const msg = `${s.word ? `Das Wort war „${s.word}“.` : ''} ${s.solved.length ? '' : 'Niemand hat es erraten.'}`.trim();
    s.turns += 1;
    if (s.turns >= s.order.length * s.rounds) {
      tally(s);
      end(s, best(s.order, (id) => s.score[id]), msg);
      return;
    }
    s.drawer = (s.drawer + 1) % s.order.length;
    begin(s, rnd);
    s.msg = msg;
    tally(s);
  }

  return {
    actors,
    create(ids, rnd, settings = {}) {
      const s = { ...base(ids), score: Object.fromEntries(ids.map((id) => [id, 0])), drawer: 0, turns: 0, rounds: settings.rounds ?? 2, seconds: settings.seconds ?? seconds, used: [] };
      begin(s, rnd);
      tally(s);
      return s;
    },
    timer: (s) => (s.phase === 'choose' ? 20 : s.seconds),
    clockKey: (s) => `${s.turns}|${s.phase}`,
    expire(state, rnd) {
      const s = copy(state);
      if (s.phase === 'choose') {
        s.word = s.options[0];
        s.used.push(s.word);
        s.phase = 'draw';
      } else finish(s, rnd);
      return s;
    },
    action(state, id, move, rnd) {
      if (state.over) fail('Die Runde ist vorbei.');
      const s = copy(state);
      const drawer = s.order[s.drawer];
      s.msg = '';
      if (s.phase === 'choose') {
        if (id !== drawer || move?.type !== 'choose' || !isInt(move.i, 0, s.options.length - 1)) fail('Warte auf die Wortwahl.');
        s.word = s.options[move.i];
        s.used.push(s.word);
        s.phase = 'draw';
      } else if (id === drawer) {
        if (move?.type === 'stroke') stroke(s.strokes, move.stroke);
        else if (move?.type === 'clear') s.strokes = [];
        else if (move?.type === 'skip') finish(s, rnd);
        else fail('Zeichne oder gib auf.');
      } else {
        const text = String(move?.text ?? '').trim().slice(0, 30);
        if (move?.type !== 'guess' || !text || !actors(s).includes(id)) fail('Du hast es schon erraten.');
        if (simple(text) === simple(s.word)) {
          // Schnelle Treffer bringen mehr
          const points = winnerOnly ? 2 : Math.max(2, 10 - s.solved.length * 2);
          s.score[id] += points;
          s.score[drawer] += winnerOnly ? 1 : s.solved.length ? 1 : 5;
          s.solved.push(id);
          s.feed.push({ id, text: '✅ erraten!' });
          if (winnerOnly || !actors(s).length) finish(s, rnd);
          else tally(s);
        } else {
          s.feed.push({ id, text });
          s.misses += 1;
          if (s.misses > s.order.length * 40) finish(s, rnd);
        }
        s.feed = s.feed.slice(-8);
      }
      return s;
    },
    auto(state, id, rnd = Math.random) {
      if (state.phase === 'choose') return { type: 'choose', i: 0 };
      return { type: 'guess', text: rnd() < 0.3 ? state.word : pick(BEGRIFFE, rnd) };
    },
    view(state, id) {
      const { word, options, used, ...open } = state;
      const drawer = state.order[state.drawer] === id;
      return {
        ...open,
        drawerId: state.order[state.drawer],
        word: drawer || state.solved.includes(id) || state.over ? word : null,
        length: word ? word.length : 0,
        options: drawer ? options : [],
      };
    },
    removePlayer(state, id) {
      const s = copy(state);
      const index = s.order.indexOf(id);
      if (index < 0) return s;
      const wasDrawer = index === s.drawer;
      drop(s, id);
      delete s.score[id];
      s.solved = s.solved.filter((x) => x !== id);
      if (index < s.drawer) s.drawer -= 1;
      if (s.over) return s;
      if (s.order.length < 2) end(s, [...s.order], 'Zu wenige Leute – Spiel beendet.');
      else {
        s.drawer %= s.order.length;
        if (wasDrawer) { begin(s, Math.random); tally(s); }
        else if (s.phase === 'draw' && !actors(s).length) finish(s, Math.random);
      }
      return s;
    },
  };
}

export const montagsmaler = guessing({ seconds: 60, choose: false, winnerOnly: true });
export const skribbl = guessing({ seconds: 80, choose: true, winnerOnly: false });

/* ---------- Stille Post mit Zeichnen ---------- */
export const gartic = (() => {
  const kind = (step) => (step === 0 ? 'write' : step % 2 ? 'draw' : 'describe');
  const actors = (s) => {
    if (s.over) return [];
    if (s.phase === 'show') return [s.order[0]];
    return s.order.filter((id) => !s.done.includes(id));
  };
  /** Welche Kette bearbeitet diese Person in diesem Schritt? */
  const chainOf = (s, id) => {
    const n = s.players.length;
    return (s.players.indexOf(id) - s.step + n * 8) % n;
  };

  function advance(s) {
    for (const id of s.order) {
      const chain = s.chains[chainOf(s, id)];
      if (!chain.some((e) => e.step === s.step)) {
        const entry = s.draft[id] ?? [];
        chain.push({ step: s.step, by: id, type: kind(s.step), strokes: kind(s.step) === 'draw' ? entry : null, text: kind(s.step) === 'draw' ? null : '…' });
      }
    }
    s.step += 1;
    s.done = [];
    s.draft = {};
    if (s.step >= s.players.length) {
      s.phase = 'show';
      s.shown = { chain: 0, item: 1 };
      s.msg = 'Jetzt wird aufgelöst!';
    }
  }

  return {
    actors, kind,
    create(ids) {
      return { ...base(ids), players: [...ids], chains: ids.map(() => []), step: 0, phase: 'work', done: [], draft: {}, shown: null, msg: 'Denk dir einen Satz aus.' };
    },
    timer: (s) => (s.phase === 'show' ? 0 : kind(s.step) === 'draw' ? 120 : 60),
    clockKey: (s) => `${s.step}|${s.phase}`,
    expire(state) {
      const s = copy(state);
      advance(s);
      return s;
    },
    action(state, id, move) {
      if (!actors(state).includes(id)) fail('Du bist schon fertig.');
      const s = copy(state);
      if (s.phase === 'show') {
        if (move?.type !== 'next') fail('Unbekannter Zug.');
        s.shown.item += 1;
        if (s.shown.item > s.chains[s.shown.chain].length) {
          if (s.shown.chain + 1 >= s.chains.length) end(s, [...s.order], 'Alle Ketten gezeigt. Schön war’s!');
          else s.shown = { chain: s.shown.chain + 1, item: 1 };
        }
        return s;
      }
      const now = kind(s.step);
      const chain = s.chains[chainOf(s, id)];
      if (now === 'draw' && move?.type === 'stroke') stroke((s.draft[id] ??= []), move.stroke);
      else if (now === 'draw' && move?.type === 'clear') s.draft[id] = [];
      else if (now === 'draw' && move?.type === 'done') {
        chain.push({ step: s.step, by: id, type: now, strokes: s.draft[id] ?? [], text: null });
        s.done.push(id);
      } else if (now !== 'draw' && move?.type === 'text') {
        const text = String(move.text ?? '').trim().slice(0, 80);
        if (!text) fail('Schreib etwas.');
        chain.push({ step: s.step, by: id, type: now, strokes: null, text });
        s.done.push(id);
      } else fail('Das geht gerade nicht.');
      if (s.done.length >= s.order.length) advance(s);
      return s;
    },
    auto(state, _id, rnd = Math.random) {
      if (state.phase === 'show') return { type: 'next' };
      return kind(state.step) === 'draw' ? { type: 'done' } : { type: 'text', text: pick(BEGRIFFE, rnd) };
    },
    view(state, id) {
      const { chains, draft, ...open } = state;
      if (state.phase === 'show') {
        const chain = chains[state.shown.chain];
        return { ...open, items: chain.slice(0, state.shown.item), starter: state.players[state.shown.chain] };
      }
      const previous = state.order.includes(id) && state.step ? chains[chainOf(state, id)].find((e) => e.step === state.step - 1) : null;
      return { ...open, task: kind(state.step), previous: previous ?? null, strokes: draft[id] ?? [] };
    },
    removePlayer(state, id) {
      const s = copy(state);
      if (!s.order.includes(id)) return s;
      drop(s, id);
      s.done = s.done.filter((x) => x !== id);
      delete s.draft[id];
      // Die Ketten bleiben stehen; fehlende Glieder werden übersprungen
      if (s.over) return s;
      if (s.order.length < 3) end(s, [...s.order], 'Zu wenige Leute für stille Post.');
      else if (s.phase === 'work' && s.done.length >= s.order.length) advance(s);
      return s;
    },
  };
})();
