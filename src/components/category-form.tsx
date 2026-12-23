"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { createCategory } from "@/app/actions/categories";
import { categoryEmoji } from "@/lib/category-emoji";
import { type ActionState } from "@/lib/action-utils";

type CategoryType = "EXPENSE" | "INCOME";

const TYPES: Array<{ value: CategoryType; label: string; active: string }> = [
  { value: "EXPENSE", label: "Gasto", active: "bg-danger/15 text-danger" },
  { value: "INCOME", label: "Ingreso", active: "bg-accent-soft text-accent" },
];

export function CategoryForm() {
  const [type, setType] = useState<CategoryType>("EXPENSE");
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    createCategory,
    null,
  );
  const [name, setName] = useState("");
  // React vacía el campo al terminar el envío; el emoji se reinicia con él.
  const [seenState, setSeenState] = useState(state);
  if (state !== seenState) {
    setSeenState(state);
    setName("");
  }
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

      <h2 className="mb-3 text-sm font-semibold">Nueva categoría</h2>

      <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl border border-line bg-[#0a1119] p-1">
        {TYPES.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={type === option.value}
            onClick={() => setType(option.value)}
            className={`rounded-lg py-2 text-[12px] font-semibold transition-colors ${
              type === option.value ? option.active : "text-muted hover:text-foreground"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <span
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-lg leading-none"
          >
            {categoryEmoji(name)}
          </span>
          <input
            name="name"
            aria-label="Nombre de la categoría"
            placeholder="Ej: Mascotas, Salud, Café…"
            maxLength={30}
            onChange={(event) => setName(event.target.value)}
            className="input pl-11"
            required
          />
        </div>
        <button
          type="submit"
          className="btn btn-primary w-full sm:w-auto"
          disabled={pending}
        >
          {pending ? "Creando…" : "Agregar"}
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
