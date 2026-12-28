import { describe, expect, it } from "vitest";
import { stockChanges, stockLevel, units, uploaderLocation } from "./inventory";

it("propone a quien sube el material sin introducir cadenas vacías", () => {
  expect(uploaderLocation(" Ana ")).toBe("Ana");
  expect(uploaderLocation(null)).toBeNull();
  expect(uploaderLocation("  ")).toBeNull();
});

it("avisa también al igualar el umbral fraccionario y respeta el apagado", () => {
  expect(stockLevel(0, 0)).toBeNull();
  expect(stockLevel(0, 0.25)).toBe("outOfStock");
  expect(stockLevel(0.25, 0.25)).toBe("lowStock");
  expect(stockLevel(0.26, 0.25)).toBeNull();
});

describe("stockChanges", () => {
  const item = (quantity: number) => ({ materialId: "a", quantity });
  it("descuenta, corrige diferencias y repone al borrar", () => {
    expect(stockChanges([], [item(0.25)]).get("a")).toBe(-0.25);
    expect(stockChanges([item(0.25)], [item(0.5)]).get("a")).toBe(-0.25);
    expect(stockChanges([item(0.25)], []).get("a")).toBe(0.25);
    expect(stockChanges([item(0.25)], [item(0.25)]).size).toBe(0);
  });
  it("no acumula residuos ni mezcla colores", () => {
    expect(units(0.1 + 0.2)).toBe(0.3);
    const changes = stockChanges([item(0.3)], [item(0.1), item(0.2), { materialId: "b", quantity: 1.5 }]);
    expect([...changes]).toEqual([["b", -1.5]]);
  });
});
