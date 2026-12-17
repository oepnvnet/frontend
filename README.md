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

## Was wo liegt

| Ordner | Inhalt |
|---|---|
| `src/seiten` | je Seite ein Baustein: Überblick, Ort, Reise, Zahlen |
| `src/lib` | was die Seiten teilen: Daten holen, Adresse, Tage und Zahlen, Kopfleiste |
| `public` | Dateien, die unverändert ausgeliefert werden |

## Adressen

| Adresse | Seite |
|---|---|
| `/` | Überblick über einen Tag in Deutschland |
| `/ort/<Name>` | ein Ort |
| `/verbindung` | Reise: wann fahre ich am besten los |
| `/zahlen` | Zahlen zur Aufzeichnung |

Was gewählt ist, steht hinter dem Fragezeichen, etwa `?tag=2026-12-16`. Der Server liefert für jede dieser Adressen `index.html` aus und setzt dabei die Platzhalter `%%TITEL%%`, `%%BESCHREIBUNG%%`, `%%NAME%%`, `%%ADRESSE%%`, `%%QUELLCODE%%` und `%%STRUKTUR%%`.

## Lizenz

[AGPL-3.0](LICENSE)
