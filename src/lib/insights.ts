import { monthRange, shiftMonth, toInputDate } from "@/lib/dates";

export type InsightTx = {
  date: Date;
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  amountMinor: number;
  description?: string;
  account: { archived: boolean } | null;
  transferAccount: { archived: boolean } | null;
  creditCard: { archived: boolean } | null;
  category: { id: string; name: string; color: string } | null;
};

export type BalancePoint = { day: number; balanceMinor: number };
export type DaySpending = {
  day: number;
  spentMinor: number;
  items: Array<{ description: string; amountMinor: number; categoryName: string }>;
};
export type CategoryChange = {
  id: string;
  name: string;
  color: string;
  currentMinor: number;
  previousMinor: number;
  deltaMinor: number;
};

export type Insights = {
  month: string;
  previousMonth: string;
  /** Día hasta el que se compara: hoy en el mes en curso, null si es el mes completo. */
  throughDay: number | null;
  /** Patrimonio al cierre de cada día; el día 0 es el saldo con el que arrancó el mes. */
  balance: BalancePoint[];
  days: DaySpending[];
  changes: CategoryChange[];
};

/** Cuánto cambia el patrimonio con un movimiento. Lo archivado no suma en los saldos. */
export function netWorthEffect(tx: InsightTx): number {
  const amount = tx.amountMinor;
  if (tx.type === "TRANSFER") {
    // Sin cuenta de origen, la plata salió del efectivo.
    const out = tx.account?.archived ? 0 : amount;
    const target = tx.transferAccount ?? tx.creditCard;
    // Sin destino es un retiro en cajero: pasó al efectivo.
    return (target?.archived ? 0 : amount) - out;
  }
  if ((tx.creditCard ?? tx.account)?.archived) return 0;
  return tx.type === "INCOME" ? amount : -amount;
}

/**
 * Recibe los movimientos desde el inicio del mes anterior en adelante y el
 * patrimonio actual; los saldos pasados se reconstruyen restando hacia atrás.
 */
export function buildInsights({
  month,
  today,
  netWorthMinor,
  txs,
}: {
  month: string;
  /** "YYYY-MM-DD" */
  today: string;
  netWorthMinor: number;
  txs: InsightTx[];
}): Insights {
  const previousMonth = shiftMonth(month, -1);
  const daysInMonth = new Date(monthRange(month).end.getTime() - 1).getUTCDate();
  const currentMonth = today.slice(0, 7);
  const lastDay =
    month === currentMonth ? Number(today.slice(8, 10)) : month < currentMonth ? daysInMonth : 0;
  const throughDay = lastDay < daysInMonth ? lastDay : null;

  const effectByDay = new Array<number>(daysInMonth + 1).fill(0);
  const days: DaySpending[] = Array.from({ length: daysInMonth }, (_, i) => ({
    day: i + 1,
    spentMinor: 0,
    items: [],
  }));
  const changes = new Map<string, CategoryChange>();
  let openingMinor = netWorthMinor;

  for (const tx of txs) {
    const key = toInputDate(tx.date);
    const txMonth = key.slice(0, 7);
    const day = Number(key.slice(8, 10));

    if (txMonth >= month) openingMinor -= netWorthEffect(tx);
    if (txMonth === month) {
      effectByDay[day] += netWorthEffect(tx);
      if (tx.type === "EXPENSE") {
        days[day - 1].spentMinor += tx.amountMinor;
        days[day - 1].items.push({
          description: tx.description ?? "",
          amountMinor: tx.amountMinor,
          categoryName: tx.category?.name ?? "Sin categoría",
        });
      }
    }

    // Con el mes en curso se compara hasta el mismo día: contra el mes anterior
    // completo parecería siempre que se gasta menos.
    if (tx.type !== "EXPENSE" || (throughDay !== null && day > throughDay)) continue;
    if (txMonth !== month && txMonth !== previousMonth) continue;
    const id = tx.category?.id ?? "uncategorized";
    const change = changes.get(id) ?? {
      id,
      name: tx.category?.name ?? "Sin categoría",
      color: tx.category?.color ?? "#64748b",
      currentMinor: 0,
      previousMinor: 0,
      deltaMinor: 0,
    };
    if (txMonth === month) change.currentMinor += tx.amountMinor;
    else change.previousMinor += tx.amountMinor;
    change.deltaMinor = change.currentMinor - change.previousMinor;
    changes.set(id, change);
  }

  const balance: BalancePoint[] = [{ day: 0, balanceMinor: openingMinor }];
  for (let day = 1; day <= lastDay; day++) {
    balance.push({ day, balanceMinor: balance[day - 1].balanceMinor + effectByDay[day] });
  }

  return {
    month,
    previousMonth,
    throughDay,
    balance,
    days,
    changes: [...changes.values()].sort((a, b) => b.deltaMinor - a.deltaMinor),
  };
}
