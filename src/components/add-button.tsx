"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useState, type ReactNode } from "react";

import { FormDialog } from "@/components/form-dialog";
import { IconPlus } from "@/components/icons";

const CloseContext = createContext<() => void>(() => {});

/** Para el formulario de adentro: cierra la ventana al guardar o cancelar. */
export const useCloseForm = () => useContext(CloseContext);

/** Botón «Agregar…» que abre el formulario (`children`) en una ventana. */
export function AddButton({
  label,
  focusName,
  editingHref,
  children,
}: {
  label: string;
  focusName?: string;
  /** Se está editando (?editar=…): la ventana ya sale abierta y al cerrar vuelve acá. */
  editingHref?: string;
  children: ReactNode;
}) {
  const [adding, setAdding] = useState(false);
  const router = useRouter();

  function close() {
    setAdding(false);
    if (editingHref) router.replace(editingHref, { scroll: false });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setAdding(true)}
        className="btn btn-primary w-full sm:w-auto"
      >
        <IconPlus className="size-4" strokeWidth={2.4} />
        {label}
      </button>
      {adding || editingHref ? (
        <FormDialog open onClose={close} label={editingHref ? "Editar" : label} focusName={focusName}>
          <CloseContext value={close}>{children}</CloseContext>
        </FormDialog>
      ) : null}
    </>
  );
}
