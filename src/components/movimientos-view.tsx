"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { deleteTransaction } from "@/app/actions/transactions";
import { MonthPicker } from "@/components/month-picker";
import { OPEN_FORM_EVENT } from "@/components/new-movement-button";
import { PageHeader } from "@/components/page-header";
import { TransactionForm } from "@/components/transaction-form";
import { TransactionList } from "@/components/transaction-list";
import { formatMoney } from "@/lib/money";
import { monthLabel } from "@/lib/dates";
import type { TransactionRow } from "@/lib/queries";
import type { TransactionType } from "@/generated/prisma/client";

type AccountOption = { id: string; name: string };
type CardOption = { id: string; name: string };
type CategoryOption = {
  id: string;
  name: string;
  type: "INCOME" | "EXPENSE";
  parentId: string | null;
};
type TxType = "EXPENSE" | "INCOME" | "TRANSFER";
type MovementEdit = {
  id: string;
  type: TxType;
  amountMinor: number;
  description: string;
  date: string;
  notes: string | null;
  categoryId: string | null;
  payer: string;
  destination: string;
};

type MovimientosViewProps = {
  month: string;
  filterValue: string;
  filterType?: TransactionType;
  category?: { id: string; name: string } | null;
  income: number;
  expense: number;
  rows: TransactionRow[];
  accounts: AccountOption[];
  cards: CardOption[];
  categories: CategoryOption[];
  rules: Array<{ pattern: string; categoryId: string }>;
  today: string;
  initialType?: TxType;
  editing?: MovementEdit | null;
};

export function MovimientosView({
  month,
  filterValue,
  category,
  rows,
  accounts,
  cards,
  categories,
  rules,
  today,
  initialType,
  editing,
}: MovimientosViewProps) {
  const [transactions, setTransactions] = useState<TransactionRow[]>(rows);

  // Cuando el server manda filas nuevas (refresh o cambio de mes), resincronizamos.
  const [serverRows, setServerRows] = useState(rows);
  if (serverRows !== rows) {
    setServerRows(rows);
    setTransactions(rows);
  }

  const FILTERS: Array<{ value: string; label: string; type?: TransactionType }> = [
    { value: "", label: "Todos" },
    { value: "EXPENSE", label: "Gastos", type: "EXPENSE" },
    { value: "INCOME", label: "Ingresos", type: "INCOME" },
  ];

  const router = useRouter();
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  // Los accesos "Nuevo movimiento" llegan con #nuevo: abren el formulario.
  useEffect(() => {
    const open = () => {
      setFormOpen(true);
      // Espera a que el formulario se muestre para enfocarlo.
      requestAnimationFrame(() => {
        document.getElementById("nuevo")?.scrollIntoView({ block: "start" });
        document.getElementById("amount")?.focus({ preventScroll: true });
      });
    };
    const sync = () => {
      if (window.location.hash === "#nuevo") open();
    };
    sync();
    window.addEventListener("hashchange", sync);
    window.addEventListener(OPEN_FORM_EVENT, open);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener(OPEN_FORM_EVENT, open);
    };
  }, []);
  const showForm = formOpen || Boolean(editing);

  const filters = `${filterValue ? `&tipo=${filterValue}` : ""}${category ? `&categoria=${category.id}` : ""}`;
  const query = `mes=${month}${filters}`;

  const handleDelete = async (id: string) => {
    setDeleteFailed(false);
    // Optimista: quito la fila antes de confirmar con el server.
    setTransactions((prev) => prev.filter((row) => row.id !== id));
    try {
      const fd = new FormData();
      fd.append("id", id);
      await deleteTransaction(fd);
    } catch {
      // Si el server falla, la lista vuelve a como estaba.
      setTransactions(rows);
      setDeleteFailed(true);
    }
  };

  const incomeSum = transactions
    .filter((row) => row.type === "INCOME")
    .reduce((sum, row) => sum + row.amountMinor, 0);
  const expenseSum = transactions
    .filter((row) => row.type === "EXPENSE")
    .reduce((sum, row) => sum + row.amountMinor, 0);

  return (
    <>
      <PageHeader
        title="Movimientos"
        description="Registra lo que entra y lo que sale. Con o sin tarjeta."
      >
        <MonthPicker month={month} basePath="/movimientos" query={filters} />
      </PageHeader>

      <div className={showForm ? "" : "hidden"}>
      <TransactionForm
        key={editing?.id ?? "nuevo"}
        accounts={accounts}
        cards={cards}
        categories={categories}
        rules={rules}
        today={today}
        initialType={initialType}
        editing={editing}
        backHref={`/movimientos?${query}`}
        onClose={() => setFormOpen(false)}
        onDelete={async (id) => {
          await handleDelete(id);
          router.replace(`/movimientos?${query}`);
        }}
      />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="card col-span-2 p-3 sm:col-span-1">
          <p className="text-xs uppercase tracking-wider text-muted">Movimientos</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">{transactions.length}</p>
        </div>
        <div className="card p-3">
          <p className="text-xs uppercase tracking-wider text-muted">Ingresos</p>
          <p className="mt-1 text-lg font-semibold tabular-nums text-accent">
            {formatMoney(incomeSum)}
          </p>
        </div>
        <div className="card p-3">
          <p className="text-xs uppercase tracking-wider text-muted">Gastos</p>
          <p className="mt-1 text-lg font-semibold tabular-nums text-danger">
            {formatMoney(expenseSum)}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        {FILTERS.map((filter) => {
          const active = filterValue === filter.value;
          return (
            <Link
              key={filter.value}
              href={`/movimientos?mes=${month}${filter.value ? `&tipo=${filter.value}` : ""}`}
              className={`rounded-full border px-4 py-2 text-[13px] font-medium transition-colors ${
                active
                  ? "border-accent/40 bg-accent-soft text-accent"
                  : "border-line text-muted hover:border-line hover:bg-surface-2 hover:text-foreground"
              }`}
            >
              {filter.label}
            </Link>
          );
        })}

        {category ? (
          <Link
            href={`/movimientos?mes=${month}`}
            className="ml-1 inline-flex items-center gap-1.5 rounded-full border border-warning/40 bg-warning/10 px-3 py-1.5 text-xs font-medium text-warning"
          >
            Categoría: {category.name}
            <span aria-hidden>×</span>
          </Link>
        ) : null}
      </div>

      <section className="card mt-3 p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold capitalize">{monthLabel(month)}</h2>
          {/* Descarga el mes completo, sin importar el filtro. */}
          <a
            href={`/api/export?mes=${month}`}
            download
            className="py-1 text-xs font-semibold text-info hover:underline"
          >
            Descargar para Excel
          </a>
        </div>
        {deleteFailed ? (
          <p role="alert" className="mb-2 text-xs font-medium text-danger">
            No se pudo eliminar. Revisa tu internet y vuelve a intentarlo.
          </p>
        ) : null}
        <TransactionList rows={transactions} query={query} onDelete={handleDelete} />
      </section>
    </>
  );
}
