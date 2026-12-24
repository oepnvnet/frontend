<script lang="ts">
  import { Suche } from "@oepnvnet/style";
  import { ortZusatz } from "./ortssuche.ts";
  import { baueSuche } from "./suchlauf.ts";
  import { tag } from "./zeit.ts";
  import type { ComponentProps } from "svelte";
  import type { Suchgruppe } from "@oepnvnet/style";

  interface Props extends Omit<ComponentProps<typeof Suche>, "onwahl" | "gruppen" | "hinweis" | "onsuche"> {
    onwahl?: (name: string) => void;
  }

  /**
   * Sucht einen Ort beim Server und schlägt bis zu acht vor. onwahl(name) kommt mit dem gewählten Ort.
   * wert: der Text im Feld, bindbar. platzhalter und name wie bei Suche.
   */
  let { wert = $bindable(""), platzhalter = "Ort suchen", name = "Ort suchen", onwahl, ...rest }: Props = $props();

  interface Treffer { wert: string; name: string; zusatz: string }
  let gruppen = $state<Suchgruppe<Treffer>[]>([]);
  let hinweis = $state("");
  const suche = baueSuche<Treffer>({
    arten: [{ dimension: "bahnhof", name: "Halte", je: 8, umlaute: true, eintrag: (w, alle) => ({ wert: w.wert, name: w.wert, zusatz: ortZusatz(w, alle) }) }],
    frage: () => ({ von: tag(-1), bis: tag(-1) }),
    melde: (g, h) => { gruppen = g; hinweis = h; },
  });
</script>

<Suche bind:wert {platzhalter} {name} {gruppen} {hinweis} onsuche={suche} onwahl={(e) => onwahl?.(e.wert)} {...rest} />
