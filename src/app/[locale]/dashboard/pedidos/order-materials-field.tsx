"use client";

import { Calculator, Plus, X } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { ComboboxField } from "@/components/form/combobox-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { EstimateInput } from "@/lib/ai/estimate-order";
import { stockLevel, units, type MaterialUse } from "@/lib/inventory";
import { centsToEur, formatCents } from "@/lib/money";
import { materialsCostCents, suggestedPriceCents } from "@/lib/pricing";
import { PriceEstimate } from "./price-estimate";
import { YarnEstimate } from "./yarn-estimate";

export type MaterialOption = {
  id: string;
  name: string;
  priceCents: number;
  stock: number;
  category: string;
  location: string | null;
  skeinGrams: number | null;
};
export type OrderMaterialLine = MaterialUse;

type EditableLine = { materialId: string; amount: string; percent: boolean };

function lineQuantity({ amount, percent }: EditableLine) {
  return units(Number(amount) / (percent ? 100 : 1));
}

function amountFor(quantity: number, percent: boolean) {
  return String(units(quantity * (percent ? 100 : 1)));
}

export function OrderMaterialsField({
  materials,
  initialLines = [],
  initialApplied,
  threshold,
  patternIds,
  estimateInput,
  onApplySuggested,
}: {
  materials: MaterialOption[];
  initialLines?: OrderMaterialLine[];
  initialApplied: boolean;
  threshold: number;
  patternIds: string[];
  estimateInput: Omit<EstimateInput, "costCents">;
  onApplySuggested: (priceEur: number) => void;
}) {
  const t = useTranslations("Orders");
  const tMaterials = useTranslations("Materials");
  const locale = useLocale();
  const format = useFormatter();
  const byId = useMemo(() => new Map(materials.map((m) => [m.id, m])), [materials]);
  const [lines, setLines] = useState<EditableLine[]>(() => initialLines.map((line) => {
    const percent = byId.get(line.materialId)?.category === "LANA";
    return { materialId: line.materialId, amount: amountFor(line.quantity, percent), percent };
  }));
  const [applyStock, setApplyStock] = useState(initialApplied);
  const [multiplier, setMultiplier] = useState("3");

  const selected = lines.filter((line) => line.materialId);
  const usage = selected.map((line) => ({ materialId: line.materialId, quantity: lineQuantity(line) }));
  const yarns = selected.flatMap(({ materialId }) => {
    const item = byId.get(materialId);
    return item?.category === "LANA" ? [item] : [];
  });
  const usageInput = {
    name: estimateInput.name, quantity: estimateInput.quantity, patternIds,
    yarnIds: yarns.map((yarn) => yarn.id),
  };

  function updateLine(index: number, patch: Partial<EditableLine>) {
    setLines((current) =>
      current.map((line, i) => i === index ? { ...line, ...patch } : line),
    );
  }

  function applyUsage(proposal: MaterialUse[]) {
    setLines((current) => current.map((line) => {
      const match = proposal.find((item) => item.materialId === line.materialId);
      return match ? { ...line, amount: amountFor(match.quantity, line.percent) } : line;
    }));
  }

  const costCents = materialsCostCents(usage.map(({ materialId, quantity }) => ({
    priceCents: byId.get(materialId)?.priceCents ?? 0, quantity: quantity > 0 ? quantity : 0,
  })));
  const suggestedCents = suggestedPriceCents(costCents, Number(multiplier) || 0);
  const options = useMemo(() => materials.map((material) => ({
    value: material.id,
    label: [material.name, material.location, formatCents(material.priceCents, locale)].filter(Boolean).join(" · "),
  })), [materials, locale]);

  return (
    <div className="min-w-0 space-y-3 rounded-xl border p-4">
      <input type="hidden" name="materials" value={JSON.stringify(usage)} />
      <input type="hidden" name="stockApplied" value={String(applyStock)} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label>{t("materialsTitle")}</Label>
        <Button type="button" variant="outline" size="sm"
          disabled={lines.length >= materials.length}
          onClick={() => setLines([...lines, { materialId: "", amount: "1", percent: false }])}>
          <Plus className="size-4" /> {t("addMaterial")}
        </Button>
      </div>

      {lines.length === 0 && (
        <p className="text-sm text-muted-foreground">{t("materialsEmpty")}</p>
      )}
      {selected.length < lines.length && (
        <p className="text-xs text-amber-700 dark:text-amber-300">
          {t("materialsWarning", { count: lines.length - selected.length })}
        </p>
      )}
      {lines.map((line, index) => {
        const item = byId.get(line.materialId);
        const yarn = item?.category === "LANA";
        const original = initialApplied
          ? initialLines.find((prev) => prev.materialId === line.materialId)?.quantity ?? 0
          : 0;
        const remaining = units((item?.stock ?? 0) + original - lineQuantity(line));
        const level = stockLevel(remaining, threshold);
        const number = (n: number) => format.number(n, { maximumFractionDigits: 6 });
        return (
          <div key={index} className="space-y-2 rounded-xl bg-muted/50 p-3">
            <div className="flex min-w-0 items-center gap-1">
              <ComboboxField
                name={`materialId-${index}`}
                value={line.materialId}
                onValueChange={(materialId) => {
                  if (materialId === line.materialId) return;
                  const percent = byId.get(materialId)?.category === "LANA";
                  updateLine(index, { materialId, percent, amount: percent ? "" : "1" });
                }}
                options={options.filter((option) => option.value === line.materialId ||
                  !selected.some((other) => other.materialId === option.value))}
                placeholder={t("selectMaterial")}
                className="min-w-0 flex-1 bg-background"
              />
              <Button type="button" variant="ghost" size="icon-sm"
                aria-label={t("removeMaterial")}
                className="shrink-0 text-muted-foreground hover:text-destructive"
                onClick={() => setLines(lines.filter((_, i) => i !== index))}>
                <X />
              </Button>
            </div>
            {item && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <Label htmlFor={`use-${index}`} className="text-xs">
                    {line.percent ? t("usedPercent") : t("materialQuantity")}
                  </Label>
                  <Input
                    id={`use-${index}`}
                    type="number" step="any" min={line.percent ? 0.0001 : 0.000001}
                    required className="h-8 w-24 bg-background"
                    value={line.amount}
                    onChange={(event) => updateLine(index, { amount: event.target.value })}
                  />
                  {yarn && (
                    <select aria-label={t("useUnit")} value={line.percent ? "percent" : "units"}
                      className="h-8 rounded-md border bg-background px-2 text-sm"
                      onChange={(event) => {
                        const percent = event.target.value === "percent";
                        updateLine(index, {
                          percent, amount: line.amount ? amountFor(lineQuantity(line), percent) : "",
                        });
                      }}>
                      <option value="percent">%</option>
                      <option value="units">{t("skeins")}</option>
                    </select>
                  )}
                </div>
                {yarn && (
                  <p className="text-xs text-muted-foreground">
                    {t("skeinSize", { grams: item.skeinGrams ?? 100 })}
                    {!item.skeinGrams && <> · {t("assumedSkein")}</>}
                  </p>
                )}
                <p className="text-xs tabular-nums text-muted-foreground">
                  {tMaterials("inStock", { count: item.stock })}
                  {lineQuantity(line) > 0 && (
                    <span className={remaining < 0 || level ? "font-medium text-amber-800 dark:text-amber-300" : ""}>
                      {" · "}{remaining < 0
                        ? t("stockShortage", { amount: number(-remaining) })
                        : t("remaining", { amount: number(remaining) })}
                      {remaining >= 0 && level && <> · {tMaterials(level)}</>}
                    </span>
                  )}
                </p>
              </>
            )}
          </div>
        );
      })}
      {yarns.length > 0 && (
        <YarnEstimate
          key={JSON.stringify([usageInput, usage])}
          input={usageInput}
          names={yarns.map((yarn) => yarn.name)}
          onApply={applyUsage}
        />
      )}
      {selected.length > 0 && (
        <div className="flex items-start gap-2">
          <Checkbox id="applyStock" className="mt-0.5" checked={applyStock}
            onCheckedChange={(checked) => setApplyStock(checked === true)} />
          <div className="space-y-1">
            <Label htmlFor="applyStock">{t("applyStock")}</Label>
            <p className="text-xs text-muted-foreground">
              {initialApplied && !applyStock ? t("restoreStock") : t("stockHint")}
            </p>
          </div>
        </div>
      )}
      {initialApplied && !selected.length && (
        <p className="text-xs text-muted-foreground">{t("restoreStock")}</p>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t pt-3 text-sm">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <Calculator className="size-4" />
          {t("materialsCost", { cost: formatCents(costCents, locale) })}
        </span>
        <span className="flex items-center gap-1.5">
          ×
          <Input
            type="number"
            min={1}
            step="0.5"
            className="h-8 w-16"
            aria-label={t("multiplierLabel")}
            value={multiplier}
            onChange={(event) => setMultiplier(event.target.value)}
          />
        </span>
        <span className="font-medium">
          {t("suggestedPrice", {
            price: formatCents(suggestedCents, locale),
          })}
        </span>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={suggestedCents === 0}
          onClick={() => onApplySuggested(centsToEur(suggestedCents))}
        >
          {t("applySuggested")}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{t("suggestedHint")}</p>
      {/* Descartar respuestas antiguas, incluidas las que siguen en vuelo. */}
      <PriceEstimate
        key={JSON.stringify([estimateInput, costCents])}
        input={{ ...estimateInput, costCents }}
        onApply={onApplySuggested}
      />
    </div>
  );
}
