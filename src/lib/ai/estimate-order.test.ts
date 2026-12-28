import { describe, expect, it, vi } from "vitest";
import { estimateOrder } from "./estimate-order";

const generate = vi.hoisted(() => vi.fn());
vi.mock("ai", () => ({ generateObject: generate }));
vi.mock("./provider", () => ({ getModel: async () => ({}) }));

const input = { name: "Rana", quantity: 2, patterns: ["Rana", "Flor"], costCents: 740 };

describe("estimateOrder", () => {
  it("limita el prompt y aplica la tarifa local aunque el modelo sugiera otra", async () => {
    generate.mockResolvedValueOnce({ object: { kind: "plush", minutesPerUnit: 120, totalEur: 120 } });
    const data = { ...input, customer: "Privado", assignedToId: "usuario" };
    expect(await estimateOrder(data)).toMatchObject({ priceCents: 2350, materials: 740 });
    const request = generate.mock.lastCall![0];
    expect(JSON.parse(request.prompt)).toEqual({
      name: "Rana", quantity: 2, patterns: input.patterns, materialsEur: 7.4,
    });
    expect(request.system).toContain("4 €/h");
  });

  it.each([0, -5, Infinity, NaN])("descarta tiempos inválidos (%s)", async (minutesPerUnit) => {
    generate.mockResolvedValueOnce({ object: { kind: "complex", minutesPerUnit } });
    expect(await estimateOrder(input)).toBeNull();
  });

  it("valida la petición antes de llamar al modelo", async () => {
    generate.mockClear();
    await expect(estimateOrder({ ...input, quantity: 0 })).rejects.toThrow();
    expect(generate).not.toHaveBeenCalled();
  });
});
