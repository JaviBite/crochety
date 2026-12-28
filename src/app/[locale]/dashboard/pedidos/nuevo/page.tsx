import { getTranslations } from "next-intl/server";
import { getLowStockThreshold } from "@/lib/settings";
import { prisma } from "@/lib/prisma";
import { OrderForm } from "../order-form";

export default async function NewOrderPage() {
  const t = await getTranslations("Orders");
  const [users, patterns, materials, customers, threshold] = await Promise.all([
    prisma.user.findMany({
      select: { id: true, name: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.pattern.findMany({
      select: { id: true, title: true },
      orderBy: { title: "asc" },
    }),
    prisma.material.findMany({
      select: {
        id: true, name: true, priceCents: true, category: true, stock: true,
        location: true, skeinGrams: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.order.findMany({
      where: { customer: { not: null } },
      distinct: ["customer"],
      select: { customer: true },
      orderBy: { customer: "asc" },
    }),
    getLowStockThreshold(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h1-display">{t("newTitle")}</h1>
        <p className="text-muted-foreground">{t("newDescription")}</p>
      </div>
      <OrderForm
        users={users}
        patterns={patterns}
        materials={materials}
        threshold={threshold}
        customers={customers.map((order) => order.customer!)}
      />
    </div>
  );
}
