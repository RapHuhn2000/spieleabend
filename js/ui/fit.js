// Handkarten bleiben in einer Reihe: reicht der Platz nicht, schieben sie sich übereinander.
function fit(hand) {
  const cards = [...hand.children];
  for (const card of cards) card.style.marginLeft = '';
  hand.classList.remove('tight');
  if (cards.length < 2) return;
  const gap = parseFloat(getComputedStyle(hand).columnGap) || 0;
  const need = cards.reduce((sum, card) => sum + card.offsetWidth, 0) + gap * (cards.length - 1);
  const over = need - hand.clientWidth;
  if (over <= 0) return;
  hand.classList.add('tight');
  const shift = Math.ceil(over / (cards.length - 1));
  for (const card of cards.slice(1)) card.style.marginLeft = `-${shift}px`;
}

export const fitHands = () => document.querySelectorAll('.hand').forEach(fit);
const all = fitHands;
let waiting = 0;
const soon = () => { waiting ||= requestAnimationFrame(() => { waiting = 0; all(); }); };
// In den Tests gibt es keine Seite
if (globalThis.document) {
  new MutationObserver(soon).observe(document.body, { childList: true, subtree: true });
  addEventListener('resize', soon);
  soon();
}
