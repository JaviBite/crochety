"use server";

import { estimateOrder, type EstimateInput } from "@/lib/ai/estimate-order";
import { estimateYarn, type UsageInput } from "@/lib/ai/estimate-yarn";
import { auth } from "@/lib/auth";

export async function estimateOrderAction(input: EstimateInput) {
  const session = await auth();
  if (!session?.user) return { error: "estimateUnauthorized" } as const;

  try {
    const estimate = await estimateOrder(input);
    if (estimate) return estimate;
  } catch {
    // No exponer claves ni mensajes internos del proveedor.
  }
  return { error: "estimateUnavailable" } as const;
}

export async function estimateYarnAction(input: UsageInput) {
  const session = await auth();
  if (!session?.user) return { error: "usageUnauthorized" } as const;

  try {
    const usage = await estimateYarn(input);
    if (usage) return { usage };
  } catch {
    // Dejar intactos los valores manuales si falla el proveedor.
  }
  return { error: "usageUnavailable" } as const;
}
