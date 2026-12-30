// Siegertreppchen am Ende einer Partie.
import { el, badge, tagged } from './dom.js';
import { podium } from '../core/stats.js';

const MEDALS = { 1: '🥇', 2: '🥈', 3: '🥉' };
let shown = null;
let overlay = null;
let timer = 0;

export function closePodium() {
  clearTimeout(timer);
  overlay?.remove();
  overlay = null;
}

function build(places, player) {
  const name = (id) => player(id)?.name ?? '?';
  const root = el('div', 'podium');
  root.setAttribute('role', 'dialog');
  const box = el('div', 'podium-box');
  box.append(el('p', 'podium-title', '🏆 Endstand'));
  const stairs = el('div', 'podium-stairs');
  // Wie bei der Siegerehrung: Zweiter links, Erster in der Mitte, Dritter rechts
  const steps = places.slice(0, 3);
  for (const step of [steps[1], steps[0], steps[2]]) {
    if (!step) continue;
    const column = el('div', `podium-column p${Math.min(step.place, 3)}`);
    const faces = el('div', 'podium-faces');
    faces.append(...step.ids.map((id) => badge(player(id))));
    column.append(faces, el('p', 'podium-names', step.ids.map(name).join(', ')));
    column.append(el('div', 'podium-step', MEDALS[step.place] ?? `${step.place}.`));
    stairs.append(column);
  }
  box.append(stairs);
  const others = places.slice(3).map((s) => `${s.place}. ${s.ids.map((id) => tagged(player(id))).join(', ')}`);
  if (others.length) box.append(el('p', 'podium-others', others.join(' · ')));
  const ok = el('button', 'btn primary', 'Weiter');
  ok.type = 'button';
  ok.onclick = closePodium;
  box.append(ok);
  root.append(box);
  return { root, ok };
}

/** Bei jedem neuen Stand aufrufen; zeigt das Treppchen einmal je beendeter Partie. */
export function showPodium(match, players) {
  if (!match?.state.over || match.aborted) {
    closePodium();
    return;
  }
  const key = match.id ?? match.n;
  if (key === shown) return;
  shown = key;
  const places = podium(match.gameId, match.state, match.players);
  if (!places.length || match.players.length < 2) return;
  const player = (id) => players.find((p) => p.id === id);
  // Erst die letzten Karten oder den letzten Zug ansehen lassen
  const open = () => {
    if (document.querySelector('.showcase')) {
      timer = setTimeout(open, 400);
      return;
    }
    const { root, ok } = build(places, player);
    overlay = root;
    document.body.append(root);
    ok.focus();
  };
  clearTimeout(timer);
  timer = setTimeout(open, 1800);
}
