"use client";

import Link from "@/components/link";
import type { MouseEvent } from "react";

import { IconPlus } from "@/components/icons";

/** Pide abrir «Nuevo movimiento». Quien la atiende la cancela con preventDefault. */
export const OPEN_FORM_EVENT = "plata:nuevo-movimiento";

/** Con qué datos arranca el formulario, por ejemplo al repetir un movimiento. */
export type MovementDraft = {
  /** Id de uno anotado sin internet que se está revisando. */
  clientId?: string;
  type?: "INCOME" | "EXPENSE";
  amountMinor?: number;
  description?: string;
  date?: string;
  categoryId?: string | null;
  payer?: string;
};

/** Abre «Nuevo movimiento». Devuelve false si la ventana todavía no cargó. */
export function openNewMovement(draft?: MovementDraft): boolean {
  return !window.dispatchEvent(
    new CustomEvent<MovementDraft | undefined>(OPEN_FORM_EVENT, { cancelable: true, detail: draft }),
  );
}

/** `bar`: botón central de la barra inferior (celular). `sidebar`: menú lateral (PC). */
export function NewMovementButton({ variant }: { variant: "bar" | "sidebar" }) {
  // Si la ventana todavía no cargó, el enlace lleva a Movimientos y se abre allá.
  const onClick = (event: MouseEvent) => {
    if (openNewMovement()) event.preventDefault();
  };

  if (variant === "sidebar") {
    return (
      <Link href="/movimientos#nuevo" onClick={onClick} className="btn btn-primary mb-4 min-h-12 w-full text-[15px] shadow-lg shadow-accent/25">
        <IconPlus className="size-5" strokeWidth={2.4} />
        Nuevo movimiento
      </Link>
    );
  }

  return (
    <Link
      href="/movimientos#nuevo"
      onClick={onClick}
      aria-label="Nuevo movimiento"
      className="bar-label flex min-w-0 flex-col items-center gap-0.5 pb-2 pt-1 font-bold text-accent"
    >
      <span className="-mt-[28px] grid size-[56px] shrink-0 place-items-center rounded-full bg-accent text-on-accent shadow-lg shadow-accent/35 ring-4 ring-background transition-transform active:scale-95">
        <IconPlus className="size-[28px]" strokeWidth={2.4} />
      </span>
      Nuevo
    </Link>
  );
}
