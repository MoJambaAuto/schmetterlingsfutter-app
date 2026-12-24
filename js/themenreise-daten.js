/* Schmetterlingsfutter – Inhalte der Themenreisen (3.81.0, Mo 24.12.2026: „Erst gratis testen“)
   Auszug aus der eigenen Wissenssammlung zu Liebe und Partnerschaft (sie liegt nicht in diesem Repo).
   Je Tag: t Titel · i Impuls · q Quelle [Angabe, Link] · g Grenze der Studie · f Frage an beide · u Übung [Titel, Text].
   Regeln für diese Texte:
   - Befunde in eigenen Worten und als Zusammenhang formuliert, nie als Versprechen. Keine Zahl, die nicht in der Quelle steht.
   - Jede Aussage am 24.12.2026 an der verlinkten Quelle nachgelesen (Zusammenfassung; Tag 2 und Tag 7 im ganzen Text).
     Steht ein Land oder eine Zahl nicht dort, steht es auch hier nicht (Tag 1: die Zusammenfassung nennt kein Land).
   - Die Übungen sind eigene Vorschläge und nicht geprüft. Das steht auch in der App unter „Quelle“.
   - Alle Übungen gehen auf Entfernung. */
(function () {
  'use strict';
  const D = window.LUZIFER_DATA; if (!D) return;
  D.themenreisen = [{
    id: 'fern', icon: '🌉', titel: 'Nah trotz Ferne', kurz: '7 Tage für eure Fernbeziehung',
    intro: 'Jeden Tag ein Impuls aus der Forschung, eine Frage an euch beide und eine kleine Übung.',
    tage: [
      {
        t: 'Das läuft gut bei uns',
        i: 'Eine Fernbeziehung muss nicht die schlechtere Beziehung sein. In einer Befragung von 870 Menschen beschrieben diejenigen in einer Fernbeziehung ihre Beziehung nicht schlechter als die anderen. In einigen Punkten sogar besser.',
        q: ['Kelmer, Rhoades, Stanley, Markman (2013): Relationship quality, commitment, and stability in long-distance relationships. Family Process.', 'https://pubmed.ncbi.nlm.nih.gov/23763685/'],
        g: 'Die Studie vergleicht zwei Gruppen. Ob die Entfernung der Grund für den Unterschied ist, zeigt sie nicht.',
        f: 'Was klappt bei uns gerade gut, obwohl wir so weit auseinander sind?',
        u: ['Drei gute Dinge', 'Nennt euch beim nächsten Anruf je drei Dinge, die bei euch trotz der Entfernung gut laufen. Und eins, das nur wegen der Entfernung so schön ist.']
      },
      {
        t: 'Nachrichten, die ankommen',
        i: 'Auf Distanz zählen kurze Nachrichten besonders. In einer Befragung von 647 jungen Erwachsenen waren Menschen in Fernbeziehungen im Schnitt zufriedener, wenn sie sich oft schrieben und spürten, dass ihr Partner oder ihre Partnerin auf die Nachrichten eingeht. Bei Paaren in der Nähe zeigte sich das nicht.',
        q: ['Holtzman, Kushlev, Wozny, Godard (2021): Long-distance texting. Journal of Social and Personal Relationships.', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8669216/'],
        g: 'Ein Zusammenhang aus einer einzelnen Befragung, vor allem unter Studentinnen. Ob das Schreiben zufriedener macht, zeigt sie nicht.',
        f: 'Welche Nachricht von mir hat dich zuletzt richtig gefreut?',
        u: ['Eine Nachricht mit Echo', 'Schick heute eine Nachricht, die auf etwas antwortet, das dein Schatz gestern erzählt hat. Also nicht „Wie war dein Tag?“, sondern „Wie lief das Gespräch mit deiner Chefin?“.']
      },
      {
        t: 'Das Kleine erzählen',
        i: 'Wer sich selten sieht, erzählt oft mehr von sich. In einer Tagebuchstudie teilten Paare in Fernbeziehungen mehr Persönliches miteinander als Paare in der Nähe. Das hing mit mehr gefühlter Nähe zusammen.',
        q: ['Jiang, Hancock (2013): Absence makes the communication grow fonder. Journal of Communication.', 'https://sml.stanford.edu/publications/2013/absence-makes-communication-grow-fonder-geographic-separation-interpersonal-media'],
        g: 'Ein Zusammenhang, kein Beweis für eine Ursache. Die Paare sahen ihre Beziehung auch in einem schöneren Licht, das spielte mit hinein.',
        f: 'Was hast du mir diese Woche nicht erzählt, weil es dir zu klein vorkam?',
        u: ['Etwas, das du noch nicht weißt', 'Erzählt euch je eine Sache aus dieser Woche, die ihr sonst weggelassen hättet: eine Sorge, eine kleine Freude oder etwas, worauf ihr neidisch wart. Wer zuhört, fragt einmal nach.']
      },
      {
        t: 'Ein Moment in Zeitlupe',
        i: 'Eine schöne Erinnerung an euch kann die Stimmung heben. In einem Versuch mit 533 Menschen in Fernbeziehungen malte sich ein Teil einen nahen Moment zu zweit genau aus. Diese Gruppe hatte danach mehr gute Gefühle als die anderen. Am stärksten zeigte sich das bei Menschen, die mit ihrer Beziehung eher zufrieden waren.',
        q: ['Borelli, Rasmussen, Burkhart, Sbarra (2015): Relational savoring in long-distance romantic relationships. Journal of Social and Personal Relationships.', 'https://experts.arizona.edu/en/publications/relational-savoring-in-long-distance-romantic-relationships/'],
        g: 'Gemessen wurde nur die Wirkung direkt danach. Wie lange sie anhält, zeigt der Versuch nicht.',
        f: 'Bei welcher Erinnerung an uns wird dir sofort warm ums Herz?',
        u: ['Der Moment in Zeitlupe', 'Denk an einen Augenblick, in dem du dich deinem Schatz ganz nah gefühlt hast. Geh ihn langsam durch: Was hast du gesehen, gehört, gerochen, gespürt? Schick danach einen Satz daraus.']
      },
      {
        t: 'Unsere Serie',
        i: 'Eine gemeinsame Serie oder ein Buch kann verbinden. Das zeigte sich in zwei Studien bei Menschen, die als Paar kaum gemeinsame Freunde hatten: Wer Serien, Filme oder Bücher miteinander teilte, beschrieb die Beziehung besser.',
        q: ['Gomillion, Gabriel, Kawakami, Young (2017): Let’s stay home and watch TV. Journal of Social and Personal Relationships.', 'https://abdn.elsevierpure.com/en/publications/lets-stay-home-and-watch-tv-the-benefits-of-shared-media-use-for-/'],
        g: 'Nicht eigens an Fernbeziehungen geprüft. Dass es auf Distanz genauso ist, nehmen wir an.',
        f: 'Welche Serie oder welches Buch würdest du gern nur mit mir teilen?',
        u: ['Unsere Serie', 'Sucht eine Serie oder ein Buch aus, das ihr nur gemeinsam weiterschaut oder lest. Startet gleichzeitig und erzählt euch danach eure Lieblingsszene.']
      },
      {
        t: 'Das aufgeschobene Thema',
        i: 'Auf Distanz bleibt Schwieriges leicht ungesagt. In einem Vergleich sprachen Paare in Fernbeziehungen vertrauter miteinander als Paare in der Nähe. Heiklen Themen und Streit wichen sie aber eher aus.',
        q: ['Stafford (2010): Geographic distance and communication during courtship. Communication Research.', 'https://journals.sagepub.com/doi/full/10.1177/0093650209356390'],
        g: 'Ein Vergleich, kein Beweis für eine Ursache. Dass das Ausweichen später schadet, vermutet die Forscherin nur.',
        f: 'Welches Thema schiebst du lieber bis zum nächsten Besuch auf?',
        u: ['Ein Thema, ein Termin', 'Schreibt je ein Thema auf, das ihr am Telefon bisher umschifft habt. Es darf ein kleines sein. Sucht eins aus und legt fest, wann ihr darüber sprecht: heute, beim nächsten Anruf oder beim nächsten Besuch.']
      },
      {
        t: 'Ein Ziel, ein Datum',
        i: 'Gemeinsame Pläne gehen mit stabileren Ehen einher. In einer Langzeitbefragung in den USA wurden Verheiratete in den folgenden zehn Jahren seltener geschieden, wenn sie Pläne und Entscheidungen miteinander absprachen.',
        q: ['Gere, Almeida, Martire (2016): The effects of lack of joint goal planning on divorce over 10 years. PLOS ONE.', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5036814/'],
        g: 'Nicht eigens an Fernbeziehungen geprüft. Ein Zusammenhang, kein Beweis für eine Ursache.',
        f: 'Was sollen wir in einem Jahr zusammen geschafft haben?',
        u: ['Ein Ziel, ein Datum', 'Einigt euch auf ein gemeinsames Ziel für die nächsten zwölf Monate. Schreibt den ersten Schritt mit Datum auf.']
      }
    ]
  }];
  /* Wunschliste für die nächste Themenreise: [Kennung für den anonymen Zähler, Zeichen, Titel] */
  D.themenWunsch = [['streit', '🕊️', 'Streiten ohne Verletzen'], ['reden', '💬', 'Besser miteinander reden'], ['frisch', '✨', 'Beziehung auffrischen'], ['hochzeit', '💍', 'Vor der Hochzeit']];
})();
