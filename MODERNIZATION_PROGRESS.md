# Modernisierung – Arbeitsstand

## Reihenfolge
1. Raum und Netzwerk (Rückkehr, Host-Wiederherstellung, Raumcodes, Zug-Prüfung)
2. Prüftests für alle Spiele (unsinnige Züge, geheime Sichten, alle Einstellungen)
3. Regeln (Schocken, Skat, Doppelkopf, Rommé, UNO, Kniffel; Modus Original/Party; Anleitungen)
4. Statistiken (lokal auf dem Gerät)
5. Lobby und Designsystem (Suche, Filter, Vorschau, Bereit-Anzeige)
6. Ton und Bewegung (Einstellungen, Lautstärke, Musik, Animationen abschaltbar)
7. Gesamtprüfung (zwei Geräte-Tabs, alle Breiten, Fernseher)

## Erledigt
- Schritt 1: Rückkehr nach geschlossenem Tab (Gast und Gastgeber), längere Raumcodes, Begrenzung unangemeldeter Verbindungen, veraltete und doppelte Züge verworfen, Entfernte bleiben draußen, alte Spielstände werden verworfen, Bildschirm des Gastgebers bleibt an.
- Schritt 2: `tests/robust.test.js` (unsinnige und fremde Züge, jede Einstellung, fremde Handkarten).
- Schritt 3: Original-/Party-Modus für Schocken, Skat, Doppelkopf, Kniffel, UNO; UNO-Wertung; Rommé über mehrere Runden; Anleitungen aller 35 Spiele in festen Abschnitten (Test prüft Vollständigkeit).
- Schritt 4: Statistik und Erfolge je Gerät, Rangliste, Löschen; Abbrüche zählen nicht, jede Runde nur einmal.
- Schritt 5: Suche, Filter nach Personenzahl, weitere Reiter, Favoriten, Vorschaubilder, „Bereit“-Anzeige, Designvariablen.
- Schritt 6: Einstellungen für Ton, Lautstärke, Geräusche, Hinweise, Musik, Animationen.
- Figuren, Chips, Schiffe als gerenderte Grafiken; Leiterspiel neu gezeichnet; Handkarten in einer Reihe.

## Geprüft (30.12.2026)
- `npm test`: 141 bestanden, 0 fehlgeschlagen.
- Zwei Tabs über PeerJS (lokaler Server): Beitritt, Bereit, Züge beider Seiten, Neuladen Gast und Gastgeber; Knöpfe zum Fortsetzen erscheinen nach geschlossenem Tab.
- Alle 35 Spiele bei 360 px mit höchster Personenzahl: laden ohne Fehler, kein seitliches Scrollen.
- Statistik nach einer Runde am gemeinsamen Gerät.
- Fernseher-Modus bei 1400 px: Raum eröffnen, Bots, Start (Kniffel).
- Alle 35 Spiele zusätzlich bei 768 und 1400 px: kein seitliches Scrollen.
- Regelquellen: deutschsprachige Wikipedia zu Kniffel, UNO, Skat; Wikibooks zu Schocken; pagat.com zu Doppelkopf. Herstelleranleitungen und Internationale Skatordnung wurden nicht gelesen.

## Offen
- Nicht geprüft: Fortsetzen nach geschlossenem Tab bis zum Ende (Raphtor-Fensterwechsel während der Prüfung), letzte Schriftgröße enger Kartenhände im Bild, Ton hörbar, echte Handys, Fire TV.
- Regeln der übrigen Spiele nicht erneut Zeile für Zeile gegen Quellen geprüft.
- Skat ohne Schneider-/Schwarz-Ansage und Ouvert; Doppelkopf ohne Pflichtsolo und Wahlsoli; Rommé ohne eigene Auswahl der Auslage und ohne Jokertausch.
- Seitenübergänge und spieleigene Animationen wurden in diesem Durchgang nicht erweitert.
- Bibliotheken (Tailwind, PeerJS u. a.) kommen weiter vom CDN.
- Neue Spiele nur als Vorschlag: Mau-Mau-Turnier, Wizard-artiges Stichspiel mit eigenem Namen, Würfelblock für echte Würfel, Quizduell mit eigenen Fragen.

## Bekannt
- Hitster mit vielen Personen braucht Scrollen.
