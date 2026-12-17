<script>
  import { stufe, Symbol } from "@oepnvnet/style";
  import { zahl } from "../../lib/zeit.js";
  import { dauer, lage, schritte, stufeMehr, tagKurz } from "./abfahrten.js";
  import { TAGE_WORT } from "./saetze.js";

  /**
   * Je Zug eine Zeile über der Fahrzeit: der Strich ist die Fahrzeit laut Plan, der Punkt, wie lange es meist dauerte,
   * der graue Balken reicht bis zur längsten Fahrt. Rechts, an wie vielen Tagen der Zug pünktlich ankam.
   * Eine Zeile wählen klappt ihre Tage auf. zeilen: aus abfahrten(), achse: aus achse(), beste: Schlüssel der
   * Zeile, die die Antwort nennt, tagesart: werktag, samstag, sonntag oder alle.
   * Fährt eine Verbindung mit Umstieg, steht aufgeklappt zuerst je Abschnitt und Umstieg, wie oft er hakte.
   * fahrtHref(tag, ab): wohin ein Tag führt, die Abfahrt an diesem Tag im Einzelnen.
   */
  let { zeilen, achse, beste = "", tagesart = "alle", fahrtHref } = $props();

  let offen = $state("");
  const x = (m) => lage(achse, m);
  const viele = $derived((TAGE_WORT[tagesart] ?? TAGE_WORT.alle)[1]);
  const mehrText = (t) => (t.unbekannt ? "ohne Echtzeit" : t.ist == null ? "nicht angekommen" : t.mehr <= 0 ? "pünktlich" : `+${zahl(t.mehr)} min`);

  function beschreibe(z) {
    const teile = [`${z.ab} ${z.linie}: laut Plan ${dauer(z.plan)}`];
    if (z.meist != null) teile.push(`meist ${dauer(z.meist)}`, `längste Fahrt ${dauer(z.laengste)}`);
    if (z.nie) teile.push(`an ${z.nie === 1 ? "einem Tag" : `${z.nie} Tagen`} nicht angekommen`);
    if (z.unbekannt) teile.push(`an ${z.unbekannt === 1 ? "einem Tag" : `${z.unbekannt} Tagen`} ohne Echtzeit`);
    return `${teile.join(", ")}. Pünktlich an ${z.puenktlich} von ${z.n} ${viele}.`;
  }
</script>

<div class="abfahrten">
  <div class="skala" aria-hidden="true">
    <span></span>
    <span class="spur">{#each achse.marken as m}<span class="marke" class:links={x(m) < 4} class:rechts={x(m) > 94} style:left="{x(m)}%">{dauer(m)}</span>{/each}</span>
    <span class="kopf">pünktlich</span>
  </div>

  {#each zeilen as z (z.schluessel)}
    {@const auf = offen === z.schluessel}
    <button type="button" class="zeile" class:beste={z.schluessel === beste} aria-expanded={auf} aria-label={beschreibe(z)}
      onclick={() => (offen = auf ? "" : z.schluessel)}>
      <span class="zeit"><b class="uhr">{z.ab}</b><span class="linie">{z.linie}</span></span>
      <span class="spur" aria-hidden="true">
        {#each achse.marken as m}<i class="gitter" style:left="{x(m)}%"></i>{/each}
        {#if z.meist != null}
          {@const bis = z.nie ? 100 : x(z.laengste)}
          <i class="lang" style:left="{x(z.meist)}%" style:width="{Math.max(0, bis - x(z.meist))}%"></i>
        {/if}
        {#if z.meist != null}<i class="meist {stufe(z.anteil * 100)}" style:left="{x(z.meist)}%"></i>{/if}
        <i class="plan" style:left="{x(z.plan)}%"></i>
      </span>
      <span class="anteil {stufe(z.anteil * 100)}">{z.puenktlich} von {z.n}</span>
      <span class="pfeil" class:auf><Symbol name="unten" /></span>
    </button>
    {#if auf}
      {@const s = schritte(z)}
      {#if s.length}
        {@const anteil = (x) => (x.art === "fahrt" ? x.spaet : x.riss) / Math.max(1, x.n)}
        {@const schlimmster = s.reduce((a, b) => (anteil(b) > anteil(a) ? b : a))}
        <div class="schritte" role="list" aria-label="{z.ab} {z.linie}: Abschnitte und Umstiege">
          {#each s as x, i (i)}
            {@const teil = anteil(x)}
            <div class="schritt" class:umstieg={x.art === "umstieg"} class:schlimm={teil > 0 && x === schlimmster} role="listitem">
              <span class="was">
                {#if x.art === "fahrt"}<b>{x.linie}</b> {x.von} → {x.nach}{:else}Umstieg in {x.bei}{x.plan != null ? `, ${dauer(x.plan)} laut Plan` : ""}{/if}
              </span>
              <span class="balken" aria-hidden="true"><i class={teil === 0 ? "gut" : teil < 0.2 ? "zaeh" : "schlecht"} style:width="{teil * 100}%"></i></span>
              <span class="wie">{x.art === "fahrt" ? x.spaet : x.riss} von {x.n} {x.art === "fahrt" ? "zu spät" : "verpasst"}</span>
            </div>
          {/each}
        </div>
      {/if}
      <div class="tage" role="list" aria-label="{z.ab} {z.linie} an jedem Tag">
        {#each z.tage as t (t.tag)}
          <a class="tag" role="listitem" href={fahrtHref?.(t.tag, t.ab)} title="Diese Fahrt am {tagKurz(t.tag)} im Einzelnen">
            <span class="datum">{tagKurz(t.tag)}</span>
            <span class="spur" aria-hidden="true">
              {#each achse.marken as m}<i class="gitter" style:left="{x(m)}%"></i>{/each}
              {#if t.ist != null}<i class="meist {stufeMehr(t.mehr)}" style:left="{x(t.ist)}%"></i>{/if}
              <i class="plan" style:left="{x(t.plan)}%"></i>
            </span>
            <span class="mehr {t.unbekannt ? 'ohne' : stufeMehr(t.mehr)}">{mehrText(t)}</span>
            {#if t.grund}<span class="grund"><span>{t.grund}</span></span>{/if}
          </a>
        {/each}
      </div>
    {/if}
  {/each}
</div>

<div class="schluessel">
  <span><i class="k-plan"></i>Fahrzeit laut Plan</span>
  <span><i class="k-meist"></i>so lange dauerte es meist</span>
  <span><i class="k-lang"></i>längste Fahrt</span>
</div>

<style>
  /* Spalten: Abfahrt mit Linie, die Spur über der Fahrzeit, pünktliche Tage, der Pfeil */
  .abfahrten { --zeit: 132px; --anteil: 76px; display: grid; grid-template-columns: var(--zeit) minmax(0, 1fr) var(--anteil) 20px; column-gap: var(--a-3); }
  .skala, .zeile, .tage, .tag { display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; }

  .skala { height: 24px; font-size: var(--t-klein); color: var(--tinte-2); }
  .skala .spur { position: relative; }
  .marke { position: absolute; top: 0; translate: -50% 0; white-space: nowrap; line-height: 20px; }
  .marke.links { translate: 0 0; }
  .marke.rechts { translate: -100% 0; }
  .skala .kopf { grid-column: 3; text-align: right; line-height: 20px; }

  .zeile { height: var(--h); align-items: center; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; border-radius: var(--r); }
  .zeile:hover .uhr, .zeile[aria-expanded="true"] .uhr { text-decoration: underline; text-decoration-thickness: 1.5px; text-underline-offset: 4px; }
  .zeit { display: flex; align-items: center; gap: var(--a-2); min-width: 0; }
  .uhr { width: var(--h); height: var(--h); flex: none; display: grid; place-items: center; border-radius: 50%; font-size: 14px; font-weight: 600; letter-spacing: -.02em; }
  .beste .uhr { background: var(--gelb); color: var(--auf-gelb); }
  .linie { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--t-klein); color: var(--tinte-2); }

  .spur { position: relative; height: 100%; }
  .spur i { position: absolute; top: 50%; }
  .gitter { top: 0 !important; bottom: 0; width: 1px; background: var(--linie); }
  .lang { height: 6px; margin-top: -3px; border-radius: 3px; background: var(--linie-2); }
  .plan { width: 3px; height: 22px; margin: -11px 0 0 -1.5px; border-radius: 2px; background: var(--tinte); }
  .meist { width: 18px; height: 18px; margin: -9px 0 0 -9px; border-radius: 50%; background: var(--f); box-shadow: 0 0 0 2px var(--grund); }
  .gut { --f: var(--f-gut); }
  .zaeh { --f: var(--f-zaeh); }
  .schlecht { --f: var(--f-schlecht); }

  .anteil { font-size: var(--t-klein); font-weight: 600; white-space: nowrap; text-align: right; }
  .pfeil { display: grid; place-items: center; color: var(--tinte-2); transition: rotate .12s; }
  .pfeil.auf { rotate: 180deg; }

  /* Die Tage eines Zuges: dieselbe Achse, je Tag ein Punkt */
  /* Die Spur reicht über alle Reihen eines Tages, so laufen die Gitterlinien ohne Lücke durch */
  .tag { grid-template-rows: 28px auto; align-items: center; color: inherit; text-decoration: none; border-radius: var(--a-2); }
  .tag:hover .datum { color: var(--tinte); text-decoration: underline; text-underline-offset: 3px; }
  .tag:focus-visible { outline: 2px solid var(--fokus); outline-offset: 1px; }
  .tag:last-child { grid-template-rows: 28px auto var(--a-3); }
  .datum, .mehr { grid-row: 1; }
  .datum { grid-column: 1; }
  .tag .spur { grid-column: 2; grid-row: 1 / -1; align-self: stretch; height: auto; }
  .tag .spur i:not(.gitter) { top: 14px; }
  .datum { padding-left: var(--a-1); font-size: var(--t-klein); color: var(--tinte-2); white-space: nowrap; }
  .tag .plan { height: 14px; margin-top: -7px; }
  .tag .meist { width: 12px; height: 12px; margin: -6px 0 0 -6px; }
  .mehr { grid-column: 3; text-align: right; font-size: var(--t-klein); font-weight: 600; white-space: nowrap; color: var(--c); }
  .mehr.ohne { --c: var(--tinte-3); font-weight: 400; }
  .mehr.gut { --c: var(--gut); } .mehr.zaeh { --c: var(--zaeh); } .mehr.schlecht { --c: var(--schlecht); }
  .grund { grid-row: 2; grid-column: 2 / 4; position: relative; padding: 0 0 var(--a-2) var(--a-2); font-size: var(--t-klein); line-height: 1.35; color: var(--tinte-2); }
  .grund span { background: var(--grund); box-decoration-break: clone; -webkit-box-decoration-break: clone; }

  .schluessel { display: flex; flex-wrap: wrap; gap: var(--a-1) var(--a-5); margin-top: var(--a-3); font-size: var(--t-klein); color: var(--tinte-2); }
  .schluessel span { display: inline-flex; align-items: center; gap: var(--a-2); }
  .k-plan { width: 3px; height: 14px; border-radius: 2px; background: var(--tinte); }
  .k-meist { width: 12px; height: 12px; border-radius: 50%; background: var(--f-gut); }
  .k-lang { width: 20px; height: 6px; border-radius: 3px; background: var(--linie-2); }

  @media (max-width: 560px) {
    .abfahrten { --zeit: 104px; --anteil: 64px; column-gap: var(--a-2); }
    /* Auf dem Telefon steht nur jede zweite Fahrzeit an der Achse, sonst liegen die Zahlen aufeinander */
    .skala .marke:nth-child(even) { display: none; }
    .pfeil { display: none; }
    .abfahrten { grid-template-columns: var(--zeit) minmax(0, 1fr) var(--anteil) 0; }
  }
  /* Abschnitte und Umstiege einer Verbindung: was, ein Balken für den Anteil der Tage, an denen es hakte, und wie oft */
  .schritte { grid-column: 1 / -1; display: grid; gap: var(--a-1); padding: var(--a-2) 0 var(--a-3); max-width: 720px; }
  .schritt { display: grid; grid-template-columns: minmax(0, 1fr) minmax(80px, 160px) auto; gap: var(--a-3); align-items: center;
    min-height: 32px; font-size: var(--t-klein); color: var(--tinte-2); }
  .schritt.umstieg .was { padding-left: var(--a-4); }
  .schritt.schlimm { color: var(--tinte); font-weight: 600; }
  .was { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .was b { color: var(--tinte); }
  .balken { height: 8px; border-radius: 4px; background: var(--flaeche); overflow: hidden; }
  .balken i { display: block; height: 100%; min-width: 2px; border-radius: 4px; background: var(--f-gut); }
  .balken .zaeh { background: var(--f-zaeh); }
  .balken .schlecht { background: var(--f-schlecht); }
  .wie { white-space: nowrap; font-variant-numeric: tabular-nums; }
</style>
