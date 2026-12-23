"use client";

import { useState } from "react";

import type { DaySpending } from "@/lib/insights";
import { formatMoney, formatMoneyCompact } from "@/lib/money";

const WEEKDAYS = ["L", "M", "X", "J", "V", "S", "D"];

export function SpendingCalendar({
  days,
  firstWeekday,
  monthName,
}: {
  days: DaySpending[];
  /** 0 = lunes. */
  firstWeekday: number;
  monthName: string;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const top = days.reduce((best, day) => (day.spentMinor > best.spentMinor ? day : best));
  const max = top.spentMinor;
  const detail = selected === null ? null : days[selected - 1];

  return (
    <div>
      <p className="mb-3 text-[12px] text-muted" aria-live="polite">
        {detail
          ? `${detail.day} de ${monthName}: ${
              detail.count === 0
                ? "sin gastos"
                : `${formatMoney(detail.spentMinor)} en ${detail.count} ${detail.count === 1 ? "gasto" : "gastos"}`
            }`
          : max > 0
            ? `El día que más gastaste fue el ${top.day}: ${formatMoney(max)}`
            : "Todavía no hay gastos este mes."}
      </p>

      <div className="grid grid-cols-7 gap-1">
        {WEEKDAYS.map((label) => (
          <span key={label} className="pb-1 text-center text-xs text-muted">
            {label}
          </span>
        ))}
        {days.map((day) => (
          <button
            key={day.day}
            type="button"
            onClick={() => setSelected(selected === day.day ? null : day.day)}
            aria-pressed={selected === day.day}
            aria-label={`${day.day} de ${monthName}: ${formatMoney(day.spentMinor)}`}
            title={formatMoney(day.spentMinor)}
            className={`flex h-11 min-w-0 flex-col items-center justify-center rounded-lg border text-xs transition-colors ${
              selected === day.day ? "border-foreground" : "border-transparent hover:border-line"
            }`}
            style={{
              gridColumnStart: day.day === 1 ? firstWeekday + 1 : undefined,
              // Un solo tono: más intenso cuanto más se gastó. El tope deja legible el texto.
              backgroundColor:
                day.spentMinor > 0
                  ? `rgb(96 165 250 / ${(0.12 + (day.spentMinor / max) * 0.38).toFixed(2)})`
                  : "var(--color-inset)",
            }}
          >
            <span className={day.spentMinor > 0 ? "font-semibold" : "text-muted"}>{day.day}</span>
            {day.spentMinor > 0 ? (
              <span className="max-w-full truncate text-[10px] leading-tight tabular-nums">
                {formatMoneyCompact(day.spentMinor)}
              </span>
            ) : null}
          </button>
        ))}
      </div>
    </div>
  );
}
