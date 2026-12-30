// Darstellung der Lobby (Spielerliste, Spielauswahl mit Suche und Filtern, Einstellungen).
import { $, el, store } from './dom.js';
import { GAMES, CATEGORIES, getGame } from '../games/registry.js';
import { optionsOf, MAX_PLAYERS } from '../core/room.js';

const FAVORITES = 'spa-favorites';
// Zusätzliche Reiter quer zu den Grundkategorien
const TAGS = [
  ['strategie', 'Strategie', ['schach', 'dame', 'muehle', 'halma', 'viergewinnt', 'kaesekaestchen', 'schiffe', 'skat', 'doppelkopf', 'schafkopf', 'poker', 'romme', 'codenames']],
  ['quiz', 'Quiz & Wissen', ['geo', 'slf', 'hitster', 'galgen', 'wortbombe']],
  ['kreativ', 'Kreativ', ['montagsmaler', 'gartic', 'skribbl', 'meme', 'cah']],
];
// Vorschaubild: gerenderte Figuren, wo es passende gibt, sonst das Zeichen des Spiels
// Markenspiele zeigen ihr Original (assets/logo/QUELLEN.md), alle anderen ein gerendertes Titelbild (tools/titel.py)
const LOGOS = new Set(['uno', 'strassen', 'geo', 'cah', 'kniffel', 'phase10', 'hitster', 'codenames', 'viergewinnt', 'maedn', 'meme', 'wortbombe', 'gartic', 'skribbl', 'knall']);
const titel = (id) => new URL(`../../assets/${LOGOS.has(id) ? 'logo' : 'titel'}/${id}.webp`, import.meta.url).href;

// Ohne Auswahl: die Kategorie des gewählten Spiels
let openTab = null;
let snapshotNow = null;
let sendNow = null;
let lastSettings = '';

const favorites = () => store.get('localStorage', FAVORITES) ?? [];
const sizeText = (game) => (game.min === game.max ? `${game.min} Personen` : `${game.min}–${game.max} Personen`);

function tabs() {
  return [...(favorites().length ? [['favoriten', '★ Favoriten']] : []), ...CATEGORIES, ...TAGS.map(([key, title]) => [key, title])];
}

function visible(game) {
  const words = $('game-search').value.trim().toLowerCase();
  const size = Number($('game-size').value);
  if (size && (size < game.min || size > game.max)) return false;
  // Die Suche geht immer über alle Spiele
  if (words) return `${game.name} ${game.tagline}`.toLowerCase().includes(words);
  if (openTab === 'favoriten') return favorites().includes(game.id);
  const tag = TAGS.find(([key]) => key === openTab);
  return tag ? tag[2].includes(game.id) : game.category === openTab;
}

function tile(game, chosen, isHost) {
  const wrap = el('div', 'gamewrap');
  const card = el('button', `game cat-${game.category}${chosen ? ' chosen' : ''}`);
  card.type = 'button';
  card.setAttribute('aria-pressed', chosen);
  card.disabled = !isHost;
  const art = el('span', 'gart');
  const picture = el('img', 'gtitel');
  picture.src = titel(game.id);
  picture.alt = '';
  picture.loading = 'lazy';
  picture.draggable = false;
  // Fehlt ein Bild, bleibt das Zeichen
  picture.onerror = () => picture.replaceWith(el('span', 'gicon', game.emoji));
  art.append(picture);
  card.append(art, el('strong', '', game.name), el('small', '', game.tagline), el('small', 'limit', sizeText(game)));
  if (game.soon) card.append(el('small', 'badge', 'Bald'));
  card.onclick = () => sendNow({ t: 'select', gameId: game.id });
  const fav = favorites().includes(game.id);
  const star = el('button', 'fav', fav ? '★' : '☆');
  star.type = 'button';
  star.setAttribute('aria-pressed', fav);
  star.setAttribute('aria-label', `${game.name} als Favorit`);
  star.onclick = () => {
    store.set('localStorage', FAVORITES, fav ? favorites().filter((id) => id !== game.id) : [...favorites(), game.id]);
    paintGames();
  };
  wrap.append(card, star);
  return wrap;
}

/** Nur neu aufbauen, wenn sich wirklich etwas geändert hat – nicht bei jeder Chatnachricht. */
function paintGames() {
  const isHost = snapshotNow.me === snapshotNow.host;
  const box = $('games');
  if (!tabs().some(([id]) => id === openTab)) openTab = getGame(snapshotNow.gameId)?.category ?? CATEGORIES[0][0];
  const key = JSON.stringify([snapshotNow.gameId, isHost, openTab, $('game-search').value, $('game-size').value, favorites()]);
  if (box.dataset.key === key && box.childElementCount) return;
  box.dataset.key = key;

  $('game-tabs').replaceChildren(...tabs().map(([id, title]) => {
    const tab = el('button', 'tab', title);
    tab.type = 'button';
    tab.setAttribute('aria-pressed', id === openTab);
    tab.onclick = () => { openTab = id; $('game-search').value = ''; paintGames(); };
    return tab;
  }));
  const list = GAMES.filter(visible);
  const grid = el('div', 'gamegrid');
  grid.append(...list.map((game) => tile(game, game.id === snapshotNow.gameId, isHost)));
  box.replaceChildren(list.length ? grid : el('p', 'muted', 'Kein Spiel passt zu dieser Suche.'));
  $('game-count').textContent = `${list.length} von ${GAMES.length} Spielen`;
}

export function renderLobby(snapshot, send) {
  snapshotNow = snapshot;
  sendNow = send;
  const isHost = snapshot.me === snapshot.host;
  const people = snapshot.players.filter((p) => !p.screen);
  const online = people.filter((p) => p.online).length;
  const me = people.find((p) => p.id === snapshot.me);
  const guests = people.filter((p) => !p.bot && p.online && p.id !== snapshot.host);
  const ready = guests.filter((p) => p.ready).length;

  $('player-count').textContent = `${people.length} dabei${guests.length ? ` · ${ready}/${guests.length} bereit` : ''}`;
  $('players').replaceChildren(...people.map((player, place) => {
    const item = el('li', player.online ? 'player' : 'player off');
    item.style.setProperty('--c', player.color);
    const tags = [
      player.id === snapshot.host ? '👑 Gastgeber' : '',
      player.id === snapshot.me ? '(du)' : '',
      player.ready ? '✅ bereit' : '',
      player.online ? '' : 'offline',
    ].filter(Boolean).join(' ');
    item.append(el('span', 'avatar', player.avatar), el('span', 'pname', player.name), el('span', 'tags', tags));
    // Gastgeber setzt Bots um; die Reihenfolge der Liste ist die Zugreihenfolge
    if (isHost && player.bot) {
      for (const [dir, sign, text] of [[-1, '▲', 'nach vorne'], [1, '▼', 'nach hinten']]) {
        const shift = el('button', 'kick shift', sign);
        shift.type = 'button';
        shift.disabled = !people[place + dir];
        shift.setAttribute('aria-label', `${player.name} ${text} setzen`);
        shift.onclick = () => send({ t: 'seat', id: player.id, dir });
        item.append(shift);
      }
    }
    if (isHost && player.id !== snapshot.host) {
      const kick = el('button', 'kick', '✕');
      kick.setAttribute('aria-label', `${player.name} entfernen`);
      kick.onclick = () => send({ t: 'kick', id: player.id });
      item.append(kick);
    }
    return item;
  }));
  $('ready').hidden = isHost || !me;
  $('ready').textContent = me?.ready ? '✅ Du bist bereit' : '👍 Ich bin bereit';
  $('ready').setAttribute('aria-pressed', !!me?.ready);
  $('ready').onclick = () => send({ t: 'ready' });

  $('game-search').oninput = paintGames;
  $('game-size').onchange = paintGames;
  paintGames();

  const game = getGame(snapshot.gameId);
  $('chosen-game').textContent = `${game.emoji} ${game.name} · ${sizeText(game)}`;
  const settingsKey = JSON.stringify([game.id, snapshot.settings, isHost]);
  if (settingsKey !== lastSettings || !$('settings').childElementCount) {
    lastSettings = settingsKey;
    $('settings').replaceChildren(...optionsOf(game).map((option) => {
      const row = el('label', 'setting');
      const select = el('select', 'field');
      select.disabled = !isHost;
      select.append(...option.choices.map(([value, text], i) => {
        const entry = el('option', '', text);
        entry.value = i;
        entry.selected = snapshot.settings[option.key] === value;
        return entry;
      }));
      select.onchange = () => send({ t: 'option', key: option.key, value: option.choices[select.value][0] });
      row.append(el('span', '', option.label), select);
      return row;
    }));
  }
  $('add-bot').hidden = !isHost;
  $('add-bot').disabled = game.bots === false || people.length >= Math.min(game.max, MAX_PLAYERS);
  const fits = online >= game.min && online <= game.max;
  $('start').hidden = !isHost;
  $('start').disabled = !fits || !!game.soon;
  $('start').textContent = game.soon ? `${game.name} kommt noch` : `${game.name} starten`;
  $('settings').hidden = !!game.soon;
  $('lobby-hint').textContent = game.soon ? 'Dieses Spiel ist noch nicht fertig. Wähle eins ohne „Bald“.' : online < game.min
    ? `Noch ${game.min - online} ${game.min - online === 1 ? 'Person' : 'Personen'} nötig – Einladungslink schicken oder Bot dazuholen.`
    : online > game.max
      ? `${game.name} geht nur mit höchstens ${game.max} Personen.`
      : isHost ? 'Alle da? Dann los!' : 'Der Gastgeber wählt das Spiel und startet.';
}
