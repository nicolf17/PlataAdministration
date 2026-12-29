"use server";

import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUserId } from "@/lib/auth";
import { normalizeText } from "@/lib/rules";
import { limitReached, str, refreshAll, type ActionState } from "@/lib/action-utils";

const CATEGORY_COLORS = [
  "#34d399",
  "#60a5fa",
  "#f59e0b",
  "#a78bfa",
  "#f87171",
  "#22d3ee",
  "#fb7185",
  "#a3e635",
];

/** "hogar" y "Hogar" son la misma categoría. */
async function nameTaken(
  userId: string,
  name: string,
  type: "INCOME" | "EXPENSE",
  parentId: string | null,
  exceptId?: string,
) {
  const siblings = await prisma.category.findMany({
    where: { userId, type, parentId },
    select: { id: true, name: true },
  });
  return siblings.some(
    (item) => item.id !== exceptId && normalizeText(item.name) === normalizeText(name),
  );
}

export async function createCategory(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const name = str(formData, "name");
  if (name.length < 2) {
    return { ok: false, message: "Escribe un nombre de al menos 2 letras." };
  }
  if (name.length > 30) {
    return { ok: false, message: "El nombre no puede pasar de 30 letras." };
  }

  const type = z.enum(["INCOME", "EXPENSE"]).safeParse(str(formData, "type"));
  if (!type.success) {
    return { ok: false, message: "Tipo de categoría inválido." };
  }

  const userId = await requireUserId();
  if (await nameTaken(userId, name, type.data, null)) {
    return { ok: false, message: "Ya existe una categoría con ese nombre." };
  }

  const full = limitReached(await prisma.category.count({ where: { userId } }));
  if (full) return full;
  const count = await prisma.category.count({
    where: { userId, type: type.data },
  });
  await prisma.category.create({
    data: {
      name,
      type: type.data,
      color: CATEGORY_COLORS[count % CATEGORY_COLORS.length],
      userId,
    },
  });

  await refreshAll();
  return { ok: true, message: "Categoría creada." };
}

export async function deleteCategory(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const id = str(formData, "id");
  if (!id) return { ok: false, message: "Categoría inválida." };
  const userId = await requireUserId();

  // Sin categoría, el movimiento fijo no se podría registrar.
  if (await prisma.recurringExpense.count({ where: { userId, categoryId: id } })) {
    return { ok: false, message: "La usa un movimiento fijo. Cámbialo o quítalo primero." };
  }

  // Todo movimiento lleva categoría: sin ninguna de ese tipo no se podría anotar.
  const category = await prisma.category.findFirst({ where: { id, userId }, select: { type: true } });
  if (!category) return { ok: false, message: "Esa categoría ya no existe." };
  if ((await prisma.category.count({ where: { userId, type: category.type } })) <= 1) {
    const kind = category.type === "EXPENSE" ? "gasto" : "ingreso";
    return { ok: false, message: `Es tu única categoría de ${kind}. Crea otra antes de eliminarla.` };
  }

  const used = await prisma.transaction.count({
    where: { userId, categoryId: id },
  });
  const deleted = await prisma.category.deleteMany({ where: { id, userId } });
  if (deleted.count === 0) return { ok: false, message: "Esa categoría ya no existe." };
  await refreshAll();
  return {
    ok: true,
    message:
      used > 0
        ? `Categoría eliminada. ${used} ${used === 1 ? "movimiento quedó" : "movimientos quedaron"} sin categoría.`
        : "Categoría eliminada.",
  };
}

export async function renameCategory(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const id = str(formData, "id");
  const name = str(formData, "name");
  if (name.length < 2 || name.length > 30) {
    return { ok: false, message: "Escribe un nombre de entre 2 y 30 letras." };
  }

  const userId = await requireUserId();
  const category = await prisma.category.findFirst({
    where: { id, userId },
    select: { type: true, parentId: true },
  });
  if (!category) return { ok: false, message: "Esa categoría ya no existe." };

  if (await nameTaken(userId, name, category.type, category.parentId, id)) return { ok: false, message: "Ya existe una categoría con ese nombre." };

  await prisma.category.updateMany({ where: { id, userId }, data: { name } });
  await refreshAll();
  return { ok: true, message: "Categoría actualizada." };
}
