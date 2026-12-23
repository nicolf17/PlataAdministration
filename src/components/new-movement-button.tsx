"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { IconPlus } from "@/components/icons";

/** Avisa a Movimientos que abra el formulario cuando ya se está en esa pantalla. */
export const OPEN_FORM_EVENT = "plata:nuevo-movimiento";

/** `bar`: botón central de la barra inferior (celular). `sidebar`: menú lateral (PC). */
export function NewMovementButton({ variant }: { variant: "bar" | "sidebar" }) {
  const pathname = usePathname();

  // En la misma pantalla el hash puede no cambiar y nadie se enteraría del toque.
  const onClick = () => {
    if (pathname === "/movimientos") window.dispatchEvent(new Event(OPEN_FORM_EVENT));
  };

  if (variant === "sidebar") {
    return (
      <Link href="/movimientos#nuevo" onClick={onClick} className="btn btn-primary mb-4 w-full">
        <IconPlus className="size-4" />
        Nuevo movimiento
      </Link>
    );
  }

  return (
    <Link
      href="/movimientos#nuevo"
      onClick={onClick}
      aria-label="Nuevo movimiento"
      className="flex flex-col items-center gap-0.5 py-1 text-xs font-semibold text-accent"
    >
      <span className="-mt-5 grid size-12 place-items-center rounded-full bg-accent text-on-accent shadow-lg ring-4 ring-background transition-transform active:scale-95">
        <IconPlus className="size-6" />
      </span>
      Nuevo
    </Link>
  );
}
