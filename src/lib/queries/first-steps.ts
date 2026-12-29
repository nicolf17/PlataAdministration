import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

const NEW_USER_MS = 30 * 86_400_000;

/** Avance de «Primeros pasos». Solo para cuentas de menos de un mes. */
export async function getFirstSteps() {
  const userId = await requireUserId();
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      createdAt: true,
      _count: { select: { transactions: { where: { type: "EXPENSE" } }, budgets: true, push: true } },
    },
  });
  if (Date.now() - user.createdAt.getTime() > NEW_USER_MS) return null;
  const { transactions, budgets, push } = user._count;
  return { userId, hasExpense: transactions > 0, hasBudget: budgets > 0, hasPush: push > 0 };
}
