import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { monthRange, toInputDate } from "@/lib/dates";
import type { Prisma } from "@/generated/prisma/client";
import { parsePayer } from "@/lib/payer";
import { MAX_RESULTS, matchesSearch } from "@/lib/search";
import type { TransactionRow, TransactionType } from "./types";

/** Movimientos que tocan ese método, contando los pagos de tarjeta de los dos lados. */
function paidWith(method = ""): Prisma.TransactionWhereInput {
  const { cash, accountId, cardId } = parsePayer(method);
  if (cardId) return { creditCardId: cardId };
  if (accountId) return { OR: [{ accountId }, { transferAccountId: accountId }] };
  if (!cash) return {};
  // Sin cuenta ni tarjeta es efectivo; las cuentas CASH son de versiones viejas.
  return {
    OR: [
      { accountId: null, creditCardId: null },
      { accountId: null, type: "TRANSFER" },
      { type: "TRANSFER", transferAccountId: null, creditCardId: null },
      { account: { type: "CASH" } },
      { transferAccount: { type: "CASH" } },
    ],
  };
}

export async function getTransactions(filters: { month: string; type?: TransactionType; categoryId?: string; /** Busca en todos los meses. */ search?: string; /** "cash", "account:id" o "card:id". */ method?: string }) {
  const { start, end } = monthRange(filters.month);
  const userId = await requireUserId();
  const txs = await prisma.transaction.findMany({
    where: {
      userId,
      ...(filters.search ? {} : { date: { gte: start, lt: end } }),
      ...(filters.type ? { type: filters.type } : {}),
      ...paidWith(filters.method),
      // "uncategorized" es el id que usan los reportes para los gastos sin categoría.
      ...(filters.categoryId === "uncategorized"
        ? { categoryId: null, type: filters.type ?? "EXPENSE" }
        : filters.categoryId
          ? { categoryId: filters.categoryId }
          : {}),
    },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    include: {
      account: { select: { name: true } },
      transferAccount: { select: { name: true } },
      creditCard: { select: { name: true } },
      category: { select: { name: true, color: true } },
    },
  });
  const rows = (txs.map((tx) => ({
    id: tx.id,
    date: tx.date,
    type: tx.type,
    amountMinor: tx.amountMinor,
    description: tx.description,
    notes: tx.notes,
    accountName:
      tx.account?.name ??
      (tx.type === "TRANSFER" || !tx.creditCardId ? "Efectivo" : null),
    transferAccountName: tx.transferAccount?.name ?? null,
    cardName: tx.creditCard?.name ?? null,
    categoryName: tx.category?.name ?? null,
    categoryColor: tx.category?.color ?? null,
  })) as TransactionRow[]);

  // Se filtra acá y no en SQL: SQLite no ignora las tildes.
  const { search } = filters;
  return search ? rows.filter((row) => matchesSearch(row, search)).slice(0, MAX_RESULTS) : rows;
}

export async function getTransactionById(id: string) {
  const userId = await requireUserId();
  const tx = await prisma.transaction.findFirst({
    where: { id, userId },
    select: {
      id: true,
      type: true,
      amountMinor: true,
      description: true,
      date: true,
      notes: true,
      categoryId: true,
      accountId: true,
      transferAccountId: true,
      creditCardId: true,
      account: { select: { type: true } },
    },
  });
  if (!tx) return null;
  return {
    id: tx.id,
    type: tx.type,
    amountMinor: tx.amountMinor,
    description: tx.description,
    date: toInputDate(tx.date),
    notes: tx.notes,
    categoryId: tx.categoryId,
    accountId: tx.accountId,
    transferAccountId: tx.transferAccountId,
    creditCardId: tx.creditCardId,
    payer:
      tx.type === "TRANSFER"
        ? tx.accountId
          ? `account:${tx.accountId}`
          : "cash"
        : tx.accountId && tx.account?.type !== "CASH"
          ? `account:${tx.accountId}`
          : tx.creditCardId
            ? `card:${tx.creditCardId}`
            : "cash",
    destination:
      tx.type === "TRANSFER"
        ? tx.creditCardId
          ? `card:${tx.creditCardId}`
          : tx.transferAccountId
            ? `account:${tx.transferAccountId}`
            : "cash"
        : "",
  };
}

export async function getTransactionFormData() {
  const userId = await requireUserId();
  const [accounts, cards, categories, rules] = await Promise.all([
    prisma.account.findMany({
      // El efectivo es nativo: no se elige como cuenta. Las cuentas de tipo
      // CASH de versiones viejas se siguen leyendo como efectivo en los saldos.
      where: { userId, archived: false, type: { not: "CASH" } },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, type: true },
    }),
    prisma.creditCard.findMany({
      where: { userId, archived: false },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true },
    }),
    prisma.category.findMany({
      where: { userId },
      orderBy: [{ type: "asc" }, { name: "asc" }],
      select: { id: true, name: true, type: true, parentId: true, color: true },
    }),
    prisma.categoryRule.findMany({
      where: { userId },
      select: { pattern: true, categoryId: true },
    }),
  ]);
  return { accounts, cards, categories, rules };
}

export async function getRecurring() {
  const userId = await requireUserId();
  return prisma.recurringExpense.findMany({
    where: { userId },
    orderBy: [{ nextDate: "asc" }, { createdAt: "asc" }],
    include: {
      category: { select: { name: true, color: true } },
      account: { select: { name: true } },
      creditCard: { select: { name: true } },
    },
  });
}
