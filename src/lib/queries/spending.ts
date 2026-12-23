import { cache } from "react";

import { requireUserId } from "@/lib/auth";
import { effectiveBudgets } from "@/lib/budgets";
import { prisma } from "@/lib/db";
import { monthRange } from "@/lib/dates";
import type { CategorySlice, BudgetProgress } from "./types";

/** `cache`: el panel mira varios meses y las categorías son las mismas. */
const getCategoryLabels = cache(async (userId: string) => {
  const rows = await prisma.category.findMany({
    where: { userId },
    select: { id: true, name: true, color: true, parentId: true },
  });
  return new Map(rows.map((row) => [row.id, row]));
});

/** `owner`: para tareas sin sesión, como los avisos diarios. */
export async function getCategorySpending(month: string, owner?: string) {
  const { start, end } = monthRange(month);

  const userId = owner ?? (await requireUserId());

  const [groups, categories] = await Promise.all([
    prisma.transaction.groupBy({
      by: ["categoryId"],
      where: { userId, type: "EXPENSE", date: { gte: start, lt: end } },
      _sum: { amountMinor: true },
    }),
    getCategoryLabels(userId),
  ]);

  let expenseMinor = 0;
  const spending = groups.map<CategorySlice>(({ categoryId, _sum }) => {
    const category = categories.get(categoryId ?? "");
    const spentMinor = _sum.amountMinor ?? 0;
    expenseMinor += spentMinor;
    return {
      id: category?.id ?? "uncategorized",
      name: category?.name ?? "Sin categoría",
      color: category?.color ?? "#64748b",
      parentId: category?.parentId ?? null,
      spentMinor,
      share: 0,
    };
  });

  if (expenseMinor > 0) {
    for (const slice of spending) {
      slice.share = slice.spentMinor / expenseMinor;
    }
  }

  spending.sort((a, b) => b.spentMinor - a.spentMinor);

  return {
    slices: spending,
    expenseMinor,
  };
}

export async function getBudgetProgress(
  userId: string,
  month: string,
  spending: CategorySlice[],
): Promise<BudgetProgress[]> {
  const rows = await prisma.budget.findMany({
    where: { userId, month: { lte: month } },
    include: { category: { select: { id: true, name: true, color: true } } },
  });

  return effectiveBudgets(rows, month).map<BudgetProgress>((budget) => {
    const spentMinor = spending
      .filter(
        (slice) =>
          slice.id === budget.categoryId || slice.parentId === budget.categoryId,
      )
      .reduce((sum, slice) => sum + slice.spentMinor, 0);

    return {
      id: budget.id,
      categoryId: budget.categoryId,
      categoryName: budget.category.name,
      color: budget.category.color,
      limitMinor: budget.limitMinor,
      spentMinor,
      ratio: budget.limitMinor > 0 ? spentMinor / budget.limitMinor : 0,
    };
  });
}

