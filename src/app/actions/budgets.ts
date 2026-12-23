"use server";

import { requireUserId } from "@/lib/auth";
import { effectiveBudgets } from "@/lib/budgets";
import { currentMonthKey, isValidMonthKey, monthLabel, shiftMonth } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { parseAmountToMinor } from "@/lib/money";
import { str, refreshAll, type ActionState } from "@/lib/action-utils";

/**
 * Fija el límite desde `month` en adelante (0 = quitarlo). Si `month` ya pasó,
 * el cambio queda solo en ese mes: antes se fija el siguiente con lo que tenía.
 */
async function setLimit(userId: string, categoryId: string, month: string, limitMinor: number) {
  const next = shiftMonth(month, 1);
  const rows = await prisma.budget.findMany({
    where: { userId, categoryId, month: { lte: next } },
    select: { categoryId: true, month: true, limitMinor: true },
  });
  const isPast = month < currentMonthKey();
  const pinNext = isPast && !rows.some((row) => row.month === next);

  await prisma.$transaction([
    ...(pinNext
      ? [
          prisma.budget.create({
            data: {
              userId,
              categoryId,
              month: next,
              limitMinor: effectiveBudgets(rows, next)[0]?.limitMinor ?? 0,
            },
          }),
        ]
      : []),
    // Quitar un límite vigente también descarta los que se hubieran puesto a futuro.
    ...(limitMinor === 0 && !isPast
      ? [prisma.budget.deleteMany({ where: { userId, categoryId, month: { gt: month } } })]
      : []),
    prisma.budget.upsert({
      where: { userId_categoryId_month: { userId, categoryId, month } },
      create: { userId, categoryId, month, limitMinor },
      update: { limitMinor },
    }),
  ]);
}

export async function upsertBudget(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const categoryId = str(formData, "categoryId");
  const month = str(formData, "month");
  const limitMinor = parseAmountToMinor(str(formData, "limit"));

  if (!categoryId) return { ok: false, message: "Elige una categoría." };
  if (!isValidMonthKey(month)) return { ok: false, message: "Mes inválido." };
  if (!limitMinor) return { ok: false, message: "El límite debe ser mayor a cero." };

  const userId = await requireUserId();
  const category = await prisma.category.findFirst({
    where: { id: categoryId, userId },
    select: { id: true },
  });
  if (!category) return { ok: false, message: "Esa categoría no existe en tu cuenta." };

  await setLimit(userId, categoryId, month, limitMinor);
  await refreshAll();
  return {
    ok: true,
    message:
      month < currentMonthKey()
        ? `Límite guardado solo para ${monthLabel(month)}.`
        : `Límite guardado: se repite cada mes desde ${monthLabel(month)}.`,
  };
}

/** `id` llega como "categoría:mes": el límite puede venir heredado de otro mes. */
export async function removeBudget(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const [categoryId, month] = str(formData, "id").split(":");
  if (!isValidMonthKey(month)) return { ok: false, message: "Mes inválido." };

  const userId = await requireUserId();
  const category = await prisma.category.findFirst({
    where: { id: categoryId, userId },
    select: { id: true },
  });
  if (!category) return { ok: false, message: "Ese límite ya no existe." };

  await setLimit(userId, categoryId, month, 0);
  await refreshAll();
  return { ok: true, message: "Límite eliminado." };
}
