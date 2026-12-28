export type MaterialUse = { materialId: string; quantity: number };

export function uploaderLocation(name?: string | null) {
  return name?.trim() || null;
}

// OrderMaterial y stock guardan unidades, aunque el formulario muestre %.
export function units(value: number) {
  return Number(value.toFixed(6));
}

export function stockLevel(stock: number, threshold: number) {
  if (threshold <= 0 || stock > threshold) return null;
  return stock <= 0 ? "outOfStock" : "lowStock";
}

/** Cambio firmado del stock al sustituir solo el consumo confirmado. */
export function stockChanges(before: MaterialUse[], after: MaterialUse[]) {
  const changes = new Map<string, number>();
  for (const { materialId, quantity } of before) {
    changes.set(materialId, (changes.get(materialId) ?? 0) + quantity);
  }
  for (const { materialId, quantity } of after) {
    changes.set(materialId, (changes.get(materialId) ?? 0) - quantity);
  }
  for (const [id, delta] of changes) {
    const rounded = units(delta);
    if (!rounded) changes.delete(id);
    else changes.set(id, rounded);
  }
  return changes;
}
