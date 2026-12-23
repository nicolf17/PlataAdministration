import { monthRange, shiftMonth, todayKey } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { buildInsights } from "@/lib/insights";

export async function getInsights(userId: string, month: string, netWorthMinor: number) {
  const archived = { select: { archived: true } };
  const txs = await prisma.transaction.findMany({
    where: { userId, date: { gte: monthRange(shiftMonth(month, -1)).start } },
    select: {
      date: true,
      type: true,
      amountMinor: true,
      description: true,
      account: archived,
      transferAccount: archived,
      creditCard: archived,
      category: { select: { id: true, name: true, color: true } },
    },
  });
  return buildInsights({ month, today: todayKey(), netWorthMinor, txs });
}
