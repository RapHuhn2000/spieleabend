// Raumcodes und geheime Sitzplatz-Schlüssel (reine Funktionen, ohne DOM)
export const CODE_PREFIX = 'SPIEL-';

export function random() {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}

// Ohne 0/O, 1/I/L: die verwechselt man beim Abtippen
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/** Rund 920.000 Möglichkeiten, damit sich Räume nicht einfach durchprobieren lassen. */
export function newCode(rnd = random) {
  return CODE_PREFIX + Array.from({ length: 4 }, () => ALPHABET[Math.floor(rnd() * ALPHABET.length)]).join('');
}

/** Was Menschen sehen und eintippen: nur die vier Zeichen. */
export const shortCode = (code) => String(code).replace(CODE_PREFIX, '');

/** Akzeptiert "k7qm", "spiel-K7QM", "SPIEL K7QM". Liefert null bei Unsinn. */
export function normalizeCode(input) {
  const match = /^\s*(?:SPIEL)?[\s\-_]*([A-Z0-9]{4})\s*$/i.exec(String(input ?? ''));
  return match ? CODE_PREFIX + match[1].toUpperCase() : null;
}

export function newToken() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join('');
}
