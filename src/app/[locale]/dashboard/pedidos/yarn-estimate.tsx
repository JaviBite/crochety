"use client";

import { Sparkles } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { UsageInput } from "@/lib/ai/estimate-yarn";
import type { MaterialUse } from "@/lib/inventory";
import { estimateYarnAction } from "./estimate-action";

export function YarnEstimate({ input, names, onApply }: {
  input: UsageInput;
  names: string[];
  onApply: (lines: MaterialUse[]) => void;
}) {
  const t = useTranslations("Orders");
  const format = useFormatter();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Awaited<ReturnType<typeof estimateYarnAction>>>();

  function estimate() {
    start(async () => {
      try {
        setResult(await estimateYarnAction(input));
      } catch {
        setResult({ error: "usageUnavailable" });
      }
    });
  }

  return (
    <div className="space-y-2">
      <Button type="button" size="sm" variant="outline" onClick={estimate}
        disabled={pending || !input.name.trim() || !Number.isInteger(input.quantity) || input.quantity < 1}>
        <Sparkles /> {pending ? t("estimating") : t("estimateUsage")}
      </Button>
      <p className="text-xs text-muted-foreground">{t("usageHint")}</p>
      {result && !pending && (result.error ? (
        <p role="alert" className="text-sm text-destructive">{t(result.error)}</p>
      ) : (
        <div role="status" className="space-y-2 rounded-xl bg-muted p-3 text-sm">
          <strong>{t("usageSuggestion")}</strong>
          {result.usage.map(({ materialId, quantity, grams }, i) => (
            <p key={materialId} className="flex flex-wrap justify-between gap-x-2">
              <span>{names[i]}</span>
              <span className="font-medium tabular-nums">
                {format.number(grams)} g · {format.number(quantity * 100, { maximumFractionDigits: 4 })} %
              </span>
            </p>
          ))}
          <Button type="button" size="sm" onClick={() => onApply(result.usage)}>
            {t("applyUsage")}
          </Button>
        </div>
      ))}
    </div>
  );
}
