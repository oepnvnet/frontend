<script>
  import { Zeitleiste } from "@oepnvnet/style";
  import { zahl } from "../../lib/zeit.js";
  import { dauer, schritte, stufeMehr, tagKurz, tagNachUhr, zeitleiste } from "./abfahrten.js";
  import { TAGE_WORT } from "./saetze.js";

  /**
   * Die Abfahrten nach der Uhr (Zeitleiste aus @oepnvnet/style): jede Fahrt beginnt bei ihrer Abfahrt und endet bei der
   * Ankunft laut Plan, mit üblicher und spätester Ankunft; mit Umstieg je Abschnitt ein Stück und der verpasste
   * Anschluss markiert. Rechts, an wie vielen Tagen der Zug pünktlich ankam. Eine Zeile wählen klappt ihre Tage auf,
   * auf derselben Achse. zeilen: aus abfahrten(), beste: Schlüssel der empfohlenen Abfahrt, tagesart: werktag, samstag,
   * sonntag oder alle. fahrtHref(tag, ab): wohin ein Tag führt, die Abfahrt an diesem Tag im Einzelnen.
   */
  let { zeilen, beste = "", tagesart = "alle", fahrtHref } = $props();

  let offen = $state("");
  const viele = $derived((TAGE_WORT[tagesart] ?? TAGE_WORT.alle)[1]);
  const bild = $derived(zeitleiste(zeilen, beste, viele));
  const zeile = (schluessel) => zeilen.find((z) => z.schluessel === schluessel);
  const mehrText = (t) => (t.unbekannt ? "ohne Echtzeit" : t.ist == null ? "nicht angekommen" : t.mehr <= 0 ? "pünktlich" : `+${zahl(t.mehr)} min`);
</script>

<div class="abfahrten">
  <Zeitleiste zeilen={bild} {offen} onwahl={(z) => (offen = offen === z.schluessel ? "" : z.schluessel)}>
    {#snippet unter(zl, x)}
      {@const z = zeile(zl.schluessel)}
      {@const s = schritte(z)}
      {#if s.length}
        {@const anteil = (y) => (y.art === "fahrt" ? y.spaet : y.riss) / Math.max(1, y.n)}
        {@const schlimmster = s.reduce((a, b) => (anteil(b) > anteil(a) ? b : a))}
        <div class="schritte" role="list" aria-label="{z.ab} {z.linie}: Abschnitte und Umstiege">
          {#each s as y, i (i)}
            {@const teil = anteil(y)}
            <div class="schritt" class:umstieg={y.art === "umstieg"} class:schlimm={teil > 0 && y === schlimmster} role="listitem">
              <span class="was">
                {#if y.art === "fahrt"}<b>{y.linie}</b> {y.von} → {y.nach}{:else}Umstieg in {y.bei}{y.plan != null ? `, ${dauer(y.plan)} laut Plan` : ""}{/if}
              </span>
              <span class="balken" aria-hidden="true"><i class={teil === 0 ? "gut" : teil < 0.2 ? "zaeh" : "schlecht"} style:width="{teil * 100}%"></i></span>
              <span class="wie">{y.art === "fahrt" ? y.spaet : y.riss} von {y.n} {y.art === "fahrt" ? "zu spät" : "verpasst"}</span>
            </div>
          {/each}
        </div>
      {/if}
      <div class="tage" role="list" aria-label="{z.ab} {z.linie} an jedem Tag">
        {#each z.tage as t (t.tag)}
          {@const u = tagNachUhr(t, zl.teile[0].ab)}
          <a class="tag" role="listitem" href={fahrtHref?.(t.tag, t.ab)} title="Diese Fahrt am {tagKurz(t.tag)} im Einzelnen">
            <span class="datum">{tagKurz(t.tag)}</span>
            <span class="spur" aria-hidden="true">
              <i class="fahrt" style:left="{x(u.ab)}%" style:width="{Math.max(0.6, x(u.plan) - x(u.ab))}%"></i>
              {#if u.ist != null}<i class="meist {stufeMehr(t.mehr)}" style:left="{x(u.ist)}%"></i>{/if}
              <i class="plan" style:left="{x(u.plan)}%"></i>
            </span>
            <span class="mehr {t.unbekannt ? 'ohne' : stufeMehr(t.mehr)}">{mehrText(t)}</span>
            {#if t.grund}<span class="grund"><span>{t.grund}</span></span>{/if}
          </a>
        {/each}
      </div>
    {/snippet}
  </Zeitleiste>
</div>

<style>
  /* Unter einer aufgeklappten Zeile: die Abschnitte, dann die Tage auf derselben Achse wie die Zeilen */
  .tage, .tag, .schritte { grid-column: 1 / -1; }
  .tage, .tag { display: grid; grid-template-columns: subgrid; }
  .tag { grid-template-rows: 28px auto; align-items: center; color: inherit; text-decoration: none; border-radius: var(--a-2); }
  .tag:hover .datum { color: var(--tinte); text-decoration: underline; text-underline-offset: 3px; }
  .tag:focus-visible { outline: 2px solid var(--fokus); outline-offset: 1px; }
  .datum, .mehr { grid-row: 1; }
  .datum { grid-column: 1; padding-left: var(--a-1); font-size: var(--t-klein); color: var(--tinte-2); white-space: nowrap; }
  .tag .spur { grid-column: 2; grid-row: 1; position: relative; height: 28px; }
  .spur i { position: absolute; top: 50%; }
  .fahrt { height: 4px; margin-top: -2px; border-radius: 2px; background: var(--linie); }
  .plan { width: 3px; height: 14px; margin: -7px 0 0 -1.5px; border-radius: 2px; background: var(--tinte); }
  .meist { width: 12px; height: 12px; margin: -6px 0 0 -6px; border-radius: 50%; background: var(--f); box-shadow: 0 0 0 2px var(--grund); }
  .gut { --f: var(--f-gut); }
  .zaeh { --f: var(--f-zaeh); }
  .schlecht { --f: var(--f-schlecht); }
  .mehr { grid-column: 3; text-align: right; font-size: var(--t-klein); font-weight: 600; white-space: nowrap; color: var(--c); }
  .mehr.ohne { --c: var(--tinte-3); font-weight: 400; }
  .mehr.gut { --c: var(--gut); } .mehr.zaeh { --c: var(--zaeh); } .mehr.schlecht { --c: var(--schlecht); }
  .grund { grid-row: 2; grid-column: 2 / 4; position: relative; padding: 0 0 var(--a-2) var(--a-2); font-size: var(--t-klein); line-height: 1.35; color: var(--tinte-2); }

  /* Abschnitte und Umstiege einer Verbindung: was, ein Balken für den Anteil der Tage, an denen es hakte, und wie oft */
  .schritte { display: grid; gap: var(--a-1); padding: var(--a-2) 0 var(--a-3); max-width: 720px; }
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
