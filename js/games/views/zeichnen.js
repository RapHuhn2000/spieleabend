// Ansichten der Zeichenspiele mit gemeinsamer Leinwand.
import { el, standard } from './kit.js';

const COLORS = ['#15101f', '#e0243c', '#1f6fd1', '#1f9d55', '#f5b301', '#8b4ec9', '#8a5a33', '#ffffff'];
const WIDTHS = { 1: 6, 2: 16, 3: 42 };
const SIZE = 1000;

const btn = (label, onClick, cls = '') => {
  const node = el('button', `btn ${cls}`, label);
  node.type = 'button';
  if (onClick) node.onclick = onClick;
  return node;
};

function paintStroke(g, { c, w, p }) {
  g.strokeStyle = g.fillStyle = COLORS[c];
  g.lineWidth = WIDTHS[w];
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  if (p.length === 2) {
    g.arc(p[0], p[1], WIDTHS[w] / 2, 0, Math.PI * 2);
    g.fill();
    return;
  }
  g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.stroke();
}

function canvas(strokes = []) {
  const node = el('canvas', 'paper');
  node.width = node.height = SIZE;
  const g = node.getContext('2d');
  const show = (list) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, SIZE, SIZE);
    for (const s of list) paintStroke(g, s);
  };
  show(strokes);
  return { node, g, show };
}

/** Leinwand mit Stiften. Jeder Strich geht sofort an den Gastgeber. */
function pad(api) {
  const board = canvas();
  let color = 0;
  let width = 2;
  let points = null;
  let editable = false;
  const tools = el('div', 'tools');
  const swatches = COLORS.map((value, i) => {
    const node = btn('', () => { color = i; mark(); }, 'swatch');
    node.style.background = value;
    node.setAttribute('aria-label', i === 7 ? 'Radierer' : `Farbe ${i + 1}`);
    if (i === 7) node.textContent = '🧽';
    tools.append(node);
    return node;
  });
  const sizes = [1, 2, 3].map((w) => {
    const node = btn(['•', '●', '⬤'][w - 1], () => { width = w; mark(); }, 'size');
    tools.append(node);
    return node;
  });
  tools.append(btn('🗑', () => api.send({ type: 'clear' })));
  const mark = () => {
    swatches.forEach((n, i) => n.classList.toggle('on', i === color));
    sizes.forEach((n, i) => n.classList.toggle('on', i + 1 === width));
  };
  mark();

  const at = (event) => {
    const box = board.node.getBoundingClientRect();
    const clamp = (v) => Math.max(0, Math.min(SIZE, Math.round(v * SIZE)));
    return [clamp((event.clientX - box.left) / box.width), clamp((event.clientY - box.top) / box.height)];
  };
  const flush = () => {
    if (points) api.send({ type: 'stroke', stroke: { c: color, w: width, p: points } });
  };
  board.node.onpointerdown = (event) => {
    if (!editable || !board.node.offsetWidth) return;
    event.preventDefault();
    board.node.setPointerCapture(event.pointerId);
    points = at(event);
    paintStroke(board.g, { c: color, w: width, p: points });
  };
  board.node.onpointermove = (event) => {
    if (!points) return;
    const [x, y] = at(event);
    if (Math.hypot(x - points.at(-2), y - points.at(-1)) < 6) return;
    points.push(x, y);
    paintStroke(board.g, { c: color, w: width, p: points.slice(-4) });
    if (points.length >= 240) { flush(); points = [x, y]; }
  };
  board.node.onpointerup = board.node.onpointercancel = () => { flush(); points = null; };

  const wrap = el('div', 'pad');
  wrap.append(board.node, tools);
  return {
    node: wrap,
    set(strokes, canDraw) {
      editable = canDraw;
      tools.hidden = !canDraw;
      board.node.classList.toggle('live', canDraw);
      board.show(strokes);
      if (points && canDraw) paintStroke(board.g, { c: color, w: width, p: points });
    },
  };
}

function entry(submit, max) {
  const form = el('form', 'entry');
  const input = el('input', 'input');
  input.maxLength = max;
  input.autocomplete = 'off';
  const send = btn('Senden', null, 'primary');
  send.type = 'submit';
  form.append(input, send);
  form.onsubmit = (event) => {
    event.preventDefault();
    if (input.value.trim()) { submit(input.value.trim()); input.value = ''; }
  };
  return { form, input };
}

export const ratenView = standard(({ keep, api }) => {
  const board = pad(api);
  const guess = entry((text) => api.send({ type: 'guess', text }), 30);
  guess.input.placeholder = 'Dein Tipp';
  keep.append(board.node, guess.form);
  return ({ state, me, mine, name, stage, button, send }) => {
    const drawer = state.drawerId === me;
    const drawing = state.phase === 'draw';
    if (!drawing) stage.append(el('p', 'caption', drawer ? 'Such dir ein Wort aus:' : `${name(state.drawerId)} wählt ein Wort…`));
    else if (state.word) stage.append(el('p', 'caption', drawer ? `Zeichne: ${state.word}` : `Richtig: ${state.word}`));
    else stage.append(el('p', 'word', Array(state.length).fill('_').join(' ')), el('p', 'goal', `${name(state.drawerId)} zeichnet`));
    if (!drawing && drawer) state.options.forEach((word, i) => stage.append(btn(word, () => send({ type: 'choose', i }), 'primary')));
    if (state.feed.length) {
      const feed = el('div', 'group');
      for (const line of state.feed) feed.append(el('span', 'chip', `${name(line.id)}: ${line.text}`));
      stage.append(feed);
    }
    board.node.hidden = !drawing;
    board.set(state.strokes, drawing && drawer && !state.over);
    guess.form.hidden = !(drawing && !drawer && mine);
    if (drawing && drawer && !state.over) button('Aufgeben', { type: 'skip' });
  };
});

export const garticView = standard(({ keep, api }) => {
  const board = pad(api);
  const text = entry((value) => api.send({ type: 'text', text: value }), 80);
  keep.append(board.node, text.form);
  let step = -1;
  return ({ state, mine, name, stage, button }) => {
    if (state.step !== step) { step = state.step; text.input.value = ''; }
    board.node.hidden = true;
    text.form.hidden = true;
    if (state.phase === 'show') {
      stage.append(el('p', 'caption', `Kette von ${name(state.starter)}`));
      for (const item of state.items) {
        stage.append(el('p', 'goal', `${name(item.by)} ${item.type === 'draw' ? 'zeichnet' : 'schreibt'}:`));
        if (item.type === 'draw') {
          const picture = canvas(item.strokes);
          picture.node.classList.add('small');
          stage.append(picture.node);
        } else stage.append(el('div', 'bigcard', item.text));
      }
      if (mine) button('Weiter', { type: 'next' }, 'primary big');
      return;
    }
    stage.append(el('p', 'caption', `Schritt ${state.step + 1}/${state.players.length}`));
    if (!mine) {
      stage.append(el('p', 'caption', 'Abgegeben – warte auf die anderen.'));
      return;
    }
    if (state.task === 'write') {
      stage.append(el('p', 'goal', 'Schreib einen lustigen Satz, den jemand zeichnen muss.'));
      text.input.placeholder = 'z. B. Ein Pinguin beim Zahnarzt';
      text.form.hidden = false;
    } else if (state.task === 'draw') {
      stage.append(el('p', 'goal', 'Zeichne:'), el('div', 'bigcard', state.previous?.text ?? '…'));
      board.node.hidden = false;
      board.set(state.strokes, true);
      button('Fertig', { type: 'done' }, 'primary big');
    } else {
      stage.append(el('p', 'goal', 'Was ist das?'));
      const picture = canvas(state.previous?.strokes ?? []);
      stage.append(picture.node);
      text.input.placeholder = 'Deine Beschreibung';
      text.form.hidden = false;
    }
  };
});
