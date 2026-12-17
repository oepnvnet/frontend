// Ausschnitte aus echten Antworten von oepnv.net für den 16. Dezember 2026, Toleranz 5 und 15 Minuten.

/** POST /erkunden/pivot, dimensionen ["stunde"], toleranz_min 5 */
export const PIVOT_5 = `Stunde,Halte,Halte mit Echtzeit,pünktlich,gefahren,ausgefallen,Pünktlichkeit %,Verspätung min,Ausfallquote %
16 Uhr,1080353,881933,748483,877399,4534,84.87,2.78,0.51
13 Uhr,1201318,985596,879370,979356,6240,89.22,2.19,0.63
18 Uhr,883404,725143,653735,720980,4163,90.15,2.12,0.57
20 Uhr,582520,471797,449345,468827,2970,95.24,1.28,0.63
06 Uhr,1003367,825470,794263,821024,4446,96.22,1.02,0.54
03 Uhr,16686,15825,15393,15796,29,97.27,0.77,0.18
08 Uhr,975972,807308,726186,803536,3772,89.95,2.09,0.47
10 Uhr,839609,682148,641010,678983,3165,93.97,1.56,0.46
15 Uhr,1074141,881406,768546,876832,4574,87.20,2.48,0.52
00 Uhr,12687,7267,6765,7230,37,93.09,1.34,0.51
05 Uhr,530187,437576,423396,435099,2477,96.76,0.92,0.57
23 Uhr,166747,129197,124195,128406,791,96.13,1.08,0.61
11 Uhr,895616,727725,682450,723862,3863,93.78,1.60,0.53
14 Uhr,1045226,860275,770353,855166,5109,89.55,2.18,0.59
01 Uhr,8673,6314,5679,6303,11,89.94,1.92,0.17
22 Uhr,352319,277685,265960,276022,1663,95.78,1.09,0.60
04 Uhr,134376,117623,114126,117071,552,97.03,0.84,0.47
17 Uhr,972522,794599,679213,790465,4134,85.48,2.77,0.52
19 Uhr,750207,612009,575925,608467,3542,94.10,1.52,0.58
12 Uhr,1015546,833618,772251,828690,4928,92.64,1.73,0.59
07 Uhr,1274239,1053344,951166,1048012,5332,90.30,2.01,0.51
21 Uhr,433181,342907,326988,340886,2021,95.36,1.25,0.59
09 Uhr,872448,711470,666083,708172,3298,93.62,1.64,0.46
02 Uhr,3871,3320,3037,3310,10,91.48,1.33,0.30

`;

/** Dasselbe mit toleranz_min 15 */
export const PIVOT_15 = `Stunde,Halte,Halte mit Echtzeit,pünktlich,gefahren,ausgefallen,Pünktlichkeit %,Verspätung min,Ausfallquote %
16 Uhr,1080353,881933,856435,877399,4534,97.11,2.78,0.51
13 Uhr,1201318,985596,963794,979356,6240,97.79,2.19,0.63
18 Uhr,883404,725143,707398,720980,4163,97.55,2.12,0.57
20 Uhr,582520,471797,462926,468827,2970,98.12,1.28,0.63
06 Uhr,1003367,825470,812432,821024,4446,98.42,1.02,0.54
03 Uhr,16686,15825,15638,15796,29,98.82,0.77,0.18
08 Uhr,975972,807308,790520,803536,3772,97.92,2.09,0.47
10 Uhr,839609,682148,669849,678983,3165,98.20,1.56,0.46
15 Uhr,1074141,881406,859189,876832,4574,97.48,2.48,0.52
00 Uhr,12687,7267,7093,7230,37,97.61,1.34,0.51
05 Uhr,530187,437576,431123,435099,2477,98.53,0.92,0.57
23 Uhr,166747,129197,127160,128406,791,98.42,1.08,0.61
11 Uhr,895616,727725,715028,723862,3863,98.26,1.60,0.53
14 Uhr,1045226,860275,840020,855166,5109,97.65,2.18,0.59
01 Uhr,8673,6314,6128,6303,11,97.05,1.92,0.17
22 Uhr,352319,277685,273003,276022,1663,98.31,1.09,0.60
04 Uhr,134376,117623,115956,117071,552,98.58,0.84,0.47
17 Uhr,972522,794599,770617,790465,4134,96.98,2.77,0.52
19 Uhr,750207,612009,599061,608467,3542,97.88,1.52,0.58
12 Uhr,1015546,833618,818097,828690,4928,98.14,1.73,0.59
07 Uhr,1274239,1053344,1033923,1048012,5332,98.16,2.01,0.51
21 Uhr,433181,342907,336633,340886,2021,98.17,1.25,0.59
09 Uhr,872448,711470,697700,708172,3298,98.06,1.64,0.46
02 Uhr,3871,3320,3257,3310,10,98.10,1.33,0.30

`;

/** POST /erkunden/orte: die zwölf Orte mit den meisten Halten, dazu zwei mit weniger als 80 Prozent */
export const ORTE = {
  grenze: 400,
  orte: [
    {"name":"Berlin","bahnhof":"S+U Berlin Hauptbahnhof","lat":52.525604,"lon":13.369075,"puenktlichkeit":94.2,"mittel":1,"ausfall":0.3,"halte":942571,"mit_echtzeit":936597},
    {"name":"Hamburg","bahnhof":"Hamburg Hbf","lat":53.55281,"lon":10.007921,"puenktlichkeit":93.7,"mittel":1.6,"ausfall":0.6,"halte":463532,"mit_echtzeit":459317},
    {"name":"München","bahnhof":"Karlsplatz (Stachus)","lat":48.139503,"lon":11.566133,"puenktlichkeit":91,"mittel":1.4,"ausfall":0.7,"halte":378955,"mit_echtzeit":377896},
    {"name":"Frankfurt am Main","bahnhof":"Frankfurt (Main) Hauptbahnhof","lat":50.10668,"lon":8.662828,"puenktlichkeit":94,"mittel":1.4,"ausfall":0.4,"halte":240884,"mit_echtzeit":229390},
    {"name":"Köln","bahnhof":"Köln Hbf","lat":50.94303,"lon":6.958729,"puenktlichkeit":83.5,"mittel":5.2,"ausfall":1.3,"halte":198095,"mit_echtzeit":183477},
    {"name":"Dresden","bahnhof":"Dresden Prager Straße","lat":51.047153,"lon":13.737352,"puenktlichkeit":93,"mittel":1.4,"ausfall":0.6,"halte":196798,"mit_echtzeit":194646},
    {"name":"Düsseldorf","bahnhof":"Düsseldorf Hbf","lat":51.220253,"lon":6.792997,"puenktlichkeit":86.5,"mittel":2.4,"ausfall":1.7,"halte":194616,"mit_echtzeit":188714},
    {"name":"Leipzig","bahnhof":"Leipzig, Hauptbahnhof (Tram/Bus)","lat":51.3437,"lon":12.380932,"puenktlichkeit":91.5,"mittel":1.7,"ausfall":0.5,"halte":165458,"mit_echtzeit":157960},
    {"name":"Stuttgart","bahnhof":"Charlottenplatz","lat":48.776276,"lon":9.182911,"puenktlichkeit":93.5,"mittel":1.7,"ausfall":1,"halte":159629,"mit_echtzeit":157386},
    {"name":"Dortmund","bahnhof":"Dortmund Hbf","lat":51.517197,"lon":7.459475,"puenktlichkeit":91.8,"mittel":1.7,"ausfall":0.1,"halte":156167,"mit_echtzeit":149598},
    {"name":"Bremen","bahnhof":"Bremen Herdentor","lat":53.079735,"lon":8.81024,"puenktlichkeit":93.5,"mittel":1.6,"ausfall":0.5,"halte":151051,"mit_echtzeit":148241},
    {"name":"Nürnberg","bahnhof":"Nürnberg Plärrer","lat":49.448086,"lon":11.064801,"puenktlichkeit":96.4,"mittel":1,"ausfall":0.3,"halte":149279,"mit_echtzeit":149249},
    {"name":"Ulm","bahnhof":"Ulm Steinerne Brücke","lat":48.397175,"lon":9.988763,"puenktlichkeit":40.7,"mittel":12.9,"ausfall":1.4,"halte":39579,"mit_echtzeit":38217},
    {"name":"Bad Kreuznach","bahnhof":"Bad Kreuznach, Bahnhof","lat":49.842373,"lon":7.86466,"puenktlichkeit":77.5,"mittel":3.7,"ausfall":0,"halte":13199,"mit_echtzeit":632},
  ],
};
