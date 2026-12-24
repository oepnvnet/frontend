# oepnv.net frontend

Die Oberfläche von [oepnv.net](https://oepnv.net): Svelte 5 auf den Bausteinen aus [oepnvnet/style](https://github.com/oepnvnet/style). Die Daten liefert [oepnvnet/server](https://github.com/oepnvnet/server).

```bash
npm install
npm run dev     # Seite unter localhost:5173, Daten von oepnv.net
npm run check   # Typen prüfen (svelte-check)
npm test
npm run build   # statische Dateien in dist/, die der Server ausliefert
```

Gegen einen eigenen Server entwickeln:

```bash
OEPNV_SERVER=http://localhost:8080 npm run dev
```

Die Karte ohne Server mit Fahrzeugen (vor Version 0.11.0): `OEPNV_KARTE=beispiel` erfindet Fahrzeuge zwischen echten Orten (`OEPNV_KARTE_ANZAHL`, Vorgabe 8000), `OEPNV_KARTE=aufnahme` spielt eine Auskunft mit Aufnahme ab einem Zeitpunkt ab, als liefe sie jetzt (`OEPNV_KARTE_SERVER`, `OEPNV_KARTE_ZEIT`). Beides gibt es nur beim Entwickeln.

Den Hintergrund der Karte (Land, Wasser, Straßen, Gleise, Namen) liest MapLibre aus einer PMTiles-Datei unter `/kartengrund/`, die der Server einmal im Monat aus OpenStreetMap neu holt (`deploy/karte` im Server). Beim Entwickeln kommt sie von `OEPNV_SERVER`, mit einem lokalen Server ohne diese Datei von `OEPNV_GRUND=https://oepnv.net`, oder aus einer eigenen Datei: `OEPNV_KARTENGRUND=auszug.pmtiles`, etwa ein kleiner Ausschnitt von `pmtiles extract https://build.protomaps.com/<Tag>.pmtiles auszug.pmtiles --bbox=9.7,53.4,10.3,53.7`. Die Farben stehen in `src/seiten/karte/grund/` (hell und dunkel), die Schrift der Namen liegt als Glyphen in `public/assets/kartenschrift-1`. Die Orte der Suche (GeoBasis-DE / BKG) baut `node werkzeug/orte.ts`. Ob Schilder über der Karte beim Ziehen und Zoomen an ihrem Ort bleiben, prüft `npm run pruefe:kartenanker -- http://localhost:5173`, ob eine gewählte Fahrt beim Heranzoomen ihren feineren Verlauf holt `npm run pruefe:kartenverlauf -- http://localhost:5173`, ob die Tafel das gewählte Fahrzeug nicht verdeckt und ihre Halte mittig auf der Linie sitzen `npm run pruefe:kartentafel -- http://localhost:5173` (alle mit `OEPNV_KARTE=beispiel`).

## Was wo liegt

| Ordner | Inhalt |
|---|---|
| `src/seiten` | je Seite ein Baustein: Überblick, Ort, Karte, Reise, Zahlen, Zusammenhänge, Erkunden, Abfrage, Lage |
| `src/lib` | was die Seiten teilen: Daten holen, Adresse, Auswahl, Tage und Zahlen, Kopfleiste |
| `src/lib/antworten.ts` | die Typen der Server-Antworten, je Adresse einer; ändert der Server eine Antwort, ändert sich diese Datei mit |
| `public` | Dateien, die unverändert ausgeliefert werden |

## Adressen

Die Seite ist der Pfad, die Wahl steht als lesbare Parameter dahinter. Vorgaben fehlen in der Adresse; ohne `tag` gilt „Heute“. Lesen und Schreiben übernimmt `src/lib/weg.svelte.ts`.

| Adresse | Seite |
|---|---|
| `/?tag=2026-12-16` | Überblick über einen Tag in Deutschland |
| `/ort/Kassel?tag=&stunde=&halt=` | eine Stadt oder ein Bahnhof |
| `/verbindung?von=Kassel+Hbf&nach=Göttingen&tage=&ab=&bis=` | Reise: wann fahre ich am besten los |
| `/karte?mitte=53.5511,9.9937&zoom=12.5&verkehr=bus&fahrzeug=…` | jeder Bus und jede Bahn, die gerade fährt |
| `/zahlen?tag=` | Zahlen zur Aufzeichnung |
| `/zusammenhaenge?spiel=&regen=` | was Regen, Heimspiele und Ferien mit Verspätungen zu tun haben |
| `/erkunden?von=&bis=&kennzahl=&toleranz=&gattung=ICE&nicht_bundesland=Bayern` | eine Kennzahl für einen frei gewählten Ausschnitt |
| `/abfrage?…&je=linie,stunde` | wie Erkunden, aufgeteilt nach bis zu drei Dimensionen |
| `/lage?tag=&zeit=08:30&wissen=stand` | das Netz zu einem Zeitpunkt |
| `/api` | Daten für eigene Programme; Fragen und Beispiele kommen aus `/api/v1/openapi.json` des Servers |

Der Server liefert für jede dieser Adressen `index.html` aus und setzt dabei die Platzhalter `%%TITEL%%`, `%%BESCHREIBUNG%%`, `%%NAME%%`, `%%ADRESSE%%`, `%%QUELLCODE%%` und `%%STRUKTUR%%`. Verweise der früheren Oberfläche (`#{…}` im Anker, `?sicht=`) übersetzt die Seite einmal in die neue Adresse.

## Lizenz

[AGPL-3.0](LICENSE)
