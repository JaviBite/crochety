import { describe, expect, it } from "vitest";
import { hobbyPrice, materialsCostCents, suggestedPriceCents } from "./pricing";

describe("materialsCostCents", () => {
  it("suma precio × cantidad por línea", () => {
    expect(
      materialsCostCents([
        { priceCents: 300, quantity: 2 },
        { priceCents: 150, quantity: 1 },
      ]),
    ).toBe(750);
  });

  it("admite cantidades fraccionarias redondeando al céntimo", () => {
    // Media madeja de 2,99 € → 1,495 € → 150 céntimos.
    expect(materialsCostCents([{ priceCents: 299, quantity: 0.5 }])).toBe(150);
  });

  it("sin líneas el coste es cero", () => {
    expect(materialsCostCents([])).toBe(0);
  });
});

describe("suggestedPriceCents", () => {
  it("multiplica el coste y redondea hacia arriba a múltiplos de 0,50 €", () => {
    // 3,10 € × 3 = 9,30 € → sugerido 9,50 €.
    expect(suggestedPriceCents(310, 3)).toBe(950);
  });

  it("no toca los importes que ya caen en un múltiplo de 0,50 €", () => {
    expect(suggestedPriceCents(500, 3)).toBe(1500);
  });

  it("devuelve 0 con coste o multiplicador no positivos", () => {
    expect(suggestedPriceCents(0, 3)).toBe(0);
    expect(suggestedPriceCents(500, 0)).toBe(0);
    expect(suggestedPriceCents(500, -1)).toBe(0);
  });
});

describe("hobbyPrice", () => {
  it("un llavero sencillo ronda los 5 € con materiales incluidos", () => {
    expect(hobbyPrice("keychain", 60, 1, 0).priceCents).toBe(500);
    expect(hobbyPrice("keychain", 12, 1, 100).priceCents).toBe(450);
    expect(hobbyPrice("keychain", 250, 2, 200).priceCents).toBe(1100);
  });

  it("acota peluches por unidad y permite superar 20 € en trabajos complejos", () => {
    expect(hobbyPrice("plush", 30, 2, 0).priceCents).toBe(2000);
    expect(hobbyPrice("plush", 500, 1, 0).priceCents).toBe(2000);
    expect(hobbyPrice("complex", 360, 1, 0).priceCents).toBe(2900);
  });

  it("no multiplica dos veces el gasto real ni baja de su coste", () => {
    expect(hobbyPrice("plush", 180, 2, 400).priceCents).toBe(2800);
    expect(hobbyPrice("keychain", 60, 1, 710).priceCents).toBe(710);
  });
});
