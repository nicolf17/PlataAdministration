import { prisma } from "@/lib/db";
import type { AccountSnapshot, CardSnapshot, MoneySnapshot } from "./types";

/**
 * Estado del dinero del usuario.
 *
 * Regla del efectivo: es nativo. No se crea ni se edita, y no tiene saldo
 * inicial ni tope. Vive en los movimientos que no apuntan a ninguna cuenta ni
 * tarjeta (`accountId`, `transferAccountId` y `creditCardId` en null).
 *
 * Las cuentas viejas de tipo CASH (de versiones anteriores) se siguen leyendo
 * como efectivo para no perder el historial, pero ya no se pueden crear.
 */
export async function getMoneySnapshot(userId: string): Promise<MoneySnapshot> {
  const [accounts, cards] = await Promise.all([
    prisma.account.findMany({
      where: { userId, archived: false },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, type: true, initialBalanceMinor: true },
    }),
    prisma.creditCard.findMany({
      where: { userId, archived: false },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, limitMinor: true, closingDay: true, dueDay: true },
    }),
  ]);

  const cashAccounts = accounts.filter((account) => account.type === "CASH");
  const debitAccounts = accounts.filter((account) => account.type !== "CASH");
  const cashAccountIds = cashAccounts.map((account) => account.id);
  const debitAccountIds = debitAccounts.map((account) => account.id);

  const cashRows = await prisma.transaction.findMany({
    where: {
      userId,
      OR: [
        {
          accountId: null,
          transferAccountId: null,
          creditCardId: null,
          type: { in: ["INCOME", "EXPENSE"] },
        },
        // Pago de tarjeta en efectivo.
        { accountId: null, creditCardId: { not: null }, type: "TRANSFER" },
        ...(cashAccountIds.length > 0
          ? [
              { accountId: { in: cashAccountIds } },
              { transferAccountId: { in: cashAccountIds } },
            ]
          : []),
      ],
    },
    select: { type: true, amountMinor: true, accountId: true, transferAccountId: true },
  });

  const debitRows =
    debitAccountIds.length > 0
      ? await prisma.transaction.findMany({
          where: {
            userId,
            OR: [
              { accountId: { in: debitAccountIds } },
              { transferAccountId: { in: debitAccountIds } },
            ],
          },
          select: {
            type: true,
            amountMinor: true,
            accountId: true,
            transferAccountId: true,
          },
        })
      : [];

  const cardRows = await prisma.transaction.findMany({
    where: { userId, creditCardId: { not: null } },
    select: { creditCardId: true, type: true, amountMinor: true },
  });

  // Efectivo: arranca con el saldo inicial de cuentas CASH legadas (si hay).
  let cashIncomeMinor = cashAccounts.reduce(
    (sum, account) => sum + account.initialBalanceMinor,
    0,
  );
  let cashSpentMinor = 0;

  for (const row of cashRows) {
    if (row.type === "EXPENSE") {
      cashSpentMinor += row.amountMinor;
    } else if (row.type === "INCOME") {
      cashIncomeMinor += row.amountMinor;
    } else if (row.type === "TRANSFER") {
      // Sin cuenta (pago de tarjeta) o desde una de efectivo legada: sale plata del bolsillo.
      // Hacia una cuenta de efectivo legada: entra plata al bolsillo.
      if (!row.accountId || cashAccountIds.includes(row.accountId)) {
        cashSpentMinor += row.amountMinor;
      } else {
        cashIncomeMinor += row.amountMinor;
      }
    }
  }

  const accountsSnapshot: AccountSnapshot[] = debitAccounts.map((account) => {
    let balanceMinor = account.initialBalanceMinor;
    for (const row of debitRows) {
      if (row.type === "INCOME" && row.accountId === account.id) {
        balanceMinor += row.amountMinor;
      } else if (row.type === "EXPENSE" && row.accountId === account.id) {
        balanceMinor -= row.amountMinor;
      } else if (row.type === "TRANSFER") {
        if (row.accountId === account.id) balanceMinor -= row.amountMinor;
        if (row.transferAccountId === account.id) balanceMinor += row.amountMinor;
      }
    }
    return {
      id: account.id,
      name: account.name,
      type: account.type,
      balanceMinor,
    };
  });

  const cardsSnapshot: CardSnapshot[] = cards.map((card) => {
    let debtMinor = 0;
    for (const row of cardRows) {
      if (row.creditCardId !== card.id) continue;
      if (row.type === "EXPENSE") debtMinor += row.amountMinor;
      else if (row.type === "TRANSFER") debtMinor -= row.amountMinor;
    }
    const creditMinor = Math.max(0, -debtMinor);
    debtMinor = Math.max(0, debtMinor);

    return {
      id: card.id,
      name: card.name,
      limitMinor: card.limitMinor,
      closingDay: card.closingDay,
      dueDay: card.dueDay,
      debtMinor,
      creditMinor,
      utilization: card.limitMinor > 0 ? debtMinor / card.limitMinor : 0,
    };
  });

  const accountsMinor = accountsSnapshot.reduce(
    (sum, account) => sum + account.balanceMinor,
    0,
  );
  const debtMinor = cardsSnapshot.reduce((sum, card) => sum + card.debtMinor, 0);
  const cardCreditMinor = cardsSnapshot.reduce((sum, card) => sum + card.creditMinor, 0);
  const cashBalanceMinor = cashIncomeMinor - cashSpentMinor;

  return {
    cash: {
      spentMinor: cashSpentMinor,
      incomeMinor: cashIncomeMinor,
      balanceMinor: cashBalanceMinor,
    },
    accounts: accountsSnapshot,
    cards: cardsSnapshot,
    accountsMinor,
    debtMinor,
    netWorthMinor: accountsMinor + cashBalanceMinor + cardCreditMinor - debtMinor,
  };
}

