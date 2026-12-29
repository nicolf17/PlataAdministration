import { applyRecurring } from "@/lib/apply-recurring";
import { todayKey } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { buildNotices, type Notice } from "@/lib/notices";
import { sendPush } from "@/lib/push";
import { getMoneySnapshot } from "@/lib/queries/money-snapshot";
import { getBudgetProgress, getCategorySpending } from "@/lib/queries/spending";
import { buildReminder, type Moment } from "@/lib/reminders";

type Targets = Parameters<typeof sendPush>[0];

async function dailyNotices(userId: string, today: string): Promise<Notice[]> {
  const month = today.slice(0, 7);
  // Un gasto fijo de hoy puede acercar un presupuesto al límite.
  await applyRecurring(userId);
  const [{ cards }, { slices }] = await Promise.all([
    getMoneySnapshot(userId),
    getCategorySpending(month, userId),
  ]);
  const budgets = await getBudgetProgress(userId, month, slices);
  return buildNotices({ today, cards, budgets });
}

/** Si hoy anotó algo a mano; los movimientos fijos se registran solos y no cuentan. */
async function recordedToday(userId: string, today: string): Promise<boolean> {
  const fixed = await prisma.recurringExpense.findMany({
    where: { userId },
    select: { description: true },
  });
  const row = await prisma.transaction.findFirst({
    where: {
      userId,
      createdAt: { gte: new Date(`${today}T00:00:00-05:00`) },
      description: { notIn: fixed.map((item) => item.description) },
    },
    select: { id: true },
  });
  return row !== null;
}

/** Manda un aviso una sola vez, aunque haya dos ejecuciones al tiempo. */
async function deliver(
  userId: string,
  targets: Targets,
  { key, ...notice }: Notice,
  options?: { tag: string; ttl: number },
): Promise<number> {
  // Se anota antes de mandar: dos ejecuciones a la vez no lo repiten.
  const claimed = await prisma.sentNotice
    .create({ data: { userId, key }, select: { id: true } })
    .catch(() => null);
  if (!claimed) return 0;
  const delivered = await sendPush(targets, { ...notice, tag: options?.tag ?? key }, options?.ttl);
  if (delivered === 0) await prisma.sentNotice.deleteMany({ where: { id: claimed.id } });
  return delivered;
}

/**
 * Avisos de ese momento para quienes los activaron: el recordatorio y, en la
 * mañana, también tarjetas y presupuestos.
 */
export async function sendNotices(moment: Moment): Promise<number> {
  const today = todayKey();
  // Con la sesión cerrada o vencida, ese dispositivo ya no recibe nada.
  const subscriptions = await prisma.pushSubscription.findMany({
    where: { session: { expiresAt: { gt: new Date() } } },
  });
  const byUser = Map.groupBy(subscriptions, (row) => row.userId);

  let sent = 0;
  for (const [userId, targets] of byUser) {
    try {
      // En la noche solo se le recuerda a quien no anotó nada en el día.
      if (moment !== "night" || !(await recordedToday(userId, today))) {
        // La misma etiqueta: el nuevo reemplaza al anterior y no se acumulan.
        // Si el celular está apagado más de cuatro horas, ya no llega.
        sent += await deliver(userId, targets, buildReminder(moment, today), {
          tag: "recordatorio",
          ttl: 4 * 60 * 60,
        });
      }
      if (moment !== "morning") continue;
      for (const notice of await dailyNotices(userId, today)) {
        sent += await deliver(userId, targets, notice);
      }
    } catch (error) {
      // Lo de una persona no deja sin avisos a las demás.
      console.error("[plata] fallaron los avisos de un usuario:", error);
    }
  }

  if (moment === "morning") {
    await prisma.sentNotice.deleteMany({
      where: { createdAt: { lt: new Date(Date.now() - 90 * 86_400_000) } },
    });
  }
  return sent;
}
