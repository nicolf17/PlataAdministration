"use client";

import Link from "@/components/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";

import { CloseButton } from "@/components/form-dialog";
import {
  IconChevronRight,
  IconFlag,
  IconInfo,
  IconLock,
  IconMore,
  IconRepeat,
  IconTag,
  IconWallet,
} from "@/components/icons";
import { InstallApp } from "@/components/install-app";
import { NotificationToggle } from "@/components/notification-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";

const ITEMS = [
  { href: "/cuentas", label: "Métodos de pago", hint: "Cuentas, tarjetas y pagos", Icon: IconWallet },
  { href: "/categorias", label: "Categorías", hint: "Y reglas automáticas", Icon: IconTag },
  { href: "/fijos", label: "Movimientos fijos", hint: "Se registran solos cada mes", Icon: IconRepeat },
  { href: "/metas", label: "Metas de ahorro", hint: "Aportes y avance", Icon: IconFlag },
  { href: "/guia", label: "Guía de uso", hint: "Primeros pasos y dudas", Icon: IconInfo },
  { href: "/seguridad", label: "Seguridad", hint: "Contraseña, sesiones y cuenta", Icon: IconLock },
];

/** Botón «Más» de la barra inferior: abre un panel con el resto de la app. */
export function MoreMenu({ name, email }: { name: string; email: string }) {
  const pathname = usePathname();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const active = ITEMS.some(({ href }) => pathname.startsWith(href));
  const close = () => dialogRef.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        aria-haspopup="dialog"
        className={`bar-label flex min-w-0 flex-col items-center gap-0.5 rounded-xl py-2 font-medium transition-colors ${
          active ? "bg-accent-soft text-accent" : "text-muted hover:text-foreground"
        }`}
      >
        <IconMore className="size-5" />
        Más
      </button>

      <dialog
        ref={dialogRef}
        aria-label="Más opciones"
        onClick={(event) => {
          if (event.target === dialogRef.current) close();
        }}
        className="mx-0 mb-0 mt-auto max-h-[92%] w-full max-w-none overflow-y-auto rounded-t-3xl border-t border-line bg-surface p-0 text-foreground backdrop:bg-black/60 open:animate-sheet-in"
      >
        <div className="px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-4">
          <div className="mb-2 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold">{name}</p>
              <p className="truncate text-xs text-muted">{email}</p>
            </div>
            <CloseButton onClick={close} />
          </div>

          <nav className="divide-y divide-line/60">
            {ITEMS.map(({ href, label, hint, Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={close}
                aria-current={pathname.startsWith(href) ? "page" : undefined}
                className="flex items-center gap-3 py-2.5"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                  <Icon className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium">{label}</span>
                  <span className="block text-xs text-muted">{hint}</span>
                </span>
                <IconChevronRight className="size-4 text-muted" />
              </Link>
            ))}
          </nav>

          <div className="mt-3 space-y-2">
            <InstallApp />
            <NotificationToggle />
          </div>
          <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.75rem),1fr))] gap-2">
            <ThemeToggle variant="full" />
            <UserMenu />
          </div>
        </div>
      </dialog>
    </>
  );
}
