"use client";

import { FormStatus } from "@/components/alert";
import { addContribution, saveGoal } from "@/app/actions/goals";
import { useCloseForm } from "@/components/add-button";
import { AmountInput } from "@/components/amount-input";
import { FormHeader } from "@/components/form-dialog";
import { notify } from "@/components/notice";
import { useFormAction } from "@/components/use-form-action";

export function GoalForm({
  editing,
}: {
  editing?: { id: string; name: string; targetMinor: number; targetDate: string | null };
}) {
  const close = useCloseForm();
  const { state, pending, formRef, formProps } = useFormAction(saveGoal, (saved) => {
    notify(saved);
    close();
  });

  return (
    <form ref={formRef} {...formProps} className="p-4 sm:p-5">
      <input type="hidden" name="id" value={editing?.id ?? ""} />
      <FormHeader title={editing ? "Editar meta" : "Nueva meta"} onClose={close} />
      <div className="grid gap-3">
        <div className="min-w-0">
          <label className="label" htmlFor="goal-name">
            Nombre
          </label>
          <input
            id="goal-name"
            name="name"
            defaultValue={editing?.name}
            placeholder="Ej: Viaje a la costa"
            maxLength={40}
            className="input"
            required
          />
        </div>
        <div className="min-w-0">
          <label className="label" htmlFor="goal-target">
            ¿Cuánto quieres juntar?
          </label>
          <AmountInput
            id="goal-target"
            name="target"
            defaultValue={editing?.targetMinor}
            placeholder="0"
            required
          />
        </div>
        <div className="min-w-0">
          <label className="label" htmlFor="goal-date">
            ¿Para cuándo? (opcional)
          </label>
          <input
            id="goal-date"
            name="targetDate"
            type="date"
            defaultValue={editing?.targetDate ?? ""}
            className="input min-w-0"
          />
        </div>
      </div>
      {state?.ok ? null : <FormStatus state={state} className="mt-3" />}
      <button type="submit" className="btn btn-primary mt-4 min-h-12 w-full text-[15px]" disabled={pending}>
          {pending ? "Guardando…" : editing ? "Guardar cambios" : "Crear meta"}
        </button>
    </form>
  );
}

export function ContributionForm({ goalId, goalName }: { goalId: string; goalName: string }) {
  const { state, pending, formRef, formProps } = useFormAction(addContribution);

  return (
    <form ref={formRef} {...formProps} className="mt-3">
      <input type="hidden" name="goalId" value={goalId} />
      {/* Si no cabe todo en una fila, el monto pasa a ocupar la suya. */}
      <div className="flex flex-wrap gap-2">
        <div className="min-w-32 flex-[99_1_0%]">
          <AmountInput
            name="amount"
            placeholder="Monto"
            aria-label={`Monto para ${goalName}`}
            required
          />
        </div>
        <div className="flex grow gap-2">
          <button type="submit" name="op" value="add" className="btn btn-primary flex-1" disabled={pending}>
            Aportar
          </button>
          <button
            type="submit"
            name="op"
            value="withdraw"
            className="btn btn-ghost flex-1"
            disabled={pending}
          >
            Retirar
          </button>
        </div>
      </div>
      <FormStatus state={state} className="mt-3" />
    </form>
  );
}
