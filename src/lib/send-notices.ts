import { applyRecurring } from "@/lib/apply-recurring";
import { todayKey } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { buildNotices } from "@/lib/notices";
import { sendPush } from "@/lib/push";
import { getMoneySnapshot } from "@/lib/queries/money-snapshot";
import { getBudgetProgress, getCategorySpending } from "@/lib/queries/spending";

/** Avisos del día para quienes los activaron. Repetirlo no los manda dos veces. */
export async function sendDailyNotices(): Promise<number> {
  const today = todayKey();
  const month = today.slice(0, 7);
  // Con la sesión cerrada o vencida, ese dispositivo ya no recibe nada.
  const subscriptions = await prisma.pushSubscription.findMany({
    where: { session: { expiresAt: { gt: new Date() } } },
  });
  const byUser = Map.groupBy(subscriptions, (row) => row.userId);

  let sent = 0;
  for (const [userId, targets] of byUser) {
    try {
      // Un gasto fijo de hoy puede acercar un presupuesto al límite.
      await applyRecurring(userId);
      const [{ cards }, { slices }] = await Promise.all([
        getMoneySnapshot(userId),
        getCategorySpending(month, userId),
      ]);
      const budgets = await getBudgetProgress(userId, month, slices);

      for (const { key, ...notice } of buildNotices({ today, cards, budgets })) {
        // Se anota antes de mandar: dos ejecuciones a la vez no lo repiten.
        const claimed = await prisma.sentNotice
          .create({ data: { userId, key }, select: { id: true } })
          .catch(() => null);
        if (!claimed) continue;
        const delivered = await sendPush(targets, { ...notice, tag: key });
        sent += delivered;
        if (delivered === 0) await prisma.sentNotice.deleteMany({ where: { id: claimed.id } });
      }
    } catch (error) {
      // Lo de una persona no deja sin avisos a las demás.
      console.error("[plata] fallaron los avisos de un usuario:", error);
    }
  }

  await prisma.sentNotice.deleteMany({
    where: { createdAt: { lt: new Date(Date.now() - 90 * 86_400_000) } },
  });
  return sent;
}
