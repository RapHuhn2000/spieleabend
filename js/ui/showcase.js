// Große Auflösung am Rundenende: die Gewinnerkarten werden nacheinander aufgedeckt.
import { el } from './dom.js';

const SHOW_MS = 6000;

/** logic setzt state.show = { n, title, rows: [{ id, label, cards, win }] }; n zählt hoch. */
export function showcase() {
  let seen = null;
  let overlay = null;
  let timer = 0;

  const close = () => {
    clearTimeout(timer);
    overlay?.remove();
    overlay = null;
  };

  return {
    close,
    /** face(card) baut die Karte im Stil des Spiels, text ersetzt {p1} durch Namen. */
    update(show, { face, name, text }) {
      const n = show?.n ?? 0;
      // Beim ersten Zeichnen (z. B. nach Neuladen) nichts Altes zeigen
      const fresh = seen !== null && n > seen;
      seen = n;
      if (!fresh) return;
      close();
      overlay = el('div', 'showcase');
      overlay.setAttribute('role', 'status');
      const box = el('div', 'showcase-box');
      box.append(el('p', 'showcase-title', text(show.title)));
      let index = 0;
      for (const row of show.rows) {
        const line = el('div', `showcase-row ${row.win ? 'win' : ''}`);
        const who = [row.id ? name(row.id) : '', text(row.label ?? '')].filter(Boolean).join(' · ');
        line.append(el('p', 'showcase-who', `${row.win ? '🏆 ' : ''}${who}`));
        const cards = el('div', 'showcase-cards');
        for (const card of row.cards) {
          const node = face(card);
          node.style.animationDelay = `${0.25 + index++ * 0.18}s`;
          cards.append(node);
        }
        line.append(cards);
        box.append(line);
      }
      box.append(el('small', '', 'Antippen zum Schließen'));
      overlay.append(box);
      overlay.onclick = close;
      document.body.append(overlay);
      timer = setTimeout(close, SHOW_MS + index * 180);
    },
  };
}
