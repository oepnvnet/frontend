<script lang="ts">
  import { Hinweis, Knopf } from "@oepnvnet/style";
  import Laden from "../../lib/Laden.svelte";
  import { holeEinmal } from "../../lib/daten.ts";
  import { nachfahrAdresse, nachgefahren, type Fahrtwahl } from "./nachfahren.ts";

  interface Props {
    von: string;
    nach: string;
    fahrt: Fahrtwahl;
  }

  /**
   * Eine Abfahrt an einem Tag nachgefahren: zuerst, wann man ankam, dann jeder Abschnitt mit Abfahrt und Ankunft,
   * auf Wunsch mit allen Halten. von, nach: Start und Ziel der Reise. fahrt: { tag, ab }.
   * Ein vergangener Tag ändert sich nicht mehr; die Antwort gilt für die Sitzung.
   */
  let { von, nach, fahrt }: Props = $props();

  const frage = $derived.by(() => { const v = von, n = nach, f = fahrt; return async () => nachgefahren(await holeEinmal(nachfahrAdresse(v, n, f))); });
  let halteOffen = $state(false);
</script>

<div class="nachfahren">
  <Laden {frage} zeilen={5}>
    {#snippet children(n)}
      <p class="satz">{#each n.satz as [t, s]}{#if s}<b class={s}>{t}</b>{:else}{t}{/if}{/each}</p>
      {#each n.hinweise as h}<Hinweis art="vorsicht">{h}</Hinweis>{/each}
      <ol class="abschnitte">
        {#each n.abschnitte as a, i (i)}
          {#if a.art === "weg"}
            <li class="gang">{a.text}</li>
          {:else}
            <li class="fahrt">
              <div class="kopf">
                <span class="zeit">{a.ab.zeit}{#if a.ab.plan}<s>{a.ab.plan}</s>{/if}</span>
                {#if a.zug}<a class="linie" href={a.zug}>{a.linie}</a>{:else}<b class="linie">{a.linie}</b>{/if}
                <span class="strecke">{a.von} → {a.nach}{#if a.ausgefallen}<b class="schlecht"> fiel aus</b>{/if}</span>
                <span class="zeit an" class:spaet={a.an.spaet > 5}>{a.an.zeit}{#if a.an.plan}<s>{a.an.plan}</s>{/if}</span>
              </div>
              {#if halteOffen && a.halte.length}
                <table>
                  <thead><tr><th scope="col">Halt</th><th scope="col">an</th><th scope="col">ab</th><th scope="col">Gleis</th></tr></thead>
                  <tbody>
                    {#each a.halte as h, j (j)}
                      <tr class:entfiel={h.entfiel}>
                        <th scope="row"><a href={h.href}>{h.name}</a></th>
                        <td>{#if h.an}{h.an.zeit}{#if h.an.plan}<s>{h.an.plan}</s>{/if}{/if}</td>
                        <td>{#if h.ab}{h.ab.zeit}{#if h.ab.plan}<s>{h.ab.plan}</s>{/if}{/if}</td>
                        <td class:neu={h.gleisNeu}>{h.gleis}</td>
                      </tr>
                    {/each}
                  </tbody>
                </table>
              {/if}
            </li>
          {/if}
        {/each}
      </ol>
      {#if n.abschnitte.some((a) => a.art === "fahrt" && a.halte.length > 2)}
        <div class="mehr"><Knopf art="text" onclick={() => (halteOffen = !halteOffen)}>{halteOffen ? "Nur die Abschnitte" : "Alle Halte zeigen"}</Knopf></div>
      {/if}
    {/snippet}
  </Laden>
</div>

<style>
  .nachfahren { display: grid; gap: var(--a-4); width: min(600px, 100%); font-variant-numeric: tabular-nums; }
  .satz { font-size: var(--t-lesen); line-height: 1.5; }
  .satz b { font-weight: 600; }
  .gut { color: var(--gut); }
  .zaeh { color: var(--zaeh); }
  .schlecht { color: var(--schlecht); }
  ol { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--a-2); }
  .gang { padding-left: calc(9ch + var(--a-3)); font-size: var(--t-klein); color: var(--tinte-2); }
  .linie { justify-self: start; }
  /* Oben Abfahrt, Linie und Ankunft, darunter die Strecke über die ganze Breite */
  .kopf { display: grid; grid-template-columns: 9ch minmax(0, 1fr) auto; gap: 0 var(--a-3); align-items: baseline; min-height: 32px; }
  .strecke { grid-column: 2 / -1; grid-row: 2; font-size: var(--t-klein); }
  .zeit { font-weight: 600; white-space: nowrap; }
  s { margin-left: var(--a-1); font-weight: 400; color: var(--tinte-3); }
  .an.spaet { color: var(--zaeh); }
  .linie { font-weight: 600; color: var(--tinte); white-space: nowrap; }
  a.linie, th a { color: inherit; text-decoration: underline; text-decoration-color: var(--linie-2); text-underline-offset: 4px; }
  .strecke { min-width: 0; color: var(--tinte-2); }
  table { width: 100%; margin: var(--a-2) 0 var(--a-3); border-collapse: collapse; font-size: var(--t-klein); }
  th, td { text-align: left; padding: var(--a-1) var(--a-2) var(--a-1) 0; white-space: nowrap; }
  thead th { color: var(--tinte-2); font-weight: 500; }
  tbody th { font-weight: 500; white-space: normal; }
  td.neu { color: var(--zaeh); font-weight: 600; }
  tr.entfiel { color: var(--tinte-3); text-decoration: line-through; }
  .mehr { margin-left: -6px; }
</style>
