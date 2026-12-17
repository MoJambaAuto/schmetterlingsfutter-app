# Schmetterlingsfutter-Relay (Partner-Verbindung)

Kleiner Dienst auf Cloudflare Workers + D1 (kostenloser Tarif reicht: 100 000 Anfragen/Tag).
Er verbindet die Apps zweier Partner. Er sieht **keine Inhalte**:

- Match-Spiele („Gleichklang“): Jede App schickt nur HMAC-Hashes ihrer Ja-Antworten. Den Schlüssel kennen nur die beiden Apps (er steckt im Paar-Code, den der Dienst nie erhält). Der Dienst gibt nur die Hashes zurück, die **beide** geschickt haben. Was nur einer angekreuzt hat, zeigt er nicht. (Wer überall Ja ankreuzt, erfährt dadurch allerdings jedes Ja des anderen – so steht es seit 3.75.0 auch in der App.)
- Nachrichten (Botschaften, Gutscheine, Einladungen): Ende-zu-Ende verschlüsselt (AES-GCM), der Dienst lagert sie nur zwischen, bis die Partner-App sie abgeholt hat (spätestens 30 Tage).
- Paare ohne zweites Gerät werden nach 48 Stunden gelöscht, unbenutzte Paare nach 180 Tagen. „Verbindung trennen“ in der App löscht sofort alles.

**Veröffentlicht am 10.11.2026:** https://schmetterlingsfutter-relay.mojamba-automation.workers.dev (Cloudflare-Konto mojamba.automation, D1-Datenbank `schmetterlingsfutter`, Jurisdiktion EU). Änderungen am Dienst: `npx wrangler deploy` im Ordner `relay/`.

## Einmalig veröffentlichen (erledigt; zum Nachvollziehen)

1. Kostenloses Konto auf https://dash.cloudflare.com anlegen (E-Mail reicht, keine Zahlungsdaten).
2. Im Ordner `relay/` einmal anmelden (öffnet den Browser, kein Passwort im Terminal):
   ```bash
   npx wrangler login
   ```
3. Datenbank anlegen (Standort Westeuropa) und die ausgegebene `database_id` in `wrangler.jsonc` eintragen:
   ```bash
   npx wrangler d1 create schmetterlingsfutter --jurisdiction eu
   ```
4. Tabellen anlegen und veröffentlichen:
   ```bash
   npx wrangler d1 migrations apply schmetterlingsfutter --remote
   npx wrangler deploy
   ```
5. Die ausgegebene Adresse (z. B. `https://schmetterlingsfutter-relay.<konto>.workers.dev`) in `js/data.js` bei `relayUrl` eintragen, App neu veröffentlichen.

## Sicherheit (ab 3.48.0)

- **Beitritt nur mit Nachweis:** Neue Apps schicken beim Anlegen `jt` (aus dem geheimen Teil des Codes per HKDF abgeleitet, Zweck „join“). `/pair/join` verlangt denselben Wert; ohne → `426 update`, falsch → `404 unknown`. Alte Paare ohne `jt` gelten weiter.
- **Neue Kopplungen nur zwischen Apps, die „Ist das dein Schatz?“ fragen (17.12.2026, Fachprüfung B9 und Zweitprüfung Runde 2):** Apps ab 3.75.0 schicken bei `/pair/new` und `/pair/join` `ck: 1`. Beitritt ohne `ck: 1` → `426` mit Hinweis zum Aktualisieren. Eine Einladung aus einer App mit Bestätigung merkt sich der Dienst ohne Datenbank-Umbau als `jt = 'c' + Nachweis`. Noch nicht angenommene Einladungen ohne diese Markierung (angelegt von einer älteren App, die beim ersten Hallo sofort Daten schickt) nimmt der Dienst nicht mehr an: `426 inviter`, erst nach gültigem Nachweis (sonst `404`). Die einladende App bekommt beim Abholen `old: true` und holt ab 3.75.0 von selbst einen neuen Code. Bestehende Paare bleiben unberührt, auch erneutes Beitreten mit demselben Gerät.
- **Ohne Zugang überall dieselbe Antwort (17.12.2026, Zweitprüfung Runde 3):** Fehlt ein gültiger Zugang, antwortet jeder Paar-Endpunkt `401 {error: 'auth'}` – auch `/pair/leave`, egal ob es das Paar gibt. Fehlversuche je Absender (Prüfsumme aus Tag und IP) bremst eine Minutenbremse (60, dann `429 slow`); Anfragen mit gültigem Zugang zählen nicht mit, Trennen mit gültigem Zugang wird nie gebremst. Die App zählt nur `200` als gelöscht; `401` beim Trennen zeigt sie als „Der Dienst kennt diese Verbindung nicht mehr“. (Nachbesserung 2 hatte kurz `200 {ok, gone}` für fehlende Paare – das verriet ohne Zugang, welche Kennungen vergeben sind.)
- **Live-Reihenfolge für dieses Update:** erst Dienst, gleich danach App (beide Repos). Umgekehrt würden Apps mit Bestätigung kurz noch auf Einladungen alter Apps treffen, die sofort Daten schicken. In den Minuten dazwischen klappen nur neue Kopplungen nicht.
- **Bremsen je Absender** (gekürzte Prüfsumme aus Tag + IP, Tabelle `buehne_rate`): Paar anlegen 20/Tag (insgesamt 3.000), Beitritt 30/Tag, Umzug 10/Tag (insgesamt 500, höchstens 150 MB warten gleichzeitig), Zähler 20 Sendungen bzw. 1.500 Zeilen/Tag (insgesamt 30.000 Zeilen). Grund: Cloudflare D1 kostenlos = 500 MB je Datenbank und 100.000 geschriebene Zeilen/Tag; wird das überschritten, steht der ganze Dienst bis 0 Uhr UTC.
- **Mengenbremsen für verbundene Geräte (17.12.2026, Fachprüfung B2):** Nachrichten 3.000 je Absender und Tag, 15.000 insgesamt; Ablage je Paar höchstens 200 Nachrichten und 3 Mio. Zeichen (älteste fallen raus); Abgleich 400 je Absender und Tag, höchstens 40 Deck-Familien je Gerät; Mitteilungs-Abo 60 neue Adressen je Absender und Tag (gleiche Adresse wird nicht neu geschrieben); je Gerät eine Minutenbremse im Speicher (Senden 120, Abgleich 30, Abo 10, Lesen 300). Trennen wird nie gebremst. Abgelehnt = 429 (`limit`, `later`, `decks`, `slow`). Grenze bleibt: Die 100.000 Anfragen am Tag zählt Cloudflare fürs ganze Konto, auch abgelehnte. Test: `node relay/test/bremsen.test.mjs` (Startbefehl mit herabgesetzten Grenzen steht in der Datei).
- Aufräumen alter Tages-Decks repariert (17.12.2026): `LIKE` brauchte `ESCAPE '\'`, vorher blieben alte Tages-Decks liegen.
- `last_seen` wird höchstens stündlich geschrieben (spart Schreibkontingent).
- Fehlerantworten ohne interne Details (stehen nur im Cloudflare-Protokoll).
- CORS nur für die echten App-Adressen; lokal `wrangler dev --var DEV:1`.
- Test: `node relay/test/sicherheit.test.mjs`
- Die App-Seiten haben eine Content-Security-Policy (Meta-Tag). **Wer das Inline-Skript in `index.html` oder `umzug.html` ändert, muss den `sha256-…`-Wert im Meta-Tag neu berechnen**, sonst läuft es nicht.

**Automatisch veröffentlichen (seit 14.11.2026):** Cloudflare Workers Builds ist mit `MoJambaAuto/schmetterlingsfutter-app` (Branch `main`, Ordner `relay`, nur Änderungen unter `relay/*`) verbunden. Jeder Push dorthin führt `npx wrangler deploy` aus; Bau-Status im Cloudflare-Dashboard unter Worker → Deployments. **Datenbank-Migrationen laufen NICHT automatisch** – neue Dateien in `migrations/` vorher von Hand anwenden (siehe unten oder D1-Konsole, dann Zeile in `d1_migrations` eintragen).

**Veröffentlichen dieser Änderung (Reihenfolge wichtig):**
```bash
cd relay
npx wrangler d1 migrations apply schmetterlingsfutter --remote   # zuerst: Spalte pairs.jt (0007)
npx wrangler deploy
```

## MCP-Zugang für ChatGPT (seit 29.11.2026)

`POST /mcp` (Datei `src/mcp.js`): Model Context Protocol, Streamable HTTP ohne Sitzung. Nur lesen, keine Anmeldung,
keine Datenbank, keine Nutzerdaten. Drei Werkzeuge: `paarfrage_heute` (Tagesfeed der Futter-Engine), `spielidee`
(Spiele der App) und `fund_des_tages` (funde.json, Amazon-Partnerlink). Links tragen `utm_source=chatgpt`.
Adresse für ChatGPT: `https://schmetterlingsfutter-relay.mojamba-automation.workers.dev/mcp`.
Test: `node relay/test/mcp.test.mjs` (direkt) bzw. `node relay/test/mcp.test.mjs <Adresse>/mcp` (gegen den Dienst).

## Lokal testen

```bash
cd relay
npx wrangler d1 migrations apply schmetterlingsfutter --local
npx wrangler dev --port 8787 --var DEV:1
```
Die App nutzt automatisch `http://localhost:8787`, wenn sie selbst von `localhost`/`127.0.0.1` geladen wird. Für einen Test gegen den echten Dienst im Browser `localStorage.setItem('sf.relay','prod')` setzen.

## Schnittstelle (alles POST mit JSON)

| Pfad | Zweck |
|---|---|
| `/pair/new` `{dev, jt, ck}` | Paar anlegen → `{pair, token}`; `ck` nur zusammen mit `jt` und nur als `1` (sonst `400`) |
| `/pair/join` `{pair, dev, jt, ck}` | Zweites Gerät → `{token}`; ohne `ck: 1` (App fragt erst „Ist das dein Schatz?“, ab 3.75.0) → `426` mit Hinweis zum Aktualisieren; Einladung aus einer älteren App → `426 inviter` |
| `/status` | `{joined, inbox, decks}` |
| `/match/put` `{deck, hashes[]}` | eigene Hashes ablegen (ersetzt) |
| `/match/get` `{deck}` | `{mine, partner, matches[]}` – nur Schnittmenge |
| `/match/clear` `{deck}` | eigene Antworten löschen |
| `/msg/send` `{body}` | verschlüsselte Nachricht an den Partner |
| `/msg/pull` / `/msg/ack {ids[]}` | abholen (offene Einladung einer älteren App: `old: true`) / als gelesen löschen |
| `/pair/leave` | Paar samt Daten löschen (nur mit gültigem Zugang); sonst `401`, auch wenn es das Paar nicht mehr gibt |

Alle Aufrufe außer `/pair/*` brauchen `pair`, `dev`, `token`.

## Push einrichten (Mitteilungen aufs Handy, ab App 3.18.0)

Der Dienst stupst das Handy des Partners nur an (Web Push ohne Inhalt, VAPID). Gespeichert wird je Gerät die Push-Adresse des Browsers (Tabelle `push_subs`).
Solange kein Schlüssel hinterlegt ist, liefert `GET /push/key` einen leeren Schlüssel und die App zeigt nichts zu Mitteilungen.

1. Tabelle anlegen: `npx wrangler d1 migrations apply schmetterlingsfutter --remote`
2. Schlüsselpaar erzeugen: `node relay/scripts/vapid.mjs <Datei außerhalb des Repos>` schreibt den privaten Schlüssel in die Datei und zeigt nur den öffentlichen an.
3. Privaten Schlüssel als Geheimnis ablegen: `npx wrangler secret put VAPID_PRIVATE < <Datei>`; die Datei danach löschen.
4. Öffentlichen Schlüssel in `wrangler.jsonc` unter `vars` als `VAPID_PUBLIC` eintragen (optional `VAPID_SUBJECT`), dann `npx wrangler deploy`.

Zusätzliche Wege: `GET /push/key` → `{key}`, `/push/sub {endpoint}`, `/push/unsub`. `/msg/send` nimmt optional `quiet: true` (kein Anstupsen).
Erlaubt sind nur die Push-Dienste von Google, Mozilla, Microsoft und Apple. Test: `relay/test/push.test.mjs` (Startbefehle im Kopf der Datei).

## Anonym mithelfen (ab App 3.21.0)

Nur mit Zustimmung in der App: einmal am Tag Tagessummen der Vortage an `POST /stats` (`{ver, days:[{day, c:{schlüssel:anzahl}, q:{shop|frag:{begriff:anzahl}}}]}`), ohne Kennung und Uhrzeit. Tabellen `stats`, `stats_q`, `stats_rate` (Migration 0004), Löschung nach 400 Tagen im täglichen Aufräumen.

1. Tabelle anlegen: `npx wrangler d1 migrations apply schmetterlingsfutter --remote`
2. `npx wrangler deploy`
3. Auswerten: `node relay/scripts/auswertung.mjs --tage 28` (nur lesend; `--lokal` für den Testdienst). Pflege-Ablauf: Claude-Skill `schmetterlingsfutter-pflege`.

Solange der Dienst `/stats` nicht kennt, sammelt die App die Summen bis zu acht Tage im Gerät und versucht es täglich erneut.

## Bühne (Open Mic, seit 3.40.0) – ohne Paar-Anmeldung

- `POST /buehne/list` `{key?, sort: trend|neu|woche|beste, cat?, before?, offset?}` → `{poems, star (Gedicht der Vorwoche), voted, wingsLeft, week}`
- `GET /buehne/poem?id=` → ein Gedicht (für geteilte Links `?gedicht=<id>`)
- `POST /buehne/post` `{key, title, body, author, cat, yt?, gift, shop, rules: true}` → `live` oder `review` (auffällige Wörter); Links/Kontaktdaten werden abgelehnt; 3 je Gerät und Tag
- `POST /buehne/vote` `{key, id, kind: clap|wing}` – Applaus einmal je Gedicht, 3 Flügel je Tag, nicht für eigene
- `POST /buehne/report` `{key, id, reason, note?}` – ab 3 Meldungen ausgeblendet (`review`)
- `POST /buehne/mine` / `POST /buehne/delete` `{key, id}` – eigene Werke (inkl. `offer` = Nachricht von uns)

`key` = zufälliger Geräteschlüssel aus der App; gespeichert wird nur `keyHash` (SHA-256, gekürzt). Moderation: `node relay/scripts/buehne.mjs` (siehe Kopf der Datei). Test: `node relay/test/buehne.test.mjs`.

## Spielraum – Echtzeit für Spiele zu zweit (ab 3.66.0)

WebSocket `GET /raum?p=<Paar-ID>` (nur von den erlaubten App-Adressen), danach `hello {pair, dev, token}` – Prüfung gegen die Tabelle `pairs` wie überall. Je Paar ein Durable Object (`relay/src/spielraum.js`, SQLite-Speicher, Hibernation).
- `live {body}`: Zwischenbilder (Würfelfall) nur an den Partner reichen, nichts gespeichert. `msg {body, gid?}`: an den Partner und mit `gid` als letzter Stand des Spiels ablegen (höchstens 8, 30 Tage). `snap` beim Anmelden liefert die abgelegten Stände (Wiederherstellung). `ping` → `pong` automatisch.
- Alles verschlüsselt (gleiche Schlüssel wie die Nachrichten), der Dienst sieht nur Zufallsbytes. Bremsen: 120 Nachrichten/s und 40 Ablagen/min je Verbindung, 24 000 Zeichen je Block.
- „Verbindung trennen“ löscht den Raum mit. Der alte Weg (Postfach, Abfragen) bleibt unverändert und ist die Notlösung.
- Kosten: Cloudflare Workers Free reicht zum Start (Durable Objects mit SQLite erlaubt; WebSocket-Nachrichten zählen 20:1; developers.cloudflare.com/durable-objects/platform/pricing/). Live-Frames schreiben keine Zeilen.
- Veröffentlichen: gehört zu `wrangler deploy` (Migration `v1` legt die Klasse an) – kein D1-Schritt nötig.
- Tests: `node relay/test/raum.test.mjs`; App Ende-zu-Ende mit zwei Browser-Handys: `node test/spielraum-e2e.mjs` (beides gegen `wrangler dev --var DEV:1`).
