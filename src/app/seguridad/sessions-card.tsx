"use client";

import { closeOtherSessions } from "@/app/actions/auth";
import { FormStatus } from "@/components/alert";
import { useFormAction } from "@/components/use-form-action";

export function SessionsCard({ others }: { others: number }) {
  const { state, pending, formRef, formProps } = useFormAction(closeOtherSessions);
  return (
    <form ref={formRef} {...formProps} className="card mt-4 space-y-3 p-4">
      <div>
        <h2 className="text-sm font-semibold">Otros dispositivos</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">
          {others === 0
            ? "Tu cuenta solo está abierta aquí."
            : `Tu cuenta está abierta en ${others} ${others === 1 ? "sesión" : "sesiones"} más. Si no reconoces alguna, cambia también tu contraseña.`}
        </p>
      </div>
      {others > 0 ? (
        <button type="submit" className="btn btn-ghost w-full" disabled={pending}>
          {pending ? "Cerrando…" : "Cerrar sesión en los demás"}
        </button>
      ) : null}
      <FormStatus state={state} />
    </form>
  );
}
