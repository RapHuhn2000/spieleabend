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
