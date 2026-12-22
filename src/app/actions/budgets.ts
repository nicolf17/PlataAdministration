"use server";

import { prisma } from "@/lib/db";
import { parseAmountToMinor } from "@/lib/money";
import { requireUserId } from "@/lib/auth";
import { str, refreshAll, type ActionState } from "@/lib/action-utils";

export async function upsertBudget(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const id = str(formData, "id");
  const categoryId = str(formData, "categoryId");
  const month = str(formData, "month");
  const limitMinor = parseAmountToMinor(str(formData, "limit"));

  if (!categoryId) {
    return { ok: false, message: "Elige una categoría." };
  }
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return { ok: false, message: "Mes inválido." };
  }
  if (!limitMinor) {
    return { ok: false, message: "El límite debe ser mayor a cero." };
  }

  const userId = await requireUserId();
  const category = await prisma.category.findFirst({
    where: { id: categoryId, userId },
    select: { id: true },
  });
  if (!category) {
    return { ok: false, message: "Esa categoría no existe en tu cuenta." };
  }

  if (id) {
    const existing = await prisma.budget.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!existing) {
      return { ok: false, message: "Ese presupuesto ya no existe." };
    }

    await prisma.budget.update({
      where: { id },
      data: { limitMinor },
    });

    await refreshAll();
    return { ok: true, message: "Presupuesto actualizado." };
  }

  await prisma.budget.upsert({
    where: { userId_categoryId_month: { userId, categoryId, month } },
    create: { categoryId, month, limitMinor, userId },
    update: { limitMinor },
  });

  await refreshAll();
  return { ok: true, message: "Presupuesto guardado." };
}