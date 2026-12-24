// Typen, die mehrere Seiten teilen. Was der Server antwortet, steht in antworten.ts.

import type { Balkenzeile, Stufe } from "@oepnvnet/style";

/** Ein Satz in Stücken: der Text und ob er fett steht. */
export type Stueck = [text: string, fett?: boolean];

/** Ein Satz in Stücken, manche in der Farbe ihrer Stufe. */
export type Stufenstueck = [text: string, stufe?: Stufe | ""];

/** Eine Überschrift, deren Zahl ihre Farbe bekommt. von: die Zahl für die zehn Punkte. */
export interface Kopfsatz { vorne: string; zahl: string; hinten: string; stufe: Stufe | "" }

/** Eine Zeile der Balkenliste, die immer einen Wert hat. */
export type Zeile = Balkenzeile & { wert: number };

/** Der Fehler von hole(): status 0 ohne Antwort; nochmal, wenn ein zweiter Versuch gleich helfen kann. */
export interface Serverfehler extends Error { status: number; nochmal: boolean }
