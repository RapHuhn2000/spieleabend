// Fenster mit der Anleitung zum gewählten Spiel.
import { $, el } from './dom.js';
import ANLEITUNGEN from '../games/anleitungen.js';

const SECTIONS = [['vorbereitung', 'Vorbereitung'], ['ablauf', 'Ablauf'], ['zuege', 'Zugregeln'], ['sonder', 'Sonderregeln'], ['wertung', 'Punktewertung'], ['ende', 'Spielende'], ['sieger', 'Gewinner']];

export function showHelp(game) {
  const rules = ANLEITUNGEN[game.id] ?? { ziel: 'Für dieses Spiel gibt es noch keine Anleitung.' };
  const sections = [['Spieleranzahl', game.min === game.max ? `${game.min} Personen` : `${game.min} bis ${game.max} Personen`],
    ...SECTIONS.map(([key, title]) => [title, rules[key]])].filter(([, text]) => text);
  $('help-title').textContent = `${game.emoji} ${game.name}`;
  $('help-goal').textContent = rules.ziel;
  $('help-steps').replaceChildren(...sections.map(([title, text]) => {
    const item = el('li');
    item.append(el('strong', '', title), el('p', '', text));
    return item;
  }));
  $('help-facts').textContent = [
    game.bots === false ? 'ohne Bots' : 'auch mit Bots',
    ...(game.options ?? []).map((o) => `${o.label}: ${o.choices.map(([, text]) => text).join(' / ')}`),
  ].join(' · ');
  $('help-note').hidden = !game.soon;
  $('help').showModal();
}
