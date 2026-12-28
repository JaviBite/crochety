// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import es from "../../../../../messages/es.json";
import { OrderForm, type OrderFormValues } from "./order-form";
import { estimateOrderAction, estimateYarnAction } from "./estimate-action";

vi.mock("./actions", () => ({ createOrder: vi.fn(), updateOrder: vi.fn() }));
vi.mock("./estimate-action", () => ({ estimateOrderAction: vi.fn(), estimateYarnAction: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({ Link: "a" }));
vi.mock("@/components/form/image-upload-field", () => ({ ImageUploadField: () => null }));

beforeAll(() => {
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
});
afterAll(() => { vi.unstubAllGlobals(); });

const order: OrderFormValues = {
  stockApplied: false, id: "o", name: "Rana y flor", quantity: 2, priceCents: 1600,
  patternId: "p1", assignedToId: "a", collectedById: null,
  extraAssignments: [{ patternId: "p2", assignedToId: "b" }],
  description: null, status: "EMPEZADO", dueDate: null, customer: "Cliente privado",
  isPublic: false, coverPhotoPath: null, materials: [{ materialId: "m", quantity: 2 }],
};

function renderForm() {
  const { container } = render(
    <NextIntlClientProvider locale="es" messages={es}>
      <OrderForm
        users={[{ id: "a", name: "Ana" }, { id: "b", name: "Bea" }]}
        patterns={[{ id: "p1", title: "Rana" }, { id: "p2", title: "Flor" }]}
        threshold={1}
        materials={[{
          id: "m", name: "Hilo", priceCents: 210, category: "LANA",
          stock: 3, location: "Ana", skeinGrams: 50,
        }]}
        order={order}
      />
    </NextIntlClientProvider>,
  );
  return () => new FormData(container.querySelector("form")!);
}

it("mantiene las parejas al eliminar la primera línea y añadir otra", () => {
  const data = renderForm();
  expect(data().getAll("assignedToId")).toEqual(["a", "b"]);
  fireEvent.click(screen.getByRole("button", { name: "Quitar línea 1" }));
  fireEvent.click(screen.getByRole("button", { name: "Añadir patrón" }));
  expect(data().getAll("patternId")).toEqual(["p2", ""]);
  expect(data().getAll("assignedToId")).toEqual(["b", ""]);
});

it("solo cambia el precio al aplicar la propuesta y la descarta al modificar el pedido", async () => {
  vi.mocked(estimateOrderAction).mockResolvedValueOnce({ priceCents: 2740, materials: 420, minutesPerUnit: 174, kind: "plush" });
  const data = renderForm();
  fireEvent.click(screen.getByRole("button", { name: "Estimar precio con IA" }));
  const result = await screen.findByRole("status");
  expect(estimateOrderAction).toHaveBeenCalledWith({
    name: "Rana y flor", quantity: 2, patterns: ["Rana", "Flor"], costCents: 420,
  });
  expect(data().get("priceEur")).toBe("16");
  fireEvent.click(within(result).getByRole("button", { name: "Aplicar" }));
  expect(data().get("priceEur")).toBe("27.40");
  fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Osito" } });
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});

it("conserva el precio manual cuando falla el proveedor", async () => {
  vi.mocked(estimateOrderAction).mockRejectedValueOnce(new Error("sin conexión"));
  const data = renderForm();
  fireEvent.click(screen.getByRole("button", { name: "Estimar precio con IA" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(es.Orders.estimateUnavailable);
  expect(data().get("priceEur")).toBe("16");
});

it("convierte entre porcentaje y ovillos y calcula el coste exacto sin descontar por defecto", () => {
  const data = renderForm();
  const amount = screen.getByLabelText(es.Orders.usedPercent);
  expect(amount).toHaveValue(200);
  expect(data().get("stockApplied")).toBe("false");
  fireEvent.change(amount, { target: { value: "25" } });
  expect(JSON.parse(String(data().get("materials")))).toEqual([{ materialId: "m", quantity: 0.25 }]);
  expect(screen.getByText(/Coste: 0,53/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(es.Orders.useUnit), { target: { value: "units" } });
  expect(amount).toHaveValue(0.25);
  fireEvent.click(screen.getByLabelText(es.Orders.applyStock));
  expect(data().get("stockApplied")).toBe("true");
});

it("espera confirmación para aplicar la IA y admite corregir el porcentaje", async () => {
  vi.mocked(estimateYarnAction).mockResolvedValueOnce({
    usage: [{ materialId: "m", quantity: 0.3, grams: 15 }],
  });
  const data = renderForm();
  fireEvent.click(screen.getByRole("button", { name: es.Orders.estimateUsage }));
  expect(await screen.findByText("15 g · 30 %")).toBeInTheDocument();
  expect(estimateYarnAction).toHaveBeenCalledWith({
    name: "Rana y flor", quantity: 2, patternIds: ["p1", "p2"], yarnIds: ["m"],
  });
  const amount = screen.getByLabelText(es.Orders.usedPercent);
  expect(amount).toHaveValue(200);
  fireEvent.click(screen.getByRole("button", { name: es.Orders.applyUsage }));
  expect(amount).toHaveValue(30);
  fireEvent.change(amount, { target: { value: "15.5" } });
  expect(JSON.parse(String(data().get("materials")))[0].quantity).toBe(0.155);
  expect(data().get("priceEur")).toBe("16");
  expect(data().get("stockApplied")).toBe("false");
});

it("un fallo de IA conserva el consumo manual y un cambio invalida el resultado", async () => {
  vi.mocked(estimateYarnAction).mockRejectedValueOnce(new Error("offline"));
  renderForm();
  const amount = screen.getByLabelText(es.Orders.usedPercent);
  fireEvent.change(amount, { target: { value: "210" } });
  expect(screen.getByText(/Quedarían 0,9/)).toHaveTextContent("Queda poco");
  fireEvent.click(screen.getByRole("button", { name: es.Orders.estimateUsage }));
  expect(await screen.findByRole("alert")).toHaveTextContent(es.Orders.usageUnavailable);
  expect(amount).toHaveValue(210);
  fireEvent.change(amount, { target: { value: "325" } });
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByText(/Faltarían 0,25/)).toBeInTheDocument();
});
