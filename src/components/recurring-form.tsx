"use client";

import { useId } from "react";

import { FormStatus } from "@/components/alert";
import { saveRecurring } from "@/app/actions/recurring";
import { useCloseForm } from "@/components/add-button";
import { AmountInput } from "@/components/amount-input";
import { notify } from "@/components/notice";
import { PayerOptions } from "@/components/payer-options";
import { useFormAction } from "@/components/use-form-action";
import { categoryEmoji } from "@/lib/category-emoji";

type Option = { id: string; name: string };

type FieldsProps = {
  accounts: Option[];
  cards: Option[];
  /** Solo las de gasto. */
  categories: Option[];
  initial?: {
    description: string;
    amountMinor: number;
    day: number;
    categoryId: string;
    payer: string;
  };
};

/** Campos compartidos por el alta y la edición. */
export function RecurringFields({ accounts, cards, categories, initial }: FieldsProps) {
  const id = useId();
  return (
    <>
      <div className="min-w-0">
        <label className="label" htmlFor={`${id}-description`}>
          Nombre
        </label>
        <input
          id={`${id}-description`}
          name="description"
          defaultValue={initial?.description}
          placeholder="Ej: Arriendo, Netflix…"
          minLength={2}
          maxLength={80}
          className="input"
          required
        />
      </div>
      <div className="grid min-w-0 grid-cols-[1fr_6.5rem] gap-3">
        <div className="min-w-0">
          <label className="label" htmlFor={`${id}-amount`}>
            Monto
          </label>
          <AmountInput
            id={`${id}-amount`}
            name="amount"
            defaultValue={initial?.amountMinor}
            placeholder="0"
            className="input tabular-nums"
            required
          />
        </div>
        <div>
          <label className="label" htmlFor={`${id}-day`}>
            Día del mes
          </label>
          <input
            id={`${id}-day`}
            name="day"
            type="number"
            inputMode="numeric"
            min={1}
            max={31}
            defaultValue={initial?.day}
            placeholder="5"
            className="input"
            required
          />
        </div>
      </div>
      <div className="min-w-0">
        <label className="label" htmlFor={`${id}-category`}>
          Categoría
        </label>
        <select
          id={`${id}-category`}
          name="categoryId"
          defaultValue={initial?.categoryId ?? ""}
          className="input"
          required
        >
          <option value="">Elegir…</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {categoryEmoji(category.name)} {category.name}
            </option>
          ))}
        </select>
      </div>
      <div className="min-w-0">
        <label className="label" htmlFor={`${id}-payer`}>
          ¿Con qué lo pagas?
        </label>
        <select
          id={`${id}-payer`}
          name="payer"
          defaultValue={initial?.payer ?? ""}
          className="input"
          required
        >
          <PayerOptions accounts={accounts} cards={cards} />
        </select>
      </div>
    </>
  );
}

export function RecurringForm(props: Omit<FieldsProps, "initial">) {
  const close = useCloseForm();
  const { state, pending, formRef, formProps } = useFormAction(saveRecurring, (saved) => {
    notify(saved);
    close();
  });

  return (
    <form ref={formRef} {...formProps} className="p-4 sm:p-5">
      <h2 className="mb-3 text-sm font-semibold">Nuevo gasto fijo</h2>
      <div className="grid gap-3">
        <RecurringFields {...props} />
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted">
        Si el día ya pasó, empieza el mes que viene. En meses más cortos, el 31 cae el último día.
      </p>
      {state?.ok ? null : <FormStatus state={state} className="mt-3" />}
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={close} className="btn btn-ghost flex-1">
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary flex-1" disabled={pending}>
          {pending ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </form>
  );
}
