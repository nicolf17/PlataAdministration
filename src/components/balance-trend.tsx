"use client";

import { useState, type PointerEvent } from "react";

import type { BalancePoint } from "@/lib/insights";
import { formatMoney, formatMoneyCompact } from "@/lib/money";

const W = 600;
const H = 160;
const PAD = 10;

export function BalanceTrend({
  points,
  daysInMonth,
  monthName,
}: {
  points: BalancePoint[];
  daysInMonth: number;
  monthName: string;
}) {
  const [active, setActive] = useState<number | null>(null);

  if (points.length < 2) {
    return (
      <p className="py-6 text-center text-sm text-muted">Este mes todavía no empezó.</p>
    );
  }

  const values = points.map((point) => point.balanceMinor);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const x = (day: number) => (day / daysInMonth) * W;
  const y = (value: number) =>
    max === min ? H / 2 : H - PAD - ((value - min) / (max - min)) * (H - PAD * 2);

  const change = values[values.length - 1] - values[0];
  const shown = points[active ?? points.length - 1];

  function move(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const day = Math.round(((event.clientX - box.left) / box.width) * daysInMonth);
    setActive(Math.max(0, Math.min(points.length - 1, day)));
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-lg font-semibold tabular-nums">
          {formatMoney(shown.balanceMinor)}
          <span className="ml-2 text-xs font-normal text-muted">
            {shown.day === 0 ? "al empezar el mes" : `${shown.day} de ${monthName}`}
          </span>
        </p>
        <p
          className={`text-xs font-medium tabular-nums ${
            change < 0 ? "text-danger" : change > 0 ? "text-accent" : "text-muted"
          }`}
        >
          {change === 0
            ? "Sin cambios en el mes"
            : `${change > 0 ? "▲ Subiste" : "▼ Bajaste"} ${formatMoney(Math.abs(change))} en el mes`}
        </p>
      </div>

      <div className="flex gap-2">
        <div
          className="relative h-40 min-w-0 flex-1 touch-pan-y"
          onPointerMove={move}
          onPointerDown={move}
          onPointerLeave={() => setActive(null)}
        >
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="size-full"
            role="img"
            aria-label={`Lo que tienes en total: de ${formatMoney(values[0])} a ${formatMoney(values[values.length - 1])}`}
          >
            {[max, min].map((value, i) => (
              <line
                key={i}
                x1={0}
                x2={W}
                y1={y(value)}
                y2={y(value)}
                stroke="var(--color-line)"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <polyline
              points={points.map((p) => `${x(p.day)},${y(p.balanceMinor)}`).join(" ")}
              fill="none"
              stroke="var(--color-info)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
            {active !== null ? (
              <line
                x1={x(shown.day)}
                x2={x(shown.day)}
                y1={0}
                y2={H}
                stroke="var(--color-muted)"
                vectorEffect="non-scaling-stroke"
              />
            ) : null}
          </svg>
          {/* El punto va fuera del SVG: al estirarse quedaría ovalado. */}
          <span
            className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-info ring-2 ring-surface"
            style={{
              left: `${(x(shown.day) / W) * 100}%`,
              top: `${(y(shown.balanceMinor) / H) * 100}%`,
            }}
          />
        </div>
        <div className="flex shrink-0 flex-col justify-between text-right text-xs tabular-nums text-muted">
          <span>{formatMoneyCompact(max)}</span>
          {max === min ? null : <span>{formatMoneyCompact(min)}</span>}
        </div>
      </div>
    </div>
  );
}
