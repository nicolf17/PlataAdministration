import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getMoneySnapshot } from "./money-snapshot";
import { getBudgetProgress, getCategorySpending } from "./spending";

export async function getCategoriesPageData() {
  const userId = await requireUserId();
  const categories = await prisma.category.findMany({
    where: { userId },
    orderBy: [{ type: "asc" }, { name: "asc" }],
    include: {
      _count: { select: { transactions: true } },
    },
  });
  return categories;
}

export async function getCategoryRules() {
  const userId = await requireUserId();
  return prisma.categoryRule.findMany({
    where: { userId },
    orderBy: { pattern: "asc" },
    select: { id: true, pattern: true, category: { select: { name: true, color: true } } },
  });
}

export async function getAccountsPageData() {
  const userId = await requireUserId();
  const snapshot = await getMoneySnapshot(userId);

  return {
    cash: snapshot.cash,
    accounts: snapshot.accounts,
    cards: snapshot.cards,
    cashMinor: snapshot.accountsMinor,
    debtMinor: snapshot.debtMinor,
    netWorthMinor: snapshot.netWorthMinor,
  };
}

export async function getBudgetPageData(month: string) {
  const userId = await requireUserId();
  const categories = await getCategoriesPageData();
  const spending = await getCategorySpending(month);
  const budgets = await getBudgetProgress(userId, month, spending.slices);

  return {
    budgets,
    categories,
    slices: spending.slices,
    expenseMinor: spending.expenseMinor,
  };
}

