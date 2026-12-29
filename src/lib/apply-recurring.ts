import { parseInputDate, shiftMonth, toInputDate, todayKey } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { dateInMonth } from "@/lib/recurring";

/**
 * Registra los gastos e ingresos fijos que ya vencieron. Corre cuando la persona abre la
 * app: si pasó meses sin entrar, se ponen al día todos.
 */
export async function applyRecurring(userId: string): Promise<void> {
  const today = todayKey();
  const due = await prisma.recurringExpense.findMany({
    where: { userId, nextDate: { lte: parseInputDate(today) } },
  });

  for (const item of due) {
    let date = toInputDate(item.nextDate);
    while (date <= today) {
      const current = parseInputDate(date);
      const next = dateInMonth(shiftMonth(date.slice(0, 7), 1), item.day);
      // Dos pantallas a la vez no lo duplican: solo una logra correr la fecha.
      const applied = await prisma.$transaction(async (db) => {
        const claimed = await db.recurringExpense.updateMany({
          where: { id: item.id, nextDate: current },
          data: { nextDate: parseInputDate(next) },
        });
        if (claimed.count === 0) return false;
        await db.transaction.create({
          data: {
            userId,
            type: item.type,
            amountMinor: item.amountMinor,
            description: item.description,
            date: current,
            categoryId: item.categoryId,
            accountId: item.accountId,
            creditCardId: item.creditCardId,
          },
        });
        return true;
      });
      if (!applied) break;
      date = next;
    }
  }
}
