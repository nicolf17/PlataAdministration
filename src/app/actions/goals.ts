"use server";

import { requireUserId } from "@/lib/auth";
import { parseInputDate, toInputDate } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { MAX_GOAL_MINOR } from "@/lib/goals";
import { formatMoney, parseAmountToMinor } from "@/lib/money";
import { str, refreshAll, type ActionState } from "@/lib/action-utils";

export async function saveGoal(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const id = str(formData, "id");
  const name = str(formData, "name");
  if (name.length < 2 || name.length > 40) {
    return { ok: false, message: "Escribe un nombre de entre 2 y 40 letras." };
  }

  const targetMinor = parseAmountToMinor(str(formData, "target"));
  if (!targetMinor) return { ok: false, message: "La meta debe ser mayor a cero." };
  if (targetMinor > MAX_GOAL_MINOR) {
    return { ok: false, message: `El máximo por meta es ${formatMoney(MAX_GOAL_MINOR)}.` };
  }

  const dateRaw = str(formData, "targetDate");
  const targetDate = dateRaw ? parseInputDate(dateRaw) : null;
  if (targetDate && Number.isNaN(targetDate.getTime())) {
    return { ok: false, message: "La fecha no es válida." };
  }

  const userId = await requireUserId();
  const data = { name, targetMinor, targetDate };

  if (id) {
    const updated = await prisma.savingsGoal.updateMany({ where: { id, userId }, data });
    if (updated.count === 0) return { ok: false, message: "Esa meta ya no existe." };
  } else {
    if (targetDate && dateRaw < toInputDate(new Date())) {
      return { ok: false, message: "Elige una fecha futura." };
    }
    await prisma.savingsGoal.create({ data: { ...data, userId } });
  }

  await refreshAll();
  return { ok: true, message: id ? "Meta actualizada." : "Meta creada." };
}

export async function addContribution(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const withdraw = str(formData, "op") === "withdraw";
  const amountMinor = parseAmountToMinor(str(formData, "amount"));
  if (!amountMinor) return { ok: false, message: "Ingresa un monto mayor a cero." };

  const userId = await requireUserId();
  const goalId = str(formData, "goalId");

  // En una transacción: dos envíos seguidos no pueden dejar la meta en negativo.
  const error = await prisma.$transaction(async (db) => {
    const goal = await db.savingsGoal.findFirst({
      where: { id: goalId, userId },
      select: { id: true },
    });
    if (!goal) return "Esa meta ya no existe.";

    const { _sum } = await db.goalContribution.aggregate({
      where: { goalId },
      _sum: { amountMinor: true },
    });
    const saved = _sum.amountMinor ?? 0;
    if (withdraw && amountMinor > saved) {
      return `Solo puedes retirar hasta ${formatMoney(saved)}.`;
    }
    if (!withdraw && saved + amountMinor > MAX_GOAL_MINOR) {
      return `El máximo por meta es ${formatMoney(MAX_GOAL_MINOR)}.`;
    }

    await db.goalContribution.create({
      data: { goalId, amountMinor: withdraw ? -amountMinor : amountMinor },
    });
    return null;
  });
  if (error) return { ok: false, message: error };

  await refreshAll();
  return { ok: true, message: withdraw ? "Retiro registrado." : "Aporte registrado." };
}

export async function deleteGoal(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const deleted = await prisma.savingsGoal.deleteMany({
    where: { id: str(formData, "id"), userId },
  });
  if (deleted.count === 0) return { ok: false, message: "Esa meta ya no existe." };
  await refreshAll();
  return { ok: true, message: "Meta eliminada." };
}
