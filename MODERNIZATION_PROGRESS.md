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
- Schritt 2: `tests/robust.test.js` (unsinnige und fremde Züge, jede Einstellung, fremde Handkarten). 71 Tests dort, keine Fehler gefunden.
- Figuren, Chips, Schiffe als gerenderte Grafiken; Leiterspiel neu gezeichnet; Handkarten in einer Reihe.

## Offen
- Punkte 3–7. Zwei-Tab-Prüfung von Schritt 1 im Browser steht noch aus.
- Neue Spiele: erst nach 1–7, vorerst nur Vorschläge.

## Bekannt
- Nicht auf echten Handys oder Fire TV geprüft.
- Hitster mit vielen Personen braucht Scrollen.
- Cards Against Humanity trennt lange Wörter unschön.
