// Ansichten: Galgenmännchen, Stadt Land Fluss, Böse Karten, Werwolf, Codenames, Hitster.
import { el, grid, standard, svg } from './kit.js';
import { KATEGORIEN } from '../logic/woerter.js';
import { galgen as gl } from '../logic/party.js';

const make = (tag, cls, text, onClick) => {
  const node = el(tag, cls, text);
  if (tag === 'button') { node.type = 'button'; if (onClick) node.onclick = onClick; }
  return node;
};
const btn = (label, onClick, cls = '') => make('button', `btn ${cls}`, label, onClick);
const row = (cls, ...nodes) => {
  const node = el('div', cls);
  node.append(...nodes);
  return node;
};
/** Eingabefeld mit Knopf; Enter schickt ab. */
function entry(placeholder, label, submit, max = 40) {
  const form = el('form', 'entry');
  const input = el('input', 'input');
  input.placeholder = placeholder;
  input.maxLength = max;
  input.autocomplete = 'off';
  const send = btn(label, null, 'primary');
  send.type = 'submit';
  form.append(input, send);
  form.onsubmit = (event) => {
    event.preventDefault();
    if (input.value.trim()) { submit(input.value.trim()); input.value = ''; }
  };
  return { form, input };
}

const GALLOWS = ['M10 110H70', 'M25 110V10', 'M25 10H75V25', 'M75 25a10 10 0 1 0 .1 0', 'M75 45V75', 'M75 52L60 65M75 52L90 65', 'M75 75L62 98', 'M75 75L88 98'];

export const galgenView = standard(({ keep, api }) => {
  const solve = entry('Ganzes Wort lösen', 'Lösen', (word) => api.send({ type: 'solve', word }), 30);
  keep.append(solve.form);
  let drawn = 0;
  return ({ state, mine, stage, send }) => {
    const art = svg('svg', { viewBox: '0 0 100 120', class: 'gallows' });
    GALLOWS.slice(0, state.wrong).forEach((d, i) => art.append(svg('path', { d, fill: 'none', stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round', pathLength: 1, class: i >= drawn ? 'sketch' : '' })));
    drawn = state.wrong;
    stage.append(el('p', 'caption', `Wort ${Math.min(state.round, state.rounds)}/${state.rounds} · ${gl.LIVES - state.wrong} Fehler übrig`), art);
    stage.append(row('letters', ...state.mask.map((c) => el('span', c ? 'letter' : 'letter blank', c ?? ''))));
    const keys = el('div', 'keys');
    for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ') {
      const key = make('button', 'key', ch, () => send({ type: 'letter', ch }));
      key.disabled = !mine || state.guessed.includes(ch);
      keys.append(key);
    }
    stage.append(keys);
    solve.form.hidden = !mine;
  };
});

export const slfView = standard(({ keep, api }) => {
  const form = el('div', 'slf');
  let timer = 0;
  const values = () => inputs.map((i) => i.value.trim());
  const inputs = KATEGORIEN.map((name) => {
    const label = el('label', 'field-row');
    const input = el('input', 'input');
    input.maxLength = 30;
    input.autocomplete = 'off';
    input.oninput = () => {
      clearTimeout(timer);
      timer = setTimeout(() => api.send({ type: 'draft', answers: values() }), 500);
    };
    label.append(el('span', '', name), input);
    form.append(label);
    return input;
  });
  form.append(btn('✋ Fertig', () => {
    clearTimeout(timer);
    api.send({ type: 'done', answers: values() });
  }, 'primary big'));
  keep.append(form);
  let round = 0;
  let stopped = false;

  const paint = ({ state, me, mine, name, stage, button, send }) => {
    if (state.round !== round) {
      round = state.round;
      stopped = false;
      inputs.forEach((input, k) => { input.value = state.answers[me]?.[k] ?? ''; });
    }
    // Bei „Stopp“ sofort sichern, was schon dasteht
    if (state.stopper && !stopped && mine && state.phase === 'write') {
      stopped = true;
      api.send({ type: 'draft', answers: values() });
    }
    form.hidden = !(state.phase === 'write' && mine);
    if (state.phase === 'write') {
      stage.append(el('p', 'caption', `Runde ${state.round}/${state.rounds}`), el('p', 'bigletter', state.letter));
      if (!mine) stage.append(el('p', 'caption', 'Fertig – warte auf die anderen.'));
      return;
    }
    KATEGORIEN.forEach((category, k) => {
      const list = el('div', 'group');
      list.append(el('span', 'who', `${category} mit ${state.letter}`));
      for (const id of state.order) {
        const answer = state.answers[id]?.[k] || '–';
        const doubts = state.veto[`${id}:${k}`]?.length ?? 0;
        list.append(make(id !== me && mine && answer !== '–' ? 'button' : 'span', `chip ${doubts ? 'doubt' : ''}`,
          `${name(id)}: ${answer}${doubts ? ` 🚫${doubts}` : ''}`, () => send({ type: 'veto', who: id, k })));
      }
      stage.append(list);
    });
    stage.append(el('p', 'caption', `Punkte dieser Runde: ${state.order.map((id) => `${name(id)} ${state.preview[id]}`).join(' · ')}`));
    if (mine) button('Weiter', { type: 'next' }, 'primary');
  };
  paint.destroy = () => clearTimeout(timer);
  return paint;
});

export const cahView = standard(() => ({ state, me, mine, name, stage, send }) => {
  const judge = state.judgeId === me;
  stage.append(el('div', 'bigcard black', state.question));
  if (state.last) stage.append(el('p', 'caption', `Zuletzt: „${state.last.card}“ von ${name(state.last.id)}`));
  if (state.phase === 'pick') {
    if (judge) {
      stage.append(el('p', 'caption', `Du entscheidest. ${state.given}/${state.order.length - 1} Karten liegen.`));
      stage.append(row('cards', ...Array.from({ length: state.given }, () => el('div', 'pcard back', '✦'))));
    } else if (state.mine) stage.append(el('p', 'caption', 'Deine Antwort:'), el('div', 'bigcard', state.mine));
    stage.append(row('answers', ...state.hand.map((card, i) => make(mine && !judge ? 'button' : 'div', 'bigcard', card, () => send({ type: 'play', i })))));
  } else {
    stage.append(el('p', 'caption', judge ? 'Welche Antwort ist die beste?' : `${name(state.judgeId)} wählt…`));
    stage.append(row('answers', ...state.cards.map((card, i) => make(judge ? 'button' : 'div', 'bigcard', card, () => send({ type: 'choose', i })))));
  }
});

const ROLE = {
  wolf: ['🐺', 'Werwolf', 'Einigt euch nachts auf ein Opfer.'],
  seer: ['🔮', 'Seherin', 'Sieh dir jede Nacht eine Person an.'],
  witch: ['🧪', 'Hexe', 'Du hast einen Heiltrank und einen Gifttrank.'],
  villager: ['🧑‍🌾', 'Dorfbewohner', 'Finde die Wölfe und stimm sie heraus.'],
};

export const werwolfView = standard(() => {
  let poison = false;
  let data = null;
  const draw = () => {
    const { state, me, mine, name, stage, send } = data;
    stage.replaceChildren();
    const [icon, title, hint] = ROLE[state.role] ?? ['👀', 'Zuschauer', ''];
    const dead = state.dead.includes(me);
    const night = state.phase !== 'day';
    stage.classList.toggle('night', night);
    stage.append(el('p', 'bigletter', icon), el('p', 'caption', `${title}${dead ? ' (ausgeschieden)' : ''}`), el('p', 'goal', hint));
    stage.append(el('p', 'caption', night ? `🌙 Nacht ${state.night} – Augen zu!` : '☀️ Tag – diskutiert und stimmt ab'));
    const alive = state.order.filter((id) => !state.dead.includes(id));
    const label = (id) => {
      const extra = [];
      if (state.known[id] === 'wolf') extra.push('🐺');
      if (id in state.seen) extra.push(state.seen[id] ? '🔮 Wolf!' : '🔮 harmlos');
      const votes = Object.values(state.votes).filter((v) => v === id).length;
      if (votes) extra.push(`🗳 ${votes}`);
      return `${name(id)} ${extra.join(' ')}`;
    };
    const choose = (ids, onPick) => stage.append(row('choices', ...ids.map((id) => btn(label(id), () => onPick(id)))));
    if (!mine) {
      if (!night) stage.append(row('choices', ...alive.map((id) => el('span', 'chip', label(id)))));
      return;
    }
    if (state.phase === 'wolves') choose(alive.filter((id) => state.known[id] !== 'wolf'), (target) => send({ target }));
    else if (state.phase === 'seer') choose(alive.filter((id) => id !== me), (target) => send({ target }));
    else if (state.phase === 'witch') {
      if (state.victim) stage.append(el('p', 'caption', `Die Wölfe haben ${name(state.victim)} gewählt.`));
      if (state.heal && state.victim) stage.append(btn('💚 Heilen', () => send({ type: 'heal' }), 'primary'));
      if (state.kill) stage.append(btn(poison ? 'Doch nicht vergiften' : '☠️ Jemanden vergiften', () => { poison = !poison; draw(); }));
      if (poison) choose(alive.filter((id) => id !== me), (target) => send({ type: 'poison', target }));
      stage.append(btn('Nichts tun', () => send({ type: 'skip' })));
    } else {
      choose(alive.filter((id) => id !== me), (target) => send({ target }));
      stage.append(btn('Enthalten', () => send({ target: null })));
    }
  };
  return (ctx) => {
    data = ctx;
    poison = false;
    draw();
  };
});

export const codenamesView = standard(({ keep, api }) => {
  const count = el('select', 'input');
  for (let n = 1; n <= 9; n++) count.add(new Option(String(n), String(n)));
  const clue = entry('Hinweis (ein Wort)', 'Geben', (word) => api.send({ type: 'clue', word, n: Number(count.value) }), 24);
  clue.form.insertBefore(count, clue.form.lastChild);
  keep.append(clue.form);
  let seen = [];
  return ({ state, me, mine, name, stage, button, send }) => {
    const team = state.teams[0].includes(me) ? 'Rot' : state.teams[1].includes(me) ? 'Blau' : '–';
    const boss = state.teams.some((t) => t[0] === me);
    stage.append(el('p', 'caption', `Du: Team ${team}${boss ? ' (Chef)' : ''} · dran: ${state.team ? '🔵 Blau' : '🔴 Rot'}`));
    state.teams.forEach((ids, t) => stage.append(el('p', 'goal', `${t ? '🔵' : '🔴'} ${ids.map((id, i) => `${name(id)}${i ? '' : ' (Chef)'}`).join(', ')}`)));
    stage.append(grid(5, 5, (x, y) => {
      const i = y * 5 + x;
      const k = state.key[i];
      return {
        text: state.words[i],
        className: `agent ${k === null ? '' : `k${k}`} ${state.open[i] ? 'shut' : ''} ${state.open[i] && !seen[i] ? 'flip' : ''}`,
        onClick: mine && state.phase === 'guess' && !state.open[i] ? () => send({ type: 'guess', i }) : null,
      };
    }, 'codes'));
    seen = [...state.open];
    clue.form.hidden = !(mine && state.phase === 'clue');
    if (mine && state.phase === 'guess') button('Zug beenden', { type: 'stop' });
  };
});

export const hitsterView = standard(({ keep, api }) => {
  const audio = new Audio();
  audio.preload = 'auto';
  const disc = el('div', 'record');
  const play = btn('▶️ Lied abspielen', () => {
    if (audio.paused) audio.play().catch(() => { play.textContent = '⚠️ Ton blockiert – nochmal'; });
    else audio.pause();
  }, 'primary big');
  audio.onplay = () => { play.textContent = '⏸ Pause'; disc.classList.add('spinning'); };
  audio.onpause = () => { play.textContent = '▶️ Lied abspielen'; disc.classList.remove('spinning'); };
  keep.append(disc, play);
  let asked = -1;
  let gone = false;

  /** Nur der Gastgeber bekommt „lookup“ und holt die 30-Sekunden-Hörprobe. */
  async function lookup({ song, title, artist }) {
    let url = null;
    let error = false;
    try {
      const query = new URLSearchParams({ term: `${artist} ${title}`, media: 'music', entity: 'song', limit: '5', country: 'DE' });
      const response = await fetch(`https://itunes.apple.com/search?${query}`);
      if (!response.ok) throw new Error(`iTunes ${response.status}`);
      const found = await response.json();
      // Möglichst das Original: keine Remixe, Live-Versionen oder Coverfassungen
      const usable = found.results.filter((r) => r.previewUrl);
      const original = usable.find((r) => !/remix|edit|live|karaoke|tribute/i.test(r.trackName) && r.artistName.toLowerCase().startsWith(artist.toLowerCase().slice(0, 4)));
      url = (original ?? usable[0])?.previewUrl ?? null;
    } catch (problem) {
      console.error(problem);
      error = true;
    }
    if (!gone) api.send({ type: 'url', song, url, error });
  }

  const paint = ({ state, me, mine, name, stage, send, isHost, button }) => {
    if (state.failed) {
      asked = -1;
      if (isHost) button('🔁 Nochmal versuchen', { type: 'retry' }, 'primary');
    }
    if (state.lookup && state.lookup.song !== asked) {
      asked = state.lookup.song;
      lookup(state.lookup);
    }
    if ((audio.dataset.url ?? '') !== (state.url ?? '')) {
      audio.pause();
      audio.dataset.url = state.url ?? '';
      if (state.url) audio.src = state.url;
      else audio.removeAttribute('src');
    }
    play.hidden = disc.hidden = !state.url || state.over;
    stage.append(el('p', 'caption', state.url ? '🎵 Wann ist dieses Lied erschienen?' : state.over ? '🎵' : state.failed ? '🎵 Keine Verbindung zur Musik' : '🎵 Lied wird geladen…'));
    for (const id of state.order) {
      const line = state.lines[id];
      const nodes = [el('span', 'who', `${name(id)}${id === me ? ' (du)' : ''}`)];
      const slots = mine && id === me && state.url;
      for (let i = 0; i <= line.length; i++) {
        if (slots) nodes.push(btn('⤵ hier', () => send({ type: 'place', i }), 'slot-btn'));
        if (i < line.length) nodes.push(el('span', 'year', String(line[i])));
      }
      stage.append(row('group', ...nodes));
    }
  };
  paint.destroy = () => { gone = true; audio.pause(); audio.removeAttribute('src'); };
  return paint;
});
