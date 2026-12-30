// Fernseher-Modus: Fernbedienung (Pfeiltasten) und Bildschirm wach halten.
const FOCUSABLE = 'button:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex="0"]';
const ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

const shown = (node) => node.offsetParent !== null && !node.disabled;
// Bei offenem Fenster (Anleitung, Einstellungen) bleibt der Fokus darin
const targets = () => [...(document.querySelector('dialog[open]') ?? document).querySelectorAll(FOCUSABLE)].filter(shown);
const keyOf = (node) => node.id || `${node.tagName}|${node.getAttribute('aria-label') ?? ''}|${node.textContent.trim().slice(0, 40)}`;
const middle = (node) => { const r = node.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
const AREAS = '#game, #lobby, #launch, #home, header';

let last = null;
function note(event) {
  const node = event.target;
  if (!node.matches?.(FOCUSABLE)) return;
  const [x, y] = middle(node);
  last = { node, key: keyOf(node), area: node.closest(AREAS), x, y };
}

// Nach einem Neuzeichnen ist das gewählte Element weg: wieder dorthin, nicht an den Seitenanfang
function restore() {
  if (document.activeElement && document.activeElement !== document.body) return;
  const all = targets();
  let next = all.find((node) => node === last?.node) ?? all.find((node) => keyOf(node) === last?.key);
  if (!next && last?.area?.offsetParent) {
    const away = (node) => { const [x, y] = middle(node); return Math.hypot(x - last.x, y - last.y); };
    next = all.filter((node) => last.area.contains(node)).sort((a, b) => away(a) - away(b))[0];
  }
  next ??= ['#again', '#start', '.game.chosen', '#game-help', '#screen']
    .map((selector) => all.find((node) => node.matches(selector))).find(Boolean) ?? all[0];
  next?.focus({ preventScroll: true });
}

let restoring = false;
const keep = new MutationObserver(() => {
  if (restoring) return;
  restoring = true;
  requestAnimationFrame(() => { restoring = false; restore(); });
});

function move(event) {
  const way = ARROWS[event.key];
  if (!way || event.defaultPrevented) return;
  const active = document.activeElement;
  // In Listen und Eingabefeldern behalten die Pfeile ihre normale Aufgabe
  if (active?.matches('input:not([type="checkbox"])') && way[0]) return;
  const all = targets();
  if (!all.length) return;
  event.preventDefault();
  if (!active || active === document.body) return restore();
  const [x, y] = middle(active);
  let best = null;
  let score = Infinity;
  for (const node of all) {
    const [nx, ny] = middle(node);
    // Weggescrolltes aus einer anderen Liste liegt nur rechnerisch daneben
    const list = node.closest('#games, #game-tabs');
    if (list && !list.contains(active)) {
      const box = list.getBoundingClientRect();
      if (nx < box.left || nx > box.right || ny < box.top || ny > box.bottom) continue;
    }
    const ahead = (nx - x) * way[0] + (ny - y) * way[1];
    if (node === active || ahead <= 4) continue;
    const aside = Math.abs((nx - x) * way[1]) + Math.abs((ny - y) * way[0]);
    // Was in derselben Zeile oder Spalte liegt, geht vor
    const from = active.getBoundingClientRect();
    const to = node.getBoundingClientRect();
    // Im rechten Feld zählt beim Hoch und Runter jede Zeile, auch wenn sie versetzt steht
    const launch = active.closest('#launch');
    const inline = way[0] ? to.top < from.bottom && to.bottom > from.top
      : (launch && launch.contains(node)) || (to.left < from.right && to.right > from.left);
    // Hoch und runter verlässt das rechte Feld nicht zur Spieleliste
    if (way[1] && !inline && active.closest('#launch') && !node.closest('#launch, header')) continue;
    const value = ahead + aside * 2 + (inline ? 0 : 2000);
    if (value < score) { score = value; best = node; }
  }
  if (best) {
    best.focus();
    best.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

let on = false;
let wanted = false;
let lock = null;
const awake = async () => {
  try { if (wanted && document.visibilityState === 'visible') lock = await navigator.wakeLock?.request('screen'); } catch { /* nicht erlaubt */ }
};
globalThis.document?.addEventListener('visibilitychange', awake);

/** Der Gastgeber rechnet für alle: sein Bildschirm darf nicht einschlafen. */
export function keepAwake(active) {
  if (active === wanted) return;
  wanted = active;
  if (active) awake();
  else { lock?.release(); lock = null; }
}

/** Läuft die Seite selbst auf einem Fernseher (Fire TV, eigene App oder zum Testen ?tv=1)? */
export const isTv = () => /\b(AFT\w+|Silk|SmartTV|SpieleabendTV)\b/.test(globalThis.navigator?.userAgent ?? '')
  || /[?&]tv=(1|app)\b/.test(globalThis.location?.search ?? '');

/** Die Fire-TV-App ist nur Gastgeber: Raum, Spielfeld und Verwaltung. Gespielt wird an den Handys. */
export const isApp = () => /\bSpieleabendTV\b/.test(globalThis.navigator?.userAgent ?? '')
  || /[?&]tv=app\b/.test(globalThis.location?.search ?? '');

/** screen: dieses Gerät ist der gemeinsame Bildschirm und spielt nicht mit. */
export function screenMode(screen) {
  const active = screen || isTv();
  document.body.classList.toggle('tv', active);
  document.body.classList.toggle('screen', screen);
  if (screen) watch();
  else fit();
  if (active === on) return;
  on = active;
  const method = active ? 'addEventListener' : 'removeEventListener';
  window[method]('keydown', move);
  document[method]('focusin', note);
  if (active) keep.observe(document.body, { subtree: true, childList: true, attributeFilter: ['hidden', 'disabled'] });
  else keep.disconnect();
}

// Auf dem gemeinsamen Bildschirm wird nicht gescrollt: das Spiel wird passend verkleinert
let watcher = null;
let queued = false;
function fit() {
  queued = false;
  const game = document.getElementById('game');
  if (!game) return;
  game.style.transform = '';
  game.style.marginBottom = '';
  if (!document.body.classList.contains('screen') || game.hidden) return;
  const room = window.innerHeight - (game.getBoundingClientRect().top + window.scrollY) - 8;
  const height = game.offsetHeight;
  if (height <= room || room <= 0) return;
  const scale = Math.max(0.4, room / height);
  game.style.transform = `scale(${scale})`;
  game.style.marginBottom = `${-height * (1 - scale)}px`;
}
function refit() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(fit);
}
function watch() {
  refit();
  if (watcher || !globalThis.ResizeObserver) return;
  watcher = new ResizeObserver(refit);
  watcher.observe(document.getElementById('game'));
  window.addEventListener('resize', refit);
}

/** Beim Start auf dem Fernseher: breitere Seite (alles kleiner), Fernbedienung, Fokus. */
export function setupTv() {
  if (!isTv()) return;
  document.body.classList.toggle('app', isApp());
  document.querySelector('meta[name="viewport"]')?.setAttribute('content', 'width=1280');
  screenMode(false);
  document.getElementById('screen')?.focus();
}

let qrLoading = null;
/** QR-Code für den Einladungslink als Bild-Adresse. */
export async function qrImage(text) {
  qrLoading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/qrcode-generator@1.4.4/qrcode.js';
    script.onload = () => resolve(window.qrcode);
    script.onerror = () => { qrLoading = null; reject(new Error('QR')); };
    document.head.append(script);
  });
  const qr = (await qrLoading)(0, 'M');
  qr.addData(text);
  qr.make();
  return qr.createDataURL(6, 16);
}
