import { formatMoney } from "@/lib/money";
import { daysBetween, nextDueDate } from "@/lib/recurring";

/** Con cuántos días de anticipación se avisa al celular el pago de una tarjeta. */
const CARD_DAYS = 3;
/** Parte del presupuesto usada desde la que se avisa; igual que en el Panel. */
const BUDGET_NEAR = 0.8;

export type Notice = {
  /** Identifica el aviso: con la misma clave no se manda dos veces. */
  key: string;
  title: string;
  body: string;
  url: string;
};

/** Qué hay que avisarle hoy a una persona. */
export function buildNotices({
  today,
  cards,
  budgets,
}: {
  /** "YYYY-MM-DD" */
  today: string;
  cards: Array<{ id: string; name: string; debtMinor: number; dueDay: number }>;
  budgets: Array<{ categoryId: string; categoryName: string; limitMinor: number; spentMinor: number }>;
}): Notice[] {
  const notices: Notice[] = [];
  const month = today.slice(0, 7);

  for (const card of cards) {
    if (card.debtMinor <= 0) continue;
    const date = nextDueDate(today, card.dueDay);
    const days = daysBetween(today, date);
    if (days > CARD_DAYS) continue;
    const when = days === 0 ? "hoy" : days === 1 ? "mañana" : `en ${days} días`;
    notices.push({
      key: `card:${card.id}:${date}:${days === 0 ? "hoy" : "pronto"}`,
      title: `${card.name} se paga ${when}`,
      body: `Tienes ${formatMoney(card.debtMinor)} de deuda registrada.`,
      url: `/cuentas#tarjeta-${card.id}`,
    });
  }

  for (const budget of budgets) {
    if (budget.limitMinor <= 0) continue;
    const over = budget.spentMinor > budget.limitMinor;
    if (!over && budget.spentMinor / budget.limitMinor < BUDGET_NEAR) continue;
    notices.push({
      key: `budget:${budget.categoryId}:${month}:${over ? "over" : "near"}`,
      title: over
        ? `Te pasaste del presupuesto en ${budget.categoryName}`
        : `Vas al límite en ${budget.categoryName}`,
      body: over
        ? `Gastaste ${formatMoney(budget.spentMinor)} de ${formatMoney(budget.limitMinor)}.`
        : `Te quedan ${formatMoney(budget.limitMinor - budget.spentMinor)} este mes.`,
      url: "/presupuestos",
    });
  }

  return notices;
}
