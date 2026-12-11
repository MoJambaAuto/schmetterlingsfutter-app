/* Schmetterlingsfutter – Fragen für zwei Spiele zu zweit (3.73.0), gespielt wird in spiele2.js
   WER:  „Wer würde eher …?“ – [Zeichen, Satzende]. Beide tippen heimlich, wer gemeint ist; gezählt wird, wie oft ihr euch einig seid.
   KENN: „Wie gut kennst du mich?“ – [Zeichen, Thema, vier Antworten]. Eine Person tippt für sich, die andere rät.
         Das Thema steht ohne Anrede da, damit es für beide passt.
   Regeln: harmlos und lustig, nie Anlass für Streit. Nichts zu Körper, Geld, Eifersucht, früheren Beziehungen, Familienkrach oder Schuld.
   NUR HINTEN ERGÄNZEN, nie umsortieren: Über zwei Handys wandern nur die Nummern der Fragen. */
(function () {
  'use strict';
  const WER = [
    ['🎬', 'beim Film als Erstes einschlafen'], ['🍟', 'vom anderen Teller naschen'], ['🎤', 'unter der Dusche singen'], ['🗺️', 'sich trotz Navi verlaufen'], ['🐶', 'jeden Hund auf der Straße begrüßen'],
    ['🔑', 'den Schlüssel suchen, der in der Hosentasche steckt'], ['🍫', 'nachts heimlich an die Schokolade gehen'], ['🕺', 'auf einer Hochzeit als Erstes tanzen'], ['🧳', 'viel zu viel einpacken'], ['😭', 'bei einem Zeichentrickfilm weinen'],
    ['⏰', 'den Wecker fünfmal wegdrücken'], ['🌶️', 'beim Essen „gar nicht scharf“ behaupten und dann leiden'], ['🕷️', 'die Spinne nach draußen tragen'], ['🎁', 'ein Geschenk schon vorher verraten'], ['🌧️', 'ohne Schirm in den Regen tanzen'],
    ['📱', 'mit dem Handy in der Hand das Handy suchen'], ['🧦', 'eine einzelne Socke in der Maschine verlieren'], ['🎢', 'in die wildeste Achterbahn steigen'], ['🍝', 'Nudeln für zehn Leute kochen statt für zwei'], ['😂', 'im unpassendsten Moment loslachen'],
    ['🏝️', 'auf einer einsamen Insel ein Feuer zustande bringen'], ['🧊', 'als Erstes ins kalte Meer springen'], ['🛋️', 'den ganzen Sonntag im Schlafanzug bleiben'], ['🐧', 'einen Pinguin adoptieren wollen'], ['🎲', 'die Spielregeln kreativ auslegen'],
    ['📺', 'heimlich eine Folge vorausschauen'], ['🌮', 'im Restaurant immer dasselbe bestellen'], ['🧁', 'den Kuchen vor dem Abkühlen anschneiden'], ['🥶', 'mit kalten Füßen unter die Decke kommen'], ['🛏️', 'die ganze Bettdecke erobern'],
    ['👻', 'sich beim Gruselfilm hinter dem Kissen verstecken'], ['🎸', 'spontan ein Instrument lernen'], ['🚀', 'einen Flug zum Mond annehmen'], ['🦸', 'als Superheld die Landung verpatzen'], ['📸', 'dreißig Fotos von einem Sonnenuntergang machen'],
    ['🌱', 'mit den Zimmerpflanzen reden'], ['🍕', 'Pizza zum Frühstück essen'], ['🎈', 'eine Überraschungsparty planen'], ['🤫', 'ein Geheimnis wirklich für sich behalten'], ['🗣️', 'mit wildfremden Menschen im Zug ins Gespräch kommen'],
    ['🧩', 'bis nachts um drei an einem Puzzle sitzen'], ['⛺', 'beim Zelten das Zelt falsch herum aufbauen'], ['🛒', 'ohne Einkaufszettel losgehen und das Wichtigste vergessen'], ['🎃', 'sich das verrückteste Kostüm ausdenken'], ['💃', 'in der Küche zum Radio tanzen'],
    ['📚', 'drei Bücher gleichzeitig anfangen'], ['🍦', 'im Winter ein Eis essen'], ['🚲', 'spontan eine Radtour vorschlagen'], ['🔨', 'ein Regal ohne Anleitung aufbauen'], ['🪛', 'nach dem Aufbau noch drei Schrauben übrig haben'],
    ['🎯', 'beim Minigolf plötzlich ehrgeizig werden'], ['🦆', 'mit den Enten im Park sprechen'], ['🌙', 'nachts um zwei die besten Ideen haben'], ['☕', 'vor dem ersten Kaffee kein Wort sagen'], ['💌', 'einen richtigen Liebesbrief schreiben'],
    ['🎶', 'den Liedtext falsch, aber laut mitsingen'], ['🏆', 'in einer Quizshow gewinnen'], ['🧙', 'an Glückszahlen glauben'], ['🍳', 'ein Rezept einfach neu erfinden'], ['🥾', 'bei einer Wanderung „nur noch um die nächste Kurve“ sagen'],
    ['🐈', 'sich von einer Katze herumkommandieren lassen'], ['🧸', 'ein Kuscheltier mit in den Urlaub nehmen'], ['✈️', 'am Flughafen drei Stunden zu früh sein'], ['🏃', 'den Zug in letzter Sekunde erwischen'], ['🎂', 'den eigenen Geburtstag am liebsten eine Woche feiern'],
    ['🪄', 'einen Zaubertrick vorführen, der schiefgeht'], ['🌊', 'eine Sandburg bauen und sie tapfer verteidigen'], ['🥐', 'für frische Croissants früh aufstehen'], ['🧤', 'im Schnee als Erstes den Schneeball werfen'], ['🎻', 'bei einem Straßenmusiker Tränen in den Augen haben'],
    ['🍿', 'das Popcorn vor Filmbeginn aufessen'], ['🪴', 'noch eine Pflanze kaufen, obwohl kein Platz mehr ist'], ['🛁', 'zwei Stunden in der Badewanne liegen'], ['🧭', 'nach dem Weg fragen'], ['🚌', 'in den falschen Bus steigen'],
    ['😴', 'im Bus, Zug oder Flugzeug sofort einschlafen'], ['🤹', 'fünf Dinge auf einmal anfangen'], ['📝', 'eine Liste für die Listen schreiben'], ['🍓', 'die Erdbeeren schon beim Pflücken aufessen'], ['🎮', '„nur noch eine Runde“ sagen'],
    ['🐝', 'vor einer Biene davonlaufen'], ['🌌', 'stundenlang Sternschnuppen zählen'], ['🦋', 'stehen bleiben, um einem Schmetterling nachzuschauen'], ['🍋', 'eine Zitrone pur probieren'], ['🧀', 'nachts vor dem offenen Kühlschrank stehen'],
    ['🎭', 'im Theater spontan auf die Bühne gehen'], ['🏕️', 'eine Nacht unter freiem Himmel schlafen'], ['🛶', 'mit dem Boot im Kreis fahren'], ['🍯', 'beim Frühstück alles mit Honig vollkleckern'], ['🤗', 'zuerst nach einer Umarmung fragen'],
    ['🎪', 'mit dem Zirkus durchbrennen'], ['🗝️', 'einen Ausbruch aus dem Escape-Raum schaffen'], ['🧜', 'die ganzen Ferien im Wasser verbringen'], ['🍜', 'mit Stäbchen kläglich scheitern'], ['🦖', 'alles über Dinosaurier wissen'],
    ['🎄', 'schon im Oktober Weihnachtslieder summen'], ['🌅', 'für einen Sonnenaufgang um vier aufstehen'], ['🪁', 'im Sturm einen Drachen steigen lassen'], ['🥁', 'mit den Fingern auf jedem Tisch trommeln'], ['💋', 'mitten auf der Straße einen Kuss stehlen']
  ];
  const KENN = [
    ['🥐', 'Das liebste Frühstück', ['Süß mit Marmelade oder Schokocreme', 'Herzhaft mit Käse oder Ei', 'Müsli und Obst', 'Hauptsache Kaffee oder Tee']],
    ['🌅', 'Die beste Tageszeit', ['Früher Morgen', 'Mittag', 'Abend', 'Tiefe Nacht']],
    ['🏖️', 'Der Traumurlaub', ['Strand und Meer', 'Berge und Hütte', 'Fremde Großstadt', 'Mit dem Camper ins Blaue']],
    ['🌸', 'Die liebste Jahreszeit', ['Frühling', 'Sommer', 'Herbst', 'Winter']],
    ['🎬', 'Der Film für heute Abend', ['Etwas zum Lachen', 'Etwas fürs Herz', 'Etwas Spannendes', 'Eine Doku']],
    ['🦸', 'Diese Superkraft wäre es', ['Fliegen', 'Unsichtbar sein', 'Gedanken lesen', 'Durch die Zeit reisen']],
    ['🐾', 'Dieses Tier würde am besten passen', ['Katze', 'Hund', 'Faultier', 'Delfin']],
    ['🍦', 'Die Eissorte der Wahl', ['Schokolade', 'Etwas Fruchtiges', 'Vanille oder Joghurt', 'Je verrückter, desto besser']],
    ['🧒', 'Als Kind am liebsten', ['Draußen toben', 'Malen und Basteln', 'Lesen und Hörspiele', 'Bauen und Tüfteln']],
    ['🎵', 'Musik für gute Laune', ['Pop zum Mitsingen', 'Rock und laute Gitarren', 'Elektronisch zum Tanzen', 'Schlager oder alte Hits']],
    ['☔', 'Ein Regentag wird zum', ['Kuscheltag auf dem Sofa', 'Backtag', 'Museumstag', 'Pfützenspringtag']],
    ['🎁', 'Das schönste Geschenk', ['Etwas Selbstgemachtes', 'Ein gemeinsames Erlebnis', 'Etwas, das lange gewünscht war', 'Eine völlige Überraschung']],
    ['🍝', 'Damit liegt man beim Essen immer richtig', ['Pasta', 'Pizza', 'Etwas Asiatisches', 'Deftige Hausmannskost']],
    ['🍿', 'Im Kino unbedingt', ['Süßes Popcorn', 'Salziges Popcorn', 'Nachos', 'Gar nichts, nur der Film']],
    ['🏡', 'Das Traumhaus steht', ['Am Meer', 'Mitten in der Stadt', 'Am Waldrand', 'In den Bergen']],
    ['💌', 'Das Herz schmilzt am schnellsten bei', ['Lieben Worten', 'Einer langen Umarmung', 'Gemeinsamer Zeit', 'Einer kleinen Hilfe im Alltag']],
    ['🕰️', 'Mit der Zeitmaschine zuerst', ['Zu den Dinosauriern', 'Ins Mittelalter', 'In die wilden Siebziger', 'Hundert Jahre in die Zukunft']],
    ['🎨', 'Die Lieblingsfarbe ist am ehesten', ['Blau oder Türkis', 'Grün', 'Rot, Rosa oder Orange', 'Schwarz, Weiß oder Grau']],
    ['🛋️', 'Nach einem langen Tag hilft', ['Reden', 'Ruhe', 'Essen', 'Bewegung']],
    ['🎢', 'Im Freizeitpark zuerst', ['In die Achterbahn', 'Ins Riesenrad', 'Ins Geisterhaus', 'An den Essensstand']],
    ['🎤', 'Beim Karaoke', ['Sofort auf die Bühne', 'Nur im Duett', 'Erst nach langem Bitten', 'Lieber klatschen']],
    ['🧳', 'Beim Kofferpacken', ['Schon Tage vorher fertig', 'Am Abend davor', 'In letzter Minute', 'Mit Liste für alles']],
    ['🍰', 'Nachtisch ist am besten', ['Schokoladig', 'Fruchtig', 'Cremig', 'Eine zweite Portion vom Hauptgang']],
    ['📖', 'Ein gutes Buch ist', ['Ein Krimi', 'Eine Liebesgeschichte', 'Fantasy oder Science-Fiction', 'Ein Sachbuch']],
    ['🏃', 'Bewegung am liebsten', ['Spazieren oder Wandern', 'Schwimmen', 'Tanzen', 'Vom Sofa zum Kühlschrank']],
    ['🎉', 'Der perfekte Geburtstag', ['Große Feier', 'Kleiner Kreis', 'Zu zweit weg', 'Am liebsten gar kein Wirbel']],
    ['🌍', 'Die nächste große Reise geht', ['Nach Asien', 'Nach Amerika', 'In den hohen Norden', 'Ans Mittelmeer']],
    ['👃', 'Der beste Duft', ['Frischer Kaffee', 'Sommerregen', 'Frisch gebackenes Brot', 'Sonnencreme']],
    ['🎮', 'Beim Spieleabend am liebsten', ['Ein Brettspiel', 'Ein Kartenspiel', 'Ein Quiz', 'Etwas mit Bewegung']],
    ['😱', 'Davor gruselt es am meisten', ['Spinnen', 'Große Höhe', 'Dunkler Keller', 'Vor vielen Leuten reden']],
    ['🥤', 'Das Getränk des Sommers', ['Eiskaffee', 'Selbst gemachte Limonade', 'Eiskaltes Wasser', 'Ein bunter Cocktail, gern ohne Alkohol']],
    ['🌃', 'Der perfekte Samstagabend', ['Ausgehen', 'Filmabend', 'Mit Freunden kochen', 'Früh ins Bett']],
    ['🧑‍🍳', 'In der Küche am ehesten', ['Nach Rezept', 'Frei nach Gefühl', 'Als Helfer beim Schnippeln', 'Als Vorkoster']],
    ['🎒', 'Das Lieblingsfach in der Schule', ['Sport', 'Kunst oder Musik', 'Sprachen', 'Mathe oder Naturkunde']],
    ['🏝️', 'Auf die einsame Insel kommt mit', ['Ein Buch', 'Ein Messer', 'Musik', 'Ein riesiger Vorrat Schokolade']],
    ['🕺', 'Auf der Tanzfläche', ['Immer vorneweg', 'Erst wenn das richtige Lied kommt', 'Nur bei langsamen Liedern', 'Lieber am Rand wippen']],
    ['🌻', 'Diese Blume passt am besten', ['Rose', 'Sonnenblume', 'Wildblumenstrauß', 'Kaktus']],
    ['🚗', 'Auf langer Autofahrt am liebsten', ['Selbst fahren', 'Musik aussuchen', 'Schlafen', 'Snacks verteilen']],
    ['🧦', 'Zu Hause am liebsten', ['Barfuß', 'Dicke Socken', 'Hausschuhe', 'Was gerade herumliegt']],
    ['🍫', 'Wenn der kleine Hunger kommt', ['Schokolade', 'Chips oder Nüsse', 'Obst', 'Ein Käsebrot']],
    ['🎄', 'Das Schönste an Weihnachten', ['Plätzchen und Essen', 'Lichter und Baum', 'Geschenke aussuchen', 'Die freien Tage danach']],
    ['🌠', 'Wunsch an die Sternschnuppe', ['Ein großes Abenteuer', 'Mehr Zeit füreinander', 'Ein eigenes Zuhause im Grünen', 'Das bleibt geheim']],
    ['💃', 'Ein Kurs zu zweit wäre', ['Tanzen', 'Kochen', 'Töpfern', 'Klettern']],
    ['🛌', 'Einschlafen klappt am besten', ['Eng umschlungen', 'Mit offenem Fenster', 'Mit Hörbuch oder Film', 'Überall und sofort']],
    ['📸', 'Auf Fotos', ['Immer mit Grimasse', 'Strahlend in die Kamera', 'Lieber hinter der Kamera', 'Meist mit geschlossenen Augen']],
    ['🥞', 'Sonntags gibt es', ['Pfannkuchen', 'Brunch bis in den Nachmittag', 'Frische Brötchen', 'Erst mal gar nichts, ausschlafen']],
    ['🧊', 'Im Schwimmbad', ['Kopfüber hinein', 'Zentimeter für Zentimeter', 'Nur bis zum Bauch', 'Lieber in die Sauna']],
    ['🧙', 'In der Märchenwelt am liebsten', ['Zauberer oder Hexe', 'Ritter oder Ritterin', 'Sprechendes Tier', 'Drache']],
    ['🎸', 'Dieses Instrument wäre es', ['Klavier', 'Gitarre', 'Schlagzeug', 'Geige']],
    ['☕', 'Das Heißgetränk', ['Kaffee schwarz', 'Kaffee mit viel Milch', 'Tee', 'Heiße Schokolade']],
    ['🗓️', 'Ein freier Tag wird', ['Genau geplant', 'Spontan gefüllt', 'Verschlafen', 'Für Liegengebliebenes genutzt']],
    ['🏆', 'Darin steckt heimlicher Ehrgeiz', ['Brettspiele', 'Sport', 'Quizfragen', 'Den besten Parkplatz finden']],
    ['🤧', 'Krank im Bett hilft am meisten', ['Suppe ans Bett', 'Serien ohne Ende', 'In Ruhe gelassen werden', 'Viel Mitleid']],
    ['🐉', 'Als Haustier aus der Fantasie', ['Ein kleiner Drache', 'Ein Einhorn', 'Ein sprechender Rabe', 'Ein Phönix']],
    ['🎡', 'Das schönste Date', ['Picknick im Grünen', 'Kerzenessen', 'Ein kleines Abenteuer', 'Sofa und Pizza']],
    ['🔋', 'Neue Kraft kommt am besten', ['In der Natur', 'Unter Menschen', 'Allein mit Musik', 'Im Schlaf']],
    ['🌮', 'Auf dem Straßenfest zuerst', ['Crêpes oder Waffeln', 'Pommes oder Bratwurst', 'Etwas Exotisches', 'Gebrannte Mandeln']],
    ['🧵', 'Dieses Talent wäre toll', ['Singen wie ein Star', 'Jede Sprache sprechen', 'Malen können', 'Alles reparieren können']],
    ['💬', 'Schöne Neuigkeiten erfährt zuerst', ['Der Schatz', 'Die beste Freundin oder der beste Freund', 'Die Familie', 'Erst mal niemand']],
    ['🎈', 'Im Herzen immer noch', ['Fünf Jahre alt', 'Zwölf Jahre alt', 'Achtzehn Jahre alt', 'Schon immer siebzig']],
    ['🚲', 'Am liebsten unterwegs', ['Zu Fuß', 'Mit dem Rad', 'Mit dem Zug', 'Mit dem Auto']],
    ['🍕', 'Auf die Pizza gehört', ['Extra viel Käse', 'Viel Gemüse', 'Etwas Scharfes', 'Ja, auch Ananas']],
    ['🥶', 'Die Wohnung ist am besten', ['Kuschelig warm', 'Angenehm kühl', 'Fenster immer offen', 'Egal, Hauptsache Decke']],
    ['🌊', 'Am Strand', ['Im Wasser', 'Mit Buch im Schatten', 'Muscheln sammeln', 'Am Eisstand']],
    ['🧹', 'Diese Hausarbeit ist noch am angenehmsten', ['Kochen', 'Wäsche', 'Einkaufen', 'Staubsaugen']],
    ['📺', 'Bei einer neuen Serie', ['Alle Folgen am Stück', 'Jeden Abend eine', 'Nur zu zweit', 'Nach der ersten Folge eingeschlafen']],
    ['🦋', 'Als Schmetterling am liebsten', ['Bunt und auffällig', 'Gut getarnt', 'Auf weiter Reise in den Süden', 'Den ganzen Tag auf einer Blüte']],
    ['🎟️', 'Karten geschenkt für', ['Ein Konzert', 'Ein Theaterstück oder Musical', 'Ein großes Sportereignis', 'Einen Comedy-Abend']],
    ['🧠', 'Entscheidungen fallen', ['Aus dem Bauch', 'Mit Für-und-Wider-Liste', 'Nach einer Nacht drüber schlafen', 'Per Münzwurf']],
    ['🥕', 'Das kommt nicht auf den Teller', ['Pilze', 'Rosenkohl', 'Oliven', 'Alles wird probiert']],
    ['🏰', 'Für eine Nacht am liebsten', ['Im Baumhaus', 'Im Schloss', 'Im Iglu', 'Auf einem Hausboot']],
    ['😂', 'Am meisten gelacht wird über', ['Wortwitze', 'Tiervideos', 'Missgeschicke aus dem eigenen Alltag', 'Trockenen Humor']],
    ['🎓', 'Als Kind der Traumberuf', ['Etwas mit Tieren', 'Auf der Bühne', 'Helfen und Retten', 'Etwas mit Technik oder Weltraum']],
    ['🌶️', 'Beim Essen darf es sein', ['Feurig scharf', 'Mild', 'Kräftig gewürzt', 'Wie bei Oma']],
    ['📍', 'Im Restaurant', ['Sofort entschieden', 'Dreimal die Karte durchgelesen', 'Immer das Gleiche', 'Nimmt, was am Nebentisch gut aussieht']],
    ['💤', 'Geträumt wird am liebsten', ['Vom Fliegen', 'Von fernen Orten', 'Von uns', 'Daran erinnert sich morgens niemand']],
    ['🌳', 'Im Garten am liebsten', ['Eine Hängematte', 'Ein Gemüsebeet', 'Ein Grillplatz', 'Eine wilde Blumenwiese']],
    ['🔥', 'Am Lagerfeuer', ['Gitarre und Singen', 'Gruselgeschichten', 'Stockbrot', 'Still in die Sterne schauen']],
    ['🛍️', 'Beim Bummeln zuerst', ['In den Buchladen', 'In den Kleiderladen', 'In den Technikladen', 'Ins Café']],
    ['💞', 'Am schönsten zu zweit ist', ['Zusammen lachen', 'Zusammen schweigen', 'Zusammen etwas erleben', 'Zusammen Pläne schmieden']]
  ];
  window.LZKE = { WER, KENN };
  const css = document.createElement('style');
  css.textContent =
    '.ke-tag{font-size:15px;color:var(--text-muted);margin:0 0 4px}' +
    '.ke-opts{display:grid;gap:10px;max-width:420px;margin:0 auto}.ke-opts .pill-btn{width:100%;min-height:52px;white-space:normal;line-height:1.3}' +
    '.ke-two{grid-template-columns:1fr 1fr}' +
    '.ke-sum{text-align:center;font-family:var(--serif);font-size:30px;margin:10px 0 2px}.ke-sub{text-align:center;color:var(--text-soft);font-size:16px;margin:0 auto 14px;max-width:420px}' +
    '.ke-list{list-style:none;margin:0 auto 16px;padding:0;max-width:440px;text-align:left}.ke-list li{display:flex;gap:10px;padding:10px 4px;border-bottom:1px solid rgba(255,255,255,.12);font-size:16px;line-height:1.35}' +
    '.ke-list li>span:first-child{flex:0 0 26px;font-size:20px}.ke-list small{display:block;font-size:14px;color:var(--text-muted);margin-top:2px}.ke-list .y{color:#8ee05f}.ke-list .n{color:#ffb3c6}' +
    '.ke-h{max-width:440px;margin:14px auto 2px;font-weight:700;font-size:15px;color:var(--text-soft);text-align:left}';
  document.head.appendChild(css);
})();
