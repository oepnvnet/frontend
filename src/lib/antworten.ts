// Was der Server antwortet, je Adresse ein Typ. Vorbild sind die Strukturen in oepnvnet/server (internal/abfrage und
// internal/rekonstruktion), geprüft an echten Antworten von oepnv.net.
//
// Ein Feld mit ? fehlt in der Antwort, wenn es leer ist (omitempty). „| null“ steht, wo der Server null schickt: ein
// Wert ohne genug Daten oder eine leere Liste, die er nie angelegt hat. Zeitpunkte sind Texte nach RFC 3339 in
// deutscher Ortszeit („2026-12-16T17:04:00+01:00“), Tage „2026-12-16“, Zeiten der Karte Unix-Sekunden.

import type { Fahrzeugklasse } from "@oepnvnet/style";

/** Antwort bei einem Fehler (Status ab 400). art: "eingabe", "nicht_bereit", "nicht_gefunden", "beendet", "intern" … */
export interface Fehlerantwort { fehler: string; art?: string }

// ---------- Aufzeichnung: /start ----------

export interface TabellenZahl { name: string; zeilen: number; bytes: number }

/** GET /start/live */
export interface Livestand {
  zeit: string; tabellen: TabellenZahl[]; zeilen_gesamt: number; bytes_gesamt: number; zeilen_je_s: number; bytes_je_s: number;
  echtzeit: { quelle: string; aenderungen: number; je_s: number }[]; fenster_s: number;
}

/** GET /start/zahlen */
export interface Startzahlen {
  stand: string; aufzeichnung_ab: string; tabellen: TabellenZahl[]; zeilen_gesamt: number; bytes_gesamt: number; zeilen_je_s: number; bytes_je_s: number;
  tage: { tag: string; halte: number; mit_echtzeit: number; puenktlich: number; mittel_min: number; ausfaelle: number }[];
  gattungen: { tag: string; bereich: string; gattung?: string; halte: number; mit_echtzeit: number; puenktlich: number | null; mittel_min: number | null; ausfaelle: number }[];
  gattung_ordnung: string[]; bereich_ordnung: string[];
  echtzeit: { quelle: string; aenderungen: number; fahrten: number; aenderungen_je_s: number }[];
  autobahn: Record<string, number>; warnungen: number; toleranz_min: number;
  fahrplan: { version: string; fahrten: number; halte: number; ohne_sollzeiten: number };
  hinweise?: string[];
  /** Sekunden, die der Stand alt ist. */
  alter_s: number;
}

// ---------- Erkunden und Abfrage ----------

/** Eine Bedingung, in Fragen und Antworten gleich. */
export interface Bedingung { dimension: string; operator: "ist" | "ist_nicht"; werte: string[] }

export interface Kennzahl { schluessel: string; name: string; einheit: string; hoeher_besser: boolean; erklaerung: string; satz: string }

export interface Dimension {
  schluessel: string; name: string; werte: "stufen" | "liste"; stufen?: string[]; suche_hinweis?: string; sortierung: string; erklaerung: string;
}

/** Die Frage in einer Vorlage und in der Antwort von /editor/abfrage. */
export interface Abfragefrage {
  kennzahl: string; toleranz_min: number; dimensionen: string[] | null; filter: Bedingung[] | null; von: string; bis: string; stunden?: number;
}

export interface Vorlage { schluessel: string; titel: string; beispiel: string; satz: string; erklaerung: string; frage: Abfragefrage }

/** GET /erkunden/verzeichnis, ohne die Einstellungen in ansicht, die diese Seite nicht liest. */
export interface Verzeichnis {
  kennzahlen: Kennzahl[]; dimensionen: Dimension[]; vorlagen: Vorlage[];
  datenstand: { von: string; bis: string; fehler?: string };
  toleranz_vorgabe_min: number; mindestfahrten: number; max_zeitraum_tage: number; max_dimensionen: number;
  erkunden_tage: number; listen: string[]; liste_anzahl: number; liste_max: number; verlauf_stunden_tage: number; stunden_max: number;
  pivot_dimensionen: string[]; pivot_spalten: string[]; pivot_max_zeilen: number; perspective_url: string; gattung_bereich: Record<string, string>;
  /** vorschau_text: der Server setzt eigenen Text ins Vorschaubild (noch nicht gebaut). */
  ansicht: { teilen_text_max: number; vorschau_text?: boolean };
}

/** Ein Vorschlag aus POST /editor/werte. */
/** anzeige: bei der Dimension zugnummer der Name wie an der Anzeige („ICE 618“ für „ICE 42 618“), wenn er anders lautet. */
export interface Wert { wert: string; anzeige?: string; halte: number; zusatz?: string; treffer?: string }

/** Ein Vorschlag aus GET /orte/aehnlich, der beste zuerst; name führt auf /ort/<Name>. */
export interface AehnlicherOrt { name: string; art: "gemeinde" | "bahnhof"; land: string; halte: number }

/** Ein Wert einer Liste oder des Verlaufs; kennzahl null ohne genug Daten. */
export interface Eintrag {
  wert: string; anzeige?: string; zusatz?: string; treffer?: string; kennzahl: number | null; halte: number; mit_echtzeit: number; wenig_daten: boolean;
}
export interface Werteliste { dimension: string; eintraege: Eintrag[]; werte: number }

/** POST /erkunden/abfrage */
export interface Erkundet {
  kacheln: { kennzahl: string; wert: number | null }[]; halte: number; mit_echtzeit: number;
  verlauf: Eintrag[]; verlauf_stufe: string; listen: Werteliste[]; kernsatz: string; hinweise: string[] | null; von: string; bis: string; toleranz_min: number;
}

/** POST /erkunden/karte */
export interface Kartenbahnhof { name: string; lat: number; lon: number; kennzahl: number | null; halte: number; mit_echtzeit: number }

/** POST /erkunden/orte */
export interface Ort {
  name: string; bahnhof: string; lat: number; lon: number; puenktlichkeit: number | null; mittel: number | null; ausfall: number | null; halte: number; mit_echtzeit: number;
}

/** POST /erkunden/linien */
export interface Listenzeile { wert: string; puenktlichkeit: number | null; mittel: number | null; ausfall: number | null; halte: number; mit_echtzeit: number }

export interface Verbindungslinie {
  linie: string; verkehrsmittel: string; gattung: string; bereich: string; fernverkehr: boolean; fahrten_plan: number; fahrten: number;
  puenktlichkeit: number | null; mittel: number | null; ausfall: number | null; richtungen: string[]; erste: string; letzte: string; ziele: number;
}
/** POST /erkunden/verbindungen; a, b und l in kanten sind Stellen in halte und linien. */
export interface Verbindungen {
  linien: Verbindungslinie[];
  halte: { station: string; name: string; lat: number; lon: number; halte: number; puenktlichkeit: number | null; mittel: number | null }[];
  kanten: { a: number; b: number; l: number; fahrten: number; weg?: [number, number][] }[]; gekappt: boolean;
}

/** Eine Zelle der Abfrage; stufen: je Dimension ihr Wert, null in gesamt. */
export interface Zelle { stufen: string[]; wert: number | null; halte: number; mit_echtzeit: number; wenig_daten: boolean }

/** POST /editor/abfrage */
export interface Abfrageantwort {
  frage: Abfragefrage; kennzahl: Kennzahl; dimensionen: Dimension[] | null; zellen: Zelle[]; gesamt: Omit<Zelle, "stufen"> & { stufen: string[] | null } | null;
  kernsatz: string; hinweise: string[] | null; sql: string; von: string; bis: string; toleranz_min: number; gekappt: boolean;
}

// ---------- Muster ----------

/** POST /muster/ursachen */
export interface Ursachen {
  von: string; bis: string; stunden?: number; bahnhof?: string; nennungen: number;
  gruppen: { schluessel: string; name: string; satz: string; erklaerung: string; zuege: number; anteil: number; codes: { nr: number; text: string; zuege: number }[] | null }[] | null;
  hinweis: string;
}

/** POST /muster/entstehung: ein Abschnitt, auf dem Verspätung dazukam. */
export interface Entstehung { von: string; nach: string; minuten: number; faelle: number; lage: [number, number, number, number] }

/** POST /muster/gleiswechsel */
export interface Gleiswechsel {
  bahnhof?: string; halte: number; wechsel: number; prozent: number;
  stunden: { tag?: string; stunde: number; halte: number; wechsel: number; prozent: number }[];
  bahnhoefe?: { bahnhof: string; halte: number; wechsel: number; prozent: number }[];
  min_halte: number; gefunden: boolean; hinweis: string;
}

export type Anlagentyp = "Aufzug" | "Rolltreppe";
export interface Anlage {
  id: string; typ: Anlagentyp; beschreibung: string; bahnhof: string; lat: number; lon: number; zuletzt: string; ausfall_stunden: number; ausfaelle: number;
  seit?: string; seit_beginn?: boolean;
}
/** POST /muster/anlagen */
export interface Anlagen {
  bahnhof?: string; umkreis_m?: number; bis: string;
  typen: { typ: Anlagentyp; mehrzahl: string; gesamt: number; mit_ausfall: number; zuletzt_aus: number; ausfall_stunden: number }[] | null;
  anlagen?: Anlage[]; hinweis: string; gefunden: boolean; quellen: string[];
}

/** GET /muster/anlagen/uebersicht, so weit diese Seite sie liest; dazu kommen Verlauf, Gründe und Bestenlisten. */
export interface Anlagenuebersicht {
  stand: string; typen: { typ: Anlagentyp; mehrzahl: string; gesamt: number; aus: number }[] | null;
  /** bis_h 0: alles darüber */
  seit_stufen: { bis_h: number; anzahl: number }[] | null;
  /** Wie viele schon standen, als die Aufzeichnung begann; sie fehlen in seit_stufen. */
  seit_beginn?: number; aufzeichnung_ab?: string;
  dauer_mitte_h: number | null; dauer_dreiviertel_h: number | null;
  bahnhoefe: { bahnhof: string; ausfaelle: number; anlagen: number; aus: number; stunden: number }[] | null;
  aus: { id: string; typ: Anlagentyp; bahnhof: string; beschreibung: string; grund: string; seit?: number; seit_beginn?: boolean; ende?: number; stunden: number; ausfaelle: number; aus: boolean }[];
}

/** POST /muster/bahnsteige */
export interface Bahnsteige {
  bahnhof: string; gefunden: boolean; hinweis: string;
  steige: {
    name: string; art: string; gleise: string[]; abschnitte: string[]; hoehe_cm: number | null; laenge_m: number | null; breite_m: number | null; lage: string; licht: string;
    /** "true", "false" oder "unknown" */
    stufenfrei: string;
    rollstuhl: string; leitsystem: string; ansagen: string; anzeigen: string; ebener_einstieg: string; wetterschutz: boolean;
  }[];
}

/** POST /muster/puffer */
export interface Puffer { bahnhof: string; faelle: number; mitte: number; puffer: number; selten: number; prozent: number; ausfaelle: number }

export interface LinienHalt { bahnhof: string; pos: number; halte: number; mit_echtzeit: number; mittel: number | null; puenktlich: number | null; ausfaelle: number }
/** POST /muster/linienverlauf */
export interface Linienverlauf { linie: string; toleranz_min: number; richtungen: { ziel: string; fahrten: number; halte: LinienHalt[] }[] }

/** Eine Gattung an einem Tag. Die Längen sind null, bis die Auskunft sie für ihren Fahrplan gerechnet hat. */
export interface Gattungszahlen {
  gattung: string; bereich: string; fahrten: number; halte: number; mit_echtzeit: number; puenktlichkeit: number | null; mittel: number | null;
  verspaetet: number; ausgefallen: number; km_geplant: number | null; km_gefahren: number | null; fahrt_km_mittel: number | null; fahrt_km_median: number | null;
  halt_abstand_km: number | null; tempo_kmh: number | null; km_weg_anteil: number | null; fahrten_mit_strecke: number;
}
export interface Tageszahlen { tag: string; fahrten: number; halte: number; mit_echtzeit: number; puenktlichkeit: number | null; mittel: number | null; ausgefallen: number }
/** bis_km null: nach oben offen */
export interface Laengenstufe { von_km: number; bis_km: number | null; fahrten: number; halte: number; mit_echtzeit: number; puenktlichkeit: number | null }
export interface Drittel { drittel: "anfang" | "mitte" | "ende"; mit_echtzeit: number; puenktlichkeit: number | null; mittel: number | null }
/** GET /muster/zahlen, so weit diese Seite sie liest; dazu kommen Klassen, Anlagen und Quellen des Tages. */
export interface Zahlen {
  tag: string; toleranz_min: number; gattungen: Gattungszahlen[]; tage: Tageszahlen[]; gattung_ordnung: string[]; bereich_ordnung: string[];
  laengen_stufen: Laengenstufe[]; drittel: Drittel[];
}

export interface Zusammenhangszeile { wert: string; halte: number; puenktlich: number | null; mittel: number | null; ausfall: number | null }
/** wochentag 1 (Montag) bis 7 (Sonntag) */
export interface Wochenzelle { wochentag: number; stunde: number; halte: number; puenktlich: number | null }
/** GET /muster/zusammenhang */
export interface Zusammenhang {
  von: string; bis: string; toleranz_min: number; ereignisse: Zusammenhangszeile[]; schwere: Zusammenhangszeile[]; tagesart: Zusammenhangszeile[];
  laender: { land: string; ohne: number | null; mit: number | null; halte_mit: number }[]; woche: Wochenzelle[]; tage_je: Record<string, number>;
}

// ---------- Karte und Tafel ----------

/** Eine Stufe der Fahrzeugkarte: ab diesem Zoom diese Kacheln, mit diesen Klassen als einzelnen Fahrzeugen. */
export interface Kartenstufe { kachel_zoom: number; ab_zoom: number; klassen: Fahrzeugklasse[] }
export interface Haltstufe { ab_zoom: number; kachel_zoom: number }
/** Was die Karte außer Fahrzeugen zeigen kann; ein fehlender Eintrag heißt, dieser Server liefert es nicht. */
export interface Ebenenkonfig { halte?: Haltstufe[]; linie?: boolean; ausfaelle?: Haltstufe; aufzuege?: boolean; warnungen?: boolean; baustellen?: { kachel_zoom: number }; leihen?: Haltstufe }
/** GET /karte/konfig, so weit diese Seite sie liest. fahrzeuge null: ihre Einstellung ist nicht lesbar. ebenen fehlt bei älteren Servern. */
export interface Kartenkonfig { fenster_min: number; fahrzeuge: { takt_s: number; stufen: Kartenstufe[] } | null; ebenen?: Ebenenkonfig }

/** GET /karte/halte/{z}/{x}/{y}. name: für Tafel und Ortsseite; k: Klassen als Bits (1 Zug, 2 S-Bahn, 4 Stadtbahn, 8 Bus …). */
export interface Kachelhalt { name: string; lon: number; lat: number; k: number }
/** GET /karte/ausfaelle/{z}/{x}/{y}. n: Abfahrten, die in der nächsten Stunde ausfallen, von so vielen geplanten (von fehlt bei älteren Servern). */
export interface Kachelausfall { name: string; lon: number; lat: number; n: number; von?: number }
/** GET /karte/aufzuege. halte: wie der Bahnhof auf der Karte und der Tafel heißt. */
export interface Aufzug { typ: string; beschreibung: string; grund?: string; seit?: string; bahnhof: string; halte: string[]; lon: number; lat: number }
/** GET /karte/baustellen/{z}/{x}/{y} */
export interface Kachelbaustelle { id: string; titel: string; art: string; gesperrt?: boolean; lon: number; lat: number }
/** GET /karte/leihen/{z}/{x}/{y}. station fehlt, wenn das Fahrzeug frei steht. */
export interface Leihfahrzeug { art: string; anbieter: string; station?: string; n: number; lon: number; lat: number }
/** Eigenschaften einer Fläche aus GET /karte/warnungen. */
export interface Warnung { id: string; quelle: string; titel: string; schwere: string; art: string; beginn: string; ende: string }
/** GET /karte/warnung: der Text dazu. rat: was zu tun ist. */
export interface Warntext { id: string; absender?: string; beschreibung?: string; rat?: string; gebiet?: string }
/** GET /karte/linie. bei: mehrfach heißt, den Namen gibt es an mehreren Orten; mitte (Breite, Länge) nennt eine Stelle dieser. */
export interface Kartenlinie {
  linie: string; linie_seite: string; betreiber: string; art: string; klasse: Fahrzeugklasse; enden: [string, string]; mehrfach: boolean; rahmen: [number, number, number, number];
  halte: Kachelhalt[]; wege: Kartenweg[]; mitte: [number, number];
}
/** GET /karte/suche */
export interface Kartensuche {
  halte: { id: string; name: string; ort?: string; lon: number; lat: number }[];
  linien: { linie: string; betreiber: string; linie_seite: string; art: string; klasse: Fahrzeugklasse; lon: number; lat: number; rahmen: [number, number, number, number]; unterwegs: number }[];
}

/** GET /karte/lage ohne rahmen: nur die Summe über ganz Deutschland. bis: so weit zählt sie, zukunft: die Zeit kommt noch (neuere Server). */
export interface Lage {
  zeit: string; bis?: string; zukunft?: boolean; summe: { ankuenfte: number; ausfaelle: number; mit_echtzeit: number; mittel_min: number | null; halte: number; abschnitte: number };
  halte_gesamt: number; abschnitte_gesamt: number; grenze: number; millisekunden: number;
}

/** Eine Zeile der Tafel. verspaetung_min fehlt ohne gemeldete Zeit. */
export interface Tafelzeile {
  soll: string; ist?: string; verspaetung_min?: number; linie: string; nummer?: string; verkehr: string; richtung: string; ueber: string[]; steig: string;
  /** status: "planmäßig", "ohne_echtzeit", "ausgefallen" (die ganze Fahrt), "halt_entfaellt" (nur dieser Halt) */
  gleis?: string; gleis_ist?: string; status: string;
  /** Neuere Server: Kennung der Fahrt für /karte/fahrzeug, Name der Linie, der Zug wie an der Anzeige, das Ziel ausgeschrieben. */
  fahrt?: string; linie_seite?: string; zug?: string; ziel_name?: string;
}
/** GET /karte/tafel */
export interface Tafel { bahnhof: string; art: string; zeit: string; wissen: string; zeilen: Tafelzeile[]; gleise: boolean; fahrplan: string; hinweise: string[] }

export interface Anschluss { von: string; herkunft: string; nach: string; ziel: string; geplant: number; gehalten: number; ausfall: number; puffer_min: number; verlust_min: number }
/** GET /karte/anschluesse */
export interface Anschluesse {
  bahnhof: string; von: string; bis: string; umstieg_min: number; fenster_min: number; geplant: number; gehalten: number; ausfall: number; ohne_daten: number;
  haeufig: Anschluss[]; wacklig: Anschluss[]; hinweise: string[];
}

export interface Prognosestufe { vor_min: number; halte: number; abw_min: number; genau1: number; genau3: number; neigung: number; ohne_vorhersage: number }
/** GET /karte/prognosen */
export interface Prognosen {
  tag: string; fahrten: number; gesamt: Prognosestufe[]; quellen: { name: string; stufen: Prognosestufe[] }[]; verkehr: { name: string; stufen: Prognosestufe[] }[];
}

/** Ein Weg als Google-Linie. tempo: Meter und km/h im Wechsel. */
export interface Kartenweg { punkte: string; art: string; tempo?: number[] }
export interface Kartenhalt { name: string; lon: number; lat: number }
/** Ein Abschnitt der Fahrt eines Fahrzeugs; von, nach und weg sind Schlüssel in halte und wege der Kachel. */
export interface Fahrzeugbein { von: string; nach: string; ab_soll: number; ab: number; an_soll: number; an: number; weg: string }
/** Was Kachel und Einzelheiten eines Fahrzeugs gemeinsam haben. verspaetung in Sekunden, null ohne gemeldete Zeiten. */
export interface Fahrzeugkopf {
  id: string; linie: string; nummer?: string; art: string; klasse: Fahrzeugklasse; ziel: string; betreiber: string; echtzeit: boolean; verspaetung: number | null;
  /** Neuere Server: Name für /linie/<Name>, der Zug wie an der Anzeige („ICE 556“), das Ziel ausgeschrieben. */
  linie_seite?: string; zug?: string; ziel_name?: string;
}
export interface Kartenfahrzeug extends Fahrzeugkopf { lon: number; lat: number; ende: boolean; beine: Fahrzeugbein[] }
export interface Kartenzelle { lon: number; lat: number; n: number; klassen: Partial<Record<Fahrzeugklasse, number>> }
/** GET /karte/fahrzeuge/{z}/{x}/{y} */
export interface Fahrzeugkachel {
  stand: number; naechster: number; takt_s: number; kachel: [number, number, number]; fahrzeuge: Kartenfahrzeug[]; zellen: Kartenzelle[];
  halte: Record<string, Kartenhalt>; wege: Record<string, Kartenweg>;
}

/** Ein Halt der gewählten Fahrt; an und ab null, wenn er entfällt. */
export interface Fahrzeughalt { id: string; name: string; lon: number; lat: number; an_soll: number; an: number | null; ab_soll: number; ab: number | null; status: string }
/** GET /karte/fahrzeug */
export interface Fahrzeugdetail extends Fahrzeugkopf { stand: number; naechster: number; ausgefallen: boolean; halte: Fahrzeughalt[]; wege: Kartenweg[] | null }

/** GET /kartengrund/stand.json (deploy/karte/kartengrund.sh im Server) */
export interface Kartengrund { datei: string; stand: string; basemap: string }

// ---------- Zug ----------

/** GET /zug, so weit die Seite es liest. zug: der Name wie an der Anzeige. ausfaelle: Halte, die an diesem Tag ausfielen. */
export interface Zugverlauf { name: string; zug?: string; tage: { tag: string; ausfaelle: number; fahrten: number; fahrten_ohne_echtzeit: number }[] }

// ---------- Reise ----------

/**
 * Wohin der Server eine Eingabe aufgelöst hat. gemeinde und auch erst ab orte-finden (Dezember 2026): auch nennt Bahnhöfe
 * anderer Städte, die ebenso heißen, für „Frankfurt“ etwa Frankfurt (Oder).
 */
export interface Reiseort { eingabe: string; name: string; lat: number; lon: number; herkunft: string; gemeinde?: string; auch?: { eingabe: string; name: string; gemeinde: string }[] }
/** Zeiten „07:42“; ist_* null ohne gemeldete Zeit. zug: „ICE 556“, wie an der Anzeige. ausfall: die Fahrt fiel aus oder hielt an von oder nach nicht. */
export interface Reiseabschnitt { linie: string; von: string; nach: string; soll_ab: string; soll_an: string; ist_ab: string | null; ist_an: string | null; ausfall: boolean; nummer?: string; zug?: string }
/**
 * Eine Abfahrtszeit an einem Tag. soll_min null: keine Verbindung im Plan; ist_min null: nicht angekommen, mit
 * ohne_echtzeit unbekannt. riss: der Halt, an dem der Plan riss.
 */
export interface Reisefahrt {
  tag: string; zug_ab?: string; linie?: string; zug?: string; nummer?: string; soll_min: number | null; ist_min: number | null; umstiege: number; gerissen: boolean; grund?: string;
  ohne_echtzeit?: boolean; abschnitte?: Reiseabschnitt[]; riss?: string;
}
export type Tagesart = "werktag" | "samstag" | "sonntag" | "alle";
/** Das Ergebnis von GET /reise/zeiten. stichprobe: zwischen den Abfahrten, eine alle raster_min Minuten, fahren weitere. */
export interface Reisezeiten {
  von: Reiseort; nach: Reiseort; tage: string[] | null; tagesart: Tagesart; raster_min: number; stichprobe?: boolean; abfahrten: { ab: string; fahrten: Reisefahrt[] }[]; fahrplan: string; hinweise: string[];
}
/** Ein Schritt der laufenden Rechnung. */
export interface Reiseschritt { schritt: string; tag?: string; anteil: number; tag_anteil: number; fertig: number; verbindungen?: number; tage?: string[]; abfahrten?: number }
/** Eine Zeile von GET /reise/zeiten mit fortschritt=1 (NDJSON). */
export type Reisezeile = Reiseschritt | { ergebnis: Reisezeiten } | Fehlerantwort | { weiter: number; auftrag: string };

export interface Reisehalt { id: string; name: string; lat: number; lon: number }
export interface Haltzeit extends Reisehalt {
  soll_an?: string; soll_ab?: string; ist_an?: string; ist_ab?: string; geschaetzt?: boolean; ausgelassen?: boolean; gleis?: string; gleis_ist?: string;
}
/** Ein Stück der Reise. art "fahrt" trägt Linie und Halte, alles andere ist ein Weg. */
export interface Reisestueck {
  art: string; von?: Reisehalt; nach?: Reisehalt; ab: string; an: string; dauer_min: number; linie?: string; verkehrsmittel?: string; richtung?: string; nummer?: string; zug?: string;
  betreiber?: string; fahrt_id?: string; betriebstag?: string; soll_ab?: string; soll_an?: string; echtzeit: boolean; ausgefallen?: boolean;
  meldungen?: { art: string; kopf: string; text?: string; beginn?: string; ende?: string }[]; halte?: Haltzeit[];
}
export interface Reisefassung {
  erreicht: boolean; ankunft?: string; dauer_min: number; gegen_soll_min?: number; umstiege: number; abschnitte: Reisestueck[];
  /** art etwa „zug_kam_nicht“ oder „halt_ausgelassen“ */
  ereignisse?: { zeit: string; art: string; text: string; halt?: Reisehalt; linie?: string }[]; neuplanungen?: number; verpasste_anschluesse?: number; letzter_halt?: Reisehalt;
}
/** GET /reise/einzeln: die Reise nach Plan, mit dem Wissen der jeweiligen Minute und im Rückblick. */
export interface Reise {
  von: Reiseort; nach: Reiseort; abfahrt: string; betriebstag: string; fahrplan: string; soll: Reisefassung; realistisch: Reisefassung; rueckblickend: Reisefassung;
  ohne_echtzeit_prozent: number; hinweise: string[] | null;
}

// ---------- Zusammenhänge ----------

export type Vergleichsfrage = "regen" | "sturm" | "frost" | "schnee" | "spiel" | "ferien" | "feiertag";
/** Anteil zu später Halte mit und ohne Ereignis in Prozent; der Unterschied liegt mit 95 % Sicherheit zwischen von und bis. */
export interface Vergleich { mit: number; ohne: number; unterschied: number; von: number; bis: number; tage: number; vergleichstage: number }
/** wert: Stufe des Regens (1 bis 5), Stunde zum Anpfiff (-4 bis 5), Entfernung zum Stadion (ab km) oder Uhrzeit (drei Stunden ab). */
export interface Vergleichsteil extends Vergleich { name?: string; wert: number }
export interface Aussage extends Vergleich {
  frage: Vergleichsfrage; art: "bus" | "stadtbahn" | "sbahn" | "zug"; grundlage: string; haelften: Vergleich[];
  teile?: Partial<Record<"staerke" | "stunde" | "entfernung" | "tageszeit", Vergleichsteil[]>>; quellen: { name: string; lizenz: string; bedingungen?: string }[];
}
/** GET /muster/zusammenhaenge: nur Aussagen, die der Server geprüft hat. Solange keine gerechnet ist, 404. */
export interface Zusammenhaenge { stand: string; von: string; bis: string; toleranz_min: number; aussagen: Aussage[] }

// ---------- Öffentliche API: /api/v1 (Seite /api) ----------

/** GET /api/v1/openapi.json, was die Seite daraus liest. x-…: eigene Felder des Servers für diese Seite. */
export interface OpenAPI {
  info: { "x-grenzen": string };
  paths: Record<string, { get: {
    operationId: string; summary: string; description: string; "x-beispiel": string; "x-reihenfolge": number;
    parameters: { name: string; required: boolean; description: string; schema: { enum?: string[]; default?: string | number } }[];
    responses: { "200": { content: { "application/json": { example?: Record<string, unknown> } } } };
  } }>;
}
export interface ApiQuelle { name: string; inhalt: string; lizenz: string; lizenz_url?: string; nennung?: string; url: string; stand: string | null }
/** GET /api/v1/daten, was die Seite daraus liest. */
export interface ApiDaten { von: string; bis: string; nennung: string; quellen: ApiQuelle[] }

// ---------- Adressen ----------

/** Zu jeder Adresse des Servers, die die Seite fragt, ihre Antwort. */
export interface Antworten {
  "/start/zahlen": Startzahlen;
  "/start/live": Livestand;
  "/erkunden/verzeichnis": Verzeichnis;
  "/erkunden/abfrage": Erkundet;
  /** CSV mit Kopfzeile */
  "/erkunden/pivot": string;
  "/erkunden/karte": { bahnhoefe: Kartenbahnhof[]; grenze: number };
  "/erkunden/orte": { orte: Ort[]; grenze: number };
  "/erkunden/linien": { zeilen: Listenzeile[]; gekappt: boolean; grenze: number };
  "/erkunden/verbindungen": Verbindungen;
  "/editor/werte": { werte: Wert[] };
  /** Fehlt bei älteren Servern (404). */
  "/orte/aehnlich": { orte: AehnlicherOrt[] };
  "/editor/abfrage": Abfrageantwort;
  "/muster/ursachen": Ursachen;
  "/muster/entstehung": Entstehung[];
  "/muster/gleiswechsel": Gleiswechsel;
  "/muster/anlagen": Anlagen;
  "/muster/anlagen/uebersicht": Anlagenuebersicht;
  "/muster/bahnsteige": Bahnsteige;
  "/muster/puffer": Puffer;
  "/muster/linienverlauf": Linienverlauf;
  "/muster/zahlen": Zahlen;
  "/muster/zusammenhang": Zusammenhang;
  "/muster/zusammenhaenge": Zusammenhaenge;
  "/api/v1/openapi.json": OpenAPI;
  "/api/v1/daten": ApiDaten;
  "/karte/konfig": Kartenkonfig;
  "/karte/lage": Lage;
  "/karte/tafel": Tafel;
  "/karte/anschluesse": Anschluesse;
  "/karte/prognosen": Prognosen;
  "/karte/fahrzeug": Fahrzeugdetail;
  "/karte/suche": Kartensuche;
  "/karte/linie": Kartenlinie;
  "/karte/linie/fahrzeuge": Fahrzeugkachel;
  "/karte/aufzuege": { anlagen: Aufzug[] };
  "/karte/warnungen": { warnungen: { type: "FeatureCollection"; features: { type: "Feature"; geometry: GeoJSON.Geometry; properties: Warnung }[] }; hinweise: string[] | null };
  "/karte/warnung": Warntext;
  "/karte/baustelle": { type: "FeatureCollection"; features: { type: "Feature"; geometry: GeoJSON.Geometry; properties: { titel?: string; untertitel?: string; text?: string; beginn?: string; gesperrt?: boolean } }[] };
  "/zug": Zugverlauf;
  /** NDJSON als Text; ein Abschnitt aus einer einzigen Zeile ist schon gelesen */
  "/reise/zeiten": string | Reisezeile;
  "/reise/einzeln": Reise;
}

type Pfad = keyof Antworten;
/** Antworten je Kachel, unter ihrer Adresse ohne z/x/y. */
interface Kacheln {
  "/karte/fahrzeuge": Fahrzeugkachel;
  "/karte/halte": { halte: Kachelhalt[] };
  "/karte/ausfaelle": { halte: Kachelausfall[] };
  "/karte/baustellen": { baustellen: Kachelbaustelle[] };
  "/karte/leihen": { fahrzeuge: Leihfahrzeug[] };
}
type Kacheladresse = { [K in keyof Kacheln]: `${K}/${number}/${number}/${number}` | (K extends "/karte/fahrzeuge" ? `${K}/${string}` : never) }[keyof Kacheln];
type KachelVon<A> = { [K in keyof Kacheln]: A extends `${K}/${string}` ? Kacheln[K] : never }[keyof Kacheln];

/** Eine Adresse des Servers, mit oder ohne Angaben hinter dem Fragezeichen. */
export type Adresse = Pfad | `${Pfad}?${string}` | Kacheladresse;

/** Die Antwort zu einer Adresse: AntwortAuf<"/karte/tafel?bahnhof=…"> ist Tafel. */
export type AntwortAuf<A extends Adresse> =
  A extends Kacheladresse ? KachelVon<A>
    : A extends `${infer P}?${string}` ? (P extends Pfad ? Antworten[P] : never)
      : A extends Pfad ? Antworten[A] : never;
