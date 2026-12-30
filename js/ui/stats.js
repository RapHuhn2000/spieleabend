// Fenster mit Statistik und Erfolgen. Alles bleibt auf diesem Gerät.
import { $, el, store } from './dom.js';
import { ACHIEVEMENTS, book, emptyStats, summary } from '../core/stats.js';
import { getGame } from '../games/registry.js';

const KEY = 'spa-stats';
const load = () => store.get('localStorage', KEY) ?? emptyStats();

export function bookMatch(match, names) {
  const next = book(load(), match, names, Date.now());
  if (next) store.set('localStorage', KEY, next);
}

const time = (seconds) => (seconds < 3600 ? `${Math.round(seconds / 60)} min` : `${(seconds / 3600).toFixed(1).replace('.', ',')} h`);
const title = (id) => { const game = getGame(id); return game ? `${game.emoji} ${game.name}` : id; };

function table(head, rows) {
  const wrap = el('div', 'sheet');
  const node = el('table');
  const line = (cells, tag) => {
    const tr = el('tr');
    tr.append(...cells.map((text) => el(tag, '', String(text))));
    return tr;
  };
  node.append(line(head, 'th'), ...rows.map((row) => line(row, 'td')));
  wrap.append(node);
  return wrap;
}

function paint() {
  const stats = load();
  const people = Object.entries(stats.people).map(([name, person]) => [name, person, summary(person)]).sort((a, b) => b[2].wins - a[2].wins || b[2].rate - a[2].rate);
  const body = $('stats-body');
  if (!people.length) {
    body.replaceChildren(el('p', 'muted', 'Noch keine beendete Runde auf diesem Gerät.'));
    $('stats-delete').hidden = true;
    return;
  }
  $('stats-delete').hidden = false;
  const parts = [table(['Rangliste', 'Runden', 'Siege', 'Quote'], people.map(([name, , s], i) => [`${i + 1}. ${name}`, s.played, s.wins, `${s.rate} %`]))];
  for (const [name, person, s] of people) {
    const block = el('details', 'mt-3');
    block.open = people.length === 1;
    block.append(el('summary', 'label', name));
    block.append(el('p', 'muted', `Siege: ${s.wins} · Niederlagen: ${s.losses} · Unentschieden: ${s.draws} · ${time(s.seconds)}${s.favorite ? ` · am liebsten ${title(s.favorite)}` : ''}`));
    const badges = ACHIEVEMENTS.map(([icon, text, done]) => el('span', done(s, person) ? 'chip' : 'chip locked', `${icon} ${text}`));
    const row = el('div', 'flex flex-wrap gap-1 my-2');
    row.append(...badges);
    block.append(row, table(['Spiel', 'Runden', 'Siege', 'Ø Punkte', 'Rekord'],
      Object.entries(person.games).sort((a, b) => b[1].played - a[1].played)
        .map(([id, g]) => [title(id), g.played, g.wins, g.scored ? Math.round(g.points / g.scored) : '–', g.best ?? '–'])));
    parts.push(block);
  }
  body.replaceChildren(...parts);
}

export function showStats() {
  paint();
  $('stats').showModal();
}

export function deleteStats() {
  if (!confirm('Alle Statistiken auf diesem Gerät löschen?')) return;
  store.remove('localStorage', KEY);
  paint();
}
