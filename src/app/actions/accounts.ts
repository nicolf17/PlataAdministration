"use server";

import { z } from "zod";
import { prisma } from "@/lib/db";
import { parseAmountToMinor } from "@/lib/money";
import { requireUserId } from "@/lib/auth";
import { str, refreshAll, type ActionState } from "@/lib/action-utils";

// El efectivo es nativo y automático: no se crea como cuenta. El alta de
// métodos de pago solo admite cuentas de ahorro / tarjetas débito.
const accountTypes = ["SAVINGS"] as const;

export async function createAccount(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const name = str(formData, "name");
  if (name.length < 2) {
    return { ok: false, message: "Pon un nombre a la cuenta." };
  }

  const type = z.enum(accountTypes).safeParse(str(formData, "type"));
  if (!type.success) {
    return { ok: false, message: "Tipo de cuenta inválido." };
  }

  const initialRaw = str(formData, "initial");
  const initialMinor = initialRaw ? (parseAmountToMinor(initialRaw) ?? 0) : 0;

  const userId = await requireUserId();
  await prisma.account.create({
    data: {
      name,
      type: type.data,
      initialBalanceMinor: initialMinor,
      userId,
    },
  });

  await refreshAll();
  return { ok: true, message: "Cuenta de ahorros creada." };
}

export async function deleteAccount(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const id = str(formData, "id");
  if (!id) return { ok: false, message: "Cuenta inválida." };
  const userId = await requireUserId();

  const used = await prisma.transaction.count({
    where: {
      userId,
      OR: [{ accountId: id }, { transferAccountId: id }],
    },
  });

  if (used > 0) {
    return {
      ok: false,
      message: "Tiene movimientos. No se puede eliminar sin perder historial.",
    };
  }

  const deleted = await prisma.account.deleteMany({ where: { id, userId } });
  if (deleted.count === 0) return { ok: false, message: "Esa cuenta ya no existe." };
  await refreshAll();
  return { ok: true, message: "Cuenta eliminada." };
}

export async function createCreditCard(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const name = str(formData, "name");
  if (name.length < 2) {
    return { ok: false, message: "Pon un nombre a la tarjeta." };
  }

  const limitMinor = parseAmountToMinor(str(formData, "limit"));
  if (!limitMinor) {
    return { ok: false, message: "El cupo debe ser mayor a cero." };
  }

  const closingDay = Number(str(formData, "closingDay"));
  const dueDay = Number(str(formData, "dueDay"));

  if (
    !Number.isInteger(closingDay) ||
    closingDay < 1 ||
    closingDay > 31 ||
    !Number.isInteger(dueDay) ||
    dueDay < 1 ||
    dueDay > 31
  ) {
    return { ok: false, message: "Los días de corte y pago van del 1 al 31." };
  }

  const userId = await requireUserId();
  await prisma.creditCard.create({
    data: {
      name,
      limitMinor,
      closingDay,
      dueDay,
      userId,
    },
  });

  await refreshAll();
  return { ok: true, message: "Tarjeta creada." };
}

export async function deleteCreditCard(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const id = str(formData, "id");
  if (!id) return { ok: false, message: "Tarjeta inválida." };
  const userId = await requireUserId();

  const used = await prisma.transaction.count({
    where: { userId, creditCardId: id },
  });

  if (used > 0) {
    return {
      ok: false,
      message: "Tiene movimientos. No se puede eliminar sin perder historial.",
    };
  }

  const deleted = await prisma.creditCard.deleteMany({ where: { id, userId } });
  if (deleted.count === 0) return { ok: false, message: "Esa tarjeta ya no existe." };
  await refreshAll();
  return { ok: true, message: "Tarjeta eliminada." };
}

