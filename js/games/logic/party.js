// Regeln: Galgenmännchen, Stadt Land Fluss, Böse Karten, Werwolf, Codenames, Hitster.
import { base, best, copy, drop, end, fail, isInt, must, pick, shuffle, turnOf, showcase } from './kit.js';
import { BEGRIFFE, CODEWOERTER, KATEGORIEN, LIEDER, PACKS } from './woerter.js';

const clean = (value, max = 40) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
export const simple = (value) => clean(value, 60).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
const points = (s) => { for (const id of s.order) s.tally[id] = `${s.score[id]} Punkte`; };
const zero = (ids) => Object.fromEntries(ids.map((id) => [id, 0]));
const champions = (s) => best(s.order, (id) => s.score[id]);
const tooFew = (s, min) => { if (!s.over && s.order.length < min) end(s, champions(s), 'Zu wenige Leute – Spiel beendet.'); };

/* ---------- Galgenmännchen ---------- */
export const galgen = (() => {
  const LIVES = 8;
  const solved = (s) => [...s.word.toUpperCase()].every((ch) => s.guessed.includes(ch));
  function newWord(s, rnd) {
    let word;
    do word = pick(BEGRIFFE, rnd); while (s.used.includes(word));
    Object.assign(s, { word, guessed: [], wrong: 0 });
    s.used.push(word);
  }
  function close(s, msg, rnd) {
    s.msg = msg;
    s.round += 1;
    if (s.round > s.rounds) end(s, champions(s), msg);
    else newWord(s, rnd);
  }
  return {
    LIVES,
    create(ids, rnd, settings = {}) {
      const s = { ...base(ids), score: zero(ids), round: 1, rounds: settings.rounds ?? 5, used: [] };
      newWord(s, rnd);
      points(s);
      return s;
    },
    action(state, id, move, rnd) {
      must(state, id);
      const s = copy(state);
      const word = s.word.toUpperCase();
      const pass = () => { s.turn = (s.turn + 1) % s.order.length; };
      if (move?.type === 'letter') {
        const ch = clean(move.ch, 1).toUpperCase();
        if (!/^[A-ZÄÖÜ]$/.test(ch) || s.guessed.includes(ch)) fail('Den Buchstaben gab es schon.');
        s.guessed.push(ch);
        const hits = [...word].filter((c) => c === ch).length;
        if (hits) {
          s.score[id] += hits;
          s.msg = `{${id}} findet ${ch}.`;
          if (solved(s)) close(s, `Gelöst: ${s.word}!`, rnd);
        } else {
          s.wrong += 1;
          s.msg = `Kein ${ch}.`;
          pass();
          if (s.wrong >= LIVES) close(s, `Gehängt! Es war „${s.word}“.`, rnd);
        }
      } else if (move?.type === 'solve') {
        if (!clean(move.word)) fail('Schreib ein Wort.');
        if (simple(move.word) === simple(s.word)) {
          s.score[id] += 5;
          pass();
          close(s, `{${id}} löst: ${s.word}!`, rnd);
        } else {
          s.wrong += 1;
          s.msg = `„${clean(move.word, 20)}“ ist es nicht.`;
          pass();
          if (s.wrong >= LIVES) close(s, `Gehängt! Es war „${s.word}“.`, rnd);
        }
      } else fail('Unbekannter Zug.');
      points(s);
      return s;
    },
    auto(state, _id, rnd = Math.random) {
      const open = [...'ENISRATDHULCGMOBWFKZPVÄÜÖJYXQ'].filter((c) => !state.guessed.includes(c));
      return { type: 'letter', ch: open[Math.floor(rnd() * rnd() * open.length)] };
    },
    view(state) {
      const { word, used, ...open } = state;
      return { ...open, mask: [...word].map((c) => (state.over || [...c.toUpperCase()].every((ch) => state.guessed.includes(ch)) ? c : null)) };
    },
    removePlayer(state, id) {
      const s = copy(state);
      drop(s, id);
      delete s.score[id];
      tooFew(s, 2);
      return s;
    },
  };
})();

/* ---------- Stadt Land Fluss ---------- */
export const slf = (() => {
  const LETTERS = 'ABDEFGHIJKLMNOPRSTUWZ';
  const actors = (s) => (s.over ? [] : s.order.filter((id) => !s.ready.includes(id)));
  const valid = (s, answer) => simple(answer).startsWith(s.letter.toLowerCase()) && simple(answer).length > 1;

  function begin(s, rnd) {
    const open = [...LETTERS].filter((c) => !s.used.includes(c));
    s.letter = pick(open, rnd);
    s.used.push(s.letter);
    Object.assign(s, { phase: 'write', answers: Object.fromEntries(s.order.map((id) => [id, {}])), ready: [], stopper: null, veto: {}, gains: null });
  }

  const vetoed = (s, id, k) => (s.veto[`${id}:${k}`]?.length ?? 0) * 2 >= Math.max(2, s.order.length - 1);

  function rate(s) {
    const gains = zero(s.order);
    KATEGORIEN.forEach((_, k) => {
      const good = s.order.filter((id) => valid(s, s.answers[id][k]) && !vetoed(s, id, k));
      for (const id of good) {
        const same = good.filter((o) => simple(s.answers[o][k]) === simple(s.answers[id][k])).length;
        gains[id] += good.length === 1 ? 20 : same > 1 ? 5 : 10;
      }
    });
    return gains;
  }

  function toCheck(s) {
    s.phase = 'check';
    s.ready = [];
    s.msg = 'Prüft die Antworten. Unsinn könnt ihr anzweifeln.';
  }

  function score(s, rnd) {
    const gains = rate(s);
    for (const id of s.order) s.score[id] += gains[id];
    points(s);
    s.round += 1;
    const text = `Runde gewertet: ${s.order.map((id) => `{${id}} +${gains[id]}`).join(', ')}`;
    if (s.round > s.rounds) end(s, champions(s), text);
    else {
      begin(s, rnd);
      s.msg = text;
    }
  }

  return {
    actors,
    create(ids, rnd, settings = {}) {
      const s = { ...base(ids), score: zero(ids), round: 1, rounds: settings.rounds ?? 5, seconds: settings.seconds ?? 90, used: [], msg: '' };
      begin(s, rnd);
      points(s);
      return s;
    },
    timer: (s) => (s.phase === 'write' ? (s.stopper ? 10 : s.seconds) : 60),
    clockKey: (s) => `${s.round}|${s.phase}|${!!s.stopper}`,
    expire(state, rnd) {
      const s = copy(state);
      if (s.phase === 'write') toCheck(s);
      else score(s, rnd);
      return s;
    },
    action(state, id, move, rnd) {
      if (!actors(state).includes(id)) fail('Du bist schon fertig.');
      const s = copy(state);
      if (s.phase === 'write' && (move?.type === 'draft' || move?.type === 'done')) {
        if (Array.isArray(move.answers)) s.answers[id] = Object.fromEntries(move.answers.slice(0, KATEGORIEN.length).map((a, k) => [k, clean(a, 30)]));
        if (move.type === 'done') {
          s.ready.push(id);
          // Wer als Erste Person alles ausgefüllt hat, ruft „Stopp“
          if (!s.stopper && KATEGORIEN.every((_, k) => s.answers[id][k])) {
            s.stopper = id;
            s.msg = `{${id}} ruft STOPP! Noch 10 Sekunden.`;
          }
          if (s.ready.length === s.order.length) toCheck(s);
        }
      } else if (s.phase === 'check' && move?.type === 'veto') {
        if (!s.order.includes(move.who) || move.who === id || !isInt(move.k, 0, KATEGORIEN.length - 1)) fail('Das geht nicht.');
        const key = `${move.who}:${move.k}`;
        const list = s.veto[key] ?? [];
        s.veto[key] = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
      } else if (s.phase === 'check' && move?.type === 'next') {
        s.ready.push(id);
        if (s.ready.length === s.order.length) score(s, rnd);
      } else fail('Das geht gerade nicht.');
      return s;
    },
    auto(state, _id, rnd = Math.random) {
      if (state.phase === 'check') return { type: 'next' };
      const words = KATEGORIEN.map(() => (rnd() < 0.4 ? `${state.letter}${pick(['ano', 'ero', 'ina', 'ulla', 'orf'], rnd)}` : ''));
      return { type: 'done', answers: words };
    },
    view(state, id) {
      // Während des Schreibens sieht niemand fremde Antworten
      const answers = state.phase === 'check' ? state.answers : { [id]: state.answers[id] ?? {} };
      return { ...state, answers, preview: state.phase === 'check' ? rate(state) : null };
    },
    removePlayer(state, id) {
      const s = copy(state);
      drop(s, id);
      delete s.score[id];
      delete s.answers[id];
      s.ready = s.ready.filter((x) => x !== id);
      tooFew(s, 2);
      if (!s.over && s.ready.length === s.order.length) {
        if (s.phase === 'write') toCheck(s);
        else score(s, Math.random);
      }
      return s;
    },
  };
})();

/* ---------- Böse Karten ---------- */
export const cah = (() => {
  const actors = (s) => {
    if (s.over) return [];
    const judge = s.order[s.judge];
    return s.phase === 'pick' ? s.order.filter((id) => id !== judge && !s.played.some((p) => p.id === id)) : [judge];
  };
  const tally = (s) => { for (const id of s.order) s.tally[id] = `${s.score[id]} Punkte${s.order[s.judge] === id ? ' · 👑 entscheidet' : ''}`; };

  function refill(s, id, rnd) {
    while (s.hands[id].length < s.size) {
      if (!s.white.length) s.white = shuffle(s.used.splice(0), rnd);
      if (!s.white.length) return;
      s.hands[id].push(s.white.pop());
    }
  }
  function question(s, rnd) {
    if (!s.black.length) s.black = shuffle(s.blackUsed.splice(0), rnd);
    s.question = s.black.pop();
    s.blackUsed.push(s.question);
    s.phase = 'pick';
    s.played = [];
  }

  return {
    actors,
    create(ids, rnd, settings = {}) {
      const names = settings.pack && PACKS[settings.pack] ? [settings.pack] : Object.keys(PACKS);
      const white = shuffle(names.flatMap((n) => PACKS[n].weiss), rnd);
      const s = {
        ...base(ids), score: zero(ids), goal: settings.goal ?? 5, judge: 0, white, used: [],
        black: shuffle(names.flatMap((n) => PACKS[n].schwarz), rnd), blackUsed: [],
        // Die Hand ist so groß, dass immer genug Karten zum Nachziehen bleiben
        size: Math.max(3, Math.min(8, Math.floor(white.length / ids.length) - 2)), hands: Object.fromEntries(ids.map((id) => [id, []])), last: null,
      };
      for (const id of ids) refill(s, id, rnd);
      question(s, rnd);
      tally(s);
      return s;
    },
    action(state, id, move, rnd) {
      if (!actors(state).includes(id)) fail('Du bist nicht dran.');
      const s = copy(state);
      s.msg = '';
      if (s.phase === 'pick' && move?.type === 'play' && isInt(move.i, 0, s.hands[id].length - 1)) {
        const [card] = s.hands[id].splice(move.i, 1);
        s.played.push({ id, card });
        if (!actors(s).length || s.played.length === s.order.length - 1) {
          shuffle(s.played, rnd);
          s.phase = 'judge';
        }
      } else if (s.phase === 'judge' && move?.type === 'choose' && isInt(move.i, 0, s.played.length - 1)) {
        const win = s.played[move.i];
        s.score[win.id] += 1;
        s.last = { question: s.question, card: win.card, id: win.id };
        s.msg = `Punkt für {${win.id}}!`;
        showcase(s, s.question, [{ id: win.id, label: 'gewinnt', win: true, cards: [win.card] }]);
        s.used.push(...s.played.map((p) => p.card));
        for (const p of s.order) refill(s, p, rnd);
        if (s.score[win.id] >= s.goal) end(s, [win.id], s.msg);
        else {
          s.judge = (s.judge + 1) % s.order.length;
          question(s, rnd);
        }
      } else fail('Das geht gerade nicht.');
      tally(s);
      return s;
    },
    auto(state, id, rnd = Math.random) {
      if (state.phase === 'judge') return { type: 'choose', i: Math.floor(rnd() * state.played.length) };
      return { type: 'play', i: Math.floor(rnd() * state.hands[id ?? actors(state)[0]].length) };
    },
    view(state, id) {
      const { hands, white, used, black, blackUsed, played, ...open } = state;
      return {
        ...open,
        hand: hands[id] ?? [],
        judgeId: state.order[state.judge],
        // Beim Entscheiden ohne Namen, vorher nur die Anzahl
        cards: state.phase === 'judge' ? played.map((p) => p.card) : null,
        given: played.length,
        mine: played.find((p) => p.id === id)?.card ?? null,
      };
    },
    removePlayer(state, id) {
      const s = copy(state);
      const index = s.order.indexOf(id);
      if (index < 0) return s;
      const wasJudge = index === s.judge;
      drop(s, id);
      delete s.score[id];
      s.used.push(...s.hands[id]);
      delete s.hands[id];
      if (index < s.judge) s.judge -= 1;
      s.judge %= Math.max(1, s.order.length);
      s.played = s.played.filter((p) => p.id !== id);
      tooFew(s, 3);
      if (!s.over) {
        if (wasJudge) {
          for (const p of s.played) s.hands[p.id].push(p.card);
          s.played = [];
          s.phase = 'pick';
        } else if (s.phase === 'pick' && s.played.length === s.order.length - 1) s.phase = 'judge';
        tally(s);
      }
      return s;
    },
  };
})();

/* ---------- Werwolf ---------- */
export const werwolf = (() => {
  const living = (s) => s.order.filter((id) => !s.dead.includes(id));
  const wolves = (s) => living(s).filter((id) => s.roles[id] === 'wolf');
  const role = (s, name) => living(s).find((id) => s.roles[id] === name);

  function actors(s) {
    if (s.over) return [];
    if (s.phase === 'wolves') return wolves(s).filter((id) => !s.votes[id]);
    if (s.phase === 'seer') return [role(s, 'seer')].filter(Boolean);
    if (s.phase === 'witch') return [role(s, 'witch')].filter(Boolean);
    return living(s).filter((id) => !(id in s.votes));
  }
  const tally = (s) => {
    for (const id of s.order) s.tally[id] = s.dead.includes(id) ? `💀 ${NAMES[s.roles[id]]}` : 'lebt';
  };
  const NAMES = { wolf: 'Werwolf', seer: 'Seherin', witch: 'Hexe', villager: 'Dorfbewohner' };

  function check(s) {
    tally(s);
    const w = wolves(s).length;
    const others = living(s).length - w;
    if (!w) end(s, s.order.filter((id) => s.roles[id] !== 'wolf'), 'Alle Werwölfe sind tot – das Dorf gewinnt!');
    else if (w >= others) end(s, s.order.filter((id) => s.roles[id] === 'wolf'), 'Die Werwölfe haben das Dorf übernommen!');
    return s.over;
  }

  const top = (s) => {
    const counts = {};
    for (const target of Object.values(s.votes)) if (target) counts[target] = (counts[target] ?? 0) + 1;
    const most = Math.max(0, ...Object.values(counts));
    return Object.keys(counts).filter((id) => counts[id] === most);
  };

  /** Weiter zur nächsten Nachtphase oder zum Tag. */
  function step(s) {
    const chain = ['wolves', 'seer', 'witch', 'day'];
    let at = chain.indexOf(s.phase) + 1;
    while (at < 3 && !role(s, chain[at])) at += 1;
    s.phase = chain[at];
    s.votes = {};
    if (s.phase !== 'day') return;
    const died = [...new Set([s.healed ? null : s.victim, s.poison].filter(Boolean))];
    s.dead.push(...died);
    s.msg = died.length ? `Das Dorf erwacht. Tot: ${died.map((id) => `{${id}} (${NAMES[s.roles[id]]})`).join(', ')}.` : 'Das Dorf erwacht – niemand ist gestorben.';
    check(s);
  }

  function night(s) {
    Object.assign(s, { phase: 'wolves', votes: {}, victim: null, healed: false, poison: null });
    s.night += 1;
    s.msg += ' Die Nacht bricht an.';
  }

  function endWolves(s, rnd) {
    const found = top(s);
    s.victim = found.length ? pick(found, rnd) : null;
    step(s);
  }
  function lynch(s) {
    const found = top(s);
    if (found.length === 1) {
      s.dead.push(found[0]);
      s.msg = `Das Dorf verurteilt {${found[0]}} – ${NAMES[s.roles[found[0]]]}.`;
    } else s.msg = 'Keine Einigung – niemand wird verurteilt.';
    if (!check(s)) night(s);
  }

  return {
    actors, NAMES,
    secretTurns: (s) => s.phase !== 'day',
    create(ids, rnd, settings = {}) {
      const pool = ['wolf', ...(ids.length >= 8 ? ['wolf'] : []), 'seer', 'witch'];
      while (pool.length < ids.length) pool.push('villager');
      shuffle(pool, rnd);
      const s = {
        ...base(ids), roles: Object.fromEntries(ids.map((id, i) => [id, pool[i]])), dead: [], night: 0,
        seconds: settings.seconds ?? 120, heal: true, kill: true, seen: {}, msg: '',
      };
      night(s);
      tally(s);
      return s;
    },
    timer: (s) => (s.phase === 'day' ? s.seconds : 60),
    clockKey: (s) => `${s.night}|${s.phase}`,
    expire(state, rnd) {
      const s = copy(state);
      if (s.phase === 'wolves') endWolves(s, rnd);
      else if (s.phase === 'day') lynch(s);
      else step(s);
      tally(s);
      return s;
    },
    action(state, id, move, rnd) {
      if (!actors(state).includes(id)) fail('Du bist nicht dran.');
      const s = copy(state);
      const alive = (who) => living(s).includes(who);
      if (s.phase === 'wolves') {
        if (!alive(move?.target) || s.roles[move.target] === 'wolf') fail('Wähl ein Opfer.');
        s.votes[id] = move.target;
        if (!actors(s).length) endWolves(s, rnd);
      } else if (s.phase === 'seer') {
        if (move?.type === 'skip') step(s);
        else {
          if (!alive(move?.target) || move.target === id) fail('Wen willst du ansehen?');
          s.seen[move.target] = s.roles[move.target] === 'wolf';
          step(s);
        }
      } else if (s.phase === 'witch') {
        if (move?.type === 'heal' && s.heal && s.victim && !s.healed) { s.heal = false; s.healed = true; }
        else if (move?.type === 'poison' && s.kill && alive(move.target) && move.target !== id) { s.kill = false; s.poison = move.target; }
        else if (move?.type !== 'skip') fail('Das geht nicht.');
        // Beide Tränke in einer Nacht sind erlaubt
        if (move?.type === 'skip' || (!s.kill && (!s.heal || !s.victim))) step(s);
      } else {
        if (move?.target && !alive(move.target)) fail('Wähl jemanden, der lebt.');
        s.votes[id] = move?.target ?? null;
        if (!actors(s).length) lynch(s);
      }
      tally(s);
      return s;
    },
    auto(state, id, rnd = Math.random) {
      const me = id ?? actors(state)[0];
      const others = living(state).filter((p) => p !== me);
      if (state.phase === 'wolves') {
        const prey = others.filter((p) => state.roles[p] !== 'wolf');
        const chosen = Object.values(state.votes)[0];
        return { target: chosen ?? pick(prey, rnd) };
      }
      if (state.phase === 'seer') return { target: pick(others, rnd) };
      if (state.phase === 'witch') return state.heal && state.victim && !state.healed && rnd() < 0.5 ? { type: 'heal' } : { type: 'skip' };
      // Bots folgen der Mehrheit, sonst raten sie
      const leading = top(state).filter((p) => p !== me);
      return { target: leading[0] ?? pick(others, rnd) };
    },
    view(state, id) {
      const { roles, seen, votes, victim, poison, healed, ...open } = state;
      const me = roles[id];
      const dead = state.dead.includes(id);
      const known = {};
      for (const p of state.order) {
        if (state.over || p === id || state.dead.includes(p) || (me === 'wolf' && roles[p] === 'wolf')) known[p] = roles[p];
      }
      return {
        ...open,
        role: me ?? null,
        known,
        seen: me === 'seer' ? seen : {},
        votes: state.phase === 'day' || (state.phase === 'wolves' && (me === 'wolf' || dead)) ? votes : {},
        victim: me === 'witch' && state.phase === 'witch' ? victim : null,
        healed: me === 'witch' && state.phase === 'witch' && healed,
      };
    },
    removePlayer(state, id) {
      const s = copy(state);
      if (!s.order.includes(id)) return s;
      drop(s, id);
      delete s.roles[id];
      delete s.votes[id];
      s.dead = s.dead.filter((x) => x !== id);
      for (const [key, value] of Object.entries(s.votes)) if (value === id) delete s.votes[key];
      if (s.victim === id) s.victim = null;
      if (s.poison === id) s.poison = null;
      if (s.over || check(s)) return s;
      if (!actors(s).length) {
        if (s.phase === 'wolves') endWolves(s, Math.random);
        else if (s.phase === 'day') lynch(s);
        else step(s);
        tally(s);
      }
      return s;
    },
  };
})();

/* ---------- Codenames ---------- */
export const codenames = (() => {
  const teamOf = (s, id) => (s.teams[0].includes(id) ? 0 : 1);
  const master = (s, t) => s.teams[t][0];
  function actors(s) {
    if (s.over) return [];
    if (s.phase === 'clue') return [master(s, s.team)];
    return s.teams[s.team].slice(1);
  }
  const left = (s, t) => s.key.filter((k, i) => k === t && !s.open[i]).length;
  const tally = (s) => {
    for (const id of s.order) {
      const t = teamOf(s, id);
      s.tally[id] = `${t ? '🔵' : '🔴'} ${master(s, t) === id ? 'Chef · ' : ''}${left(s, t)} offen`;
    }
  };
  const win = (s, t, msg) => end(s, [...s.teams[t]], msg);
  const swap = (s) => {
    s.team = 1 - s.team;
    s.phase = 'clue';
    s.clue = null;
  };
  return {
    actors, teamOf,
    create(ids, rnd) {
      const mixed = shuffle([...ids], rnd);
      const s = {
        ...base(ids), teams: [mixed.filter((_, i) => i % 2 === 0), mixed.filter((_, i) => i % 2 === 1)],
        words: shuffle([...CODEWOERTER], rnd).slice(0, 25),
        key: shuffle([...Array(9).fill(0), ...Array(8).fill(1), ...Array(7).fill(2), 3], rnd), // 2 neutral, 3 Attentäter
        open: Array(25).fill(false), team: 0, phase: 'clue', clue: null,
        msg: 'Team Rot beginnt.',
      };
      tally(s);
      return s;
    },
    action(state, id, move) {
      if (!actors(state).includes(id)) fail('Du bist nicht dran.');
      const s = copy(state);
      if (s.phase === 'clue') {
        const word = clean(move?.word, 24);
        if (move?.type !== 'clue' || !word || word.includes(' ') || !isInt(move.n, 0, 9)) fail('Ein Wort und eine Zahl.');
        if (s.words.some((w, i) => !s.open[i] && simple(w) === simple(word))) fail('Das Wort liegt auf dem Tisch.');
        s.clue = { word, n: move.n, used: 0 };
        s.phase = 'guess';
        s.msg = `Hinweis: ${word} (${move.n})`;
      } else if (move?.type === 'stop') {
        if (!s.clue.used) fail('Erst mindestens einmal raten.');
        swap(s);
        s.msg = `{${id}} beendet den Zug.`;
      } else {
        if (move?.type !== 'guess' || !isInt(move.i, 0, 24) || s.open[move.i]) fail('Diese Karte geht nicht.');
        s.open[move.i] = true;
        const k = s.key[move.i];
        const team = s.team;
        if (k === 3) win(s, 1 - team, `${s.words[move.i]} – der Attentäter!`);
        else if (!left(s, 0)) win(s, 0, 'Team Rot hat alle Agenten gefunden!');
        else if (!left(s, 1)) win(s, 1, 'Team Blau hat alle Agenten gefunden!');
        else if (k === team) {
          s.clue.used += 1;
          s.msg = `${s.words[move.i]} war richtig. Hinweis: ${s.clue.word} (${s.clue.n})`;
          if (s.clue.n && s.clue.used > s.clue.n) swap(s);
        } else {
          s.msg = `${s.words[move.i]} war ${k === 2 ? 'neutral' : 'vom anderen Team'}.`;
          swap(s);
        }
      }
      tally(s);
      return s;
    },
    auto(state, _id, rnd = Math.random) {
      if (state.phase === 'clue') return { type: 'clue', word: pick(['Natur', 'Essen', 'Tier', 'Technik', 'Reise', 'Musik'], rnd) + '?', n: 1 };
      if (state.clue.used >= 1) return { type: 'stop' };
      return { type: 'guess', i: pick([...Array(25).keys()].filter((i) => !state.open[i]), rnd) };
    },
    view(state, id) {
      const sees = state.over || master(state, 0) === id || master(state, 1) === id;
      return { ...state, key: state.key.map((k, i) => (sees || state.open[i] ? k : null)), spy: sees && !state.over };
    },
    removePlayer(state, id) {
      const s = copy(state);
      if (!s.order.includes(id)) return s;
      const t = teamOf(s, id);
      drop(s, id);
      s.teams[t] = s.teams[t].filter((x) => x !== id);
      if (s.over) return s;
      // Jedes Team braucht Chef und mindestens eine ratende Person
      if (s.teams[t].length < 2) win(s, 1 - t, 'Ein Team ist zu klein geworden.');
      else tally(s);
      return s;
    },
  };
})();

/* ---------- Hitster ---------- */
export const hitster = (() => {
  const HOST = 'p1';
  const MAX_CHIPS = 5;
  // Für Titel und Interpret zählt nur, was man hört: keine Klammern, Satzzeichen oder Leerzeichen
  const bare = (text) => simple(String(text ?? '').replace(/\(.*?\)/g, '')).replace(/[^a-z0-9]/g, '');
  const named = (guess, real) => {
    const g = bare(guess);
    const r = bare(real);
    return g.length > 0 && (g === r || (g.length >= 4 && r.includes(g)));
  };
  const count = (s) => { for (const id of s.order) s.tally[id] = `${s.lines[id].length}/${s.goal} Karten · 🪙 ${s.chips[id]}`; };
  const fits = (line, i, year) => (i === 0 || line[i - 1].year <= year) && (i === line.length || year <= line[i].year);
  // Eine offen liegende Karte; cover === null heißt „noch nicht gesucht“
  const card = (song, cover = null) => ({ song, year: LIEDER[song][0], title: LIEDER[song][1], cover });
  const isImage = (url) => typeof url === 'string' && /^https:\/\/[a-z0-9.-]+\.mzstatic\.com\//i.test(url);
  function draw(s) {
    s.song = s.deck.pop() ?? null;
    s.url = null;
    s.failed = false;
    s.cover = null;
    s.phase = 'place';
    s.pick = null;
    s.guess = null;
    s.calls = [];
    s.passed = [];
  }
  /** Wer darf jetzt noch „Hitster!“ rufen? */
  const waiting = (s) => {
    if (s.calls.length >= s.lines[turnOf(s)].length) return []; // alle anderen Stellen belegt
    return s.order.filter((p) => p !== turnOf(s) && s.chips[p] > 0 && !s.passed.includes(p) && !s.calls.some((c) => c.id === p));
  };
  const insert = (line, item) => line.splice(line.findIndex((c) => c.year > item.year) >>> 0, 0, item);
  const reveal = (s, id, right) => {
    const [year, title, artist] = LIEDER[s.song];
    s.last = { year, title, artist, cover: s.cover, right, id };
  };
  function advance(s, id) {
    count(s);
    if (s.lines[id].length >= s.goal) { end(s, [id], s.msg); return; }
    draw(s);
    if (s.song === null) end(s, best(s.order, (p) => s.lines[p].length), 'Alle Lieder gespielt.');
    else s.turn = (s.turn + 1) % s.order.length;
  }
  function resolve(s) {
    const id = turnOf(s);
    const line = s.lines[id];
    const [year, title, artist] = LIEDER[s.song];
    const right = fits(line, s.pick, year);
    const thief = right ? null : s.calls.find((c) => fits(line, c.i, year))?.id ?? null;
    const bonus = s.guess && named(s.guess.title, title) && named(s.guess.artist, artist) && s.chips[id] < MAX_CHIPS;
    reveal(s, id, right);
    if (bonus) s.chips[id] += 1;
    if (right) line.splice(s.pick, 0, card(s.song, s.cover));
    if (thief) insert(s.lines[thief], card(s.song, s.cover));
    s.msg = `${right ? '✅ Richtig' : '❌ Daneben'}: ${title} – ${artist} (${year})`
      + (thief ? ` · {${thief}} schnappt sich die Karte!` : '')
      + (bonus ? ` · {${id}} bekommt 1 🪙` : '');
    if (thief && s.lines[thief].length >= s.goal) { count(s); end(s, [thief], s.msg); return; }
    advance(s, id);
  }
  return {
    create(ids, rnd, settings = {}) {
      const deck = shuffle([...LIEDER.keys()], rnd);
      const s = { ...base(ids), goal: settings.goal ?? 7, deck, lines: {}, chips: {}, last: null };
      for (const id of ids) {
        s.lines[id] = [card(deck.pop())];
        s.chips[id] = 2;
      }
      draw(s);
      count(s);
      return s;
    },
    action(state, id, move) {
      // Die Hörprobe liefert das Gerät des Gastgebers nach
      if (move?.type === 'retry') {
        if (id !== HOST || state.over) fail('Nur der Gastgeber lädt die Musik.');
        return { ...copy(state), failed: false, msg: '' };
      }
      // Cover für die Startkarten, die nie angespielt werden
      if (move?.type === 'art') {
        if (id !== HOST) fail('Nur der Gastgeber lädt die Musik.');
        const s = copy(state);
        const cover = isImage(move.cover) ? move.cover.slice(0, 500) : '';
        for (const item of Object.values(s.lines).flat()) if (item.song === move.song && item.cover === null) item.cover = cover;
        return s;
      }
      if (move?.type === 'url') {
        if (id !== HOST || state.over) fail('Nur der Gastgeber lädt die Musik.');
        const s = copy(state);
        if (move.song !== s.song) return s;
        // Netzfehler: Lied behalten, sonst wäre der Stapel schnell leer
        if (move.error) {
          s.failed = true;
          s.msg = 'Die Musik lädt nicht. Der Gastgeber kann es nochmal versuchen.';
          return s;
        }
        if (typeof move.url === 'string' && /^https:\/\/[a-z0-9.-]+\.apple\.com\//i.test(move.url)) {
          s.url = move.url.slice(0, 500);
          if (isImage(move.cover)) s.cover = move.cover.slice(0, 500);
        } else {
          s.msg = 'Zu diesem Lied gibt es keine Hörprobe – neues Lied.';
          draw(s);
          if (s.song === null) end(s, best(s.order, (p) => s.lines[p].length), 'Keine Lieder mehr.');
        }
        return s;
      }
      const s = copy(state);
      if (s.over) fail('Das Spiel ist vorbei.');
      if (s.phase === 'challenge') {
        if (!waiting(s).includes(id)) fail('Du bist gerade nicht dran.');
        if (move?.type === 'pass') s.passed.push(id);
        else {
          const line = s.lines[turnOf(s)];
          if (move?.type !== 'hitster' || !isInt(move.i, 0, line.length)) fail('Wo soll das Lied hin?');
          if (move.i === s.pick || s.calls.some((c) => c.i === move.i)) fail('Die Stelle ist schon belegt.');
          s.chips[id] -= 1;
          s.calls.push({ id, i: move.i });
          s.msg = `🗣️ {${id}} ruft Hitster!`;
          count(s);
        }
        if (!waiting(s).length) resolve(s);
        return s;
      }
      must(state, id);
      const line = s.lines[id];
      if (move?.type === 'skip') {
        if (s.chips[id] < 1) fail('Dafür brauchst du 1 Chip.');
        s.chips[id] -= 1;
        const [year, title, artist] = LIEDER[s.song];
        s.last = { year, title, artist, cover: s.cover, right: null, id };
        s.msg = `⏭ {${id}} überspringt: ${title} – ${artist} (${year})`;
        draw(s);
        count(s);
        if (s.song === null) end(s, best(s.order, (p) => s.lines[p].length), 'Alle Lieder gespielt.');
        return s;
      }
      if (move?.type === 'buy') {
        if (s.chips[id] < 3) fail('Dafür brauchst du 3 Chips.');
        s.chips[id] -= 3;
        const [year, title, artist] = LIEDER[s.song];
        reveal(s, id, true);
        insert(line, card(s.song, s.cover));
        s.msg = `🛒 {${id}} kauft die Karte: ${title} – ${artist} (${year})`;
        advance(s, id);
        return s;
      }
      if (move?.type !== 'place' || !isInt(move.i, 0, line.length)) fail('Wo soll das Lied hin?');
      s.pick = move.i;
      s.guess = { title: clean(move.title, 60), artist: clean(move.artist, 60) };
      s.phase = 'challenge';
      s.msg = `{${id}} hat getippt. Stimmt das? Sonst „Hitster!“ rufen.`;
      if (!waiting(s).length) resolve(s);
      return s;
    },
    actors: (s) => (s.over ? [] : s.phase === 'challenge' ? waiting(s) : [turnOf(s)]),
    auto(state, _id, rnd = Math.random) {
      if (state.phase === 'challenge') return { type: 'pass' };
      const line = state.lines[turnOf(state)];
      const year = LIEDER[state.song][0];
      const right = [...Array(line.length + 1).keys()].find((i) => fits(line, i, year));
      return { type: 'place', i: rnd() < 0.55 ? right : Math.floor(rnd() * (line.length + 1)) };
    },
    view(state, id) {
      // Cover und Titelraten bleiben bis zum Aufdecken geheim
      const { deck, song, cover, guess, ...open } = state;
      const lookup = id === HOST && !state.url && !state.failed && song !== null ? { song, title: LIEDER[song][1], artist: LIEDER[song][2] } : null;
      const bare = id === HOST ? Object.values(state.lines).flat().find((c) => c.cover === null) : null;
      const art = bare ? { song: bare.song, title: LIEDER[bare.song][1], artist: LIEDER[bare.song][2] } : null;
      return { ...open, lookup, art };
    },
    removePlayer(state, id) {
      const s = copy(state);
      const wasActive = turnOf(s) === id;
      drop(s, id);
      delete s.lines[id];
      delete s.chips[id];
      if (!s.over && s.order.length < 2) end(s, [...s.order], 'Zu wenige Leute – Spiel beendet.');
      if (!s.over && s.phase === 'challenge') {
        s.calls = s.calls.filter((c) => c.id !== id);
        if (wasActive) Object.assign(s, { phase: 'place', pick: null, guess: null, calls: [], passed: [] });
        else if (!waiting(s).length) resolve(s);
      }
      return s;
    },
  };
})();
