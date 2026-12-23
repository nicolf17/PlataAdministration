"use server";

import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { normalizeText } from "@/lib/rules";
import { limitReached, str, refreshAll, type ActionState } from "@/lib/action-utils";

export async function createRule(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const pattern = normalizeText(str(formData, "pattern"));
  if (pattern.length < 2 || pattern.length > 40) {
    return { ok: false, message: "Escribe un texto de entre 2 y 40 letras." };
  }

  const userId = await requireUserId();
  const category = await prisma.category.findFirst({
    where: { id: str(formData, "categoryId"), userId },
    select: { id: true, name: true, type: true },
  });
  if (!category) return { ok: false, message: "Elige una categoría." };

  // Una regla de gasto y otra de ingreso pueden compartir texto (compra y reembolso).
  const repeated = await prisma.categoryRule.findFirst({
    where: { userId, pattern, category: { type: category.type } },
    select: { id: true },
  });
  if (repeated) return { ok: false, message: "Ya tienes una regla con ese texto." };

  const full = limitReached(await prisma.categoryRule.count({ where: { userId } }));
  if (full) return full;
  await prisma.categoryRule.create({ data: { userId, pattern, categoryId: category.id } });
  await refreshAll();
  return { ok: true, message: `Listo: «${pattern}» irá a ${category.name}.` };
}

export async function deleteRule(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const deleted = await prisma.categoryRule.deleteMany({
    where: { id: str(formData, "id"), userId },
  });
  if (deleted.count === 0) return { ok: false, message: "Esa regla ya no existe." };
  await refreshAll();
  return { ok: true, message: "Regla eliminada." };
}
