"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ComponentProps } from "react";

import { FormDialog } from "@/components/form-dialog";
import { OPEN_FORM_EVENT, openNewMovement, type MovementDraft } from "@/components/new-movement-button";
import { TransactionForm } from "@/components/transaction-form";
import { categoryEmoji } from "@/lib/category-emoji";
import { saveOfflineOptions } from "@/lib/offline";

type Props = Pick<
  ComponentProps<typeof TransactionForm>,
  "accounts" | "cards" | "categories" | "rules"
>;

/** «Nuevo movimiento» sobre la pantalla en la que se esté. Vive en el Shell. */
export function NewMovementDialog({ userId, ...props }: Props & { userId: string }) {
  const pathname = usePathname();
  const { accounts, cards, categories } = props;

  // Para poder anotar movimientos sin internet (ver public/offline.html).
  useEffect(() => {
    saveOfflineOptions({
      userId,
      accounts: accounts.map(({ id, name }) => ({ id, name })),
      cards: cards.map(({ id, name }) => ({ id, name })),
      categories: categories.map(({ id, name, type }) => ({
        id,
        type,
        label: `${categoryEmoji(name)} ${name}`,
      })),
    });
  }, [userId, accounts, cards, categories]);

  // Cada apertura arranca un formulario limpio.
  const [form, setForm] = useState<{
    id: number;
    draft: MovementDraft;
    /** Mensaje del que se acaba de guardar con «Guardar y agregar otro». */
    saved?: string;
  } | null>(null);

  useEffect(() => {
    const open = (draft?: MovementDraft) => {
      // Con el filtro Ingresos puesto, lo natural es registrar un ingreso.
      const type =
        new URLSearchParams(window.location.search).get("tipo") === "INCOME" ? "INCOME" : "EXPENSE";
      setForm((previous) => ({ id: (previous?.id ?? 0) + 1, draft: { type, ...draft } }));
    };
    const onRequest = (event: Event) => {
      // Le avisa al botón que no hace falta navegar.
      event.preventDefault();
      open((event as CustomEvent<MovementDraft | undefined>).detail ?? undefined);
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
      openNewMovement();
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
    <FormDialog open onClose={close} label="Nuevo movimiento" focusName="amount">
      <TransactionForm
        key={form.id}
        {...props}
        draft={form.draft}
        savedMessage={form.saved}
        onSaved={close}
        onSavedAndNew={(draft, saved) => setForm({ id: form.id + 1, draft, saved })}
        onClose={close}
      />
    </FormDialog>
  );
}
