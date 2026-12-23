/** Los montos son Int de 32 bits en la base: el tope evita desbordarlos. */
export const MAX_GOAL_MINOR = 2_000_000_000;

export type GoalProgress = {
  ratio: number;
  remainingMinor: number;
  done: boolean;
  /** Pasó la fecha y la meta no está completa. */
  overdue: boolean;
  /** Aporte mensual para llegar a tiempo, contando el mes en curso. Null sin fecha o completa. */
  monthlyMinor: number | null;
};

export function goalProgress(
  goal: { targetMinor: number; savedMinor: number; targetDate: string | null },
  /** "YYYY-MM-DD" */
  today: string,
): GoalProgress {
  const remainingMinor = Math.max(0, goal.targetMinor - goal.savedMinor);
  const done = remainingMinor === 0;
  const overdue = !done && goal.targetDate !== null && goal.targetDate < today;
  let monthlyMinor: number | null = null;

  if (goal.targetDate && !done && !overdue) {
    const [year, month] = goal.targetDate.split("-").map(Number);
    const [nowYear, nowMonth] = today.split("-").map(Number);
    const months = (year - nowYear) * 12 + (month - nowMonth) + 1;
    monthlyMinor = Math.ceil(remainingMinor / months);
  }

  return { ratio: goal.savedMinor / goal.targetMinor, remainingMinor, done, overdue, monthlyMinor };
}
