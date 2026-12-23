"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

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
        className="m-auto max-h-[calc(100dvh-2rem)] overflow-y-auto w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-line bg-surface p-0 text-left text-foreground shadow-[0_28px_70px_-16px_rgba(0,0,0,0.9)] backdrop:bg-black/70 open:animate-dialog-in"
      >
        <form ref={formRef} {...formProps} className="space-y-3 p-5">
          <h2 id={titleId} className="text-[15px] font-semibold">
            Editar {label}
          </h2>
          <input type="hidden" name="id" value={id} />
          {children}
          {state && !state.ok && !pending ? (
            <p role="alert" className="text-xs font-medium text-danger">
              {state.message}
            </p>
          ) : null}
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              className="btn btn-ghost flex-1"
              onClick={() => dialogRef.current?.close()}
            >
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary flex-1" disabled={pending}>
              {pending ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
