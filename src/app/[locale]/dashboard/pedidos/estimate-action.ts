"use server";

import { getLocale } from "next-intl/server";
import { estimateOrder, type EstimateInput } from "@/lib/ai/estimate-order";
import { auth } from "@/lib/auth";

export async function estimateOrderAction(input: EstimateInput) {
  const session = await auth();
  if (!session?.user) return { error: "estimateUnauthorized" } as const;

  try {
    const estimate = await estimateOrder(input, await getLocale());
    if (estimate) return estimate;
  } catch {
    // No exponer claves ni mensajes internos del proveedor.
  }
  return { error: "estimateUnavailable" } as const;
}
