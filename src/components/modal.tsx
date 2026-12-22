"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

/** Ventana emergente sobre <dialog>: se cierra con Esc, con la X o tocando fuera. */
export function Modal({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100vw-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-line bg-surface p-0 text-foreground backdrop:bg-black/70 open:animate-dialog-in"
    >
      <div className="flex justify-end px-2 pt-2">
        <button type="button" onClick={onClose} aria-label="Cerrar" className="btn btn-ghost px-3 py-1">
          ✕
        </button>
      </div>
      <div className="px-2 pb-2">{children}</div>
    </dialog>
  );
}
