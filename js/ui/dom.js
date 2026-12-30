export const $ = (id) => document.getElementById(id);

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text; // nie innerHTML mit Nutzertexten
  return node;
}

export const store = {
  get(area, key) {
    try { return JSON.parse(window[area].getItem(key)); } catch { return null; }
  },
  set(area, key, value) {
    try { window[area].setItem(key, JSON.stringify(value)); } catch { /* privater Modus */ }
  },
  remove(area, key) {
    try { window[area].removeItem(key); } catch { /* privater Modus */ }
  },
};

/** Spielericon in einem Kreis in der Spielerfarbe. */
export function badge(player) {
  const node = el('span', 'ava', player?.avatar ?? '🙂');
  node.style.setProperty('--c', player?.color ?? '#888');
  return node;
}

/** Name mit Icon davor, für Fließtext. */
export const tagged = (player) => (player ? `${player.avatar} ${player.name}` : 'Weg');
