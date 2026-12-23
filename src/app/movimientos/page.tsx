import { connection } from "next/server";

import { MovimientosView } from "@/components/movimientos-view";
import { currentMonthKey, isValidMonthKey } from "@/lib/dates";
import { getTransactionById, getTransactionFormData, getTransactions } from "@/lib/queries";
import type { TransactionType } from "@/generated/prisma/client";

export const instant = false;

const FILTERS: Array<{ value: string; label: string; type?: TransactionType }> = [
  { value: "", label: "Todos" },
  { value: "EXPENSE", label: "Gastos", type: "EXPENSE" },
  { value: "INCOME", label: "Ingresos", type: "INCOME" },
];

export default async function MovementsPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; tipo?: string; categoria?: string; editar?: string; q?: string; metodo?: string }>;
}) {
  const params = await searchParams;
  await connection();
  const month = isValidMonthKey(params.mes) ? params.mes : currentMonthKey();
  const activeFilter = FILTERS.find((f) => f.value === (params.tipo ?? ""));
  const categoryId = params.categoria;
  const search = String(params.q ?? "").trim().slice(0, 60);

  const formData = await getTransactionFormData();
  // Un método que no existe (enlace viejo) no filtra nada.
  const method =
    [
      "cash",
      ...formData.accounts.map(({ id }) => `account:${id}`),
      ...formData.cards.map(({ id }) => `card:${id}`),
    ].find((value) => value === params.metodo) ?? "";
  const rows = await getTransactions({ month, type: activeFilter?.type, categoryId, search, method });
  const editing = params.editar
    ? await getTransactionById(params.editar)
    : null;

  const activeCategory =
    categoryId === "uncategorized"
      ? { id: categoryId, name: "Sin categoría" }
      : formData.categories.find((c) => c.id === categoryId);
  const income = rows
    .filter((row) => row.type === "INCOME")
    .reduce((sum, row) => sum + row.amountMinor, 0);
  const expense = rows
    .filter((row) => row.type === "EXPENSE")
    .reduce((sum, row) => sum + row.amountMinor, 0);

  return (
    <MovimientosView
      month={month}
      filterValue={params.tipo ?? ""}
      category={activeCategory ? { id: activeCategory.id, name: activeCategory.name } : null}
      income={income}
      expense={expense}
      rows={rows}
      accounts={formData.accounts}
      cards={formData.cards}
      categories={formData.categories}
      rules={formData.rules}
      globalSearch={search}
      method={method}
      editing={editing}
    />
  );
}
