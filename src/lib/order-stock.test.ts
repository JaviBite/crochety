import { expect, it, vi } from "vitest";
import type { Prisma } from "@/generated/prisma/client";
import { InsufficientStock, reconcileStock } from "./order-stock";

function mockInventory(stock: number) {
  const update = vi.fn();
  const material = { findMany: vi.fn().mockResolvedValue([{ id: "m", name: "Rosa", stock }]), update };
  return { tx: { material } as unknown as Prisma.TransactionClient, update };
}

const order = (quantity: number, stockApplied = true) => ({
  stockApplied, materials: [{ materialId: "m", quantity }],
});

it("no modifica inventario para pedidos previos ni al guardar de nuevo", async () => {
  const { tx, update } = mockInventory(0.3);
  await reconcileStock(tx, null, order(2, false));
  await reconcileStock(tx, order(2, false), null);
  await reconcileStock(tx, order(1), order(1));
  expect(update).not.toHaveBeenCalled();
});

it("confirma, ajusta y devuelve cantidades sin repetir el descuento", async () => {
  const { tx, update } = mockInventory(0.3);
  await reconcileStock(tx, order(1, false), order(0.1));
  expect(update).toHaveBeenLastCalledWith({ where: { id: "m" }, data: { stock: 0.2 } });
  await reconcileStock(tx, order(0.1), order(0.4));
  expect(update).toHaveBeenLastCalledWith({ where: { id: "m" }, data: { stock: 0 } });
  await reconcileStock(tx, order(0.1), order(0.4, false));
  expect(update).toHaveBeenLastCalledWith({ where: { id: "m" }, data: { stock: 0.4 } });
});

it("aborta la transacción si la cantidad supera las existencias", async () => {
  const { tx, update } = mockInventory(0.3);
  await expect(reconcileStock(tx, null, order(0.31))).rejects.toThrow(InsufficientStock);
  expect(update).not.toHaveBeenCalled();
});
