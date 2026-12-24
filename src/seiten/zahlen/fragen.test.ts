import { describe, expect, it, vi } from "vitest";
import { FRISCH, holeFrisch, rechnetNoch } from "./fragen.ts";
import { STRECKE, ZAHLEN } from "./beispiel.ts";
import { teilweise } from "../../lib/testhilfe.ts";

describe("rechnetNoch", () => {
  it("erkennt, dass die Auskunft die Längen noch rechnet, aber nicht einen Server ohne Längen", () => {
    const leer = { ...STRECKE, laengen_stufen: [], gattungen: STRECKE.gattungen.map((g) => ({ ...g, km_geplant: null, fahrt_km_mittel: null })) };
    expect(rechnetNoch(leer)).toBe(true);
    expect(rechnetNoch(STRECKE)).toBe(false);
    expect(rechnetNoch(teilweise(ZAHLEN))).toBe(false); // vor 0.10.0: keine Felder
    expect(rechnetNoch({ gattungen: [], laengen_stufen: [] })).toBe(false);
  });
});

describe("holeFrisch", () => {
  it("gibt mehreren Fragen innerhalb einer Minute dieselbe Antwort und fragt danach neu", async () => {
    let zeit = 0;
    const holen = vi.fn(async (): Promise<{ n: number }> => ({ n: holen.mock.calls.length }));
    const a = holeFrisch("/muster/zahlen?tag=a", { holen: teilweise(holen), uhr: () => zeit });
    zeit = FRISCH - 1;
    const b = holeFrisch("/muster/zahlen?tag=a", { holen: teilweise(holen), uhr: () => zeit });
    expect(b).toBe(a);
    expect(holen).toHaveBeenCalledTimes(1);
    zeit = FRISCH + 1;
    expect(await holeFrisch("/muster/zahlen?tag=a", { holen: teilweise(holen), uhr: () => zeit })).toEqual({ n: 2 });
  });

  it("merkt sich keinen Fehler", async () => {
    const holen = vi.fn().mockRejectedValueOnce(new Error("weg")).mockResolvedValueOnce("da");
    await expect(holeFrisch("/muster/zahlen?tag=b", { holen, uhr: () => 0 })).rejects.toThrow("weg");
    expect(await holeFrisch("/muster/zahlen?tag=b", { holen, uhr: () => 1 })).toBe("da");
  });
});
