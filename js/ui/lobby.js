// Darstellung der Lobby (Spielerliste und Spielauswahl).
import { $, el } from './dom.js';
import { GAMES, CATEGORIES, getGame } from '../games/registry.js';
import { optionsOf, MAX_PLAYERS } from '../core/room.js';

let openTab = 'wuerfel';
let lastChoice = null;
let lastSettings = '';

export function renderLobby(snapshot, send) {
  const isHost = snapshot.me === snapshot.host;
  const people = snapshot.players.filter((p) => !p.screen);
  const online = people.filter((p) => p.online).length;

  $('player-count').textContent = `${people.length} dabei`;
  $('players').replaceChildren(...people.map((player) => {
    const item = el('li', player.online ? 'player' : 'player off');
    item.style.setProperty('--c', player.color);
    const tags = [
      player.id === snapshot.host ? '👑' : '',
      player.id === snapshot.me ? '(du)' : '',
      player.online ? '' : 'offline',
    ].filter(Boolean).join(' ');
    item.append(el('span', 'avatar', player.avatar), el('span', 'pname', player.name), el('span', 'tags', tags));
    if (isHost && player.id !== snapshot.host) {
      const kick = el('button', 'kick', '✕');
      kick.setAttribute('aria-label', `${player.name} entfernen`);
      kick.onclick = () => send({ t: 'kick', id: player.id });
      item.append(kick);
    }
    return item;
  }));

  const tile = (game) => {
    const chosen = game.id === snapshot.gameId;
    const card = el('button', chosen ? 'game chosen' : 'game');
    card.setAttribute('aria-pressed', chosen);
    card.disabled = !isHost;
    card.append(
      el('span', 'gicon', game.emoji),
      el('strong', '', game.name),
      el('small', '', game.tagline),
      el('small', 'limit', game.min === game.max ? `${game.min} Personen` : `${game.min}–${game.max} Personen`),
    );
    if (game.soon) card.append(el('small', 'badge', 'Bald'));
    card.onclick = () => send({ t: 'select', gameId: game.id });
    return card;
  };
  // Immer nur eine Kategorie zeigen; sie folgt der Auswahl des Gastgebers, bis man selbst blättert
  if (snapshot.gameId !== lastChoice) {
    lastChoice = snapshot.gameId;
    openTab = getGame(snapshot.gameId).category;
  }
  const paintGames = () => {
    const tabs = el('div', 'tabs');
    tabs.append(...CATEGORIES.map(([key, title]) => {
      const tab = el('button', 'tab', title);
      tab.type = 'button';
      tab.setAttribute('aria-pressed', key === openTab);
      tab.onclick = () => { openTab = key; paintGames(); };
      return tab;
    }));
    const grid = el('div', 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 gap-2');
    grid.append(...GAMES.filter((g) => g.category === openTab).map(tile));
    $('games').replaceChildren(tabs, grid);
  };
  paintGames();
  $('game-count').textContent = `${GAMES.length} Spiele`;

  const game = getGame(snapshot.gameId);
  const settingsKey = JSON.stringify([game.id, snapshot.settings, isHost]);
  if (settingsKey !== lastSettings) {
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
