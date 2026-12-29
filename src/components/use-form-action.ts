"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  type FormEvent,
} from "react";

import type { ActionState } from "@/lib/action-utils";
import { MAINTENANCE_MESSAGE } from "@/lib/app-status";
import { TOO_FAST_MESSAGE } from "@/lib/rate-limit";

/**
 * Formulario conectado a una server action, sin perder lo escrito:
 * - React vacía el form al terminar aunque el server rechace los datos; acá solo
 *   se limpia cuando se guardó.
 * - Sin internet la action falla con un TypeError que tumbaba la pantalla
 *   entera; se muestra como un error más del formulario.
 */
export function useFormAction(
  action: (state: ActionState, formData: FormData) => Promise<ActionState>,
  /** Corre apenas se guardó, aunque el formulario desaparezca con la actualización. */
  onSuccess?: (state: NonNullable<ActionState>, formData: FormData) => void,
) {
  const [state, run, pending] = useActionState<ActionState, FormData>(async (prev, formData) => {
    try {
      const result = await action(prev, formData);
      if (result?.ok) onSuccess?.(result, formData);
      return result;
    } catch (error) {
      if (error instanceof Error && [TOO_FAST_MESSAGE, MAINTENANCE_MESSAGE].includes(error.message)) {
        return { ok: false, message: error.message };
      }
      // Lo demás (redirecciones, versión vieja de la app) lo maneja Next.
      if (!(error instanceof TypeError)) throw error;
      return {
        ok: false,
        message: "No hay conexión. Revisa tu internet y vuelve a intentarlo.",
      };
    }
  }, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    // El botón que envió ("Aportar" o "Retirar") también es un dato.
    const button = (event.nativeEvent as SubmitEvent).submitter;
    if (button instanceof HTMLButtonElement && button.name) {
      formData.set(button.name, button.value);
    }
    startTransition(() => run(formData));
  }

  // `action` cubre el envío antes de que cargue la página; después manda onSubmit.
  return { state, pending, formRef, formProps: { action: run, onSubmit } };
}
