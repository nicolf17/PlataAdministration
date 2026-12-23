/**
 * Los límites se repiten solos: una fila vale para su mes y los siguientes,
 * hasta la próxima fila de esa categoría. `limitMinor` 0 = desde ese mes ya no
 * hay límite.
 */
export function effectiveBudgets<
  T extends { categoryId: string; month: string; limitMinor: number },
>(rows: T[], month: string): T[] {
  const latest = new Map<string, T>();
  for (const row of rows) {
    if (row.month > month) continue;
    const current = latest.get(row.categoryId);
    if (!current || row.month > current.month) latest.set(row.categoryId, row);
  }
  return [...latest.values()]
    .filter((row) => row.limitMinor > 0)
    .sort((a, b) => b.limitMinor - a.limitMinor);
}
