# Schmetterlingsfutter – Beziehungspflege für Paare

Kostenlose Web-App (PWA) von MoJamba: Futter für die Schmetterlinge im Bauch – jeden Tag.
Live: https://app.schmetterlingsfutter.de/ (alte Adresse https://mojambaauto.github.io/schmetterlingsfutter/ bleibt für die Play-App und zieht Browser-Nutzer per `js/umzug.js` + `umzug.html` um) · Datenschutz & Impressum: `privacy.html`

Dieses Repository ist die veröffentlichte Fassung (GitHub Pages, Branch `main`, Ordner `/`).
Konzept, Store-Texte, Veröffentlichungsplan und Store-Grafiken liegen im privaten Vault-Repo
`MoJambaAuto/mojamba-vault` unter `Apps/schmetterlingsfutter/`.

## Zwei Repos – jede Änderung geht in beide

Diese App liegt in zwei Repos mit gleichem Inhalt: `MoJambaAuto/schmetterlingsfutter-app` (app.schmetterlingsfutter.de)
und `MoJambaAuto/schmetterlingsfutter` (alte Adresse, Play-App). Wer hier etwas ändert, lädt es in **beide** hoch –
auch Dateien, die nur in einem der beiden wirken (zum Beispiel `.github/workflows/`). Vor jedem Hochladen prüfen,
dass beide Repos denselben Inhalt haben. Ein Unterschied wird erst aufgeklärt und dann behoben, nie übergangen
und nie durch Zurücksetzen einer Datei „repariert“.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `index.html`, `css/`, `js/data.js`, `js/app.js`, `js/features.js` | App-Oberfläche, Inhalte, Grundfunktionen, Zusatzmodule |
| `js/partner.js` | Partner-Verbindung (verschlüsselt), Gleichklang-Spiele, „Passend dazu“-Produkttipps |
| `js/data2.js`, `js/naehe.js` | Version 3.1: Klartext (Wetterbericht, Unausgesprochen, Sag’s sanft, Zwiegespräch, Weiße Fahne, Gesprächskarten), Jingle-Box, Kritzel-Gruß, Nah dran (QR, Liebes-Link, NFC-Sticker) |
| `js/vendor/qrcode.js` | QR-Code-Erzeugung (Kazuhiko Arase, MIT-Lizenz) |
| `sw.js`, `manifest.webmanifest`, `icons/`, `fonts/` | Offline-Betrieb, Installierbarkeit |
| `relay/` | Vermittlungsdienst für die Partner-Verbindung (Cloudflare Worker + D1), siehe `relay/README.md` |

## Einstellungen für den Betreiber (`js/data.js`)

- `relayUrl`: Adresse des veröffentlichten Relay-Workers. Leer = Partner-Verbindung aus (Spiele laufen dann im Modus „Handy weitergeben“).
- `affiliateTag`: Amazon-PartnerNet-Tracking-ID von MoJamba. Leer = Suchlinks ohne Kennung.

## Lokal testen

```bash
python -m http.server 8000           # App unter http://localhost:8000
cd relay && npx wrangler d1 migrations apply schmetterlingsfutter --local && npx wrangler dev --port 8787
```
Zwei „Handys“ simulieren: `http://localhost:8000` und `http://127.0.0.1:8000` haben getrennte Speicher.

## Sperre vor der Veröffentlichung (seit 24.12.2026)

Vor jedem Update laufen alle Tests auf GitHub (`.github/workflows/neue-adresse.yml`), in beiden Repos. Ist einer rot, geht nichts live
und die alte Fassung bleibt online. Dauer etwa so lang wie der langsamste Test (rund 6 Minuten).

- **Voraussetzung in beiden Repos:** Settings → Pages → Source = „GitHub Actions“. Bei „Deploy from a branch“ geht alles ungeprüft live.
- **Neue Testdatei:** in `.github/tests/alle.mjs` in eine Gruppe eintragen (neue Gruppe auch im Workflow), sonst bleibt die Sperre zu.
- **Lokal:** einmal `npm ci --prefix .github/tests`, dann `node .github/tests/alle.mjs` (alle) oder `… alle.mjs app-zu-zweit` (eine Gruppe).
- **Nicht gesperrt** ist der Dienst (`relay/`): Den veröffentlicht Cloudflare bei jeder Änderung selbst, auch wenn die Tests hier rot sind.
- `assistenten` (Zugang für ChatGPT und Claude) hängt an Dateien im Netz und hält deshalb nichts auf. Rot heißt trotzdem: nachsehen.
- Ein Test ist nur manchmal rot? Ursache suchen und beheben, nicht auslassen und nicht so oft neu starten, bis er grün ist.

## Jingle-Box

`js/data2.js` → `jingleCats` (16 Anlässe) und `jingles`. Ein Jingle ist entweder eine Notenfolge, die die App selbst erzeugt
(`notes`, `bpm`, `timbre`), oder später eine fertige Aufnahme (`file: 'audio/jingles/<kategorie>/<id>.mp3'`). Verschickt wird nur die
Kennung; die Partner-App spielt den Jingle aus dem eigenen Bestand. Melodien: Eigenkompositionen oder gemeinfreie Werke (Feld `pd`).

## Würfelwiese als eigene Seite (`/wuerfelwiese/`)
Browser-Fassung des Würfelspiels, zugleich Werbung für die App. Spiel, Regeln und Würfel kommen unverändert aus `js/spiele2.js`;
eigen sind nur `wuerfelwiese/`, `js/wuerfelwiese*.js` und `css/wuerfelwiese.css`. Zwei Handys laufen über `js/echtzeit.js` und den Relay (Einladung per Link).
Wer `js/spiele2.js` oder `js/echtzeit.js` ändert, lässt danach `node test/wuerfelwiese-e2e.mjs` und `node test/wuerfelwiese-zwei-e2e.mjs` laufen. Geräte mit installierter App sehen Änderungen
an der Seite erst nach der nächsten Versionserhöhung (Service Worker).
