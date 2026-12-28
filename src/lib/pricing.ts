// Calculadora de precio sugerido de un pedido a partir de sus materiales
// (OrderMaterial). Compartida por el formulario (cliente) y los tests.

export type PricedLine = {
  /** Precio unitario del material en céntimos. */
  priceCents: number;
  /** Unidades/ovillos usados; admite fracciones (media madeja = 0.5). */
  quantity: number;
};

/** Coste total de materiales, redondeando cada línea al céntimo. */
export function materialsCostCents(lines: PricedLine[]): number {
  return lines.reduce(
    (sum, line) => sum + Math.round(line.priceCents * line.quantity),
    0,
  );
}

/**
 * Precio sugerido: coste de materiales × multiplicador (mano de obra y
 * margen), redondeado hacia arriba al múltiplo de 0,50 € para que quede un
 * precio "de tienda".
 */
export function suggestedPriceCents(
  costCents: number,
  multiplier: number,
): number {
  if (costCents <= 0 || multiplier <= 0) return 0;
  return Math.ceil((costCents * multiplier) / 50) * 50;
}

export const HOBBY_RATE_CENTS = 400;

// Objetivo por pieza, con materiales incluidos. Una pieza compleja puede
// superar la referencia habitual. Si hay costes reales siempre se cubren.
const hobbyRanges = {
  keychain: { min: 450, max: 550, supplies: 100 },
  plush: { min: 1000, max: 2000, supplies: 300 },
  complex: { min: 0, max: Infinity, supplies: 500 },
  other: { min: 0, max: 2000, supplies: 100 },
};

export function hobbyPrice(
  kind: keyof typeof hobbyRanges,
  minutesPerUnit: number,
  quantity: number,
  costCents: number,
) {
  const { min, max, supplies } = hobbyRanges[kind];
  const materials = costCents || supplies * quantity;
  const labor = (minutesPerUnit * quantity * HOBBY_RATE_CENTS) / 60;
  const rounded = Math.round((materials + labor) / 50) * 50;
  const priceCents = Math.max(materials, min * quantity, Math.min(rounded, max * quantity));
  return { priceCents, materials, minutesPerUnit, kind };
}
