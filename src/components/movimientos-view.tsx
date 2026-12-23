"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

import { deleteTransaction } from "@/app/actions/transactions";
import { MonthPicker } from "@/components/month-picker";
import { FormDialog } from "@/components/form-dialog";
import { IconClose, IconSearch } from "@/components/icons";
import { notify } from "@/components/notice";
import { PageHeader } from "@/components/page-header";
import { TransactionForm } from "@/components/transaction-form";
import { TransactionList } from "@/components/transaction-list";
import { formatMoney } from "@/lib/money";
import { monthLabel } from "@/lib/dates";
import { MAX_RESULTS, matchesSearch } from "@/lib/search";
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
  /** Búsqueda en todos los meses (?q=), vacía si se está viendo un mes. */
  globalSearch: string;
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
  globalSearch,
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
  const searchRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState(globalSearch);
  const [seenSearch, setSeenSearch] = useState(globalSearch);
  if (seenSearch !== globalSearch) {
    setSeenSearch(globalSearch);
    setSearch(globalSearch);
  }

  const filters = `${filterValue ? `&tipo=${filterValue}` : ""}${category ? `&categoria=${category.id}` : ""}`;
  const query = `mes=${month}${filters}${globalSearch ? `&q=${encodeURIComponent(globalSearch)}` : ""}`;
  const backHref = `/movimientos?${query}`;
  const term = search.trim();
  const visible = term ? transactions.filter((row) => matchesSearch(row, term)) : transactions;

  function clearSearch() {
    setSearch("");
    searchRef.current?.focus();
    if (globalSearch) router.push(`/movimientos?mes=${month}${filters}`);
  }

  function searchAllMonths(event: FormEvent) {
    event.preventDefault();
    if (term) router.push(`/movimientos?mes=${month}${filters}&q=${encodeURIComponent(term)}`);
  }

  const handleDelete = async (id: string) => {
    // Optimista: quito la fila antes de confirmar con el server.
    setTransactions((prev) => prev.filter((row) => row.id !== id));
    try {
      const fd = new FormData();
      fd.append("id", id);
      const undo = await deleteTransaction(fd);
      notify({ message: "Movimiento eliminado.", undo });
    } catch {
      // Si el server falla, la lista vuelve a como estaba.
      setTransactions(rows);
      notify({
        message: "No se pudo eliminar. Revisa tu internet y vuelve a intentarlo.",
        tone: "error",
      });
    }
  };

  const incomeSum = visible
    .filter((row) => row.type === "INCOME")
    .reduce((sum, row) => sum + row.amountMinor, 0);
  const expenseSum = visible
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

      {editing ? (
        <FormDialog
          key={editing.id}
          open
          onClose={() => router.replace(backHref)}
          label="Editar movimiento"
        >
          <TransactionForm
            accounts={accounts}
            cards={cards}
            categories={categories}
            rules={rules}
            editing={editing}
            onSaved={() => router.replace(backHref)}
            onClose={() => router.replace(backHref)}
            onDelete={async (id) => {
              await handleDelete(id);
              router.replace(backHref);
            }}
          />
        </FormDialog>
      ) : null}

      <form role="search" onSubmit={searchAllMonths}>
        <div className="relative">
          <IconSearch
            aria-hidden
            className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-accent"
            strokeWidth={2.2}
          />
          <input
            ref={searchRef}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Buscar movimientos"
            placeholder="Buscar nombre, categoría o monto"
            maxLength={60}
            enterKeyHint="search"
            className="input min-h-12 border-line-strong bg-surface pl-11 pr-11 [&::-webkit-search-cancel-button]:hidden"
          />
          {search ? (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="Borrar búsqueda"
              className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-xl text-muted hover:text-foreground"
            >
              <IconClose className="size-4" />
            </button>
          ) : null}
        </div>
        {term && term !== globalSearch ? (
          <button type="submit" className="btn btn-soft mt-2 w-full sm:w-auto">
            <IconSearch className="size-4 shrink-0" />
            Buscar en todos los meses
          </button>
        ) : null}
      </form>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="card col-span-2 p-3 sm:col-span-1">
          <p className="text-xs uppercase tracking-wider text-muted">Movimientos</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">{visible.length}</p>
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
              href={`/movimientos?mes=${month}${filter.value ? `&tipo=${filter.value}` : ""}${
                globalSearch ? `&q=${encodeURIComponent(globalSearch)}` : ""
              }`}
              className={`rounded-full border px-4 py-2 text-[13px] font-medium transition-colors ${
                active
                  ? "border-accent bg-accent-soft font-semibold text-accent"
                  : "border-line-strong text-foreground hover:bg-surface-2"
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

        {globalSearch ? (
          <Link
            href={`/movimientos?mes=${month}${filters}`}
            className="ml-1 inline-flex min-w-0 items-center gap-1.5 rounded-full border border-warning/40 bg-warning/10 px-3 py-1.5 text-xs font-medium text-warning"
          >
            <span className="truncate">Todos los meses: «{globalSearch}»</span>
            <span aria-hidden>×</span>
          </Link>
        ) : null}
      </div>

      <section className="card mt-3 p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold first-letter:uppercase">
            {globalSearch ? "Resultados" : monthLabel(month)}
          </h2>
          {/* Descarga el mes completo, sin importar el filtro. */}
          {globalSearch ? null : (
            <a
              href={`/api/export?mes=${month}`}
              download
              className="btn min-h-10 px-3 py-1.5 text-xs text-info"
            >
              Descargar para Excel
            </a>
          )}
        </div>
        <TransactionList
          rows={visible}
          query={query}
          showYear={Boolean(globalSearch)}
          emptyText={term ? `Nada coincide con «${term}».` : undefined}
          onDelete={handleDelete}
        />
        {globalSearch && rows.length === MAX_RESULTS ? (
          <p className="mt-2 text-center text-xs text-muted">
            Se muestran los {MAX_RESULTS} más recientes.
          </p>
        ) : null}
      </section>
    </>
  );
}
