"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { createCategory } from "@/app/actions/categories";
import { type ActionState } from "@/lib/action-utils";
import { TypeToggle } from "@/components/type-toggle";

type CategoryType = "EXPENSE" | "INCOME";

export function CategoryForm() {
  const [type, setType] = useState<CategoryType>("EXPENSE");
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    createCategory,
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className="card p-4"
    >
      <input type="hidden" name="type" value={type} />

      <h2 className="mb-2 text-sm font-semibold">Nueva categoría</h2>
      <p className="label">¿Es de gasto o de ingreso?</p>
      <div className="mb-3">
        <TypeToggle<CategoryType> options={["EXPENSE", "INCOME"]} value={type} onChange={setType} />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          name="name"
          placeholder={type === "EXPENSE" ? "Ej: Mascotas, Salud, Café…" : "Ej: Salario, Ventas, Intereses…"}
          maxLength={30}
          className="input flex-1"
          required
        />
        <button
          type="submit"
          className="btn btn-primary w-full sm:w-auto"
          disabled={pending}
        >
          {pending ? "Creando…" : type === "EXPENSE" ? "Agregar gasto" : "Agregar ingreso"}
        </button>
      </div>

      {state ? (
        <p
          className={`mt-2 text-xs font-medium ${
            state.ok ? "text-accent" : "text-danger"
          }`}
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
