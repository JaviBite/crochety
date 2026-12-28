"use client";

import { Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { EstimateInput } from "@/lib/ai/estimate-order";
import { centsToEur, formatCents } from "@/lib/money";
import { HOBBY_RATE_CENTS } from "@/lib/pricing";
import { estimateOrderAction } from "./estimate-action";

export function PriceEstimate({ input, onApply }: {
  input: EstimateInput;
  onApply: (priceEur: number) => void;
}) {
  const t = useTranslations("Orders");
  const locale = useLocale();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Awaited<ReturnType<typeof estimateOrderAction>>>();

  function estimate() {
    start(async () => {
      try {
        setResult(await estimateOrderAction(input));
      } catch {
        setResult({ error: "estimateUnavailable" });
      }
    });
  }

  return (
    <div className="space-y-2 border-t pt-3">
      <Button type="button" size="sm" variant="outline" onClick={estimate}
        disabled={pending || !input.name.trim() || !Number.isInteger(input.quantity) || input.quantity < 1}>
        <Sparkles /> {pending ? t("estimating") : t("estimatePrice")}
      </Button>
      <p className="text-xs text-muted-foreground">{t("estimateHint")}</p>
      {result && !pending && ("error" in result ? (
        <p role="alert" className="text-sm text-destructive">{t(result.error)}</p>
      ) : (
        <div role="status" className="space-y-1 rounded-xl bg-muted p-3 text-sm">
          <div className="flex items-center justify-between gap-2">
            <strong>{t("estimatedPrice", { price: formatCents(result.priceCents, locale) })}</strong>
            <Button type="button" size="sm" onClick={() => onApply(centsToEur(result.priceCents))}>
              {t("applySuggested")}
            </Button>
          </div>
          <p>
            {t("effort", {
              minutes: result.minutesPerUnit,
              rate: formatCents(HOBBY_RATE_CENTS, locale),
              quantity: input.quantity,
            })}
          </p>
          <p>{t(input.costCents ? "knownCost" : "assumedCost", {
            cost: formatCents(result.materials, locale),
          })} {t("priceBand", { kind: result.kind })}</p>
        </div>
      ))}
    </div>
  );
}
