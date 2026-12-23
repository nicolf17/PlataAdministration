"use client";

import { FormStatus } from "@/components/alert";
import { upsertBudget } from "@/app/actions/budgets";
import { categoryEmoji } from "@/lib/category-emoji";
import { useCloseForm } from "@/components/add-button";
import { AmountInput } from "@/components/amount-input";
import { notify } from "@/components/notice";
import { useFormAction } from "@/components/use-form-action";

type BudgetInitial = {
  id: string;
  categoryId: string;
  categoryName: string;
  limitMinor: number;
};

type BudgetFormProps = {
  month: string;
  categories: Array<{ id: string; name: string; parentId: string | null; type?: string }>;
  initial?: BudgetInitial;
  /** Desde cuándo vale el cambio. */
  hint: string;
};

export function BudgetForm({
  month,
  categories,
  initial,
  hint,
}: BudgetFormProps) {
  const close = useCloseForm();
  const { state, pending, formRef, formProps } = useFormAction(upsertBudget, (saved) => {
    notify(saved);
    close();
  });

  return (
    <form
      ref={formRef} {...formProps}
      className="grid gap-3 p-4 sm:p-5"
    >
      <h2 className="text-sm font-semibold">
        {initial ? "Editar límite" : "Nuevo límite"}
      </h2>
      <input type="hidden" name="month" value={month} />
      {initial ? (
        <input type="hidden" name="categoryId" value={initial.categoryId} />
      ) : null}

      <div>
        <label
          className="label"
          htmlFor={initial ? undefined : "budget-category"}
        >
          Categoría
        </label>
        {initial ? (
          <p className="input flex items-center text-muted">
            {categoryEmoji(initial.categoryName)} {initial.categoryName}
          </p>
        ) : (
          <select
            id="budget-category"
            name="categoryId"
            className="input"
            required
            defaultValue=""
          >
            <option value="">Elegir…</option>
            {categories
              .filter((category) => category.type === "EXPENSE")
              .map((category) => (
                <option key={category.id} value={category.id}>
                  {categoryEmoji(category.name)} {category.name}
                </option>
              ))}
          </select>
        )}
      </div>

      <div>
        <label className="label" htmlFor="budget-limit">
          Límite mensual
        </label>
        <AmountInput
          key={initial?.id ?? "nuevo"}
          id="budget-limit"
          name="limit"
          placeholder="500.000"
          defaultValue={initial?.limitMinor}
          className="input tabular-nums"
          required
        />
      </div>

      <p className="text-xs leading-relaxed text-muted">{hint}</p>
      {state?.ok ? null : <FormStatus state={state} />}

      <div className="flex gap-2">
        <button type="button" onClick={close} className="btn btn-ghost flex-1">
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary flex-1" disabled={pending}>
          {pending ? "Guardando…" : "Guardar límite"}
        </button>
      </div>
    </form>
  );
}
