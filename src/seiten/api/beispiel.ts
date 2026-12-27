// Nur für Tests: ein Ausschnitt aus /api/v1/openapi.json und /api/v1/daten.
import type { ApiDaten, OpenAPI } from "../../lib/antworten.ts";

const antwort = (example: Record<string, unknown>) => ({ "200": { content: { "application/json": { example } } } });

export const BESCHREIBUNG: OpenAPI = {
  info: { "x-grenzen": "Erlaubt sind 60 Fragen je Minute." },
  paths: {
    "/api/v1/abfahrten": { get: {
      operationId: "abfahrten", summary: "Was fährt an einem Halt?", description: "Abfahrten eines Halts.", "x-beispiel": "/api/v1/abfahrten?halt=K%C3%B6ln%20Hbf", "x-reihenfolge": 2,
      parameters: [
        { name: "halt", required: true, description: "Bahnhof oder Haltestelle", schema: {} },
        { name: "verkehrsmittel", required: false, description: "Nur dieses Verkehrsmittel", schema: { enum: ["zug", "bus"] } },
        { name: "anzahl", required: false, description: "Einträge je Seite", schema: { default: 20 } },
      ],
      responses: antwort({ halt: { name: "Köln Hbf" }, abfahrten: [{ zug: "ICE 618", verspaetung_min: 7 }], weiter: null }),
    } },
    "/api/v1/suche": { get: {
      operationId: "suche", summary: "Wie heißt der Halt?", description: "Findet Halte.", "x-beispiel": "/api/v1/suche?text=koeln", "x-reihenfolge": 1, parameters: [],
      responses: antwort({ treffer: [] }),
    } },
  },
};

export const DATEN: ApiDaten = {
  von: "2026-12-17", bis: "2026-12-24", nennung: "Daten: oepnv.net, aus Daten von DELFI",
  quellen: [
    { name: "DELFI", inhalt: "Fahrplan", lizenz: "CC BY", lizenz_url: "https://creativecommons.org/licenses/by/4.0/deed.de", url: "https://www.opendata-oepnv.de/", stand: null },
    { name: "DELFI", inhalt: "Echtzeit", lizenz: "CC BY-SA", lizenz_url: "https://creativecommons.org/licenses/by-sa/4.0/deed.de", url: "https://mobilithek.info/", stand: null },
    { name: "Deutsche Bahn, IRIS", inhalt: "Gleise", lizenz: "vom Anbieter nicht angegeben", url: "https://iris.noncd.db.de/", stand: null },
  ],
};
