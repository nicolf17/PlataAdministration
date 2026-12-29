import { parseAmountToMinor } from "@/lib/money";
import { uniqueNames } from "@/lib/rules";

/** Todo movimiento lleva categoría: sin ellas no se podría anotar nada. */
export const MIN_CATEGORIES = 3;

/** Categorías que se van a crear: sin repetidas ni de una sola letra. */
export function chosenCategories(names: string[]): string[] {
  return uniqueNames(names.map((name) => name.slice(0, 30)));
}

export function missingCategories(names: string[]): string | null {
  const missing = MIN_CATEGORIES - names.length;
  if (missing <= 0) return null;
  return `Elige al menos ${MIN_CATEGORIES} categorías: ${missing === 1 ? "te falta 1" : `te faltan ${missing}`}.`;
}

const isDay = (raw: string) => /^\d{1,2}$/.test(raw) && Number(raw) >= 1 && Number(raw) <= 31;

/** Sin los días reales, el aviso para pagar la tarjeta llegaría en otra fecha. */
export function cardProblem(limit: string, closingDay: string, dueDay: string): string | null {
  if (!parseAmountToMinor(limit)) return "Escribe el cupo de la tarjeta, o elige otro método.";
  if (!isDay(closingDay) || !isDay(dueDay)) return "Escribe los días de corte y de pago, del 1 al 31.";
  return null;
}

/** Con qué saldo arranca la cuenta para que, sumado el ingreso, quede en el que se escribió. */
export function startingBalance(balance: string, incomeMinor: number): number | null {
  if (!balance) return 0;
  const minor = /^0+$/.test(balance) ? 0 : parseAmountToMinor(balance);
  return minor === null ? null : minor - incomeMinor;
}
