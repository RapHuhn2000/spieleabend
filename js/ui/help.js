// Fenster mit der Anleitung zum gewählten Spiel.
import { $, el } from './dom.js';
import ANLEITUNGEN from '../games/anleitungen.js';

export function showHelp(game) {
  const [goal, ...steps] = ANLEITUNGEN[game.id] ?? ['Für dieses Spiel gibt es noch keine Anleitung.'];
  $('help-title').textContent = `${game.emoji} ${game.name}`;
  $('help-goal').textContent = goal;
  $('help-steps').replaceChildren(...steps.map((step) => el('li', '', step)));
  $('help-facts').textContent = [
    game.min === game.max ? `${game.min} Personen` : `${game.min}–${game.max} Personen`,
    game.bots === false ? 'ohne Bots' : 'auch mit Bots',
    ...(game.options ?? []).map((o) => `${o.label}: ${o.choices.map(([, text]) => text).join(' / ')}`),
  ].join(' · ');
  $('help-note').hidden = !game.soon;
  $('help').showModal();
}
