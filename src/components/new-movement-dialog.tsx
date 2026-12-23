"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ComponentProps } from "react";

import { FormDialog } from "@/components/form-dialog";
import { OPEN_FORM_EVENT } from "@/components/new-movement-button";
import { TransactionForm } from "@/components/transaction-form";

type Props = Pick<
  ComponentProps<typeof TransactionForm>,
  "accounts" | "cards" | "categories" | "rules"
>;

/** «Nuevo movimiento» sobre la pantalla en la que se esté. Vive en el Shell. */
export function NewMovementDialog(props: Props) {
  const pathname = usePathname();
  // Cada apertura arranca un formulario limpio.
  const [form, setForm] = useState<{ id: number; type: "INCOME" | "EXPENSE" } | null>(null);

  useEffect(() => {
    const open = () => {
      // Con el filtro Ingresos puesto, lo natural es registrar un ingreso.
      const type =
        new URLSearchParams(window.location.search).get("tipo") === "INCOME" ? "INCOME" : "EXPENSE";
      setForm((previous) => ({ id: (previous?.id ?? 0) + 1, type }));
    };
    const onRequest = (event: Event) => {
      // Le avisa al botón que no hace falta navegar.
      event.preventDefault();
      open();
    };
    window.addEventListener(OPEN_FORM_EVENT, onRequest);
    return () => window.removeEventListener(OPEN_FORM_EVENT, onRequest);
  }, []);

  // Los enlaces de la guía y las recomendaciones llegan con #nuevo.
  useEffect(() => {
    const sync = () => {
      const { hash, search, pathname: path } = window.location;
      if (hash !== "#nuevo") return;
      window.history.replaceState(null, "", path + search);
      window.dispatchEvent(new Event(OPEN_FORM_EVENT, { cancelable: true }));
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [pathname]);

  // Al ir a otra pantalla (por ejemplo, con el botón atrás) se cierra.
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setForm(null);
  }

  if (!form) return null;
  const close = () => setForm(null);

  return (
    <FormDialog key={form.id} open onClose={close} label="Nuevo movimiento" focusName="amount">
      <TransactionForm {...props} initialType={form.type} onSaved={close} onClose={close} />
    </FormDialog>
  );
}
