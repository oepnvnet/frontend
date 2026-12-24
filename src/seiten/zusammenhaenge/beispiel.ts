// Eine Antwort von GET /muster/zusammenhaenge aus den Tageszahlen vom 6. Oktober bis 23. Dezember 2026, für Tests.

import type { Zusammenhaenge } from "../../lib/antworten.ts";

export const ZUSAMMENHAENGE: Zusammenhaenge = {
  stand: "2026-12-24T20:52:01Z", von: "2026-10-06", bis: "2026-12-23", toleranz_min: 5,
  aussagen: [
    {
      frage: "regen", art: "bus", mit: 10.3, ohne: 8.3, unterschied: 2, von: 1.4, bis: 2.6, tage: 38, vergleichstage: 71, grundlage: "derselbe Kreis, dieselbe Tageszeit und dieselbe Art von Tag ohne Regen", haelften: [{ mit: 8.8, ohne: 7.1, unterschied: 1.7, von: 1.1, bis: 2.3, tage: 19, vergleichstage: 34 }, { mit: 11.1, ohne: 8.9, unterschied: 2.2, von: 1.2, bis: 2.9, tage: 19, vergleichstage: 35 }],
      quellen: [{ name: "Deutscher Wetterdienst", lizenz: "CC BY 4.0", bedingungen: "https://opendata.dwd.de/climate_environment/CDC/Terms_of_use.pdf" }],
      teile: {
        staerke: [
          { name: "bis 0,5 mm", wert: 1, mit: 8.4, ohne: 7.9, unterschied: 0.5, von: 0.3, bis: 0.8, tage: 67, vergleichstage: 78 },
          { name: "0,5 bis 1 mm", wert: 2, mit: 9.4, ohne: 8.3, unterschied: 1.1, von: 0.7, bis: 1.5, tage: 48, vergleichstage: 73 },
          { name: "1 bis 2 mm", wert: 3, mit: 9.8, ohne: 8.1, unterschied: 1.7, von: 1.2, bis: 2.2, tage: 40, vergleichstage: 71 },
          { name: "2 bis 4 mm", wert: 4, mit: 11.4, ohne: 8.6, unterschied: 2.8, von: 1.6, bis: 3.9, tage: 31, vergleichstage: 63 },
          { name: "ab 4 mm", wert: 5, mit: 11.4, ohne: 9.1, unterschied: 2.3, von: 0.9, bis: 3.9, tage: 23, vergleichstage: 54 },
        ],
      },
    },
    {
      frage: "regen", art: "stadtbahn", mit: 8.5, ohne: 7.1, unterschied: 1.4, von: 0.6, bis: 2.1, tage: 33, vergleichstage: 68, grundlage: "derselbe Kreis, dieselbe Tageszeit und dieselbe Art von Tag ohne Regen", haelften: [{ mit: 8.4, ohne: 7, unterschied: 1.4, von: 0.5, bis: 2.6, tage: 18, vergleichstage: 35 }, { mit: 8.6, ohne: 7.2, unterschied: 1.4, von: 0.3, bis: 2.2, tage: 15, vergleichstage: 31 }],
      quellen: [{ name: "Deutscher Wetterdienst", lizenz: "CC BY 4.0", bedingungen: "https://opendata.dwd.de/climate_environment/CDC/Terms_of_use.pdf" }],
      teile: {
        staerke: [
          { name: "bis 0,5 mm", wert: 1, mit: 7.3, ohne: 6.8, unterschied: 0.6, von: 0.2, bis: 0.9, tage: 63, vergleichstage: 78 },
          { name: "0,5 bis 1 mm", wert: 2, mit: 7.8, ohne: 7, unterschied: 0.8, von: 0.2, bis: 1.5, tage: 46, vergleichstage: 73 },
          { name: "1 bis 2 mm", wert: 3, mit: 7.6, ohne: 6.7, unterschied: 0.9, von: 0.2, bis: 1.4, tage: 34, vergleichstage: 67 },
          { name: "2 bis 4 mm", wert: 4, mit: 10.2, ohne: 7.6, unterschied: 2.7, von: 1.1, bis: 3.8, tage: 25, vergleichstage: 56 },
          { name: "ab 4 mm", wert: 5, mit: 12.9, ohne: 10.9, unterschied: 2, von: -0.6, bis: 6, tage: 13, vergleichstage: 45 },
        ],
      },
    },
    {
      frage: "regen", art: "zug", mit: 21, ohne: 17, unterschied: 4, von: 2.9, bis: 4.9, tage: 42, vergleichstage: 75, grundlage: "derselbe Kreis, dieselbe Tageszeit und dieselbe Art von Tag ohne Regen", haelften: [{ mit: 18.7, ohne: 15.2, unterschied: 3.5, von: 2.1, bis: 4.6, tage: 21, vergleichstage: 38 }, { mit: 22.5, ohne: 18.2, unterschied: 4.4, von: 2.8, bis: 5.7, tage: 20, vergleichstage: 35 }],
      quellen: [{ name: "Deutscher Wetterdienst", lizenz: "CC BY 4.0", bedingungen: "https://opendata.dwd.de/climate_environment/CDC/Terms_of_use.pdf" }],
      teile: {
        staerke: [
          { name: "bis 0,5 mm", wert: 1, mit: 19.5, ohne: 17.1, unterschied: 2.4, von: 1.8, bis: 2.8, tage: 67, vergleichstage: 79 },
          { name: "0,5 bis 1 mm", wert: 2, mit: 19.9, ohne: 16.7, unterschied: 3.2, von: 2.2, bis: 3.8, tage: 49, vergleichstage: 78 },
          { name: "1 bis 2 mm", wert: 3, mit: 20.3, ohne: 16.6, unterschied: 3.8, von: 2.7, bis: 4.6, tage: 42, vergleichstage: 75 },
          { name: "2 bis 4 mm", wert: 4, mit: 22, ohne: 17.7, unterschied: 4.3, von: 3, bis: 5.4, tage: 34, vergleichstage: 66 },
          { name: "ab 4 mm", wert: 5, mit: 25.3, ohne: 19.3, unterschied: 5.9, von: 3.2, bis: 8.1, tage: 22, vergleichstage: 57 },
        ],
      },
    },
    {
      frage: "spiel", art: "bus", mit: 12.5, ohne: 7.7, unterschied: 4.7, von: 3.6, bis: 6.4, tage: 33, vergleichstage: 76, grundlage: "dieselben Haltestellen zur selben Stunde an gleichen Wochentagen ohne Heimspiel", haelften: [{ mit: 11.9, ohne: 7.1, unterschied: 4.9, von: 3, bis: 7.9, tage: 17, vergleichstage: 33 }, { mit: 13.1, ohne: 8.2, unterschied: 4.8, von: 2.8, bis: 6.7, tage: 16, vergleichstage: 37 }],
      quellen: [{ name: "OpenLigaDB (ODbL)", lizenz: "ODbL 1.0", bedingungen: "https://www.openligadb.de/" }],
      teile: {
        entfernung: [
          { wert: 0, mit: 18.2, ohne: 7.4, unterschied: 10.8, von: 8.8, bis: 13.8, tage: 33, vergleichstage: 68 },
          { wert: 1, mit: 13.1, ohne: 8, unterschied: 5.1, von: 3.8, bis: 7, tage: 33, vergleichstage: 76 },
          { wert: 2, mit: 11, ohne: 7.6, unterschied: 3.4, von: 2.2, bis: 4.9, tage: 33, vergleichstage: 76 },
          { wert: 3, mit: 9.8, ohne: 7.2, unterschied: 2.7, von: 1.8, bis: 3.6, tage: 33, vergleichstage: 76 },
          { wert: 4, mit: 9.3, ohne: 7.5, unterschied: 1.7, von: 1, bis: 2.7, tage: 33, vergleichstage: 76 },
          { wert: 5, mit: 8.7, ohne: 7.5, unterschied: 1.2, von: 0.5, bis: 2.2, tage: 33, vergleichstage: 76 },
          { wert: 6, mit: 7.9, ohne: 7, unterschied: 0.9, von: 0, bis: 1.8, tage: 33, vergleichstage: 76 },
          { wert: 7, mit: 7.6, ohne: 6.9, unterschied: 0.7, von: -0.2, bis: 1.5, tage: 33, vergleichstage: 76 },
        ],
        stunde: [
          { wert: -4, mit: 8.8, ohne: 9.3, unterschied: -0.5, von: -1.5, bis: 0.5, tage: 33, vergleichstage: 75 },
          { wert: -3, mit: 10.9, ohne: 10.3, unterschied: 0.6, von: -0.6, bis: 1.8, tage: 33, vergleichstage: 75 },
          { wert: -2, mit: 15.5, ohne: 9.9, unterschied: 5.6, von: 4.2, bis: 7.8, tage: 33, vergleichstage: 75 },
          { wert: -1, mit: 17.3, ohne: 8.3, unterschied: 8.9, von: 7.2, bis: 12.1, tage: 33, vergleichstage: 75 },
          { wert: 0, mit: 10.1, ohne: 7.1, unterschied: 2.9, von: 1.7, bis: 5, tage: 33, vergleichstage: 75 },
          { wert: 1, mit: 6.9, ohne: 6.7, unterschied: 0.2, von: -1, bis: 1.6, tage: 33, vergleichstage: 76 },
          { wert: 2, mit: 11.1, ohne: 7.1, unterschied: 4, von: 2.4, bis: 5.4, tage: 33, vergleichstage: 76 },
          { wert: 3, mit: 15, ohne: 7.1, unterschied: 7.8, von: 5.6, bis: 9.5, tage: 34, vergleichstage: 76 },
          { wert: 4, mit: 10.1, ohne: 7, unterschied: 3.1, von: 1.1, bis: 4.7, tage: 34, vergleichstage: 75 },
          { wert: 5, mit: 7.1, ohne: 6.3, unterschied: 0.8, von: -0.9, bis: 2.5, tage: 34, vergleichstage: 76 },
        ],
      },
    },
    {
      frage: "spiel", art: "stadtbahn", mit: 13.7, ohne: 8.3, unterschied: 5.4, von: 3.8, bis: 7.5, tage: 33, vergleichstage: 76, grundlage: "dieselben Haltestellen zur selben Stunde an gleichen Wochentagen ohne Heimspiel", haelften: [{ mit: 15.4, ohne: 9.4, unterschied: 6, von: 2.2, bis: 8.2, tage: 17, vergleichstage: 33 }, { mit: 12, ohne: 7.5, unterschied: 4.5, von: 3, bis: 7.9, tage: 16, vergleichstage: 37 }],
      quellen: [{ name: "OpenLigaDB (ODbL)", lizenz: "ODbL 1.0", bedingungen: "https://www.openligadb.de/" }],
      teile: {
        entfernung: [
          { wert: 0, mit: 17.4, ohne: 7.2, unterschied: 10.2, von: 7.7, bis: 12.8, tage: 33, vergleichstage: 76 },
          { wert: 1, mit: 13.3, ohne: 7.5, unterschied: 5.8, von: 4.1, bis: 7.8, tage: 33, vergleichstage: 76 },
          { wert: 2, mit: 13.2, ohne: 9.1, unterschied: 4.2, von: 2.3, bis: 6.1, tage: 33, vergleichstage: 76 },
          { wert: 3, mit: 10.3, ohne: 7.2, unterschied: 3, von: 1.9, bis: 4.6, tage: 33, vergleichstage: 76 },
          { wert: 4, mit: 10.5, ohne: 7.3, unterschied: 3.2, von: 2.1, bis: 4.5, tage: 33, vergleichstage: 76 },
          { wert: 5, mit: 10.3, ohne: 7.8, unterschied: 2.5, von: 1.3, bis: 3.8, tage: 33, vergleichstage: 76 },
          { wert: 6, mit: 9, ohne: 7.2, unterschied: 1.8, von: 1, bis: 2.8, tage: 33, vergleichstage: 76 },
          { wert: 7, mit: 8.3, ohne: 6.8, unterschied: 1.5, von: 0.6, bis: 2.4, tage: 33, vergleichstage: 76 },
        ],
        stunde: [
          { wert: -4, mit: 6.5, ohne: 6.9, unterschied: -0.4, von: -1.5, bis: 1, tage: 33, vergleichstage: 75 },
          { wert: -3, mit: 8.9, ohne: 7.9, unterschied: 1, von: -0.4, bis: 2.3, tage: 33, vergleichstage: 75 },
          { wert: -2, mit: 12.9, ohne: 8.4, unterschied: 4.6, von: 2.3, bis: 6.7, tage: 33, vergleichstage: 75 },
          { wert: -1, mit: 16.5, ohne: 8.4, unterschied: 8.1, von: 5.6, bis: 10.4, tage: 33, vergleichstage: 75 },
          { wert: 0, mit: 12.9, ohne: 8.4, unterschied: 4.5, von: 2.6, bis: 6.5, tage: 33, vergleichstage: 75 },
          { wert: 1, mit: 9.7, ohne: 8, unterschied: 1.7, von: -0.1, bis: 3.6, tage: 33, vergleichstage: 76 },
          { wert: 2, mit: 12.3, ohne: 7.7, unterschied: 4.6, von: 2.7, bis: 7.1, tage: 33, vergleichstage: 76 },
          { wert: 3, mit: 17.2, ohne: 8.6, unterschied: 8.6, von: 5.3, bis: 12.8, tage: 32, vergleichstage: 75 },
          { wert: 4, mit: 14.7, ohne: 8.5, unterschied: 6.2, von: 3.5, bis: 9.6, tage: 32, vergleichstage: 75 },
          { wert: 5, mit: 10.4, ohne: 8.1, unterschied: 2.3, von: 0.9, bis: 4.5, tage: 30, vergleichstage: 75 },
        ],
      },
    },
  ],
};
