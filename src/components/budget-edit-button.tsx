"use client";

import { useCallback, useState } from "react";

import { BudgetForm } from "@/components/budget-form";
import { Modal } from "@/components/modal";

export function BudgetEditButton({
  month,
  budget,
}: {
  month: string;
  budget: { id: string; categoryId: string; categoryName: string; limitMinor: number };
}) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="font-semibold text-info underline-offset-2 hover:underline"
      >
        Editar
      </button>
      {open ? (
        <Modal label={`Editar límite de ${budget.categoryName}`} onClose={close}>
          <h2 className="px-2 text-base font-semibold text-foreground">
            Editar límite de {budget.categoryName}
          </h2>
          <BudgetForm month={month} categories={[]} initial={budget} onDone={close} />
        </Modal>
      ) : null}
    </>
  );
}
