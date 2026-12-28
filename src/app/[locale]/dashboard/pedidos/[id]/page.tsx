import { ArrowLeft, Package, Pencil } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { AssetImage } from "@/components/asset-image";
import { assetUrl } from "@/lib/assets";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { formatCents } from "@/lib/money";
import { prisma } from "@/lib/prisma";

const BASE_PATH = "/dashboard/pedidos";

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [t, locale, format, order] = await Promise.all([
    getTranslations("Orders"),
    getLocale(),
    getFormatter(),
    prisma.order.findUnique({
      where: { id },
      include: {
        assignedTo: { select: { name: true } },
        collectedBy: { select: { name: true } },
        pattern: { select: { id: true, title: true } },
        extraAssignments: {
          orderBy: { position: "asc" },
          select: {
            assignedTo: { select: { name: true } },
            pattern: { select: { id: true, title: true } },
          },
        },
        materials: { include: { material: { select: { name: true, category: true, location: true } } } },
        photos: { orderBy: { createdAt: "asc" } },
      },
    }),
  ]);

  if (!order) notFound();

  return (
    <div className="space-y-6">
      <Link href={BASE_PATH} className="flex w-fit items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="size-3.5" />
        {t("detailBack")}
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="h1-display">{order.name}</h1>
            <StatusBadge status={order.status} kind="order" />
          </div>
          <p className="text-muted-foreground">{order.description ?? t("fieldDescription")}</p>
        </div>
        <Button asChild variant="outline">
          <Link href={`${BASE_PATH}/editar/${order.id}`}>
            <Pencil className="size-4" />
            {t("editTitle")}
          </Link>
        </Button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">{t("detailTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-foreground">{t("fieldQuantity")}</p>
                <p>{order.quantity}</p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-foreground">{t("fieldPrice")}</p>
                <p>{formatCents(order.priceCents, locale)}</p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-foreground">{t("fieldCustomer")}</p>
                <p>{order.customer ?? "—"}</p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-foreground">{t("fieldCollectedBy")}</p>
                {/* Sin cobrador explícito, se muestra el asignado (mismo fallback que el balance). */}
                <p>{order.collectedBy?.name ?? order.assignedTo?.name ?? "—"}</p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-foreground">{t("fieldDueDate")}</p>
                <p>{order.dueDate ? format.dateTime(order.dueDate, { dateStyle: "medium" }) : "—"}</p>
              </div>
            </div>
            <div className="rounded-xl border p-3">
              <p className="mb-2 font-medium text-foreground">{t("assignments")}</p>
              <ul className="divide-y">
                {[order, ...order.extraAssignments].map(({ pattern, assignedTo }, index) => (
                  <li key={index} className="flex items-center justify-between gap-3 py-1.5">
                    {pattern ? (
                      <Link className="break-words text-primary hover:underline"
                        href={`/dashboard/patrones/${pattern.id}`}>
                        {pattern.title}
                      </Link>
                    ) : <span>—</span>}
                    <span>{assignedTo?.name ?? "—"}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border p-3">
              <div className="mb-2 flex items-center gap-2 text-foreground">
                <Package className="size-4" />
                <span className="font-medium">{t("materialsTitle")}</span>
              </div>
              {order.stockApplied && (
                <p className="text-xs text-primary">{t("stockRecorded")}</p>
              )}
              {order.materials.length === 0 ? (
                <p className="text-sm">{t("materialsEmpty")}</p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {order.materials.map((entry) => (
                    <li key={`${order.id}-${entry.materialId}`} className="flex items-center justify-between gap-2">
                      <Link className="hover:underline" href={`/dashboard/materiales/${entry.materialId}`}>
                        {entry.material.name}
                        {entry.material.location && <span> · {entry.material.location}</span>}
                      </Link>
                      <span className="shrink-0 text-foreground">
                        {entry.material.category === "LANA"
                          ? t("skeinPercent", { percent: format.number(entry.quantity * 100, { maximumFractionDigits: 4 }) })
                          : format.number(entry.quantity, { maximumFractionDigits: 6 })}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">{t("fieldPhoto")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {order.photos.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("fieldPhoto")}</p>
            ) : (
              <div className="grid gap-3">
                {order.photos.map((photo) => (
                  <AssetImage
                    displaySize="(min-width: 1024px) 480px, 100vw"
                    key={photo.id}
                    src={assetUrl(photo.path)}
                    alt={order.name}
                    className="w-full rounded-xl border object-cover"
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
