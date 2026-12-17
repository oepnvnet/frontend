import { describe, expect, it, vi } from "vitest";
import { FRISCH, holeFrisch } from "./fragen.js";

describe("holeFrisch", () => {
  it("gibt mehreren Fragen innerhalb einer Minute dieselbe Antwort und fragt danach neu", async () => {
    let zeit = 0;
    const holen = vi.fn(async () => ({ n: holen.mock.calls.length }));
    const a = holeFrisch("/muster/zahlen?tag=a", { holen, uhr: () => zeit });
    zeit = FRISCH - 1;
    const b = holeFrisch("/muster/zahlen?tag=a", { holen, uhr: () => zeit });
    expect(b).toBe(a);
    expect(holen).toHaveBeenCalledTimes(1);
    zeit = FRISCH + 1;
    expect(await holeFrisch("/muster/zahlen?tag=a", { holen, uhr: () => zeit })).toEqual({ n: 2 });
  });

  it("merkt sich keinen Fehler", async () => {
    const holen = vi.fn().mockRejectedValueOnce(new Error("weg")).mockResolvedValueOnce("da");
    await expect(holeFrisch("/muster/zahlen?tag=b", { holen, uhr: () => 0 })).rejects.toThrow("weg");
    expect(await holeFrisch("/muster/zahlen?tag=b", { holen, uhr: () => 1 })).toBe("da");
  });
});
