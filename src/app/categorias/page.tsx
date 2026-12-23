import { connection } from "next/server";

import { deleteCategory, renameCategory } from "@/app/actions/categories";
import { deleteRule } from "@/app/actions/rules";
import { CategoryForm } from "@/components/category-form";
import { CategoryIcon } from "@/components/category-icon";
import { ConfirmDeleteButton } from "@/components/confirm-delete-button";
import { EditButton } from "@/components/edit-button";
import { PageHeader } from "@/components/page-header";
import { RuleForm } from "@/components/rule-form";
import { getCategoriesPageData, getCategoryRules } from "@/lib/queries";

export const instant = false;

export default async function CategoriesPage() {
  await connection();
  const [categories, rules] = await Promise.all([getCategoriesPageData(), getCategoryRules()]);

  const expenses = categories.filter((c) => c.type === "EXPENSE");
  const incomes = categories.filter((c) => c.type === "INCOME");

  return (
    <>
      <PageHeader
        title="Categorías"
        description="Solo las que usas. Puedes crear y eliminar cuando quieras."
      />

      <CategoryForm />

      <div className="mt-4 space-y-4">
        <CategorySection
          title="Gastos"
          tone="text-danger"
          items={expenses}
          empty="Todavía no hay categorías de gasto."
        />
        <CategorySection
          title="Ingresos"
          tone="text-accent"
          items={incomes}
          empty="Todavía no hay categorías de ingreso."
        />
      </div>

      <p className="mt-4 px-1 text-xs leading-relaxed text-muted">
        Si eliminas una categoría, sus movimientos no se borran: quedan como
        &quot;sin categoría&quot; y puedes reasignarlos más adelante.
      </p>

      <section id="reglas" className="card mt-6 scroll-mt-20 overflow-hidden">
        <div className="border-b border-line/70 px-4 py-3">
          <h2 className="text-sm font-semibold">Reglas automáticas</h2>
          <p className="mt-0.5 text-xs text-muted">
            Al escribir la descripción de un movimiento, la categoría se elige sola. Ya reconoce lo
            común (Uber, gasolina, arriendo, Netflix…); agrega aquí lo que sea propio tuyo.
          </p>
        </div>
        <RuleForm
          expenses={expenses.map(({ id, name }) => ({ id, name }))}
          incomes={incomes.map(({ id, name }) => ({ id, name }))}
        />
        {rules.length > 0 ? (
          <ul className="divide-y divide-line/60 border-t border-line/60">
            {rules.map((rule) => (
              <li key={rule.id} className="flex items-center gap-3 px-4 py-2.5">
                <p className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 text-[13px]">
                  <span className="font-medium">«{rule.pattern}»</span>
                  <span className="text-muted">→</span>
                  <CategoryIcon name={rule.category.name} color={rule.category.color} />
                  {rule.category.name}
                </p>
                <ConfirmDeleteButton
                  action={deleteRule}
                  id={rule.id}
                  label={rule.pattern}
                  description="Los movimientos que ya tienen categoría no cambian."
                />
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </>
  );
}

type CategoryItem = Awaited<
  ReturnType<typeof getCategoriesPageData>
>[number];

function CategorySection({
  title,
  tone,
  items,
  empty,
}: {
  title: string;
  tone: string;
  items: CategoryItem[];
  empty: string;
}) {
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-line/70 px-4 py-3">
        <h2 className={`text-sm font-semibold ${tone}`}>{title}</h2>
        <span className="text-xs text-muted">
          {items.length} {items.length === 1 ? "categoría" : "categorías"}
        </span>
      </div>

      {items.length === 0 ? (
        <p className="px-4 py-6 text-center text-[12px] text-muted">{empty}</p>
      ) : (
        <ul className="divide-y divide-line/60">
          {items.map((category) => (
            <li
              key={category.id}
              className="flex items-center gap-3 px-4 py-2.5"
            >
              <CategoryIcon name={category.name} color={category.color} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium">
                  {category.name}
                </p>
                <p className="text-xs text-muted">
                  {category._count.transactions}{" "}
                  {category._count.transactions === 1
                    ? "movimiento"
                    : "movimientos"}
                </p>
              </div>
              <EditButton action={renameCategory} id={category.id} label={category.name}>
                <div>
                  <label className="label" htmlFor={`category-${category.id}`}>
                    Nombre
                  </label>
                  <input
                    id={`category-${category.id}`}
                    name="name"
                    defaultValue={category.name}
                    minLength={2}
                    maxLength={30}
                    className="input"
                    required
                  />
                </div>
              </EditButton>
              <ConfirmDeleteButton
                action={deleteCategory}
                id={category.id}
                label={category.name}
                description="Los movimientos no se borran: quedan como «sin categoría» y puedes reasignarlos cuando quieras."
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
