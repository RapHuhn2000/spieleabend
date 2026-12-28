// Angekündigte Spiele: sichtbar mit Anleitung, aber noch nicht startbar.
// Wird ein Spiel fertig, bekommt es eine eigene Datei (wie kniffel.js) und verschwindet hier.

// [id, Name, Symbol, Kurztext, min, max, Kategorie]
const LISTE = [
];

export default LISTE.map(([id, name, emoji, tagline, min, max, category]) => ({
  id, name, emoji, tagline, min, max, category,
  soon: true,
}));
