// Ausschnitte aus echten Antworten von GET /reise/zeiten auf oepnv.net, gerechnet am 17. Dezember 2026.

import type { Reisezeiten } from "../../lib/antworten.ts";

/** Köln Hbf nach Koblenz Hbf, werktags von 6 bis 9 Uhr: die Abfahrtszeiten 06:00 bis 06:45 */
export const KOELN: Reisezeiten = {
  von: { eingabe: "Köln Hbf", name: "Köln Hbf", lat: 50.94303, lon: 6.958729, herkunft: "haltestelle" },
  nach: { eingabe: "Koblenz Hbf", name: "Koblenz Hauptbahnhof", lat: 50.350929, lon: 7.588345, herkunft: "haltestelle" },
  tage: ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-14", "2026-12-15", "2026-12-16"],
  tagesart: "werktag",
  raster_min: 15,
  fahrplan: "delfi_original_gtfs bf24126e783ea339",
  hinweise: [],
  abfahrten: [
    { ab: "06:00", fahrten: [
      { tag: "2026-11-30", zug_ab: "06:01", linie: "S19", soll_min: 102, ist_min: 102, umstiege: 1, gerissen: false },
      { tag: "2026-12-01", zug_ab: "06:01", linie: "S19", soll_min: 102, ist_min: 102, umstiege: 1, gerissen: false },
      { tag: "2026-12-02", zug_ab: "06:01", linie: "S19", soll_min: 102, ist_min: 102, umstiege: 1, gerissen: false },
      { tag: "2026-12-03", zug_ab: "06:01", linie: "S19", soll_min: 102, ist_min: 102, umstiege: 1, gerissen: false },
      { tag: "2026-12-04", zug_ab: "06:01", linie: "S19", soll_min: 102, ist_min: 102, umstiege: 1, gerissen: false },
      { tag: "2026-12-07", zug_ab: "06:07", linie: "S11", soll_min: 102, ist_min: 102, umstiege: 1, gerissen: false },
      { tag: "2026-12-08", zug_ab: "06:07", linie: "S11", soll_min: 102, ist_min: 102, umstiege: 1, gerissen: false },
      { tag: "2026-12-09", zug_ab: "06:07", linie: "S11", soll_min: 102, ist_min: 102, umstiege: 1, gerissen: false },
      { tag: "2026-12-10", zug_ab: "06:07", linie: "S11", soll_min: 102, ist_min: 102, umstiege: 1, gerissen: false },
      { tag: "2026-12-11", zug_ab: "06:07", linie: "S11", soll_min: 102, ist_min: 102, umstiege: 1, gerissen: false },
      { tag: "2026-12-14", zug_ab: "06:03", linie: "RE8", soll_min: 100, ist_min: 124, umstiege: 0, gerissen: false },
      { tag: "2026-12-15", zug_ab: "06:03", linie: "RE8", soll_min: 100, ist_min: 168, umstiege: 0, gerissen: true, grund: "RE8 hält nicht in Koblenz Hauptbahnhof, Ausstieg in Bad Honnef Bf (alt)." },
      { tag: "2026-12-16", zug_ab: "06:03", linie: "RE8", soll_min: 100, ist_min: 114, umstiege: 0, gerissen: false },
    ] },
    { ab: "06:15", fahrten: [
      { tag: "2026-11-30", zug_ab: "06:15", linie: "RB24", soll_min: 87, ist_min: 87, umstiege: 1, gerissen: false },
      { tag: "2026-12-01", zug_ab: "06:15", linie: "RB24", soll_min: 87, ist_min: 87, umstiege: 1, gerissen: false },
      { tag: "2026-12-02", zug_ab: "06:15", linie: "RB24", soll_min: 87, ist_min: 87, umstiege: 1, gerissen: false },
      { tag: "2026-12-03", zug_ab: "06:15", linie: "RB24", soll_min: 87, ist_min: 87, umstiege: 1, gerissen: false },
      { tag: "2026-12-04", zug_ab: "06:15", linie: "RB24", soll_min: 87, ist_min: 87, umstiege: 1, gerissen: false },
      { tag: "2026-12-07", zug_ab: "06:15", linie: "RB24", soll_min: 87, ist_min: 87, umstiege: 1, gerissen: false },
      { tag: "2026-12-08", zug_ab: "06:15", linie: "RB24", soll_min: 87, ist_min: 87, umstiege: 1, gerissen: false },
      { tag: "2026-12-09", zug_ab: "06:15", linie: "RB24", soll_min: 87, ist_min: 87, umstiege: 1, gerissen: false },
      { tag: "2026-12-10", zug_ab: "06:15", linie: "RB24", soll_min: 87, ist_min: 87, umstiege: 1, gerissen: false },
      { tag: "2026-12-11", zug_ab: "06:15", linie: "RB24", soll_min: 87, ist_min: 87, umstiege: 1, gerissen: false },
      { tag: "2026-12-14", zug_ab: "06:15", linie: "RB24", soll_min: 87, ist_min: 89, umstiege: 1, gerissen: true, grund: "RB24 fährt nach damaligem Wissen um 06:14:00, zu früh für den Umstieg." },
      { tag: "2026-12-15", zug_ab: "06:15", linie: "RB24", soll_min: 87, ist_min: 91, umstiege: 1, gerissen: false },
      { tag: "2026-12-16", zug_ab: "06:15", linie: "RB24", soll_min: 87, ist_min: 90, umstiege: 1, gerissen: false },
    ] },
    { ab: "06:30", fahrten: [
      { tag: "2026-11-30", zug_ab: "06:32", linie: "RE5", soll_min: 72, ist_min: 72, umstiege: 0, gerissen: false },
      { tag: "2026-12-01", zug_ab: "06:32", linie: "RE5", soll_min: 72, ist_min: 72, umstiege: 0, gerissen: false },
      { tag: "2026-12-02", zug_ab: "06:32", linie: "RE5", soll_min: 72, ist_min: 72, umstiege: 0, gerissen: false },
      { tag: "2026-12-03", zug_ab: "06:32", linie: "RE5", soll_min: 72, ist_min: 72, umstiege: 0, gerissen: false },
      { tag: "2026-12-04", zug_ab: "06:32", linie: "RE5", soll_min: 72, ist_min: 72, umstiege: 0, gerissen: false },
      { tag: "2026-12-07", zug_ab: "06:32", linie: "RE5", soll_min: 72, ist_min: 72, umstiege: 0, gerissen: false },
      { tag: "2026-12-08", zug_ab: "06:32", linie: "RE5", soll_min: 72, ist_min: 72, umstiege: 0, gerissen: false },
      { tag: "2026-12-09", zug_ab: "06:32", linie: "RE5", soll_min: 72, ist_min: 72, umstiege: 0, gerissen: false },
      { tag: "2026-12-10", zug_ab: "06:32", linie: "RE5", soll_min: 72, ist_min: 72, umstiege: 0, gerissen: false },
      { tag: "2026-12-11", zug_ab: "06:32", linie: "RE5", soll_min: 72, ist_min: 72, umstiege: 0, gerissen: false },
      { tag: "2026-12-14", zug_ab: "06:32", linie: "RE5", soll_min: 72, ist_min: 74, umstiege: 0, gerissen: false },
      { tag: "2026-12-15", zug_ab: "06:32", linie: "RE5", soll_min: 72, ist_min: 76, umstiege: 0, gerissen: false },
      { tag: "2026-12-16", zug_ab: "06:32", linie: "RE5", soll_min: 72, ist_min: 75, umstiege: 0, gerissen: false },
    ] },
    { ab: "06:45", fahrten: [
      { tag: "2026-11-30", zug_ab: "06:53", linie: "IC 55", soll_min: 63, ist_min: 94, umstiege: 0, gerissen: false },
      { tag: "2026-12-01", zug_ab: "06:53", linie: "IC 55", soll_min: 63, ist_min: 86, umstiege: 0, gerissen: false },
      { tag: "2026-12-02", zug_ab: "06:53", linie: "IC 55", soll_min: 63, ist_min: 83, umstiege: 0, gerissen: false },
      { tag: "2026-12-03", zug_ab: "06:53", linie: "IC 55", soll_min: 63, ist_min: 69, umstiege: 0, gerissen: false },
      { tag: "2026-12-04", zug_ab: "06:53", linie: "IC 55", soll_min: 63, ist_min: 73, umstiege: 0, gerissen: false },
      { tag: "2026-12-07", zug_ab: "06:53", linie: "IC 55", soll_min: 63, ist_min: 78, umstiege: 0, gerissen: false },
      { tag: "2026-12-08", zug_ab: "06:53", linie: "IC 55", soll_min: 63, ist_min: 64, umstiege: 0, gerissen: false },
      { tag: "2026-12-09", zug_ab: "06:53", linie: "IC 55", soll_min: 63, ist_min: 71, umstiege: 0, gerissen: false },
      { tag: "2026-12-10", zug_ab: "06:53", linie: "IC 55", soll_min: 63, ist_min: 73, umstiege: 0, gerissen: false },
      { tag: "2026-12-11", zug_ab: "06:53", linie: "IC 55", soll_min: 63, ist_min: 63, umstiege: 0, gerissen: false },
      { tag: "2026-12-14", zug_ab: "06:53", linie: "IC 55", soll_min: 63, ist_min: 63, umstiege: 0, gerissen: false },
      { tag: "2026-12-15", zug_ab: "06:53", linie: "IC 55", soll_min: 63, ist_min: 88, umstiege: 0, gerissen: false },
      { tag: "2026-12-16", zug_ab: "06:53", linie: "IC 55", soll_min: 63, ist_min: 74, umstiege: 0, gerissen: false },
    ] },
  ],
};

/** Köln Hbf nach Koblenz Hbf, sonntags von 9 bis 12 Uhr: erst drei Sonntage, die Abfahrtszeiten 09:30, 09:45 und 10:45 */
export const SONNTAG: Reisezeiten = {
  von: { eingabe: "Köln Hbf", name: "Köln Hbf", lat: 50.94303, lon: 6.958729, herkunft: "haltestelle" },
  nach: { eingabe: "Koblenz Hbf", name: "Koblenz Hauptbahnhof", lat: 50.350929, lon: 7.588345, herkunft: "haltestelle" },
  tage: ["2026-11-29", "2026-12-06", "2026-12-13"],
  tagesart: "sonntag",
  raster_min: 15,
  fahrplan: "delfi_original_gtfs bf24126e783ea339",
  hinweise: ["Die Aussage beruht auf 3 Tagen. Belastbar wird sie ab etwa 10 Tagen derselben Art."],
  abfahrten: [
    { ab: "09:30", fahrten: [
      { tag: "2026-11-29", zug_ab: "09:32", linie: "RE5", soll_min: 72, ist_min: 72, umstiege: 0, gerissen: false },
      { tag: "2026-12-06", zug_ab: "09:32", linie: "RE5", soll_min: 72, ist_min: 72, umstiege: 0, gerissen: false },
      { tag: "2026-12-13", zug_ab: "09:32", linie: "RE5", soll_min: 72, ist_min: 74, umstiege: 0, gerissen: false },
    ] },
    { ab: "09:45", fahrten: [
      { tag: "2026-11-29", zug_ab: "09:52", linie: "ICE 91", soll_min: 62, ist_min: 63, umstiege: 0, gerissen: false },
      { tag: "2026-12-06", zug_ab: "09:53", linie: "ICE 91", soll_min: 63, ist_min: 63, umstiege: 0, gerissen: false },
      { tag: "2026-12-13", zug_ab: "09:53", linie: "ICE 91", soll_min: 63, ist_min: 76, umstiege: 0, gerissen: false },
    ] },
    { ab: "10:45", fahrten: [
      { tag: "2026-11-29", zug_ab: "10:53", linie: "ICE 55", soll_min: 63, ist_min: 117, umstiege: 0, gerissen: true, grund: "Während des Wartens gemeldet: ICE 55 fällt in Köln Hbf aus." },
      { tag: "2026-12-06", zug_ab: "10:53", linie: "ICE 55", soll_min: 63, ist_min: 85, umstiege: 0, gerissen: false },
      { tag: "2026-12-13", zug_ab: "10:53", linie: "ICE 55", soll_min: 63, ist_min: 66, umstiege: 0, gerissen: false },
    ] },
  ],
};
