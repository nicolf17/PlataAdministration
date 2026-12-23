import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { currentMonthKey, monthRange, previousMonths, todayKey } from "@/lib/dates";
import { buildRecommendations } from "@/lib/recommendations";
import { getInsights } from "./insights";
import { getMoneySnapshot } from "./money-snapshot";
import { getBudgetProgress, getCategorySpending } from "./spending";

export async function getDashboard(month: string) {
  const { start, end } = monthRange(month);
  const userId = await requireUserId();

  const [incomeResult, expenseResult, txCount] = await Promise.all([
    prisma.transaction.aggregate({
      where: { userId, type: "INCOME", date: { gte: start, lt: end } },
      _sum: { amountMinor: true },
    }),
    prisma.transaction.aggregate({
      where: { userId, type: "EXPENSE", date: { gte: start, lt: end } },
      _sum: { amountMinor: true },
    }),
    prisma.transaction.count({
      where: { userId, date: { gte: start, lt: end } },
    }),
  ]);

  const incomeMinor = incomeResult._sum.amountMinor ?? 0;
  const expenseMinor = expenseResult._sum.amountMinor ?? 0;
  const savedMinor = incomeMinor - expenseMinor;
  const savingsRate = incomeMinor > 0 ? savedMinor / incomeMinor : 0;

  const [snapshot, spending] = await Promise.all([
    getMoneySnapshot(userId),
    getCategorySpending(month),
  ]);
  const [budgets, insights] = await Promise.all([
    getBudgetProgress(userId, month, spending.slices),
    getInsights(userId, month, snapshot.netWorthMinor),
  ]);

  // Promedio de los 3 meses anteriores, por categoría.
  const history = await Promise.all(
    previousMonths(month, 4).slice(0, 3).map((key) => getCategorySpending(key)),
  );
  const baseline = new Map<string, number>();
  for (const { slices } of history) {
    for (const slice of slices) {
      baseline.set(slice.id, (baseline.get(slice.id) ?? 0) + slice.spentMinor / 3);
    }
  }

  const recommendations = buildRecommendations({
    month,
    today: month === currentMonthKey() ? todayKey() : undefined,
    incomeMinor,
    expenseMinor,
    spendingByCategory: spending.slices.map((slice) => ({
      id: slice.id,
      name: slice.name,
      currentMinor: slice.spentMinor,
      baselineMinor: Math.round(baseline.get(slice.id) ?? 0),
    })),
    cards: snapshot.cards,
    budgets,
  });

  const state = {
    cashMinor: snapshot.accountsMinor,
    debtMinor: snapshot.debtMinor,
    netWorthMinor: snapshot.netWorthMinor,
    cash: snapshot.cash,
    cards: snapshot.cards,
    accounts: snapshot.accounts,
  };

  const recent = await prisma.transaction.findMany({
    where: { userId, date: { gte: start, lt: end } },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: 5,
    include: {
      account: { select: { name: true } },
      transferAccount: { select: { name: true } },
      creditCard: { select: { name: true } },
      category: { select: { name: true, color: true } },
    },
  });

  return {
    incomeMinor,
    expenseMinor,
    savedMinor,
    savingsRate,
    txCount,
    categories: spending.slices,
    budgets,
    state,
    recommendations,
    insights,
    recent: recent.map((tx) => ({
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
    })),
  };
}

