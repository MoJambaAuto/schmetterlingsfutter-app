# Prototyp Spielraum (nicht veröffentlicht)
Echtzeit-Raum je Paar auf Cloudflare Durable Objects (WebSocket, SQLite). Getrennt von `relay/` (Live-Dienst), wird von dessen automatischer Veröffentlichung nicht erfasst.
Lokal testen: `cd relay-proto && npx wrangler dev --port 8788 --ip 127.0.0.1`, dann `node relay-proto/test/spielraum.test.mjs`.
Offen vor Einbindung: Zugangsprüfung gegen die Paar-Tabelle des Live-Dienstes, App-Anbindung, Messung übers echte Internet (braucht Cloudflare-Zugang).
