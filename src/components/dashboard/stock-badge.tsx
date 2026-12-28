import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { stockLevel } from "@/lib/inventory";

export function StockBadge({ stock, threshold }: { stock: number; threshold: number }) {
  const t = useTranslations("Materials");
  const level = stockLevel(stock, threshold);
  if (!level) return null;
  return (
    <Badge variant="outline" className={level === "outOfStock"
      ? "border-destructive/30 bg-destructive/10 text-destructive"
      : "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"}>
      {t(level)}
    </Badge>
  );
}
