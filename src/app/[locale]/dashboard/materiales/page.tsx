import { Boxes, Plus, TriangleAlert } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { AssetImage, } from "@/components/asset-image";
import { assetUrl } from "@/lib/assets";
import {
  MaterialCard,
  MaterialLinkBadge,
} from "@/components/dashboard/cards";
import { StockBadge } from "@/components/dashboard/stock-badge";
import { stockLevel } from "@/lib/inventory";
import { getLowStockThreshold } from "@/lib/settings";
import { ColorFilter } from "@/components/dashboard/color-filter";
import { ListSearch } from "@/components/dashboard/list-search";
import { RowActions } from "@/components/dashboard/row-actions";
import { TagChips, TagFilter } from "@/components/dashboard/tag-filter";
import { ViewToggle } from "@/components/dashboard/view-toggle";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Prisma } from "@/generated/prisma/client";
import { formatCents } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { colorFromParam, normalizeSearch, sortByColorSimilarity, textContains } from "@/lib/search";
import { parseView, viewCookieName } from "@/lib/view";
import { deleteMaterial } from "./actions";

const BASE_PATH = "/dashboard/materiales";
const SECTION = "materiales";

export default async function MaterialsPage({
  searchParams,
}: {
  searchParams: Promise<{ tag?: string; q?: string; color?: string; stock?: string }>;
}) {
  const { tag, q, color, stock } = await searchParams;
  const activeTag = tag?.toLowerCase();
  const search = normalizeSearch(q);
  const colorHex = colorFromParam(color);
  const view = parseView(
    (await cookies()).get(viewCookieName(SECTION))?.value,
    "grid",
  );

  const filters: Prisma.MaterialWhereInput[] = [];
  if (activeTag) filters.push({ tags: { some: { name: activeTag } } });
  if (search) {
    filters.push({
      OR: [
        { name: textContains(search) },
        { brand: textContains(search) },
        { location: textContains(search) },
        { fiberType: textContains(search) },
        // La búsqueda también mira las etiquetas (además del filtro ?tag=).
        { tags: { some: { name: textContains(search) } } },
      ],
    });
  }
  const hasFilters = filters.length > 0 || Boolean(colorHex);

  const [t, tCategory, locale, materials, filterTags, colorRows, threshold] =
    await Promise.all([
      getTranslations("Materials"),
      getTranslations("MaterialCategory"),
      getLocale(),
      prisma.material.findMany({
        where: hasFilters ? { AND: filters } : undefined,
        orderBy: { createdAt: "desc" },
        include: { tags: { select: { name: true }, orderBy: { name: "asc" } } },
      }),
      prisma.tag.findMany({
        where: { materials: { some: {} } },
        orderBy: { name: "asc" },
        select: { name: true },
      }),
      prisma.material.findMany({
        where: { colorHex: { not: null } },
        distinct: ["colorHex"],
        orderBy: { colorHex: "asc" },
        select: { colorHex: true },
      }),
      getLowStockThreshold(),
    ]);

  const onlyLow = stock === "low" && threshold > 0;
  const low = materials.filter((material) => stockLevel(material.stock, threshold));
  const materialsBySimilarity = sortByColorSimilarity(
    onlyLow ? low.sort((a, b) => a.stock - b.stock) : materials, colorHex,
  );

  // Filtros a conservar en los enlaces de tag/color (no perder la búsqueda).
  const preserve = { q: search, tag: activeTag, color, stock: onlyLow ? "low" : undefined };
  const colors = colorRows
    .map((row) => row.colorHex)
    .filter((hex): hex is string => hex != null);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="h1-display">{t("title")}</h1>
          <p className="text-muted-foreground">{t("description")}</p>
        </div>
        <Button asChild>
          <Link href="/dashboard/materiales/nuevo">
            <Plus className="size-4" />
            {t("add")}
          </Link>
        </Button>
      </div>

      {/* Toolbar compacta: búsqueda + vista + etiquetas + colores. */}
      <div className="space-y-3 rounded-2xl border bg-card p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <ListSearch className="min-w-56 flex-1" />
          {(low.length > 0 || onlyLow) && (
            <Button asChild size="sm" variant={onlyLow ? "secondary" : "outline"}>
              <Link
                href={{ pathname: BASE_PATH, query: { ...preserve, stock: onlyLow ? undefined : "low" } }}
                aria-current={onlyLow ? "page" : undefined}
              >
                <TriangleAlert className="size-4 text-amber-600 dark:text-amber-400" />
                {onlyLow ? t("showAllStock") : t("lowStockFilter", { count: low.length })}
              </Link>
            </Button>
          )}
          {(materialsBySimilarity.length > 0 || hasFilters) && (
            <ViewToggle section={SECTION} value={view} />
          )}
        </div>
        {(filterTags.length > 0 || colors.length > 0) && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-2">
            <TagFilter
              tags={filterTags.map((tag) => tag.name)}
              activeTag={activeTag}
              basePath={BASE_PATH}
              preserveQuery={preserve}
            />
            <ColorFilter
              colors={colors}
              activeColor={color}
              basePath={BASE_PATH}
              preserveQuery={preserve}
            />
          </div>
        )}
      </div>

      {materialsBySimilarity.length === 0 ? (
        <EmptyState
          icon={<Boxes className="size-6" />}
          title={hasFilters || onlyLow ? t("noResultsTitle") : t("emptyTitle")}
          description={
            hasFilters || onlyLow ? t("noResultsDescription") : t("emptyDescription")
          }
        />
      ) : view === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {materialsBySimilarity.map((material) => (
            <MaterialCard
              key={material.id}
              material={material}
              threshold={threshold}
              deleteAction={deleteMaterial.bind(null, material.id)}
              locale={locale}
            />
          ))}
        </div>
      ) : (
        <div className="divide-y overflow-hidden rounded-2xl border bg-card shadow-sm">
          {materialsBySimilarity.map((material) => (
            <div key={material.id} className="flex items-center gap-3 p-3">
              <AssetImage
                displaySize={48}
                src={material.photoPath ? assetUrl(material.photoPath) : null}
                alt={material.name}
                fallbackColor={material.colorHex}
                fallbackIcon={<Boxes className="size-5" />}
                className="size-12 shrink-0 rounded-lg border object-cover"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {material.colorHex && (
                    <span
                      aria-label={t("fieldColor")}
                      className="inline-block size-3.5 shrink-0 rounded-full border"
                      style={{ backgroundColor: material.colorHex }}
                    />
                  )}
                  <span className="font-medium text-foreground">
                    {material.name}
                  </span>
                  <Badge variant="secondary">
                    {tCategory(material.category)}
                  </Badge>
                  <StockBadge stock={material.stock} threshold={threshold} />
                  {material.link && (
                    <MaterialLinkBadge
                      href={material.link}
                      label={t("fieldLink")}
                    />
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  {t("inStock", { count: material.stock })} ·{" "}
                  {formatCents(material.priceCents, locale)}
                  {material.location && <span> · {material.location}</span>}
                </p>
                <TagChips tags={material.tags} basePath={BASE_PATH} />
              </div>
              <RowActions
                viewHref={`${BASE_PATH}/${material.id}`}
                editHref={`${BASE_PATH}/editar/${material.id}`}
                deleteAction={deleteMaterial.bind(null, material.id)}
                entityName={material.name}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
