import { requireUserId } from "@/lib/auth";
import { effectiveBudgets } from "@/lib/budgets";
import { prisma } from "@/lib/db";
import { monthRange } from "@/lib/dates";
import type { CategorySlice, BudgetProgress } from "./types";

/** `owner`: para tareas sin sesión, como los avisos diarios. */
export async function getCategorySpending(month: string, owner?: string) {
  const { start, end } = monthRange(month);

  const userId = owner ?? (await requireUserId());

  const txs = await prisma.transaction.findMany({
    where: {
      userId,
      type: "EXPENSE",
      date: { gte: start, lt: end },
    },
    select: {
      amountMinor: true,
      category: {
        select: {
          id: true,
          name: true,
          color: true,
          parent: { select: { id: true, name: true, color: true } },
        },
      },
    },
  });

  const spending: CategorySlice[] = [];
  let expenseMinor = 0;

  for (const tx of txs) {
    const category = tx.category;
    const id = category?.id ?? "uncategorized";
    const name = category?.name ?? "Sin categoría";
    const color = category?.color ?? "#64748b";
    const parentId = category?.parent?.id ?? null;

    const existing = spending.find((s) => s.id === id);
    if (existing) {
      existing.spentMinor += tx.amountMinor;
    } else {
      spending.push({ id, name, color, parentId, spentMinor: tx.amountMinor, share: 0 });
    }
    expenseMinor += tx.amountMinor;
  }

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

