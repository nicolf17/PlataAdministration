"use client";

import { useActionState, useEffect, useRef } from "react";

import { createRule } from "@/app/actions/rules";
import { categoryEmoji } from "@/lib/category-emoji";
import { type ActionState } from "@/lib/action-utils";

type Option = { id: string; name: string };

export function RuleForm({ expenses, incomes }: { expenses: Option[]; incomes: Option[] }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(createRule, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  const options = (items: Option[]) =>
    items.map((item) => (
      <option key={item.id} value={item.id}>
        {categoryEmoji(item.name)} {item.name}
      </option>
    ));

  return (
    <form ref={formRef} action={formAction} className="p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <label className="label" htmlFor="pattern">
            Si la descripción contiene
          </label>
          <input
            id="pattern"
            name="pattern"
            placeholder="Ej: Uber"
            minLength={2}
            maxLength={40}
            className="input"
            required
          />
        </div>
        <div className="min-w-0 flex-1">
          <label className="label" htmlFor="rule-category">
            Asignar
          </label>
          <select id="rule-category" name="categoryId" className="input" defaultValue="" required>
            <option value="">Elegir…</option>
            <optgroup label="Gastos">{options(expenses)}</optgroup>
            <optgroup label="Ingresos">{options(incomes)}</optgroup>
          </select>
        </div>
        <button type="submit" className="btn btn-primary w-full sm:w-auto" disabled={pending}>
          {pending ? "Creando…" : "Agregar"}
        </button>
      </div>
      {state ? (
        <p
          role="status"
          className={`mt-2 text-xs font-medium ${state.ok ? "text-accent" : "text-danger"}`}
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
