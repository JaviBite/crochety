"use server";

import { revalidatePath } from "next/cache";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { auth } from "@/lib/auth";
import { isValidUploadPath } from "@/lib/files";
import { deleteUpload } from "@/lib/files.server";
import { parseOrderForm, type OrderInput } from "@/lib/forms";
import { isForeignKeyViolation, prisma } from "@/lib/prisma";
import { InsufficientStock, reconcileStock } from "@/lib/order-stock";
import { orderStatusSchema } from "@/lib/validations";

export type ActionState = { error: string } | null;

/** Cambia el estado en línea desde la fila/tarjeta del listado. */
export async function updateOrderStatus(
  id: string,
  status: string,
): Promise<{ error: string } | void> {
  const session = await auth();
  if (!session?.user) return { error: "No autorizado" };

  const parsed = orderStatusSchema.safeParse(status);
  if (!parsed.success) return { error: "Estado no válido" };

  try {
    await prisma.order.update({
      where: { id },
      data: { status: parsed.data },
    });
  } catch {
    return { error: "No se pudo cambiar el estado" };
  }
  revalidatePath("/", "layout");
}

/** Lee `photoPath` del form: "" = sin foto; pathname válido = foto subida. */
function readPhotoPath(formData: FormData): string | null {
  const raw = String(formData.get("photoPath") ?? "").trim();
  return raw && isValidUploadPath(raw) ? raw : null;
}

export async function createOrder(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await auth();
  if (!session?.user) return { error: "No autorizado" };

  const parsed = parseOrderForm(formData);
  if (!parsed.ok) return { error: parsed.error };
  // Tolerancias del parser: rastro en logs (el usuario ya ve los avisos
  // en ámbar en el form antes de enviar).
  if (parsed.warning) console.warn("[form]", parsed.warning);

  const photoPath = readPhotoPath(formData);

  return saveOrder(parsed.data, photoPath);
}

export async function updateOrder(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await auth();
  if (!session?.user) return { error: "No autorizado" };

  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Falta el identificador" };
  const parsed = parseOrderForm(formData);
  if (!parsed.ok) return { error: parsed.error };
  if (parsed.warning) console.warn("[form]", parsed.warning);
  return saveOrder(parsed.data, readPhotoPath(formData), id);
}

const stockSelect = {
  stockApplied: true,
  materials: { select: { materialId: true, quantity: true } },
} as const;

async function orderError(error: unknown) {
  const t = await getTranslations("Orders");
  if (error instanceof InsufficientStock) {
    return { error: t("insufficientStock", { name: error.material }) };
  }
  if (isForeignKeyViolation(error)) return { error: t("missingReference") };
  if (error && typeof error === "object" && "code" in error) {
    if (error.code === "P2034") return { error: t("stockConflict") };
    if (error.code === "P2025") return { error: t("missingOrder") };
  }
  throw error;
}

async function saveOrder(
  input: OrderInput,
  photoPath: string | null,
  id?: string,
): Promise<ActionState> {
  const { materials, extraAssignments, ...data } = input;
  const cover = photoPath ? { create: { path: photoPath, isCover: true } } : {};
  let oldCoverPath: string | null;
  try {
    oldCoverPath = await prisma.$transaction(async (tx) => {
      if (!id) {
        await tx.order.create({
          data: {
            ...data,
            photos: cover,
            extraAssignments: { create: extraAssignments },
            materials: { create: materials },
          },
        });
        await reconcileStock(tx, null, input);
        return null;
      }

      const previous = await tx.order.findUniqueOrThrow({
        where: { id },
        select: {
          ...stockSelect,
          photos: { where: { isCover: true }, select: { path: true } },
        },
      });
      const current = previous.photos[0]?.path ?? null;
      await tx.order.update({
        where: { id },
        data: {
          ...data,
          extraAssignments: { deleteMany: {}, create: extraAssignments },
          materials: { deleteMany: {}, create: materials },
          ...(photoPath !== current
            ? { photos: { deleteMany: { isCover: true }, ...cover } }
            : {}),
        },
      });
      await reconcileStock(tx, previous, input);
      return current !== photoPath ? current : null;
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    return orderError(error);
  }
  if (oldCoverPath) await deleteUpload(oldCoverPath);

  revalidatePath("/", "layout");
  redirect({ href: "/dashboard/pedidos", locale: await getLocale() });
  return null;
}

export async function deleteOrder(
  id: string,
): Promise<{ error: string } | void> {
  const session = await auth();
  if (!session?.user) return { error: "No autorizado" };

  try {
    const photos = await prisma.$transaction(async (tx) => {
      const previous = await tx.order.findUniqueOrThrow({
        where: { id },
        select: { ...stockSelect, photos: { select: { path: true } } },
      });
      await tx.order.delete({ where: { id } });
      await reconcileStock(tx, previous, null);
      return previous.photos;
    }, { isolationLevel: "Serializable" });
    for (const photo of photos) await deleteUpload(photo.path);
  } catch (error) {
    return orderError(error);
  }
  revalidatePath("/", "layout");
}
