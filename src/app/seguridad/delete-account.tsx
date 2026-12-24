"use client";

import { useState } from "react";

import { deleteOwnAccount } from "@/app/actions/auth";
import { FormStatus } from "@/components/alert";
import { FormDialog } from "@/components/form-dialog";
import { PasswordInput } from "@/components/password-input";
import { useFormAction } from "@/components/use-form-action";

const DANGER = "border-danger/40 bg-danger/15 text-danger hover:border-danger/60 hover:bg-danger/25";

function DeleteForm({ onCancel }: { onCancel: () => void }) {
  const { state, pending, formRef, formProps } = useFormAction(deleteOwnAccount);
  return (
    <form ref={formRef} {...formProps} className="space-y-4 p-4">
      <div>
        <h2 className="text-[15px] font-semibold">¿Eliminar tu cuenta?</h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
          Se borran para siempre tus movimientos, métodos de pago, presupuestos, metas y todo lo
          demás. No se puede deshacer.
        </p>
      </div>
      <div>
        <label className="label" htmlFor="password">
          Escribe tu contraseña para confirmar
        </label>
        <PasswordInput autoComplete="current-password" />
      </div>
      <FormStatus state={state} />
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onCancel} disabled={pending} className="btn btn-ghost">
          Cancelar
        </button>
        <button type="submit" disabled={pending} className={`btn ${DANGER}`}>
          {pending ? "Eliminando…" : "Eliminar todo"}
        </button>
      </div>
    </form>
  );
}

export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  return (
    <section className="card mt-4 flex flex-col gap-3 p-4">
      <div>
        <h2 className="text-sm font-semibold">Eliminar mi cuenta</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">
          Borra tu cuenta y todos tus datos. Si quieres guardar tus movimientos, descárgalos antes,
          mes por mes, en «Movimientos».
        </p>
      </div>
      <button type="button" onClick={() => setOpen(true)} className={`btn w-full ${DANGER}`}>
        Eliminar mi cuenta
      </button>
      <FormDialog open={open} onClose={() => setOpen(false)} label="Eliminar mi cuenta" focusName="password">
        {open ? <DeleteForm onCancel={() => setOpen(false)} /> : null}
      </FormDialog>
    </section>
  );
}
