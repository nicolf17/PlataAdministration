"use client";

import Link from "@/components/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

import { deleteTransaction } from "@/app/actions/transactions";
import { MonthPicker } from "@/components/month-picker";
import { FormDialog } from "@/components/form-dialog";
import { IconClose, IconSearch } from "@/components/icons";
import { openNewMovement } from "@/components/new-movement-button";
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
  /** Método de pago elegido: "cash", "account:id", "card:id" o vacío. */
  method: string;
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
  method,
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

  const current = { tipo: filterValue, categoria: category?.id ?? "", metodo: method, q: globalSearch };
  /** Parámetros de la URL, con algún filtro cambiado (vacío = quitarlo). */
  const paramsWith = (change: Partial<typeof current> = {}) =>
    Object.entries({ ...current, ...change })
      .filter(([, value]) => value)
      .map(([key, value]) => `&${key}=${encodeURIComponent(value)}`)
      .join("");
  const hrefWith = (change?: Partial<typeof current>) =>
    `/movimientos?mes=${month}${paramsWith(change)}`;
  const query = `mes=${month}${paramsWith()}`;
  const backHref = `/movimientos?${query}`;
  const term = search.trim();
  const visible = term ? transactions.filter((row) => matchesSearch(row, term)) : transactions;

  function clearSearch() {
    setSearch("");
    searchRef.current?.focus();
    if (globalSearch) router.push(hrefWith({ q: "" }));
  }

  function searchAllMonths(event: FormEvent) {
    event.preventDefault();
    if (term) router.push(hrefWith({ q: term }));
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
        <MonthPicker month={month} basePath="/movimientos" query={paramsWith({ q: "" })} />
      </PageHeader>

      {editing ? (
        <FormDialog
          key={editing.id}
          open
          onClose={() => router.replace(backHref, { scroll: false })}
          label="Editar movimiento"
        >
          <TransactionForm
            accounts={accounts}
            cards={cards}
            categories={categories}
            rules={rules}
            editing={editing}
            onSaved={() => router.replace(backHref, { scroll: false })}
            onRepeat={(draft) => {
              router.replace(backHref, { scroll: false });
              openNewMovement(draft);
            }}
            onClose={() => router.replace(backHref, { scroll: false })}
            onDelete={async (id) => {
              await handleDelete(id);
              router.replace(backHref, { scroll: false });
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
        <div className="card hidden p-3 sm:block">
          <p className="text-xs uppercase tracking-wider text-muted">Movimientos</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">{visible.length}</p>
        </div>
        <div className="card p-3">
          <p className="text-xs uppercase tracking-wider text-muted">Ingresos</p>
          <p className="mt-0.5 truncate text-base font-semibold tabular-nums sm:mt-1 sm:text-lg text-accent">
            {formatMoney(incomeSum)}
          </p>
        </div>
        <div className="card p-3">
          <p className="text-xs uppercase tracking-wider text-muted">Gastos</p>
          <p className="mt-0.5 truncate text-base font-semibold tabular-nums sm:mt-1 sm:text-lg text-danger">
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
              href={hrefWith({ tipo: filter.value, categoria: "" })}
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

        <select
          value={method}
          onChange={(event) => router.push(hrefWith({ metodo: event.target.value }))}
          aria-label="Filtrar por método de pago"
          className={`h-[2.4rem] min-w-0 max-w-full truncate rounded-full border bg-surface px-3 text-[13px] font-medium max-sm:w-full ${
            method ? "border-accent font-semibold text-accent" : "border-line-strong text-foreground"
          }`}
        >
          <option value="">Todos los métodos</option>
          <option value="cash">Efectivo</option>
          {accounts.map((account) => (
            <option key={account.id} value={`account:${account.id}`}>
              {account.name}
            </option>
          ))}
          {cards.map((card) => (
            <option key={card.id} value={`card:${card.id}`}>
              {card.name}
            </option>
          ))}
        </select>

        {category ? (
          <Link
            href={hrefWith({ categoria: "" })}
            className="ml-1 inline-flex items-center gap-1.5 rounded-full border border-warning/40 bg-warning/10 px-3 py-1.5 text-xs font-medium text-warning"
          >
            Categoría: {category.name}
            <span aria-hidden>×</span>
          </Link>
        ) : null}

        {globalSearch ? (
          <Link
            href={hrefWith({ q: "" })}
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
            <span className="font-normal text-muted sm:hidden"> · {visible.length}</span>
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
          emptyText={
            term
              ? `Nada coincide con «${term}».`
              : method || filterValue || category
                ? "No hay movimientos con estos filtros."
                : undefined
          }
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
