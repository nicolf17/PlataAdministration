"use client";

import { FormStatus } from "@/components/alert";
import { createAccount } from "@/app/actions/accounts";
import { AmountInput } from "@/components/amount-input";
import { IconPlus, IconWallet } from "@/components/icons";
import { useFormAction } from "@/components/use-form-action";

export function AccountForm() {
  const { state, pending, formRef, formProps } = useFormAction(createAccount);

  return (
    <details className="card group p-4">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
            <IconWallet className="size-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold leading-tight">
              Tarjeta débito
            </span>
            <span className="mt-0.5 block text-xs font-normal text-muted">
              Cuenta de ahorros
            </span>
          </span>
        </span>
        <span className="btn btn-soft shrink-0 px-3 group-open:hidden">
          <IconPlus className="size-4" />
          Agregar
        </span>
        <span className="btn btn-ghost hidden shrink-0 px-3 group-open:inline-flex">
          Cerrar
        </span>
      </summary>

      <form ref={formRef} {...formProps} className="mt-4 grid gap-3 sm:grid-cols-2">
        {/* Tipo fijo: el efectivo es nativo y no se crea desde acá. */}
        <input type="hidden" name="type" value="SAVINGS" />

        <div className="sm:col-span-2">
          <label className="label" htmlFor="account-name">
            Nombre
          </label>
          <input
            id="account-name"
            name="name"
            maxLength={40}
            placeholder="Ej: Cuenta de ahorros Bancolombia"
            className="input"
            required
          />
        </div>

        <div className="sm:col-span-2">
          <label className="label" htmlFor="account-initial">
            Saldo actual
          </label>
          <AmountInput
            id="account-initial"
            name="initial"
            placeholder="0"
          />
          <p className="mt-1 text-xs leading-relaxed text-muted">
            La plata que tienes hoy en esa cuenta. Si no la sabes, déjalo en cero.
          </p>
        </div>

        <div className="sm:col-span-2">
          <button
            type="submit"
            className="btn btn-primary w-full sm:w-auto"
            disabled={pending}
          >
            {pending ? "Creando…" : "Crear cuenta"}
          </button>
        </div>

        <FormStatus state={state} className="sm:col-span-2" />
      </form>
    </details>
  );
}
