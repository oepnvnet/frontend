import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// index.html füllt der Server beim Ausliefern; Kanon und Vorschaubild gelten je Adresse (%%KANON%%, %%BILD%%)
const html = readFileSync(resolve(process.cwd(), "index.html"), "utf8");
const inhalt = (muster: RegExp) => muster.exec(html)?.[1];

describe("index.html", () => {
  it("nimmt Kanon und Vorschaubild der Adresse vom Server", () => {
    expect(inhalt(/<link rel="canonical" href="([^"]*)">/)).toBe("%%KANON%%");
    expect(inhalt(/<meta property="og:url" content="([^"]*)">/)).toBe("%%KANON%%");
    expect(inhalt(/<meta property="og:image" content="([^"]*)">/)).toBe("%%BILD%%");
    expect(inhalt(/<meta name="twitter:image" content="([^"]*)">/)).toBe("%%BILD%%");
  });

  it("nennt nur Platzhalter, die der Server kennt", () => {
    const bekannt = ["NAME", "TITEL", "BESCHREIBUNG", "ADRESSE", "KANON", "BILD", "QUELLCODE", "STRUKTUR"];
    const genutzt = [...new Set([...html.matchAll(/%%([A-Z]+)%%/g)].map((m) => m[1]))];
    expect(genutzt.filter((n) => !bekannt.includes(n))).toEqual([]);
  });
});
