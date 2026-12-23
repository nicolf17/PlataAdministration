import type { Insights } from "@/lib/insights";
import { formatMoney, formatPercent } from "@/lib/money";
import { monthLabel } from "@/lib/dates";

export function MonthComparison({ insights }: { insights: Insights }) {
  const { changes, previousMonth, throughDay } = insights;
  const current = changes.reduce((sum, change) => sum + change.currentMinor, 0);
  const previous = changes.reduce((sum, change) => sum + change.previousMinor, 0);
  const spike = changes[0]?.deltaMinor > 0 ? changes[0] : null;
  const rows = [...changes]
    .filter((change) => change.deltaMinor !== 0)
    .sort((a, b) => Math.abs(b.deltaMinor) - Math.abs(a.deltaMinor))
    .slice(0, 6)
    .sort((a, b) => b.deltaMinor - a.deltaMinor);

  return (
    <section className="card p-4">
      <h2 className="text-sm font-semibold">Comparado con {monthLabel(previousMonth)}</h2>
      {throughDay ? (
        <p className="mt-0.5 text-xs text-muted">Los dos meses hasta el día {throughDay}.</p>
      ) : null}

      {previous === 0 ? (
        <p className="py-6 text-center text-sm text-muted">
          No hay gastos en ese período para comparar.
        </p>
      ) : (
        <>
          <p className="mt-3 text-[13px]">
            {current === previous
              ? "Llevas el mismo gasto."
              : `Gastaste ${formatMoney(Math.abs(current - previous))} ${
                  current > previous ? "más" : "menos"
                } (${formatPercent(Math.abs(current - previous) / previous)}).`}{" "}
            {spike ? (
              <>
                Lo que más subió: <strong>{spike.name}</strong>.
              </>
            ) : null}
          </p>
          <ul className="mt-3 space-y-2.5">
            {rows.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-[12px]">
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: row.color }}
                    />
                    <span className="truncate">{row.name}</span>
                  </p>
                  <p className="text-xs tabular-nums text-muted">
                    {formatMoney(row.previousMinor)} → {formatMoney(row.currentMinor)}
                  </p>
                </div>
                <span
                  className={`shrink-0 text-xs font-semibold tabular-nums ${
                    row.deltaMinor > 0 ? "text-danger" : "text-accent"
                  }`}
                >
                  {row.deltaMinor > 0 ? "▲ +" : "▼ −"}
                  {formatMoney(Math.abs(row.deltaMinor))}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
