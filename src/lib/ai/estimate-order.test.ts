import { describe, expect, it, vi } from "vitest";
import { estimateOrder } from "./estimate-order";

const generate = vi.hoisted(() => vi.fn());
vi.mock("ai", () => ({ generateObject: generate }));
vi.mock("./provider", () => ({ getModel: async () => ({}) }));

const input = { name: "Rana", quantity: 2, patterns: ["Rana", "Flor"], costCents: 740 };

describe("estimateOrder", () => {
  it("solo pasa al modelo los datos anunciados y valida el total en céntimos", async () => {
    generate.mockResolvedValueOnce({ object: { totalEur: 23.45, reason: "Coste y tiempo" } });
    const data = { ...input, customer: "Privado", assignedToId: "usuario" };
    expect(await estimateOrder(data, "en")).toEqual({ priceCents: 2345, reason: "Coste y tiempo" });
    const request = generate.mock.lastCall![0];
    expect(JSON.parse(request.prompt)).toEqual({
      name: "Rana", quantity: 2, patterns: input.patterns, materialsEur: 7.4,
    });
    expect(request.system).toContain("inglés");
  });

  it.each([0, -5, 7.39, 3e8, Infinity])("descarta un precio inservible de %s", async (totalEur) => {
    generate.mockResolvedValueOnce({ object: { totalEur, reason: "Ejemplo" } });
    expect(await estimateOrder(input, "es")).toBeNull();
  });

  it("valida la petición antes de llamar al modelo", async () => {
    generate.mockClear();
    await expect(estimateOrder({ ...input, quantity: 0 }, "es")).rejects.toThrow();
    expect(generate).not.toHaveBeenCalled();
  });
});
