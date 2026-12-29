import { prisma } from "@/lib/db";
import type { AccountSnapshot, CardSnapshot, MoneySnapshot } from "./types";

/**
 * Estado del dinero del usuario.
 *
 * Regla del efectivo: es nativo. No se crea ni se edita, y no tiene saldo
 * inicial ni tope. Vive en los movimientos que no apuntan a ninguna cuenta ni
 * tarjeta (`accountId`, `transferAccountId` y `creditCardId` en null), y en las
 * transferencias desde una cuenta sin destino: retiros en cajero.
 *
 * Las cuentas viejas de tipo CASH (de versiones anteriores) se siguen leyendo
 * como efectivo para no perder el historial, pero ya no se pueden crear.
 */
export async function getMoneySnapshot(userId: string): Promise<MoneySnapshot> {
  const [accounts, cards, groups] = await Promise.all([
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
    // La base suma y acá llega una fila por combinación, no una por movimiento.
    prisma.transaction.groupBy({
      by: ["type", "accountId", "transferAccountId", "creditCardId"],
      where: { userId },
      _sum: { amountMinor: true },
    }),
  ]);
  const rows = groups.map(({ _sum, ...row }) => ({ ...row, amountMinor: _sum.amountMinor ?? 0 }));

  const cashAccounts = accounts.filter((account) => account.type === "CASH");
  const debitAccounts = accounts.filter((account) => account.type !== "CASH");
  const cashAccountIds = cashAccounts.map((account) => account.id);

  const isCashAccount = (id: string | null) => id !== null && cashAccountIds.includes(id);
  const isWithdrawal = (row: (typeof rows)[number]) =>
    row.type === "TRANSFER" &&
    row.accountId !== null &&
    row.transferAccountId === null &&
    row.creditCardId === null;
  const cashRows = rows.filter(
    (row) =>
      isWithdrawal(row) ||
      isCashAccount(row.accountId) ||
      isCashAccount(row.transferAccountId) ||
      (row.accountId === null &&
        // Pago de tarjeta en efectivo, o un movimiento sin cuenta ni tarjeta.
        (row.type === "TRANSFER"
          ? row.creditCardId !== null
          : row.creditCardId === null && row.transferAccountId === null)),
  );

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
      if (isWithdrawal(row)) cashIncomeMinor += row.amountMinor;
      if (!row.accountId || cashAccountIds.includes(row.accountId)) {
        cashSpentMinor += row.amountMinor;
      } else if (!isWithdrawal(row)) {
        cashIncomeMinor += row.amountMinor;
      }
    }
  }

  const accountsSnapshot: AccountSnapshot[] = debitAccounts.map((account) => {
    let balanceMinor = account.initialBalanceMinor;
    for (const row of rows) {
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
    for (const row of rows) {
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

