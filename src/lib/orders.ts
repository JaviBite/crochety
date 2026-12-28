// Helpers de pedidos compartidos por listado y dashboard.

/** Vencido: fecha prevista anterior a hoy (00:00 local) y aún no cobrado. */
export function isOrderOverdue(order: {
  dueDate: Date | null;
  status: string;
}): boolean {
  if (!order.dueDate || order.status === "COBRADO") return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return order.dueDate < today;
}

/**
 * Quién cobra un pedido: si no se especificó (`collectedById` null, el caso
 * por defecto y de todos los pedidos anteriores al campo), lo cobra quien lo
 * tiene asignado; sin asignado tampoco, no se sabe quién tiene el dinero.
 */
export function resolveOrderCollectorId(order: {
  collectedById: string | null;
  assignedToId: string | null;
}): string | null {
  return order.collectedById ?? order.assignedToId;
}

type AssignmentCover = { pattern: { coverImagePath: string | null } | null };

/** Primera portada disponible según el orden de los patrones del pedido. */
export function patternCover(order: AssignmentCover & { extraAssignments: AssignmentCover[] }) {
  return order.pattern?.coverImagePath ??
    order.extraAssignments.find((line) => line.pattern?.coverImagePath)?.pattern?.coverImagePath ??
    null;
}

type AssignedLine = { assignedTo: { name: string } | null };

export function assignedNames(order: AssignedLine & { extraAssignments: AssignedLine[] }) {
  const names = [order, ...order.extraAssignments].flatMap((line) =>
    line.assignedTo ? [line.assignedTo.name] : [],
  );
  return [...new Set(names)].join(", ") || null;
}
