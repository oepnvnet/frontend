# oepnv.net frontend

Die Oberfläche von [oepnv.net](https://oepnv.net): Svelte 5 auf den Bausteinen aus [oepnvnet/style](https://github.com/oepnvnet/style). Die Daten liefert [oepnvnet/server](https://github.com/oepnvnet/server).

```bash
npm install
npm run dev     # Seite unter localhost:5173, Daten von oepnv.net
npm test
npm run build   # statische Dateien in dist/, die der Server ausliefert
```

Gegen einen eigenen Server entwickeln:

```bash
OEPNV_SERVER=http://localhost:8080 npm run dev
```

Die Karte ohne Server mit Fahrzeugen (vor Version 0.11.0): `OEPNV_KARTE=beispiel` erfindet Fahrzeuge zwischen echten Orten (`OEPNV_KARTE_ANZAHL`, Vorgabe 8000), `OEPNV_KARTE=aufnahme` spielt eine Auskunft mit Aufnahme ab einem Zeitpunkt ab, als liefe sie jetzt (`OEPNV_KARTE_SERVER`, `OEPNV_KARTE_ZEIT`). Beides gibt es nur beim Entwickeln. Den Grund der Karte (Länder und Orte, GeoBasis-DE / BKG) baut `node werkzeug/kartengrund.js`.

## Was wo liegt

| Ordner | Inhalt |
|---|---|
| `src/seiten` | je Seite ein Baustein: Überblick, Ort, Karte, Reise, Zahlen, Erkunden, Abfrage, Lage |
| `src/lib` | was die Seiten teilen: Daten holen, Adresse, Auswahl, Tage und Zahlen, Kopfleiste |
| `public` | Dateien, die unverändert ausgeliefert werden |

## Adressen

Die Seite ist der Pfad, die Wahl steht als lesbare Parameter dahinter. Vorgaben fehlen in der Adresse; ohne `tag` gilt „Heute“. Lesen und Schreiben übernimmt `src/lib/weg.svelte.js`.

| Adresse | Seite |
|---|---|
| `/?tag=2026-12-16` | Überblick über einen Tag in Deutschland |
| `/ort/Kassel?tag=&stunde=&halt=` | eine Stadt oder ein Bahnhof |
| `/verbindung?von=Kassel+Hbf&nach=Göttingen&tage=&ab=&bis=` | Reise: wann fahre ich am besten los |
| `/karte?mitte=53.5511,9.9937&zoom=12.5&verkehr=bus&fahrzeug=…` | jeder Bus und jede Bahn, die gerade fährt |
| `/zahlen?tag=` | Zahlen zur Aufzeichnung |
| `/erkunden?von=&bis=&kennzahl=&toleranz=&gattung=ICE&nicht_bundesland=Bayern` | eine Kennzahl für einen frei gewählten Ausschnitt |
| `/abfrage?…&je=linie,stunde` | wie Erkunden, aufgeteilt nach bis zu drei Dimensionen |
| `/lage?tag=&zeit=08:30&wissen=stand` | das Netz zu einem Zeitpunkt |

Der Server liefert für jede dieser Adressen `index.html` aus und setzt dabei die Platzhalter `%%TITEL%%`, `%%BESCHREIBUNG%%`, `%%NAME%%`, `%%ADRESSE%%`, `%%QUELLCODE%%` und `%%STRUKTUR%%`. Verweise der früheren Oberfläche (`#{…}` im Anker, `?sicht=`) übersetzt die Seite einmal in die neue Adresse.

## Lizenz

[AGPL-3.0](LICENSE)
