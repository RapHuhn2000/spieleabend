// 3D-Würfel aus CSS, für alle Spielansichten.
import { el } from './dom.js';
import { calm } from './settings.js';

const PIPS = { 1: [5], 2: [3, 7], 3: [3, 5, 7], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
// Lage der Seiten auf dem Würfel und Drehung, die eine Seite nach vorn bringt
const PLACE = { 1: '', 6: 'rotateY(180deg)', 2: 'rotateY(90deg)', 5: 'rotateY(-90deg)', 3: 'rotateX(90deg)', 4: 'rotateX(-90deg)' };
const SHOW = { 1: [0, 0], 6: [0, 180], 2: [0, -90], 5: [0, 90], 3: [-90, 0], 4: [90, 0] };

export function createDie() {
  const cube = el('div', 'cube');
  for (let v = 1; v <= 6; v++) {
    const face = el('div', 'face');
    face.style.transform = `${PLACE[v]} translateZ(calc(var(--die) / 2))`;
    for (const pos of PIPS[v]) {
      const pip = el('span', 'pip');
      pip.style.gridArea = `${Math.ceil(pos / 3)} / ${((pos - 1) % 3) + 1}`;
      face.append(pip);
    }
    cube.append(face);
  }
  const box = el('div', 'die');
  box.append(cube);
  let angle = [0, 0];
  return {
    node: box,
    show(value, spin, delay = 0, from = null) {
      const thrown = spin && !calm() && !!box.animate;
      const turns = () => (spin ? 360 * (2 + Math.floor(Math.random() * 2)) : 0);
      angle = angle.map((now, axis) => now + ((((SHOW[value][axis] - now) % 360) + 360) % 360) + turns());
      cube.style.transitionDelay = `${thrown ? delay : 0}ms`;
      cube.style.transitionDuration = thrown ? '1.05s' : '';
      if (thrown) {
        // Der Würfel fliegt herein, springt zweimal auf und bleibt liegen
        // Aus dem Becher, sonst von oben
        let x = (Math.random() - 0.5) * 140;
        let y = -110;
        if (from) {
          const start = from.getBoundingClientRect();
          const end = box.getBoundingClientRect();
          x = start.left + start.width * 1.05 - (end.left + end.width / 2);
          y = start.top + start.height * 0.3 - (end.top + end.height / 2);
        }
        const at = (dx, dy, sx = 1, sy = 1) => ({ transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` });
        box.animate([
          { ...at(x, y, 0.7, 0.7), opacity: 0, easing: 'ease-in' },
          { ...at(x * 0.75, Math.min(y, -40), 1.15, 1.15), opacity: 1, offset: 0.12, easing: 'ease-in' },
          { ...at(x * 0.35, 4, 1.14, 0.84), offset: 0.42, easing: 'ease-out' },
          { ...at(x * 0.18, -42), offset: 0.6, easing: 'ease-in' },
          { ...at(x * 0.06, 3, 1.08, 0.91), offset: 0.76, easing: 'ease-out' },
          { ...at(0, -12), offset: 0.87, easing: 'ease-in' },
          at(0, 0),
        ], { duration: 1100, delay, fill: 'backwards' });
      }
      cube.style.transform = `translateZ(calc(var(--die) / -2)) rotateX(${angle[0]}deg) rotateY(${angle[1]}deg)`;
    },
  };
}
