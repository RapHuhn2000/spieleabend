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
│   │   ├── stats.js      Statistik und Erfolge
│   │   └── codes.js      Raumcodes
│   ├── net/              nur Netzwerk
│   │   ├── config.js
│   │   ├── host.js
│   │   └── guest.js
│   ├── ui/               nur Darstellung
│   │   ├── dom.js  lobby.js  chat.js  help.js  die.js  effects.js  sound.js  settings.js  stats.js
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

- Der Gastgeber führt den Spielstand. Schließt er den Tab, kann er den Raum sechs Stunden lang auf demselben Gerät fortsetzen.
- Manche Mobilfunk- und Firmennetze blockieren WebRTC.
- Raumcodes haben 4 Zeichen. Wer einen errät, kann beitreten; der Gastgeber kann Personen entfernen (sie bleiben draußen) oder den Raum schließen.
- Hitster holt 30-Sekunden-Hörproben über die iTunes-Suche von Apple; dafür braucht der Gastgeber Internet.
- Ohne Bots: Montagsmaler, Skribbl.io, Gartic Phone, Codenames.
- Statistiken liegen nur im Browser des jeweiligen Geräts.
- Vereinfacht: Skat ohne angesagtes Schneider, Schwarz und Ouvert; Doppelkopf ohne Pflichtsolo und Soli zur Wahl; Rommé sucht die Auslage selbst aus.
- Mehrere Spielnamen sind Marken. Vor einer Veröffentlichung umbenennen oder das Risiko bewusst tragen.

## Regelmodi

Voreingestellt ist jeweils „Original“. Die Regeln stehen im Spiel unter „Anleitung“.

| Spiel | Grundlage | zweiter Modus |
|---|---|---|
| Doppelkopf | Turnierregeln nach [pagat.com](https://www.pagat.com/schafk/doko.html), ohne Pflichtsolo | ohne Ansagen und Sonderpunkte |
| Skat | Reizfolge Geben – Hören – Sagen | reihum bieten |
| Schocken | [Wikibooks](https://de.wikibooks.org/wiki/W%C3%BCrfelspiele/_Schocken), verbreitete Variante (zwei Hälften und Finale) | eine Hälfte |
| Kniffel | 50 Punkte je weiterem Kniffel ([Wikipedia](https://de.wikipedia.org/wiki/Kniffel)) | ohne Bonus |
| UNO | ohne Verlängern; Wertung bis 200 oder 500 wählbar | Verlängern mit +2 und +4 |

## Weitere Betriebsarten

- **Fernseher:** Der Raum wird auf dem großen Bildschirm eröffnet, der selbst nicht mitspielt. Beitreten per QR-Code.
- **Fire-TV-App:** In der App „Downloader“ die Adresse `hub.raphuhn2000.de/spieleabend/tv.apk` eingeben. Die App zeigt die Website, neue Spiele kommen also ohne neue Installation. Läuft nur mit Fire OS, nicht mit Vega OS. Selbst bauen: `tv-app/bauen.py`.
- **Ein Handy für alle:** ohne Internet, das Gerät wird herumgereicht (nach dem ersten Aufruf, als App installierbar).

Fremde Dienste: PeerJS (Vermittlung), Tailwind, Leaflet und qrcode-generator (CDN), Kartenkacheln von OpenStreetMap, Fotos aus der Wikipedia, Hörproben über die iTunes-Suche.
