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

  const [totals, snapshot, spending, history] = await Promise.all([
    prisma.transaction.groupBy({
      by: ["type"],
      where: { userId, date: { gte: start, lt: end } },
      _sum: { amountMinor: true },
      _count: true,
    }),
    getMoneySnapshot(userId),
    getCategorySpending(month),
    // Para el promedio de los 3 meses anteriores, por categoría.
    Promise.all(previousMonths(month, 4).slice(0, 3).map((key) => getCategorySpending(key))),
  ]);

  const total = (type: string) => totals.find((row) => row.type === type)?._sum.amountMinor ?? 0;
  const incomeMinor = total("INCOME");
  const expenseMinor = total("EXPENSE");
  const txCount = totals.reduce((sum, row) => sum + row._count, 0);
  const savedMinor = incomeMinor - expenseMinor;
  const savingsRate = incomeMinor > 0 ? savedMinor / incomeMinor : 0;

  const [budgets, insights] = await Promise.all([
    getBudgetProgress(userId, month, spending.slices),
    getInsights(userId, month, snapshot.netWorthMinor),
  ]);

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
  };
}

