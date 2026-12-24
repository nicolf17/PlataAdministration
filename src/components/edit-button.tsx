"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

import { FormStatus } from "@/components/alert";
import { DIALOG_CLASS, FormHeader } from "@/components/form-dialog";
import { IconPencil } from "@/components/icons";
import { notify } from "@/components/notice";
import { useFormAction } from "@/components/use-form-action";
import { type ActionState } from "@/lib/action-utils";

/** Lápiz que abre un diálogo con los campos (`children`) de lo que se edita. */
export function EditButton({
  action,
  id,
  label,
  children,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  id: string;
  label: string;
  children: ReactNode;
}) {
  const { state, pending, formRef, formProps } = useFormAction(action, notify);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (state?.ok) dialogRef.current?.close();
  }, [state]);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          // Descarta lo que quedó escrito en una edición cancelada.
          formRef.current?.reset();
          dialogRef.current?.showModal();
        }}
        aria-label={`Editar ${label}`}
        title={`Editar ${label}`}
        className="icon-btn icon-btn-edit"
      >
        <IconPencil className="size-4" />
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClick={(event) => {
          if (event.target === dialogRef.current) dialogRef.current?.close();
        }}
        className={DIALOG_CLASS}
      >
        <form ref={formRef} {...formProps} className="space-y-3 p-4 sm:p-5">
          <FormHeader titleId={titleId} title={`Editar ${label}`} onClose={() => dialogRef.current?.close()} />
          <input type="hidden" name="id" value={id} />
          {children}
          {state?.ok || pending ? null : <FormStatus state={state} />}
          <button type="submit" className="btn btn-primary mt-1 min-h-12 w-full text-[15px]" disabled={pending}>
              {pending ? "Guardando…" : "Guardar cambios"}
            </button>
        </form>
      </dialog>
    </>
  );
}
