<script lang="ts">
  import { Symbol, type SymbolName } from "@oepnvnet/style";
  import { hole } from "../../lib/daten.ts";
  import Tafelrahmen from "./Tafelrahmen.svelte";
  import { aufzugSatz, wann, warnTitel } from "./worte.ts";
  import type { HTMLAttributes } from "svelte/elements";
  import type { Stelle } from "./kartenbild.ts";

  interface Props extends HTMLAttributes<HTMLElement> {
    stelle: Exclude<Stelle, { art: "halt" }>;
    onschliessen: () => void;
  }

  /** Was an einer Stelle gilt: Warnungen mit ihrem Text, eine Baustelle, kaputte Aufzüge, ein Leihfahrzeug. */
  let { stelle, onschliessen, ...rest }: Props = $props();

  interface Meldung { titel: string; zeit?: string; text?: string; rat?: string; von?: string }
  const kopf = $derived.by((): { symbol: SymbolName; titel: string } => {
    if (stelle.art === "warnungen") return { symbol: "warnung", titel: stelle.warnungen.length === 1 ? "Hier gilt eine Warnung" : `Hier gelten ${stelle.warnungen.length} Warnungen` };
    if (stelle.art === "baustelle") return { symbol: stelle.baustelle.gesperrt ? "sperrung" : stelle.baustelle.art === "warnung" ? "warnung" : "baustelle", titel: stelle.baustelle.titel.replace(" | ", ": ") };
    if (stelle.art === "aufzuege") return { symbol: "aufzug", titel: stelle.anlagen[0].bahnhof };
    const f = stelle.fahrzeug;
    return { symbol: f.art === "Rad" ? "rad" : f.art === "Auto" ? "auto" : "roller", titel: f.n > 1 ? `${f.n} ${{ Rad: "Räder", Auto: "Autos", Roller: "Roller" }[f.art] ?? "Fahrzeuge"} von ${f.anbieter}` : `${f.art} von ${f.anbieter}` };
  });

  // Die Titel stehen sofort da, die Texte kommen nach
  let texte = $state.raw<Record<string, Meldung>>({});
  let fehlt = $state(false);
  $effect(() => {
    const s = stelle, ab = new AbortController(), signal = ab.signal;
    texte = {}; fehlt = false;
    const nimm = (id: string, m: Meldung) => { if (!signal.aborted) texte = { ...texte, [id]: m }; };
    const misslungen = (e: Error) => { if (e.name !== "AbortError") fehlt = true; };
    if (s.art === "warnungen") {
      for (const w of s.warnungen) hole(`/karte/warnung?${new URLSearchParams({ id: w.id })}`, undefined, { signal }).then((t) => nimm(w.id, { titel: "", text: t.beschreibung, rat: t.rat, von: t.absender }), misslungen);
    } else if (s.art === "baustelle") {
      const { id } = s.baustelle;
      hole(`/karte/baustelle?${new URLSearchParams({ id })}`, undefined, { signal }).then((d) => { const p = d.features[0]?.properties; if (p) nimm(id, { titel: "", text: [p.untertitel, p.text].filter(Boolean).join("\n") }); }, misslungen);
    }
    return () => ab.abort();
  });

  const zeitraum = (w: { beginn: string; ende: string }) => (Date.parse(w.beginn) > Date.now() ? `ab ${wann(w.beginn)}${w.ende ? `, bis ${wann(w.ende)}` : ""}` : w.ende ? `bis ${wann(w.ende)}` : `seit ${wann(w.beginn)}`);
  const meldungen = $derived.by((): Meldung[] => {
    if (stelle.art === "warnungen") return stelle.warnungen.map((w) => ({ ...texte[w.id], titel: warnTitel(w.titel), zeit: zeitraum(w) }));
    if (stelle.art === "baustelle") return [{ ...texte[stelle.baustelle.id], titel: "" }];
    if (stelle.art === "aufzuege") return stelle.anlagen.map((a) => ({ titel: aufzugSatz(a), zeit: a.seit ? `seit ${wann(a.seit)}` : "" }));
    return [{ titel: "", text: stelle.fahrzeug.station ?? "Steht frei an der Straße." }];
  });
</script>

<Tafelrahmen name="Meldung" {onschliessen} {...rest}>
  {#snippet marke()}<Symbol name={kopf.symbol} />{/snippet}
  {#snippet titel()}{kopf.titel}{/snippet}

  {#each meldungen as m}
    <article>
      {#if m.titel}<h3>{m.titel}</h3>{/if}
      {#if m.zeit}<p class="leise">{m.zeit}</p>{/if}
      {#if m.text}<p class="text">{m.text}</p>{/if}
      {#if m.rat}<p class="text">{m.rat}</p>{/if}
      {#if m.von}<p class="leise klein">{m.von}</p>{/if}
    </article>
  {/each}
  {#if fehlt}<p class="leise">Mehr dazu lädt gerade nicht.</p>{/if}
</Tafelrahmen>

<style>
  article { display: flex; flex-direction: column; gap: var(--a-1); }
  article + article { padding-top: var(--a-4); border-top: 1px solid var(--linie); }
  h3 { font-size: var(--t-text); }
  .text { white-space: pre-line; overflow-wrap: anywhere; }
  .text + .text { margin-top: var(--a-2); }
  .leise { color: var(--tinte-2); }
  .klein { font-size: var(--t-klein); }
</style>
