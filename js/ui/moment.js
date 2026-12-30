// Ein großer Augenblick: kurz bildschirmfüllend, ohne das Spiel zu blockieren.
import { calm } from './settings.js';

export function showMoment({ image, icon, title, text = '', color = '#ffc53d' }) {
  if (calm() || !globalThis.document?.body?.animate) return;
  document.querySelector('.moment')?.remove();
  const box = document.createElement('div');
  box.className = 'moment';
  box.style.setProperty('--c', color);
  const art = document.createElement(image ? 'img' : 'span');
  if (image) { art.src = image; art.alt = ''; } else art.textContent = icon ?? '🎉';
  art.className = 'moment-art';
  const head = document.createElement('b');
  head.textContent = title;
  const line = document.createElement('p');
  line.textContent = text;
  box.append(art, head, line);
  document.body.append(box);
  setTimeout(() => box.remove(), 2200);
}
