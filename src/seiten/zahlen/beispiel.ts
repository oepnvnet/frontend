// Ausschnitte aus echten Antworten von oepnv.net vom 17. Dezember 2026, für den 16. Dezember. Gekürzt, Zahlen unverändert
// (nur Prozente der Zusammenhänge auf zwei Stellen gerundet).

import type { Gattungszahlen, Tageszahlen } from "../../lib/antworten.ts";

/** GET /start/zahlen, ohne die meisten Tabellen und ohne Gattungen je Tag */
export const STAND = {"stand":"2026-12-17T03:01:30.67285995+01:00","aufzeichnung_ab":"2026-10-06T02:09:03.831+02:00","tabellen":[{"name":"echtzeit_aenderung","zeilen":1242600931,"bytes":13739772156},{"name":"ankunft","zeilen":1051629044,"bytes":6580150186}],"zeilen_gesamt":4232459987,"zeilen_je_s":536.1811286958921,"toleranz_min":5,"fahrplan":{"version":"delfi_original_gtfs bf24126e783ea339","fahrten":3637513,"halte":548970,"ohne_sollzeiten":2437},"alter_s":1442.630353964};

/** GET /start/live, ohne Tabellen */
export const LIVE = {"zeit":"2026-12-17T03:26:41.397531337+01:00","zeilen_gesamt":4232717841,"zeilen_je_s":118.83529482334797,"fenster_s":181.999800919};

/** GET /muster/zahlen?tag=2026-12-16: die Gattungen */
export const GATTUNGEN: Partial<Gattungszahlen>[] = [
  {"gattung":"ICE","bereich":"Fernverkehr","fahrten":589,"halte":5812,"mit_echtzeit":5722,"puenktlichkeit":69.2,"mittel":6.4,"verspaetet":1606,"ausgefallen":35},
  {"gattung":"IC","bereich":"Fernverkehr","fahrten":226,"halte":2051,"mit_echtzeit":1394,"puenktlichkeit":63.7,"mittel":8,"verspaetet":473,"ausgefallen":15},
  {"gattung":"EC","bereich":"Fernverkehr","fahrten":177,"halte":1042,"mit_echtzeit":929,"puenktlichkeit":73.6,"mittel":6.6,"verspaetet":244,"ausgefallen":1},
  {"gattung":"Railjet","bereich":"Fernverkehr","fahrten":149,"halte":927,"mit_echtzeit":731,"puenktlichkeit":64,"mittel":9.7,"verspaetet":251,"ausgefallen":5},
  {"gattung":"Nachtzug","bereich":"Fernverkehr","fahrten":15,"halte":61,"mit_echtzeit":51,"puenktlichkeit":90.2,"mittel":8.4,"verspaetet":3,"ausgefallen":1},
  {"gattung":"FlixTrain","bereich":"Fernverkehr","fahrten":13,"halte":145,"mit_echtzeit":133,"puenktlichkeit":100,"mittel":-0.1,"verspaetet":0,"ausgefallen":0},
  {"gattung":"Fernzug sonstige","bereich":"Fernverkehr","fahrten":238,"halte":1880,"mit_echtzeit":1697,"puenktlichkeit":72.8,"mittel":6.2,"verspaetet":436,"ausgefallen":10},
  {"gattung":"S-Bahn","bereich":"Nahverkehr","fahrten":16174,"halte":310728,"mit_echtzeit":294513,"puenktlichkeit":86.1,"mittel":2.5,"verspaetet":36062,"ausgefallen":782},
  {"gattung":"RE","bereich":"Nahverkehr","fahrten":7292,"halte":91193,"mit_echtzeit":89013,"puenktlichkeit":75.6,"mittel":4.6,"verspaetet":20470,"ausgefallen":384},
  {"gattung":"RB","bereich":"Nahverkehr","fahrten":15850,"halte":180471,"mit_echtzeit":176231,"puenktlichkeit":85.7,"mittel":2.6,"verspaetet":24235,"ausgefallen":305},
  {"gattung":"Regionalzug sonstige","bereich":"Nahverkehr","fahrten":2527,"halte":28366,"mit_echtzeit":12816,"puenktlichkeit":92.9,"mittel":1.2,"verspaetet":896,"ausgefallen":6},
  {"gattung":"U-Bahn","bereich":"Nahverkehr","fahrten":23161,"halte":520056,"mit_echtzeit":505286,"puenktlichkeit":92.6,"mittel":1.6,"verspaetet":32818,"ausgefallen":475},
  {"gattung":"Straßenbahn","bereich":"Nahverkehr","fahrten":60162,"halte":1401250,"mit_echtzeit":1342308,"puenktlichkeit":92.4,"mittel":1.8,"verspaetet":82563,"ausgefallen":2000},
  {"gattung":"Fernbus","bereich":"Fernverkehr","fahrten":250,"halte":1878,"mit_echtzeit":12,"puenktlichkeit":100,"mittel":-0.1,"verspaetet":0,"ausgefallen":0},
  {"gattung":"Bus","bereich":"Nahverkehr","fahrten":677836,"halte":13685404,"mit_echtzeit":10856267,"puenktlichkeit":91.5,"mittel":1.8,"verspaetet":878880,"ausgefallen":10139},
  {"gattung":"Fähre","bereich":"Nahverkehr","fahrten":3328,"halte":7786,"mit_echtzeit":3267,"puenktlichkeit":98.1,"mittel":0.5,"verspaetet":61,"ausgefallen":0},
  {"gattung":"Seilbahn und Sonstige","bereich":"Nahverkehr","fahrten":799,"halte":10616,"mit_echtzeit":1718,"puenktlichkeit":98.5,"mittel":0.3,"verspaetet":25,"ausgefallen":0},
];

// Dieselbe Antwort: die Tage davor als [tag, fahrten, halte, mit_echtzeit, puenktlichkeit, mittel, ausgefallen]
const TAGE_KURZ: [string, number, number, number, number, number, number][] = [
  ["2026-10-18",370991,7422921,1473979,95.4,1,2393],
  ["2026-10-19",803330,15981943,12582041,91.6,1.7,21388],
  ["2026-10-20",805230,15975789,12632731,91.4,1.8,16251],
  ["2026-10-21",803858,15945352,13104070,91.4,1.8,19543],
  ["2026-10-22",805243,15978982,13136622,91.3,1.9,21446],
  ["2026-10-23",812496,16139870,13247134,91.9,1.8,20928],
  ["2026-10-24",521231,10657969,8632878,93.2,1.7,13212],
  ["2026-10-25",372049,7387956,5926827,94.8,1.3,9229],
  ["2026-10-26",831195,16378604,13016073,91.3,1.8,22634],
  ["2026-10-27",833693,16425423,13585713,90.4,2,20925],
  ["2026-10-28",832951,16393930,13763002,91.2,1.9,20559],
  ["2026-10-29",833994,16425117,13594976,90.3,2,20400],
  ["2026-10-30",837214,16567589,13824564,90,2.1,20506],
  ["2026-10-31",480356,9819242,8016499,92.6,1.6,15046],
  ["2026-11-01",366338,7413643,6014979,95.2,1.2,8302],
  ["2026-11-02",852817,16822233,13569806,89.5,2.1,23914],
  ["2026-11-03",855731,16830093,13889913,89.7,2.1,21138],
  ["2026-11-04",856051,16817673,13844589,90.5,2,21120],
  ["2026-11-05",856579,16843879,14032139,89.4,2.3,21961],
  ["2026-11-06",861115,17005107,14141512,90.8,2,22063],
  ["2026-11-07",514135,10658384,8798936,93.2,1.6,12614],
  ["2026-11-08",366279,7424645,5599671,95.4,1.1,8267],
  ["2026-11-09",870085,17056150,6478720,91.6,1.8,17658],
  ["2026-11-10",871116,17082364,14240060,89.3,2.2,21671],
  ["2026-11-11",870359,17057746,13979760,90.3,2,22319],
  ["2026-11-12",871955,17093216,13739348,89.8,2.1,21826],
  ["2026-11-13",875225,17217296,14319252,90.4,2,22225],
  ["2026-11-14",513651,10639606,8687948,93.3,1.6,12710],
  ["2026-11-15",367476,7424481,5544742,95.7,1.2,7972],
  ["2026-11-16",870844,17064655,6273156,90.2,2,17794],
  ["2026-11-17",869411,17071207,13499243,89.2,2.2,15875],
  ["2026-11-18",827179,16305681,13500500,90.3,2,21146],
  ["2026-11-19",869000,17065703,14143942,89.2,2.2,22216],
  ["2026-11-20",872642,17206997,14317102,89.8,2.1,23290],
  ["2026-11-21",508487,10643477,8277467,93.2,1.5,11795],
  ["2026-11-22",362344,7415965,4458325,95.8,1,4807],
  ["2026-11-23",867589,17067345,14164665,90.2,2,19906],
  ["2026-11-24",867377,17078120,14263690,89.3,2.1,19683],
  ["2026-11-25",866123,17050969,14194494,90.4,2,21194],
  ["2026-11-26",867377,17082902,14137818,89.4,2.2,22068],
  ["2026-11-27",870245,17210397,14037133,89.9,2,20546],
  ["2026-11-28",507816,10672312,8206962,92.2,1.7,12877],
  ["2026-11-29",362619,7442904,5718023,95.6,1.1,5143],
  ["2026-11-30",863581,17065318,14001617,89.6,2.1,18435],
  ["2026-12-01",861267,17049379,14089856,88.9,2.2,21057],
  ["2026-12-02",861303,17036321,14129661,90.7,2,19837],
  ["2026-12-03",862018,17067037,14133357,89.4,2.1,18888],
  ["2026-12-04",864431,17194835,14211119,90.5,2,18031],
  ["2026-12-05",506971,10683411,8299702,92.8,1.7,10633],
  ["2026-12-06",361396,7454425,5914260,95.4,1.2,6150],
  ["2026-12-07",862240,17081728,14258724,91,1.9,17186],
  ["2026-12-08",861846,17094261,14257034,89.5,2.1,18733],
  ["2026-12-09",861627,17073655,14151694,89.7,2.1,18166],
  ["2026-12-10",862594,17099601,14084268,89.3,2.2,17879],
  ["2026-12-11",865207,17229731,14139491,90.7,1.9,18049],
  ["2026-12-12",504545,10727399,8190522,92.7,1.7,10948],
  ["2026-12-13",340912,7262112,5588654,95,1.3,5783],
  ["2026-12-14",819100,16481058,13318322,90.4,2,15028],
  ["2026-12-15",819290,16494795,13358643,90.2,2,15613],
  ["2026-12-16",808786,16249666,13292088,91.3,1.9,14158],
];
export const TAGE: Tageszahlen[] = TAGE_KURZ.map(([tag, fahrten, halte, mit_echtzeit, puenktlichkeit, mittel, ausgefallen]) => ({ tag, fahrten, halte, mit_echtzeit, puenktlichkeit, mittel, ausgefallen }));

/** GET /muster/zahlen?tag=2026-12-16, wie es die Seite braucht */
export const ZAHLEN = { tag: "2026-12-16", toleranz_min: 5, gattungen: GATTUNGEN, tage: TAGE };

// GET /muster/zusammenhang?tag=2026-12-16: die Woche je Wochentag (1 Montag … 7 Sonntag) als [stunde, halte, puenktlich]
const WOCHE_KURZ: Record<number, [stunde: number, halte: number, puenktlich: number][]> = {
  1: [[0,1374199,97.17],[1,463188,97.35],[2,225698,97.99],[3,263747,98.04],[4,1264743,97.13],[5,4867834,96.39],[6,9087726,95.89],[7,11384732,89.08],[8,8950119,88.48],[9,8014254,93.02],[10,7715583,93.85],[11,8180094,93.5],[12,9225368,93.01],[13,10775793,90.2],[14,9484146,90.11],[15,9760410,86.92],[16,9882875,82.75],[17,8976121,84.92],[18,8161881,90.78],[19,6880386,94.35],[20,5327275,95.39],[21,3959848,95.77],[22,3271018,96.47],[23,2533297,96.81]],
  2: [[0,1457660,97.21],[1,475109,97.39],[2,225935,98.33],[3,261307,98.47],[4,1262340,97.27],[5,4867088,96.72],[6,9087763,96.1],[7,11382146,88.75],[8,8957578,86.9],[9,8021507,92.07],[10,7721143,93.45],[11,8186606,93.23],[12,9238126,92.66],[13,10812943,89.37],[14,9516432,89.07],[15,9741658,86.27],[16,9879848,81.82],[17,8999847,82.67],[18,8162748,88.36],[19,6881624,92.98],[20,5329423,94.69],[21,3962110,95.34],[22,3272004,95.89],[23,2535789,96.07]],
  3: [[0,1460814,96.49],[1,477708,96.61],[2,227817,97.48],[3,262306,97.72],[4,1254767,97.23],[5,4834846,96.6],[6,9012650,96.03],[7,11279000,89.45],[8,8910604,88.23],[9,7987041,92.9],[10,7696264,93.92],[11,8152696,93.69],[12,9178404,92.84],[13,10685247,89.74],[14,9413916,90.03],[15,9675613,88.17],[16,9795256,85.11],[17,8911091,85.46],[18,8131171,89.67],[19,6865961,93.33],[20,5321748,94.76],[21,3957732,95.25],[22,3268784,95.84],[23,2519324,96.05]],
  4: [[0,1331933,96.55],[1,423664,96.66],[2,201561,97.62],[3,232441,98.16],[4,1124678,97.2],[5,4338757,96.68],[6,8089289,96.22],[7,10113005,90.17],[8,7982990,89.1],[9,7153120,93.07],[10,6886181,93.77],[11,7296160,93.45],[12,8221388,92.53],[13,9583855,89.43],[14,8466554,88.89],[15,8723772,85.19],[16,8833772,80.7],[17,8030243,82],[18,7283775,87.72],[19,6134662,92.59],[20,4749395,94.6],[21,3532230,95.04],[22,2917393,95.54],[23,2259717,95.84]],
  5: [[0,1301489,96.39],[1,425389,96.52],[2,201948,97.57],[3,232823,97.67],[4,1125547,97.14],[5,4340609,96.63],[6,8090983,96.29],[7,10113700,91.83],[8,7982986,92.68],[9,7153800,94.85],[10,6890933,94.41],[11,7314151,92.83],[12,8256827,89.97],[13,9626572,83.29],[14,8445790,84.68],[15,8463753,86.91],[16,8528924,88.74],[17,7957193,88.96],[18,7280154,90.44],[19,6140800,92.82],[20,4768407,94.14],[21,3573149,94.25],[22,3005408,94.47],[23,2427110,94.57]],
  6: [[0,1600812,95.21],[1,858370,95.2],[2,649713,94.97],[3,573638,95.56],[4,674400,96],[5,1451291,96.47],[6,2514980,96.79],[7,3493452,96.91],[8,4323702,96.81],[9,4946831,96.47],[10,5194896,95.89],[11,5280049,95.03],[12,5315373,93.96],[13,5311991,92.97],[14,5225164,92.01],[15,5090438,91.51],[16,5028746,91.21],[17,4944388,89.67],[18,4721255,90.09],[19,4381906,91.94],[20,3829935,93.46],[21,3203067,94.32],[22,2840708,94.41],[23,2406337,94.55]],
  7: [[0,1617865,94.72],[1,892775,93.83],[2,749493,89.92],[3,588757,92.98],[4,604254,95.18],[5,848704,96.45],[6,1198895,96.69],[7,1839884,96.87],[8,2701028,96.88],[9,3418959,96.99],[10,3772008,96.86],[11,3950967,96.7],[12,4113015,96.47],[13,4239372,96.04],[14,4292385,95.44],[15,4279867,95.1],[16,4315337,94.83],[17,4299615,93.91],[18,4185637,94.33],[19,3905583,95.38],[20,3496417,96.11],[21,3129292,96.56],[22,2773900,96.91],[23,2266022,97.02]],
};
export const WOCHE = Object.entries(WOCHE_KURZ).flatMap(([wt, zellen]) => zellen.map(([stunde, halte, puenktlich]) => ({ wochentag: Number(wt), stunde, halte, puenktlich })));

/** Dieselbe Antwort, gekürzt */
export const ZUSAMMENHANG = {
  von: "2026-10-18", bis: "2026-12-16", toleranz_min: 5,
  ereignisse: [
    {"wert":"keine Warnung","halte":687229859,"puenktlich":91.52,"mittel":1.9,"ausfall":0.73},
    {"wert":"FROST","halte":84316281,"puenktlich":91.84,"mittel":1.9,"ausfall":0.58},
    {"wert":"WINDBÖEN","halte":33411293,"puenktlich":90.69,"mittel":2.17,"ausfall":0.65},
    {"wert":"GLÄTTE","halte":19456064,"puenktlich":91.52,"mittel":1.93,"ausfall":0.53},
    {"wert":"STURMBÖEN","halte":13346894,"puenktlich":89.24,"mittel":2.43,"ausfall":0.66},
    {"wert":"NEBEL","halte":12367011,"puenktlich":92.37,"mittel":1.85,"ausfall":0.58},
    {"wert":"DAUERREGEN","halte":7980604,"puenktlich":90.88,"mittel":2,"ausfall":0.56},
    {"wert":"MARKANTE GLÄTTE","halte":5044334,"puenktlich":91.2,"mittel":2,"ausfall":0.54},
    {"wert":"LEICHTER SCHNEEFALL","halte":2058999,"puenktlich":88.43,"mittel":2.52,"ausfall":0.45},
    {"wert":"ERGIEBIGER DAUERREGEN","halte":1373851,"puenktlich":86.41,"mittel":2.92,"ausfall":0.3},
    {"wert":"STARKES GEWITTER","halte":472984,"puenktlich":90.3,"mittel":2.16,"ausfall":0.81},
    {"wert":"SCHWERE STURMBÖEN","halte":442574,"puenktlich":93.19,"mittel":1.61,"ausfall":0.61},
    {"wert":"GLATTEIS","halte":424040,"puenktlich":87.33,"mittel":2.66,"ausfall":0.45},
    {"wert":"SCHNEEFALL","halte":352697,"puenktlich":82.86,"mittel":3.75,"ausfall":0.54},
    {"wert":"GEWITTER","halte":72305,"puenktlich":89.67,"mittel":2.14,"ausfall":0.78},
    {"wert":"ORKANARTIGE BÖEN","halte":65760,"puenktlich":92.12,"mittel":1.67,"ausfall":0.31},
    {"wert":"STARKER SCHNEEFALL","halte":24111,"puenktlich":94.29,"mittel":1.39,"ausfall":0.32},
    {"wert":"ORKANBÖEN","halte":10621,"puenktlich":94.2,"mittel":1.63,"ausfall":3.31},
  ],
  schwere: [
    {"wert":"keine Warnung","halte":687229859,"puenktlich":91.52,"mittel":1.9,"ausfall":0.73},
    {"wert":"Minor","halte":151681953,"puenktlich":91.55,"mittel":1.96,"ausfall":0.58},
    {"wert":"Moderate","halte":27640087,"puenktlich":90.08,"mittel":2.22,"ausfall":0.61},
    {"wert":"Severe","halte":1898383,"puenktlich":86.96,"mittel":2.79,"ausfall":0.35},
  ],
  tagesart: [
    {"wert":"Werktag, Schulzeit","halte":618695495,"puenktlich":90.48,"mittel":2.08,"ausfall":0.69},
    {"wert":"Werktag, Schulferien","halte":99238379,"puenktlich":93.2,"mittel":1.62,"ausfall":0.76},
    {"wert":"Samstag","halte":81787011,"puenktlich":93.58,"mittel":1.63,"ausfall":0.74},
    {"wert":"Sonntag","halte":62224690,"puenktlich":95.98,"mittel":1.16,"ausfall":0.56},
    {"wert":"Feiertag","halte":6504707,"puenktlich":95.24,"mittel":1.45,"ausfall":1.12},
  ],
  woche: WOCHE,
  tage_je: {"1":9,"2":9,"3":9,"4":8,"5":8,"6":8,"7":9},
};

/** GET /karte/prognosen?tag=2026-12-16, ohne Quellen und Verkehrsmittel */
export const PROGNOSEN = {"tag":"2026-12-16","fahrten":19479,"gesamt":[{"vor_min":30,"halte":124624,"abw_min":2.6,"genau1":53.2,"genau3":79.9,"neigung":-1.9,"ohne_vorhersage":8},{"vor_min":15,"halte":124624,"abw_min":2.3,"genau1":56.3,"genau3":83.6,"neigung":-1.5,"ohne_vorhersage":4.4},{"vor_min":5,"halte":124624,"abw_min":1.9,"genau1":61.7,"genau3":88.3,"neigung":-1,"ohne_vorhersage":2.5}]};

/** GET /muster/zahlen?tag=2026-12-16 vom zweiten Stapel (Server 0.10.0, 17. Dezember 2026): Gattungen mit Strecke, Längen und Drittel */
export const STRECKE = {
  gattungen: [
    {"gattung":"ICE","bereich":"Fernverkehr","fahrten":713,"halte":7289,"mit_echtzeit":7205,"puenktlichkeit":67.8,"mittel":6.4,"verspaetet":1985,"ausgefallen":52,"km_geplant":386039.1,"km_gefahren":369666.2,"fahrt_km_mittel":541.4,"fahrt_km_median":579.9,"halt_abstand_km":58.7,"tempo_kmh":115.7,"km_weg_anteil":99.5,"fahrten_mit_strecke":713},
    {"gattung":"IC","bereich":"Fernverkehr","fahrten":278,"halte":2490,"mit_echtzeit":1862,"puenktlichkeit":59.7,"mittel":8.7,"verspaetet":605,"ausgefallen":28,"km_geplant":60086.4,"km_gefahren":56508.5,"fahrt_km_mittel":216.1,"fahrt_km_median":166.2,"halt_abstand_km":27.16,"tempo_kmh":84.8,"km_weg_anteil":98.7,"fahrten_mit_strecke":278},
    {"gattung":"EC","bereich":"Fernverkehr","fahrten":169,"halte":1023,"mit_echtzeit":923,"puenktlichkeit":75.1,"mittel":6.9,"verspaetet":210,"ausgefallen":4,"km_geplant":34533.4,"km_gefahren":33245.4,"fahrt_km_mittel":204.3,"fahrt_km_median":137.8,"halt_abstand_km":40.44,"tempo_kmh":94.8,"km_weg_anteil":97.9,"fahrten_mit_strecke":169},
    {"gattung":"Railjet","bereich":"Fernverkehr","fahrten":160,"halte":1009,"mit_echtzeit":800,"puenktlichkeit":66.1,"mittel":9,"verspaetet":257,"ausgefallen":6,"km_geplant":39505.3,"km_gefahren":38962.8,"fahrt_km_mittel":246.9,"fahrt_km_median":155.3,"halt_abstand_km":46.53,"tempo_kmh":95.7,"km_weg_anteil":87.9,"fahrten_mit_strecke":160},
    {"gattung":"Nachtzug","bereich":"Fernverkehr","fahrten":33,"halte":150,"mit_echtzeit":146,"puenktlichkeit":74,"mittel":13,"verspaetet":35,"ausgefallen":1,"km_geplant":6617.2,"km_gefahren":6521,"fahrt_km_mittel":200.5,"fahrt_km_median":96.2,"halt_abstand_km":56.56,"tempo_kmh":68.6,"km_weg_anteil":77.9,"fahrten_mit_strecke":33},
    {"gattung":"FlixTrain","bereich":"Fernverkehr","fahrten":13,"halte":145,"mit_echtzeit":133,"puenktlichkeit":100,"mittel":-0.1,"verspaetet":0,"ausgefallen":0,"km_geplant":9574.1,"km_gefahren":9574.1,"fahrt_km_mittel":736.5,"fahrt_km_median":744.1,"halt_abstand_km":72.53,"tempo_kmh":111.7,"km_weg_anteil":90.8,"fahrten_mit_strecke":13},
    {"gattung":"Fernzug sonstige","bereich":"Fernverkehr","fahrten":169,"halte":1279,"mit_echtzeit":1087,"puenktlichkeit":65.4,"mittel":12.3,"verspaetet":313,"ausgefallen":12,"km_geplant":55519.1,"km_gefahren":51752.7,"fahrt_km_mittel":328.5,"fahrt_km_median":255.7,"halt_abstand_km":50.02,"tempo_kmh":94.2,"km_weg_anteil":96.2,"fahrten_mit_strecke":169},
    {"gattung":"S-Bahn","bereich":"Nahverkehr","fahrten":16598,"halte":318844,"mit_echtzeit":302248,"puenktlichkeit":86.3,"mittel":2.5,"verspaetet":36504,"ausgefallen":775,"km_geplant":677156.6,"km_gefahren":668040.2,"fahrt_km_mittel":40.8,"fahrt_km_median":36.9,"halt_abstand_km":2.24,"tempo_kmh":45.8,"km_weg_anteil":99.2,"fahrten_mit_strecke":16598},
    {"gattung":"RE","bereich":"Nahverkehr","fahrten":7485,"halte":94140,"mit_echtzeit":91855,"puenktlichkeit":75.6,"mittel":4.6,"verspaetet":21155,"ausgefallen":393,"km_geplant":805172,"km_gefahren":794533.5,"fahrt_km_mittel":107.6,"fahrt_km_median":93.4,"halt_abstand_km":9.29,"tempo_kmh":72,"km_weg_anteil":98.6,"fahrten_mit_strecke":7485},
    {"gattung":"RB","bereich":"Nahverkehr","fahrten":16028,"halte":182967,"mit_echtzeit":178714,"puenktlichkeit":85.6,"mittel":2.6,"verspaetet":24783,"ausgefallen":311,"km_geplant":758658.1,"km_gefahren":754286,"fahrt_km_mittel":47.3,"fahrt_km_median":39.3,"halt_abstand_km":4.54,"tempo_kmh":54.2,"km_weg_anteil":98.9,"fahrten_mit_strecke":16028},
    {"gattung":"Regionalzug sonstige","bereich":"Nahverkehr","fahrten":2541,"halte":28547,"mit_echtzeit":12930,"puenktlichkeit":93,"mittel":1.2,"verspaetet":896,"ausgefallen":7,"km_geplant":87549.9,"km_gefahren":87520.2,"fahrt_km_mittel":34.5,"fahrt_km_median":24.5,"halt_abstand_km":3.37,"tempo_kmh":43.1,"km_weg_anteil":97.9,"fahrten_mit_strecke":2541},
    {"gattung":"U-Bahn","bereich":"Nahverkehr","fahrten":23760,"halte":532002,"mit_echtzeit":517007,"puenktlichkeit":92.6,"mittel":1.6,"verspaetet":33368,"ausgefallen":506,"km_geplant":331234.9,"km_gefahren":327487.1,"fahrt_km_mittel":13.9,"fahrt_km_median":13.9,"halt_abstand_km":0.65,"tempo_kmh":25.6,"km_weg_anteil":96.4,"fahrten_mit_strecke":23760},
    {"gattung":"Straßenbahn","bereich":"Nahverkehr","fahrten":61555,"halte":1432540,"mit_echtzeit":1373897,"puenktlichkeit":92.5,"mittel":1.8,"verspaetet":83400,"ausgefallen":2048,"km_geplant":680702.6,"km_gefahren":670129.8,"fahrt_km_mittel":11.1,"fahrt_km_median":10.1,"halt_abstand_km":0.5,"tempo_kmh":19.7,"km_weg_anteil":99.2,"fahrten_mit_strecke":61555},
    {"gattung":"Fernbus","bereich":"Fernverkehr","fahrten":339,"halte":2823,"mit_echtzeit":64,"puenktlichkeit":100,"mittel":0,"verspaetet":0,"ausgefallen":0,"km_geplant":194909.9,"km_gefahren":194909.9,"fahrt_km_mittel":575,"fahrt_km_median":596.1,"halt_abstand_km":78.47,"tempo_kmh":57.8,"km_weg_anteil":42.6,"fahrten_mit_strecke":339},
    {"gattung":"Bus","bereich":"Nahverkehr","fahrten":684598,"halte":13846189,"mit_echtzeit":10982408,"puenktlichkeit":91.5,"mittel":1.9,"verspaetet":889748,"ausgefallen":10127,"km_geplant":10070824.2,"km_gefahren":10043288.8,"fahrt_km_mittel":14.7,"fahrt_km_median":11.7,"halt_abstand_km":0.77,"tempo_kmh":27.7,"km_weg_anteil":99.2,"fahrten_mit_strecke":684598},
    {"gattung":"Fähre","bereich":"Nahverkehr","fahrten":3334,"halte":7798,"mit_echtzeit":3267,"puenktlichkeit":98.1,"mittel":0.4,"verspaetet":61,"ausgefallen":0,"km_geplant":5445.2,"km_gefahren":5445.2,"fahrt_km_mittel":1.6,"fahrt_km_median":0.3,"halt_abstand_km":1.22,"tempo_kmh":9.2,"km_weg_anteil":0,"fahrten_mit_strecke":3334},
    {"gattung":"Seilbahn und Sonstige","bereich":"Nahverkehr","fahrten":799,"halte":10616,"mit_echtzeit":1718,"puenktlichkeit":98.5,"mittel":0.3,"verspaetet":25,"ausgefallen":0,"km_geplant":5922.7,"km_gefahren":5922.7,"fahrt_km_mittel":7.4,"fahrt_km_median":12.3,"halt_abstand_km":0.6,"tempo_kmh":22.2,"km_weg_anteil":0,"fahrten_mit_strecke":799},
  ],
  laengen_stufen: [{"von_km":0,"bis_km":5,"fahrten":108969,"halte":863957,"mit_echtzeit":686600,"puenktlichkeit":95.4},{"von_km":5,"bis_km":20,"fahrten":517959,"halte":10416240,"mit_echtzeit":8889936,"puenktlichkeit":92.2},{"von_km":20,"bis_km":50,"fahrten":162735,"halte":4399542,"mit_echtzeit":3457438,"puenktlichkeit":89.6},{"von_km":50,"bis_km":150,"fahrten":24808,"halte":661563,"mit_echtzeit":381450,"puenktlichkeit":82.7},{"von_km":150,"bis_km":null,"fahrten":4101,"halte":128549,"mit_echtzeit":60840,"puenktlichkeit":74.4}],
  drittel: [{"drittel":"anfang","mit_echtzeit":4712054,"puenktlichkeit":94.5,"mittel":1.4},{"drittel":"mitte","mit_echtzeit":4492616,"puenktlichkeit":91.1,"mittel":2.1},{"drittel":"ende","mit_echtzeit":4271594,"puenktlichkeit":88.1,"mittel":2.4}],
};
