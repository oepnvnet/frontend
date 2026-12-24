<script lang="ts">
  import { Suche } from "@oepnvnet/style";
  import { hole } from "./daten.ts";
  import { ortZusatz } from "./ortssuche.ts";
  import { tag } from "./zeit.ts";
  import type { ComponentProps } from "svelte";
  import type { Suchgruppe } from "@oepnvnet/style";

  interface Props extends Omit<ComponentProps<typeof Suche>, "onwahl" | "gruppen" | "onsuche"> {
    onwahl?: (name: string) => void;
  }

  /**
   * Sucht einen Ort beim Server und schlägt bis zu acht vor. onwahl(name) kommt mit dem gewählten Ort.
   * wert: der Text im Feld, bindbar. platzhalter und name wie bei Suche.
   */
  let { wert = $bindable(""), platzhalter = "Ort suchen", name = "Ort suchen", onwahl, ...rest }: Props = $props();

  let gruppen = $state<Suchgruppe<{ wert: string; name: string; zusatz: string }>[]>([]);
  let uhr: ReturnType<typeof setTimeout>;
  let lauf = 0;

  function suche(text: string) {
    clearTimeout(uhr);
    const meiner = ++lauf;
    if (text.trim().length < 2) { gruppen = []; return; }
    uhr = setTimeout(async () => {
      try {
        const gestern = tag(-1);
        const d = await hole("/editor/werte", { dimension: "bahnhof", suche: text.trim(), frage: { von: gestern, bis: gestern } });
        if (meiner !== lauf) return;
        const eintraege = (d.werte ?? []).slice(0, 8).map((w) => ({ wert: w.wert, name: w.wert, zusatz: ortZusatz(w) }));
        gruppen = eintraege.length ? [{ name: "Orte", eintraege }] : [];
      } catch {
        if (meiner === lauf) gruppen = []; // die Suche bleibt still; der nächste Buchstabe versucht es erneut
      }
    }, 200);
  }
</script>

<Suche bind:wert {platzhalter} {name} {gruppen} onsuche={suche} onwahl={(e) => onwahl?.(e.wert)} {...rest} />
