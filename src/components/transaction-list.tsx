"use client";

import Link from "next/link";
import { useState } from "react";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { IconArrowDown, IconArrowUp, IconPencil, IconTrash } from "@/components/icons";
import { categoryEmoji } from "@/lib/category-emoji";
import { formatDayMonth, weekdayLabel } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { TransactionRow } from "@/lib/queries";

function meta(row: TransactionRow): string {
  if (row.type === "TRANSFER") {
    const to = row.transferAccountName ?? row.cardName ?? "—";
    return `${row.accountName ?? "—"} → ${to}`;
  }
  const place = row.cardName ?? row.accountName;
  return [row.categoryName, place].filter(Boolean).join(" · ");
}

type TransactionListProps = {
  rows: TransactionRow[];
  showDelete?: boolean;
  grouped?: boolean;
  onDelete?: (id: string) => Promise<void>;
};

export function TransactionList({
  rows,
  showDelete = true,
  grouped = true,
  onDelete,
}: TransactionListProps) {
  const [toDelete, setToDelete] = useState<TransactionRow | null>(null);

  if (rows.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted">
        No hay movimientos para este período.
      </p>
    );
  }

  const groups = new Map<string, TransactionRow[]>();
  for (const row of rows) {
    const key = row.date.toISOString().slice(0, 10);
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }

  return (
    <div className="divide-y divide-line/70">
      <ConfirmDialog
        open={toDelete !== null}
        title={`¿Eliminar "${toDelete?.description ?? ""}"?`}
        description={`${formatMoney(toDelete?.amountMinor ?? 0)}. No se puede deshacer y tus saldos se recalculan.`}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) void onDelete?.(toDelete.id);
          setToDelete(null);
        }}
      />

      {[...groups.entries()].map(([key, list]) => {
        return (
          <div key={key} className="py-3 first:pt-0 last:pb-0">
            {grouped ? (
              <div className="mb-2 flex items-baseline gap-2">
                <span className="text-xs font-semibold capitalize text-foreground">
                  {weekdayLabel(new Date(`${key}T12:00:00.000Z`))}
                </span>
                <span className="text-xs text-muted">
                  {formatDayMonth(new Date(`${key}T12:00:00.000Z`))}
                </span>
              </div>
            ) : null}

            <ul className="space-y-1">
              {list.map((row) => {
                const isIncome = row.type === "INCOME";
                const isExpense = row.type === "EXPENSE";
                const color = row.categoryColor ?? "#64748b";

                return (
                  <li
                    key={row.id}
                    className="group flex items-center gap-2 rounded-lg px-1 py-1.5 transition-colors hover:bg-surface-2/60 sm:gap-3"
                  >
                    <span
                      className="grid size-8 shrink-0 place-items-center rounded-full border"
                      style={{
                        borderColor: `${color}44`,
                        backgroundColor: `${color}14`,
                        color,
                      }}
                    >
                      {row.categoryName ? (
                        <span aria-hidden className="text-[15px] leading-none">
                          {categoryEmoji(row.categoryName)}
                        </span>
                      ) : isIncome ? (
                        <IconArrowDown className="size-3.5" />
                      ) : (
                        <IconArrowUp className="size-3.5" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium">{row.description}</p>
                      <p className="truncate text-xs text-muted">{meta(row)}</p>
                    </div>

                    <span
                      className={`shrink-0 max-w-[42%] truncate text-right text-[13px] font-semibold tabular-nums ${
                        isIncome
                          ? "text-accent"
                          : isExpense
                            ? "text-foreground"
                            : "text-muted"
                      }`}
                    >
                      {isIncome ? "+" : isExpense ? "−" : ""}
                      {formatMoney(row.amountMinor)}
                    </span>

                    {showDelete ? (
                      <button
                        type="button"
                        onClick={() => setToDelete(row)}
                        aria-label={`Eliminar ${row.description}`}
                        className="grid size-8 min-w-8 place-items-center rounded-md border border-danger/30 bg-danger/10 text-danger transition-colors hover:bg-danger/20"
                      >
                        <IconTrash className="size-4" />
                      </button>
                    ) : null}

                    <Link
                      href={`/movimientos?editar=${row.id}#nuevo`}
                      aria-label={`Editar ${row.description}`}
                      className="grid size-8 min-w-8 place-items-center rounded-md border border-info/30 bg-info/10 text-info transition-colors hover:bg-info/20"
                    >
                      <IconPencil className="size-4" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

export function RecentList({ rows }: { rows: TransactionRow[] }) {
  return (
    <div className="space-y-1">
      <TransactionList rows={rows} showDelete={false} grouped={false} />
      <Link
        href="/movimientos"
        className="block pt-2 text-center text-xs font-medium text-muted hover:text-foreground"
      >
        Ver todos los movimientos
      </Link>
    </div>
  );
}
