// Eine Antwort von GET /muster/zusammenhaenge aus den Tageszahlen vom 6. Oktober bis 23. Dezember 2026, für Tests. Die beiden
// Aussagen zum Heimspiel sind gemessen, bestehen die Prüfung des Servers mit diesen Tagen aber noch nicht.

import type { Zusammenhaenge } from "../../lib/antworten.ts";

export const ZUSAMMENHAENGE: Zusammenhaenge = {
  stand: "2026-12-24T23:34:59Z", von: "2026-10-06", bis: "2026-12-23", toleranz_min: 5,
  aussagen: [
    {
      frage: "regen", art: "bus", mit: 10.5, ohne: 8.5, unterschied: 2, von: 1.3, bis: 2.7, tage: 38, vergleichstage: 71, grundlage: "derselbe Kreis, dieselbe Tageszeit und dieselbe Art von Tag ohne Regen", haelften: [{ mit: 9, ohne: 7.4, unterschied: 1.7, von: 1, bis: 2.4, tage: 19, vergleichstage: 34 }, { mit: 11.2, ohne: 9, unterschied: 2.2, von: 1.1, bis: 3, tage: 19, vergleichstage: 35 }],
      quellen: [{ name: "Deutscher Wetterdienst", lizenz: "CC BY 4.0", bedingungen: "https://opendata.dwd.de/climate_environment/CDC/Terms_of_use.pdf" }],
      teile: {
        staerke: [
          { name: "bis 0,5 mm", wert: 1, mit: 8.6, ohne: 8, unterschied: 0.5, von: 0.3, bis: 0.8, tage: 67, vergleichstage: 78 },
          { name: "0,5 bis 1 mm", wert: 2, mit: 9.5, ohne: 8.4, unterschied: 1.1, von: 0.7, bis: 1.5, tage: 48, vergleichstage: 73 },
          { name: "1 bis 2 mm", wert: 3, mit: 10, ohne: 8.3, unterschied: 1.7, von: 1.2, bis: 2.3, tage: 39, vergleichstage: 71 },
          { name: "2 bis 4 mm", wert: 4, mit: 11.6, ohne: 8.8, unterschied: 2.8, von: 1.5, bis: 4, tage: 30, vergleichstage: 63 },
          { name: "ab 4 mm", wert: 5, mit: 11.5, ohne: 9.3, unterschied: 2.2, von: 0.9, bis: 3.8, tage: 23, vergleichstage: 54 },
        ],
      },
    },
    {
      frage: "regen", art: "stadtbahn", mit: 8.8, ohne: 7.3, unterschied: 1.5, von: 0.7, bis: 2.1, tage: 33, vergleichstage: 68, grundlage: "derselbe Kreis, dieselbe Tageszeit und dieselbe Art von Tag ohne Regen", haelften: [{ mit: 8.8, ohne: 7.2, unterschied: 1.6, von: 0.6, bis: 2.7, tage: 18, vergleichstage: 35 }, { mit: 8.7, ohne: 7.4, unterschied: 1.4, von: 0.2, bis: 2.2, tage: 15, vergleichstage: 31 }],
      quellen: [{ name: "Deutscher Wetterdienst", lizenz: "CC BY 4.0", bedingungen: "https://opendata.dwd.de/climate_environment/CDC/Terms_of_use.pdf" }],
      teile: {
        staerke: [
          { name: "bis 0,5 mm", wert: 1, mit: 7.5, ohne: 6.9, unterschied: 0.6, von: 0.2, bis: 1, tage: 62, vergleichstage: 78 },
          { name: "0,5 bis 1 mm", wert: 2, mit: 7.9, ohne: 7.1, unterschied: 0.8, von: 0.2, bis: 1.4, tage: 46, vergleichstage: 74 },
          { name: "1 bis 2 mm", wert: 3, mit: 7.8, ohne: 6.8, unterschied: 0.9, von: 0.3, bis: 1.5, tage: 33, vergleichstage: 67 },
          { name: "2 bis 4 mm", wert: 4, mit: 10.6, ohne: 7.8, unterschied: 2.8, von: 1.2, bis: 3.8, tage: 25, vergleichstage: 56 },
          { name: "ab 4 mm", wert: 5, mit: 12.9, ohne: 10.9, unterschied: 2, von: -0.4, bis: 6.2, tage: 13, vergleichstage: 45 },
        ],
      },
    },
    {
      frage: "regen", art: "zug", mit: 21.1, ohne: 17.1, unterschied: 4, von: 2.8, bis: 4.8, tage: 41, vergleichstage: 75, grundlage: "derselbe Kreis, dieselbe Tageszeit und dieselbe Art von Tag ohne Regen", haelften: [{ mit: 18.7, ohne: 15.3, unterschied: 3.5, von: 2.1, bis: 4.5, tage: 21, vergleichstage: 38 }, { mit: 22.6, ohne: 18.3, unterschied: 4.3, von: 2.8, bis: 5.6, tage: 20, vergleichstage: 35 }],
      quellen: [{ name: "Deutscher Wetterdienst", lizenz: "CC BY 4.0", bedingungen: "https://opendata.dwd.de/climate_environment/CDC/Terms_of_use.pdf" }],
      teile: {
        staerke: [
          { name: "bis 0,5 mm", wert: 1, mit: 19.6, ohne: 17.2, unterschied: 2.4, von: 1.8, bis: 2.8, tage: 67, vergleichstage: 79 },
          { name: "0,5 bis 1 mm", wert: 2, mit: 19.9, ohne: 16.8, unterschied: 3.2, von: 2.2, bis: 3.9, tage: 49, vergleichstage: 78 },
          { name: "1 bis 2 mm", wert: 3, mit: 20.3, ohne: 16.6, unterschied: 3.7, von: 2.7, bis: 4.6, tage: 43, vergleichstage: 75 },
          { name: "2 bis 4 mm", wert: 4, mit: 22.1, ohne: 17.8, unterschied: 4.3, von: 2.9, bis: 5.3, tage: 34, vergleichstage: 66 },
          { name: "ab 4 mm", wert: 5, mit: 25.4, ohne: 19.4, unterschied: 6, von: 3.3, bis: 8.1, tage: 22, vergleichstage: 56 },
        ],
      },
    },
    {
      frage: "spiel", art: "bus", mit: 12.5, ohne: 7.6, unterschied: 4.9, von: 3.2, bis: 6.7, tage: 32, vergleichstage: 42, grundlage: "dieselbe Haltestelle zur selben Stunde am selben Wochentag, innerhalb von vier Wochen und ohne Heimspiel in der Nähe", haelften: [],
      quellen: [{ name: "OpenLigaDB (ODbL)", lizenz: "ODbL 1.0", bedingungen: "https://www.openligadb.de/" }],
      teile: {
        entfernung: [
          { wert: 0, mit: 18.4, ohne: 7.8, unterschied: 10.5, von: 7.5, bis: 13.2, tage: 32, vergleichstage: 42 },
          { wert: 1, mit: 13.1, ohne: 7.6, unterschied: 5.5, von: 3.8, bis: 7.3, tage: 32, vergleichstage: 42 },
          { wert: 2, mit: 11, ohne: 7.5, unterschied: 3.5, von: 1.9, bis: 5.1, tage: 32, vergleichstage: 42 },
          { wert: 3, mit: 10, ohne: 7.2, unterschied: 2.7, von: 1.6, bis: 4, tage: 32, vergleichstage: 42 },
          { wert: 4, mit: 9.4, ohne: 7.8, unterschied: 1.6, von: 0.8, bis: 2.9, tage: 32, vergleichstage: 44 },
          { wert: 5, mit: 8.6, ohne: 7.4, unterschied: 1.2, von: 0.3, bis: 2.3, tage: 32, vergleichstage: 44 },
          { wert: 6, mit: 7.7, ohne: 6.8, unterschied: 0.9, von: -0.2, bis: 1.8, tage: 32, vergleichstage: 42 },
          { wert: 7, mit: 7.6, ohne: 7, unterschied: 0.6, von: -0.4, bis: 1.4, tage: 32, vergleichstage: 42 },
        ],
        stunde: [
          { wert: -4, mit: 8.9, ohne: 9, unterschied: -0.1, von: -1.4, bis: 1.4, tage: 32, vergleichstage: 41 },
          { wert: -3, mit: 11.2, ohne: 9.6, unterschied: 1.6, von: -0.3, bis: 3.3, tage: 32, vergleichstage: 41 },
          { wert: -2, mit: 16, ohne: 9, unterschied: 7, von: 4.7, bis: 9.8, tage: 32, vergleichstage: 41 },
          { wert: -1, mit: 17.7, ohne: 8, unterschied: 9.7, von: 7.2, bis: 13, tage: 32, vergleichstage: 41 },
          { wert: 0, mit: 10, ohne: 7.1, unterschied: 3, von: 0.7, bis: 5, tage: 32, vergleichstage: 41 },
          { wert: 1, mit: 7, ohne: 7, unterschied: 0, von: -2, bis: 1.4, tage: 32, vergleichstage: 42 },
          { wert: 2, mit: 11, ohne: 7.4, unterschied: 3.6, von: 1.5, bis: 5, tage: 32, vergleichstage: 42 },
          { wert: 3, mit: 14.3, ohne: 7.3, unterschied: 6.9, von: 4.6, bis: 8.6, tage: 33, vergleichstage: 42 },
          { wert: 4, mit: 9.7, ohne: 6.9, unterschied: 2.8, von: 0.4, bis: 4.5, tage: 33, vergleichstage: 42 },
          { wert: 5, mit: 6.9, ohne: 6.2, unterschied: 0.7, von: -1.2, bis: 2.5, tage: 33, vergleichstage: 42 },
        ],
      },
    },
    {
      frage: "spiel", art: "stadtbahn", mit: 13.7, ohne: 7.8, unterschied: 6.0, von: 4.2, bis: 8.2, tage: 32, vergleichstage: 41, grundlage: "dieselbe Haltestelle zur selben Stunde am selben Wochentag, innerhalb von vier Wochen und ohne Heimspiel in der Nähe", haelften: [],
      quellen: [{ name: "OpenLigaDB (ODbL)", lizenz: "ODbL 1.0", bedingungen: "https://www.openligadb.de/" }],
      teile: {
        entfernung: [
          { wert: 0, mit: 17.2, ohne: 6.8, unterschied: 10.4, von: 8.3, bis: 13.4, tage: 31, vergleichstage: 36 },
          { wert: 1, mit: 13.4, ohne: 7.2, unterschied: 6.2, von: 4.7, bis: 8.6, tage: 32, vergleichstage: 41 },
          { wert: 2, mit: 13.3, ohne: 8.4, unterschied: 4.9, von: 2.8, bis: 7.1, tage: 32, vergleichstage: 41 },
          { wert: 3, mit: 10.2, ohne: 7.1, unterschied: 3.1, von: 1.5, bis: 5, tage: 32, vergleichstage: 41 },
          { wert: 4, mit: 10.3, ohne: 7, unterschied: 3.3, von: 2.1, bis: 4.9, tage: 32, vergleichstage: 40 },
          { wert: 5, mit: 10.2, ohne: 7.6, unterschied: 2.6, von: 1.4, bis: 4.1, tage: 31, vergleichstage: 41 },
          { wert: 6, mit: 9.3, ohne: 7.2, unterschied: 2.1, von: 1.3, bis: 3.5, tage: 32, vergleichstage: 41 },
          { wert: 7, mit: 8.5, ohne: 6.8, unterschied: 1.7, von: 0.9, bis: 2.9, tage: 32, vergleichstage: 40 },
        ],
        stunde: [
          { wert: -4, mit: 6.8, ohne: 7.4, unterschied: -0.5, von: -2.7, bis: 1.9, tage: 32, vergleichstage: 40 },
          { wert: -3, mit: 9.1, ohne: 8, unterschied: 1.1, von: -1.1, bis: 3.6, tage: 32, vergleichstage: 40 },
          { wert: -2, mit: 13.3, ohne: 7.5, unterschied: 5.7, von: 3.4, bis: 9, tage: 32, vergleichstage: 40 },
          { wert: -1, mit: 16.7, ohne: 7.9, unterschied: 8.8, von: 6.5, bis: 11.6, tage: 32, vergleichstage: 40 },
          { wert: 0, mit: 12.8, ohne: 7.8, unterschied: 4.9, von: 3, bis: 7, tage: 32, vergleichstage: 40 },
          { wert: 1, mit: 9.6, ohne: 7.5, unterschied: 2.1, von: 0.2, bis: 4.5, tage: 32, vergleichstage: 40 },
          { wert: 2, mit: 12.2, ohne: 7.6, unterschied: 4.6, von: 2.3, bis: 7.2, tage: 32, vergleichstage: 40 },
          { wert: 3, mit: 17.4, ohne: 8.2, unterschied: 9.1, von: 5.2, bis: 13, tage: 32, vergleichstage: 40 },
          { wert: 4, mit: 14.7, ohne: 7.9, unterschied: 6.8, von: 3.6, bis: 9.9, tage: 30, vergleichstage: 39 },
          { wert: 5, mit: 10.4, ohne: 7.2, unterschied: 3.2, von: 1.6, bis: 5, tage: 28, vergleichstage: 36 },
        ],
      },
    },
  ],
};
