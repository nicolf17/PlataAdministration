import Link from "next/link";
import { connection } from "next/server";

import { BudgetForm } from "@/components/budget-form";
import { removeBudget } from "@/app/actions/budgets";
import { ConfirmDeleteButton } from "@/components/confirm-delete-button";
import { CategoryIcon } from "@/components/category-icon";
import { IconPencil } from "@/components/icons";
import { MonthPicker } from "@/components/month-picker";
import { PageHeader } from "@/components/page-header";
import { ProgressBar } from "@/components/progress-bar";
import { StatCard } from "@/components/stat-card";
import { currentMonthKey, isValidMonthKey, monthLabel } from "@/lib/dates";
import { formatMoney, formatPercent } from "@/lib/money";
import { getBudgetPageData } from "@/lib/queries";

export const instant = false;

export default async function BudgetsPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; editar?: string }>;
}) {
  const params = await searchParams;
  await connection();
  const month = isValidMonthKey(params.mes) ? params.mes : currentMonthKey();
  const isPast = month < currentMonthKey();
  const data = await getBudgetPageData(month);
  const editing = params.editar
    ? data.budgets.find((budget) => budget.categoryId === params.editar)
    : undefined;

  const totalLimit = data.budgets.reduce((sum, b) => sum + b.limitMinor, 0);
  const totalSpent = data.budgets.reduce((sum, b) => sum + b.spentMinor, 0);
  const budgeted = new Set(data.budgets.map((b) => b.categoryId));

  const unbudgeted = data.slices.filter(
    (slice) => !budgeted.has(slice.id) && !budgeted.has(slice.parentId ?? ""),
  );

  return (
    <>
      <PageHeader
        title="Presupuestos"
        description="Un límite por categoría, que se repite cada mes. Te avisamos si te acercas o te pasas."
      >
        <MonthPicker month={month} basePath="/presupuestos" />
      </PageHeader>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Presupuestado"
          value={formatMoney(totalLimit)}
          hint={`${data.budgets.length} categorías`}
        />
        <StatCard
          label="Gastado"
          value={formatMoney(totalSpent)}
          hint={
            totalLimit > 0
              ? `${formatPercent(totalSpent / totalLimit)} del total`
              : "Sin presupuesto definido"
          }
          tone={totalSpent > totalLimit ? "negative" : "neutral"}
        />
        <StatCard
          label="Disponible"
          value={formatMoney(Math.max(0, totalLimit - totalSpent))}
          hint={
            totalSpent > totalLimit
              ? `Te pasaste ${formatMoney(totalSpent - totalLimit)}`
              : "Margen restante"
          }
          tone={totalSpent > totalLimit ? "negative" : "positive"}
        />
      </div>

      <div className="mt-4">
        {editing ? (
          <h2 className="mb-2 text-sm font-semibold">
            Editar límite de {editing.categoryName}
          </h2>
        ) : null}
        <BudgetForm
          key={editing?.categoryId ?? "nuevo"}
          month={month}
          categories={data.categories}
          initial={
            editing
              ? {
                  id: editing.id,
                  categoryId: editing.categoryId,
                  categoryName: editing.categoryName,
                  limitMinor: editing.limitMinor,
                }
              : undefined
          }
        />
        <p className="mt-2 px-1 text-xs leading-relaxed text-muted">
          {isPast
            ? `Estás en un mes que ya pasó: los cambios quedan solo en ${monthLabel(month)}.`
            : `Los cambios valen desde ${monthLabel(month)} en adelante. Los meses anteriores no cambian.`}
        </p>
      </div>

      <section className="mt-4">
        <h2 className="mb-2 text-sm font-semibold">
          Límites de {monthLabel(month)}
        </h2>

        {data.budgets.length === 0 ? (
          <div className="card p-8 text-center">
            <p className="text-sm text-muted">
              Todavía no hay presupuestos para este mes. Crea el primero arriba.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {data.budgets.map((budget) => {
              const over = budget.ratio > 1;
              const remaining = budget.limitMinor - budget.spentMinor;

              return (
                <article key={budget.id} className="card p-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2 text-[13px] font-medium">
                      <CategoryIcon name={budget.categoryName} color={budget.color} />
                      <span className="truncate">{budget.categoryName}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                    <span
                      className={`text-[12px] font-semibold tabular-nums ${
                        over ? "text-danger" : "text-muted"
                      }`}
                    >
                      {formatPercent(budget.ratio)}
                    </span>
                      <Link
                        href={`/presupuestos?mes=${month}&editar=${budget.categoryId}#presupuesto-form`}
                        aria-label={`Editar límite de ${budget.categoryName}`}
                        title="Editar límite"
                        className="icon-btn icon-btn-edit"
                      >
                        <IconPencil className="size-4" />
                      </Link>
                      <ConfirmDeleteButton
                        action={removeBudget}
                        id={`${budget.categoryId}:${month}`}
                        label={`Límite de ${budget.categoryName}`}
                        description={
                          isPast
                            ? `Se quita solo de ${monthLabel(month)}.`
                            : `Se quita desde ${monthLabel(month)}. Los meses anteriores y tus movimientos no cambian.`
                        }
                      />
                    </span>
                  </div>

                  <ProgressBar ratio={budget.ratio} color={budget.color} />

                  <div className="mt-2 flex items-baseline justify-between text-xs text-muted">
                    <span className="tabular-nums">
                      {formatMoney(budget.spentMinor)} de{" "}
                      {formatMoney(budget.limitMinor)}
                    </span>
                    <span className="flex items-center gap-3">
                      <span
                        className={`tabular-nums ${over ? "text-danger" : "text-accent"}`}
                      >
                        {over
                          ? `${formatMoney(Math.abs(remaining))} de más`
                          : `${formatMoney(remaining)} libres`}
                      </span>
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {unbudgeted.length > 0 ? (
        <section className="mt-6">
          <h2 className="mb-2 text-sm font-semibold">Gastos sin presupuesto</h2>
          <div className="card flex flex-wrap gap-2 p-4">
            {unbudgeted.map((slice) => (
              <span
                key={slice.id}
                className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-xs"
              >
                <CategoryIcon name={slice.name} color={slice.color} />
                {slice.name}
                <span className="tabular-nums text-muted">
                  {formatMoney(slice.spentMinor)}
                </span>
              </span>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
