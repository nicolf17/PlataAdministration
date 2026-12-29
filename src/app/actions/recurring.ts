"use server";

import { requireUserId } from "@/lib/auth";
import { limitReached, str, refreshAll, type ActionState } from "@/lib/action-utils";
import { applyRecurring } from "@/lib/apply-recurring";
import { formatDate, parseInputDate, toInputDate, todayKey } from "@/lib/dates";
import { prisma } from "@/lib/db";
import type { CategoryType } from "@/generated/prisma/client";
import { parseAmountToMinor } from "@/lib/money";
import { parsePayer } from "@/lib/payer";
import { dateInMonth, nextDueDate } from "@/lib/recurring";

/** Crea un gasto o ingreso fijo o, si llega `id`, lo edita. */
export async function saveRecurring(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const id = str(formData, "id");
  const description = str(formData, "description");
  if (description.length < 2 || description.length > 80) {
    return { ok: false, message: "Escribe un nombre de entre 2 y 80 letras." };
  }
  const amountMinor = parseAmountToMinor(str(formData, "amount"));
  if (!amountMinor) return { ok: false, message: "Ingresa un monto mayor a cero." };
  const day = Number(str(formData, "day"));
  if (!Number.isInteger(day) || day < 1 || day > 31) {
    return { ok: false, message: "El día va del 1 al 31." };
  }

  const type: CategoryType = str(formData, "type") === "INCOME" ? "INCOME" : "EXPENSE";
  const label = type === "INCOME" ? "Ingreso fijo" : "Gasto fijo";

  const userId = await requireUserId();
  const category = await prisma.category.findFirst({
    where: { id: str(formData, "categoryId"), userId, type },
    select: { id: true },
  });
  if (!category) return { ok: false, message: "Elige una categoría." };

  const payer = parsePayer(str(formData, "payer"));
  const [account, card] = await Promise.all([
    payer.accountId
      ? prisma.account.findFirst({ where: { id: payer.accountId, userId }, select: { id: true } })
      : null,
    payer.cardId && type === "EXPENSE"
      ? prisma.creditCard.findFirst({ where: { id: payer.cardId, userId }, select: { id: true } })
      : null,
  ]);
  if (!account && !card && !payer.cash) return { ok: false, message: type === "INCOME" ? "Elige dónde entra." : "Elige con qué lo pagas." };

  const data = {
    type,
    description,
    amountMinor,
    day,
    categoryId: category.id,
    accountId: account?.id ?? null,
    creditCardId: card?.id ?? null,
  };

  const today = todayKey();
  let nextDate = nextDueDate(today, day);
  if (id) {
    const existing = await prisma.recurringExpense.findFirst({
      where: { id, userId },
      select: { nextDate: true },
    });
    if (!existing) return { ok: false, message: "Ese movimiento fijo ya no existe." };
    // Se mueve dentro del mes pendiente: así no se repite uno ya registrado.
    const pending = dateInMonth(toInputDate(existing.nextDate).slice(0, 7), day);
    if (pending > nextDate) nextDate = pending;
    await prisma.recurringExpense.updateMany({
      where: { id, userId },
      data: { ...data, nextDate: parseInputDate(nextDate) },
    });
  } else {
    const full = limitReached(await prisma.recurringExpense.count({ where: { userId } }));
    if (full) return full;
    await prisma.recurringExpense.create({
      data: { ...data, userId, nextDate: parseInputDate(nextDate) },
    });
  }

  if (nextDate <= today) await applyRecurring(userId);
  await refreshAll();
  const when =
    nextDate <= today
      ? "Se registró el de hoy."
      : `El próximo se registra el ${formatDate(parseInputDate(nextDate))}.`;
  return { ok: true, message: `${label} ${id ? "actualizado" : "creado"}. ${when}` };
}

export async function deleteRecurring(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const deleted = await prisma.recurringExpense.deleteMany({
    where: { id: str(formData, "id"), userId },
  });
  if (deleted.count === 0) return { ok: false, message: "Ese movimiento fijo ya no existe." };
  await refreshAll();
  return { ok: true, message: "Movimiento fijo eliminado." };
}
