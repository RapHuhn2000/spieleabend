// Raumcodes und geheime Sitzplatz-Schlüssel (reine Funktionen, ohne DOM)
export const CODE_PREFIX = 'SPIEL-';

export function random() {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}

export function newCode(rnd = random) {
  return CODE_PREFIX + String(1000 + Math.floor(rnd() * 9000));
}

/** Akzeptiert "4829", "spiel-4829", "SPIEL 4829". Liefert null bei Unsinn. */
export function normalizeCode(input) {
  const match = /^\s*(?:SPIEL)?[\s\-_]*(\d{4})\s*$/i.exec(String(input ?? ''));
  return match ? CODE_PREFIX + match[1] : null;
}

export function newToken() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join('');
}
