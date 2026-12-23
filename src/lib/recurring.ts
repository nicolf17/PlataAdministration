import { monthRange, parseInputDate, shiftMonth } from "@/lib/dates";

/** Día `day` de ese mes; el 31 cae en el último día de los meses más cortos. */
export function dateInMonth(month: string, day: number): string {
  const lastDay = new Date(monthRange(month).end.getTime() - 1).getUTCDate();
  return `${month}-${String(Math.min(day, lastDay)).padStart(2, "0")}`;
}

/** Próxima vez que cae ese día, contando hoy. Fechas en "YYYY-MM-DD". */
export function nextDueDate(today: string, day: number): string {
  const month = today.slice(0, 7);
  const date = dateInMonth(month, day);
  return date >= today ? date : dateInMonth(shiftMonth(month, 1), day);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((parseInputDate(to).getTime() - parseInputDate(from).getTime()) / 86_400_000);
}
