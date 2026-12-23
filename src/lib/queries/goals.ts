import { requireUserId } from "@/lib/auth";
import { toInputDate } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { goalProgress } from "@/lib/goals";

export async function getGoals() {
  const userId = await requireUserId();
  const goals = await prisma.savingsGoal.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    include: { contributions: { select: { amountMinor: true } } },
  });
  const today = toInputDate(new Date());

  return goals.map(({ id, name, targetMinor, targetDate, contributions }) => {
    const goal = {
      id,
      name,
      targetMinor,
      targetDate: targetDate ? toInputDate(targetDate) : null,
      savedMinor: contributions.reduce((sum, item) => sum + item.amountMinor, 0),
    };
    return { ...goal, ...goalProgress(goal, today) };
  });
}
