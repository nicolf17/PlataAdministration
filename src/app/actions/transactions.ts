"use server";

import { z } from "zod";
import { currentMonthKey, monthKey, monthLabel, parseInputDate } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { formatMoney, parseAmountToMinor } from "@/lib/money";
import { getMoneySnapshot } from "@/lib/queries";
import { requireUserId } from "@/lib/auth";
import { parsePayer } from "@/lib/payer";
import { SNAPSHOT_SELECT, undoSchema, type Undo } from "@/lib/undo";
import { str, refreshAll, type ActionState } from "@/lib/action-utils";

const transactionTypes = ["INCOME", "EXPENSE", "TRANSFER"] as const;

type ValidatedTransaction = {
  type: (typeof transactionTypes)[number];
  amountMinor: number;
  description: string;
  date: Date;
  categoryId: string | null;
  accountId: string | null;
  creditCardId: string | null;
  transferAccountId: string | null;
  notes: string | null;
  userId: string | null;
};

async function validateTransaction(
  formData: FormData,
): Promise<{ ok: true; data: ValidatedTransaction } | { ok: false; message: string }> {
  // La sesión es la única fuente de verdad: nunca se confía en un userId del form.
  const userId = await requireUserId();

  const typeRaw = str(formData, "type");
  const type = z.enum(transactionTypes).safeParse(typeRaw);

  if (!type.success) {
    return { ok: false, message: "Tipo de movimiento inválido." };
  }

  const amountMinor = parseAmountToMinor(str(formData, "amount"));
  if (!amountMinor) {
    return { ok: false, message: "Ingresa un monto mayor a cero." };
  }

  const description = str(formData, "description");
  if (description.length < 2) {
    return { ok: false, message: "Escribe una descripción de al menos 2 letras." };
  }
  const notes = str(formData, "notes");
  if (description.length > 200 || notes.length > 2000) {
    return { ok: false, message: "Ese texto es demasiado largo." };
  }

  const dateRaw = str(formData, "date");
  const date = dateRaw ? parseInputDate(dateRaw) : null;
  if (!date || Number.isNaN(date.getTime())) {
    return { ok: false, message: "La fecha no es válida." };
  }

  const categoryId = str(formData, "categoryId") || null;
  const payer = parsePayer(str(formData, "payer"));
  const destination = parsePayer(str(formData, "destination"));

  if (!categoryId && type.data !== "TRANSFER") {
    return { ok: false, message: "Elige una categoría." };
  }

  if (categoryId && type.data !== "TRANSFER") {
    const category = await prisma.category.findFirst({
      where: { id: categoryId, userId, type: type.data as "INCOME" | "EXPENSE" },
      select: { type: true },
    });
    const expected = type.data === "INCOME" ? "INCOME" : "EXPENSE";
    if (!category || category.type !== expected) {
      return { ok: false, message: "La categoría no corresponde al tipo de movimiento." };
    }
  }

  if (type.data === "EXPENSE" && !payer.accountId && !payer.cardId && !payer.cash) {
    return { ok: false, message: "Elige con qué pagaste: efectivo, débito o crédito." };
  }

  if (type.data === "INCOME" && !payer.accountId && !payer.cash) {
    return { ok: false, message: "Elige dónde entró la plata." };
  }

  if (type.data === "TRANSFER") {
    if (payer.cash && !destination.cardId) {
      return { ok: false, message: "Desde efectivo solo se puede pagar una tarjeta." };
    }
    if (!payer.accountId && !payer.cash) {
      return { ok: false, message: "Elige la cuenta de origen." };
    }
    if (!destination.accountId && !destination.cardId && !destination.cash) {
      return { ok: false, message: "Elige el destino de la transferencia." };
    }
    if (destination.accountId && destination.accountId === payer.accountId) {
      return { ok: false, message: "El origen y el destino no pueden ser iguales." };
    }
  }

  // Cuentas y tarjetas involucradas tienen que ser del usuario: si no, con solo
  // cambiar el id en el formulario se podría imputar un movimiento ajeno.
  const accountIds = [payer.accountId, destination.accountId].filter(
    (value): value is string => Boolean(value),
  );
  if (accountIds.length > 0) {
    const owned = await prisma.account.count({
      where: { id: { in: accountIds }, userId },
    });
    if (owned !== new Set(accountIds).size) {
      return { ok: false, message: "Alguna de las cuentas no existe en tu perfil." };
    }
  }

  const cardIds = [payer.cardId, destination.cardId].filter(
    (value): value is string => Boolean(value),
  );
  if (cardIds.length > 0) {
    const owned = await prisma.creditCard.count({
      where: { id: { in: cardIds }, userId },
    });
    if (owned !== new Set(cardIds).size) {
      return { ok: false, message: "Alguna de las tarjetas no existe en tu perfil." };
    }
  }

  return {
    ok: true,
    data: {
      type: type.data,
      amountMinor,
      description,
      date,
      categoryId,
      accountId: payer.accountId ?? null,
      creditCardId: payer.cardId ?? destination.cardId ?? null,
      transferAccountId: type.data === "TRANSFER" ? (destination.accountId ?? null) : null,
      notes: notes || null,
      userId,
    },
  };
}

export async function createTransaction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = await validateTransaction(formData);
  if (!parsed.ok) return { ok: false, message: parsed.message };

  // Lo anotado sin internet puede llegar dos veces: con el mismo id se guarda una.
  const clientId = z.uuid().safeParse(str(formData, "clientId")).data;
  const existing = clientId
    ? await prisma.transaction.findUnique({ where: { id: clientId }, select: { userId: true } })
    : null;
  if (existing) {
    return existing.userId === parsed.data.userId
      ? { ok: true, message: "Movimiento registrado." }
      : { ok: false, message: "No se pudo guardar. Vuelve a intentarlo." };
  }

  const created = await prisma.transaction.create({
    select: { id: true },
    data: {
      id: clientId,
      type: parsed.data.type,
      amountMinor: parsed.data.amountMinor,
      description: parsed.data.description,
      date: parsed.data.date,
      notes: parsed.data.notes,
      categoryId: parsed.data.categoryId,
      accountId: parsed.data.accountId,
      creditCardId: parsed.data.creditCardId,
      transferAccountId: parsed.data.transferAccountId,
      userId: parsed.data.userId,
    },
  });

  await refreshAll();
  // Con otra fecha no aparece en el mes que se está viendo: se avisa dónde quedó.
  const month = monthKey(parsed.data.date);
  return {
    ok: true,
    message:
      month === currentMonthKey()
        ? "Movimiento registrado."
        : `Movimiento registrado en ${monthLabel(month)}.`,
    undo: { remove: created.id },
  };
}

export async function updateTransaction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const id = str(formData, "id");
  if (!id) return { ok: false, message: "Movimiento inválido." };

  const parsed = await validateTransaction(formData);
  if (!parsed.ok) return { ok: false, message: parsed.message };

  const existing = await prisma.transaction.findFirst({
    where: { id, userId: parsed.data.userId },
    select: SNAPSHOT_SELECT,
  });
  if (!existing) {
    return { ok: false, message: "Ese movimiento ya no existe." };
  }

  // Mismo tope que al pagar: la deuda sin contar este pago.
  const { type, creditCardId, amountMinor } = parsed.data;
  if (type === "TRANSFER" && creditCardId) {
    const { cards } = await getMoneySnapshot(await requireUserId());
    const card = cards.find((item) => item.id === creditCardId);
    const own =
      existing.type === "TRANSFER" && existing.creditCardId === creditCardId
        ? existing.amountMinor
        : 0;
    const max = card ? Math.max(0, card.debtMinor - card.creditMinor + own) : 0;
    // Bajarlo siempre se puede, aunque la compra ya se haya borrado.
    if (card && amountMinor > Math.max(max, own)) {
      return { ok: false, message: `La deuda es de ${formatMoney(max)}: no puedes pagar más.` };
    }
  }

  await prisma.transaction.update({
    where: { id },
    data: {
      type: parsed.data.type,
      amountMinor: parsed.data.amountMinor,
      description: parsed.data.description,
      date: parsed.data.date,
      notes: parsed.data.notes,
      categoryId: parsed.data.categoryId,
      accountId: parsed.data.accountId,
      creditCardId: parsed.data.creditCardId,
      transferAccountId: parsed.data.transferAccountId,
      userId: parsed.data.userId,
    },
  });

  await refreshAll();
  return { ok: true, message: "Cambios guardados.", undo: { restore: existing } };
}

/** Devuelve lo necesario para deshacer el borrado. */
export async function deleteTransaction(formData: FormData): Promise<Undo | null> {
  const id = str(formData, "id");
  if (!id) return null;
  const userId = await requireUserId();

  const existing = await prisma.transaction.findFirst({
    where: { id, userId },
    select: SNAPSHOT_SELECT,
  });
  await prisma.transaction.deleteMany({ where: { id, userId } });
  await refreshAll();
  return existing ? { restore: existing } : null;
}

export async function undoTransaction(input: Undo): Promise<ActionState> {
  const userId = await requireUserId();
  const failed: ActionState = { ok: false, message: "No se pudo deshacer." };
  // Llega desde el navegador: se valida igual que un formulario.
  const parsed = undoSchema.safeParse(input);
  if (!parsed.success) return failed;

  if ("remove" in parsed.data) {
    await prisma.transaction.deleteMany({ where: { id: parsed.data.remove, userId } });
  } else {
    const { id, ...data } = parsed.data.restore;
    const accountIds = [
      ...new Set([data.accountId, data.transferAccountId].filter((value) => value !== null)),
    ];
    const [accounts, cards, categories] = await Promise.all([
      prisma.account.count({ where: { id: { in: accountIds }, userId } }),
      data.creditCardId
        ? prisma.creditCard.count({ where: { id: data.creditCardId, userId } })
        : 1,
      data.categoryId ? prisma.category.count({ where: { id: data.categoryId, userId } }) : 1,
    ]);
    if (accounts !== accountIds.length || cards === 0 || categories === 0) return failed;

    const updated = await prisma.transaction.updateMany({ where: { id, userId }, data });
    if (updated.count === 0) {
      // Un id que ya usa otra persona no se puede tomar.
      if (await prisma.transaction.findUnique({ where: { id }, select: { id: true } })) return failed;
      await prisma.transaction.create({ data: { ...data, id, userId } });
    }
  }

  await refreshAll();
  return { ok: true, message: "Listo, se deshizo." };
}
