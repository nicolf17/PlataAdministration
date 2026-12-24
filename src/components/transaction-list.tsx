"use client";

import Link from "@/components/link";
import { useState } from "react";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { IconArrowDown, IconArrowUp, IconPencil, IconTrash } from "@/components/icons";
import { categoryEmoji } from "@/lib/category-emoji";
import { formatDate, formatDayMonth, monthKey, weekdayLabel } from "@/lib/dates";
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
  /** Filtros de la pantalla, para volver a la misma lista después de editar. */
  query?: string;
  /** Resultados de varios meses: la fecha lleva el año. */
  showYear?: boolean;
  emptyText?: string;
  onDelete?: (id: string) => Promise<void>;
};

export function TransactionList({
  rows,
  showDelete = true,
  grouped = true,
  query,
  showYear = false,
  emptyText = "No hay movimientos para este período.",
  onDelete,
}: TransactionListProps) {
  const [toDelete, setToDelete] = useState<TransactionRow | null>(null);

  if (rows.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted">
        {emptyText}
      </p>
    );
  }

  const groups = new Map<string, TransactionRow[]>();
  for (const row of rows) {
    // Sin agrupar va todo seguido, con el mismo espacio entre filas.
    const key = grouped ? row.date.toISOString().slice(0, 10) : "todos";
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }

  return (
    <div className="divide-y divide-line/70">
      <ConfirmDialog
        open={toDelete !== null}
        title={`¿Eliminar "${toDelete?.description ?? ""}"?`}
        description={`${formatMoney(toDelete?.amountMinor ?? 0)}. Tus saldos se recalculan.`}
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
                  {(showYear ? formatDate : formatDayMonth)(new Date(`${key}T12:00:00.000Z`))}
                </span>
              </div>
            ) : null}

            <ul className="-mx-1 space-y-1">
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

                    <Link
                      href={`/movimientos?${query ?? `mes=${monthKey(row.date)}`}&editar=${row.id}`}
                      scroll={false}
                      aria-label={`Editar ${row.description}`}
                      className="icon-btn icon-btn-edit"
                    >
                      <IconPencil className="size-4" />
                    </Link>
                    {showDelete ? (
                      <button
                        type="button"
                        onClick={() => setToDelete(row)}
                        aria-label={`Eliminar ${row.description}`}
                        className="icon-btn icon-btn-delete max-md:hidden"
                      >
                        <IconTrash className="size-4" />
                      </button>
                    ) : null}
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

export function RecentList({ rows, month }: { rows: TransactionRow[]; month: string }) {
  return (
    <div className="space-y-1">
      <TransactionList rows={rows} showDelete={false} grouped={false} />
      <Link
        href={`/movimientos?mes=${month}`}
        className="btn btn-soft mt-2 w-full"
      >
        Ver todos los movimientos
      </Link>
    </div>
  );
}
