"use client";

import { useId, useState } from "react";

import { FormStatus } from "@/components/alert";
import { saveRecurring } from "@/app/actions/recurring";
import { useCloseForm } from "@/components/add-button";
import { AmountInput } from "@/components/amount-input";
import { FormHeader } from "@/components/form-dialog";
import { notify } from "@/components/notice";
import { PayerOptions } from "@/components/payer-options";
import { useFormAction } from "@/components/use-form-action";
import { categoryEmoji } from "@/lib/category-emoji";

type Option = { id: string; name: string };

type FixedType = "EXPENSE" | "INCOME";

const TYPES: Array<{ value: FixedType; label: string; active: string }> = [
  { value: "EXPENSE", label: "Gasto", active: "bg-danger/15 text-danger" },
  { value: "INCOME", label: "Ingreso", active: "bg-accent-soft text-accent" },
];

type FieldsProps = {
  accounts: Option[];
  cards: Option[];
  categories: Array<Option & { type: string }>;
  /** Al editar no se cambia de gasto a ingreso. */
  initial?: {
    type: FixedType;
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
  const [type, setType] = useState<FixedType>(initial?.type ?? "EXPENSE");
  const income = type === "INCOME";
  return (
    <>
      <input type="hidden" name="type" value={type} />
      {initial ? null : (
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-inset p-1">
          {TYPES.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={type === option.value}
              onClick={() => setType(option.value)}
              className={`rounded-lg py-2.5 text-[13px] font-semibold transition-colors ${
                type === option.value ? option.active : "text-muted hover:text-foreground"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
      <div className="min-w-0">
        <label className="label" htmlFor={`${id}-description`}>
          Nombre
        </label>
        <input
          id={`${id}-description`}
          name="description"
          defaultValue={initial?.description}
          placeholder={income ? "Ej: Salario, arriendo que recibes…" : "Ej: Arriendo, Netflix…"}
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
          key={`category-${type}`}
          id={`${id}-category`}
          name="categoryId"
          defaultValue={initial?.categoryId ?? ""}
          className="input"
          required
        >
          <option value="">Elegir…</option>
          {categories.filter((category) => category.type === type).map((category) => (
            <option key={category.id} value={category.id}>
              {categoryEmoji(category.name)} {category.name}
            </option>
          ))}
        </select>
      </div>
      <div className="min-w-0">
        <label className="label" htmlFor={`${id}-payer`}>
          {income ? "¿Dónde entra?" : "¿Con qué lo pagas?"}
        </label>
        <select
          key={`payer-${type}`}
          id={`${id}-payer`}
          name="payer"
          defaultValue={initial?.payer ?? ""}
          className="input"
          required
        >
          <PayerOptions accounts={accounts} cards={income ? [] : cards} />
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
      <FormHeader title="Nuevo movimiento fijo" onClose={close} />
      <div className="grid gap-3">
        <RecurringFields {...props} />
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted">
        Si el día ya pasó, empieza el mes que viene. En meses más cortos, el 31 cae el último día.
      </p>
      {state?.ok ? null : <FormStatus state={state} className="mt-3" />}
      <button type="submit" className="btn btn-primary mt-4 min-h-12 w-full text-[15px]" disabled={pending}>
          {pending ? "Guardando…" : "Guardar"}
        </button>
    </form>
  );
}
