// Ansichten: Galgenmännchen, Stadt Land Fluss, Böse Karten, Werwolf, Codenames, Hitster.
import { MOTIVE } from '../logic/meme.js';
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

export const bombeView = standard(({ keep, api }) => {
  const answer = entry('Wort mit der Silbe', 'Weiter!', (word) => api.send({ type: 'word', word }), 30);
  keep.append(answer.form);
  return ({ state, me, mine, stage, button }) => {
    if (!state.over) stage.append(el('p', 'bomb', '💣'), el('p', 'syllable', state.syllable));
    answer.form.hidden = !mine;
    if (mine) requestAnimationFrame(() => answer.input.focus());
    if (!state.over && state.last && state.last.id !== me && state.lives[me] > 0 && !state.veto.includes(me)) {
      button(`✋ „${state.last.word}“ gilt nicht`, { type: 'veto' });
    }
  };
});

const memeCard = (index, text) => {
  const [figuren, oben, unten] = MOTIVE[index];
  const card = el('div', 'meme');
  card.style.background = `linear-gradient(160deg, ${oben}, ${unten})`;
  card.append(el('span', 'oben', text?.[0] ?? ''), el('span', 'figuren', figuren), el('span', 'unten', text?.[1] ?? ''));
  return card;
};

export const memeView = standard(({ keep, api }) => {
  const form = el('form', 'entry meme-form');
  const lines = ['Zeile oben', 'Zeile unten'].map((label) => {
    const input = el('input', 'input');
    input.placeholder = label;
    input.maxLength = 60;
    input.autocomplete = 'off';
    return input;
  });
  const send = el('button', 'btn primary', 'Fertig');
  form.append(...lines, send);
  form.onsubmit = (event) => {
    event.preventDefault();
    api.send({ type: 'text', top: lines[0].value, bottom: lines[1].value });
  };
  keep.append(form);
  let round = 0;
  return ({ state, me, mine, stage, name, send: act }) => {
    if (state.round !== round) { round = state.round; for (const input of lines) input.value = ''; }
    form.hidden = !(mine && state.phase === 'write');
    const wall = el('div', 'memes');
    if (state.phase === 'vote') {
      for (const who of state.sheet) {
        const card = memeCard(state.motive[who], state.texts[who]);
        if (mine && who !== me) {
          card.classList.add('wählbar');
          card.tabIndex = 0;
          card.setAttribute('role', 'button');
          card.onclick = () => act({ type: 'vote', who });
          card.onkeydown = (event) => { if (event.key === 'Enter') card.onclick(); };
        }
        if (state.voted === who) card.classList.add('gewählt');
        wall.append(card);
      }
    } else {
      if (state.motive[me] !== undefined && !state.over) wall.append(memeCard(state.motive[me], state.texts[me]));
      for (const winner of state.best) {
        const box = el('figure');
        box.append(memeCard(winner.motive, winner.text), el('figcaption', 'caption', `🏆 ${name(winner.id)}`));
        wall.append(box);
      }
    }
    stage.append(el('p', 'caption', `Runde ${state.round}/${state.rounds}`), wall);
  };
});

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

export const cahView = standard(() => {
  const paint = ({ state, me, mine, name, stage, send }) => {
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
  };
  // In der Auflösung liegt die Gewinnerkarte groß aus
  paint.face = (card) => el('div', 'bigcard', card);
  return paint;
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
      if (state.heal && state.victim && !state.healed) stage.append(btn('💚 Heilen', () => send({ type: 'heal' }), 'primary'));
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
    if (mine && state.phase === 'guess' && state.clue.used) button('Zug beenden', { type: 'stop' });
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
  const field = (placeholder) => {
    const input = el('input', 'input');
    input.placeholder = placeholder;
    input.maxLength = 60;
    input.autocomplete = 'off';
    return input;
  };
  const songTitle = field('Titel (freiwillig)');
  const songArtist = field('Interpret (freiwillig)');
  const naming = el('div', 'naming');
  naming.append(el('p', 'caption', 'Beides richtig gibt 1 🪙'), songTitle, songArtist);
  // Lautstärke bleibt auf dem eigenen Gerät gespeichert
  const volume = el('label', 'volume');
  const slider = el('input');
  slider.type = 'range';
  slider.min = 0;
  slider.max = 100;
  slider.setAttribute('aria-label', 'Lautstärke');
  let saved = null;
  try { saved = localStorage.getItem('hitster-volume'); } catch { /* Speicher gesperrt */ }
  slider.value = saved ?? 80;
  audio.volume = slider.value / 100;
  // iPhones lassen Webseiten die Lautstärke nicht ändern
  const adjustable = Math.abs(audio.volume - slider.value / 100) < 0.01;
  slider.oninput = () => {
    audio.volume = slider.value / 100;
    try { localStorage.setItem('hitster-volume', slider.value); } catch { /* Speicher gesperrt */ }
  };
  if (adjustable) volume.append(el('span', '', '🔈'), slider, el('span', '', '🔊'));
  else volume.append(el('span', 'caption', '🔊 Lautstärke am Handy mit den Seitentasten ändern'));
  keep.append(disc, play, volume, naming);
  let round = null;
  let asked = -1;
  let gone = false;

  /** Sucht Hörprobe und Cover bei iTunes; wirft bei Netzfehlern. */
  async function search({ title, artist }) {
    const query = new URLSearchParams({ term: `${artist} ${title}`, media: 'music', entity: 'song', limit: '5', country: 'DE' });
    const response = await fetch(`https://itunes.apple.com/search?${query}`);
    if (!response.ok) throw new Error(`iTunes ${response.status}`);
    const found = await response.json();
    // Möglichst das Original: keine Remixe, Live-Versionen oder Coverfassungen
    const usable = found.results.filter((r) => r.previewUrl);
    const original = usable.find((r) => !/remix|edit|live|karaoke|tribute/i.test(r.trackName) && r.artistName.toLowerCase().startsWith(artist.toLowerCase().slice(0, 4)));
    const hit = original ?? usable[0];
    return { url: hit?.previewUrl ?? null, cover: hit?.artworkUrl100?.replace('100x100', '600x600') ?? null };
  }

  /** Nur der Gastgeber bekommt „lookup“ und holt die 30-Sekunden-Hörprobe. */
  async function lookup(wanted) {
    let found = { url: null, cover: null };
    let error = false;
    try {
      found = await search(wanted);
    } catch (problem) {
      console.error(problem);
      error = true;
    }
    if (!gone) api.send({ type: 'url', song: wanted.song, ...found, error });
  }

  const wantedArt = new Set();
  async function art(wanted) {
    let cover = null;
    try {
      ({ cover } = await search(wanted));
    } catch (problem) {
      console.error(problem);
    }
    if (!gone) api.send({ type: 'art', song: wanted.song, cover });
  }

  /** Karte in der Zeitleiste: Cover, darunter das Jahr. */
  const songCard = ({ year, title, cover }) => {
    const node = el('figure', 'songcard');
    node.title = title;
    let picture = el('div', 'art', '🎵');
    if (cover) {
      picture = el('img', 'art');
      picture.src = cover.replace('600x600', '200x200');
      picture.alt = `Cover: ${title}`;
    }
    node.append(picture, el('figcaption', '', String(year)));
    return node;
  };

  const paint = ({ state, me, mine, name, stage, send, isHost, button }) => {
    if (state.failed) {
      asked = -1;
      if (isHost) button('🔁 Nochmal versuchen', { type: 'retry' }, 'primary');
    }
    if (state.lookup && state.lookup.song !== asked) {
      asked = state.lookup.song;
      lookup(state.lookup);
    }
    if (state.art && !wantedArt.has(state.art.song)) {
      wantedArt.add(state.art.song);
      art(state.art);
    }
    if ((audio.dataset.url ?? '') !== (state.url ?? '')) {
      audio.pause();
      audio.dataset.url = state.url ?? '';
      if (state.url) audio.src = state.url;
      else audio.removeAttribute('src');
    }
    play.hidden = disc.hidden = volume.hidden = !state.url || state.over;
    const active = state.order[state.turn];
    const placing = state.phase === 'place' && mine && me === active && !!state.url;
    naming.hidden = !placing;
    if (round !== state.url) {
      round = state.url;
      songTitle.value = '';
      songArtist.value = '';
    }
    if (state.last) {
      const { cover, year, title, artist, right } = state.last;
      const card = el('div', `reveal ${right === true ? 'good' : right === false ? 'bad' : ''}`);
      if (cover) {
        const image = el('img', 'cover');
        image.src = cover;
        image.alt = `Cover: ${title}`;
        card.append(image);
      }
      const facts = el('div', 'facts');
      facts.append(el('small', '', 'Zuletzt'), el('b', '', String(year)), el('span', '', title), el('span', 'by', artist));
      card.append(facts);
      stage.append(card);
    }
    const judging = state.phase === 'challenge' && mine;
    stage.append(el('p', 'caption', state.over ? '🎵' : state.failed ? '🎵 Keine Verbindung zur Musik' : !state.url ? '🎵 Lied wird geladen…'
      : state.phase === 'challenge' ? `Liegt ${name(active)} richtig?` : '🎵 Wann ist dieses Lied erschienen?'));
    for (const id of state.order) {
      const line = state.lines[id];
      const nodes = [];
      // Bei langen Zeitleisten nur noch Symbole, damit alles nebeneinander passt
      const tight = line.length >= 4;
      for (let i = 0; i <= line.length; i++) {
        if (placing && id === me) {
          nodes.push(btn(tight ? '⤵' : '⤵ hier', () => send({ type: 'place', i, title: songTitle.value, artist: songArtist.value }), 'slot-btn'));
        } else if (state.phase === 'challenge' && id === active) {
          const call = state.calls.find((c) => c.i === i);
          if (i === state.pick) nodes.push(el('span', 'year mystery', '🎵 ?'));
          else if (call) nodes.push(el('span', 'year chip', `🪙 ${name(call.id)}`));
          else if (judging) nodes.push(btn(tight ? '🪙' : '🪙 Hitster!', () => send({ type: 'hitster', i }), 'slot-btn'));
        }
        if (i < line.length) nodes.push(songCard(line[i]));
      }
      stage.append(row('group timeline', el('span', 'who', `${name(id)}${id === me ? ' (du)' : ''}`), row('line', ...nodes)));
    }
    if (judging) button('👍 Passt so', { type: 'pass' }, 'primary');
    if (placing) {
      const chips = state.chips[me];
      if (chips >= 1) button('⏭ Lied überspringen (1 🪙)', { type: 'skip' });
      if (chips >= 3) button('🛒 Karte kaufen (3 🪙)', { type: 'buy' });
    }
  };
  paint.destroy = () => { gone = true; audio.pause(); audio.removeAttribute('src'); };
  return paint;
});
