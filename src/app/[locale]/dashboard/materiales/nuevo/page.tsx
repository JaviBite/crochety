import { getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { uploaderLocation } from "@/lib/inventory";
import { prisma } from "@/lib/prisma";
import { getMaterialLocations } from "@/lib/settings";
import { MaterialForm } from "../material-form";

export default async function NewMaterialPage() {
  const [t, tags, brands, locations, session] = await Promise.all([
    getTranslations("Materials"),
    prisma.tag.findMany({ orderBy: { name: "asc" }, select: { name: true } }),
    prisma.material.findMany({
      where: { brand: { not: null } },
      distinct: ["brand"],
      select: { brand: true },
      orderBy: { brand: "asc" },
    }),
    getMaterialLocations(),
    auth(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h1-display">{t("newTitle")}</h1>
        <p className="text-muted-foreground">{t("newDescription")}</p>
      </div>
      <MaterialForm
        suggestions={tags.map((tag) => tag.name)}
        brands={brands.map((material) => material.brand!)}
        locations={locations}
        defaultLocation={uploaderLocation(session?.user?.name)}
      />
    </div>
  );
}
