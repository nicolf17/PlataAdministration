"use client";

import { useState } from "react";

import { setMaintenance } from "@/app/actions/maintenance";
import { FormStatus } from "@/components/alert";
import { useFormAction } from "@/components/use-form-action";

/** Solo la ve quien administra la app. */
export function MaintenanceCard({ on }: { on: boolean }) {
  const [asking, setAsking] = useState(false);
  const { state, pending, formRef, formProps } = useFormAction(setMaintenance, () => setAsking(false));
  return (
    <form ref={formRef} {...formProps} className={`card mt-4 space-y-3 p-4 ${on ? "border-warning/50" : ""}`}>
      <input type="hidden" name="on" value={on ? "0" : "1"} />
      <div>
        <h2 className="text-sm font-semibold">
          {on ? "La app está en mantenimiento" : "Modo mantenimiento"}
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">
          {on
            ? "Los demás ven «Estamos en mantenimiento» y no reciben recordatorios. Tú sigues entrando normal."
            : asking
              ? "¿Activarlo? Nadie más podrá entrar ni guardar hasta que lo apagues."
              : "Muestra «Estamos en mantenimiento» en todos los dispositivos. Solo tú puedes entrar. Esta opción solo la ves tú."}
        </p>
      </div>
      {on ? (
        <button type="submit" className="btn btn-primary w-full" disabled={pending}>
          {pending ? "Terminando…" : "Terminar mantenimiento"}
        </button>
      ) : asking ? (
        <div className="flex gap-2">
          <button type="button" className="btn btn-ghost flex-1" disabled={pending} onClick={() => setAsking(false)}>
            Cancelar
          </button>
          <button
            type="submit"
            className="btn flex-1 border-danger/40 bg-danger/15 text-danger hover:bg-danger/25"
            disabled={pending}
          >
            {pending ? "Activando…" : "Activar"}
          </button>
        </div>
      ) : (
        <button type="button" className="btn btn-ghost w-full" onClick={() => setAsking(true)}>
          Activar mantenimiento
        </button>
      )}
      <FormStatus state={state} />
    </form>
  );
}
