import { beforeEach, expect, it, vi } from "vitest";
import { estimateYarn } from "./estimate-yarn";

const { generate, materials, patterns } = vi.hoisted(() => ({
  generate: vi.fn(), materials: vi.fn(), patterns: vi.fn(),
}));
vi.mock("ai", () => ({ generateObject: generate }));
vi.mock("./provider", () => ({ getModel: async () => ({}) }));
vi.mock("@/lib/prisma", () => ({
  prisma: { material: { findMany: materials }, pattern: { findMany: patterns } },
}));

const input = { name: "Flor", quantity: 2, patternIds: ["p1"], yarnIds: ["secret-id", "m2"] };
beforeEach(() => {
  vi.clearAllMocks();
  materials.mockResolvedValue([
    { id: "m2", name: "Verde", skeinGrams: null, location: "Privada" },
    { id: "secret-id", name: "Rosa", skeinGrams: 50 },
  ]);
  patterns.mockResolvedValue([{ id: "p1", title: "Margarita", standardizedContent: "texto inválido" }]);
});

it("convierte gramos a fracciones de cada ovillo respetando el orden, la privacidad y el total", async () => {
  generate.mockResolvedValueOnce({ object: { grams: [15, 125] } });
  expect(await estimateYarn(input)).toEqual([
    { materialId: "secret-id", grams: 15, quantity: 0.3 },
    { materialId: "m2", grams: 125, quantity: 1.25 },
  ]);
  const prompt = generate.mock.lastCall![0].prompt;
  expect(prompt).not.toMatch(/secret-id|Privada|inválido/);
  expect(JSON.parse(prompt)).toMatchObject({
    quantity: 2, patterns: [{ title: "Margarita" }],
    yarns: [{ name: "Rosa", gramsPerSkein: 50 }, { name: "Verde", gramsPerSkein: 100 }],
  });
});

it("descarta listas parciales o inverosímiles", async () => {
  for (const grams of [[1], [1, 0], [-4, 45], [1000000, 20], [3, Infinity]]) {
    generate.mockResolvedValueOnce({ object: { grams } });
    expect(await estimateYarn(input)).toBeNull();
  }
});

it("no llama al modelo con lanas ausentes o repetidas", async () => {
  expect(await estimateYarn({ ...input, yarnIds: ["m2", "m2"] })).toBeNull();
  materials.mockResolvedValueOnce([]);
  expect(await estimateYarn(input)).toBeNull();
  expect(generate).not.toHaveBeenCalled();
});
