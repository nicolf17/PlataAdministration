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
    const to = row.transferAccountName ?? row.cardName ?? "Efectivo";
    return `${row.accountName ?? "—"} → ${to}`;
  }
  const place = row.cardName ?? row.accountName;
  return [row.categoryName, place].filter(Boolean).join(" · ");
}

type TransactionListProps = {
  rows: TransactionRow[];
  /** Filtros de la pantalla, para volver a la misma lista después de editar. */
  query?: string;
  /** Resultados de varios meses: la fecha lleva el año. */
  showYear?: boolean;
  /** Faltan resultados: el último día puede estar incompleto y no lleva total. */
  truncated?: boolean;
  emptyText?: string;
  onDelete?: (id: string) => Promise<void>;
};

export function TransactionList({
  rows,
  query,
  showYear = false,
  truncated = false,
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
        description={`${formatMoney(toDelete?.amountMinor ?? 0)}. Tus saldos se recalculan.`}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) void onDelete?.(toDelete.id);
          setToDelete(null);
        }}
      />

      {[...groups.entries()].map(([key, list], index) => {
        const spent = list.reduce((sum, row) => sum + (row.type === "EXPENSE" ? row.amountMinor : 0), 0);
        const complete = !truncated || index < groups.size - 1;
        return (
          <div key={key} className="py-3 first:pt-0 last:pb-0">
            <div className="mb-2 flex items-baseline gap-2">
              <span className="text-xs font-semibold capitalize text-foreground">
                {weekdayLabel(new Date(`${key}T12:00:00.000Z`))}
              </span>
              <span className="text-xs text-muted">
                {(showYear ? formatDate : formatDayMonth)(new Date(`${key}T12:00:00.000Z`))}
              </span>
              {spent > 0 && complete ? (
                <span className="ml-auto text-xs tabular-nums text-muted">Gastos {formatMoney(spent)}</span>
              ) : null}
            </div>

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
                            ? "text-danger"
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
                    <button
                      type="button"
                      onClick={() => setToDelete(row)}
                      aria-label={`Eliminar ${row.description}`}
                      className="icon-btn icon-btn-delete max-md:hidden"
                    >
                      <IconTrash className="size-4" />
                    </button>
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
