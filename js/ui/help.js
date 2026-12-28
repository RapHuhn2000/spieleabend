// Fenster mit der Anleitung zum gewählten Spiel.
import { $, el } from './dom.js';
import ANLEITUNGEN from '../games/anleitungen.js';

export function showHelp(game) {
  const [goal, ...steps] = ANLEITUNGEN[game.id] ?? ['Für dieses Spiel gibt es noch keine Anleitung.'];
  $('help-title').textContent = `${game.emoji} ${game.name}`;
  $('help-goal').textContent = goal;
  $('help-steps').replaceChildren(...steps.map((step) => el('li', '', step)));
  $('help-note').hidden = !game.soon;
  $('help').showModal();
}
