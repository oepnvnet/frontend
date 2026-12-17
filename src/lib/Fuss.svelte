<script>
  import { Verweis } from "@oepnvnet/style";

  /**
   * Die Zeile unter jeder Seite. Der Hinweis „Betrieben mit oepnv.net“ und der Verweis auf den Quellcode der
   * laufenden Fassung sind Pflicht aus der Lizenz des Servers (NOTICE dort); sie bleiben sichtbar.
   * Die Adresse des Quellcodes setzt der Server in index.html (meta name="quellcode").
   */
  const gesetzt = document.querySelector('meta[name="quellcode"]')?.content ?? "";
  const quellcode = /^https?:\/\//.test(gesetzt) ? gesetzt : "https://github.com/oepnvnet/server";
</script>

<footer class="fuss">
  <span>Betrieben mit <Verweis href="https://github.com/oepnvnet/server" target="_blank" rel="noopener">oepnv.net</Verweis></span>
  <Verweis href={quellcode} target="_blank" rel="noopener">Quellcode</Verweis>
</footer>

<style>
  .fuss { display: flex; flex-wrap: wrap; gap: var(--a-2) var(--a-5); margin-top: var(--a-8); padding-top: var(--a-4);
    border-top: 1px solid var(--linie); font-size: var(--t-klein); color: var(--tinte-2); }
</style>
