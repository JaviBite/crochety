// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import es from "../../../../../messages/es.json";
import { OrderForm, type OrderFormValues } from "./order-form";
import { estimateOrderAction } from "./estimate-action";

vi.mock("./actions", () => ({ createOrder: vi.fn(), updateOrder: vi.fn() }));
vi.mock("./estimate-action", () => ({ estimateOrderAction: vi.fn() }));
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
  id: "o", name: "Rana y flor", quantity: 2, priceCents: 1600,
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
        materials={[{ id: "m", name: "Hilo", priceCents: 210 }]}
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
  vi.mocked(estimateOrderAction).mockResolvedValueOnce({ priceCents: 2740, reason: "Dos piezas" });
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
  expect(screen.queryByText("Dos piezas")).not.toBeInTheDocument();
});

it("conserva el precio manual cuando falla el proveedor", async () => {
  vi.mocked(estimateOrderAction).mockRejectedValueOnce(new Error("sin conexión"));
  const data = renderForm();
  fireEvent.click(screen.getByRole("button", { name: "Estimar precio con IA" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(es.Orders.estimateUnavailable);
  expect(data().get("priceEur")).toBe("16");
});
