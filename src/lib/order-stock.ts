import type { Prisma } from "@/generated/prisma/client";
import { stockChanges, units, type MaterialUse } from "./inventory";

export class InsufficientStock extends Error {
  constructor(readonly material: string) {
    super("insufficientStock");
  }
}

type OrderStock = { stockApplied: boolean; materials: MaterialUse[] };

/** Se ejecuta dentro de la misma transacción serializable que el pedido.
 * El estado del pedido no determina si se ha confirmado el consumo. */
export async function reconcileStock(
  tx: Prisma.TransactionClient,
  previous: OrderStock | null,
  next: OrderStock | null,
) {
  const changes = stockChanges(
    previous?.stockApplied ? previous.materials : [],
    next?.stockApplied ? next.materials : [],
  );
  if (!changes.size) return;
  const materials = await tx.material.findMany({
    where: { id: { in: [...changes.keys()] } },
    select: { id: true, name: true, stock: true },
    orderBy: { id: "asc" },
  });
  // Las FK del pedido se encargan de las referencias que ya no existen.
  for (const { id, name, stock } of materials) {
    const remaining = units(stock + changes.get(id)!);
    if (remaining < 0) throw new InsufficientStock(name);
    await tx.material.update({ where: { id }, data: { stock: remaining } });
  }
}
