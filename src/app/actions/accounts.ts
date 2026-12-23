"use server";

import { z } from "zod";
import { parseInputDate } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { formatMoney, parseAmountToMinor } from "@/lib/money";
import { getMoneySnapshot } from "@/lib/queries";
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


/**
 * Pago de tarjeta: baja la deuda y el saldo de donde salió la plata. No es un
 * gasto (la compra ya se contó), por eso se guarda como TRANSFER.
 */
export async function payCreditCard(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const amountMinor = parseAmountToMinor(str(formData, "amount"));
  if (!amountMinor) return { ok: false, message: "Ingresa un monto mayor a cero." };

  const date = parseInputDate(str(formData, "date"));
  if (Number.isNaN(date.getTime())) return { ok: false, message: "La fecha no es válida." };

  const userId = await requireUserId();
  const { cards, accounts } = await getMoneySnapshot(userId);

  const card = cards.find(({ id }) => id === str(formData, "cardId"));
  if (!card) return { ok: false, message: "Esa tarjeta ya no existe." };
  if (amountMinor > card.debtMinor) {
    return { ok: false, message: `La deuda es de ${formatMoney(card.debtMinor)}: no puedes pagar más.` };
  }

  // Sin cuenta de origen el pago sale del efectivo.
  const payer = str(formData, "payer");
  const account = accounts.find(({ id }) => `account:${id}` === payer);
  if (!account && payer !== "cash") {
    return { ok: false, message: "Elige de dónde salió la plata." };
  }

  await prisma.transaction.create({
    data: {
      userId,
      type: "TRANSFER",
      amountMinor,
      date,
      description: `Pago ${card.name}`,
      accountId: account?.id ?? null,
      creditCardId: card.id,
    },
  });

  await refreshAll();
  const left = card.debtMinor - amountMinor;
  return {
    ok: true,
    message: left > 0 ? `Pago registrado. Te quedan ${formatMoney(left)}.` : "Pago registrado. Quedaste sin deuda.",
  };
}
