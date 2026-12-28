// Wortlisten, Karten und Lieder – alles selbst zusammengestellt.

/** Begriffe zum Raten und Zeichnen (auch für Galgenmännchen). */
export const BEGRIFFE = `Apfel Banane Birne Kirsche Erdbeere Zitrone Melone Karotte Gurke Tomate Pilz Brezel Kuchen Pizza Burger Spaghetti Eis Schokolade Käse Brot
Hund Katze Maus Pferd Kuh Schwein Schaf Huhn Ente Frosch Fisch Hai Wal Delfin Krake Schnecke Spinne Biene Schmetterling Elefant Giraffe Löwe Tiger Bär Affe Pinguin Eule Adler Igel Hase
Haus Schloss Zelt Leuchtturm Brücke Kirche Schule Krankenhaus Bahnhof Flughafen Turm Iglu Windmühle Garage Balkon
Auto Fahrrad Motorrad Flugzeug Hubschrauber Schiff Boot Zug Traktor Rakete Ballon Roller Bagger Feuerwehr Schlitten
Baum Blume Kaktus Palme Berg Vulkan Insel Fluss See Wolke Regen Schnee Blitz Sonne Mond Stern Regenbogen Feuer
Stuhl Tisch Bett Sofa Lampe Uhr Spiegel Fenster Tür Schlüssel Brille Hut Schuh Socke Handschuh Schal Regenschirm Koffer Rucksack Kerze
Hammer Säge Schere Nadel Pinsel Stift Buch Brief Telefon Computer Kamera Fernseher Radio Gitarre Trommel Trompete Klavier Geige Mikrofon Kopfhörer
Fußball Tennis Angeln Tauchen Klettern Tanzen Schwimmen Skifahren Boxen Reiten
Pirat Ritter Zauberer Hexe Geist Vampir Roboter Clown Koch Arzt Polizist Gärtner König Prinzessin Drache Einhorn Meerjungfrau Schneemann Astronaut Detektiv`.split(/\s+/);

/** Wörter für das Codewort-Spiel. */
export const CODEWOERTER = `Adler Anker Apfel Arm Bank Bart Bauer Berg Blatt Blitz Boden Bogen Brücke Buch Burg Decke Dichtung Drache Eis Engel Erde Fackel Feder Feld Flasche Fliege Flügel Fuchs Gabel Gang Gericht Glas Glocke Gold Gras Hahn Hand Hering Herz Hut Insel Jäger Kamm Kanal Karte Kette Kiefer Kino Kirche Knopf Koch Kohle Krone Kugel Laster Leiter Licht Linse Löwe Mangel Mantel Markt Maus Messe Mond Mühle Nagel Netz Nuss Oper Orange Park Pass Pfeife Pirat Platte Punkt Quelle Rad Raute Riese Ring Rolle Rose Rücken Satz Schale Schalter Schild Schirm Schloss Schlange Schuh Schule Seite Siegel Spiel Spitze Stadion Stamm Stern Stift Strauß Stuhl Takt Tanz Tau Teller Tempo Ton Tor Turm Uhr Verband Wald Wand Welle Wirbel Wurf Zahn Zelle Zug Zylinder`.split(/\s+/);

export const KATEGORIEN = ['Stadt', 'Land', 'Fluss', 'Name', 'Tier', 'Beruf'];

/** Kartenpacks für die böse Runde: schwarz = Frage, weiss = Antworten. */
export const PACKS = {
  alltag: {
    schwarz: [
      'Mein Geheimnis für einen guten Morgen: ___.', 'Der wahre Grund, warum ich zu spät bin: ___.', 'Im Treppenhaus riecht es schon wieder nach ___.', 'Nichts sagt „Ich liebe dich“ so wie ___.',
      'Auf meinem Grabstein soll stehen: „Gestorben an ___.“', 'Mein Therapeut hat gekündigt wegen ___.', 'Neu bei Aldi in der Mittelgang-Aktion: ___.', 'Die Nachbarn haben die Polizei gerufen wegen ___.',
      'Was habe ich schon wieder in der Waschmaschine gefunden? ___.', 'Oma, was ist eigentlich in deiner Handtasche? „___.“', 'Der Paketbote hat bei mir abgegeben: ___.', 'Dieses Jahr gibt es zu Weihnachten nur ___.',
    ],
    weiss: [
      'eine einzelne nasse Socke', 'aggressives Staubsaugen um 6 Uhr', 'der Tupperdeckel, der zu nichts passt', 'kalte Pommes vom Vortag', 'ein Schwiegermutterbesuch ohne Vorwarnung', 'das gute Geschirr', 'ein Müllsack voller Plastiktüten',
      'die Fernbedienung im Kühlschrank', 'ein Abo, das keiner kündigen kann', 'lauwarmer Leberkäse', 'ein Gartenzwerg mit Geheimnissen', 'die Steuererklärung von 2019', 'Mayonnaise als Lebenseinstellung', 'ein sehr lautes Niesen',
      'Crocs zur Hochzeit', 'der letzte Klopapierstreifen', 'ein Kaktus als Kuscheltier', 'passiv-aggressive Zettel', 'eine Thermomix-Sekte', 'der Hausmeister Herr Krause', 'vergessene Bananen im Rucksack', 'ein Nickerchen, das bis Dienstag dauert',
      'Gurkenwasser auf ex', 'die Rentnergang an der Supermarktkasse', 'ein Wäscheberg mit eigenem Postleitzahlgebiet', 'selbstgestrickte Unterhosen', 'Onkel Günters Diashow', 'eine Lasagne zum Frühstück', 'barfuß auf einem Legostein', 'der Mut, „Du auch“ zum Kellner zu sagen',
    ],
  },
  party: {
    schwarz: [
      'Die Party war vorbei, als ___ auftauchte.', 'Ich trinke nie wieder, seit ___.', 'Der neue Trend auf jeder Hochzeit: ___.', 'Mein peinlichster Anmachspruch handelt von ___.',
      'Was ist in der Bowle? ___.', 'Um 3 Uhr nachts klingt ___ wie eine gute Idee.', 'Das Motto der Abifeier: „___ für alle!“', 'Ich wurde aus dem Club geworfen wegen ___.',
      'Der DJ spielt nur noch Lieder über ___.', 'Beim Junggesellenabschied verschwand plötzlich ___.', 'Mein Kater heute hat einen Namen: ___.', 'Das erste Date endete mit ___.',
    ],
    weiss: [
      'ein Döner mit alles und Reue', 'Karaoke ohne jedes Talent', 'eine Polonaise bis in die Nachbarstadt', 'der Typ mit der Akustikgitarre', 'Schlager in Endlosschleife', 'ein gestohlener Einkaufswagen', 'Tequila aus der Gießkanne', 'ein Heiratsantrag an den Türsteher',
      'interpretativer Ausdruckstanz', 'die Ex, die Ex und noch eine Ex', 'ein Schaumbad voller Glitzer', 'Strip-Poker mit dem Kegelverein', 'eine Sprachnachricht von 14 Minuten', 'Flaschendrehen mit Ü60', 'ein Bierpong-Trauma', 'der Kuss, über den niemand spricht',
      'Kotzen mit Stil', 'ein Flachmann in der Unterhose', 'Helene Fischer im Techno-Remix', 'ein sehr betrunkener Weihnachtsmann', 'nackt Trampolin springen', 'das Gruppenfoto, das gelöscht werden muss', 'eine Nebelmaschine außer Kontrolle', 'Pfeffi um 9 Uhr morgens', 'ein Taxi nach Hause für 180 Euro', 'Limbo mit Bandscheibenvorfall', 'peinliches Winken zurück', 'die Mitbewohnerin im Bademantel', 'ein Kebab-Spieß als Mikrofon', 'Liebeskummer in der Raucherecke',
    ],
  },
  buero: {
    schwarz: [
      'Laut Chef ist unser größtes Problem ___.', 'Das Meeting hätte eine Mail sein können. Stattdessen: ___.', 'Im Firmenkühlschrank liegt seit Monaten ___.', 'Neu im Bewerbungsgespräch: „Wie stehen Sie zu ___?“',
      'Das Teambuilding dieses Jahr: ___.', 'Ich bin im Homeoffice und mache ___.', 'Die IT sagt, schuld ist ___.', 'Statt Gehaltserhöhung gibt es ___.',
      'Der Praktikant hat versehentlich ___ an alle geschickt.', 'Meine Abwesenheitsnotiz: „Bin wegen ___ nicht erreichbar.“', 'Die Weihnachtsfeier endete mit ___.', 'Im Zeugnis steht: „Stets bemüht um ___.“',
    ],
    weiss: [
      'ein Obstkorb als Wertschätzung', 'die Mail an alle mit Antwort an alle', 'synergetisches Nichtstun', 'eine Excel-Tabelle mit Gefühlen', 'der Drucker, der Angst riecht', 'Jogginghose unter dem Sakko', 'das Wort „asap“', 'ein Kollege, der Fisch in der Mikrowelle wärmt',
      'ein stummgeschaltetes „Ihr Idioten“', 'agile Mittagspausen', 'das vierte Passwort diese Woche', 'ein Vertrauensfall ohne Fänger', 'Kaffee von gestern', 'eine Powerpoint mit 94 Folien', 'die Kaffeekasse in Gefahr', 'Überstunden mit Pizza als Lohn',
      'der Chef im Videocall ohne Hose', 'ein Bürohund mit Durchfall', 'so tun als ob man tippt', 'die Rohrpost von 1987', 'ein Burnout in Teilzeit', 'Feedback im Sandwich-Format', 'ein Stuhl, der langsam absinkt', 'Kuchen im Gemeinschaftsraum', 'der Flurfunk', 'ein Strategiepapier aus Buzzwords', 'Zoom-Hintergrund mit Malediven', 'die Probezeit', 'ein Tacker als Waffe', 'Feierabend um 11 Uhr',
    ],
  },
};

/** Lieder für das Musikraten: [Jahr, Titel, Interpret] */
export const LIEDER = [
  [1942, 'White Christmas', 'Bing Crosby'], [1946, 'La Vie en rose', 'Édith Piaf'], [1949, 'Riders in the Sky', 'Vaughn Monroe'],
  [1951, 'Unforgettable', 'Nat King Cole'], [1954, 'Rock Around the Clock', 'Bill Haley'], [1955, 'Tutti Frutti', 'Little Richard'], [1956, 'Hound Dog', 'Elvis Presley'], [1957, 'Great Balls of Fire', 'Jerry Lee Lewis'], [1958, 'Johnny B. Goode', 'Chuck Berry'], [1959, 'What’d I Say', 'Ray Charles'],
  [1961, 'Stand by Me', 'Ben E. King'], [1963, 'Ring of Fire', 'Johnny Cash'], [1964, 'Oh, Pretty Woman', 'Roy Orbison'], [1965, 'Satisfaction', 'The Rolling Stones'], [1966, 'Good Vibrations', 'The Beach Boys'], [1967, 'Respect', 'Aretha Franklin'], [1968, 'Hey Jude', 'The Beatles'], [1969, 'Sugar Sugar', 'The Archies'],
  [1970, 'Paranoid', 'Black Sabbath'], [1971, 'Imagine', 'John Lennon'], [1972, 'Smoke on the Water', 'Deep Purple'], [1974, 'Waterloo', 'ABBA'], [1975, 'Bohemian Rhapsody', 'Queen'], [1976, 'Hotel California', 'Eagles'], [1977, 'Stayin’ Alive', 'Bee Gees'], [1978, 'Y.M.C.A.', 'Village People'], [1979, 'Highway to Hell', 'AC/DC'],
  [1980, 'Another One Bites the Dust', 'Queen'], [1981, 'Tainted Love', 'Soft Cell'], [1982, 'Billie Jean', 'Michael Jackson'], [1983, '99 Luftballons', 'Nena'], [1984, 'Take On Me', 'a-ha'], [1985, 'Don’t You Forget About Me', 'Simple Minds'], [1986, 'The Final Countdown', 'Europe'], [1987, 'Never Gonna Give You Up', 'Rick Astley'], [1988, 'Sweet Child O’ Mine', 'Guns N’ Roses'], [1989, 'Like a Prayer', 'Madonna'],
  [1990, 'U Can’t Touch This', 'MC Hammer'], [1991, 'Smells Like Teen Spirit', 'Nirvana'], [1993, 'What Is Love', 'Haddaway'], [1994, 'Zombie', 'The Cranberries'], [1995, 'Wonderwall', 'Oasis'], [1996, 'Wannabe', 'Spice Girls'], [1997, 'Barbie Girl', 'Aqua'], [1998, 'Baby One More Time', 'Britney Spears'], [1999, 'Blue (Da Ba Dee)', 'Eiffel 65'],
  [2000, 'Who Let the Dogs Out', 'Baha Men'], [2001, 'Can’t Get You Out of My Head', 'Kylie Minogue'], [2002, 'Lose Yourself', 'Eminem'], [2003, 'Seven Nation Army', 'The White Stripes'], [2004, 'Dragostea din tei', 'O-Zone'], [2006, 'Crazy', 'Gnarls Barkley'], [2007, 'Umbrella', 'Rihanna'], [2008, 'Poker Face', 'Lady Gaga'], [2009, 'I Gotta Feeling', 'The Black Eyed Peas'],
  [2010, 'Waka Waka', 'Shakira'], [2011, 'Someone Like You', 'Adele'], [2012, 'Gangnam Style', 'PSY'], [2013, 'Atemlos durch die Nacht', 'Helene Fischer'], [2014, 'Uptown Funk', 'Mark Ronson Bruno Mars'], [2015, 'Lean On', 'Major Lazer'], [2016, 'Cheap Thrills', 'Sia'], [2017, 'Despacito', 'Luis Fonsi'], [2018, 'Shallow', 'Lady Gaga Bradley Cooper'], [2019, 'Blinding Lights', 'The Weeknd'],
  [2019, 'Dance Monkey', 'Tones and I'], [2021, 'Stay', 'The Kid LAROI Justin Bieber'], [2022, 'As It Was', 'Harry Styles'], [2023, 'Flowers', 'Miley Cyrus'], [2024, 'Espresso', 'Sabrina Carpenter'],
];
