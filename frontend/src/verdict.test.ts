import { describe, expect, it } from "vitest";

import { spendingVerdict } from "./steps/Abschluss";

describe("spendingVerdict", () => {
  it("rates the month by balance against budget", () => {
    expect(spendingVerdict(300, 2745).text).toMatch(/gespart/);
    expect(spendingVerdict(-28, 2745)).toEqual({ text: "Rund um die Budgetgrenze, alles okay.", warn: false });
    expect(spendingVerdict(40, 2745).text).toMatch(/alles okay/);
    expect(spendingVerdict(-178, 2745)).toEqual({ text: "Leicht über Budget, nächsten Monat bitte sparsamer.", warn: true });
    expect(spendingVerdict(-398, 2745).text).toMatch(/weit über Budget/);
    expect(spendingVerdict(0, 0).text).toMatch(/alles okay/);
  });
});
