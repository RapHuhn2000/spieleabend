// Fernseher-Modus: Fernbedienung (Pfeiltasten) und Bildschirm wach halten.
const FOCUSABLE = 'button:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex="0"]';
const ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

function move(event) {
  const way = ARROWS[event.key];
  if (!way || event.defaultPrevented) return;
  const active = document.activeElement;
  // In Listen und Eingabefeldern behalten die Pfeile ihre normale Aufgabe
  if (active?.matches('select, input') && way[0]) return;
  const all = [...document.querySelectorAll(FOCUSABLE)].filter((node) => node.offsetParent !== null);
  if (!all.length) return;
  event.preventDefault();
  if (!active || active === document.body) return all[0].focus();
  const middle = (node) => { const r = node.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const [x, y] = middle(active);
  let best = null;
  let score = Infinity;
  for (const node of all) {
    const [nx, ny] = middle(node);
    const ahead = (nx - x) * way[0] + (ny - y) * way[1];
    if (node === active || ahead <= 4) continue;
    const aside = Math.abs((nx - x) * way[1]) + Math.abs((ny - y) * way[0]);
    if (ahead + aside * 2 < score) { score = ahead + aside * 2; best = node; }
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

export function screenMode(active) {
  if (active === on) return;
  on = active;
  document.body.classList.toggle('tv', active);
  const method = active ? 'addEventListener' : 'removeEventListener';
  window[method]('keydown', move);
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
