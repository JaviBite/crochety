// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import es from "../../../../../messages/es.json";
import { MaterialForm, type MaterialFormValues } from "./material-form";

vi.mock("./actions", () => ({
  createMaterial: vi.fn(), updateMaterial: vi.fn(), addMaterialLocation: vi.fn(),
}));
vi.mock("@/i18n/navigation", () => ({ Link: "a" }));
vi.mock("./material-color-field", () => ({ MaterialColorField: () => null }));

beforeAll(() => {
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
});
afterAll(() => { vi.unstubAllGlobals(); });

function renderLocation(material?: MaterialFormValues) {
  const { container } = render(
    <NextIntlClientProvider locale="es" messages={es}>
      <MaterialForm material={material} locations={["Caja"]} defaultLocation="Ana" />
    </NextIntlClientProvider>,
  );
  return () => new FormData(container.querySelector("form")!).get("location");
}

it("propone a quien sube la lana aunque no figure en Ajustes y permite quitarlo", () => {
  const location = renderLocation();
  expect(location()).toBe("Ana");
  fireEvent.click(screen.getByRole("button", { name: es.Forms.comboboxClear }));
  expect(location()).toBe("");
});

it.each(["Bea", null])("al editar conserva la ubicación guardada (%s)", (location) => {
  const read = renderLocation({
    id: "m", name: "Lana", category: "LANA", stock: 1, skeinGrams: 50, location,
    link: null, brand: null, colorHex: null, fiberType: null, weight: null, priceCents: 500,
    photoPath: null, tags: [],
  });
  expect(read()).toBe(location ?? "");
});
