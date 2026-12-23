"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef } from "react";

import { addContribution, saveGoal } from "@/app/actions/goals";
import { type ActionState } from "@/lib/action-utils";
import { AmountInput } from "@/components/amount-input";

function Status({ state }: { state: ActionState }) {
  if (!state) return null;
  return (
    <p
      role="status"
      className={`mt-2 text-xs font-medium ${state.ok ? "text-accent" : "text-danger"}`}
    >
      {state.message}
    </p>
  );
}

export function GoalForm({
  editing,
}: {
  editing?: { id: string; name: string; targetMinor: number; targetDate: string | null };
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(saveGoal, null);
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (!state?.ok) return;
    if (editing) router.replace("/metas");
    else formRef.current?.reset();
    // `editing` cambia de identidad con cada refresh; solo importa el resultado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, router]);

  return (
    <form id="meta-form" ref={formRef} action={formAction} className="card scroll-mt-20 p-4">
      <input type="hidden" name="id" value={editing?.id ?? ""} />
      <h2 className="mb-3 text-sm font-semibold">{editing ? "Editar meta" : "Nueva meta"}</h2>
      <div className="grid gap-3 sm:grid-cols-3">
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
            className="input tabular-nums"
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
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Guardando…" : editing ? "Guardar cambios" : "Crear meta"}
        </button>
        {editing ? (
          <Link href="/metas" className="btn btn-ghost">
            Cancelar
          </Link>
        ) : null}
      </div>
      <Status state={state} />
    </form>
  );
}

export function ContributionForm({ goalId, goalName }: { goalId: string; goalName: string }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    addContribution,
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="mt-3">
      <input type="hidden" name="goalId" value={goalId} />
      <div className="flex gap-2">
        <AmountInput
          name="amount"
          placeholder="Monto"
          aria-label={`Monto para ${goalName}`}
          className="input min-w-0 flex-1 tabular-nums"
          required
        />
        <button type="submit" name="op" value="add" className="btn btn-primary" disabled={pending}>
          Aportar
        </button>
        <button
          type="submit"
          name="op"
          value="withdraw"
          className="btn btn-ghost"
          disabled={pending}
        >
          Retirar
        </button>
      </div>
      <Status state={state} />
    </form>
  );
}
