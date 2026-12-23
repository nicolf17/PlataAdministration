"use client";

import { useState } from "react";

import { type ActionState } from "@/lib/action-utils";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { IconTrash } from "@/components/icons";
import { notify } from "@/components/notice";
import { useFormAction } from "@/components/use-form-action";

type DeleteAction = (
  state: ActionState,
  formData: FormData,
) => Promise<ActionState>;

export function ConfirmDeleteButton({
  action,
  id,
  label,
  description = "Esta acción no se puede deshacer. Los movimientos que ya registraste se conservan.",
}: {
  action: DeleteAction;
  id: string;
  label: string;
  /** Texto del diálogo: explica qué pasa si se confirma. */
  description?: string;
}) {
  const { state, pending, formRef, formProps } = useFormAction(action, notify);
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="flex flex-col items-end gap-1">
        <form ref={formRef} {...formProps}>
          <input type="hidden" name="id" value={id} />
          <button
            type="button"
            onClick={() => setOpen(true)}
            disabled={pending}
            aria-label={`Eliminar ${label}`}
            title={`Eliminar ${label}`}
            className="icon-btn icon-btn-delete"
          >
            <IconTrash className="size-4" />
          </button>
        </form>

        {state && !state.ok ? (
          <p className="max-w-44 text-right text-xs leading-tight text-danger">
            {state.message}
          </p>
        ) : null}
      </div>

      <ConfirmDialog
        open={open}
        title={`¿Eliminar "${label}"?`}
        description={description}
        pending={pending}
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          // La confirmación ya pasó: disparamos el submit del form que tiene
          // la server action. requestSubmit() respeta el action de React.
          formRef.current?.requestSubmit();
        }}
      />
    </>
  );
}
