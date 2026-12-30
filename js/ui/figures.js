// Spielfiguren als gedrechselte Körper: Umrisse mit Rundungsschatten, ohne Bilddateien.
const NS = 'http://www.w3.org/2000/svg';
const FARBEN = {
  w: ['#8d7c5c', '#fffdf4', '#e8dbbb', '#6b5b3f'],
  b: ['#0b0a0f', '#6e6878', '#2b2833', '#c9c2d4'],
};
let laufend = 0;

const knauf = (y, r) => `<circle cx="50" cy="${y}" r="${r}"/>`;
const ring = (y, w, h = 7) => `<rect x="${50 - w / 2}" y="${y}" width="${w}" height="${h}" rx="${h / 2}"/>`;
const sockel = ring(104, 66, 12) + ring(96, 54, 11);

// Von hinten nach vorn gezeichnet; alle Figuren stehen auf demselben Sockel
const FORMEN = {
  p: `<path d="M34 98C44 82 43 70 42 60H58C57 70 56 82 66 98Z"/>${ring(55, 34)}${knauf(43, 15)}`,
  r: `<path d="M33 98L38 52H62L67 98Z"/>${ring(46, 40, 8)}<path d="M29 48V24H39V32H45V24H55V32H61V24H71V48Z"/>`,
  n: '<path d="M31 98C32 80 46 72 49 61C40 66 33 70 27 68C20 66 19 58 24 54C34 47 39 40 42 30L40 17L50 25C68 26 77 42 75 62C74 76 68 84 69 98Z"/><circle class="auge" cx="45" cy="39" r="3"/>',
  b: `<path d="M34 98C46 82 43 72 42 64H58C57 72 54 82 66 98Z"/>${ring(60, 36)}<path d="M50 20C66 32 66 50 58 61H42C34 50 34 32 50 20Z"/><path class="kerbe" d="M56 30L46 46"/>${knauf(17, 5.5)}`,
  q: `<path d="M32 98C46 80 42 62 40 46H60C58 62 54 80 68 98Z"/>${ring(42, 36)}<path d="M36 44L26 18L40 30L50 13L60 30L74 18L64 44Z"/>${knauf(17, 4.5)}${knauf(12, 5)}<circle cx="74" cy="17" r="4.5"/>`,
  k: `<path d="M31 98C46 80 42 62 39 46H61C58 62 54 80 69 98Z"/>${ring(42, 38)}<path d="M37 43C28 30 40 24 50 27C60 24 72 30 63 43Z"/><path d="M46 4H54V11H61V19H54V28H46V19H39V11H46Z"/>`,
};

function zeichne(viewBox, klasse, farben, inhalt) {
  const id = `fig${++laufend}`;
  const [rand, licht, grund, linie] = farben;
  const node = document.createElementNS(NS, 'svg');
  node.setAttribute('viewBox', viewBox);
  node.setAttribute('class', klasse);
  node.setAttribute('aria-hidden', 'true');
  node.innerHTML = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="${rand}"/><stop offset=".34" stop-color="${licht}"/><stop offset=".62" stop-color="${grund}"/><stop offset="1" stop-color="${rand}"/>
    </linearGradient></defs>${inhalt(`url(#${id})`, linie)}`;
  return node;
}

/** Schachfigur, type = k q r b n p, seite = w | b. */
export const chessPiece = (type, seite) => zeichne('0 0 100 120', 'chessman', FARBEN[seite], (fill, linie) => `
  <ellipse cx="50" cy="115" rx="37" ry="5" fill="#0005"/>
  <g fill="${fill}" stroke="${linie}" stroke-width="1.6" stroke-linejoin="round">${FORMEN[type]}${sockel}</g>
  <style>.chessman .auge { fill: ${linie}; } .chessman .kerbe { stroke-width: 4; }</style>`);

/** Flacher Spielstein mit sichtbarer Kante; als Dame liegen zwei Steine übereinander. */
export const checker = (color, king = false) => {
  const stein = (y) => `<ellipse cx="50" cy="${y + 12}" rx="44" ry="30" fill="${color}"/><ellipse cx="50" cy="${y + 12}" rx="44" ry="30" fill="#0006"/>
    <rect x="6" y="${y}" width="88" height="12" fill="${color}"/><rect x="6" y="${y}" width="88" height="12" fill="#0004"/>
    <ellipse cx="50" cy="${y}" rx="44" ry="30" fill="${color}" stroke="#fff" stroke-width="2"/>
    <ellipse cx="50" cy="${y}" rx="30" ry="19" fill="none" stroke="#0005" stroke-width="3"/><ellipse cx="36" cy="${y - 13}" rx="15" ry="7" fill="#fff5"/>`;
  return zeichne('0 0 100 100', 'checker', FARBEN.w, () => `<ellipse cx="50" cy="80" rx="46" ry="18" fill="#0005"/>${stein(52)}${king ? `${stein(36)}<text x="50" y="47" font-size="32" text-anchor="middle" fill="#ffd54a" stroke="#0008" stroke-width="1">♛&#xFE0E;</text>` : ''}`);
};
