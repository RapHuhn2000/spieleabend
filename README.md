# Spieleabend

Gesellschaftsspiele im Browser, ohne Installation und ohne Server. Verbindung direkt per WebRTC (PeerJS), der Gastgeber führt den Spielstand.

## Struktur

```
spielesammlung/
├── index.html            Oberfläche
├── .nojekyll             GitHub Pages ohne Jekyll
├── package.json          nur für Start und Tests
├── css/style.css
├── js/
│   ├── main.js           Verdrahtung
│   ├── core/             reine Logik (ohne DOM)
│   │   ├── room.js       Raum, Rechte, Chat, Spielstart
│   │   ├── router.js     lädt das passende Spielmodul
│   │   └── codes.js      Raumcodes
│   ├── net/              nur Netzwerk
│   │   ├── config.js
│   │   ├── host.js
│   │   └── guest.js
│   ├── ui/               nur Darstellung
│   │   ├── dom.js  lobby.js  chat.js  help.js  die.js  effects.js  sound.js
│   └── games/
│       ├── registry.js      Liste aller 35 Spiele
│       ├── anleitungen.js   Kurzregeln je Spiel
│       ├── kniffel/  uno/  maedn/        je logic.js und view.js
│       ├── brett.js  tisch.js  karten.js  stich.js  party.js   Spieleinträge je Gruppe
│       ├── logic/           Regeln (ohne DOM), Wort- und Liedlisten
│       └── views/           Oberflächen, gemeinsamer Rahmen in kit.js
└── tests/                   room.test.js, games.test.js (spielt jedes Spiel durch)
```

## Lokal starten

```powershell
python -m http.server 8765
```

Dann `http://localhost:8765` öffnen. Ein Doppelklick auf `index.html` reicht nicht (ES-Module).

Tests: `npm test`

## GitHub Pages

Inhalt dieses Ordners ins Repository legen, dann *Settings → Pages → Deploy from a branch → main / (root)*.

## Neues Spiel

Regeln in `js/games/logic/`, Ansicht in `js/games/views/` (mit `standard()` aus `kit.js`), Eintrag in einer Spieleliste.
Schnittstelle: `id, name, emoji, tagline, category, min, max, create, action, auto, view, turnOf, removePlayer, mount`;
optional `options`, `actors` (mehrere gleichzeitig), `timer`/`expire`/`clockKey`/`ownClock`, `bots: false`, `secretTurns`.

Arbeitsstand der Überarbeitung: [MODERNIZATION_PROGRESS.md](MODERNIZATION_PROGRESS.md)

## Grenzen

- Schließt der Gastgeber den Tab, ist der Raum weg (Neuladen geht).
- Manche Mobilfunk- und Firmennetze blockieren WebRTC.
- Wer einen Raumcode errät (4 Zeichen), kann beitreten; der Gastgeber kann Personen entfernen oder den Raum schließen.
- Hitster holt 30-Sekunden-Hörproben über die iTunes-Suche von Apple; dafür braucht der Gastgeber Internet.
- Ohne Bots: Montagsmaler, Skribbl.io, Gartic Phone, Codenames.
- Vereinfacht: Schocken (eine Hälfte), Skat (Reizen), Doppelkopf (keine Hochzeit, Ansagen, Sonderpunkte), Rommé (Auslage automatisch, eine Runde).
- Mehrere Spielnamen sind Marken. Vor einer Veröffentlichung umbenennen oder das Risiko bewusst tragen.

## Weitere Betriebsarten

- **Fernseher:** Der Raum wird auf dem großen Bildschirm eröffnet, der selbst nicht mitspielt. Beitreten per QR-Code.
- **Ein Handy für alle:** ohne Internet, das Gerät wird herumgereicht (nach dem ersten Aufruf, als App installierbar).

Fremde Dienste: PeerJS (Vermittlung), Tailwind, Leaflet und qrcode-generator (CDN), Kartenkacheln von OpenStreetMap, Fotos aus der Wikipedia.
