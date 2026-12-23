"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Ventana para formularios largos. En el celular va arriba, así el teclado no
 * tapa el monto; en pantallas grandes, al centro.
 */
export function FormDialog({
  open,
  onClose,
  label,
  focusName,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  /** `name` del campo que recibe el foco al abrir. */
  focusName?: string;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      if (focusName) dialog.querySelector<HTMLElement>(`[name="${focusName}"]`)?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, focusName]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={label}
      // Esc o el gesto de atrás la cierran solos: se avisa a quien la abrió.
      onClose={(event) => {
        if (open && event.target === event.currentTarget) onClose();
      }}
      className="mx-auto mb-auto mt-[max(0.5rem,env(safe-area-inset-top))] max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-lg overflow-y-auto overscroll-contain rounded-2xl border border-line bg-surface p-0 text-left text-foreground shadow-[0_28px_70px_-16px_rgba(0,0,0,0.9)] backdrop:bg-black/70 open:animate-dialog-in sm:my-auto"
    >
      {children}
    </dialog>
  );
}
